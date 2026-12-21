<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260123120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add color column to vinyl table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE vinyl ADD color VARCHAR(50) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE vinyl DROP COLUMN color');
    }
}
