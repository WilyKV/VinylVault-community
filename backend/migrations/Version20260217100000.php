<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260217100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add plan limits columns, create ai_usage_log table, migrate features JSON';
    }

    public function up(Schema $schema): void
    {
        // Add new limit columns to subscription_plan
        $this->addSql('ALTER TABLE subscription_plan ADD digger_notebook_limit INT DEFAULT NULL');
        $this->addSql('ALTER TABLE subscription_plan ADD blind_test_weekly_limit INT DEFAULT NULL');
        $this->addSql('ALTER TABLE subscription_plan ADD vote_poll_weekly_limit INT DEFAULT NULL');
        $this->addSql('ALTER TABLE subscription_plan ADD ai_monthly_budget_cents INT DEFAULT NULL');

        // Create ai_usage_log table
        $this->addSql('CREATE TABLE ai_usage_log (
            id INT AUTO_INCREMENT NOT NULL,
            user_id INT NOT NULL,
            prompt_tokens INT NOT NULL,
            completion_tokens INT NOT NULL,
            total_tokens INT NOT NULL,
            estimated_cost_cents INT NOT NULL,
            model VARCHAR(50) NOT NULL,
            created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            INDEX IDX_AI_USAGE_USER (user_id),
            INDEX IDX_AI_USAGE_CREATED (created_at),
            PRIMARY KEY(id),
            CONSTRAINT FK_AI_USAGE_USER FOREIGN KEY (user_id) REFERENCES user (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        // Data migration: replace social_share → personal_page in features JSON
        $this->addSql("UPDATE subscription_plan SET features = REPLACE(features, '\"social_share\"', '\"personal_page\"') WHERE features LIKE '%social_share%'");

        // Data migration: replace financial_analysis → financial_analysis_basic + financial_analysis_advanced
        $this->addSql("UPDATE subscription_plan SET features = REPLACE(features, '\"financial_analysis\"', '\"financial_analysis_basic\",\"financial_analysis_advanced\"') WHERE features LIKE '%\"financial_analysis\"%' AND features NOT LIKE '%financial_analysis_basic%'");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE ai_usage_log');
        $this->addSql('ALTER TABLE subscription_plan DROP digger_notebook_limit');
        $this->addSql('ALTER TABLE subscription_plan DROP blind_test_weekly_limit');
        $this->addSql('ALTER TABLE subscription_plan DROP vote_poll_weekly_limit');
        $this->addSql('ALTER TABLE subscription_plan DROP ai_monthly_budget_cents');

        // Revert features JSON changes
        $this->addSql("UPDATE subscription_plan SET features = REPLACE(features, '\"personal_page\"', '\"social_share\"') WHERE features LIKE '%personal_page%'");
        $this->addSql("UPDATE subscription_plan SET features = REPLACE(features, '\"financial_analysis_basic\",\"financial_analysis_advanced\"', '\"financial_analysis\"') WHERE features LIKE '%financial_analysis_basic%'");
    }
}
