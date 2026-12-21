<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261212193000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Track preview retries without losing pending work';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE preview_job ADD attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0, ADD last_error VARCHAR(32) DEFAULT NULL, ADD last_attempt_at BIGINT DEFAULT NULL, ADD failed TINYINT NOT NULL DEFAULT 0, ADD INDEX idx_preview_ready (failed, available_at, track_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE preview_job DROP INDEX idx_preview_ready, DROP attempts, DROP last_error, DROP last_attempt_at, DROP failed');
    }
}
