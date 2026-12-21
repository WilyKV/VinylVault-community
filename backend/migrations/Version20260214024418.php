<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260214024418 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE blind_test ADD game_mode VARCHAR(255) NOT NULL DEFAULT \'shared\', ADD timer_seconds INT DEFAULT NULL');
        $this->addSql('ALTER TABLE blind_test_round ADD external_title VARCHAR(255) DEFAULT NULL, ADD external_artist VARCHAR(255) DEFAULT NULL, ADD external_cover_url VARCHAR(2048) DEFAULT NULL, CHANGE vinyl_id vinyl_id INT DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE blind_test DROP game_mode, DROP timer_seconds');
        $this->addSql('ALTER TABLE blind_test_round DROP external_title, DROP external_artist, DROP external_cover_url, CHANGE vinyl_id vinyl_id INT NOT NULL');
    }
}
