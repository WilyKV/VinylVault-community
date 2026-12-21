<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use DateTimeImmutable;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260218010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create legal_page table and insert default placeholder pages (mentions-legales, cgu, confidentialite)';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE legal_page (
            id INT AUTO_INCREMENT NOT NULL,
            slug VARCHAR(50) NOT NULL,
            title VARCHAR(200) NOT NULL,
            content LONGTEXT DEFAULT NULL,
            updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            UNIQUE INDEX UNIQ_LEGAL_PAGE_SLUG (slug),
            PRIMARY KEY(id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');

        $now = (new DateTimeImmutable())->format('Y-m-d H:i:s');

        $this->addSql('INSERT INTO legal_page (slug, title, content, updated_at) VALUES (?, ?, ?, ?)', [
            'mentions-legales',
            'Mentions légales',
            "<h2>Éditeur du site</h2>\n<p>[À compléter : Nom/raison sociale, adresse, email de contact, directeur de publication]</p>\n\n<h2>Hébergeur</h2>\n<p>OVH SAS – 2 rue Kellermann – 59100 Roubaix – France<br>Téléphone : 1007</p>\n\n<h2>Propriété intellectuelle</h2>\n<p>L'ensemble du contenu de ce site (textes, images, code) est protégé par le droit de la propriété intellectuelle. Toute reproduction est interdite sans autorisation préalable.</p>\n\n<h2>Contact</h2>\n<p>[Adresse e-mail de contact]</p>",
            $now,
        ]);

        $this->addSql('INSERT INTO legal_page (slug, title, content, updated_at) VALUES (?, ?, ?, ?)', [
            'cgu',
            'Conditions Générales d\'Utilisation',
            "<h2>1. Objet</h2>\n<p>Les présentes Conditions Générales d'Utilisation régissent l'accès et l'utilisation du service VinylVault.</p>\n\n<h2>2. Accès au service</h2>\n<p>L'accès au service nécessite la création d'un compte utilisateur. L'utilisateur s'engage à fournir des informations exactes.</p>\n\n<h2>3. Abonnements et tarification</h2>\n<p>VinylVault propose plusieurs formules d'abonnement. Les tarifs sont indiqués sur la page des plans. L'abonnement Premium est facturé via Stripe et peut être annulé à tout moment.</p>\n\n<h2>4. Propriété intellectuelle</h2>\n<p>L'utilisateur conserve la propriété de ses données et du contenu qu'il ajoute. Le code et le design de l'application appartiennent à l'éditeur.</p>\n\n<h2>5. Responsabilité</h2>\n<p>VinylVault s'engage à assurer la disponibilité du service dans la mesure du possible. Les estimations de prix sont fournies à titre indicatif.</p>\n\n<h2>6. Résiliation</h2>\n<p>L'utilisateur peut supprimer son compte à tout moment depuis les réglages.</p>\n\n<h2>7. Droit applicable</h2>\n<p>Les présentes CGU sont soumises au droit français.</p>",
            $now,
        ]);

        $this->addSql('INSERT INTO legal_page (slug, title, content, updated_at) VALUES (?, ?, ?, ?)', [
            'confidentialite',
            'Politique de confidentialité',
            "<h2>1. Responsable du traitement</h2>\n<p>[À compléter : Nom, adresse, contact DPO]</p>\n\n<h2>2. Données collectées</h2>\n<ul>\n<li>Données d'identification : email, nom d'affichage</li>\n<li>Données de collection : vinyles, wishlist, évaluations</li>\n<li>Données techniques : logs d'audit, adresse IP</li>\n<li>Données de facturation : gérées par Stripe (nous ne stockons pas vos données bancaires)</li>\n</ul>\n\n<h2>3. Finalités</h2>\n<ul>\n<li>Gestion de votre compte et accès au service</li>\n<li>Facturation et gestion des abonnements</li>\n<li>Sécurité et prévention des fraudes</li>\n</ul>\n\n<h2>4. Base légale</h2>\n<p>Le traitement repose sur l'exécution du contrat, votre consentement (cookies) et notre intérêt légitime (sécurité).</p>\n\n<h2>5. Durée de conservation</h2>\n<ul>\n<li>Données de compte : durée de vie du compte + 30 jours après suppression</li>\n<li>Logs d'audit : 1 an</li>\n<li>Données de facturation : 7 ans (obligation légale)</li>\n</ul>\n\n<h2>6. Transferts hors UE</h2>\n<ul>\n<li>OpenAI (USA) : traitement du chat IA, soumis à votre consentement</li>\n<li>Discogs Inc. (USA) : si vous connectez votre compte Discogs</li>\n<li>Stripe (USA) : paiements, couvert par le DPA Stripe</li>\n</ul>\n\n<h2>7. Vos droits (RGPD)</h2>\n<p>Vous disposez des droits d'accès, de rectification, d'effacement, de portabilité et d'opposition. Pour les exercer, utilisez la section \"Vie privée\" dans vos réglages ou contactez-nous.</p>\n<p>Vous pouvez également introduire une réclamation auprès de la <a href=\"https://www.cnil.fr\">CNIL</a>.</p>",
            $now,
        ]);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE legal_page');
    }
}
