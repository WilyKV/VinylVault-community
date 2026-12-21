<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\MusicTraffic;
use App\Service\PreviewQueue;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'app:previews:process', description: 'Process one bounded batch of pending Deezer previews')]
final class ProcessPreviewQueueCommand extends Command
{
    public function __construct(
        private readonly PreviewQueue $queue,
        private readonly MusicTraffic $traffic,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->traffic->prune();
        $output->writeln(json_encode($this->queue->run(), \JSON_THROW_ON_ERROR));

        return Command::SUCCESS;
    }
}
