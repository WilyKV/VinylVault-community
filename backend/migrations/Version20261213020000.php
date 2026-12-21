<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261213020000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Track original catalogue discoveries, private evidence and cumulative pass credits';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE catalogue_release ADD canonical_barcode VARCHAR(14) DEFAULT NULL, ADD shop_price_cents INT DEFAULT NULL, ADD shop_name VARCHAR(120) DEFAULT NULL, ADD observed_at DATETIME DEFAULT NULL, ADD INDEX IDX_CATALOGUE_CANONICAL_BARCODE (canonical_barcode)');
        $this->addSql("UPDATE catalogue_release SET canonical_barcode = NULLIF(TRIM(LEADING '0' FROM barcode), '') WHERE barcode REGEXP '^[0-9]{8,14}$'");
        $this->addSql('CREATE TABLE catalogue_known_barcode (code VARCHAR(14) NOT NULL PRIMARY KEY) ENGINE=InnoDB');
        $this->addSql('INSERT INTO catalogue_known_barcode (code) SELECT DISTINCT canonical_barcode FROM catalogue_release WHERE canonical_barcode IS NOT NULL');
        $this->addSql('ALTER TABLE catalogue_contribution ADD earned_credit TINYINT NOT NULL DEFAULT 0, ADD completion_points SMALLINT NOT NULL DEFAULT 0, ADD shop_price_cents INT DEFAULT NULL, ADD shop_name VARCHAR(120) DEFAULT NULL, ADD observed_at DATETIME DEFAULT NULL');
        $this->addSql('CREATE TABLE catalogue_cover_evidence (contribution_id INT NOT NULL PRIMARY KEY, jpeg MEDIUMBLOB NOT NULL, CONSTRAINT FK_CATALOGUE_COVER_EVIDENCE FOREIGN KEY (contribution_id) REFERENCES catalogue_contribution (id) ON DELETE CASCADE) ENGINE=InnoDB');
        $this->addSql('CREATE TABLE catalogue_redemption (id INT AUTO_INCREMENT NOT NULL, user_id INT NOT NULL, request_id CHAR(36) NOT NULL, plan VARCHAR(16) NOT NULL, months INT NOT NULL, credits INT NOT NULL, starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL, UNIQUE INDEX UNIQ_CATALOGUE_REDEMPTION_REQUEST (user_id, request_id), INDEX IDX_CATALOGUE_REDEMPTION_PERIOD (user_id, ends_at), PRIMARY KEY(id), CONSTRAINT FK_CATALOGUE_REDEMPTION_USER FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE) ENGINE=InnoDB');
        $this->addSql('ALTER TABLE `user` ADD catalogue_public_profile TINYINT NOT NULL DEFAULT 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` DROP catalogue_public_profile');
        $this->addSql('DROP TABLE catalogue_redemption');
        $this->addSql('DROP TABLE catalogue_cover_evidence');
        $this->addSql('DROP TABLE catalogue_known_barcode');
        $this->addSql('ALTER TABLE catalogue_contribution DROP earned_credit, DROP completion_points, DROP shop_price_cents, DROP shop_name, DROP observed_at');
        $this->addSql('ALTER TABLE catalogue_release DROP INDEX IDX_CATALOGUE_CANONICAL_BARCODE, DROP canonical_barcode, DROP shop_price_cents, DROP shop_name, DROP observed_at');
    }
}
