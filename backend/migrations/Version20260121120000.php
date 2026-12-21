<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260121120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add profile fields (firstName, lastName) and 2FA/WebAuthn fields to user table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` ADD first_name VARCHAR(100) DEFAULT NULL');
        $this->addSql('ALTER TABLE `user` ADD last_name VARCHAR(100) DEFAULT NULL');
        $this->addSql('ALTER TABLE `user` ADD two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0');
        $this->addSql('ALTER TABLE `user` ADD two_factor_secret VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE `user` ADD webauthn_credentials LONGTEXT DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` DROP first_name');
        $this->addSql('ALTER TABLE `user` DROP last_name');
        $this->addSql('ALTER TABLE `user` DROP two_factor_enabled');
        $this->addSql('ALTER TABLE `user` DROP two_factor_secret');
        $this->addSql('ALTER TABLE `user` DROP webauthn_credentials');
    }
}
