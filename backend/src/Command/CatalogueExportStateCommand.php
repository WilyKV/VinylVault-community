<?php

declare(strict_types=1);

namespace App\Command;

use Doctrine\DBAL\Connection;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'app:catalogue:export-state', description: 'Read or record progress for an official release archive')]
final class CatalogueExportStateCommand extends Command
{
    public function __construct(private readonly Connection $db)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('source', InputArgument::REQUIRED, 'discogs_dump or musicbrainz')
            ->addArgument('snapshot', InputArgument::OPTIONAL, 'Identifier of the archive being tracked')
            ->addOption('pending', null, InputOption::VALUE_NONE, 'Record the archive as pending rather than completed');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $source = (string) $input->getArgument('source');
        $snapshot = $input->getArgument('snapshot');
        if (!\in_array($source, ['discogs_dump', 'musicbrainz'], true) || (null !== $snapshot && (!\is_string($snapshot) || !preg_match('/^[a-zA-Z0-9._-]{1,64}$/D', $snapshot)))) {
            return Command::INVALID;
        }

        if (null === $snapshot) {
            $row = $this->db->fetchAssociative('SELECT snapshot, completed FROM catalogue_source_export WHERE source = ?', [$source]);
            $output->writeln($row ? $row['snapshot'].' '.((bool) $row['completed'] ? 'completed' : 'pending') : '- pending');
        } else {
            $completed = (int) !$input->getOption('pending');
            $this->db->executeStatement('INSERT INTO catalogue_source_export (source, snapshot, completed, imported_at) VALUES (?, ?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE snapshot = ?, completed = ?, imported_at = UTC_TIMESTAMP()', [$source, $snapshot, $completed, $snapshot, $completed]);
        }

        return Command::SUCCESS;
    }
}
