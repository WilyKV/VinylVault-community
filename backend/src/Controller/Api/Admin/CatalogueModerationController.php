<?php

declare(strict_types=1);

namespace App\Controller\Api\Admin;

use App\Entity\User;
use App\Repository\CatalogueRepository;
use App\Service\CataloguePilot;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/admin/catalogue', format: 'json')]
#[IsGranted('ROLE_ADMIN')]
final class CatalogueModerationController extends AbstractController
{
    public function __construct(
        private readonly CatalogueRepository $catalogue,
        private readonly CataloguePilot $pilot,
    ) {
    }

    #[Route('/mode', name: 'api_admin_catalogue_mode', methods: ['GET'])]
    public function mode(): JsonResponse
    {
        return $this->json(['enabled' => $this->pilot->isEnabled()]);
    }

    #[Route('/mode', name: 'api_admin_catalogue_update_mode', methods: ['PATCH'])]
    public function updateMode(Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $enabled = $request->toArray()['enabled'] ?? null;
        if (!\is_bool($enabled)) {
            return $this->json(['message' => 'Indique si le catalogue pilote doit être ouvert.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $this->pilot->setEnabled($enabled, (int) $admin->getId());

        return $this->mode();
    }

    #[Route('/pending', name: 'api_admin_catalogue_pending', methods: ['GET'])]
    public function pending(Request $request): JsonResponse
    {
        $this->requireBeta();

        return $this->json(['contributions' => $this->catalogue->pending(max(0, $request->query->getInt('after')))]);
    }

    #[Route('/{id}/{decision}', name: 'api_admin_catalogue_review', requirements: ['id' => '\d+', 'decision' => 'approve|reject'], methods: ['POST'])]
    public function review(int $id, string $decision): JsonResponse
    {
        $this->requireBeta();
        $this->catalogue->moderate($id, 'approve' === $decision);

        return $this->json(['status' => 'approve' === $decision ? 'approved' : 'rejected']);
    }

    #[Route('/{id}/cover', name: 'api_admin_catalogue_cover', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function cover(int $id): Response
    {
        $this->requireBeta();
        $photo = $this->catalogue->coverEvidence($id);
        if (null === $photo) {
            throw $this->createNotFoundException();
        }

        return new Response($photo, Response::HTTP_OK, [
            'Content-Type' => 'image/jpeg',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function requireBeta(): void
    {
        if (!$this->pilot->isEnabled()) {
            throw $this->createNotFoundException();
        }
    }
}
