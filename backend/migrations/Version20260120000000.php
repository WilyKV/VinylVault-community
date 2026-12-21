<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260120000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create initial VinylVault schema';
    }

    public function up(Schema $schema): void
    {
        // User table
        $this->addSql('CREATE TABLE `user` (
            id INT AUTO_INCREMENT NOT NULL,
            email VARCHAR(180) NOT NULL,
            roles JSON NOT NULL,
            password VARCHAR(255) NOT NULL,
            display_name VARCHAR(100) DEFAULT NULL,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            UNIQUE INDEX UNIQ_8D93D649E7927C74 (email),
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Vinyl table
        $this->addSql('CREATE TABLE vinyl (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            discogs_id INT DEFAULT NULL,
            title VARCHAR(255) NOT NULL,
            artist VARCHAR(255) NOT NULL,
            year SMALLINT DEFAULT NULL,
            label VARCHAR(255) DEFAULT NULL,
            genre VARCHAR(255) DEFAULT NULL,
            cover_url VARCHAR(2048) DEFAULT NULL,
            status VARCHAR(20) NOT NULL,
            `condition` VARCHAR(20) DEFAULT NULL,
            original_price NUMERIC(10, 2) DEFAULT NULL,
            paid_price NUMERIC(10, 2) DEFAULT NULL,
            notes LONGTEXT DEFAULT NULL,
            rating SMALLINT DEFAULT NULL,
            added_date DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            INDEX IDX_17F6A5AEA76ED395 (user_id),
            INDEX idx_user_status (user_id, status),
            INDEX idx_user_artist (user_id, artist),
            INDEX idx_discogs (discogs_id),
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Track table
        $this->addSql('CREATE TABLE track (
            id INT AUTO_INCREMENT NOT NULL,
            vinyl_id INT NOT NULL,
            position VARCHAR(20) NOT NULL,
            title VARCHAR(255) NOT NULL,
            duration VARCHAR(20) DEFAULT NULL,
            sort_order SMALLINT DEFAULT 0 NOT NULL,
            INDEX idx_vinyl (vinyl_id),
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Share link table
        $this->addSql('CREATE TABLE share_link (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            token VARCHAR(64) NOT NULL,
            type VARCHAR(20) NOT NULL,
            scope VARCHAR(20) NOT NULL,
            expires_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            is_active TINYINT(1) NOT NULL,
            view_count INT DEFAULT 0 NOT NULL,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            UNIQUE INDEX UNIQ_2DD6E37A5F37A13B (token),
            INDEX IDX_2DD6E37AA76ED395 (user_id),
            INDEX idx_token (token),
            INDEX idx_user_active (user_id, is_active),
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Foreign keys
        $this->addSql('ALTER TABLE vinyl ADD CONSTRAINT FK_17F6A5AEA76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE track ADD CONSTRAINT FK_D6E3F8A6A3C10C23 FOREIGN KEY (vinyl_id) REFERENCES vinyl (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE share_link ADD CONSTRAINT FK_2DD6E37AA76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE vinyl DROP FOREIGN KEY FK_17F6A5AEA76ED395');
        $this->addSql('ALTER TABLE track DROP FOREIGN KEY FK_D6E3F8A6A3C10C23');
        $this->addSql('ALTER TABLE share_link DROP FOREIGN KEY FK_2DD6E37AA76ED395');
        $this->addSql('DROP TABLE share_link');
        $this->addSql('DROP TABLE track');
        $this->addSql('DROP TABLE vinyl');
        $this->addSql('DROP TABLE `user`');
    }
}
