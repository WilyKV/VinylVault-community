<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Create blind_test_creation_log table for immutable quota tracking.
 */
final class Version20260222100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create blind_test_creation_log table and backfill from existing blind_test records';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE blind_test_creation_log (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            INDEX IDX_BTCL_USER_CREATED (user_id, created_at),
            CONSTRAINT FK_BTCL_USER FOREIGN KEY (user_id) REFERENCES user (id) ON DELETE CASCADE,
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Backfill from existing blind_test records
        $this->addSql('INSERT INTO blind_test_creation_log (user_id, created_at) SELECT user_id, created_at FROM blind_test');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE blind_test_creation_log');
    }
}
