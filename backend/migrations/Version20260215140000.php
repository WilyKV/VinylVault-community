<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260215140000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Transition user table: discogs_token → discogs OAuth columns + add deezer columns to track';
    }

    public function up(Schema $schema): void
    {
        $sm = $this->connection->createSchemaManager();
        $userColumns = $sm->listTableColumns('user');

        // Drop old discogs_token column
        if (isset($userColumns['discogs_token'])) {
            $this->addSql('ALTER TABLE `user` DROP discogs_token');
        }

        // Add new discogs OAuth columns
        if (!isset($userColumns['discogs_access_token'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_access_token LONGTEXT DEFAULT NULL');
        }
        if (!isset($userColumns['discogs_access_token_secret'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_access_token_secret LONGTEXT DEFAULT NULL');
        }
        if (!isset($userColumns['discogs_username'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_username VARCHAR(255) DEFAULT NULL');
        }

        // Add deezer columns to track table
        $trackColumns = $sm->listTableColumns('track');
        if (!isset($trackColumns['deezer_preview_url'])) {
            $this->addSql('ALTER TABLE track ADD deezer_preview_url VARCHAR(2048) DEFAULT NULL');
        }
        if (!isset($trackColumns['deezer_track_id'])) {
            $this->addSql('ALTER TABLE track ADD deezer_track_id BIGINT DEFAULT NULL');
        }
    }

    public function down(Schema $schema): void
    {
        // No down migration - these changes are intentional
    }
}
