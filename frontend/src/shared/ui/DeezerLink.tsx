import { ExternalLink, Music } from 'lucide-react';

interface DeezerLinkProps {
  artist?: string;
  title?: string;
}

export function DeezerLink({ artist, title }: DeezerLinkProps) {
  const query = [artist, title].filter(Boolean).join(' ');
  const url = query ? `https://www.deezer.com/search/${encodeURIComponent(query)}` : 'https://www.deezer.com/';

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-900/20 py-3 font-medium text-purple-200 hover:bg-purple-900/40"
    >
      <Music className="w-5 h-5" />
      Écouter sur Deezer
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}
