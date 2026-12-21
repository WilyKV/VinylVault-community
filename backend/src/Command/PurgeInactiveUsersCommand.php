<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\UserRepository;
use App\Service\AccountDeletionService;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:purge-inactive-users',
    description: 'RGPD: supprime les comptes inactifs depuis plus de 2 ans et traite les suppressions programmées',
)]
class PurgeInactiveUsersCommand extends Command
{
    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly AccountDeletionService $accountDeletionService,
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

        // 1. Traiter les suppressions programmées (comptes déjà anonymisés dont la date est passée)
        if (!$dryRun) {
            $processed = $this->accountDeletionService->processScheduledDeletions();
            $io->success(\sprintf('%d compte(s) supprimé(s) après période Premium expirée', $processed));
        }

        // 2. Trouver les comptes inactifs depuis plus de 2 ans (sans connexion récente)
        $twoYearsAgo = new DateTimeImmutable('-2 years');
        $inactiveUsers = $this->userRepository->createQueryBuilder('u')
            ->where('u.updatedAt < :limit')
            ->andWhere('u.anonymizedAt IS NULL')
            ->andWhere('u.deletionRequestedAt IS NULL')
            ->andWhere('u.subscriptionTier = :free')
            ->setParameter('limit', $twoYearsAgo)
            ->setParameter('free', 'free')
            ->getQuery()
            ->getResult();

        $io->info(\sprintf('%d compte(s) inactif(s) depuis plus de 2 ans trouvé(s)', \count($inactiveUsers)));

        if (!$dryRun && \count($inactiveUsers) > 0) {
            foreach ($inactiveUsers as $user) {
                $io->text(\sprintf('Suppression : %s (inactif depuis %s)', $user->getEmail(), $user->getUpdatedAt()->format('Y-m-d')));
                $this->accountDeletionService->requestDeletion($user);
            }
            $io->success(\sprintf('%d compte(s) inactif(s) supprimé(s)', \count($inactiveUsers)));
        }

        return Command::SUCCESS;
    }
}
