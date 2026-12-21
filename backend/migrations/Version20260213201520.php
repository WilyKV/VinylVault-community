<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260213201520 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE vote_entry (id INT AUTO_INCREMENT NOT NULL, voter_hash VARCHAR(64) NOT NULL, ip_address VARCHAR(45) DEFAULT NULL, user_agent VARCHAR(255) DEFAULT NULL, voted_at DATETIME NOT NULL, poll_id INT NOT NULL, vinyl_id INT NOT NULL, INDEX IDX_7A48FFBB3C947C0F (poll_id), INDEX IDX_7A48FFBB3FFFF645 (vinyl_id), UNIQUE INDEX unique_vote_per_poll (poll_id, voter_hash), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE vote_poll (id INT AUTO_INCREMENT NOT NULL, token VARCHAR(32) NOT NULL, title VARCHAR(255) NOT NULL, description LONGTEXT DEFAULT NULL, status VARCHAR(255) NOT NULL, created_at DATETIME NOT NULL, closed_at DATETIME DEFAULT NULL, user_id INT NOT NULL, UNIQUE INDEX UNIQ_33DE0B745F37A13B (token), INDEX IDX_33DE0B74A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE vote_poll_vinyl (id INT AUTO_INCREMENT NOT NULL, sort_order INT NOT NULL, poll_id INT NOT NULL, vinyl_id INT NOT NULL, INDEX IDX_83D354243C947C0F (poll_id), INDEX IDX_83D354243FFFF645 (vinyl_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE vote_entry ADD CONSTRAINT FK_7A48FFBB3C947C0F FOREIGN KEY (poll_id) REFERENCES vote_poll (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE vote_entry ADD CONSTRAINT FK_7A48FFBB3FFFF645 FOREIGN KEY (vinyl_id) REFERENCES vinyl (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE vote_poll ADD CONSTRAINT FK_33DE0B74A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE vote_poll_vinyl ADD CONSTRAINT FK_83D354243C947C0F FOREIGN KEY (poll_id) REFERENCES vote_poll (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE vote_poll_vinyl ADD CONSTRAINT FK_83D354243FFFF645 FOREIGN KEY (vinyl_id) REFERENCES vinyl (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE vote_entry DROP FOREIGN KEY FK_7A48FFBB3C947C0F');
        $this->addSql('ALTER TABLE vote_entry DROP FOREIGN KEY FK_7A48FFBB3FFFF645');
        $this->addSql('ALTER TABLE vote_poll DROP FOREIGN KEY FK_33DE0B74A76ED395');
        $this->addSql('ALTER TABLE vote_poll_vinyl DROP FOREIGN KEY FK_83D354243C947C0F');
        $this->addSql('ALTER TABLE vote_poll_vinyl DROP FOREIGN KEY FK_83D354243FFFF645');
        $this->addSql('DROP TABLE vote_entry');
        $this->addSql('DROP TABLE vote_poll');
        $this->addSql('DROP TABLE vote_poll_vinyl');
    }
}
