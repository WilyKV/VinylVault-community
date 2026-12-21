import { Link } from 'react-router';

export function BlindTestPaused() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-white">Blind Test temporairement indisponible</h1>
      <p className="mt-3 text-slate-300">Les parties enregistrées sont conservées.</p>
      <Link to="/" className="mt-6 inline-block text-amber-300 underline underline-offset-2">
        Retour à l’accueil
      </Link>
    </main>
  );
}
