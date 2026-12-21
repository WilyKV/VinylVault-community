<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Performance indexes for frequently queried tables.
 */
final class Version20260220000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add performance indexes on vote_poll, blind_test, blind_test_round, and record_shop tables';
    }

    public function up(Schema $schema): void
    {
        // vote_poll indexes
        $this->addSql('CREATE INDEX idx_vote_poll_user_id ON vote_poll (user_id)');
        $this->addSql('CREATE INDEX idx_vote_poll_created_at ON vote_poll (created_at)');
        $this->addSql('CREATE INDEX idx_vote_poll_user_created ON vote_poll (user_id, created_at)');

        // blind_test indexes
        $this->addSql('CREATE INDEX idx_blind_test_user_id ON blind_test (user_id)');
        $this->addSql('CREATE INDEX idx_blind_test_created_at ON blind_test (created_at)');
        $this->addSql('CREATE INDEX idx_blind_test_user_created ON blind_test (user_id, created_at)');

        // blind_test_round index
        $this->addSql('CREATE INDEX idx_blind_test_round_blind_test_id ON blind_test_round (blind_test_id)');

        // record_shop index
        $this->addSql('CREATE INDEX idx_record_shop_user_id ON record_shop (user_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX idx_vote_poll_user_id ON vote_poll');
        $this->addSql('DROP INDEX idx_vote_poll_created_at ON vote_poll');
        $this->addSql('DROP INDEX idx_vote_poll_user_created ON vote_poll');

        $this->addSql('DROP INDEX idx_blind_test_user_id ON blind_test');
        $this->addSql('DROP INDEX idx_blind_test_created_at ON blind_test');
        $this->addSql('DROP INDEX idx_blind_test_user_created ON blind_test');

        $this->addSql('DROP INDEX idx_blind_test_round_blind_test_id ON blind_test_round');

        $this->addSql('DROP INDEX idx_record_shop_user_id ON record_shop');
    }
}
