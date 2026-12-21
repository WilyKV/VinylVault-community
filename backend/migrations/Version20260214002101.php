<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260214002101 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE user ADD custom_collection_limit INT DEFAULT NULL, ADD custom_wishlist_limit INT DEFAULT NULL, ADD custom_share_link_limit INT DEFAULT NULL, ADD custom_subscription_label VARCHAR(100) DEFAULT NULL, ADD downgrade_target_tier VARCHAR(20) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE `user` DROP custom_collection_limit, DROP custom_wishlist_limit, DROP custom_share_link_limit, DROP custom_subscription_label, DROP downgrade_target_tier');
    }
}
