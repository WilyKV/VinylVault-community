<?php

declare(strict_types=1);

namespace App\Service;

use Doctrine\DBAL\Connection;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

class PreviewQueue
{
    public function __construct(
        private readonly Connection $db,
        private readonly DeezerService $deezer,
        private readonly bool $deezerAudioEnabled = true,
    ) {
    }

    public function enqueue(int $owner, ?int $vinylId = null, bool $force = false): int
    {
        if (!$this->deezerAudioEnabled) {
            return 0;
        }

        $sql = 'INSERT IGNORE INTO preview_job (track_id) SELECT t.id FROM track t INNER JOIN vinyl v ON v.id = t.vinyl_id WHERE v.user_id = ?';
        $params = [$owner];
        if (null !== $vinylId) {
            $sql .= ' AND v.id = ?';
            $params[] = $vinylId;
        }
        if (!$force) {
            $sql .= ' AND t.deezer_preview_url IS NULL';
        }

        if ($force) {
            $sql .= ' ON DUPLICATE KEY UPDATE available_at = IF(failed = 1 OR last_error IS NOT NULL, 0, available_at), attempts = 0, failed = 0, last_error = NULL';
        }

        return $this->db->executeStatement($sql, $params);
    }

    /**
     * @return array{processed: int, pending: bool, delay: int}
     */
    public function run(?int $owner = null): array
    {
        if (!$this->deezerAudioEnabled) {
            return ['processed' => 0, 'pending' => false, 'delay' => 12];
        }

        $started = microtime(true);
        $processed = 0;
        $delay = 12;
        $from = ' FROM preview_job j INNER JOIN track t ON t.id = j.track_id INNER JOIN vinyl v ON v.id = t.vinyl_id';
        $where = null === $owner ? ' WHERE 1=1' : ' WHERE v.user_id = ?';
        $params = null === $owner ? [] : [$owner];
        while ($processed < 5 && microtime(true) - $started < 4) {
            $row = $this->db->fetchAssociative('SELECT j.track_id, j.attempts, t.title, v.artist, v.user_id'.$from.$where.' AND j.failed = 0 AND j.available_at <= UNIX_TIMESTAMP() ORDER BY j.available_at, j.track_id LIMIT 1', $params);
            if (!$row) {
                break;
            }
            $id = (int) $row['track_id'];
            $claimed = $this->db->executeStatement('UPDATE preview_job SET last_error = NULL, last_attempt_at = UNIX_TIMESTAMP(), available_at = UNIX_TIMESTAMP() + 30 WHERE track_id = ? AND failed = 0 AND available_at <= UNIX_TIMESTAMP()', [$id]);
            if (1 !== $claimed) {
                break;
            }

            try {
                $preview = $this->deezer->searchTrackPreview($row['artist'], $row['title'], (int) $row['user_id']);
            } catch (TooManyRequestsHttpException $e) {
                $delay = max(12, (int) ($e->getHeaders()['Retry-After'] ?? 60));
                $this->db->executeStatement('UPDATE preview_job SET available_at = UNIX_TIMESTAMP() + ? WHERE track_id = ?', [$delay, $id]);
                break;
            } catch (RuntimeException) {
                $attempt = (int) $row['attempts'] + 1;
                $delay = [60, 120, 240, 480][$attempt - 1] ?? 960;
                $this->db->executeStatement('UPDATE preview_job SET available_at = UNIX_TIMESTAMP() + ?, attempts = ?, last_error = ?, failed = ? WHERE track_id = ?', [$delay, $attempt, 'upstream', (int) ($attempt >= 5), $id]);
                break;
            }
            if (null === $preview['previewUrl'] && 0 === (int) $row['attempts']) {
                $this->db->executeStatement('UPDATE preview_job SET available_at = UNIX_TIMESTAMP() + 604800, attempts = 1, last_error = ? WHERE track_id = ?', ['no_match', $id]);
                ++$processed;
                continue;
            }
            if (null !== $preview['previewUrl']) {
                $this->db->update('track', ['deezer_preview_url' => $preview['previewUrl'], 'deezer_track_id' => $preview['trackId']], ['id' => $id]);
            }
            $this->db->delete('preview_job', ['track_id' => $id]);
            ++$processed;
        }
        $pending = (bool) $this->db->fetchOne('SELECT 1'.$from.$where.' AND j.failed = 0 AND j.available_at <= UNIX_TIMESTAMP() LIMIT 1', $params);

        return ['processed' => $processed, 'pending' => $pending, 'delay' => $delay];
    }
}
