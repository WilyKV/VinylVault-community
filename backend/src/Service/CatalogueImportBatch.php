<?php

declare(strict_types=1);

namespace App\Service;

use App\Repository\CatalogueRepository;

/** @phpstan-import-type Metadata from CatalogueRepository */
final class CatalogueImportBatch
{
    /** @var array<string|int, true> */
    private array $known;

    /** @var list<array{Metadata, string, ?string}> */
    private array $older = [];

    /** @var array{inserted: int, updated: int, linked: int, unchanged: int, ambiguous: int} */
    private array $results = ['inserted' => 0, 'updated' => 0, 'linked' => 0, 'unchanged' => 0, 'ambiguous' => 0];

    private int $deferred = 0;

    /** @param 'discogs_dump'|'musicbrainz' $source */
    public function __construct(
        private readonly CatalogueRepository $catalogue,
        private readonly string $source,
        private readonly bool $apply,
        private readonly int $maxNew,
        bool $filterCountry,
        private readonly ?int $priorityYear,
    ) {
        $this->known = $apply && ($filterCountry || \PHP_INT_MAX !== $maxNew || null !== $priorityYear) ? $catalogue->importReferences($source) : [];
    }

    public function knows(string $id): bool
    {
        return isset($this->known[$id]);
    }

    /** @param Metadata $metadata */
    public function accept(array $metadata, string $id, ?string $discogsReference = null): void
    {
        if (!$this->apply) {
            return;
        }
        if (!$this->knows($id) && null !== $this->priorityYear && ($metadata['year'] ?? 0) < $this->priorityYear) {
            if (\count($this->older) < $this->maxNew) {
                $this->older[] = [$metadata, $id, $discogsReference];
            } else {
                ++$this->deferred;
            }

            return;
        }
        $this->import($metadata, $id, $discogsReference);
    }

    public function finish(): void
    {
        foreach ($this->older as [$metadata, $id, $discogsReference]) {
            $this->import($metadata, $id, $discogsReference);
        }
        $this->older = [];
    }

    public function summary(): string
    {
        return \sprintf(
            'Imported: %d. Updated: %d. Linked: %d. Ambiguous: %d. Deferred additions: %d.',
            $this->results['inserted'], $this->results['updated'], $this->results['linked'], $this->results['ambiguous'], $this->deferred,
        );
    }

    /** @param Metadata $metadata */
    private function import(array $metadata, string $id, ?string $discogsReference): void
    {
        if (!$this->knows($id) && $this->results['inserted'] >= $this->maxNew) {
            ++$this->deferred;

            return;
        }
        $result = $this->catalogue->importEdition($metadata, $this->source, $id, $discogsReference);
        ++$this->results[$result];
        if ('ambiguous' !== $result && \PHP_INT_MAX !== $this->maxNew) {
            $this->known[$id] = true;
        }
    }
}
