<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Create blind_test_playlist table for admin-managed playlists.
 */
final class Version20260313100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create blind_test_playlist table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE blind_test_playlist (
            id INT AUTO_INCREMENT NOT NULL,
            name VARCHAR(255) NOT NULL,
            description LONGTEXT DEFAULT NULL,
            cover_url VARCHAR(2048) DEFAULT NULL,
            tracks JSON NOT NULL,
            active TINYINT(1) NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE blind_test_playlist');
    }
}
