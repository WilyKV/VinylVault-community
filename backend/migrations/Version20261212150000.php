<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261212150000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist outgoing request windows and short concurrency leases across PHP workers';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE preview_job (track_id INT NOT NULL PRIMARY KEY, available_at BIGINT NOT NULL DEFAULT 0, INDEX idx_ready (available_at), CONSTRAINT fk_preview_track FOREIGN KEY (track_id) REFERENCES track (id) ON DELETE CASCADE) ENGINE=InnoDB');
        $this->addSql('CREATE TABLE outbound_window (provider VARCHAR(32) NOT NULL PRIMARY KEY, state JSON NOT NULL) ENGINE=InnoDB');
        $this->addSql("INSERT INTO outbound_window VALUES ('discogs', '{}'), ('deezer', '{}')");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE preview_job');
        $this->addSql('DROP TABLE outbound_window');
    }
}
