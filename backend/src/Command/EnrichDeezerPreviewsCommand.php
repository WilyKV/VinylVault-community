<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\VinylRepository;
use App\Service\DeezerService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:enrich-deezer-previews',
    description: 'Enrich existing vinyl tracks with Deezer preview URLs',
)]
final class EnrichDeezerPreviewsCommand extends Command
{
    private const BATCH_SIZE = 50;

    public function __construct(
        private readonly VinylRepository $vinylRepository,
        private readonly DeezerService $deezerService,
        private readonly EntityManagerInterface $entityManager,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('limit', 'l', InputOption::VALUE_REQUIRED, 'Maximum number of vinyls to process')
            ->addOption('user', 'u', InputOption::VALUE_REQUIRED, 'Process only vinyls for user with this email')
            ->addOption('force', 'f', InputOption::VALUE_NONE, 'Re-fetch even for tracks that already have a preview URL')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Show what would be done without persisting')
        ;
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        if (!$this->deezerService->isAudioEnabled()) {
            $io->note('Deezer audio enrichment is paused.');

            return Command::SUCCESS;
        }

        $limit = $input->getOption('limit') ? (int) $input->getOption('limit') : null;
        $userEmail = $input->getOption('user');
        $force = $input->getOption('force');
        $dryRun = $input->getOption('dry-run');

        $io->title('Deezer Preview Enrichment');

        if ($dryRun) {
            $io->warning('DRY RUN mode - no changes will be persisted');
        }

        // Build query
        $qb = $this->vinylRepository->createQueryBuilder('v')
            ->leftJoin('v.tracks', 't')
            ->addSelect('t');

        if ($userEmail) {
            $qb->join('v.user', 'u')
                ->andWhere('u.email = :email')
                ->setParameter('email', $userEmail);
        }

        if ($limit) {
            $qb->setMaxResults($limit);
        }

        $vinyls = $qb->getQuery()->getResult();

        if (empty($vinyls)) {
            $io->success('No vinyls found to process');

            return Command::SUCCESS;
        }

        $io->section(\sprintf('Processing %d vinyl(s)', \count($vinyls)));

        $stats = [
            'vinyls_processed' => 0,
            'tracks_enriched' => 0,
            'tracks_already_enriched' => 0,
            'tracks_no_preview' => 0,
        ];

        $io->progressStart(\count($vinyls));

        foreach ($vinyls as $index => $vinyl) {
            $vinylEnriched = 0;

            foreach ($vinyl->getTracks() as $track) {
                // Skip if already has preview (unless force mode)
                if (!$force && null !== $track->getDeezerPreviewUrl()) {
                    ++$stats['tracks_already_enriched'];
                    continue;
                }

                // Clear existing preview if force mode
                if ($force && null !== $track->getDeezerPreviewUrl()) {
                    $track->setDeezerPreviewUrl(null);
                    $track->setDeezerTrackId(null);
                }

                $result = $this->deezerService->searchTrackPreview(
                    $vinyl->getArtist(),
                    $track->getTitle(),
                );

                if (null !== $result['previewUrl']) {
                    if (!$dryRun) {
                        $track->setDeezerPreviewUrl($result['previewUrl']);
                        $track->setDeezerTrackId($result['trackId']);
                    }
                    ++$vinylEnriched;
                    ++$stats['tracks_enriched'];
                } else {
                    ++$stats['tracks_no_preview'];
                }
            }

            ++$stats['vinyls_processed'];

            // Flush in batches
            if (!$dryRun && ($index + 1) % self::BATCH_SIZE === 0) {
                $this->entityManager->flush();
                $this->entityManager->clear();
            }

            $io->progressAdvance();
        }

        // Final flush
        if (!$dryRun) {
            $this->entityManager->flush();
        }

        $io->progressFinish();

        // Display stats
        $io->section('Results');
        $io->table(
            ['Metric', 'Count'],
            [
                ['Vinyls processed', $stats['vinyls_processed']],
                ['Tracks enriched', $stats['tracks_enriched']],
                ['Tracks already enriched (skipped)', $stats['tracks_already_enriched']],
                ['Tracks without Deezer preview', $stats['tracks_no_preview']],
            ],
        );

        if ($dryRun) {
            $io->note('This was a dry run - no changes were persisted');
        } else {
            $io->success('Enrichment completed!');
        }

        return Command::SUCCESS;
    }
}
