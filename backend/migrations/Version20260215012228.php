<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260215012228 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE blind_test ADD share_token VARCHAR(32) DEFAULT NULL, ADD players JSON NOT NULL, ADD reveal_duration_seconds INT DEFAULT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_48FFF6E5D6594DD6 ON blind_test (share_token)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('DROP INDEX UNIQ_48FFF6E5D6594DD6 ON blind_test');
        $this->addSql('ALTER TABLE blind_test DROP share_token, DROP players, DROP reveal_duration_seconds');
    }
}
