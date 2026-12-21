import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Camera,
  Play,
  Square,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Loader2,
  Target,
  Info,
  Zap,
  ZapOff,
} from 'lucide-react';

interface RPMDetectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DetectionPhase = 'instructions' | 'setup' | 'calibrating' | 'detecting' | 'result';

interface DetectionResult {
  rpm: number;
  confidence: number;
  measurements: number[];
  noRotation?: boolean;
}

export function RPMDetectionModal({ isOpen, onClose }: RPMDetectionModalProps) {
  const [phase, setPhase] = useState<DetectionPhase>('instructions');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const detectionRef = useRef<{
    startTime: number;
    rotations: number[];
    lastAngle: number;
    totalRotation: number;
    measurements: number[];
  } | null>(null);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    detectionRef.current = null;
    setCameraReady(false);
  }, []);

  // Start camera
  const startCamera = useCallback(async () => {
    setError(null);
    setTorchEnabled(false);
    setTorchAvailable(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });

      streamRef.current = stream;

      // Check if torch is available
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities = track.getCapabilities?.();
        if (capabilities && 'torch' in capabilities) {
          setTorchAvailable(true);
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setCameraReady(true);
        };
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError("Impossible d'accéder à la caméra. Veuillez autoriser l'accès.");
    }
  }, []);

  // Toggle torch/flash
  const toggleTorch = useCallback(async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    try {
      const newTorchState = !torchEnabled;
      await track.applyConstraints({
        advanced: [{ torch: newTorchState } as MediaTrackConstraintSet],
      });
      setTorchEnabled(newTorchState);
    } catch (err) {
      console.error('Torch error:', err);
    }
  }, [torchEnabled]);

  // Reset to initial state
  const reset = useCallback(() => {
    cleanup();
    setPhase('instructions');
    setResult(null);
    setError(null);
    setProgress(0);
  }, [cleanup]);

  // Handle modal close
  const handleClose = useCallback(() => {
    cleanup();
    reset();
    onClose();
  }, [cleanup, reset, onClose]);

  // Start detection
  const startDetection = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    setPhase('detecting');
    setProgress(0);
    setError(null);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const outerRadius = Math.min(canvas.width, canvas.height) * 0.38; // Big circle for label area
    const sampleRadius = Math.min(canvas.width, canvas.height) * 0.24; // Smaller circle for detection
    const numSamples = 360; // Sample every degree for precision

    detectionRef.current = {
      startTime: performance.now(),
      rotations: [],
      lastAngle: 0,
      totalRotation: 0,
      measurements: [],
    };

    let frameCount = 0;
    let lastSignature: number[] | null = null;
    const detectionDuration = 10000; // 10 seconds

    // Stabilization: track cumulative phase
    let cumulativeRotation = 0;
    const rotationTimestamps: { time: number; rotation: number }[] = [];

    // Get brightness signature around a ring
    const getSignature = (imageData: ImageData, cx: number, cy: number, radius: number): number[] => {
      const signature: number[] = [];
      for (let i = 0; i < numSamples; i++) {
        const angle = (i / numSamples) * 2 * Math.PI;
        const x = Math.round(cx + radius * Math.cos(angle));
        const y = Math.round(cy + radius * Math.sin(angle));

        if (x >= 0 && x < canvas.width && y >= 0 && y < canvas.height) {
          const idx = (y * canvas.width + x) * 4;
          const brightness =
            imageData.data[idx] * 0.299 +
            imageData.data[idx + 1] * 0.587 +
            imageData.data[idx + 2] * 0.114;
          signature.push(brightness);
        } else {
          signature.push(0);
        }
      }
      return signature;
    };

    // Find rotation between two signatures using cross-correlation
    const findRotation = (sig1: number[], sig2: number[]): number => {
      const n = sig1.length;

      // Calculate means
      const mean1 = sig1.reduce((a, b) => a + b, 0) / n;
      const mean2 = sig2.reduce((a, b) => a + b, 0) / n;

      // Normalize
      const norm1 = sig1.map(v => v - mean1);
      const norm2 = sig2.map(v => v - mean2);

      // Calculate standard deviations
      const std1 = Math.sqrt(norm1.reduce((a, b) => a + b * b, 0) / n);
      const std2 = Math.sqrt(norm2.reduce((a, b) => a + b * b, 0) / n);

      if (std1 < 1 || std2 < 1) return 0; // Not enough contrast

      // Find best shift using normalized cross-correlation
      let bestShift = 0;
      let bestCorr = -Infinity;

      // Only search within reasonable range (max 30 degrees per frame at 60fps = 180 RPM)
      const maxShift = Math.floor(n * 30 / 360);

      for (let shift = -maxShift; shift <= maxShift; shift++) {
        let corr = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + shift + n) % n;
          corr += norm1[i] * norm2[j];
        }
        corr /= (n * std1 * std2);

        if (corr > bestCorr) {
          bestCorr = corr;
          bestShift = shift;
        }
      }

      // Only return rotation if correlation is good (> 0.7)
      if (bestCorr > 0.7) {
        return (bestShift / n) * 360;
      }
      return 0;
    };

    const detectFrame = () => {
      if (!detectionRef.current || !ctx || !video) return;

      const elapsed = performance.now() - detectionRef.current.startTime;
      setProgress(Math.min((elapsed / detectionDuration) * 100, 100));

      // Draw current frame
      ctx.drawImage(video, 0, 0);

      // Get current frame data
      const currentFrameData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const currentSignature = getSignature(currentFrameData, centerX, centerY, sampleRadius);

      if (lastSignature && frameCount > 5) {
        // Find rotation since last frame
        const rotation = findRotation(lastSignature, currentSignature);

        // Accumulate rotation (with sign to detect direction)
        cumulativeRotation += rotation;

        // Record timestamp for RPM calculation
        rotationTimestamps.push({ time: elapsed, rotation: cumulativeRotation });

        // Keep only last 5 seconds of data
        while (rotationTimestamps.length > 0 && rotationTimestamps[0].time < elapsed - 5000) {
          rotationTimestamps.shift();
        }

        // Calculate RPM every second after initial warmup
        if (elapsed > 2000 && rotationTimestamps.length > 30) {
          const oldestRecord = rotationTimestamps[0];
          const newestRecord = rotationTimestamps[rotationTimestamps.length - 1];
          const timeDiff = (newestRecord.time - oldestRecord.time) / 1000; // seconds
          const rotationDiff = Math.abs(newestRecord.rotation - oldestRecord.rotation);

          if (timeDiff > 0.5) {
            const degreesPerSecond = rotationDiff / timeDiff;
            const rpm = (degreesPerSecond / 360) * 60;

            // Store measurement if reasonable
            if (rpm > 20 && rpm < 60) {
              // Clear old measurements and keep fresh ones
              if (detectionRef.current.measurements.length === 0 ||
                  Math.abs(rpm - detectionRef.current.measurements[detectionRef.current.measurements.length - 1]) < 10) {
                detectionRef.current.measurements.push(rpm);
              }
            }
          }
        }

        detectionRef.current.totalRotation = Math.abs(cumulativeRotation);

        // Draw detection overlay - Big outer circle (solid)
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(centerX, centerY, outerRadius, 0, 2 * Math.PI);
        ctx.stroke();

        // Draw smaller inner circle (dashed) for rotation tracking
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(centerX, centerY, sampleRadius, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]); // Reset dash

        // Draw center crosshair
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(centerX - 15, centerY);
        ctx.lineTo(centerX + 15, centerY);
        ctx.moveTo(centerX, centerY - 15);
        ctx.lineTo(centerX, centerY + 15);
        ctx.stroke();

        // Draw rotation indicator on the inner dashed circle
        const indicatorAngle = (cumulativeRotation % 360) * (Math.PI / 180);
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(
          centerX + Math.cos(indicatorAngle) * sampleRadius,
          centerY + Math.sin(indicatorAngle) * sampleRadius,
          10, 0, 2 * Math.PI
        );
        ctx.fill();

        // Draw small trail for the indicator
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        const trailStart = ((cumulativeRotation - 30) % 360) * (Math.PI / 180);
        ctx.arc(centerX, centerY, sampleRadius, trailStart, indicatorAngle);
        ctx.stroke();

        // Calculate current RPM estimate for display
        let currentRPM = 0;
        if (rotationTimestamps.length > 10) {
          const recent = rotationTimestamps.slice(-30);
          const timeDiff = (recent[recent.length - 1].time - recent[0].time) / 1000;
          const rotDiff = Math.abs(recent[recent.length - 1].rotation - recent[0].rotation);
          if (timeDiff > 0.1) {
            currentRPM = ((rotDiff / timeDiff) / 360) * 60;
          }
        }

        // Show current detection status
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(10, 10, 200, 70);
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`RPM: ${currentRPM.toFixed(1)}`, 20, 32);
        ctx.font = '12px monospace';
        ctx.fillText(`Rotation: ${Math.abs(cumulativeRotation).toFixed(0)}°`, 20, 52);
        ctx.fillText(`Mesures: ${detectionRef.current.measurements.length}`, 20, 70);
      }

      lastSignature = currentSignature;
      frameCount++;

      // Check if detection is complete
      if (elapsed >= detectionDuration) {
        finishDetection();
        return;
      }

      animationFrameRef.current = requestAnimationFrame(detectFrame);
    };

    animationFrameRef.current = requestAnimationFrame(detectFrame);
  }, []);

  // Finish detection and calculate result
  const finishDetection = useCallback(() => {
    if (!detectionRef.current) return;

    const measurements = detectionRef.current.measurements;
    const totalRotation = detectionRef.current.totalRotation;
    const elapsed = performance.now() - detectionRef.current.startTime;

    // For motion-based detection, we expect to see significant accumulated angle change
    // At 33 RPM over 10 seconds = 5.5 rotations = 1980 degrees total movement detected
    // With motion detection we typically see 30-50% of actual rotation
    // So minimum threshold is about 500 degrees of detected motion for a spinning vinyl
    const minExpectedRotation = 500;

    // Check if there's actually rotation detected
    if (totalRotation < minExpectedRotation && measurements.length === 0) {
      // No significant rotation detected
      setResult({
        rpm: 0,
        confidence: 90,
        measurements: [],
        noRotation: true,
      });
      setPhase('result');
      return;
    }

    let avgRPM: number;
    let confidence: number;
    let usedMeasurements: number[];

    if (measurements.length >= 2) {
      // Remove outliers using IQR method
      const sorted = [...measurements].sort((a, b) => a - b);
      const q1 = sorted[Math.floor(sorted.length * 0.25)];
      const q3 = sorted[Math.floor(sorted.length * 0.75)];
      const iqr = q3 - q1;
      const lowerBound = q1 - 1.5 * iqr;
      const upperBound = q3 + 1.5 * iqr;

      const filtered = measurements.filter(m => m >= lowerBound && m <= upperBound);
      usedMeasurements = filtered.length >= 1 ? filtered : measurements;

      // Calculate average RPM
      avgRPM = usedMeasurements.reduce((a, b) => a + b, 0) / usedMeasurements.length;

      // Calculate standard deviation for confidence
      const variance = usedMeasurements.reduce((sum, val) => sum + Math.pow(val - avgRPM, 2), 0) / usedMeasurements.length;
      const stdDev = Math.sqrt(variance);

      // Confidence is higher when measurements are consistent
      confidence = Math.max(30, Math.min(95, 95 - (stdDev / avgRPM) * 150));
    } else {
      // Fallback: estimate from total rotation
      const totalRotationRPM = (totalRotation / 360) / (elapsed / 60000);
      avgRPM = totalRotationRPM;
      confidence = 25;
      usedMeasurements = totalRotationRPM > 5 ? [totalRotationRPM] : [];
    }

    // If we have measurements but RPM is unreasonably low/high, show it anyway
    // The user wants to see actual values
    setResult({
      rpm: Math.round(avgRPM * 100) / 100,
      confidence: Math.round(confidence),
      measurements: usedMeasurements,
      noRotation: avgRPM < 5,
    });
    setPhase('result');
  }, []);

  // Stop detection
  const stopDetection = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    finishDetection();
  }, [finishDetection]);

  // Effect for initial setup
  useEffect(() => {
    if (isOpen && phase === 'setup') {
      startCamera();
    }
    return () => {
      if (!isOpen) {
        cleanup();
      }
    };
  }, [isOpen, phase, startCamera, cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
      onClick={handleClose}
    >
      <div
        className="bg-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-500" />
            <h2 className="text-xl font-semibold text-white">Détection RPM</h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1 hover:bg-slate-700 rounded-lg transition-colors"
            aria-label="Fermer"
          >
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Instructions Phase */}
          {phase === 'instructions' && (
            <div className="space-y-4">
              <div className="bg-amber-600/10 border border-amber-600/30 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-slate-300">
                    <p className="font-medium text-amber-400 mb-2">Comment utiliser cet outil</p>
                    <ol className="list-decimal list-inside space-y-2 text-slate-400">
                      <li>Démarrez votre platine vinyle avec un disque dessus</li>
                      <li>Positionnez votre appareil au-dessus, en regardant vers le centre du vinyle</li>
                      <li>Gardez l'appareil le plus stable possible pendant la détection</li>
                      <li>L'outil analysera la rotation pendant 10 secondes</li>
                    </ol>
                  </div>
                </div>
              </div>

              <div className="bg-slate-700/50 rounded-lg p-4 space-y-3">
                <h3 className="font-medium text-white">Conseils pour de meilleurs résultats</h3>
                <ul className="text-sm text-slate-400 space-y-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span>Utilisez un vinyle avec une étiquette centrale visible et contrastée</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span>Assurez-vous d'avoir un bon éclairage</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span>Maintenez l'appareil stable, posez-le sur un support si possible</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => setPhase('setup')}
                className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                Démarrer la caméra
              </button>
            </div>
          )}

          {/* Setup Phase - Camera View */}
          {(phase === 'setup' || phase === 'detecting') && (
            <div className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              <div className="relative aspect-[4/3] bg-slate-900 rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${phase === 'detecting' ? 'hidden' : ''}`}
                  playsInline
                  muted
                />
                <canvas
                  ref={canvasRef}
                  className={`w-full h-full object-cover ${phase !== 'detecting' ? 'hidden' : ''}`}
                />

                {/* Torch/Flash button */}
                {torchAvailable && cameraReady && (
                  <button
                    onClick={toggleTorch}
                    className={`absolute top-3 right-3 p-2 rounded-full transition-colors ${
                      torchEnabled
                        ? 'bg-amber-500 text-slate-900'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
                    }`}
                    title={torchEnabled ? 'Désactiver le flash' : 'Activer le flash'}
                  >
                    {torchEnabled ? <Zap className="w-5 h-5" /> : <ZapOff className="w-5 h-5" />}
                  </button>
                )}

                {!cameraReady && phase === 'setup' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-900">
                    <div className="text-center">
                      <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">Chargement de la caméra...</p>
                    </div>
                  </div>
                )}

                {/* Center guide overlay for setup */}
                {phase === 'setup' && cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    {/* Big outer circle for vinyl label alignment */}
                    <div className="w-56 h-56 border-3 border-amber-500/70 rounded-full flex items-center justify-center"
                      style={{ borderWidth: '3px' }}>
                      {/* Smaller inner dashed circle - where detection happens */}
                      <div className="w-36 h-36 border-2 border-dashed border-amber-500/50 rounded-full flex items-center justify-center">
                        {/* Center crosshair */}
                        <div className="relative">
                          <div className="absolute w-6 h-0.5 bg-amber-500 -left-3 top-0" />
                          <div className="absolute h-6 w-0.5 bg-amber-500 left-0 -top-3" />
                        </div>
                      </div>
                    </div>
                    <div className="absolute bottom-4 left-4 right-4 text-center">
                      <p className="text-amber-400 text-sm bg-black/50 px-3 py-1 rounded">
                        Alignez l'étiquette du vinyle dans le grand cercle
                      </p>
                    </div>
                  </div>
                )}

                {/* Progress bar during detection */}
                {phase === 'detecting' && (
                  <div className="absolute bottom-0 left-0 right-0 bg-black/50 p-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all duration-200"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-white text-xs font-mono">{Math.round(progress)}%</span>
                    </div>
                    <p className="text-amber-400 text-xs text-center mt-1">
                      Analyse en cours... Gardez l'appareil stable
                    </p>
                  </div>
                )}
              </div>

              {phase === 'setup' && (
                <div className="flex gap-3">
                  <button
                    onClick={() => setPhase('instructions')}
                    className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                  >
                    Retour
                  </button>
                  <button
                    onClick={startDetection}
                    disabled={!cameraReady}
                    className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    Démarrer l'analyse
                  </button>
                </div>
              )}

              {phase === 'detecting' && (
                <button
                  onClick={stopDetection}
                  className="w-full py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Square className="w-4 h-4" />
                  Arrêter l'analyse
                </button>
              )}
            </div>
          )}

          {/* Result Phase */}
          {phase === 'result' && result && (
            <div className="space-y-4">
              <div className="bg-slate-700/50 rounded-lg p-6 text-center">
                {/* No rotation detected */}
                {result.noRotation ? (
                  <>
                    <div className="mb-4">
                      <div className="w-16 h-16 mx-auto mb-4 bg-slate-600 rounded-full flex items-center justify-center">
                        <Square className="w-8 h-8 text-slate-400" />
                      </div>
                      <div className="text-2xl font-bold text-slate-400">
                        Aucune rotation détectée
                      </div>
                    </div>
                    <div className="text-sm text-slate-400 space-y-2">
                      <p>Le vinyle ne semble pas tourner ou la rotation est trop lente pour être détectée.</p>
                      <p className="text-amber-400">Assurez-vous que votre platine est allumée et que le vinyle tourne.</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-4">
                      <div className="text-6xl font-bold text-amber-500">
                        {result.rpm}
                      </div>
                      <div className="text-xl text-slate-400">RPM</div>
                    </div>

                    <div className="flex items-center justify-center gap-2 text-sm">
                      <span className="text-slate-400">Confiance:</span>
                      <span className={`font-medium ${
                        result.confidence >= 80 ? 'text-emerald-400' :
                        result.confidence >= 60 ? 'text-amber-400' : 'text-red-400'
                      }`}>
                        {result.confidence}%
                      </span>
                    </div>

                    {/* Standard speed comparison */}
                    <div className="mt-4 pt-4 border-t border-slate-600">
                      <p className="text-sm text-slate-400 mb-2">Vitesse standard la plus proche:</p>
                      <div className="flex justify-center gap-4">
                        <div className={`px-4 py-2 rounded-lg ${
                          Math.abs(result.rpm - 33.33) < Math.abs(result.rpm - 45)
                            ? 'bg-amber-600/20 border border-amber-500 text-amber-400'
                            : 'bg-slate-700 text-slate-400'
                        }`}>
                          33⅓ RPM
                        </div>
                        <div className={`px-4 py-2 rounded-lg ${
                          Math.abs(result.rpm - 45) < Math.abs(result.rpm - 33.33)
                            ? 'bg-amber-600/20 border border-amber-500 text-amber-400'
                            : 'bg-slate-700 text-slate-400'
                        }`}>
                          45 RPM
                        </div>
                      </div>
                    </div>

                    {/* Speed accuracy */}
                    {result.rpm > 0 && (() => {
                      const distTo33 = Math.abs(result.rpm - 33.33);
                      const distTo45 = Math.abs(result.rpm - 45);
                      const closestStandard = distTo33 < distTo45 ? 33.33 : 45;
                      const deviation = result.rpm - closestStandard;
                      const deviationPercent = (deviation / closestStandard) * 100;

                      return (
                      <div className="mt-4 text-sm space-y-2">
                        {/* Show deviation from standard */}
                        <div className="text-slate-400">
                          Écart par rapport à {closestStandard} RPM:
                          <span className={`ml-1 font-mono font-medium ${
                            Math.abs(deviation) < 0.5 ? 'text-emerald-400' :
                            Math.abs(deviation) < 1.5 ? 'text-amber-400' : 'text-red-400'
                          }`}>
                            {deviation >= 0 ? '+' : ''}{deviation.toFixed(2)} RPM ({deviationPercent >= 0 ? '+' : ''}{deviationPercent.toFixed(1)}%)
                          </span>
                        </div>

                        {Math.abs(deviation) < 0.5 ? (
                          <div className="flex items-center justify-center gap-2 text-emerald-400">
                            <CheckCircle className="w-4 h-4" />
                            <span>Vitesse correcte</span>
                          </div>
                        ) : Math.abs(deviation) < 1.5 ? (
                          <div className="flex items-center justify-center gap-2 text-amber-400">
                            <AlertCircle className="w-4 h-4" />
                            <span>Légère variation de vitesse</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2 text-red-400">
                            <AlertCircle className="w-4 h-4" />
                            <span>Vitesse non standard - Vérifiez votre platine</span>
                          </div>
                        )}
                      </div>
                      );
                    })()}
                  </>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={reset}
                  className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Nouvelle mesure
                </button>
                <button
                  onClick={handleClose}
                  className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
                >
                  Terminé
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default RPMDetectionModal;
