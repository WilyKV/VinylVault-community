<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261213030000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Reward discoveries and optional catalogue details with the revised points and credit scale';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE catalogue_release ADD edition_country VARCHAR(100) DEFAULT NULL, ADD record_size TINYINT DEFAULT NULL');
        $this->addSql(<<<'SQL'
            UPDATE catalogue_contribution
               SET earned_credit = 5,
                   completion_points = (JSON_TYPE(JSON_EXTRACT(metadata, '$.year')) <=> 'INTEGER')
                     + (JSON_TYPE(JSON_EXTRACT(metadata, '$.label')) <=> 'STRING')
                     + (JSON_TYPE(JSON_EXTRACT(metadata, '$.catalogue_number')) <=> 'STRING')
             WHERE status = 'approved' AND earned_credit = 1
            SQL);
        $this->addSql("UPDATE catalogue_redemption SET credits = CASE plan WHEN 'standard' THEN 50 * months WHEN 'premium' THEN 100 * months ELSE credits END");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE catalogue_redemption SET credits = CASE plan WHEN 'standard' THEN 10 * months WHEN 'premium' THEN 20 * months ELSE credits END");
        $this->addSql("UPDATE catalogue_contribution SET earned_credit = 1, completion_points = 0 WHERE status = 'approved' AND earned_credit = 5");
        $this->addSql('ALTER TABLE catalogue_release DROP edition_country, DROP record_size');
    }
}
