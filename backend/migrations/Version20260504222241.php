<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Add grandfathered_until column to user table; migrate free_plus users to standard with
 * 90-day grandfathering. Also normalizes index names across several tables to Doctrine
 * auto-generated conventions (combined with T2 tier migration in a single diff).
 *
 * NOTE: Index normalization operations are guarded against partial states — the migration is
 * idempotent if some index renames/drops were already applied by a prior migration.
 */
final class Version20260504222241 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add grandfathered_until column to user table; migrate free_plus users to standard with 90-day grandfathering';
    }

    public function up(Schema $schema): void
    {
        $db = $this->connection->getDatabase();

        $this->addSql('ALTER TABLE ai_usage_log CHANGE created_at created_at DATETIME NOT NULL, CHANGE has_suggestions has_suggestions TINYINT NOT NULL');

        // Guard: only rename if source index exists
        if ($this->indexExists($db, 'ai_usage_log', 'idx_ai_usage_user')) {
            $this->addSql('ALTER TABLE ai_usage_log RENAME INDEX idx_ai_usage_user TO IDX_B9BDAD34A76ED395');
        }

        // Guard: only drop if the old index names exist
        if ($this->indexExists($db, 'blind_test', 'idx_blind_test_user_id')) {
            $this->addSql('DROP INDEX idx_blind_test_user_id ON blind_test');
        }
        if ($this->indexExists($db, 'blind_test', 'idx_blind_test_user_created')) {
            $this->addSql('DROP INDEX idx_blind_test_user_created ON blind_test');
        }
        if ($this->indexExists($db, 'blind_test', 'idx_blind_test_created_at')) {
            $this->addSql('DROP INDEX idx_blind_test_created_at ON blind_test');
        }

        $this->addSql('ALTER TABLE blind_test_creation_log CHANGE created_at created_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE blind_test_playlist CHANGE active active TINYINT NOT NULL, CHANGE created_at created_at DATETIME NOT NULL');

        if ($this->indexExists($db, 'blind_test_round', 'idx_blind_test_round_blind_test_id')) {
            $this->addSql('DROP INDEX idx_blind_test_round_blind_test_id ON blind_test_round');
        }

        $this->addSql('ALTER TABLE legal_page CHANGE updated_at updated_at DATETIME NOT NULL');

        if ($this->indexExists($db, 'legal_page', 'uniq_legal_page_slug')) {
            $this->addSql('ALTER TABLE legal_page RENAME INDEX uniq_legal_page_slug TO UNIQ_39715897989D9B62');
        }

        // Guard: endpoint index rename — only if the old name exists and new name does not
        if ($this->indexExists($db, 'push_subscription', 'UNIQ_PUSH_SUB_ENDPOINT')
            && !$this->indexExists($db, 'push_subscription', 'UNIQ_562830F3C4420F7B')
        ) {
            $this->addSql('ALTER TABLE push_subscription DROP INDEX UNIQ_PUSH_SUB_ENDPOINT, ADD UNIQUE INDEX UNIQ_562830F3C4420F7B (endpoint(768))');
        }

        $this->addSql('ALTER TABLE push_subscription CHANGE created_at created_at DATETIME NOT NULL');

        if ($this->indexExists($db, 'push_subscription', 'idx_push_sub_user')) {
            $this->addSql('ALTER TABLE push_subscription RENAME INDEX idx_push_sub_user TO IDX_562830F3A76ED395');
        }

        if ($this->indexExists($db, 'record_shop', 'idx_record_shop_user_id')) {
            $this->addSql('DROP INDEX idx_record_shop_user_id ON record_shop');
        }

        $this->addSql('ALTER TABLE refresh_token CHANGE created_at created_at DATETIME NOT NULL, CHANGE expires_at expires_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE user ADD grandfathered_until DATETIME DEFAULT NULL, CHANGE subscription_tier subscription_tier VARCHAR(50) NOT NULL, CHANGE deletion_requested_at deletion_requested_at DATETIME DEFAULT NULL, CHANGE scheduled_deletion_date scheduled_deletion_date DATE DEFAULT NULL, CHANGE anonymized_at anonymized_at DATETIME DEFAULT NULL, CHANGE email_verified email_verified TINYINT NOT NULL, CHANGE email_verification_expires_at email_verification_expires_at DATETIME DEFAULT NULL, CHANGE accepted_terms_at accepted_terms_at DATETIME DEFAULT NULL, CHANGE accepted_privacy_at accepted_privacy_at DATETIME DEFAULT NULL');
        // Migrate existing free_plus users to free with 90-day grandfathering (PlanResolverService
        // will resolve grandfathered FREE users to STANDARD access; keeping tier=free avoids
        // confusing StripeService into thinking these users have a paid subscription to cancel).
        $this->addSql("UPDATE `user` SET subscription_tier = 'free', grandfathered_until = DATE_ADD(NOW(), INTERVAL 90 DAY) WHERE subscription_tier = 'free_plus'");
        $this->addSql('ALTER TABLE user_preferences CHANGE notification_push_enabled notification_push_enabled TINYINT NOT NULL, CHANGE notification_email_enabled notification_email_enabled TINYINT NOT NULL, CHANGE notify_new_features notify_new_features TINYINT NOT NULL, CHANGE notify_promotions notify_promotions TINYINT NOT NULL, CHANGE notify_account_activity notify_account_activity TINYINT NOT NULL, CHANGE notify_community_updates notify_community_updates TINYINT NOT NULL, CHANGE cookie_analytics cookie_analytics TINYINT NOT NULL, CHANGE cookie_marketing cookie_marketing TINYINT NOT NULL');

        if ($this->indexExists($db, 'vote_poll', 'idx_vote_poll_user_id')) {
            $this->addSql('DROP INDEX idx_vote_poll_user_id ON vote_poll');
        }
        if ($this->indexExists($db, 'vote_poll', 'idx_vote_poll_user_created')) {
            $this->addSql('DROP INDEX idx_vote_poll_user_created ON vote_poll');
        }
        if ($this->indexExists($db, 'vote_poll', 'idx_vote_poll_created_at')) {
            $this->addSql('DROP INDEX idx_vote_poll_created_at ON vote_poll');
        }
    }

    public function down(Schema $schema): void
    {
        $db = $this->connection->getDatabase();

        $this->addSql('ALTER TABLE ai_usage_log CHANGE has_suggestions has_suggestions TINYINT DEFAULT 1 NOT NULL, CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        if ($this->indexExists($db, 'ai_usage_log', 'IDX_B9BDAD34A76ED395')) {
            $this->addSql('ALTER TABLE ai_usage_log RENAME INDEX idx_b9bdad34a76ed395 TO IDX_AI_USAGE_USER');
        }

        $this->addSql('CREATE INDEX idx_blind_test_user_id ON blind_test (user_id)');
        $this->addSql('CREATE INDEX idx_blind_test_user_created ON blind_test (user_id, created_at)');
        $this->addSql('CREATE INDEX idx_blind_test_created_at ON blind_test (created_at)');
        $this->addSql('ALTER TABLE blind_test_creation_log CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE blind_test_playlist CHANGE active active TINYINT DEFAULT 1 NOT NULL, CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('CREATE INDEX idx_blind_test_round_blind_test_id ON blind_test_round (blind_test_id)');
        $this->addSql('ALTER TABLE legal_page CHANGE updated_at updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        if ($this->indexExists($db, 'legal_page', 'UNIQ_39715897989D9B62')) {
            $this->addSql('ALTER TABLE legal_page RENAME INDEX uniq_39715897989d9b62 TO UNIQ_LEGAL_PAGE_SLUG');
        }

        if ($this->indexExists($db, 'push_subscription', 'UNIQ_562830F3C4420F7B')
            && !$this->indexExists($db, 'push_subscription', 'UNIQ_PUSH_SUB_ENDPOINT')
        ) {
            $this->addSql('ALTER TABLE push_subscription DROP INDEX UNIQ_562830F3C4420F7B, ADD UNIQUE INDEX UNIQ_PUSH_SUB_ENDPOINT (endpoint(768))');
        }

        $this->addSql('ALTER TABLE push_subscription CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');

        if ($this->indexExists($db, 'push_subscription', 'IDX_562830F3A76ED395')) {
            $this->addSql('ALTER TABLE push_subscription RENAME INDEX idx_562830f3a76ed395 TO IDX_PUSH_SUB_USER');
        }

        $this->addSql('CREATE INDEX idx_record_shop_user_id ON record_shop (user_id)');
        $this->addSql('ALTER TABLE refresh_token CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE expires_at expires_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        // WARNING: This rollback is imperfect and must NOT be used in production.
        // It cannot distinguish grandfathered users (former free_plus) from other free users.
        // All free users with a grandfathered_until date will be reverted to free_plus.
        // DEV environment only — verify manually before executing down() outside development.
        $this->addSql("UPDATE `user` SET subscription_tier = 'free_plus', grandfathered_until = NULL WHERE subscription_tier = 'free' AND grandfathered_until IS NOT NULL");
        $this->addSql('ALTER TABLE `user` DROP grandfathered_until, CHANGE subscription_tier subscription_tier VARCHAR(20) NOT NULL, CHANGE deletion_requested_at deletion_requested_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE scheduled_deletion_date scheduled_deletion_date DATE DEFAULT NULL COMMENT \'(DC2Type:date_immutable)\', CHANGE anonymized_at anonymized_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE email_verified email_verified TINYINT DEFAULT 0 NOT NULL, CHANGE email_verification_expires_at email_verification_expires_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE accepted_terms_at accepted_terms_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\', CHANGE accepted_privacy_at accepted_privacy_at DATETIME DEFAULT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE user_preferences CHANGE notification_push_enabled notification_push_enabled TINYINT DEFAULT 0 NOT NULL, CHANGE notification_email_enabled notification_email_enabled TINYINT DEFAULT 1 NOT NULL, CHANGE notify_new_features notify_new_features TINYINT DEFAULT 1 NOT NULL, CHANGE notify_promotions notify_promotions TINYINT DEFAULT 0 NOT NULL, CHANGE notify_account_activity notify_account_activity TINYINT DEFAULT 1 NOT NULL, CHANGE notify_community_updates notify_community_updates TINYINT DEFAULT 0 NOT NULL, CHANGE cookie_analytics cookie_analytics TINYINT DEFAULT 0 NOT NULL, CHANGE cookie_marketing cookie_marketing TINYINT DEFAULT 0 NOT NULL');
        $this->addSql('CREATE INDEX idx_vote_poll_user_id ON vote_poll (user_id)');
        $this->addSql('CREATE INDEX idx_vote_poll_user_created ON vote_poll (user_id, created_at)');
        $this->addSql('CREATE INDEX idx_vote_poll_created_at ON vote_poll (created_at)');
    }

    private function indexExists(string $database, string $table, string $indexName): bool
    {
        $count = $this->connection->fetchOne(
            'SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?',
            [$database, $table, $indexName],
        );

        return (int) $count > 0;
    }
}
