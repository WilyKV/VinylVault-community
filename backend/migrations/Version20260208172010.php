<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260208172010 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE record_shop (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(255) NOT NULL, address VARCHAR(500) DEFAULT NULL, city VARCHAR(255) DEFAULT NULL, country VARCHAR(100) DEFAULT NULL, latitude NUMERIC(10, 7) DEFAULT NULL, longitude NUMERIC(10, 7) DEFAULT NULL, description LONGTEXT DEFAULT NULL, rating INT DEFAULT NULL, specialties JSON DEFAULT NULL, website VARCHAR(500) DEFAULT NULL, phone VARCHAR(50) DEFAULT NULL, last_visited_at DATETIME DEFAULT NULL, is_favorite TINYINT NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, user_id INT NOT NULL, INDEX IDX_49DDDD76A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE shop_visit (id INT AUTO_INCREMENT NOT NULL, visited_at DATETIME NOT NULL, notes LONGTEXT DEFAULT NULL, purchases JSON DEFAULT NULL, rating INT DEFAULT NULL, created_at DATETIME NOT NULL, record_shop_id INT NOT NULL, INDEX IDX_8468B36BFAC9C4A0 (record_shop_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE record_shop ADD CONSTRAINT FK_49DDDD76A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE shop_visit ADD CONSTRAINT FK_8468B36BFAC9C4A0 FOREIGN KEY (record_shop_id) REFERENCES record_shop (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE record_shop DROP FOREIGN KEY FK_49DDDD76A76ED395');
        $this->addSql('ALTER TABLE shop_visit DROP FOREIGN KEY FK_8468B36BFAC9C4A0');
        $this->addSql('DROP TABLE record_shop');
        $this->addSql('DROP TABLE shop_visit');
    }
}
