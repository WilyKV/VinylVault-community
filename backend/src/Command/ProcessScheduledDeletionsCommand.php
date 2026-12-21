<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\AccountDeletionService;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:process-scheduled-deletions',
    description: 'Process scheduled account deletions for users whose subscription has expired',
)]
class ProcessScheduledDeletionsCommand extends Command
{
    public function __construct(
        private readonly AccountDeletionService $accountDeletionService,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);

        $count = $this->accountDeletionService->processScheduledDeletions();

        if ($count > 0) {
            $io->success(\sprintf('Processed %d scheduled deletion(s).', $count));
        } else {
            $io->info('No scheduled deletions to process.');
        }

        return Command::SUCCESS;
    }
}
