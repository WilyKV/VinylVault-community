<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261221030000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Remember each provider edition and the last fully processed export';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE catalogue_source_edition (source VARCHAR(16) NOT NULL, source_reference VARCHAR(36) NOT NULL, release_id INT NOT NULL, PRIMARY KEY (source, source_reference), UNIQUE INDEX UNIQ_CATALOGUE_SOURCE_EDITION (release_id, source), CONSTRAINT FK_CATALOGUE_SOURCE_EDITION FOREIGN KEY (release_id) REFERENCES catalogue_release (id) ON DELETE CASCADE) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB');
        $this->addSql("INSERT INTO catalogue_source_edition (source, source_reference, release_id) SELECT source, source_reference, id FROM catalogue_release WHERE source IN ('musicbrainz', 'discogs_dump') AND source_reference IS NOT NULL");
        $this->addSql('CREATE TABLE catalogue_source_export (source VARCHAR(16) NOT NULL, snapshot VARCHAR(64) NOT NULL, completed TINYINT(1) NOT NULL DEFAULT 0, imported_at DATETIME NOT NULL, PRIMARY KEY (source)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB');
        $this->addSql('ALTER TABLE catalogue_release ADD moderated_fields JSON DEFAULT NULL');
        $this->addSql('CREATE INDEX IDX_CATALOGUE_CONTRIBUTION_TARGET_STATUS ON catalogue_contribution (target_id, status)');
        $this->addSql("UPDATE catalogue_release r SET moderated_fields = JSON_ARRAY('artist', 'title', 'barcode', 'year', 'label', 'catalogue_number', 'edition_country', 'record_size', 'genre') WHERE EXISTS (SELECT 1 FROM catalogue_contribution c WHERE c.target_id = r.id AND c.status = 'approved')");
        $this->addSql('CREATE INDEX IDX_CATALOGUE_EDITION_MATCH ON catalogue_release (artist(80), title(80), catalogue_number(40))');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE catalogue_source_edition');
        $this->addSql('DROP TABLE catalogue_source_export');
        $this->addSql('ALTER TABLE catalogue_release DROP moderated_fields');
        $this->addSql('DROP INDEX IDX_CATALOGUE_CONTRIBUTION_TARGET_STATUS ON catalogue_contribution');
        $this->addSql('DROP INDEX IDX_CATALOGUE_EDITION_MATCH ON catalogue_release');
    }
}
