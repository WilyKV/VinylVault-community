<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261213010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add an independent moderated catalogue and a one-time contribution reward';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE catalogue_release (id INT AUTO_INCREMENT NOT NULL, artist VARCHAR(255) NOT NULL, title VARCHAR(255) NOT NULL, barcode VARCHAR(50) DEFAULT NULL, year SMALLINT DEFAULT NULL, label VARCHAR(255) DEFAULT NULL, catalogue_number VARCHAR(100) DEFAULT NULL, fingerprint CHAR(64) NOT NULL, source VARCHAR(16) NOT NULL, source_reference VARCHAR(36) DEFAULT NULL, revision INT NOT NULL DEFAULT 1, INDEX IDX_CATALOGUE_BARCODE (barcode), UNIQUE INDEX UNIQ_CATALOGUE_RELEASE (fingerprint), UNIQUE INDEX UNIQ_CATALOGUE_SOURCE_REFERENCE (source, source_reference), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB');
        $this->addSql('CREATE TABLE catalogue_contribution (id INT AUTO_INCREMENT NOT NULL, contributor_id INT DEFAULT NULL, target_id INT DEFAULT NULL, target_revision INT DEFAULT NULL, metadata JSON NOT NULL, fingerprint CHAR(64) NOT NULL, status VARCHAR(16) NOT NULL, INDEX IDX_CATALOGUE_CONTRIBUTION_PROGRESS (contributor_id, status), INDEX IDX_CATALOGUE_CONTRIBUTION_REVIEW (status, id), UNIQUE INDEX UNIQ_CATALOGUE_CONTRIBUTION (contributor_id, fingerprint), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB');
        $this->addSql('ALTER TABLE catalogue_contribution ADD CONSTRAINT FK_CATALOGUE_CONTRIBUTOR FOREIGN KEY (contributor_id) REFERENCES `user` (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE `user` ADD catalogue_reward_until DATETIME DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE catalogue_contribution');
        $this->addSql('DROP TABLE catalogue_release');
        $this->addSql('ALTER TABLE `user` DROP catalogue_reward_until');
    }
}
