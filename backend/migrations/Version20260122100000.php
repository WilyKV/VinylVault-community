<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260122100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add barcode column to vinyl table for duplicate detection';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE vinyl ADD barcode VARCHAR(50) DEFAULT NULL');
        $this->addSql('CREATE INDEX idx_vinyl_barcode ON vinyl (barcode)');
        $this->addSql('CREATE INDEX idx_vinyl_user_barcode ON vinyl (user_id, barcode)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX idx_vinyl_user_barcode ON vinyl');
        $this->addSql('DROP INDEX idx_vinyl_barcode ON vinyl');
        $this->addSql('ALTER TABLE vinyl DROP barcode');
    }
}
