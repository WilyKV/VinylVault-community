import { useState, useRef, useEffect } from 'react';
import { Camera, Search, AlertCircle } from 'lucide-react';
import { ErrorMessage } from './ScanDetails';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import type { IScannerControls } from '@zxing/browser';

interface UnifiedScanModeProps {
  onBarcodeSubmit: (barcode: string) => void;
  onBarcodeDetected: (barcode: string) => void;
  onCancel: () => void;
  onOpenManualSearch?: () => void;
  onRetry: () => void;
  isSearching: boolean;
  searchResults: Array<{ id: number; title: string; thumb: string; year?: string; label?: string[] }>;
  onSelectResult: (result: { id: number; title: string; thumb: string }) => void;
  error: string | null;
}

export function UnifiedScanMode({
  onBarcodeSubmit, onBarcodeDetected,
  onCancel, onOpenManualSearch, onRetry, isSearching, searchResults, onSelectResult, error
}: UnifiedScanModeProps) {
  const [hasSearched, setHasSearched] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);

  // Track search attempts to show retry options
  useEffect(() => {
    if (!isSearching && (searchResults.length > 0 || error)) {
      setHasSearched(true);
    }
  }, [isSearching, searchResults, error]);

  const handleRetry = () => {
    setHasSearched(false);
    setManualBarcode('');
    onRetry();
  };

  // Initialize camera when component mounts
  useEffect(() => {
    let mounted = true;
    let readerControls: IScannerControls | undefined;

    const initCamera = async () => {
      // Stop existing stream first
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      scanningRef.current = false;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
        });

        if (!mounted) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();

          // Start barcode detection
          scanningRef.current = true;
          setTimeout(() => {
            if (mounted) startBarcodeDetection();
          }, 500);
        }
      } catch (err) {
        console.error('Camera error:', err);
        if (mounted) {
          setCameraError('Impossible d\'accéder à la caméra. Vérifiez les permissions.');
        }
      }
    };

    const startBarcodeDetection = async () => {
      const video = videoRef.current;
      if (!video) return;

      const startFallback = async () => {
        try {
          const { BrowserMultiFormatOneDReader } = await import('@zxing/browser');
          if (!mounted || !scanningRef.current) return;
          readerControls = await new BrowserMultiFormatOneDReader().decodeFromVideoElement(video, (result, _error, controls) => {
            const barcode = result?.getText();
            if (mounted && scanningRef.current && barcode && /^[0-9]{8,14}$/.test(barcode)) {
              scanningRef.current = false;
              controls.stop();
              onBarcodeDetected(barcode);
            }
          });
          if (!mounted) readerControls.stop();
        } catch {
          if (mounted) setCameraError('Scan automatique indisponible. Tu peux saisir le code-barres.');
        }
      };

      if (!('BarcodeDetector' in window)) {
        await startFallback();
        return;
      }

      try {
        const BarcodeDetectorClass = (window as unknown as { BarcodeDetector: new (options: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        const detector = new BarcodeDetectorClass({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });

        const detect = async () => {
          if (!videoRef.current || !scanningRef.current || !mounted) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && mounted) {
              scanningRef.current = false;
              onBarcodeDetected(barcodes[0].rawValue);
              return;
            }
          } catch { /* ignore detection errors */ }
          if (scanningRef.current && mounted) requestAnimationFrame(detect);
        };
        detect();
      } catch {
        await startFallback();
      }
    };

    initCamera();

    return () => {
      mounted = false;
      scanningRef.current = false;
      readerControls?.stop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [onBarcodeDetected]);

  return (
    <div className="space-y-4">
      {/* Camera view */}
      <div className="relative bg-black rounded-lg overflow-hidden aspect-[4/3]">
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted autoPlay />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-3/4 h-24 border-2 border-amber-500 rounded-lg bg-amber-500/10" />
        </div>
        {cameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="text-center p-4">
              <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
              <p className="text-red-400 text-sm">{cameraError}</p>
            </div>
          </div>
        )}
      </div>

      {/* Barcode controls */}
      <p className="text-center text-slate-400 text-sm">Placez le code-barres dans le cadre</p>
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          aria-label="Code-barres à rechercher"
          value={manualBarcode}
          onChange={e => setManualBarcode(e.target.value)}
          placeholder="Ou entrez le code-barres..."
          className="flex-1 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
          onKeyDown={e => e.key === 'Enter' && onBarcodeSubmit(manualBarcode)}
        />
        <button type="button" aria-label="Rechercher le code-barres" onClick={() => onBarcodeSubmit(manualBarcode)} className="px-4 py-2 bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors">
          <Search className="w-5 h-5 text-white" />
        </button>
      </div>

      {/* Search results */}
      {error && <ErrorMessage message={error} />}

      {/* No results message with retry options */}
      {hasSearched && !isSearching && searchResults.length === 0 && !error && (
        <div className="space-y-3">
          <div className="bg-amber-900/30 border border-amber-700/50 rounded-lg p-4 text-center">
            <AlertCircle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
            <p className="text-amber-200 font-medium mb-1">Aucun résultat trouvé</p>
            <p className="text-amber-300/70 text-sm">Aucun disque ne correspond à ce code-barres.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleRetry}
              className="flex items-center justify-center gap-2 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors font-medium"
            >
              <Camera className="w-4 h-4" />
              Réessayer
            </button>
            {onOpenManualSearch && (
              <button
                onClick={onOpenManualSearch}
                className="flex items-center justify-center gap-2 py-2.5 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors font-medium"
              >
                <Search className="w-4 h-4" />
                Recherche manuelle
              </button>
            )}
          </div>
        </div>
      )}

      <SearchResultsList results={searchResults} onSelect={onSelectResult} isSearching={isSearching} />

      <button onClick={onCancel} className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors">
        Annuler
      </button>
    </div>
  );
}

interface SearchResultsListProps {
  results: Array<{ id: number; title: string; thumb: string; year?: string; label?: string[]; format?: string[] }>;
  onSelect: (result: { id: number; title: string; thumb: string }) => void;
  isSearching: boolean;
  showFormat?: boolean;
}

export function SearchResultsList({ results, onSelect, isSearching, showFormat }: SearchResultsListProps) {
  if (results.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-slate-400 text-sm">
        {results.length} résultat{results.length > 1 ? 's' : ''}
        <span className="text-slate-500"> • triés par pertinence</span>
      </p>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {results.map((result, index) => (
          <div key={result.id} className="relative rounded-lg bg-slate-700">
            <button type="button" onClick={() => onSelect(result)} disabled={isSearching} className="w-full flex items-center gap-3 px-3 pt-3 pb-1 hover:bg-slate-600 rounded-t-lg transition-colors text-left">
              {index === 0 && (
                <div className="absolute -top-1 -right-1 bg-emerald-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-medium">
                  Meilleur
                </div>
              )}
              {result.thumb ? (
                <img src={result.thumb} alt="" className="w-14 h-14 object-cover rounded" />
              ) : (
                <div className="w-14 h-14 bg-slate-600 rounded flex items-center justify-center">
                  <Camera className="w-6 h-6 text-slate-400" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium truncate">{result.title}</p>
                <p className="text-slate-400 text-sm">{result.year || 'N/A'} {result.label?.[0] && `• ${result.label[0]}`}</p>
                {showFormat && result.format && result.format.length > 0 && (
                  <p className="text-slate-500 text-xs mt-0.5 truncate">{result.format.slice(0, 2).join(', ')}</p>
                )}
              </div>
            </button>
            <div className="pl-20 pr-3 pb-2">
              <DiscogsCredit releaseId={result.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
