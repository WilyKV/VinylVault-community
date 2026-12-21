<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\CatalogueRepository;
use App\Service\CatalogueImportBatch;
use JsonException;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(name: 'app:catalogue:import-musicbrainz', description: 'Seed the catalogue from the MusicBrainz CC0 release JSONL dump')]
final class ImportCatalogueMusicBrainzCommand extends Command
{
    public function __construct(
        private readonly CatalogueRepository $catalogue,
        private readonly bool $catalogueBetaEnabled,
        private readonly bool $cataloguePrivatePilot = false,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('file', InputArgument::REQUIRED, 'Uncompressed MusicBrainz release JSONL file, or - for stdin')
            ->addOption('country', null, InputOption::VALUE_REQUIRED, 'Filter release country (for example FR)')
            ->addOption('limit', null, InputOption::VALUE_REQUIRED, 'Maximum eligible releases per run', '500')
            ->addOption('max-new', null, InputOption::VALUE_REQUIRED, 'Limit new public editions while still refreshing known editions')
            ->addOption('prioritize-recent', null, InputOption::VALUE_NONE, 'Process current and previous year editions first when applying a bounded import')
            ->addOption('apply', null, InputOption::VALUE_NONE, 'Explicitly allow writing on the public instance')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Validate the file without writing');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $dryRun = (bool) $input->getOption('dry-run');
        if (!$this->cataloguePrivatePilot && !$this->catalogueBetaEnabled && !$dryRun && !$input->getOption('apply')) {
            $io->error('Use --dry-run to inspect the import or --apply to write on this instance.');

            return Command::FAILURE;
        }

        $file = (string) $input->getArgument('file');
        $limit = filter_var($input->getOption('limit'), \FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $maxNew = null === $input->getOption('max-new') ? \PHP_INT_MAX : filter_var($input->getOption('max-new'), \FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $country = strtoupper(trim((string) $input->getOption('country')));
        if (false === $limit || false === $maxNew || ('' !== $country && !preg_match('/^[A-Z]{2}$/D', $country))) {
            $io->error('Provide a positive limit and, optionally, a two-letter country code.');

            return Command::INVALID;
        }
        if ('-' !== $file && (!is_file($file) || !is_readable($file))) {
            $io->error('The MusicBrainz JSONL file is unreadable.');

            return Command::FAILURE;
        }

        $stream = '-' === $file ? \STDIN : fopen($file, 'r');
        if (false === $stream) {
            $io->error('Could not open the MusicBrainz JSONL input.');

            return Command::FAILURE;
        }

        $eligible = $invalid = 0;
        $priorityYear = $input->getOption('prioritize-recent') && \PHP_INT_MAX !== $maxNew ? (int) gmdate('Y') - 1 : null;
        $batch = new CatalogueImportBatch($this->catalogue, 'musicbrainz', !$dryRun, $maxNew, '' !== $country, $priorityYear);

        try {
            while ($eligible < $limit && false !== ($line = fgets($stream))) {
                if ('' === trim($line)) {
                    continue;
                }

                try {
                    $release = json_decode($line, true, flags: \JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    ++$invalid;
                    continue;
                }
                if (!\is_array($release)) {
                    continue;
                }

                $id = $release['id'] ?? null;
                if (!\is_string($id) || !preg_match('/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/iD', $id)) {
                    continue;
                }
                $id = strtolower($id);
                $isKnown = $batch->knows($id);
                if (!$isKnown && '' !== $country && ($release['country'] ?? null) !== $country) {
                    continue;
                }

                $metadata = self::parseRelease($release);
                if (null === $metadata) {
                    continue;
                }
                ++$eligible;
                $batch->accept($metadata, $id, self::discogsReference($release));
            }
        } finally {
            if ('-' !== $file) {
                fclose($stream);
            }
        }

        $batch->finish();
        $io->success(\sprintf('Eligible vinyl releases: %d. %s Invalid JSON lines: %d.%s', $eligible, $batch->summary(), $invalid, $dryRun ? ' Dry run.' : ''));

        return Command::SUCCESS;
    }

    /**
     * @param array<array-key, mixed> $release
     *
     * @return ?array{artist: string, title: string, barcode: ?string, year: ?int, label: ?string, catalogue_number: ?string}
     */
    private static function parseRelease(array $release): ?array
    {
        $isVinyl = false;
        foreach (\is_array($release['media'] ?? null) ? $release['media'] : [] as $medium) {
            $format = $medium['format'] ?? '';
            if (\is_string($format) && str_contains($format, 'Vinyl')) {
                $isVinyl = true;
                break;
            }
        }
        $title = self::text($release['title'] ?? null, 255);
        if (!$isVinyl || null === $title) {
            return null;
        }

        $credits = '';
        foreach (\is_array($release['artist-credit'] ?? null) ? $release['artist-credit'] : [] as $credit) {
            $name = self::text($credit['name'] ?? $credit['artist']['name'] ?? null, 255);
            if (null !== $name) {
                $credits .= $name.(\is_string($credit['joinphrase'] ?? null) ? $credit['joinphrase'] : ' ');
            }
        }
        $artist = self::text($credits, 255);
        if (null === $artist) {
            return null;
        }

        $label = $release['label-info'][0] ?? [];
        $date = $release['date'] ?? '';
        $year = \is_string($date) && preg_match('/^(19\d{2}|20\d{2}|2100)(?:-|$)/D', $date, $matches) ? (int) $matches[1] : null;
        $barcode = $release['barcode'] ?? null;

        return [
            'artist' => $artist,
            'title' => $title,
            'barcode' => \is_string($barcode) && preg_match('/^\d{8,14}$/D', $barcode) ? $barcode : null,
            'year' => $year,
            'label' => self::text($label['label']['name'] ?? null, 255),
            'catalogue_number' => self::text($label['catalog-number'] ?? null, 100),
        ];
    }

    private static function text(mixed $value, int $length): ?string
    {
        if (!\is_string($value) || '' === trim($value)) {
            return null;
        }

        return mb_substr(trim($value), 0, $length);
    }

    /** @param array<array-key, mixed> $release */
    private static function discogsReference(array $release): ?string
    {
        $references = [];
        foreach (\is_array($release['relations'] ?? null) ? $release['relations'] : [] as $relation) {
            $url = $relation['url']['resource'] ?? null;
            if ('discogs' === ($relation['type'] ?? null) && \is_string($url) && preg_match('~^https?://(?:www\.)?discogs\.com/(?:[a-z]{2}/)?release/([1-9]\d{0,14})(?:[-/?#].*)?$~iD', $url, $matches)) {
                $references[] = $matches[1];
            }
        }
        $references = array_values(array_unique($references));

        return 1 === \count($references) ? $references[0] : null;
    }
}
