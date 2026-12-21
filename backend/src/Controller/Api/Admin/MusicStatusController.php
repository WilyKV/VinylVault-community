<?php

declare(strict_types=1);

namespace App\Controller\Api\Admin;

use App\Entity\User;
use App\Service\MusicTraffic;
use App\Service\OutboundBudget;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[IsGranted('ROLE_ADMIN')]
final class MusicStatusController
{
    #[Route('/api/admin/music-status', methods: ['GET'])]
    public function status(Connection $db, OutboundBudget $budget, MusicTraffic $traffic): JsonResponse
    {
        $jobs = $db->fetchAssociative('SELECT COUNT(*) AS total, SUM(failed) AS failed, SUM(failed = 0 AND available_at <= UNIX_TIMESTAMP()) AS ready FROM preview_job');
        $tracks = $db->fetchAssociative('SELECT COUNT(*) AS total, COUNT(deezer_preview_url) AS previews FROM track');

        return new JsonResponse([
            'providers' => $budget->snapshot(),
            'traffic' => $traffic->recent(),
            'jobs' => array_map('intval', $jobs ?: []),
            'tracks' => array_map('intval', $tracks ?: []),
        ], 200, ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/api/admin/music-status/retry', methods: ['POST'])]
    public function retry(Connection $db): JsonResponse
    {
        $count = $db->executeStatement('UPDATE preview_job SET failed = 0, attempts = 0, available_at = UNIX_TIMESTAMP(), last_error = NULL WHERE failed = 1 ORDER BY track_id LIMIT 100');

        return new JsonResponse(['queued' => $count]);
    }

    #[Route('/api/admin/music-status/deezer-beta', name: 'api_admin_private_deezer_beta', methods: ['PATCH'], format: 'json')]
    public function setPrivateDeezerBeta(Request $request, #[CurrentUser] User $admin, EntityManagerInterface $entityManager): JsonResponse
    {
        $enabled = $request->toArray()['enabled'] ?? null;
        if (!\is_bool($enabled)) {
            return new JsonResponse(['message' => 'Indique si le lecteur Deezer privé doit être activé.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $admin->setPrivateDeezerBetaEnabled($enabled);
        $entityManager->flush();

        return new JsonResponse(['enabled' => $admin->isPrivateDeezerBetaEnabled()], headers: ['Cache-Control' => 'private, no-store']);
    }
}
