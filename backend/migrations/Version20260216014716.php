<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260216014716 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE IF NOT EXISTS subscription_plan (id INT AUTO_INCREMENT NOT NULL, slug VARCHAR(50) NOT NULL, name VARCHAR(100) NOT NULL, description LONGTEXT DEFAULT NULL, collection_limit INT NOT NULL, wishlist_limit INT NOT NULL, share_link_limit INT NOT NULL, features JSON NOT NULL, stripe_price_id VARCHAR(100) DEFAULT NULL, is_public TINYINT NOT NULL, is_active TINYINT NOT NULL, price NUMERIC(10, 2) DEFAULT NULL, sort_order INT NOT NULL, color VARCHAR(7) DEFAULT NULL, created_at DATETIME NOT NULL, UNIQUE INDEX UNIQ_EA664B63989D9B62 (slug), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        // Skipping blind_test ALTER — MySQL 8.4 strict mode doesn't allow JSON defaults

        // Seed default plans
        $this->addSql("INSERT IGNORE INTO subscription_plan (slug, name, description, collection_limit, wishlist_limit, share_link_limit, features, is_public, is_active, price, sort_order, color, created_at) VALUES ('free', 'Gratuit', 'Plan gratuit avec fonctionnalites de base', 5, 5, 0, '[\"scan\",\"view_prices\",\"collection\",\"wishlist\"]', 1, 1, NULL, 0, '#64748b', NOW())");
        $this->addSql("INSERT IGNORE INTO subscription_plan (slug, name, description, collection_limit, wishlist_limit, share_link_limit, features, is_public, is_active, price, sort_order, color, created_at) VALUES ('free_plus', 'Gratuit+', 'Plan gratuit ameliore avec partage et detection RPM', 25, 25, 1, '[\"scan\",\"view_prices\",\"collection\",\"wishlist\",\"share_limited\",\"rpm_detection\"]', 1, 1, NULL, 1, '#3b82f6', NOW())");
        $this->addSql("INSERT IGNORE INTO subscription_plan (slug, name, description, collection_limit, wishlist_limit, share_link_limit, features, is_public, is_active, price, sort_order, color, created_at) VALUES ('premium', 'Premium', 'Acces complet a toutes les fonctionnalites', 500, 500, 20, '[\"scan\",\"view_prices\",\"collection\",\"wishlist\",\"share\",\"rpm_detection\",\"maintenance_journal\",\"social_share\",\"digger_notebook\",\"financial_analysis\",\"recommendations\",\"blind_test\",\"community_vote\"]', 1, 1, 4.99, 2, '#f59e0b', NOW())");
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('DROP TABLE subscription_plan');
    }
}
