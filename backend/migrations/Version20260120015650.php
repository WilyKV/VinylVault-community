<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260120015650 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE share_link CHANGE type type VARCHAR(255) NOT NULL, CHANGE scope scope VARCHAR(255) NOT NULL, CHANGE expires_at expires_at DATETIME DEFAULT NULL, CHANGE created_at created_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE share_link RENAME INDEX uniq_2dd6e37a5f37a13b TO UNIQ_8B6B94685F37A13B');
        $this->addSql('ALTER TABLE share_link RENAME INDEX idx_2dd6e37aa76ed395 TO IDX_8B6B9468A76ED395');
        $this->addSql('ALTER TABLE user CHANGE created_at created_at DATETIME NOT NULL, CHANGE updated_at updated_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE vinyl ADD estimated_price NUMERIC(10, 2) DEFAULT NULL, CHANGE status status VARCHAR(255) NOT NULL, CHANGE `condition` `condition` VARCHAR(255) DEFAULT NULL, CHANGE added_date added_date DATETIME NOT NULL, CHANGE created_at created_at DATETIME NOT NULL, CHANGE updated_at updated_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE vinyl RENAME INDEX idx_17f6a5aea76ed395 TO IDX_E2E531DA76ED395');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE share_link CHANGE type type VARCHAR(20) NOT NULL, CHANGE scope scope VARCHAR(20) NOT NULL, CHANGE expires_at expires_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE share_link RENAME INDEX idx_8b6b9468a76ed395 TO IDX_2DD6E37AA76ED395');
        $this->addSql('ALTER TABLE share_link RENAME INDEX uniq_8b6b94685f37a13b TO UNIQ_2DD6E37A5F37A13B');
        $this->addSql('ALTER TABLE `user` CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE updated_at updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE vinyl DROP estimated_price, CHANGE status status VARCHAR(20) NOT NULL, CHANGE `condition` `condition` VARCHAR(20) DEFAULT NULL, CHANGE added_date added_date DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE updated_at updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE vinyl RENAME INDEX idx_e2e531da76ed395 TO IDX_17F6A5AEA76ED395');
    }
}
