<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\CatalogueRepository;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Platforms\PostgreSQLPlatform;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

#[AsCommand(name: 'app:catalogue:import-discogs-cc0', description: 'Project factual CC0 release data from the private registry into the catalogue')]
final class ImportCatalogueDiscogsCc0Command extends Command
{
    public function __construct(
        #[Autowire(service: 'doctrine.dbal.registry_connection')]
        private readonly Connection $registry,
        private readonly CatalogueRepository $catalogue,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('apply', null, InputOption::VALUE_NONE, 'Write the eligible releases into the catalogue');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $apply = (bool) $input->getOption('apply');
        $after = $read = $eligible = $added = 0;
        // Project individual factual fields. Never retrieve the original JSON, images, prices or account data.
        $label = $this->registry->getDatabasePlatform() instanceof PostgreSQLPlatform
            ? "COALESCE(NULLIF(TRIM(label), ''), NULLIF(TRIM(metadata->>'label'), ''), metadata#>>'{labels,0,name}') AS label, COALESCE(metadata->>'catalog_number', metadata#>>'{labels,0,catno}') AS catalogue_number"
            : 'label, NULL AS catalogue_number';

        do {
            $batch = $this->registry->fetchAllAssociative('SELECT id, discogs_id, artist, title, barcode, year, '.$label.' FROM vinyl_record WHERE id > ? AND discogs_id > 0 ORDER BY id LIMIT 500', [$after]);
            foreach ($batch as $row) {
                $after = (int) $row['id'];
                ++$read;
                $artist = self::shortText($row['artist'], 255);
                $title = self::shortText($row['title'], 255);
                if (null === $artist || null === $title || 'Unknown Artist' === $artist || 'Unknown' === $title) {
                    continue;
                }

                $rawBarcode = preg_replace('/[\s-]/u', '', (string) $row['barcode']);
                $barcode = null !== $rawBarcode && null !== CatalogueRepository::canonicalBarcode($rawBarcode) ? $rawBarcode : null;
                $year = (int) $row['year'];
                ++$eligible;
                if ($apply && $this->catalogue->seedDiscogsCc0([
                    'artist' => $artist,
                    'title' => $title,
                    'barcode' => $barcode,
                    'year' => $year >= 1900 && $year <= 2100 ? $year : null,
                    'label' => self::shortText($row['label'], 255),
                    'catalogue_number' => self::shortText($row['catalogue_number'], 100),
                ], (int) $row['discogs_id'])) {
                    ++$added;
                }
            }
        } while (500 === \count($batch));

        $io->success(\sprintf('Registry rows examined: %d. Eligible factual releases: %d. Added: %d.%s', $read, $eligible, $added, $apply ? '' : ' Dry run.'));

        return Command::SUCCESS;
    }

    private static function shortText(mixed $value, int $length): ?string
    {
        return \is_string($value) && '' !== trim($value) ? mb_substr(trim($value), 0, $length) : null;
    }
}
