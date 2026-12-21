<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260216100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add blind test player management fields: team_settings, player_guesses, reactions, auto_reveal, auto_advance, auto_advance_seconds + convert players format';
    }

    public function up(Schema $schema): void
    {
        // Add new columns if they don't exist (idempotent for partial migration recovery)
        $conn = $this->connection;
        $columns = array_column(
            $conn->fetchAllAssociative('SHOW COLUMNS FROM blind_test'),
            'Field',
        );

        if (!\in_array('team_settings', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD team_settings JSON DEFAULT NULL');
        }
        if (!\in_array('player_guesses', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD player_guesses JSON DEFAULT NULL');
        }
        if (!\in_array('reactions', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD reactions JSON DEFAULT NULL');
        }
        if (!\in_array('auto_reveal', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD auto_reveal TINYINT(1) NOT NULL DEFAULT 1');
        }
        if (!\in_array('auto_advance', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD auto_advance TINYINT(1) NOT NULL DEFAULT 1');
        }
        if (!\in_array('auto_advance_seconds', $columns, true)) {
            $this->addSql('ALTER TABLE blind_test ADD auto_advance_seconds INT DEFAULT NULL');
        }

        // Set defaults for JSON columns on existing rows
        $this->addSql("UPDATE blind_test SET team_settings = '{}' WHERE team_settings IS NULL");
        $this->addSql("UPDATE blind_test SET player_guesses = '{}' WHERE player_guesses IS NULL");
        $this->addSql("UPDATE blind_test SET reactions = '[]' WHERE reactions IS NULL");
    }

    public function postUp(Schema $schema): void
    {
        $conn = $this->connection;
        $rows = $conn->fetchAllAssociative('SELECT id, players FROM blind_test WHERE players IS NOT NULL AND players != \'[]\' AND players != \'{}\'');

        foreach ($rows as $row) {
            $players = json_decode($row['players'], true);
            if (!\is_array($players)) {
                continue;
            }

            $converted = false;
            foreach ($players as $team => $teamPlayers) {
                if (!\is_array($teamPlayers)) {
                    continue;
                }
                foreach ($teamPlayers as $idx => $player) {
                    if (\is_string($player)) {
                        $players[$team][$idx] = ['name' => $player, 'joinedViaQr' => false];
                        $converted = true;
                    }
                    // Already an object? Skip
                }
            }

            if ($converted) {
                $conn->executeStatement(
                    'UPDATE blind_test SET players = ? WHERE id = ?',
                    [json_encode($players), $row['id']],
                );
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE blind_test DROP team_settings');
        $this->addSql('ALTER TABLE blind_test DROP player_guesses');
        $this->addSql('ALTER TABLE blind_test DROP reactions');
        $this->addSql('ALTER TABLE blind_test DROP auto_reveal');
        $this->addSql('ALTER TABLE blind_test DROP auto_advance');
        $this->addSql('ALTER TABLE blind_test DROP auto_advance_seconds');
    }
}
