import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

export function LegalPrivacy() {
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
          <h1 className="text-2xl font-bold text-white mb-6">Politique de confidentialité</h1>
          <p className="text-slate-400 text-sm mb-6">Dernière mise à jour : 17 février 2026</p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">1. Responsable du traitement</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Le responsable du traitement des données personnelles collectées via VinylVault est l'éditeur de l'application. Pour exercer vos droits, contactez-nous via la page de contact.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">2. Données collectées</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">Nous collectons les données suivantes :</p>
          <ul className="text-slate-300 text-sm space-y-1 mb-4 list-disc pl-5">
            <li>Données d'identification : email, nom d'affichage, prénom, nom</li>
            <li>Données de connexion : mot de passe (hashé), tokens d'authentification</li>
            <li>Données de collection : vinyles ajoutés, wishlist, évaluations</li>
            <li>Données d'intégration : identifiants Discogs (si connecté)</li>
            <li>Données de facturation : gérées par Stripe (nous ne stockons pas vos données bancaires)</li>
            <li>Données techniques : adresse IP, logs d'audit</li>
          </ul>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">3. Finalités du traitement</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">Vos données sont traitées pour :</p>
          <ul className="text-slate-300 text-sm space-y-1 mb-4 list-disc pl-5">
            <li>La gestion de votre compte et l'accès au service</li>
            <li>La gestion de votre collection de vinyles</li>
            <li>La facturation et la gestion des abonnements</li>
            <li>L'amélioration du service et les statistiques d'utilisation</li>
            <li>La sécurité et la prévention des fraudes</li>
          </ul>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">4. Base légale</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Le traitement de vos données repose sur l'exécution du contrat (fourniture du service), votre consentement (cookies analytiques et marketing, notifications) et notre intérêt légitime (sécurité, amélioration du service).
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">5. Durée de conservation</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Vos données sont conservées pendant toute la durée de votre inscription. En cas de suppression de compte, vos données sont supprimées ou anonymisées dans un délai de 30 jours, à l'exception des données de facturation conservées conformément aux obligations légales (10 ans).
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">6. Cookies</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            VinylVault utilise des cookies essentiels au fonctionnement du service (authentification). Des cookies analytiques et marketing optionnels peuvent être activés avec votre consentement via la bannière cookies ou les réglages de votre compte.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">7. Partage des données</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Vos données peuvent être partagées avec : Stripe (paiements), Discogs (si vous connectez votre compte), et nos hébergeurs techniques. Aucune donnée n'est vendue à des tiers.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">8. Vos droits (RGPD)</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez des droits suivants :
          </p>
          <ul className="text-slate-300 text-sm space-y-1 mb-4 list-disc pl-5">
            <li>Droit d'accès à vos données personnelles</li>
            <li>Droit de rectification des données inexactes</li>
            <li>Droit à l'effacement (droit à l'oubli)</li>
            <li>Droit à la limitation du traitement</li>
            <li>Droit à la portabilité de vos données</li>
            <li>Droit d'opposition au traitement</li>
            <li>Droit de retirer votre consentement</li>
          </ul>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Pour exercer ces droits, contactez-nous via la page de contact. Vous disposez également du droit d'introduire une réclamation auprès de la CNIL.
          </p>

          <h2 className="text-lg font-semibold text-white mt-6 mb-3">9. Sécurité</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Nous mettons en oeuvre des mesures techniques et organisationnelles appropriées pour protéger vos données : chiffrement des mots de passe, HTTPS, authentification JWT, possibilité d'activer l'authentification à deux facteurs (2FA).
          </p>
        </div>
      </div>
    </div>
  );
}

export default LegalPrivacy;
