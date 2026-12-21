<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260123100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Remove webauthn_credentials column from user table';
    }

    public function up(Schema $schema): void
    {
        // Only drop if column exists (may not exist on fresh DB)
        $columns = $this->connection->createSchemaManager()->listTableColumns('user');
        if (isset($columns['webauthn_credentials'])) {
            $this->addSql('ALTER TABLE `user` DROP COLUMN webauthn_credentials');
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE `user` ADD webauthn_credentials LONGTEXT DEFAULT NULL');
    }
}
