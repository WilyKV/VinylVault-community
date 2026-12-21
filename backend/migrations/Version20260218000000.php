<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260218000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add account deletion, email verification, CGV acceptance fields to user; create user_preferences and push_subscription tables';
    }

    public function up(Schema $schema): void
    {
        // 1. User table: account deletion fields
        $this->addSql('ALTER TABLE `user` ADD deletion_requested_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE `user` ADD scheduled_deletion_date DATE DEFAULT NULL COMMENT \'(DC2Type:date_immutable)\'');
        $this->addSql('ALTER TABLE `user` ADD anonymized_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        // 2. User table: email verification fields
        $this->addSql('ALTER TABLE `user` ADD email_verified TINYINT(1) NOT NULL DEFAULT 0');
        $this->addSql('ALTER TABLE `user` ADD email_verification_token VARCHAR(64) DEFAULT NULL');
        $this->addSql('ALTER TABLE `user` ADD email_verification_expires_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        // 3. User table: CGV/privacy acceptance fields
        $this->addSql('ALTER TABLE `user` ADD accepted_terms_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE `user` ADD accepted_privacy_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        // Mark all existing users as verified (they registered before email verification was required)
        $this->addSql('UPDATE `user` SET email_verified = 1');

        // 4. Create user_preferences table
        $this->addSql('CREATE TABLE user_preferences (
            user_id INT NOT NULL,
            notification_push_enabled TINYINT(1) NOT NULL DEFAULT 0,
            notification_email_enabled TINYINT(1) NOT NULL DEFAULT 1,
            notify_new_features TINYINT(1) NOT NULL DEFAULT 1,
            notify_promotions TINYINT(1) NOT NULL DEFAULT 0,
            notify_account_activity TINYINT(1) NOT NULL DEFAULT 1,
            notify_community_updates TINYINT(1) NOT NULL DEFAULT 0,
            cookie_analytics TINYINT(1) NOT NULL DEFAULT 0,
            cookie_marketing TINYINT(1) NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id),
            CONSTRAINT FK_USER_PREFS_USER FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // 5. Create push_subscription table
        $this->addSql('CREATE TABLE push_subscription (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            endpoint LONGTEXT NOT NULL,
            p256dh_key LONGTEXT NOT NULL,
            auth_key LONGTEXT NOT NULL,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            INDEX IDX_PUSH_SUB_USER (user_id),
            UNIQUE INDEX UNIQ_PUSH_SUB_ENDPOINT (endpoint(768)),
            PRIMARY KEY(id),
            CONSTRAINT FK_PUSH_SUB_USER FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE push_subscription');
        $this->addSql('DROP TABLE user_preferences');
        $this->addSql('ALTER TABLE `user` DROP deletion_requested_at');
        $this->addSql('ALTER TABLE `user` DROP scheduled_deletion_date');
        $this->addSql('ALTER TABLE `user` DROP anonymized_at');
        $this->addSql('ALTER TABLE `user` DROP email_verified');
        $this->addSql('ALTER TABLE `user` DROP email_verification_token');
        $this->addSql('ALTER TABLE `user` DROP email_verification_expires_at');
        $this->addSql('ALTER TABLE `user` DROP accepted_terms_at');
        $this->addSql('ALTER TABLE `user` DROP accepted_privacy_at');
    }
}
