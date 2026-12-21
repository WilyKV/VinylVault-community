<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\DTO\Request\CatalogueContributionRequest;
use App\DTO\Request\CatalogueRedemptionRequest;
use App\Entity\User;
use App\Repository\CatalogueRepository;
use App\Service\CataloguePilot;
use App\Service\Subscription\CatalogueWallet;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/catalogue', format: 'json')]
#[IsGranted('ROLE_USER')]
final class CatalogueController extends AbstractController
{
    public function __construct(
        private readonly CatalogueRepository $catalogue,
        private readonly CatalogueWallet $wallet,
        private readonly EntityManagerInterface $entityManager,
        private readonly CataloguePilot $pilot,
        private readonly SerializerInterface $serializer,
        private readonly ValidatorInterface $validator,
    ) {
    }

    #[Route('/status', name: 'api_catalogue_status', methods: ['GET'])]
    public function status(#[CurrentUser] User $user): JsonResponse
    {
        $enabled = $this->pilot->isEnabledFor($user);
        $status = [
            'enabled' => $enabled,
            'open' => $this->pilot->isEnabled(),
            'joined' => $user->isCatalogueBetaTester(),
            'privatePilot' => $this->pilot->isPrivate(),
            'discogsLinked' => $user->isConnectedToDiscogs(),
        ];

        return $this->json($enabled ? $status + $this->progress($user) : $status, headers: ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/membership', name: 'api_catalogue_membership', methods: ['PATCH'])]
    public function updateMembership(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $joined = $request->toArray()['joined'] ?? null;
        if (!\is_bool($joined)) {
            return $this->invalid('Choisis si tu veux participer à la bêta.');
        }
        if ($joined && !$this->pilot->isEnabled()) {
            return $this->json(['message' => 'Les inscriptions à la bêta sont en pause.'], Response::HTTP_CONFLICT);
        }

        $user->setCatalogueBetaTester($joined);
        $this->entityManager->flush();

        return $this->status($user);
    }

    #[Route('/releases', name: 'api_catalogue_releases', methods: ['GET'])]
    public function search(Request $request): JsonResponse
    {
        $this->requireBeta();
        $barcode = $request->query->has('barcode') ? $request->query->getString('barcode') : null;
        if (null !== $barcode && !preg_match('/^\d{8,14}$/D', $barcode)) {
            return $this->json(['error' => 'invalid_barcode', 'message' => 'Saisis un code-barres de 8 à 14 chiffres.'], Response::HTTP_BAD_REQUEST);
        }

        $query = trim($request->query->getString('q'));
        if (null === $barcode && (mb_strlen($query) < 2 || mb_strlen($query) > 180)) {
            return $this->json(['error' => 'invalid_query', 'message' => 'La recherche doit contenir 2 à 180 caractères.'], Response::HTTP_BAD_REQUEST);
        }

        return $this->json(['releases' => $this->catalogue->search($query, $barcode, independentOnly: true)]);
    }

    #[Route('/browse', name: 'api_catalogue_browse', methods: ['GET'])]
    public function browse(Request $request): JsonResponse
    {
        $this->requireBeta();
        $query = trim($request->query->getString('q'));
        $genre = trim($request->query->getString('genre'));
        $view = $request->query->getString('view', 'recent');
        $page = $request->query->getInt('page', 1);
        if (!\in_array($view, ['recent', 'popular', 'all'], true) || $page < 1 || $page > 10000
            || ('' !== $query && mb_strlen($query) < 2) || mb_strlen($query) > 180 || mb_strlen($genre) > 80) {
            return $this->invalid('Les filtres du catalogue sont invalides.');
        }

        return $this->json($this->catalogue->browse($query, $genre, $view, $page), headers: ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/contributions', name: 'api_catalogue_contribute', methods: ['POST'])]
    public function contribute(Request $http, #[CurrentUser] User $user): JsonResponse
    {
        $this->requireBeta();
        $json = $http->request->getString('metadata') ?: $http->getContent();

        try {
            /** @var CatalogueContributionRequest $request */
            $request = $this->serializer->deserialize($json, CatalogueContributionRequest::class, 'json');
        } catch (ExceptionInterface) {
            return $this->invalid('Les données de la fiche sont incomplètes ou illisibles.');
        }

        $violations = $this->validator->validate($request);
        if (\count($violations) > 0) {
            return $this->invalid((string) $violations->get(0)->getMessage());
        }

        $photo = $http->files->get('coverPhoto');
        $jpeg = null;
        if (null !== $photo) {
            if (!$photo instanceof UploadedFile || !$photo->isValid() || false === $photo->getSize() || $photo->getSize() > 1048576) {
                return $this->invalid('Ajoute une photo JPEG de la pochette de 1 Mo maximum.');
            }
            $dimensions = @getimagesize($photo->getPathname());
            if (false === $dimensions || \IMAGETYPE_JPEG !== $dimensions[2] || max($dimensions[0], $dimensions[1]) > 2000) {
                return $this->invalid('La photo de preuve doit être un JPEG de 2 000 pixels maximum de côté.');
            }
            $jpeg = file_get_contents($photo->getPathname());
            if (false === $jpeg) {
                return $this->invalid('La photo de preuve n’a pas pu être lue.');
            }
        }

        $shop = trim($request->shopName ?? '');
        if ((null !== $request->shopPriceCents) !== ('' !== $shop)) {
            return $this->invalid('Renseigne à la fois le prix constaté et le nom du magasin.');
        }
        if ($request->noVisibleBarcode && (null !== $request->barcode || null !== $request->targetId)) {
            return $this->invalid('La déclaration d’absence de code-barres concerne uniquement les nouvelles fiches sans code.');
        }
        if (null === $request->targetId) {
            if (!$request->noVisibleBarcode && null === CatalogueRepository::canonicalBarcode($request->barcode)) {
                return $this->invalid('Indique le code-barres ou certifie qu’aucun code-barres n’est visible.');
            }
            if (null === $jpeg || null === $request->shopPriceCents) {
                return $this->invalid('Ajoute une photo nette de la pochette et renseigne le prix constaté en magasin.');
            }
        }

        $id = $this->catalogue->submit(
            (int) $user->getId(),
            $request->metadata(),
            $request->targetId,
            null === $request->targetId ? null : $request->targetRevision,
            [
                'jpeg' => $jpeg,
                'shopPriceCents' => $request->shopPriceCents,
                'shopName' => '' === $shop ? null : $shop,
                'observedAt' => null === $request->shopPriceCents ? null : gmdate('Y-m-d H:i:s'),
            ],
            independentOnly: true,
        );

        return $this->json(['id' => $id] + $this->progress($user), Response::HTTP_ACCEPTED);
    }

    #[Route('/reward', name: 'api_catalogue_reward', methods: ['POST'])]
    public function redeem(#[MapRequestPayload] CatalogueRedemptionRequest $request, #[CurrentUser] User $user): JsonResponse
    {
        $this->requireBeta();
        $this->wallet->redeem($user, $request);

        return $this->json($this->progress($user));
    }

    #[Route('/leaderboard', name: 'api_catalogue_leaderboard', methods: ['GET'])]
    public function leaderboard(): JsonResponse
    {
        $this->requireBeta();

        return $this->json(['contributors' => $this->catalogue->leaderboard()]);
    }

    #[Route('/profile', name: 'api_catalogue_profile', methods: ['PATCH'])]
    public function profile(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $this->requireBeta();
        $visible = $request->toArray()['visible'] ?? null;
        if (!\is_bool($visible)) {
            return $this->invalid('Choisis si ton pseudo apparaît dans le classement.');
        }
        if ($visible && '' === trim($user->getDisplayName() ?? '')) {
            return $this->invalid('Ajoute un pseudo dans ton profil pour apparaître dans le classement.');
        }

        $user->setCataloguePublicProfile($visible);
        $this->entityManager->flush();

        return $this->json($this->progress($user));
    }

    private function requireBeta(): void
    {
        if (!$this->pilot->isEnabledFor()) {
            throw $this->createNotFoundException();
        }
    }

    /** @return array<string, mixed> */
    private function progress(User $user): array
    {
        $counts = $this->catalogue->progress((int) $user->getId());

        return $counts + $this->wallet->status($user, $counts['creditsEarned']) + ['profileVisible' => $user->hasCataloguePublicProfile()];
    }

    private function invalid(string $message): JsonResponse
    {
        return $this->json(['error' => 'catalogue_validation', 'message' => $message], Response::HTTP_UNPROCESSABLE_ENTITY);
    }
}
