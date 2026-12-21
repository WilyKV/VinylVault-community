<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260215150000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Fix empty subscription_tier values: set to free';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE `user` SET subscription_tier = 'free' WHERE subscription_tier = '' OR subscription_tier IS NULL");
    }

    public function down(Schema $schema): void
    {
        // No rollback needed
    }
}
