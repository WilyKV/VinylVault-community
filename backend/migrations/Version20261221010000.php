<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261221010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store private Deezer widget beta preference per admin account';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` ADD private_deezer_beta_enabled TINYINT(1) DEFAULT 0 NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` DROP private_deezer_beta_enabled');
    }
}
