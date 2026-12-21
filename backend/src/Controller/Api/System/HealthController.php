<?php

declare(strict_types=1);

namespace App\Controller\Api\System;

use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Connection;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

#[Route('/api/health', name: 'api_health', methods: ['GET'])]
final class HealthController extends AbstractController
{
    public function __construct(
        private readonly Connection $connection,
        private readonly CacheItemPoolInterface $cache,
    ) {
    }

    public function __invoke(): JsonResponse
    {
        $checks = [
            'database' => $this->checkDatabase(),
            'cache' => $this->checkCache(),
        ];

        $allOk = !\in_array(false, $checks, true);

        return $this->json([
            'release' => '2026.12.12.1',
            'status' => $allOk ? 'ok' : 'degraded',
            'checks' => $checks,
            'timestamp' => (new DateTimeImmutable())->format(DateTimeInterface::ATOM),
        ], $allOk ? Response::HTTP_OK : Response::HTTP_SERVICE_UNAVAILABLE);
    }

    private function checkDatabase(): bool
    {
        try {
            $windows = $this->connection->fetchOne("SELECT COUNT(*) FROM outbound_window WHERE provider IN ('discogs', 'deezer')");
            $this->connection->executeQuery('SELECT track_id FROM preview_job LIMIT 0');

            return 2 === (int) $windows;
        } catch (Throwable) {
            return false;
        }
    }

    private function checkCache(): bool
    {
        try {
            $item = $this->cache->getItem('health_check_ping');
            $item->set('pong');
            $item->expiresAfter(10);
            $this->cache->save($item);

            return true;
        } catch (Throwable) {
            return false;
        }
    }
}
