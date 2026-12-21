<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist the private catalogue pilot switch';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE catalogue_pilot (id TINYINT PRIMARY KEY, enabled TINYINT(1) NOT NULL, updated_at DATETIME NOT NULL, updated_by INT DEFAULT NULL, CONSTRAINT FK_CATALOGUE_PILOT_ADMIN FOREIGN KEY (updated_by) REFERENCES `user` (id) ON DELETE SET NULL) ENGINE=InnoDB');
        $this->addSql('ALTER TABLE `user` ADD catalogue_beta_tester TINYINT(1) NOT NULL DEFAULT 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE catalogue_pilot');
        $this->addSql('ALTER TABLE `user` DROP catalogue_beta_tester');
    }
}
