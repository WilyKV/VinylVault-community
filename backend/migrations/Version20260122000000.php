<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Add collection spaces feature.
 */
final class Version20260122000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add collection_space table and space relationship to vinyl';
    }

    public function up(Schema $schema): void
    {
        // Create collection_space table
        $this->addSql('CREATE TABLE collection_space (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            name VARCHAR(100) NOT NULL,
            color VARCHAR(7) DEFAULT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            INDEX IDX_SPACE_USER (user_id),
            INDEX idx_user_space_order (user_id, sort_order),
            PRIMARY KEY(id),
            CONSTRAINT FK_SPACE_USER FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Add space_id and position_in_space columns to vinyl table
        $this->addSql('ALTER TABLE vinyl ADD space_id INT DEFAULT NULL, ADD position_in_space INT DEFAULT NULL');
        $this->addSql('ALTER TABLE vinyl ADD CONSTRAINT FK_VINYL_SPACE FOREIGN KEY (space_id) REFERENCES collection_space (id) ON DELETE SET NULL');
        $this->addSql('CREATE INDEX IDX_VINYL_SPACE ON vinyl (space_id)');
    }

    public function down(Schema $schema): void
    {
        // Remove foreign key and columns from vinyl
        $this->addSql('ALTER TABLE vinyl DROP FOREIGN KEY FK_VINYL_SPACE');
        $this->addSql('DROP INDEX IDX_VINYL_SPACE ON vinyl');
        $this->addSql('ALTER TABLE vinyl DROP space_id, DROP position_in_space');

        // Drop collection_space table
        $this->addSql('DROP TABLE collection_space');
    }
}
