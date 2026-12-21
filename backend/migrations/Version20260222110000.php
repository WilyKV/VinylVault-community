<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Add has_suggestions column to ai_usage_log for proposal-based quota tracking.
 */
final class Version20260222110000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add has_suggestions column to ai_usage_log table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE ai_usage_log ADD has_suggestions TINYINT(1) NOT NULL DEFAULT 1');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE ai_usage_log DROP COLUMN has_suggestions');
    }
}
