<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260504230911 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE feature_trial_usage (id INT AUTO_INCREMENT NOT NULL, feature_key VARCHAR(64) NOT NULL, consumed_at DATETIME NOT NULL, user_id INT NOT NULL, INDEX idx_user_id (user_id), UNIQUE INDEX unique_user_feature (user_id, feature_key), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE feature_trial_usage ADD CONSTRAINT FK_4455FB0BA76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE feature_trial_usage DROP FOREIGN KEY FK_4455FB0BA76ED395');
        $this->addSql('DROP TABLE feature_trial_usage');
    }
}
