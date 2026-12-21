<?php

declare(strict_types=1);

namespace App\Controller\Api\Content;

use App\Entity\LegalPage;
use App\Repository\LegalPageRepository;
use DateTimeImmutable;
use DateTimeInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/legal')]
final class LegalPageController extends AbstractController
{
    public function __construct(
        private readonly LegalPageRepository $legalPageRepository,
    ) {
    }

    #[Route('/{slug}', name: 'api_legal_get', methods: ['GET'])]
    public function getBySlug(string $slug): JsonResponse
    {
        $page = $this->legalPageRepository->findBySlug($slug);

        if (!$page) {
            return $this->json(['error' => 'not_found', 'message' => 'Page introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'slug' => $page->getSlug(),
            'title' => $page->getTitle(),
            'content' => $page->getContent(),
            'updatedAt' => $page->getUpdatedAt()->format(DateTimeInterface::ATOM),
        ]);
    }

    #[Route('', name: 'api_admin_legal_list', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN', message: 'Access denied. Admin only.')]
    public function listAll(): JsonResponse
    {
        $pages = $this->legalPageRepository->findAllSorted();

        return $this->json([
            'pages' => array_map(static fn (LegalPage $p) => [
                'slug' => $p->getSlug(),
                'title' => $p->getTitle(),
                'content' => $p->getContent(),
                'updatedAt' => $p->getUpdatedAt()->format(DateTimeInterface::ATOM),
            ], $pages),
        ]);
    }

    #[Route('/{slug}', name: 'api_admin_legal_update', methods: ['PUT'])]
    #[IsGranted('ROLE_ADMIN', message: 'Access denied. Admin only.')]
    public function update(string $slug, Request $request): JsonResponse
    {
        $page = $this->legalPageRepository->findBySlug($slug);

        if (!$page) {
            return $this->json(['error' => 'not_found', 'message' => 'Page introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true, 512, \JSON_THROW_ON_ERROR);

        if (isset($data['title']) && '' !== trim((string) $data['title'])) {
            $page->setTitle(trim((string) $data['title']));
        }

        if (\array_key_exists('content', $data)) {
            $page->setContent(null !== $data['content'] ? (string) $data['content'] : null);
        }

        $page->setUpdatedAt(new DateTimeImmutable());
        $this->legalPageRepository->save($page, true);

        return $this->json([
            'slug' => $page->getSlug(),
            'title' => $page->getTitle(),
            'content' => $page->getContent(),
            'updatedAt' => $page->getUpdatedAt()->format(DateTimeInterface::ATOM),
        ]);
    }
}
