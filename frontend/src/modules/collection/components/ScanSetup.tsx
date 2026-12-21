import { useState, useEffect } from 'react';
import { Camera, Archive, Heart, CheckCircle2, Music, Disc3, AlertTriangle } from 'lucide-react';
import { RecordStatus } from '@/shared/types/vinyl';
import { DiscogsTransferNotice } from '@/shared/ui/DiscogsTransferNotice';
import { ConnectDiscogsButton } from './CollectionSourceStatus';

export function TokenRequiredMessage({ onCancel, onRefresh }: { onCancel: () => void; onRefresh?: () => Promise<void> }) {
  return (
    <div className="space-y-4 py-8 text-center">
      <Disc3 className="w-20 h-20 text-amber-500 mx-auto mb-4" />
      <h3 className="text-xl font-semibold text-white mb-2">Connectez votre compte Discogs</h3>
      <p className="text-slate-300 mb-2">
        Scannez et ajoutez vos vinyles en un clic
      </p>
      <p className="text-slate-400 text-sm mb-6">
        Les informations seront automatiquement récupérées depuis Discogs
      </p>

      <DiscogsTransferNotice />

      <ConnectDiscogsButton onRefresh={onRefresh} />

      <button
        type="button"
        onClick={onCancel}
        className="block w-full mt-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
      >
        Annuler
      </button>
    </div>
  );
}

export function DestinationChooser({ onChoose, onCancel }: { onChoose: (status: RecordStatus) => void; onCancel: () => void }) {
  return (
    <div className="space-y-6 py-4">
      <div className="text-center">
        <Camera className="w-16 h-16 text-amber-500 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-white mb-2">Scan en série</h3>
        <p className="text-slate-400 text-sm">Où ajouter les vinyles scannés ?</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => onChoose(RecordStatus.OWNED)}
          className="flex flex-col items-center gap-3 p-6 bg-emerald-600/20 hover:bg-emerald-600/30 border-2 border-emerald-600/50 hover:border-emerald-500 rounded-xl transition-all"
        >
          <Archive className="w-10 h-10 text-emerald-400" />
          <span className="text-white font-semibold text-lg">Collection</span>
        </button>
        <button
          onClick={() => onChoose(RecordStatus.WISHLIST)}
          className="flex flex-col items-center gap-3 p-6 bg-pink-600/20 hover:bg-pink-600/30 border-2 border-pink-600/50 hover:border-pink-500 rounded-xl transition-all"
        >
          <Heart className="w-10 h-10 text-pink-400" />
          <span className="text-white font-semibold text-lg">Souhaits</span>
        </button>
      </div>

      <button
        onClick={onCancel}
        className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
      >
        Annuler
      </button>
    </div>
  );
}

export function BatchSuccessBanner({ title, artist, coverUrl, count }: { title: string; artist: string; coverUrl?: string; count: number }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [title, artist, count]);

  if (!visible) return null;

  return (
    <div className="bg-emerald-900/40 border border-emerald-600/50 rounded-lg p-3 flex items-center gap-3 animate-in fade-in slide-in-from-top duration-300">
      {coverUrl ? (
        <img src={coverUrl} alt="" className="w-10 h-10 object-cover rounded" />
      ) : (
        <div className="w-10 h-10 bg-slate-700 rounded flex items-center justify-center">
          <Music className="w-5 h-5 text-slate-400" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-emerald-200 font-medium text-sm truncate">{title}</p>
        <p className="text-emerald-300/70 text-xs truncate">{artist}</p>
      </div>
      <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
    </div>
  );
}

export function BatchDuplicateBanner({ title, artist }: { title: string; artist: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [title, artist]);

  if (!visible) return null;

  return (
    <div className="bg-amber-900/40 border border-amber-600/50 rounded-lg p-3 flex items-center gap-3 animate-in fade-in slide-in-from-top duration-300">
      <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-amber-200 font-medium text-sm truncate">Doublon ignoré</p>
        <p className="text-amber-300/70 text-xs truncate">{artist} - {title}</p>
      </div>
    </div>
  );
}
