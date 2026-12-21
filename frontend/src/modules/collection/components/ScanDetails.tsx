import { useState, useMemo } from 'react';
import { Loader2, Archive, Heart, ChevronDown, Music, Users } from 'lucide-react';
import { RecordStatus } from '@/shared/types/vinyl';
import type { CommunityVinylResult } from '@/modules/collection/api/communityVinylApi';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

// Reusable components

export function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 text-red-400 text-sm">
      {message}
    </div>
  );
}

interface VinylTracklistProps {
  tracklist: Array<{ position: string; title: string; duration: string }>;
}

export function VinylTracklist({ tracklist }: VinylTracklistProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Group tracks by side (A, B, C, D, etc.)
  const groupedTracks = useMemo(() => {
    const groups: Record<string, Array<{ position: string; title: string; duration: string }>> = {};

    tracklist.forEach(track => {
      const match = track.position.match(/^([A-Za-z]+)/);
      const side = match ? match[1].toUpperCase() : 'A';

      if (!groups[side]) {
        groups[side] = [];
      }
      groups[side].push(track);
    });

    const sortedSides = Object.keys(groups).sort();
    return sortedSides.map(side => ({
      side,
      tracks: groups[side],
    }));
  }, [tracklist]);

  const getSideLabel = (side: string): string => {
    if (side.length === 1 && /[A-Z]/.test(side)) {
      return `Face ${side}`;
    }
    return `Side ${side}`;
  };

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl border border-slate-700/50 overflow-hidden">
      {/* Collapsible Header */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-3 hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-slate-600 to-slate-800 border-2 border-slate-500 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          </div>
          <span className="text-white font-medium text-sm">{tracklist.length} pistes</span>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Collapsible Content */}
      {isOpen && (
        <div className="px-3 pb-3">
          {groupedTracks.length === 1 || groupedTracks.length > 4 ? (
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {tracklist.map((track, i) => (
                <div key={i} className="flex items-center gap-2 text-sm py-1 px-2 rounded hover:bg-slate-700/50 transition-colors">
                  <span className="text-amber-500 font-mono text-xs w-6">{track.position}</span>
                  <span className="text-slate-300 flex-1 truncate">{track.title}</span>
                  {track.duration && <span className="text-slate-500 text-xs">{track.duration}</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className={`grid gap-2 ${groupedTracks.length === 2 ? 'grid-cols-2' : groupedTracks.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {groupedTracks.map(({ side, tracks }) => (
                <div key={side} className="bg-slate-900/60 rounded-lg p-2 border border-slate-700/30">
                  <div className="flex items-center gap-1.5 mb-1.5 pb-1.5 border-b border-slate-700/50">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 border border-amber-500/50 flex items-center justify-center">
                      <div className="w-1 h-1 rounded-full bg-slate-900" />
                    </div>
                    <span className="text-amber-400 font-bold text-xs">{getSideLabel(side)}</span>
                  </div>
                  <div className="space-y-0.5">
                    {tracks.map((track, i) => (
                      <div key={i} className="flex items-start gap-1 text-xs py-0.5">
                        <span className="text-amber-500/70 font-mono shrink-0 w-4">{track.position.replace(/^[A-Za-z]+/, '')}</span>
                        <span className="text-slate-400 truncate leading-tight">{track.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Community Result Mode Component
interface CommunityResultModeProps {
  result: CommunityVinylResult;
  isSaving: boolean;
  onSave: (status: RecordStatus) => Promise<void>;
  onBack: () => void;
}

export function CommunityResultMode({ result, isSaving, onSave, onBack }: CommunityResultModeProps) {
  return (
    <div className="space-y-6">
      {/* Community Badge */}
      <div className="bg-gradient-to-r from-purple-600/20 to-blue-600/20 border border-purple-500/30 rounded-lg p-3 flex items-center gap-3">
        <Users className="w-6 h-6 text-purple-400" />
        <div>
          <p className="text-white font-medium">{result.source ? 'Catalogue VinylVault' : 'Ajout communautaire'}</p>
          {(!result.source || result.source === 'community') && <p className="text-purple-300 text-sm">Fiche proposée par la communauté VinylVault</p>}
          {result.source === 'musicbrainz' && <p className="text-purple-300 text-sm">Fiche d’origine MusicBrainz (CC0)</p>}
          {(result.source === 'discogs_cc0' || result.source === 'discogs_dump') && <DiscogsCredit releaseId={Number(result.sourceReference)} />}
        </div>
      </div>

      {/* Cover and Main Info */}
      <div className="flex gap-4">
        {result.coverUrl ? (
          <img
            src={result.coverUrl}
            alt={result.title}
            className="w-32 h-32 object-cover rounded-lg border-2 border-slate-600"
          />
        ) : (
          <div className="w-32 h-32 bg-slate-700 rounded-lg border-2 border-slate-600 flex items-center justify-center">
            <Music className="w-16 h-16 text-slate-500" />
          </div>
        )}

        <div className="flex-1">
          <h3 className="text-xl font-bold text-white mb-1">{result.title}</h3>
          <p className="text-lg text-slate-300 mb-2">{result.artist}</p>

          <div className="flex flex-wrap gap-2 text-sm text-slate-400">
            {result.year && <span>• {result.year}</span>}
            {result.label && <span>• {result.label}</span>}
            {result.genre && <span>• {result.genre}</span>}
            {result.catalogueNumber && <span>• {result.catalogueNumber}</span>}
            {result.editionCountry && <span>• {result.editionCountry}</span>}
            {result.recordSize && <span>• {result.recordSize} pouces</span>}
          </div>

          {result.barcode && (
            <div className="mt-2 text-sm">
              <span className="text-slate-500">Code-barres:</span>
              <span className="text-slate-300 ml-2 font-mono">{result.barcode}</span>
            </div>
          )}
          {result.shopPriceCents != null && result.shopName && (
            <p className="mt-2 text-sm text-slate-300">{(result.shopPriceCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} observés chez {result.shopName}</p>
          )}
        </div>
      </div>

      {/* Tracks */}
      {result.tracks && result.tracks.length > 0 && (
        <div>
          <h4 className="text-white font-medium mb-2">Pistes ({result.tracks.length})</h4>
          <div className="bg-slate-700/50 rounded-lg p-3 max-h-48 overflow-y-auto space-y-1">
            {result.tracks.map((track, index) => (
              <div key={index} className="flex items-center gap-2 text-sm">
                <span className="text-amber-500 font-mono w-8">{track.position}</span>
                <span className="text-white flex-1">{track.title}</span>
                {track.duration && <span className="text-slate-400">{track.duration}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Save Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => onSave(RecordStatus.OWNED)}
          disabled={isSaving}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          {isSaving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Archive className="w-5 h-5" />
              <span className="font-medium">Ma Collection</span>
            </>
          )}
        </button>

        <button
          onClick={() => onSave(RecordStatus.WISHLIST)}
          disabled={isSaving}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-pink-600 hover:bg-pink-700 disabled:bg-pink-800 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          {isSaving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Heart className="w-5 h-5" />
              <span className="font-medium">Liste de souhaits</span>
            </>
          )}
        </button>
      </div>

      <button
        onClick={onBack}
        className="w-full py-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
      >
        Retour
      </button>
    </div>
  );
}
