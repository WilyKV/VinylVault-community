<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260215213214 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Fix deezer_track_id column type from INT to BIGINT on existing databases';
    }

    public function up(Schema $schema): void
    {
        // For databases where earlier migrations created deezer_track_id as INT,
        // upgrade to BIGINT (Deezer track IDs can exceed INT range).
        // Safe to run even if already BIGINT.
        $this->addSql('ALTER TABLE track MODIFY deezer_track_id BIGINT DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE track MODIFY deezer_track_id INT DEFAULT NULL');
    }
}
