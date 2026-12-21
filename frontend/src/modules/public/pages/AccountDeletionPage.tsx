import { Link } from 'react-router';

export default function AccountDeletionPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-slate-100">
      <section className="w-full max-w-lg space-y-5 rounded-2xl bg-slate-800 p-6">
        <h1 className="text-xl font-semibold">Supprimer ton compte VinylVault</h1>
        <p>Connecte-toi, puis sélectionne « Supprimer mon compte » dans les réglages. La demande concerne ton compte, ta collection, ta liste de souhaits et tes préférences.</p>
        <Link to="/settings?section=suppression" className="inline-block rounded-lg bg-amber-400 px-4 py-3 font-semibold text-slate-950">Ouvrir les réglages de suppression</Link>
        <p className="text-sm text-slate-300">Si tu n’as plus accès à ton compte, contacte l’administrateur de ton instance depuis l’adresse e-mail associée au compte.</p>
        <Link className="block text-sm text-slate-300 underline" to="/legal/privacy">Politique de confidentialité</Link>
      </section>
    </main>
  );
}
