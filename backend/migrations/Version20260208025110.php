<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260208025110 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE IF NOT EXISTS vinyl_record (id INT AUTO_INCREMENT NOT NULL, barcode VARCHAR(255) DEFAULT NULL, discogs_id INT DEFAULT NULL, title VARCHAR(500) NOT NULL, artist VARCHAR(500) NOT NULL, year INT DEFAULT NULL, label VARCHAR(255) DEFAULT NULL, genre VARCHAR(255) DEFAULT NULL, country VARCHAR(100) DEFAULT NULL, format VARCHAR(100) DEFAULT NULL, cover_url LONGTEXT DEFAULT NULL, metadata JSON DEFAULT NULL, scan_count INT DEFAULT 1 NOT NULL, last_scanned_at DATETIME NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, INDEX idx_barcode (barcode), UNIQUE INDEX uniq_discogs_id (discogs_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('DROP TABLE IF EXISTS anonymous_session');
        $this->addSql('DROP TABLE IF EXISTS anonymous_vinyl');
        $this->addSql('DROP TABLE IF EXISTS plan');
        $this->addSql('DROP TABLE IF EXISTS subscription');
        $this->addSql('DROP TABLE IF EXISTS usage_tracker');

        // Transition user table from discogs_token to discogs OAuth columns
        $sm = $this->connection->createSchemaManager();
        $userColumns = $sm->listTableColumns('user');
        if (isset($userColumns['discogs_token'])) {
            $this->addSql('ALTER TABLE `user` DROP discogs_token');
        }
        if (!isset($userColumns['discogs_access_token'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_access_token LONGTEXT DEFAULT NULL');
        }
        if (!isset($userColumns['discogs_access_token_secret'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_access_token_secret LONGTEXT DEFAULT NULL');
        }
        if (!isset($userColumns['discogs_username'])) {
            $this->addSql('ALTER TABLE `user` ADD discogs_username VARCHAR(255) DEFAULT NULL');
        }

        // Add deezer columns to track table if missing
        $trackColumns = $sm->listTableColumns('track');
        if (!isset($trackColumns['deezer_preview_url'])) {
            $this->addSql('ALTER TABLE track ADD deezer_preview_url VARCHAR(2048) DEFAULT NULL');
        }
        if (!isset($trackColumns['deezer_track_id'])) {
            $this->addSql('ALTER TABLE track ADD deezer_track_id BIGINT DEFAULT NULL');
        }
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE anonymous_session (id INT AUTO_INCREMENT NOT NULL, session_token VARCHAR(64) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, owned_vinyls_count INT NOT NULL, wishlist_vinyls_count INT NOT NULL, active_share_links_count INT NOT NULL, last_active_at DATETIME NOT NULL, created_at DATETIME NOT NULL, migrated_at DATETIME DEFAULT NULL, migrated_to_user_id INT DEFAULT NULL, UNIQUE INDEX UNIQ_254F6973844A19ED (session_token), INDEX IDX_254F697383629D75 (migrated_to_user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_0900_ai_ci` ENGINE = InnoDB COMMENT = \'\' ');
        $this->addSql('CREATE TABLE anonymous_vinyl (id INT AUTO_INCREMENT NOT NULL, discogs_id INT DEFAULT NULL, barcode VARCHAR(50) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, title VARCHAR(255) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, artist VARCHAR(255) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, year SMALLINT DEFAULT NULL, label VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, genre VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, cover_url VARCHAR(2048) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, status VARCHAR(255) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, `condition` VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, estimated_price NUMERIC(10, 2) DEFAULT NULL, paid_price NUMERIC(10, 2) DEFAULT NULL, notes LONGTEXT CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, rating SMALLINT DEFAULT NULL, added_date DATE NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, session_id INT NOT NULL, migrated_to_vinyl_id INT DEFAULT NULL, INDEX IDX_ADF8119B613FECDF (session_id), INDEX IDX_ADF8119B9FD11873 (migrated_to_vinyl_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_0900_ai_ci` ENGINE = InnoDB COMMENT = \'\' ');
        $this->addSql('CREATE TABLE plan (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(50) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, display_name VARCHAR(100) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, price NUMERIC(10, 2) DEFAULT NULL, currency VARCHAR(3) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, `interval` VARCHAR(20) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, max_owned_vinyls INT NOT NULL, max_wishlist_vinyls INT NOT NULL, max_share_links INT NOT NULL, daily_scan_limit INT NOT NULL, max_collection_spaces INT NOT NULL, show_ads TINYINT NOT NULL, can_export_data TINYINT NOT NULL, stripe_product_id VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, stripe_price_id VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, features JSON DEFAULT NULL, sort_order INT NOT NULL, is_active TINYINT NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, UNIQUE INDEX UNIQ_DD5A5B7D5E237E06 (name), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_0900_ai_ci` ENGINE = InnoDB COMMENT = \'\' ');
        $this->addSql('CREATE TABLE subscription (id INT AUTO_INCREMENT NOT NULL, status VARCHAR(255) CHARACTER SET utf8mb4 NOT NULL COLLATE `utf8mb4_0900_ai_ci`, stripe_subscription_id VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, stripe_customer_id VARCHAR(255) CHARACTER SET utf8mb4 DEFAULT NULL COLLATE `utf8mb4_0900_ai_ci`, current_period_start DATETIME NOT NULL, current_period_end DATETIME NOT NULL, cancel_at_period_end TINYINT NOT NULL, canceled_at DATETIME DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, user_id INT NOT NULL, plan_id INT NOT NULL, INDEX IDX_A3C664D3E899029B (plan_id), UNIQUE INDEX UNIQ_A3C664D3A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_0900_ai_ci` ENGINE = InnoDB COMMENT = \'\' ');
        $this->addSql('CREATE TABLE usage_tracker (id INT AUTO_INCREMENT NOT NULL, date DATE NOT NULL, scans_count INT NOT NULL, created_at DATETIME NOT NULL, user_id INT DEFAULT NULL, session_id INT DEFAULT NULL, INDEX IDX_F2E75CB0613FECDF (session_id), INDEX IDX_F2E75CB0A76ED395 (user_id), UNIQUE INDEX session_date_unique (session_id, date), UNIQUE INDEX user_date_unique (user_id, date), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_0900_ai_ci` ENGINE = InnoDB COMMENT = \'\' ');
        $this->addSql('ALTER TABLE anonymous_session ADD CONSTRAINT `FK_254F697383629D75` FOREIGN KEY (migrated_to_user_id) REFERENCES user (id) ON UPDATE NO ACTION ON DELETE SET NULL');
        $this->addSql('ALTER TABLE anonymous_vinyl ADD CONSTRAINT `FK_ADF8119B613FECDF` FOREIGN KEY (session_id) REFERENCES anonymous_session (id) ON UPDATE NO ACTION ON DELETE CASCADE');
        $this->addSql('ALTER TABLE anonymous_vinyl ADD CONSTRAINT `FK_ADF8119B9FD11873` FOREIGN KEY (migrated_to_vinyl_id) REFERENCES vinyl (id) ON UPDATE NO ACTION ON DELETE SET NULL');
        $this->addSql('ALTER TABLE subscription ADD CONSTRAINT `FK_A3C664D3A76ED395` FOREIGN KEY (user_id) REFERENCES user (id) ON UPDATE NO ACTION ON DELETE CASCADE');
        $this->addSql('ALTER TABLE subscription ADD CONSTRAINT `FK_A3C664D3E899029B` FOREIGN KEY (plan_id) REFERENCES plan (id) ON UPDATE NO ACTION ON DELETE NO ACTION');
        $this->addSql('ALTER TABLE usage_tracker ADD CONSTRAINT `FK_F2E75CB0613FECDF` FOREIGN KEY (session_id) REFERENCES anonymous_session (id) ON UPDATE NO ACTION ON DELETE CASCADE');
        $this->addSql('ALTER TABLE usage_tracker ADD CONSTRAINT `FK_F2E75CB0A76ED395` FOREIGN KEY (user_id) REFERENCES user (id) ON UPDATE NO ACTION ON DELETE CASCADE');
        $this->addSql('DROP TABLE vinyl_record');
        $this->addSql('ALTER TABLE `user` ADD discogs_token LONGTEXT DEFAULT NULL, DROP discogs_access_token, DROP discogs_access_token_secret, CHANGE discogs_username stripe_customer_id VARCHAR(255) DEFAULT NULL');
    }
}
