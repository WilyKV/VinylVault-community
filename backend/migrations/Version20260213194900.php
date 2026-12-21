<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260213194900 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE blind_test (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(255) NOT NULL, status VARCHAR(255) NOT NULL, teams JSON NOT NULL, scores JSON NOT NULL, current_round INT NOT NULL, created_at DATETIME NOT NULL, finished_at DATETIME DEFAULT NULL, user_id INT NOT NULL, INDEX IDX_48FFF6E5A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE blind_test_round (id INT AUTO_INCREMENT NOT NULL, round_number INT NOT NULL, audio_url VARCHAR(2048) NOT NULL, is_revealed TINYINT NOT NULL, blind_test_id INT NOT NULL, vinyl_id INT NOT NULL, INDEX IDX_6EA7F3EDA68C7E85 (blind_test_id), INDEX IDX_6EA7F3ED3FFFF645 (vinyl_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE blind_test ADD CONSTRAINT FK_48FFF6E5A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE blind_test_round ADD CONSTRAINT FK_6EA7F3EDA68C7E85 FOREIGN KEY (blind_test_id) REFERENCES blind_test (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE blind_test_round ADD CONSTRAINT FK_6EA7F3ED3FFFF645 FOREIGN KEY (vinyl_id) REFERENCES vinyl (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE blind_test DROP FOREIGN KEY FK_48FFF6E5A76ED395');
        $this->addSql('ALTER TABLE blind_test_round DROP FOREIGN KEY FK_6EA7F3EDA68C7E85');
        $this->addSql('ALTER TABLE blind_test_round DROP FOREIGN KEY FK_6EA7F3ED3FFFF645');
        $this->addSql('DROP TABLE blind_test');
        $this->addSql('DROP TABLE blind_test_round');
    }
}
