import { useId, useState, type FormEvent } from 'react';

function deezerWidgetSource(link: string): { url: string; height: number } | null {
  try {
    const url = new URL(link.trim());
    if (url.protocol !== 'https:' || url.username || url.password || !['deezer.com', 'www.deezer.com'].includes(url.host)) return null;

    const release = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(track|album)\/([1-9]\d{0,18})\/?$/i.exec(url.pathname);
    if (!release) return null;

    const kind = release[1].toLowerCase();
    return { url: `https://widget.deezer.com/widget/dark/${kind}/${release[2]}`, height: kind === 'track' ? 150 : 300 };
  } catch {
    return null;
  }
}

export function DeezerBetaPlayer({ suggestedLink }: { suggestedLink?: string }) {
  const fieldId = useId();
  const [link, setLink] = useState(() => suggestedLink && deezerWidgetSource(suggestedLink) ? suggestedLink : '');
  const [player, setPlayer] = useState<ReturnType<typeof deezerWidgetSource>>(null);
  const [error, setError] = useState(false);

  function openPlayer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const source = deezerWidgetSource(link);
    setPlayer(source);
    setError(!source);
  }

  return (
    <details
      className="space-y-3 rounded-xl border border-purple-500/30 bg-purple-900/20 p-3"
      onToggle={(event) => { if (!event.currentTarget.open) setPlayer(null); }}
    >
      <summary className="cursor-pointer font-medium text-purple-200">Tester un extrait Deezer</summary>
      <form className="space-y-2" onSubmit={openPlayer}>
        <label htmlFor={fieldId} className="block text-sm text-slate-200">Adresse web d’un titre ou d’un album Deezer</label>
        <div className="flex flex-wrap gap-2">
          <input
            id={fieldId}
            type="url"
            required
            maxLength={1024}
            value={link}
            onChange={(event) => { setLink(event.target.value); setError(false); }}
            className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <button type="submit" className="rounded-lg bg-purple-700 px-3 py-2 text-sm font-medium text-white hover:bg-purple-600">
            Ouvrir le lecteur
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-rose-200">Colle l’adresse complète d’un titre ou d’un album depuis deezer.com.</p>}
      </form>
      {player && (
        <div className="space-y-2">
          <iframe
            src={player.url}
            title="Lecteur officiel Deezer"
            className="w-full rounded-lg border-0"
            height={player.height}
            allow="encrypted-media"
            referrerPolicy="no-referrer"
          />
          <button type="button" className="text-sm text-slate-200 underline" onClick={() => setPlayer(null)}>
            Fermer le lecteur
          </button>
        </div>
      )}
    </details>
  );
}
