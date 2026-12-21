<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Update subscription_plan data: rename free_plus slug to standard, update limits and prices.
 * The subscription_plan table may not exist in all environments (fallback to PHP constants);
 * the migration is skipped gracefully when the table is absent.
 */
final class Version20260504222310 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Rename free_plus plan to standard; update plan limits and prices for new tier structure';
    }

    public function up(Schema $schema): void
    {
        $this->skipIf(!$schema->hasTable('subscription_plan'), 'subscription_plan table not present, skipping plan slug migration');

        // Rename free_plus to standard
        $this->addSql("
            UPDATE subscription_plan
            SET slug = 'standard',
                name = 'Pass Mélomane',
                price = 1.99,
                collection_limit = 25,
                wishlist_limit = 25,
                share_link_limit = 1,
                digger_notebook_limit = 5,
                blind_test_weekly_limit = 0,
                vote_poll_weekly_limit = 0,
                ai_monthly_budget_cents = 0
            WHERE slug = 'free_plus'
        ");

        // Update free plan limits
        $this->addSql("
            UPDATE subscription_plan
            SET collection_limit = 10,
                wishlist_limit = 5
            WHERE slug = 'free'
        ");
    }

    public function down(Schema $schema): void
    {
        $this->skipIf(!$schema->hasTable('subscription_plan'), 'subscription_plan table not present, skipping plan slug rollback');

        // Revert standard back to free_plus
        $this->addSql("
            UPDATE subscription_plan
            SET slug = 'free_plus',
                name = 'Gratuit+',
                price = 0.00,
                collection_limit = 25,
                wishlist_limit = 25,
                share_link_limit = 1,
                digger_notebook_limit = 3,
                blind_test_weekly_limit = 1,
                vote_poll_weekly_limit = 1,
                ai_monthly_budget_cents = 0
            WHERE slug = 'standard'
        ");

        // Revert free plan limits
        $this->addSql("
            UPDATE subscription_plan
            SET collection_limit = 5,
                wishlist_limit = 5
            WHERE slug = 'free'
        ");
    }
}
