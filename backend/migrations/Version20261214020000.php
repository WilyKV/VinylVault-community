<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214020000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow independent catalogue records alongside unpublished legacy Discogs records';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("ALTER TABLE catalogue_release ADD legacy_discogs TINYINT GENERATED ALWAYS AS (source = 'discogs_cc0') STORED, DROP INDEX UNIQ_CATALOGUE_RELEASE, ADD UNIQUE INDEX UNIQ_CATALOGUE_RELEASE_SCOPE (legacy_discogs, fingerprint)");
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Restoring global uniqueness could remove independently contributed editions.');
    }
}
