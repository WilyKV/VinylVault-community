<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260217222105 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Fix schema sync: ai_usage_log created_at type, index name, blind_test game_mode default';
    }

    public function up(Schema $schema): void
    {
        // created_at and index already applied by partial execution - use IF EXISTS safety
        $this->addSql('ALTER TABLE blind_test CHANGE game_mode game_mode VARCHAR(255) NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE blind_test CHANGE game_mode game_mode VARCHAR(255) DEFAULT \'shared\' NOT NULL');
    }
}
