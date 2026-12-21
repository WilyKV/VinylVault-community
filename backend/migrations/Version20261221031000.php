<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261221031000 extends AbstractMigration
{
    private const UPDATES = [
        'cgu' => [
            "<p>L'accès au service nécessite la création d'un compte utilisateur. L'utilisateur s'engage à fournir des informations exactes.</p>" => "<p>L'accès à l'instance nécessite une invitation. Chaque membre peut associer son propre compte Discogs.</p>",
            '<h2>3. Abonnements et tarification</h2>' => '<h2>3. Gratuité et limites</h2>',
            "<p>VinylVault propose plusieurs formules d'abonnement. Les tarifs sont indiqués sur la page des plans. L'abonnement Premium est facturé via Stripe et peut être annulé à tout moment.</p>" => '<p>VinylVault est gratuit. Chaque membre dispose des mêmes fonctionnalités et des mêmes plafonds de collection, de liste de souhaits et de partage.</p>',
        ],
        'confidentialite' => [
            '<li>Données de facturation : gérées par Stripe (nous ne stockons pas vos données bancaires)</li>' => '',
            '<li>Facturation et gestion des abonnements</li>' => '',
            '<li>Données de facturation : 7 ans (obligation légale)</li>' => '',
            '<li>Stripe (USA) : paiements, couvert par le DPA Stripe</li>' => '',
        ],
    ];

    public function getDescription(): string
    {
        return 'Update default legal copy for the free, invitation-only instance';
    }

    public function up(Schema $schema): void
    {
        foreach (self::UPDATES as $slug => $replacements) {
            foreach ($replacements as $old => $new) {
                $this->addSql(
                    'UPDATE legal_page SET content = REPLACE(content, ?, ?), updated_at = UTC_TIMESTAMP() WHERE slug = ? AND LOCATE(?, content) > 0',
                    [$old, $new, $slug, $old],
                );
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The edited legal pages may have changed since this migration.');
    }
}
