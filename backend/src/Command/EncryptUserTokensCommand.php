<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\EncryptionService;
use Doctrine\DBAL\Connection;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:encrypt-user-tokens',
    description: 'Chiffre les tokens Discogs et clés Google Vision non encore chiffrés (migration one-shot)',
)]
class EncryptUserTokensCommand extends Command
{
    private const TOKEN_FIELDS = [
        'discogs_access_token',
        'discogs_access_token_secret',
        'google_vision_api_key',
    ];

    public function __construct(
        private readonly Connection $connection,
        private readonly EncryptionService $encryptionService,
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

        $rows = $this->connection->fetchAllAssociative(
            'SELECT id, discogs_access_token, discogs_access_token_secret, google_vision_api_key FROM `user`',
        );

        $encrypted = 0;
        $skipped = 0;

        foreach ($rows as $row) {
            $updates = [];

            foreach (self::TOKEN_FIELDS as $field) {
                $value = $row[$field];
                if (null === $value || '' === $value) {
                    continue;
                }

                // Try to decrypt: if it succeeds, value is already encrypted
                try {
                    $this->encryptionService->decrypt($value);
                    ++$skipped;
                    // Already encrypted, skip
                } catch (RuntimeException) {
                    // Not encrypted yet — encrypt it
                    $updates[$field] = $this->encryptionService->encrypt($value);
                    ++$encrypted;
                }
            }

            if (!empty($updates) && !$dryRun) {
                $this->connection->update('`user`', $updates, ['id' => $row['id']]);
            }

            if (!empty($updates)) {
                $io->text(\sprintf('User #%d : %d champ(s) chiffré(s)', $row['id'], \count($updates)));
            }
        }

        $io->success(\sprintf('%d valeur(s) chiffrée(s), %d déjà chiffrée(s)', $encrypted, $skipped));

        return Command::SUCCESS;
    }
}
