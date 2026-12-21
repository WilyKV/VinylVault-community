<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261212200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Align public collection limits and monthly pricing with Stripe';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE subscription_plan SET collection_limit = 50 WHERE slug = 'free' AND collection_limit = 10");
        $this->addSql("UPDATE subscription_plan SET collection_limit = 250 WHERE slug = 'standard' AND collection_limit = 25");
        $this->addSql("UPDATE subscription_plan SET description = 'Collection étendue, partage et détection du tempo' WHERE slug = 'standard' AND description = 'Plan gratuit ameliore avec partage et detection BPM'");
        $this->addSql("UPDATE subscription_plan SET price = 3.99 WHERE slug = 'premium' AND price = 4.99");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE subscription_plan SET collection_limit = 10 WHERE slug = 'free' AND collection_limit = 50");
        $this->addSql("UPDATE subscription_plan SET collection_limit = 25 WHERE slug = 'standard' AND collection_limit = 250");
        $this->addSql("UPDATE subscription_plan SET description = 'Plan gratuit ameliore avec partage et detection BPM' WHERE slug = 'standard' AND description = 'Collection étendue, partage et détection du tempo'");
        $this->addSql("UPDATE subscription_plan SET price = 4.99 WHERE slug = 'premium' AND price = 3.99");
    }
}
