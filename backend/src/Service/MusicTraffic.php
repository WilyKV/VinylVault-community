<?php

declare(strict_types=1);

namespace App\Service;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception;
use Psr\Log\LoggerInterface;

final readonly class MusicTraffic
{
    private const HOUR = 3600;

    private const RETENTION = 14 * 24 * self::HOUR;

    public function __construct(private Connection $db, private LoggerInterface $logger)
    {
    }

    public function record(string $provider, ?int $status): void
    {
        $now = time();
        $throttled = 429 === $status;

        try {
            $this->db->executeStatement(
                'INSERT INTO music_traffic_hour (bucket, provider, requests, local_throttles, upstream_throttles, failures, last_upstream_throttle_at) VALUES (?, ?, ?, ?, ?, ?, ?) AS incoming
                 ON DUPLICATE KEY UPDATE requests = music_traffic_hour.requests + incoming.requests,
                 local_throttles = music_traffic_hour.local_throttles + incoming.local_throttles,
                 upstream_throttles = music_traffic_hour.upstream_throttles + incoming.upstream_throttles,
                 failures = music_traffic_hour.failures + incoming.failures,
                 last_upstream_throttle_at = GREATEST(music_traffic_hour.last_upstream_throttle_at, incoming.last_upstream_throttle_at)',
                [$now - $now % self::HOUR, $provider, (int) (null !== $status), (int) (null === $status), (int) $throttled, (int) (0 === $status || $status >= 500), $throttled ? $now : 0],
            );
        } catch (Exception) {
            $this->logger->warning('music.traffic_write_failed', ['provider' => $provider]);
        }
    }

    /**
     * @return list<array{hour: int, provider: string, requests: int, localThrottles: int, upstreamThrottles: int, failures: int, lastUpstreamThrottleAt: int}>
     */
    public function recent(): array
    {
        $now = time();
        $since = $now - $now % self::HOUR - self::RETENTION + self::HOUR;

        return array_map(static fn (array $row): array => [
            'hour' => (int) $row['bucket'],
            'provider' => (string) $row['provider'],
            'requests' => (int) $row['requests'],
            'localThrottles' => (int) $row['local_throttles'],
            'upstreamThrottles' => (int) $row['upstream_throttles'],
            'failures' => (int) $row['failures'],
            'lastUpstreamThrottleAt' => (int) $row['last_upstream_throttle_at'],
        ], $this->db->fetchAllAssociative('SELECT * FROM music_traffic_hour WHERE bucket >= ? ORDER BY bucket DESC, provider', [$since]));
    }

    public function prune(): void
    {
        try {
            $this->db->executeStatement('DELETE FROM music_traffic_hour WHERE bucket < ?', [time() - self::RETENTION]);
        } catch (Exception) {
            $this->logger->warning('music.traffic_prune_failed');
        }
    }
}
