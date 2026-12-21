<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260217004435 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE blind_test ADD is_paused TINYINT DEFAULT 0 NOT NULL, ADD paused_at DATETIME DEFAULT NULL');
        $this->addSql('ALTER TABLE share_link ADD showcase_config JSON DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE blind_test DROP is_paused, DROP paused_at');
        $this->addSql('ALTER TABLE share_link DROP showcase_config');
    }
}
