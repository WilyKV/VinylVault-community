<?php

declare(strict_types=1);

namespace App\Repository;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\DBAL\ParameterType;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * @phpstan-type Metadata array{artist: string, title: string, barcode: ?string, year: ?int, label: ?string, catalogue_number: ?string, edition_country?: ?string, record_size?: ?int, no_visible_barcode?: bool, genre?: ?string}
 * @phpstan-type Release array{id: int, artist: string, title: string, barcode: ?string, year: ?int, label: ?string, catalogueNumber: ?string, editionCountry: ?string, recordSize: ?int, genre: ?string, collectionCount: ?int, revision: int, source: string, sourceReference: ?string, shopPriceCents: ?int, shopName: ?string, observedAt: ?string}
 * @phpstan-type Evidence array{jpeg: ?string, shopPriceCents: ?int, shopName: ?string, observedAt: ?string}
 * @phpstan-type EditionImportResult 'inserted'|'updated'|'linked'|'unchanged'|'ambiguous'
 */
final readonly class CatalogueRepository
{
    public const DISCOVERY_CREDITS = 5;

    private const OPTIONAL_EDITION_FIELDS = ['year', 'label', 'catalogue_number', 'edition_country', 'record_size', 'genre'];

    private const IMPORT_EDITION_FIELDS = ['artist', 'title', 'barcode', ...self::OPTIONAL_EDITION_FIELDS];

    private const PUBLIC_SOURCE = "r.source IN ('community', 'musicbrainz', 'discogs_dump')";

    public function __construct(private Connection $db)
    {
    }

    /** @return list<Release> */
    public function search(string $query, ?string $barcode, bool $independentOnly = false): array
    {
        $sourceFilter = $independentOnly ? ' AND '.self::PUBLIC_SOURCE : '';
        if (null !== $barcode) {
            $rows = $this->db->fetchAllAssociative('SELECT r.* FROM catalogue_release r WHERE r.canonical_barcode = ?'.$sourceFilter.' ORDER BY r.year, r.label, r.id LIMIT 30', [self::canonicalBarcode($barcode)]);
        } else {
            [$where, $parameters] = self::queryFilters($query);
            if ([] === $where) {
                return [];
            }
            $rows = $this->db->fetchAllAssociative('SELECT r.* FROM catalogue_release r WHERE '.implode(' AND ', $where).$sourceFilter.' ORDER BY r.artist, r.title, r.year, r.id LIMIT 30', $parameters);
        }

        return array_map(self::formatRelease(...), $rows);
    }

    /** @return array{total: int, genres: list<array{name: string, count: int}>, unclassified: int, releases: list<Release>, hasMore: bool} */
    public function browse(string $query, string $genre, string $view, int $page): array
    {
        $genres = [];
        $total = $unclassified = 0;
        foreach ($this->db->fetchAllAssociative('SELECT r.genre, COUNT(*) AS count FROM catalogue_release r WHERE '.self::PUBLIC_SOURCE.' GROUP BY r.genre ORDER BY r.genre') as $row) {
            $count = (int) $row['count'];
            $total += $count;
            if (null === $row['genre']) {
                $unclassified = $count;
            } else {
                $genres[] = ['name' => (string) $row['genre'], 'count' => $count];
            }
        }

        [$where, $parameters] = self::queryFilters($query);
        $where[] = self::PUBLIC_SOURCE;
        if ('__none__' === $genre) {
            $where[] = 'r.genre IS NULL';
        } elseif ('' !== $genre) {
            $where[] = 'r.genre = ?';
            $parameters[] = $genre;
        }

        $filter = implode(' AND ', $where);
        if ('popular' === $view) {
            $rows = $this->db->fetchAllAssociative(
                "SELECT r.*, COUNT(DISTINCT v.user_id) AS collection_count FROM catalogue_release r
                JOIN vinyl v ON v.catalogue_release_id = r.id AND v.status = 'OWNED'
                WHERE ".$filter.' GROUP BY r.id ORDER BY collection_count DESC, r.id DESC LIMIT 10',
                $parameters,
            );
        } elseif ('recent' === $view) {
            $rows = $this->db->fetchAllAssociative('SELECT r.* FROM catalogue_release r WHERE '.$filter.' ORDER BY r.id DESC LIMIT 10', $parameters);
        } else {
            $offset = 20 * ($page - 1);
            $rows = $this->db->fetchAllAssociative('SELECT r.* FROM catalogue_release r WHERE '.$filter.' ORDER BY r.artist, r.title, r.year, r.id LIMIT 21 OFFSET '.$offset, $parameters);
        }

        return [
            'total' => $total,
            'genres' => $genres,
            'unclassified' => $unclassified,
            'releases' => array_map(self::formatRelease(...), \array_slice($rows, 0, 20)),
            'hasMore' => \count($rows) > 20,
        ];
    }

    /** @return array{list<string>, list<?string>} */
    private static function queryFilters(string $query): array
    {
        if (preg_match('/^\d{8,14}$/D', $query)) {
            return [['r.canonical_barcode = ?'], [self::canonicalBarcode($query)]];
        }

        $terms = preg_split('/\s+/u', trim($query), 6, \PREG_SPLIT_NO_EMPTY) ?: [];
        $fields = "CONCAT_WS(' ', r.artist, r.title, r.label, r.catalogue_number, r.barcode, r.genre)";

        return [
            array_fill(0, \count($terms), $fields." LIKE ? ESCAPE '!'"),
            array_map(static fn (string $term): string => '%'.strtr($term, ['!' => '!!', '%' => '!%', '_' => '!_']).'%', $terms),
        ];
    }

    public function collectionEditionId(?int $releaseId, ?string $barcode, string $artist, string $title): ?int
    {
        if (null !== $releaseId) {
            $matched = $this->db->fetchOne('SELECT r.id FROM catalogue_release r WHERE r.id = ? AND r.artist = ? AND r.title = ? AND '.self::PUBLIC_SOURCE, [$releaseId, trim($artist), trim($title)]);

            return false === $matched ? null : (int) $matched;
        }

        $canonical = self::canonicalBarcode($barcode);
        if (null === $canonical) {
            return null;
        }

        $matches = $this->db->fetchFirstColumn('SELECT r.id FROM catalogue_release r WHERE r.canonical_barcode = ? AND '.self::PUBLIC_SOURCE.' LIMIT 2', [$canonical]);

        return 1 === \count($matches) ? (int) $matches[0] : null;
    }

    /**
     * @param Metadata $metadata
     * @param ?Evidence $evidence
     */
    public function submit(int $contributor, array $metadata, ?int $targetId, ?int $revision, ?array $evidence = null, bool $independentOnly = false): int
    {
        if (null !== $targetId) {
            $target = $this->db->fetchAssociative('SELECT * FROM catalogue_release WHERE id = ?', [$targetId]);
            if ($target && $independentOnly && 'discogs_cc0' === $target['source']) {
                throw new NotFoundHttpException('Fiche introuvable.');
            }
            if (!$target || (int) $target['revision'] !== $revision) {
                throw new ConflictHttpException('Cette fiche a changé. Recharge-la avant de proposer une correction.');
            }
            $metadata['barcode'] ??= $target['barcode'];
            $metadata['year'] ??= null === $target['year'] ? null : (int) $target['year'];
            $metadata['label'] ??= $target['label'];
            $metadata['catalogue_number'] ??= $target['catalogue_number'];
            $metadata['edition_country'] ??= $target['edition_country'];
            $metadata['record_size'] ??= isset($target['record_size']) ? (int) $target['record_size'] : null;
            if (!\array_key_exists('genre', $metadata)) {
                $metadata['genre'] = $target['genre'];
            }
            $price = $evidence['shopPriceCents'] ?? null;
            $changesPrice = null !== $price && ($price !== (int) $target['shop_price_cents'] || ($evidence['shopName'] ?? null) !== $target['shop_name']);
            $changesGenre = mb_strtolower($metadata['genre'] ?? '') !== mb_strtolower($target['genre'] ?? '');
            if ($target['fingerprint'] === self::fingerprint($metadata) && !$changesPrice && !$changesGenre) {
                throw new ConflictHttpException('La proposition doit apporter une correction à la fiche.');
            }
        } elseif ($this->db->fetchOne('SELECT id FROM catalogue_release WHERE legacy_discogs = 0 AND (fingerprint = ? OR canonical_barcode = ?)', [self::fingerprint($metadata), self::canonicalBarcode($metadata['barcode'])]) || $this->alreadyDescribedWithoutBarcode($metadata, independentOnly: true)) {
            throw new ConflictHttpException('Cette édition est déjà décrite. Propose un complément sur sa fiche.');
        }

        $fingerprint = hash('sha256', implode(':', [
            (string) $targetId, (string) $revision, self::fingerprint($metadata),
            (string) ($evidence['shopPriceCents'] ?? ''), (string) ($evidence['shopName'] ?? ''),
            ...(isset($metadata['genre']) ? [mb_strtolower($metadata['genre'])] : []),
        ]));

        try {
            return $this->db->transactional(function () use ($contributor, $targetId, $revision, $metadata, $fingerprint, $evidence): int {
                $this->db->insert('catalogue_contribution', [
                    'contributor_id' => $contributor,
                    'target_id' => $targetId,
                    'target_revision' => $revision,
                    'metadata' => json_encode($metadata, \JSON_THROW_ON_ERROR),
                    'fingerprint' => $fingerprint,
                    'status' => 'pending',
                    'shop_price_cents' => $evidence['shopPriceCents'] ?? null,
                    'shop_name' => $evidence['shopName'] ?? null,
                    'observed_at' => $evidence['observedAt'] ?? null,
                ]);
                $id = (int) $this->db->lastInsertId();
                if (isset($evidence['jpeg'])) {
                    $this->db->insert('catalogue_cover_evidence', ['contribution_id' => $id, 'jpeg' => $evidence['jpeg']], ['jpeg' => ParameterType::BINARY]);
                }

                return $id;
            });
        } catch (UniqueConstraintViolationException) {
            return (int) $this->db->fetchOne('SELECT id FROM catalogue_contribution WHERE contributor_id = ? AND fingerprint = ?', [$contributor, $fingerprint]);
        }
    }

    /** @return list<array{id: int, proposed: Release, current: ?Release, hasCoverEvidence: bool, noVisibleBarcode: bool, eligibleForCredit: bool}> */
    public function pending(int $after): array
    {
        $rows = $this->db->fetchAllAssociative("SELECT c.id, c.target_id, c.metadata, c.shop_price_cents, c.shop_name, c.observed_at, EXISTS(SELECT 1 FROM catalogue_cover_evidence p WHERE p.contribution_id = c.id) AS has_cover FROM catalogue_contribution c WHERE c.status = 'pending' AND c.id > ? ORDER BY c.id LIMIT 30", [$after]);

        return array_map(function (array $row): array {
            $metadata = self::decodeMetadata((string) $row['metadata']);
            $barcode = self::canonicalBarcode($metadata['barcode']);

            return [
                'id' => (int) $row['id'],
                'proposed' => self::formatRelease(['id' => 0, 'revision' => 0, 'source' => 'community', 'source_reference' => null] + $metadata + $row),
                'current' => null === $row['target_id'] ? null : $this->findRelease((int) $row['target_id']),
                'noVisibleBarcode' => $metadata['no_visible_barcode'] ?? false,
                'hasCoverEvidence' => (bool) $row['has_cover'],
                'eligibleForCredit' => self::hasDiscoveryProof($row) && null !== $barcode
                    && !$this->db->fetchOne('SELECT 1 FROM catalogue_known_barcode WHERE code = ?', [$barcode])
                    && !$this->alreadyDescribedWithoutBarcode($metadata),
            ];
        }, $rows);
    }

    public function coverEvidence(int $id): ?string
    {
        $result = $this->db->fetchOne("SELECT p.jpeg FROM catalogue_cover_evidence p JOIN catalogue_contribution c ON c.id = p.contribution_id WHERE p.contribution_id = ? AND c.status = 'pending'", [$id]);
        if (\is_resource($result)) {
            $result = stream_get_contents($result);
        }

        return \is_string($result) ? $result : null;
    }

    public function moderate(int $id, bool $approve): void
    {
        try {
            $this->db->transactional(function () use ($id, $approve): void {
                $entry = $this->db->fetchAssociative('SELECT c.*, EXISTS(SELECT 1 FROM catalogue_cover_evidence p WHERE p.contribution_id = c.id) AS has_cover FROM catalogue_contribution c WHERE c.id = ? FOR UPDATE', [$id]);
                if (!$entry) {
                    throw new NotFoundHttpException('Proposition introuvable.');
                }

                $decision = $approve ? 'approved' : 'rejected';
                if ($entry['status'] === $decision) {
                    return;
                }
                if ('pending' !== $entry['status']) {
                    throw new ConflictHttpException('Cette proposition a déjà été traitée.');
                }

                $credit = $points = 0;
                if ($approve) {
                    [$credit, $points] = $this->publish(self::decodeMetadata((string) $entry['metadata']), $entry);
                }
                $this->db->update('catalogue_contribution', ['status' => $decision, 'earned_credit' => $credit, 'completion_points' => $points], ['id' => $id]);
                $this->db->delete('catalogue_cover_evidence', ['contribution_id' => $id]);
            });
        } catch (UniqueConstraintViolationException) {
            throw new ConflictHttpException('Une édition identique est déjà publiée. Tu peux refuser ce doublon.');
        }
    }

    /**
     * @return array{pending: int, approved: int, rejected: int, creditsEarned: int, discoveryCredits: int, completionPoints: int, profilePoints: int}
     */
    public function progress(int $contributor): array
    {
        $counts = $this->db->fetchAllKeyValue('SELECT status, COUNT(*) FROM catalogue_contribution WHERE contributor_id = ? GROUP BY status', [$contributor]);
        $scores = $this->db->fetchAssociative("SELECT COALESCE(SUM(earned_credit), 0) AS credits, COALESCE(SUM(completion_points), 0) AS points FROM catalogue_contribution WHERE contributor_id = ? AND status = 'approved'", [$contributor]);
        $credits = (int) ($scores['credits'] ?? 0);
        $points = (int) ($scores['points'] ?? 0);

        return [
            'pending' => (int) ($counts['pending'] ?? 0),
            'approved' => (int) ($counts['approved'] ?? 0),
            'rejected' => (int) ($counts['rejected'] ?? 0),
            'creditsEarned' => $credits,
            'discoveryCredits' => self::DISCOVERY_CREDITS,
            'completionPoints' => $points,
            'profilePoints' => $credits + $points,
        ];
    }

    /**
     * Inserts only new CC0 editions and preserves any community edits.
     *
     * @param Metadata $metadata
     */
    public function seedMusicBrainz(array $metadata, string $releaseId): bool
    {
        return 'inserted' === $this->importEdition($metadata, 'musicbrainz', $releaseId);
    }

    /** @param Metadata $metadata */
    public function seedDiscogsCc0(array $metadata, int $releaseId): bool
    {
        return $this->seed($metadata, 'discogs_cc0', (string) $releaseId);
    }

    /**
     * @param Metadata $metadata
     * @param 'discogs_dump'|'musicbrainz' $source
     *
     * @return EditionImportResult
     */
    public function importEdition(array $metadata, string $source, string $reference, ?string $discogsReference = null): string
    {
        unset($metadata['no_visible_barcode']);

        try {
            return $this->db->transactional(function () use ($metadata, $source, $reference, $discogsReference): string {
                $barcode = self::canonicalBarcode($metadata['barcode']);
                $reserved = $this->reserveBarcode($barcode);
                $result = $this->reconcileEdition($metadata, $source, $reference, $discogsReference, $barcode);
                // A rejected or ignored barcode must not consume discovery credit.
                if ($reserved && !$this->db->fetchOne('SELECT 1 FROM catalogue_release WHERE canonical_barcode = ? LIMIT 1', [$barcode])) {
                    $this->db->delete('catalogue_known_barcode', ['code' => $barcode]);
                }

                return $result;
            });
        } catch (UniqueConstraintViolationException) {
            return 'ambiguous';
        }
    }

    /**
     * @param Metadata $metadata
     *
     * @return EditionImportResult
     */
    private function reconcileEdition(array $metadata, string $source, string $reference, ?string $discogsReference, ?string $barcode): string
    {
        $release = $this->sourceEdition($source, $reference);
        $known = null !== $release;

        if (!$known) {
            $release = null !== $discogsReference ? $this->sourceEdition('discogs_dump', $discogsReference) : null;
            if (null !== $release && null !== $barcode && isset($release['canonical_barcode']) && $barcode !== $release['canonical_barcode']) {
                return 'ambiguous';
            }
            if (null === $release) {
                $matches = $this->matchingImports($metadata, $barcode);
                if (null === $matches || \count($matches) > 1) {
                    return 'ambiguous';
                }
                $release = $matches[0] ?? null;
            }
        }

        if (null === $release) {
            $this->db->insert('catalogue_release', $metadata + [
                'canonical_barcode' => $barcode,
                'fingerprint' => self::fingerprint($metadata),
                'source' => $source,
                'source_reference' => $reference,
            ]);
            $this->addEditionSource((int) $this->db->lastInsertId(), $source, $reference);

            return 'inserted';
        }

        if (!$known) {
            if ($this->db->fetchOne('SELECT 1 FROM catalogue_source_edition WHERE release_id = ? AND source = ?', [(int) $release['id'], $source])) {
                return 'ambiguous';
            }
            $this->addEditionSource((int) $release['id'], $source, $reference);
        }
        $primary = $source === $release['source'] && $reference === $release['source_reference'];
        if ($this->updateImportedEdition($release, $metadata, $primary)) {
            return 'updated';
        }

        return $known ? 'unchanged' : 'linked';
    }

    /** @return array<string|int, true> */
    public function importReferences(string $source): array
    {
        return array_fill_keys($this->db->fetchFirstColumn('SELECT source_reference FROM catalogue_source_edition WHERE source = ?', [$source]), true);
    }

    /** @return ?array<string, mixed> */
    private function sourceEdition(string $source, string $reference): ?array
    {
        $row = $this->db->fetchAssociative('SELECT r.* FROM catalogue_source_edition s JOIN catalogue_release r ON r.id = s.release_id WHERE s.source = ? AND s.source_reference = ? FOR UPDATE', [$source, $reference]);

        return $row ?: null;
    }

    private function addEditionSource(int $releaseId, string $source, string $reference): void
    {
        $this->db->insert('catalogue_source_edition', ['release_id' => $releaseId, 'source' => $source, 'source_reference' => $reference]);
    }

    /**
     * @param Metadata $metadata
     *
     * @return ?list<array<string, mixed>>
     */
    private function matchingImports(array $metadata, ?string $barcode): ?array
    {
        $fingerprint = $this->db->fetchAssociative('SELECT * FROM catalogue_release WHERE legacy_discogs = 0 AND fingerprint = ? FOR UPDATE', [self::fingerprint($metadata)]);
        if ($fingerprint) {
            return [$fingerprint];
        }

        $catalogueNumber = mb_strtolower($metadata['catalogue_number'] ?? '');
        if (null === $barcode && \in_array($catalogueNumber, ['', 'none', 'n/a'], true)) {
            return [];
        }

        $identity = null !== $barcode ? 'canonical_barcode = ?' : 'catalogue_number = ?';
        $rows = $this->db->fetchAllAssociative('SELECT * FROM catalogue_release WHERE legacy_discogs = 0 AND artist = ? AND title = ? AND '.$identity.' FOR UPDATE', [$metadata['artist'], $metadata['title'], $barcode ?? $metadata['catalogue_number']]);

        $compatible = array_values(array_filter($rows, static function (array $row) use ($metadata, $barcode): bool {
            if (null === $barcode && (null === $metadata['label'] || null === $row['label'])) {
                return false;
            }
            if (null !== $barcode && null === $row['catalogue_number'] && null === $metadata['catalogue_number'] && (null === $row['year'] || null === $metadata['year'])) {
                return false;
            }
            foreach (['year', 'label', 'catalogue_number', 'edition_country', 'record_size'] as $field) {
                if (isset($row[$field], $metadata[$field]) && mb_strtolower((string) $row[$field]) !== mb_strtolower((string) $metadata[$field])) {
                    return false;
                }
            }

            return true;
        }));

        return [] !== $rows && [] === $compatible ? null : $compatible;
    }

    /**
     * @param array<string, mixed> $release
     * @param Metadata $metadata
     */
    private function updateImportedEdition(array $release, array $metadata, bool $primary): bool
    {
        if ($this->db->fetchOne("SELECT 1 FROM catalogue_contribution WHERE target_id = ? AND status = 'pending' LIMIT 1", [(int) $release['id']])) {
            return false;
        }

        $moderatedFields = json_decode((string) ($release['moderated_fields'] ?? '[]'), true, flags: \JSON_THROW_ON_ERROR);
        /** @var Metadata $edition */
        $edition = [];
        $changed = false;
        foreach (self::IMPORT_EDITION_FIELDS as $field) {
            $current = $release[$field];
            $canUpdate = !\in_array($field, $moderatedFields, true) && ($primary || null === $current);
            $value = $canUpdate ? ($metadata[$field] ?? $current) : $current;
            $edition[$field] = $value;
            $changed = $changed || (string) $value !== (string) $current;
        }
        if (!$changed) {
            return false;
        }

        $this->db->update('catalogue_release', $edition + [
            'canonical_barcode' => self::canonicalBarcode($edition['barcode']),
            'fingerprint' => self::fingerprint($edition),
            'revision' => (int) $release['revision'] + 1,
        ], ['id' => (int) $release['id']]);

        return true;
    }

    /** @return list<array{name: string, points: int, discoveries: int}> */
    public function leaderboard(): array
    {
        $rows = $this->db->fetchAllAssociative("SELECT u.display_name, COUNT(CASE WHEN c.earned_credit > 0 THEN 1 END) AS discoveries, SUM(c.earned_credit + c.completion_points) AS points FROM catalogue_contribution c JOIN `user` u ON u.id = c.contributor_id WHERE c.status = 'approved' AND u.catalogue_public_profile = 1 AND TRIM(u.display_name) <> '' GROUP BY u.id, u.display_name HAVING points > 0 ORDER BY points DESC, discoveries DESC, u.id LIMIT 20");

        return array_map(static fn (array $row): array => ['name' => (string) $row['display_name'], 'points' => (int) $row['points'], 'discoveries' => (int) $row['discoveries']], $rows);
    }

    /** @param Metadata $metadata */
    private function seed(array $metadata, string $source, string $reference): bool
    {
        try {
            $this->db->transactional(function () use ($metadata, $source, $reference): void {
                $barcode = self::canonicalBarcode($metadata['barcode']);
                $this->reserveBarcode($barcode);
                $this->db->insert('catalogue_release', $metadata + [
                    'canonical_barcode' => $barcode,
                    'fingerprint' => self::fingerprint($metadata),
                    'source' => $source,
                    'source_reference' => $reference,
                ]);
            });

            return true;
        } catch (UniqueConstraintViolationException) {
            return false;
        }
    }

    /** @return ?Release */
    private function findRelease(int $id): ?array
    {
        $row = $this->db->fetchAssociative('SELECT * FROM catalogue_release WHERE id = ?', [$id]);

        return $row ? self::formatRelease($row) : null;
    }

    /**
     * @param Metadata $metadata
     * @param array<string, mixed> $entry
     *
     * @return array{int, int} Credits and completion points
     */
    private function publish(array $metadata, array $entry): array
    {
        // The declaration belongs to the contribution, never to the release.
        $declaredAbsent = $metadata['no_visible_barcode'] ?? false;
        unset($metadata['no_visible_barcode']);
        $targetId = $entry['target_id'];
        $revision = $entry['target_revision'];
        $barcode = self::canonicalBarcode($metadata['barcode']);
        $firstBarcode = $this->reserveBarcode($barcode);
        $price = $entry['shop_price_cents'];
        $data = $metadata + ['fingerprint' => self::fingerprint($metadata), 'canonical_barcode' => $barcode];
        if (null !== $price) {
            $data += ['shop_price_cents' => $price, 'shop_name' => $entry['shop_name'], 'observed_at' => $entry['observed_at']];
        }

        if (null === $targetId) {
            $publishedBarcode = null !== $barcode && !$firstBarcode
                && $this->db->fetchOne('SELECT id FROM catalogue_release WHERE legacy_discogs = 0 AND canonical_barcode = ? LIMIT 1 FOR UPDATE', [$barcode]);
            if ($publishedBarcode || $this->alreadyDescribedWithoutBarcode($metadata, independentOnly: true)) {
                throw new ConflictHttpException('Cette édition a déjà été décrite. Demande un complément sur sa fiche ou refuse ce doublon.');
            }
            $earned = $firstBarcode && self::hasDiscoveryProof($entry) && !$this->alreadyDescribedWithoutBarcode($metadata);
            $this->db->insert('catalogue_release', $data + ['source' => 'community']);
            $releaseId = (int) $this->db->lastInsertId();
            $this->linkPublishedEdition($releaseId, $metadata, (int) $entry['contributor_id']);
            $canScore = $earned || ($declaredAbsent && null === $metadata['barcode'] && self::hasDiscoveryProof($entry));
            $points = $canScore ? self::completionPoints(self::OPTIONAL_EDITION_FIELDS, $metadata) : 0;

            return [$earned ? self::DISCOVERY_CREDITS : 0, $points];
        }

        $current = $this->db->fetchAssociative('SELECT * FROM catalogue_release WHERE id = ? FOR UPDATE', [$targetId]);
        if (!$current || (int) $current['revision'] !== (int) $revision) {
            throw new ConflictHttpException('La fiche a été modifiée depuis cette proposition. Demande une nouvelle proposition ou refuse celle-ci.');
        }

        $moderatedFields = json_decode((string) ($current['moderated_fields'] ?? '[]'), true, flags: \JSON_THROW_ON_ERROR);
        foreach (self::IMPORT_EDITION_FIELDS as $field) {
            if (\array_key_exists($field, $metadata) && (string) $metadata[$field] !== (string) $current[$field]) {
                $moderatedFields[] = $field;
            }
        }
        $data['moderated_fields'] = json_encode(array_values(array_unique($moderatedFields)), \JSON_THROW_ON_ERROR);
        $updated = $this->db->update('catalogue_release', $data + ['revision' => (int) $revision + 1], ['id' => $targetId, 'revision' => $revision]);
        if (1 !== $updated) {
            throw new ConflictHttpException('La fiche a été modifiée depuis cette proposition. Demande une nouvelle proposition ou refuse celle-ci.');
        }
        $this->linkPublishedEdition((int) $targetId, $metadata, (int) $entry['contributor_id']);

        return [0, self::completionPoints([...self::OPTIONAL_EDITION_FIELDS, 'barcode', 'shop_price_cents'], $data, $current)];
    }

    /** @param Metadata $metadata */
    private function linkPublishedEdition(int $releaseId, array $metadata, int $contributor): void
    {
        $barcode = self::canonicalBarcode($metadata['barcode']);
        if (null !== $barcode) {
            if ($releaseId === $this->collectionEditionId(null, $metadata['barcode'], $metadata['artist'], $metadata['title'])) {
                $this->db->executeStatement(
                    "UPDATE vinyl SET catalogue_release_id = ? WHERE catalogue_release_id IS NULL AND barcode REGEXP '^[0-9]{8,14}$' AND TRIM(LEADING '0' FROM barcode) = ?",
                    [$releaseId, $barcode],
                );
            }

            return;
        }

        // A release without a barcode can only be matched to the contributor's own exact edition.
        $matches = $this->db->fetchFirstColumn(
            'SELECT id FROM vinyl WHERE user_id = ? AND catalogue_release_id IS NULL AND (barcode IS NULL OR barcode = ?) AND artist = ? AND title = ? AND year <=> ? AND label <=> ? LIMIT 2',
            [$contributor, '', $metadata['artist'], $metadata['title'], $metadata['year'], $metadata['label']],
        );
        if (1 === \count($matches)) {
            $this->db->update('vinyl', ['catalogue_release_id' => $releaseId], ['id' => (int) $matches[0], 'catalogue_release_id' => null]);
        }
    }

    /**
     * @param list<string> $fields
     * @param array<string, mixed> $proposed
     * @param array<string, mixed> $current
     */
    private static function completionPoints(array $fields, array $proposed, array $current = []): int
    {
        $points = 0;
        foreach ($fields as $field) {
            if (!isset($current[$field]) && isset($proposed[$field])) {
                ++$points;
            }
        }

        return $points;
    }

    private function reserveBarcode(?string $barcode): bool
    {
        return null !== $barcode && 1 === $this->db->executeStatement('INSERT INTO catalogue_known_barcode (code) VALUES (?) ON DUPLICATE KEY UPDATE code = code', [$barcode]);
    }

    public static function canonicalBarcode(?string $barcode): ?string
    {
        if (null === $barcode || !preg_match('/^\d{8,14}$/D', $barcode)) {
            return null;
        }
        $code = ltrim($barcode, '0');

        return '' !== $code ? $code : null;
    }

    /** @param array<string, mixed> $entry */
    private static function hasDiscoveryProof(array $entry): bool
    {
        return null === $entry['target_id'] && $entry['has_cover'] && (int) $entry['shop_price_cents'] > 0 && '' !== trim((string) $entry['shop_name']);
    }

    /** @param Metadata $metadata */
    private function alreadyDescribedWithoutBarcode(array $metadata, bool $independentOnly = false): bool
    {
        $scope = $independentOnly ? ' AND legacy_discogs = 0' : '';

        return (bool) $this->db->fetchOne(
            'SELECT id FROM catalogue_release WHERE canonical_barcode IS NULL AND artist = ? AND title = ? AND (year IS NULL OR ? IS NULL OR year = ?) AND (label IS NULL OR ? IS NULL OR label = ?) AND (catalogue_number IS NULL OR ? IS NULL OR catalogue_number = ?)'.$scope.' LIMIT 1',
            [$metadata['artist'], $metadata['title'], $metadata['year'], $metadata['year'], $metadata['label'], $metadata['label'], $metadata['catalogue_number'], $metadata['catalogue_number']],
        );
    }

    /** @param Metadata $metadata */
    private static function fingerprint(array $metadata): string
    {
        unset($metadata['no_visible_barcode'], $metadata['genre']);
        // Keep the existing key for entries without either of the new optional fields.
        foreach (['edition_country', 'record_size'] as $field) {
            if (!isset($metadata[$field])) {
                unset($metadata[$field]);
            }
        }
        ksort($metadata);
        $normalized = array_map(static fn (mixed $value): string => mb_strtolower(trim(preg_replace('/\s+/u', ' ', (string) $value) ?? '')), $metadata);

        return hash('sha256', json_encode($normalized, \JSON_THROW_ON_ERROR));
    }

    /** @return Metadata */
    private static function decodeMetadata(string $metadata): array
    {
        /** @var Metadata $decoded */
        $decoded = json_decode($metadata, true, flags: \JSON_THROW_ON_ERROR);

        return $decoded;
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return Release
     */
    private static function formatRelease(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'artist' => $row['artist'],
            'title' => $row['title'],
            'barcode' => $row['barcode'],
            'year' => null === $row['year'] ? null : (int) $row['year'],
            'label' => $row['label'],
            'catalogueNumber' => $row['catalogue_number'],
            'editionCountry' => $row['edition_country'] ?? null,
            'recordSize' => isset($row['record_size']) ? (int) $row['record_size'] : null,
            'genre' => $row['genre'] ?? null,
            'collectionCount' => isset($row['collection_count']) ? (int) $row['collection_count'] : null,
            'revision' => (int) $row['revision'],
            'source' => $row['source'],
            'sourceReference' => $row['source_reference'],
            'shopPriceCents' => isset($row['shop_price_cents']) ? (int) $row['shop_price_cents'] : null,
            'shopName' => $row['shop_name'] ?? null,
            'observedAt' => $row['observed_at'] ?? null,
        ];
    }
}
