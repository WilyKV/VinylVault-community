<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261212214500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Keep anonymous hourly Discogs and Deezer traffic counters';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE music_traffic_hour (bucket INT UNSIGNED NOT NULL, provider VARCHAR(8) NOT NULL, requests INT UNSIGNED NOT NULL, local_throttles INT UNSIGNED NOT NULL, upstream_throttles INT UNSIGNED NOT NULL, failures INT UNSIGNED NOT NULL, last_upstream_throttle_at INT UNSIGNED NOT NULL, PRIMARY KEY (bucket, provider)) ENGINE=InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE music_traffic_hour');
    }
}
