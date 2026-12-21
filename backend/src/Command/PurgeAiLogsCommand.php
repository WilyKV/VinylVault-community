<?php

declare(strict_types=1);

namespace App\Command;

use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:purge-ai-logs',
    description: 'RGPD: supprime les logs d\'utilisation IA de plus de 3 mois',
)]
class PurgeAiLogsCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('dry-run', null, InputOption::VALUE_NONE, 'Simule sans effectuer de modifications');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $dryRun = $input->getOption('dry-run');

        if ($dryRun) {
            $io->note('Mode simulation (--dry-run)');
        }

        $threeMonthsAgo = new DateTimeImmutable('-3 months');

        $count = (int) $this->entityManager->createQueryBuilder()
            ->select('COUNT(al.id)')
            ->from('App\Entity\AiUsageLog', 'al')
            ->where('al.createdAt < :limit')
            ->setParameter('limit', $threeMonthsAgo)
            ->getQuery()
            ->getSingleScalarResult();

        $io->info(\sprintf('%d log(s) IA de plus de 3 mois trouvé(s)', $count));

        if (!$dryRun && $count > 0) {
            $deleted = $this->entityManager->createQueryBuilder()
                ->delete('App\Entity\AiUsageLog', 'al')
                ->where('al.createdAt < :limit')
                ->setParameter('limit', $threeMonthsAgo)
                ->getQuery()
                ->execute();

            $io->success(\sprintf('%d log(s) IA supprimé(s)', $deleted));
        }

        return Command::SUCCESS;
    }
}
