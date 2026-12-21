<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260208171535 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE maintenance_log (id INT AUTO_INCREMENT NOT NULL, type VARCHAR(20) NOT NULL, description LONGTEXT DEFAULT NULL, performed_at DATETIME NOT NULL, next_due_at DATETIME DEFAULT NULL, cost NUMERIC(10, 2) DEFAULT NULL, created_at DATETIME NOT NULL, vinyl_id INT NOT NULL, INDEX IDX_26CA3DF33FFFF645 (vinyl_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE maintenance_log ADD CONSTRAINT FK_26CA3DF33FFFF645 FOREIGN KEY (vinyl_id) REFERENCES vinyl (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE maintenance_log DROP FOREIGN KEY FK_26CA3DF33FFFF645');
        $this->addSql('DROP TABLE maintenance_log');
    }
}
