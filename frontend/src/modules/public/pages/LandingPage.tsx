import { ArrowDown, ArrowRight, AudioLines, Disc3, GitFork, LockKeyhole, ScanLine, Terminal } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { DiscogsNotice } from '@/shared/ui/DiscogsCredit';

const source = 'https://github.com/WilyKV/VinylVault-community';

export function LandingPage() {
  const [params] = useSearchParams();
  if (params.get('source') === 'shortcut' && params.get('action') === 'scan') {
    return <Navigate to="/app?action=scan&source=shortcut" replace />;
  }
  if (params.get('source') === 'pwa') {
    return <Navigate to="/app?source=pwa" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-2.5 font-semibold">
            <Disc3 className="size-7 text-amber-300" aria-hidden="true" />
            VinylVault
          </div>
          <Link to="/login" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm hover:border-amber-300">
            <LockKeyhole className="size-4" aria-hidden="true" /> Se connecter
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="relative isolate grid items-center gap-12 overflow-hidden py-16 sm:py-24 md:grid-cols-[1.25fr_0.75fr]">
          <div className="relative z-10">
            <p className="mb-5 text-sm font-medium text-amber-300">Open source · Accès sur invitation</p>
            <h1 className="max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">Ta collection de vinyles.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-300">
              Scanne tes disques, retrouve leurs pressages sur Discogs et organise ta collection. VinylVault est gratuit et peut être installé sur ton propre serveur.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={source} className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-3 font-semibold text-slate-950 hover:bg-amber-200">
                <GitFork className="size-4" aria-hidden="true" /> Code source <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <a href="#installation" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 font-semibold hover:border-amber-300">
                Installer <ArrowDown className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-80 rotate-[-12deg] rounded-full border border-white/10 bg-[repeating-radial-gradient(circle,#111827_0px,#0b1020_2px,#222a3c_3px,#0b1020_5px)] shadow-[0_0_90px_-25px_#fbbf2466] md:grid md:place-items-center">
            <div className="grid size-[34%] place-items-center rounded-full bg-amber-300 shadow-[inset_0_0_0_8px_#e8aa38]">
              <span className="size-3 rounded-full bg-slate-950" />
            </div>
          </div>
        </section>

        <section id="installation" className="grid gap-4 border-t border-white/10 py-10 md:grid-cols-3">
          <div className="rounded-2xl bg-slate-900 p-6">
            <Terminal className="mb-3 size-5 text-amber-300" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Installer ton instance</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Le guide décrit l’installation avec Docker et la configuration de ta propre application Discogs.</p>
            <a href={source + '/blob/main/docs/SELF_HOSTING.md'} className="mt-4 inline-flex text-sm font-medium text-amber-300 underline underline-offset-4">Lire le guide</a>
          </div>
          <div className="rounded-2xl bg-slate-900 p-6">
            <ScanLine className="mb-3 size-5 text-amber-300" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Fiches Discogs</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Chaque membre connecte son propre compte Discogs pour rechercher un disque par titre ou code-barres.</p>
          </div>
          <div className="rounded-2xl bg-slate-900 p-6">
            <AudioLines className="mb-3 size-5 text-amber-300" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Extraits Deezer</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Écoute jusqu’à 30 secondes des titres disponibles dans le lecteur officiel Deezer.</p>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 border-t border-white/10 px-5 py-6 text-sm text-slate-400 sm:px-8">
        <Link to="/legal/mentions-legales">Mentions légales</Link>
        <Link to="/legal/cgv">Conditions d’utilisation</Link>
        <Link to="/legal/privacy">Confidentialité</Link>
        <div className="w-full"><DiscogsNotice /></div>
      </footer>
    </div>
  );
}
