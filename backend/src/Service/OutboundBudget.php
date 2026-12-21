<?php

declare(strict_types=1);

namespace App\Service;

use Doctrine\DBAL\Connection;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

final readonly class OutboundBudget
{
    private const PER_MINUTE = ['discogs' => 40, 'deezer' => 25];

    private const PER_ACCOUNT = 15;

    private const CONCURRENCY = 2;

    public function __construct(private Connection $connection)
    {
    }

    /**
     * @return array<string, array{used: int, limit: int, concurrent: int, retryAfter: int}>
     */
    public function snapshot(): array
    {
        $now = time();
        $result = [];
        foreach ($this->connection->fetchAllAssociative('SELECT provider, state FROM outbound_window') as $row) {
            $provider = (string) $row['provider'];
            if (!isset(self::PER_MINUTE[$provider])) {
                continue;
            }
            $state = json_decode((string) $row['state'], true, 16, \JSON_THROW_ON_ERROR);
            $result[$provider] = [
                'used' => \count(array_filter($state['events'] ?? [], static fn (array $event): bool => $event[0] > $now - 60)),
                'limit' => self::PER_MINUTE[$provider],
                'concurrent' => \count(array_filter($state['active'] ?? [], static fn (int $until): bool => $until > $now)),
                'retryAfter' => max(0, (int) ($state['pause'] ?? 0) - $now),
            ];
        }

        return $result;
    }

    public function acquire(string $provider, ?int $userId): string
    {
        $lease = bin2hex(random_bytes(12));
        $this->change($provider, static function (array $state) use ($provider, $userId, $lease): array {
            $now = time();
            $events = array_values(array_filter($state['events'] ?? [], static fn (array $event): bool => $event[0] > $now - 60));
            $active = array_filter($state['active'] ?? [], static fn (int $until): bool => $until > $now);
            $retry = ($state['pause'] ?? 0) - $now;
            if (\count($events) >= self::PER_MINUTE[$provider]) {
                $retry = max($retry, $events[0][0] + 60 - $now);
            }
            if (null !== $userId) {
                // Only queued previews pass an owner on Deezer. Reserve capacity for playback.
                if ('deezer' === $provider) {
                    $background = array_values(array_filter($events, static fn (array $event): bool => null !== $event[1]));
                    if (\count($background) >= 10) {
                        $retry = max($retry, $background[0][0] + 60 - $now);
                    }
                }
                $own = array_values(array_filter($events, static fn (array $event): bool => $event[1] === $userId));
                if (\count($own) >= ('deezer' === $provider ? 8 : self::PER_ACCOUNT)) {
                    $retry = max($retry, $own[0][0] + 60 - $now);
                }
            }
            if (\count($active) >= self::CONCURRENCY) {
                $retry = max($retry, 2);
            }
            if ($retry > 0) {
                throw new TooManyRequestsHttpException($retry, 'External request budget exhausted');
            }
            $events[] = [$now, $userId];
            $active[$lease] = $now + 12;

            return ['events' => $events, 'active' => $active];
        });

        return $lease;
    }

    public function release(string $provider, string $lease, int $delay): void
    {
        $this->change($provider, static function (array $state) use ($lease, $delay): array {
            unset($state['active'][$lease]);
            if ($delay > 0) {
                $state['pause'] = max($state['pause'] ?? 0, time() + $delay);
            }

            return $state;
        });
    }

    // Only the small JSON update holds the row lock. Network I/O is outside this transaction.
    private function change(string $provider, callable $update): void
    {
        $this->connection->transactional(static function (Connection $db) use ($provider, $update): void {
            $raw = $db->fetchOne('SELECT state FROM outbound_window WHERE provider = ? FOR UPDATE', [$provider]);
            if (!\is_string($raw)) {
                throw new RuntimeException('Missing outbound window');
            }
            $next = $update(json_decode($raw, true, 16, \JSON_THROW_ON_ERROR));
            $db->update('outbound_window', ['state' => json_encode($next, \JSON_THROW_ON_ERROR)], ['provider' => $provider]);
        });
    }
}
