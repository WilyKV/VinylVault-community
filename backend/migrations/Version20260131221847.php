<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260131221847 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE IF NOT EXISTS community_vinyl (id INT AUTO_INCREMENT NOT NULL, barcode VARCHAR(50) NOT NULL, title VARCHAR(255) NOT NULL, artist VARCHAR(255) NOT NULL, year SMALLINT DEFAULT NULL, label VARCHAR(255) DEFAULT NULL, genre VARCHAR(255) DEFAULT NULL, cover_url VARCHAR(2048) DEFAULT NULL, tracks JSON DEFAULT NULL, created_at DATETIME NOT NULL, created_by_id INT NOT NULL, INDEX idx_community_vinyl_created_by (created_by_id), UNIQUE INDEX uniq_community_vinyl_barcode (barcode), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');

        $sm = $this->connection->createSchemaManager();

        // Add FK only if not already present
        $communityFKs = $sm->listTableForeignKeys('community_vinyl');
        $hasCommunityFK = false;
        foreach ($communityFKs as $fk) {
            if ('FK_755E2959B03A8386' === $fk->getName()) {
                $hasCommunityFK = true;
                break;
            }
        }
        if (!$hasCommunityFK) {
            $this->addSql('ALTER TABLE community_vinyl ADD CONSTRAINT FK_755E2959B03A8386 FOREIGN KEY (created_by_id) REFERENCES `user` (id) ON DELETE CASCADE');
        }

        $this->addSql('ALTER TABLE collection_space CHANGE sort_order sort_order INT NOT NULL, CHANGE created_at created_at DATETIME NOT NULL, CHANGE updated_at updated_at DATETIME NOT NULL');

        // Rename index only if old name exists
        $collectionIndexes = $sm->listTableIndexes('collection_space');
        if (isset($collectionIndexes['idx_space_user'])) {
            $this->addSql('ALTER TABLE collection_space RENAME INDEX idx_space_user TO IDX_6E8A7969A76ED395');
        }

        $this->addSql('ALTER TABLE user CHANGE two_factor_enabled two_factor_enabled TINYINT NOT NULL');

        // Only drop indexes/columns if they exist on the vinyl table
        $vinylIndexes = $sm->listTableIndexes('vinyl');
        if (isset($vinylIndexes['idx_vinyl_barcode'])) {
            $this->addSql('DROP INDEX idx_vinyl_barcode ON vinyl');
        }
        if (isset($vinylIndexes['idx_vinyl_user_barcode'])) {
            $this->addSql('DROP INDEX idx_vinyl_user_barcode ON vinyl');
        }

        $vinylColumns = $sm->listTableColumns('vinyl');
        if (isset($vinylColumns['original_price'])) {
            $this->addSql('ALTER TABLE vinyl DROP original_price');
        }

        if (isset($vinylIndexes['idx_vinyl_space'])) {
            $this->addSql('ALTER TABLE vinyl RENAME INDEX idx_vinyl_space TO IDX_E2E531D23575340');
        }
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE community_vinyl DROP FOREIGN KEY FK_755E2959B03A8386');
        $this->addSql('DROP TABLE community_vinyl');
        $this->addSql('ALTER TABLE collection_space CHANGE sort_order sort_order INT DEFAULT 0 NOT NULL, CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE updated_at updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE collection_space RENAME INDEX idx_6e8a7969a76ed395 TO IDX_SPACE_USER');
        $this->addSql('ALTER TABLE `user` CHANGE two_factor_enabled two_factor_enabled TINYINT DEFAULT 0 NOT NULL');
        $this->addSql('ALTER TABLE vinyl ADD original_price NUMERIC(10, 2) DEFAULT NULL');
        $this->addSql('CREATE INDEX idx_vinyl_barcode ON vinyl (barcode)');
        $this->addSql('CREATE INDEX idx_vinyl_user_barcode ON vinyl (user_id, barcode)');
        $this->addSql('ALTER TABLE vinyl RENAME INDEX idx_e2e531d23575340 TO IDX_VINYL_SPACE');
    }
}
