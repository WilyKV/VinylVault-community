import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

export function LegalCGV() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-900 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour
        </button>

        <div className="bg-slate-800 rounded-xl p-6 md:p-8 border border-slate-700 prose prose-invert prose-sm max-w-none">
          <h1 className="text-2xl font-bold text-white mb-6">Conditions Générales de Vente</h1>
          <p className="text-slate-400 text-sm mb-6">Dernière mise à jour : 17 février 2026</p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">1. Objet</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Les présentes Conditions Générales de Vente (CGV) régissent l'utilisation du service VinylVault, une application web de gestion de collection de vinyles, proposée en tant que service SaaS (Software as a Service).
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">2. Accès au service</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            L'accès au service nécessite la création d'un compte utilisateur. L'utilisateur s'engage à fournir des informations exactes et à jour. Le service est accessible via navigateur web et application mobile (PWA).
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">3. Abonnements et tarification</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            VinylVault propose plusieurs formules d'abonnement (Gratuit, Gratuit+, Premium). Les tarifs sont indiqués TTC sur la page des plans. L'abonnement Premium est facturé mensuellement via Stripe. L'utilisateur peut annuler son abonnement à tout moment ; l'accès Premium est maintenu jusqu'à la fin de la période payée.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">4. Droit de rétractation</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Conformément à l'article L221-28 du Code de la consommation, le droit de rétractation ne s'applique pas aux services pleinement exécutés avant la fin du délai de rétractation et dont l'exécution a commencé avec l'accord du consommateur. L'utilisateur accepte expressément que l'accès au service commence dès la validation du paiement.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">5. Propriété intellectuelle</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            L'ensemble des éléments constituant le service VinylVault (code, design, textes, images) est protégé par le droit de la propriété intellectuelle. L'utilisateur conserve la propriété de ses données personnelles et du contenu qu'il ajoute à sa collection.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">6. Responsabilité</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            VinylVault s'engage à assurer la disponibilité du service dans la mesure du possible. Toutefois, aucune garantie de disponibilité permanente n'est donnée. Les estimations de prix des vinyles sont fournies à titre indicatif et ne constituent pas une évaluation professionnelle.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">7. Résiliation</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            L'utilisateur peut supprimer son compte à tout moment depuis les réglages. En cas d'abonnement actif, le compte est anonymisé immédiatement et la suppression définitive intervient à la fin de la période payée. VinylVault se réserve le droit de suspendre ou supprimer un compte en cas de violation des présentes CGV.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">8. Droit applicable</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Les présentes CGV sont soumises au droit français. En cas de litige, les tribunaux français seront seuls compétents.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">9. Contact</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Pour toute question relative aux présentes CGV, vous pouvez nous contacter via la page de contact de l'application.
          </p>
        </div>
      </div>
    </div>
  );
}

export default LegalCGV;
