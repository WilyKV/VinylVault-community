<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261220010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store expiring password recovery requests and track session revocation';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` ADD auth_version INT DEFAULT 0 NOT NULL, ADD password_reset_hash VARCHAR(64) DEFAULT NULL, ADD password_reset_expires_at DATETIME DEFAULT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_USER_PASSWORD_RESET_HASH ON `user` (password_reset_hash)');
        $this->addSql('ALTER TABLE refresh_token ADD auth_version INT DEFAULT 0 NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE refresh_token DROP auth_version');
        $this->addSql('DROP INDEX UNIQ_USER_PASSWORD_RESET_HASH ON `user`');
        $this->addSql('ALTER TABLE `user` DROP auth_version, DROP password_reset_hash, DROP password_reset_expires_at');
    }
}
