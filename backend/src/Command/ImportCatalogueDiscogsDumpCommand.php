<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\CatalogueRepository;
use App\Service\CatalogueImportBatch;
use SimpleXMLElement;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use XMLReader;

/** @phpstan-import-type Metadata from CatalogueRepository */
#[AsCommand(name: 'app:catalogue:import-discogs-dump', description: 'Seed the catalogue from the official Discogs CC0 releases export')]
final class ImportCatalogueDiscogsDumpCommand extends Command
{
    public function __construct(private readonly CatalogueRepository $catalogue)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('file', InputArgument::REQUIRED, 'Official Discogs releases XML or XML.gz file, or - for uncompressed stdin')
            ->addOption('country', null, InputOption::VALUE_REQUIRED, 'Filter by the country name in the export, for example France')
            ->addOption('limit', null, InputOption::VALUE_REQUIRED, 'Maximum eligible releases per run')
            ->addOption('max-new', null, InputOption::VALUE_REQUIRED, 'Limit new public editions while still refreshing known editions')
            ->addOption('prioritize-recent', null, InputOption::VALUE_NONE, 'Process current and previous year editions first when applying a bounded import')
            ->addOption('apply', null, InputOption::VALUE_NONE, 'Write eligible releases. The default is a dry run.');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $argument = (string) $input->getArgument('file');
        $file = '-' === $argument ? 'php://stdin' : realpath($argument);
        $limit = null === $input->getOption('limit') ? \PHP_INT_MAX : filter_var($input->getOption('limit'), \FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $maxNew = null === $input->getOption('max-new') ? \PHP_INT_MAX : filter_var($input->getOption('max-new'), \FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (false === $file || ('-' !== $argument && (!is_file($file) || !is_readable($file))) || false === $limit || false === $maxNew) {
            $io->error('Provide a readable local export and a positive limit if specified.');

            return Command::INVALID;
        }

        $apply = (bool) $input->getOption('apply');
        $country = trim((string) $input->getOption('country'));
        $priorityYear = $input->getOption('prioritize-recent') && \PHP_INT_MAX !== $maxNew ? (int) gmdate('Y') - 1 : null;
        $batch = new CatalogueImportBatch($this->catalogue, 'discogs_dump', $apply, $maxNew, '' !== $country, $priorityYear);
        $stream = str_ends_with($file, '.gz') ? 'compress.zlib://'.$file : $file;
        $reader = new XMLReader();
        $previousErrors = libxml_use_internal_errors(true);
        libxml_clear_errors();
        $eligible = 0;

        try {
            if (!$reader->open($stream, null, \LIBXML_NONET | \LIBXML_COMPACT) || !$reader->read() || XMLReader::ELEMENT !== $reader->nodeType || 'releases' !== $reader->name) {
                $io->error('Expected a Discogs releases export with a releases root and no document type.');

                return Command::FAILURE;
            }

            while ($reader->read() && (XMLReader::ELEMENT !== $reader->nodeType || 1 !== $reader->depth)) {
            }

            while ('release' === $reader->name && XMLReader::ELEMENT === $reader->nodeType) {
                $id = $reader->getAttribute('id') ?? '';
                $isKnown = $batch->knows($id);
                $release = simplexml_load_string($reader->readOuterXml(), SimpleXMLElement::class, \LIBXML_NONET | \LIBXML_COMPACT);
                if (false !== $release && ($isKnown || '' === $country || 0 === strcasecmp($country, trim((string) $release->country)))) {
                    $metadata = self::parseRelease($release);
                    if (preg_match('/^[1-9]\d{0,14}$/D', $id) && null !== $metadata) {
                        ++$eligible;
                        $batch->accept($metadata, $id);
                    }
                }

                if ($eligible >= $limit || !$reader->next('release')) {
                    break;
                }
            }

            $error = libxml_get_last_error();
            if (false !== $error && $error->level >= \LIBXML_ERR_ERROR) {
                $io->error(\sprintf('The export could not be read completely. Eligible: %d. %s', $eligible, $batch->summary()));

                return Command::FAILURE;
            }
        } finally {
            $reader->close();
            libxml_clear_errors();
            libxml_use_internal_errors($previousErrors);
        }

        $batch->finish();
        $io->success(\sprintf('Eligible vinyl releases: %d. %s%s', $eligible, $batch->summary(), $apply ? '' : ' Dry run.'));

        return Command::SUCCESS;
    }

    /** @return ?Metadata */
    private static function parseRelease(SimpleXMLElement $release): ?array
    {
        if (!$release->xpath('formats/format[@name="Vinyl"]')) {
            return null;
        }

        $title = self::text((string) $release->title, 255);
        $names = [];
        foreach ($release->xpath('artists/artist') ?: [] as $credit) {
            $name = self::text((string) $credit->anv, 255) ?? self::text((string) $credit->name, 255);
            if (null !== $name) {
                $names[] = $name;
            }
        }
        $artist = self::text(implode(', ', $names), 255);
        if (null === $title || null === $artist) {
            return null;
        }

        $barcodes = [];
        foreach ($release->xpath('identifiers/identifier[@type="Barcode"]') ?: [] as $identifier) {
            $barcode = preg_replace('/[\s-]/u', '', (string) $identifier['value']) ?? '';
            $canonical = CatalogueRepository::canonicalBarcode($barcode);
            if (null !== $canonical) {
                $barcodes[$canonical] = $barcode;
            }
        }

        $label = $release->xpath('labels/label[1]')[0] ?? null;

        return [
            'artist' => $artist,
            'title' => $title,
            'barcode' => 1 === \count($barcodes) ? (array_values($barcodes)[0] ?? null) : null,
            'year' => preg_match('/^(19\d{2}|20\d{2}|2100)(?:-|$)/D', (string) $release->released, $matches) ? (int) $matches[1] : null,
            'label' => self::text((string) ($label['name'] ?? ''), 255),
            'catalogue_number' => self::text((string) ($label['catno'] ?? ''), 100),
            'edition_country' => self::text((string) $release->country, 100),
            'genre' => self::text((string) ($release->xpath('genres/genre[1]')[0] ?? ''), 80),
        ];
    }

    private static function text(string $value, int $maxLength): ?string
    {
        $value = trim($value);

        return '' === $value ? null : mb_substr($value, 0, $maxLength);
    }
}
