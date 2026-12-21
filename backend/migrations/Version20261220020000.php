<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261220020000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add catalogue genres and count collection additions for published editions';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE catalogue_release ADD genre VARCHAR(80) DEFAULT NULL, ADD INDEX IDX_CATALOGUE_SOURCE_GENRE (source, genre)');
        $this->addSql('ALTER TABLE vinyl ADD catalogue_release_id INT DEFAULT NULL, ADD INDEX idx_catalogue_collection (catalogue_release_id, status, user_id)');
        $this->addSql("UPDATE vinyl v JOIN (
            SELECT canonical_barcode, MIN(id) AS release_id FROM catalogue_release
            WHERE source IN ('community', 'musicbrainz') AND canonical_barcode IS NOT NULL
            GROUP BY canonical_barcode HAVING COUNT(*) = 1
        ) r ON r.canonical_barcode = TRIM(LEADING '0' FROM v.barcode)
        SET v.catalogue_release_id = r.release_id
        WHERE v.barcode REGEXP '^[0-9]{8,14}$' AND v.catalogue_release_id IS NULL");

        // Verified album genres from the structured Wikidata statements (CC0).
        foreach ([
            '5ddbe867-ebce-445d-a175-d90516e426da' => 'Rock',  // King Crimson, Beat (Q813063).
            'f8f2a5e5-530c-433c-9b4a-c3fae8c20e34' => 'Pop',  // Culture Club, Colour by Numbers (Q287982).
            '885360ce-c09f-4f7c-a95b-5abe3ed56239' => 'Metal', // Darkthrone, Hate Them (Q1756597).
            'f09a3d0b-5760-41e5-bd62-1e7403b27522' => 'Metal', // Slayer, Reign in Blood (Q474960).
        ] as $release => $genre) {
            $this->addSql("UPDATE catalogue_release SET genre = ? WHERE source = 'musicbrainz' AND source_reference = ? AND genre IS NULL", [$genre, $release]);
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE vinyl DROP INDEX idx_catalogue_collection, DROP catalogue_release_id');
        $this->addSql('ALTER TABLE catalogue_release DROP INDEX IDX_CATALOGUE_SOURCE_GENRE, DROP genre');
    }
}
