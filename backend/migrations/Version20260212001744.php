<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Add Stripe customer and subscription IDs to User table.
 */
final class Version20260212001744 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add stripe_customer_id and stripe_subscription_id to user table for Stripe integration';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE user ADD stripe_customer_id VARCHAR(255) DEFAULT NULL, ADD stripe_subscription_id VARCHAR(255) DEFAULT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_8D93D649B0C4B7A6 ON user (stripe_customer_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX UNIQ_8D93D649B0C4B7A6 ON user');
        $this->addSql('ALTER TABLE user DROP stripe_customer_id, DROP stripe_subscription_id');
    }
}
