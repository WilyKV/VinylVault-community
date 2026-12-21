<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260214003517 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE support_ticket (id INT AUTO_INCREMENT NOT NULL, subject VARCHAR(255) NOT NULL, message LONGTEXT NOT NULL, status VARCHAR(20) NOT NULL, category VARCHAR(20) NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, user_id INT NOT NULL, INDEX idx_ticket_user (user_id), INDEX idx_ticket_status (status), INDEX idx_ticket_created_at (created_at), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE ticket_reply (id INT AUTO_INCREMENT NOT NULL, message LONGTEXT NOT NULL, is_admin_reply TINYINT NOT NULL, created_at DATETIME NOT NULL, ticket_id INT NOT NULL, author_id INT DEFAULT NULL, INDEX IDX_D598A56BF675F31B (author_id), INDEX idx_reply_ticket (ticket_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE support_ticket ADD CONSTRAINT FK_1F5A4D53A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE ticket_reply ADD CONSTRAINT FK_D598A56B700047D2 FOREIGN KEY (ticket_id) REFERENCES support_ticket (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE ticket_reply ADD CONSTRAINT FK_D598A56BF675F31B FOREIGN KEY (author_id) REFERENCES `user` (id) ON DELETE SET NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE support_ticket DROP FOREIGN KEY FK_1F5A4D53A76ED395');
        $this->addSql('ALTER TABLE ticket_reply DROP FOREIGN KEY FK_D598A56B700047D2');
        $this->addSql('ALTER TABLE ticket_reply DROP FOREIGN KEY FK_D598A56BF675F31B');
        $this->addSql('DROP TABLE support_ticket');
        $this->addSql('DROP TABLE ticket_reply');
    }
}
