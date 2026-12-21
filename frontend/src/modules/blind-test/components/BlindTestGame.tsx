import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Eye, Music, Loader, ChevronRight, Square, Pause, Play, Settings, Plus, Check, Link, UserPlus, Share2, Trash2, SkipForward, Pencil, Lock, QrCode, Users, Disc3 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { blindTestApi } from '@/modules/blind-test/api/blindTestApi';
import type { BlindTest, BlindTestRound } from '@/shared/types/blindTest';
import { isApiError } from '@/shared/api/client';
import { BlindTestPlayer } from './BlindTestPlayer';

function getPlayerName(player: string | { name: string; joinedViaQr: boolean }): string {
  return typeof player === 'string' ? player : player.name;
}

function isQrPlayer(player: string | { name: string; joinedViaQr: boolean }): boolean {
  return typeof player === 'object' && player.joinedViaQr;
}

interface BlindTestGameProps {
  blindTestId: number;
  onClose: () => void;
  onFinished: (blindTest?: BlindTest) => void;
}

export function BlindTestGame({ blindTestId, onClose, onFinished }: BlindTestGameProps) {
  const [blindTest, setBlindTest] = useState<BlindTest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRevealing, setIsRevealing] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Timer state (shared mode only)
  const [timerRemaining, setTimerRemaining] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-reveal / auto-advance state
  const [autoRevealEnabled, setAutoRevealEnabled] = useState(true);
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState(true);
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);
  const autoAdvanceRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadBlindTest();
  }, [blindTestId]);

  // Timer logic (shared + solo modes) — only counts down, no side effects in setter
  const DEFAULT_TIMER = 25;
  useEffect(() => {
    if (!blindTest || blindTest.gameMode === 'freestyle') return;
    if (!autoRevealEnabled) return;

    const currentRound = getCurrentRound();
    if (!currentRound || currentRound.isRevealed) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setTimerRemaining(null);
      return;
    }

    const duration = blindTest.timerSeconds || DEFAULT_TIMER;
    setTimerRemaining(duration);

    timerRef.current = setInterval(() => {
      setTimerRemaining(prev => {
        if (prev === null || prev <= 1) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [blindTest?.currentRound, blindTest?.gameMode, blindTest?.timerSeconds, autoRevealEnabled]);

  // Auto-reveal when timer reaches 0
  const autoRevealFiredRef = useRef<number>(0);
  useEffect(() => {
    if (timerRemaining !== 0 || !autoRevealEnabled || !blindTest) return;
    const currentRound = getCurrentRound();
    if (!currentRound || currentRound.isRevealed) return;
    if (autoRevealFiredRef.current === blindTest.currentRound) return;
    autoRevealFiredRef.current = blindTest.currentRound;
    handleReveal();
  }, [timerRemaining, autoRevealEnabled]);

  const loadBlindTest = async () => {
    try {
      setIsLoading(true);
      const data = await blindTestApi.get(blindTestId);

      // Don't auto-start — show lobby screen for 'created' status
      setBlindTest(data);
      setAutoRevealEnabled(data.autoReveal ?? true);
      setAutoAdvanceEnabled(data.autoAdvance ?? true);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartGame = async () => {
    if (!blindTest) return;
    try {
      setIsLoading(true);
      const started = await blindTestApi.start(blindTest.id);
      setBlindTest(started);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getCurrentRound = useCallback((): BlindTestRound | undefined => {
    if (!blindTest) return undefined;
    return blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound);
  }, [blindTest]);

  // Auto-advance after reveal
  const currentRoundForAutoAdvance = getCurrentRound();
  useEffect(() => {
    if (!blindTest || blindTest.gameMode !== 'shared') return;
    if (!currentRoundForAutoAdvance?.isRevealed || !autoAdvanceEnabled) {
      if (autoAdvanceRef.current) {
        clearInterval(autoAdvanceRef.current);
        autoAdvanceRef.current = null;
      }
      setAutoAdvanceCountdown(null);
      return;
    }

    const seconds = blindTest.autoAdvanceSeconds ?? 6;
    setAutoAdvanceCountdown(seconds);

    autoAdvanceRef.current = setInterval(() => {
      setAutoAdvanceCountdown(prev => {
        if (prev === null || prev <= 1) {
          if (autoAdvanceRef.current) {
            clearInterval(autoAdvanceRef.current);
            autoAdvanceRef.current = null;
          }
          handleNextRound();
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (autoAdvanceRef.current) {
        clearInterval(autoAdvanceRef.current);
        autoAdvanceRef.current = null;
      }
    };
  }, [blindTest?.currentRound, currentRoundForAutoAdvance?.isRevealed, autoAdvanceEnabled, blindTest?.gameMode]);

  const handleReveal = async () => {
    if (!blindTest) return;
    try {
      setIsRevealing(true);
      const updated = await blindTestApi.reveal(blindTest.id);
      setBlindTest(updated);
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    } finally {
      setIsRevealing(false);
    }
  };

  const handleScore = async (teamName: string, points: number) => {
    if (!blindTest) return;
    try {
      const updated = await blindTestApi.score(blindTest.id, { teamName, points });
      setBlindTest(updated);
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    }
  };

  const handleNextRound = async () => {
    if (!blindTest) return;
    try {
      setIsAdvancing(true);
      const updated = await blindTestApi.next(blindTest.id);
      setBlindTest(updated);
      if (updated.status === 'finished') {
        setTimeout(() => onFinished(updated), 1500);
      }
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    } finally {
      setIsAdvancing(false);
    }
  };

  const handleStopGame = async () => {
    if (!blindTest) return;
    if (confirm('Arrêter le jeu et déclarer le vainqueur ?')) {
      try {
        const updated = await blindTestApi.finish(blindTest.id);
        onFinished(updated);
      } catch (err) {
        if (isApiError(err)) {
          alert(err.response?.data?.message || 'Erreur');
        }
        // Fallback: finish locally if API fails
        onFinished(blindTest);
      }
    }
  };

  const handleCopyShareLink = () => {
    if (!blindTest?.shareToken) return;
    const link = `${window.location.origin}/blind-test/${blindTest.shareToken}`;
    navigator.clipboard.writeText(link).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const getRoundInfo = (round: BlindTestRound) => {
    if (round.vinyl) {
      return {
        title: round.trackTitle || round.vinyl.title,
        artist: round.trackArtist || round.vinyl.artist,
        coverUrl: round.vinyl.coverUrl ?? null,
        deezerTrackId: round.deezerTrackId ?? null,
      };
    }
    return {
      title: round.externalTitle || 'Inconnu',
      artist: round.externalArtist || 'Inconnu',
      coverUrl: round.externalCoverUrl ?? null,
      deezerTrackId: null as number | null,
    };
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50">
        <Loader className="w-12 h-12 animate-spin text-purple-500" />
      </div>
    );
  }

  if (error || !blindTest) {
    return (
      <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
        <div className="bg-white/5 backdrop-blur rounded-xl p-6 max-w-md border border-white/10">
          <p className="text-red-400">{error || 'Blind test introuvable'}</p>
          <button onClick={onClose} className="mt-4 px-4 py-2 bg-slate-700 rounded-lg w-full text-white">
            Fermer
          </button>
        </div>
      </div>
    );
  }

  // Show lobby screen for games that haven't started yet
  if (blindTest.status === 'created') {
    return (
      <LobbyScreen
        blindTest={blindTest}
        onStart={handleStartGame}
        onClose={onClose}
        onUpdate={setBlindTest}
        isStarting={isLoading}
      />
    );
  }

  const currentRoundData = getCurrentRound();
  const isRevealed = currentRoundData?.isRevealed || false;
  const isSolo = blindTest.gameMode === 'solo';
  const isFreestyle = blindTest.gameMode === 'freestyle';

  return (
    <div className="fixed inset-0 bg-gradient-to-b from-purple-950 to-slate-950 flex items-center justify-center z-50 p-4">
      <div className="bg-white/5 backdrop-blur rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden border border-white/10 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between flex-shrink-0 bg-gradient-to-r from-purple-900/30 to-indigo-900/30">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">{blindTest.name}</h2>
            <p className="text-sm text-slate-400">
              Manche {blindTest.currentRound} / {blindTest.totalRounds}
              <span className="ml-2 text-xs px-2 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-300">
                {isSolo ? 'Écran non partagé' : isFreestyle ? 'Freestyle' : 'Partagé'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Share link button */}
            {blindTest.shareToken && (
              <button
                onClick={handleCopyShareLink}
                className={`p-2 rounded-lg transition-colors ${linkCopied ? 'text-green-400 bg-green-500/10' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}
                title={linkCopied ? 'Lien copié !' : 'Copier le lien de partage'}
              >
                {linkCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              </button>
            )}
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg"
              title="Paramètres"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={async () => {
                try {
                  await blindTestApi.pause(blindTest.id);
                  setBlindTest(prev => prev ? { ...prev, isPaused: true, pausedAt: new Date().toISOString() } : prev);
                } catch {
                  // Fallback: just close
                  onClose();
                }
              }}
              className="px-3 py-2 text-sm bg-white/10 hover:bg-white/20 text-white rounded-lg flex items-center gap-1.5 border border-white/10"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause
            </button>
            <button
              onClick={handleStopGame}
              className="px-3 py-2 text-sm bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              Arrêter
            </button>
          </div>
        </div>

        {/* Score Bar (hidden in freestyle) */}
        {!isFreestyle && blindTest.teams.length > 0 && (
          <div className="p-3 bg-black/20 border-b border-white/10 flex-shrink-0">
            <div className="flex flex-wrap gap-2 justify-center">
              {blindTest.teams.map((team) => (
                <div key={team} className="px-3 py-1.5 bg-white/5 backdrop-blur rounded-lg border border-white/10">
                  <span className="font-medium text-white text-sm">{team}</span>
                  <span className="ml-2 text-purple-400 font-bold">{blindTest.scores[team] || 0}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Game Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {isFreestyle ? (
            <FreestyleMode
              blindTest={blindTest}
              currentRound={currentRoundData}
              getRoundInfo={getRoundInfo}
              onReveal={handleReveal}
              onNext={handleNextRound}
              isRevealed={isRevealed}
              isRevealing={isRevealing}
              isAdvancing={isAdvancing}
            />
          ) : isSolo ? (
            <SoloMode
              blindTest={blindTest}
              currentRound={currentRoundData}
              getRoundInfo={getRoundInfo}
              onScore={handleScore}
              onNext={handleNextRound}
              onReveal={handleReveal}
              onUpdateBlindTest={setBlindTest}
              isRevealed={isRevealed}
              isRevealing={isRevealing}
              isAdvancing={isAdvancing}
              timerRemaining={timerRemaining}
              autoRevealEnabled={autoRevealEnabled}
              autoAdvanceEnabled={autoAdvanceEnabled}
              onToggleAutoReveal={async () => {
                const newVal = !autoRevealEnabled;
                setAutoRevealEnabled(newVal);
                blindTestApi.updateAutoSettings(blindTest.id, { autoReveal: newVal }).catch(() => {});
              }}
              onToggleAutoAdvance={async () => {
                const newVal = !autoAdvanceEnabled;
                setAutoAdvanceEnabled(newVal);
                blindTestApi.updateAutoSettings(blindTest.id, { autoAdvance: newVal }).catch(() => {});
              }}
            />
          ) : (
            <SharedMode
              blindTest={blindTest}
              currentRound={currentRoundData}
              getRoundInfo={getRoundInfo}
              onReveal={handleReveal}
              onScore={handleScore}
              onNext={handleNextRound}
              isRevealed={isRevealed}
              isRevealing={isRevealing}
              isAdvancing={isAdvancing}
              timerRemaining={timerRemaining}
              autoRevealEnabled={autoRevealEnabled}
              autoAdvanceEnabled={autoAdvanceEnabled}
              autoAdvanceCountdown={autoAdvanceCountdown}
              onToggleAutoReveal={async () => {
                const newVal = !autoRevealEnabled;
                setAutoRevealEnabled(newVal);
                blindTestApi.updateAutoSettings(blindTest.id, { autoReveal: newVal }).catch(() => {});
              }}
              onToggleAutoAdvance={async () => {
                const newVal = !autoAdvanceEnabled;
                setAutoAdvanceEnabled(newVal);
                blindTestApi.updateAutoSettings(blindTest.id, { autoAdvance: newVal }).catch(() => {});
              }}
            />
          )}
        </div>
      </div>

      {/* Pause Overlay */}
      {blindTest.isPaused && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60]">
          <div className="text-center">
            <div className="w-24 h-24 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-6 animate-pulse">
              <Pause className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">Partie en pause</h2>
            {blindTest.pausedAt && (
              <PauseTimer pausedAt={blindTest.pausedAt} />
            )}
            <button
              onClick={async () => {
                try {
                  const updated = await blindTestApi.resume(blindTest.id);
                  setBlindTest(updated);
                } catch {
                  // Fallback
                  setBlindTest(prev => prev ? { ...prev, isPaused: false, pausedAt: null } : prev);
                }
              }}
              className="mt-6 px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold text-lg flex items-center gap-2 mx-auto transition-colors"
            >
              <Play className="w-5 h-5" />
              Reprendre
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          blindTest={blindTest}
          onClose={() => setShowSettings(false)}
          onUpdate={setBlindTest}
        />
      )}
    </div>
  );
}

// Timer component showing time since pause
function PauseTimer({ pausedAt }: { pausedAt: string }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = new Date(pausedAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [pausedAt]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  return (
    <p className="text-slate-400 text-lg">
      En pause depuis {minutes > 0 ? `${minutes}m ` : ''}{seconds.toString().padStart(2, '0')}s
    </p>
  );
}

// ---- SETTINGS MODAL (editable) ----
function SettingsModal({ blindTest, onClose, onUpdate }: { blindTest: BlindTest; onClose: () => void; onUpdate: (bt: BlindTest) => void }) {
  const [editName, setEditName] = useState(blindTest.name);
  const [editTimer, setEditTimer] = useState(blindTest.timerSeconds ?? 30);
  const [newTeamName, setNewTeamName] = useState('');
  const [newPlayerNames, setNewPlayerNames] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleSaveSettings = async () => {
    try {
      setIsSaving(true);
      const updated = await blindTestApi.updateSettings(blindTest.id, {
        name: editName !== blindTest.name ? editName : undefined,
        timerSeconds: editTimer !== blindTest.timerSeconds ? editTimer : undefined,
      });
      onUpdate(updated);
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddTeam = async () => {
    if (!newTeamName.trim()) return;
    try {
      const updated = await blindTestApi.addTeam(blindTest.id, { teamName: newTeamName.trim() });
      onUpdate(updated);
      setNewTeamName('');
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    }
  };

  const handleAddPlayer = async (teamName: string) => {
    const playerName = newPlayerNames[teamName]?.trim();
    if (!playerName) return;
    try {
      const updated = await blindTestApi.addPlayer(blindTest.id, teamName, { playerName });
      onUpdate(updated);
      setNewPlayerNames(prev => ({ ...prev, [teamName]: '' }));
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur');
      }
    }
  };

  const handleCopyShareLink = () => {
    if (!blindTest.shareToken) return;
    const link = `${window.location.origin}/blind-test/${blindTest.shareToken}`;
    navigator.clipboard.writeText(link).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const hasChanges = editName !== blindTest.name || editTimer !== blindTest.timerSeconds;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4" onClick={onClose}>
      <div className="bg-slate-800 rounded-xl max-w-md w-full p-6 border border-slate-700 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">Paramètres</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Editable name */}
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
            <p className="text-sm text-slate-400 mb-2">Nom du blind test</p>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-white text-sm focus:border-purple-500 focus:outline-none"
            />
          </div>

          {/* Editable timer */}
          {blindTest.gameMode !== 'freestyle' && (
            <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
              <p className="text-sm text-slate-400 mb-2">Timer (secondes)</p>
              <input
                type="range"
                min="10"
                max="120"
                step="5"
                value={editTimer}
                onChange={(e) => setEditTimer(parseInt(e.target.value))}
                className="w-full accent-purple-500"
              />
              <p className="text-center text-purple-400 font-medium mt-1">{editTimer}s</p>
            </div>
          )}

          {/* Save button */}
          {hasChanges && (
            <button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {isSaving ? 'Sauvegarde...' : 'Sauvegarder les modifications'}
            </button>
          )}

          {/* Game mode (read-only) */}
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
            <p className="text-sm text-slate-400 mb-1">Mode de jeu</p>
            <p className="text-white font-medium">
              {blindTest.gameMode === 'solo' ? 'Écran non partagé' : blindTest.gameMode === 'freestyle' ? 'Freestyle' : 'Écran partagé'}
            </p>
          </div>

          {/* Progression */}
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
            <p className="text-sm text-slate-400 mb-1">Progression</p>
            <p className="text-white font-medium">
              Manche {blindTest.currentRound} / {blindTest.totalRounds}
            </p>
          </div>

          {/* Teams + Players (not for freestyle) */}
          {blindTest.gameMode !== 'freestyle' && (
            <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
              <p className="text-sm text-slate-400 mb-2">Équipes</p>
              <div className="space-y-3 mb-3">
                {blindTest.teams.map(team => (
                  <div key={team} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-white">
                        {team}: <span className="text-purple-400 font-bold">{blindTest.scores[team] || 0}</span>
                      </span>
                    </div>
                    {/* Team settings */}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex items-center gap-1">
                        <label className="text-[10px] text-slate-500">Max:</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="∞"
                          value={blindTest.teamSettings?.[team]?.maxPlayers ?? ''}
                          onChange={async (e) => {
                            const val = e.target.value ? parseInt(e.target.value) : 0;
                            try {
                              const updated = await blindTestApi.updateTeamSettings(blindTest.id, team, { maxPlayers: val || null });
                              onUpdate(updated);
                            } catch (err) {
                              console.error('updateTeamSettings failed', err);
                            }
                          }}
                          className="w-12 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 text-xs text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <button
                        onClick={async () => {
                          const locked = !(blindTest.teamSettings?.[team]?.locked ?? false);
                          try {
                            const updated = await blindTestApi.updateTeamSettings(blindTest.id, team, { locked });
                            onUpdate(updated);
                          } catch (err) {
                            console.error('updateTeamSettings failed', err);
                          }
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] border transition-colors ${
                          blindTest.teamSettings?.[team]?.locked
                            ? 'bg-red-500/20 border-red-500/30 text-red-300'
                            : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        <Lock className="w-2.5 h-2.5" />
                        {blindTest.teamSettings?.[team]?.locked ? 'Verrouillée' : 'Verrouiller'}
                      </button>
                    </div>

                    {/* Players list with management */}
                    {(blindTest.players[team] || []).length > 0 && (
                      <div className="space-y-1 mb-2">
                        {(blindTest.players[team] || []).map((player, pIdx) => {
                          const name = getPlayerName(player);
                          const qr = isQrPlayer(player);
                          return (
                            <div key={pIdx} className="flex items-center gap-1.5 group">
                              <span className={`px-2 py-0.5 rounded-full text-xs flex-1 truncate ${
                                qr
                                  ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
                                  : 'bg-purple-500/20 border border-purple-500/30 text-purple-300'
                              }`}>
                                {qr && <span className="text-[8px] mr-1">QR</span>}
                                {name}
                              </span>
                              {/* Edit */}
                              <button
                                onClick={async () => {
                                  const newName = prompt('Nouveau nom :', name);
                                  if (newName && newName !== name) {
                                    try {
                                      const updated = await blindTestApi.editPlayer(blindTest.id, team, name, newName);
                                      onUpdate(updated);
                                    } catch (err) {
                                      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
                                    }
                                  }
                                }}
                                className="p-1 text-slate-500 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Renommer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              {/* Move */}
                              {blindTest.teams.length > 1 && (
                                <select
                                  className="bg-slate-900 border border-slate-700 rounded text-[10px] text-slate-400 px-1 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  value=""
                                  onChange={async (e) => {
                                    if (e.target.value) {
                                      try {
                                        const updated = await blindTestApi.movePlayer(blindTest.id, team, name, e.target.value);
                                        onUpdate(updated);
                                      } catch (err) {
                                        if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
                                      }
                                    }
                                  }}
                                >
                                  <option value="">Déplacer...</option>
                                  {blindTest.teams.filter(t => t !== team).map(t => (
                                    <option key={t} value={t}>{t}</option>
                                  ))}
                                </select>
                              )}
                              {/* Delete */}
                              <button
                                onClick={async () => {
                                  if (confirm(`Supprimer ${name} ?`)) {
                                    try {
                                      const updated = await blindTestApi.deletePlayer(blindTest.id, team, name);
                                      onUpdate(updated);
                                    } catch (err) {
                                      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
                                    }
                                  }
                                }}
                                className="p-1 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Supprimer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {/* Add player input */}
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newPlayerNames[team] || ''}
                        onChange={(e) => setNewPlayerNames(prev => ({ ...prev, [team]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer(team)}
                        placeholder="Ajouter un joueur..."
                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-2.5 py-1 text-xs text-white focus:border-purple-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handleAddPlayer(team)}
                        className="px-2 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded text-xs flex items-center gap-1"
                      >
                        <UserPlus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {/* Add team */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTeam()}
                  placeholder="Nouvelle équipe..."
                  className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
                <button
                  onClick={handleAddTeam}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter
                </button>
              </div>
            </div>
          )}

          {/* Share link */}
          {blindTest.shareToken && (
            <button
              onClick={handleCopyShareLink}
              className="w-full px-4 py-3 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 rounded-lg text-sm font-medium flex items-center justify-center gap-2"
            >
              {linkCopied ? (
                <>
                  <Check className="w-4 h-4" />
                  Lien copié !
                </>
              ) : (
                <>
                  <Link className="w-4 h-4" />
                  Copier le lien de partage
                </>
              )}
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full mt-4 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}

// ---- LOBBY SCREEN (pre-game) ----
interface LobbyScreenProps {
  blindTest: BlindTest;
  onStart: () => void;
  onClose: () => void;
  onUpdate: (bt: BlindTest) => void;
  isStarting: boolean;
}

function LobbyScreen({ blindTest, onStart, onClose, onUpdate, isStarting }: LobbyScreenProps) {
  const [linkCopied, setLinkCopied] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newPlayerNames, setNewPlayerNames] = useState<Record<string, string>>({});
  const [showAllQr, setShowAllQr] = useState(false);
  const [pollingData, setPollingData] = useState<BlindTest>(blindTest);

  // Keep pollingData in sync when blindTest prop changes
  useEffect(() => {
    setPollingData(blindTest);
  }, [blindTest]);

  // Poll for new players joining via QR
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const data = await blindTestApi.get(blindTest.id);
        setPollingData(data);
        onUpdate(data);
      } catch { /* ignore */ }
    }, 3000);
    return () => clearInterval(interval);
  }, [blindTest.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const bt = pollingData;

  const handleCopyShareLink = () => {
    if (!bt.shareToken) return;
    const link = `${window.location.origin}/blind-test/${bt.shareToken}`;
    navigator.clipboard.writeText(link).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const handleAddTeam = async () => {
    if (!newTeamName.trim()) return;
    try {
      const updated = await blindTestApi.addTeam(bt.id, { teamName: newTeamName.trim() });
      onUpdate(updated);
      setNewTeamName('');
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
  };

  const handleAddPlayer = async (teamName: string) => {
    const playerName = newPlayerNames[teamName]?.trim();
    if (!playerName) return;
    try {
      const updated = await blindTestApi.addPlayer(bt.id, teamName, { playerName });
      onUpdate(updated);
      setNewPlayerNames(prev => ({ ...prev, [teamName]: '' }));
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
  };

  const gameModeLabel = bt.gameMode === 'solo' ? 'Écran non partagé' : bt.gameMode === 'freestyle' ? 'Freestyle' : 'Écran partagé';
  const totalPlayers = bt.teams.reduce((sum, team) => sum + (bt.players[team]?.length || 0), 0);

  return (
    <div className="fixed inset-0 bg-gradient-to-b from-purple-950 to-slate-950 flex items-center justify-center z-50 p-4">
      <div className="bg-white/5 backdrop-blur rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-white/10 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between flex-shrink-0 bg-gradient-to-r from-purple-900/30 to-indigo-900/30">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">{bt.name}</h2>
            <p className="text-sm text-slate-400">En attente des joueurs...</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Game info */}
          <div className="text-center">
            <Disc3 className="w-16 h-16 text-purple-400 mx-auto mb-3 animate-spin" style={{ animationDuration: '3s' }} />
            <h3 className="text-2xl font-bold text-white mb-2">{bt.name}</h3>
            <div className="flex items-center justify-center gap-3 text-sm text-slate-400">
              <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-300">
                {gameModeLabel}
              </span>
              <span>{bt.totalRounds} manches</span>
              {bt.timerSeconds && <span>{bt.timerSeconds}s par manche</span>}
            </div>
          </div>

          {/* Share link */}
          {bt.shareToken && (
            <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4">
              <p className="text-sm text-purple-300 text-center mb-3">
                Partagez ce lien pour que les joueurs rejoignent la partie
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/blind-test/${bt.shareToken}`}
                  className="flex-1 bg-black/30 border border-purple-500/30 rounded-lg px-3 py-2 text-sm text-purple-200 focus:outline-none"
                  onFocus={(e) => e.target.select()}
                />
                <button
                  onClick={handleCopyShareLink}
                  className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors ${
                    linkCopied
                      ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                      : 'bg-purple-600 hover:bg-purple-500 text-white'
                  }`}
                >
                  {linkCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                  {linkCopied ? 'Copié !' : 'Copier'}
                </button>
              </div>
            </div>
          )}

          {/* Teams with QR codes */}
          {bt.gameMode !== 'freestyle' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-white font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-400" />
                  Équipes ({bt.teams.length}) - {totalPlayers} joueur{totalPlayers !== 1 ? 's' : ''}
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {bt.teams.map(team => {
                  const players = bt.players[team] || [];
                  return (
                    <div key={team} className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-white">{team}</span>
                        <span className="text-xs text-slate-400">{players.length} joueur{players.length !== 1 ? 's' : ''}</span>
                      </div>

                      {/* Players list */}
                      {players.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {players.map((player, pIdx) => {
                            const name = getPlayerName(player);
                            const qr = isQrPlayer(player);
                            return (
                              <span key={pIdx} className={`px-2 py-0.5 rounded-full text-xs ${
                                qr
                                  ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
                                  : 'bg-purple-500/20 border border-purple-500/30 text-purple-300'
                              }`}>
                                {qr && <span className="text-[8px] mr-0.5">QR</span>}
                                {name}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Add player input */}
                      <div className="flex gap-1.5 mb-2">
                        <input
                          type="text"
                          value={newPlayerNames[team] || ''}
                          onChange={(e) => setNewPlayerNames(prev => ({ ...prev, [team]: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer(team)}
                          placeholder="Ajouter un joueur..."
                          className="flex-1 bg-black/30 border border-white/10 rounded px-2.5 py-1 text-xs text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                        />
                        <button
                          onClick={() => handleAddPlayer(team)}
                          className="px-2 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded text-xs flex items-center gap-1"
                        >
                          <UserPlus className="w-3 h-3" />
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>

              {/* QR Codes - all teams at once */}
              {bt.shareToken && (
                <div>
                  <button
                    onClick={() => setShowAllQr(!showAllQr)}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      showAllQr
                        ? 'bg-purple-600 text-white'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    {showAllQr ? 'Masquer les QR codes' : 'Afficher les QR codes'}
                  </button>

                  {showAllQr && (
                    <div className={`mt-3 grid gap-4 ${
                      bt.teams.length <= 2 ? 'grid-cols-2' : bt.teams.length <= 4 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
                    }`}>
                      {bt.teams.map(team => (
                        <div key={team} className="flex flex-col items-center">
                          <div className="bg-white rounded-lg p-2">
                            <QRCodeSVG
                              value={`${window.location.origin}/blind-test/${bt.shareToken}/join?team=${encodeURIComponent(team)}`}
                              size={bt.teams.length > 4 ? 100 : bt.teams.length > 2 ? 120 : 150}
                              level="M"
                            />
                          </div>
                          <p className="text-sm font-medium text-white mt-2 text-center">{team}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Add team */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTeam()}
                  placeholder="Nouvelle équipe..."
                  className="flex-1 bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
                <button
                  onClick={handleAddTeam}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer — Start button */}
        <div className="p-4 border-t border-white/10 bg-black/20 flex-shrink-0">
          <button
            onClick={onStart}
            disabled={isStarting}
            className="w-full py-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl font-bold text-lg flex items-center justify-center gap-3 shadow-lg shadow-purple-900/30 transition-all"
          >
            {isStarting ? (
              <Loader className="w-6 h-6 animate-spin" />
            ) : (
              <>
                <Play className="w-6 h-6" />
                Lancer le jeu !
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- SCORING GRID (shared component) ----
function ScoringGrid({ blindTest, onScore }: { blindTest: BlindTest; onScore: (team: string, points: number) => void }) {
  return (
    <div className="flex flex-wrap gap-4 justify-center">
      {blindTest.teams.map((team) => (
        <div key={team} className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-4 text-center min-w-[160px]">
          <p className="text-base font-medium text-white mb-1 truncate">{team}</p>
          {(blindTest.players[team] || []).length > 0 && (
            <p className="text-xs text-slate-400 mb-1 truncate">
              {(blindTest.players[team] || []).map(p => getPlayerName(p)).join(', ')}
            </p>
          )}
          <p className="text-xl font-bold text-purple-400 mb-3">{blindTest.scores[team] || 0} pts</p>
          <div className="flex gap-2 justify-center">
            <button
              onClick={() => onScore(team, -1)}
              className="px-4 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl text-base font-bold border border-red-500/30 transition-colors"
            >
              -1
            </button>
            <button
              onClick={() => onScore(team, 1)}
              className="px-5 py-2.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 rounded-xl text-base font-bold border border-purple-500/30 transition-colors"
            >
              +1
            </button>
            <button
              onClick={() => onScore(team, 2)}
              className="px-5 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 rounded-xl text-base font-bold border border-amber-500/30 transition-colors"
            >
              +2
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---- FREESTYLE MODE ----
interface FreestyleModeProps {
  blindTest: BlindTest;
  currentRound: BlindTestRound | undefined;
  getRoundInfo: (round: BlindTestRound) => { title: string; artist: string; coverUrl: string | null; deezerTrackId: number | null };
  onReveal: () => void;
  onNext: () => void;
  isRevealed: boolean;
  isRevealing: boolean;
  isAdvancing: boolean;
}

function FreestyleMode({ blindTest, currentRound, getRoundInfo, onReveal, onNext, isRevealed, isAdvancing }: FreestyleModeProps) {
  const [thinkingRemaining, setThinkingRemaining] = useState<number | null>(null);
  const thinkingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasTriggeredReveal = useRef(false);

  const thinkingDuration = blindTest.timerSeconds ?? 10;

  // Phase 1: Start thinking timer when new round begins
  useEffect(() => {
    if (!currentRound) return;

    // Reset state for new round
    hasTriggeredReveal.current = false;

    if (currentRound.isRevealed) {
      // Already revealed (page reload), skip thinking phase
      setThinkingRemaining(null);
      return;
    }

    // Start thinking countdown
    setThinkingRemaining(thinkingDuration);

    thinkingTimerRef.current = setInterval(() => {
      setThinkingRemaining(prev => {
        if (prev === null || prev <= 1) {
          if (thinkingTimerRef.current) {
            clearInterval(thinkingTimerRef.current);
            thinkingTimerRef.current = null;
          }
          // Trigger reveal
          if (!hasTriggeredReveal.current) {
            hasTriggeredReveal.current = true;
            onReveal();
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (thinkingTimerRef.current) {
        clearInterval(thinkingTimerRef.current);
        thinkingTimerRef.current = null;
      }
    };
  }, [currentRound?.roundNumber]);

  // Phase 2: Auto-advance after reveal duration
  useEffect(() => {
    if (!isRevealed || !blindTest.revealDurationSeconds) return;

    revealTimerRef.current = setTimeout(() => {
      onNext();
    }, blindTest.revealDurationSeconds * 1000);

    return () => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
      }
    };
  }, [isRevealed, currentRound?.roundNumber]);

  if (!currentRound) return null;

  const info = getRoundInfo(currentRound);
  const isThinking = thinkingRemaining !== null && !isRevealed;

  return (
    <div className="space-y-6">
      {/* Audio Player */}
      <div className="w-full max-w-lg mx-auto">
        <BlindTestPlayer
          url={currentRound.audioUrl ?? undefined}
          autoPlay
          deezerTrackId={isRevealed ? (info.deezerTrackId ?? undefined) : undefined}
          artist={isRevealed ? info.artist : undefined}
          title={isRevealed ? info.title : undefined}
        />
      </div>

      {/* Phase 1: Thinking - show circular timer */}
      {isThinking && (
        <div className="flex flex-col items-center">
          <div className="relative w-28 h-28 mb-4">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18" cy="18" r="16"
                fill="none" stroke="currentColor"
                className="text-slate-700" strokeWidth="3"
              />
              <circle
                cx="18" cy="18" r="16"
                fill="none" stroke="currentColor"
                className="text-purple-400"
                strokeWidth="3"
                strokeDasharray={`${(thinkingRemaining / thinkingDuration) * 100.5} 100.5`}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-purple-400">
              {thinkingRemaining}
            </span>
          </div>
          <h3 className="text-xl font-bold text-white mb-1">Écoutez et devinez !</h3>
          <p className="text-slate-400 text-sm">La réponse sera révélée dans {thinkingRemaining}s...</p>
        </div>
      )}

      {/* Phase 2: Answer revealed */}
      {isRevealed && (
        <div className="text-center animate-fade-in">
          {info.coverUrl && (
            <img
              src={info.coverUrl}
              alt={info.title}
              className="w-32 h-32 object-cover rounded-lg shadow-lg mx-auto mb-3"
            />
          )}
          <h3 className="text-xl font-bold text-white">{info.title}</h3>
          <p className="text-slate-300">{info.artist}</p>
          {blindTest.revealDurationSeconds && (
            <p className="text-xs text-purple-400 mt-2">
              Passage automatique dans {blindTest.revealDurationSeconds}s...
            </p>
          )}
        </div>
      )}

      {/* Manual next button */}
      <div className="flex justify-center">
        <button
          onClick={onNext}
          disabled={isAdvancing}
          className="px-6 py-3 bg-purple-500 hover:bg-purple-400 text-white rounded-lg font-medium flex items-center gap-2 disabled:opacity-50"
        >
          <ChevronRight className="w-5 h-5" />
          Suivant
        </button>
      </div>
    </div>
  );
}

// ---- SOLO MODE ----
interface SoloModeProps {
  blindTest: BlindTest;
  currentRound: BlindTestRound | undefined;
  getRoundInfo: (round: BlindTestRound) => { title: string; artist: string; coverUrl: string | null; deezerTrackId: number | null };
  onScore: (teamName: string, points: number) => void;
  onNext: () => void;
  onReveal: () => void;
  onUpdateBlindTest: (bt: BlindTest) => void;
  isRevealed: boolean;
  isRevealing: boolean;
  isAdvancing: boolean;
  timerRemaining: number | null;
  autoRevealEnabled: boolean;
  autoAdvanceEnabled: boolean;
  onToggleAutoReveal: () => void;
  onToggleAutoAdvance: () => void;
}

function SoloMode({ blindTest, currentRound, getRoundInfo, onScore, onNext, onReveal, onUpdateBlindTest, isRevealed, isRevealing, isAdvancing, timerRemaining, autoRevealEnabled, autoAdvanceEnabled, onToggleAutoReveal, onToggleAutoAdvance }: SoloModeProps) {
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);
  const [isRemovingRound, setIsRemovingRound] = useState(false);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reset countdown on new round
  useEffect(() => {
    setAutoAdvanceCountdown(null);
    if (autoAdvanceTimerRef.current) {
      clearInterval(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, [currentRound?.roundNumber]);

  // Auto-advance after reveal (when enabled — this is the default)
  useEffect(() => {
    if (!isRevealed || !autoAdvanceEnabled) {
      if (autoAdvanceTimerRef.current) {
        clearInterval(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
      setAutoAdvanceCountdown(null);
      return;
    }

    const seconds = blindTest.autoAdvanceSeconds ?? 6;
    setAutoAdvanceCountdown(seconds);

    autoAdvanceTimerRef.current = setInterval(() => {
      setAutoAdvanceCountdown(prev => {
        if (prev === null || prev <= 1) {
          if (autoAdvanceTimerRef.current) {
            clearInterval(autoAdvanceTimerRef.current);
            autoAdvanceTimerRef.current = null;
          }
          onNext();
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (autoAdvanceTimerRef.current) {
        clearInterval(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, [isRevealed, autoAdvanceEnabled, currentRound?.roundNumber]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearInterval(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const handleRemoveNextRound = async (roundId: number) => {
    if (!confirm('Supprimer cette manche ?')) return;
    try {
      setIsRemovingRound(true);
      const updated = await blindTestApi.removeRound(blindTest.id, roundId);
      onUpdateBlindTest(updated);
    } catch {
      alert('Erreur lors de la suppression');
    } finally {
      setIsRemovingRound(false);
    }
  };

  if (!currentRound) return null;

  const info = getRoundInfo(currentRound);

  // Find the next round
  const nextRound = blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound + 1);
  const nextInfo = nextRound ? getRoundInfo(nextRound) : null;

  return (
    <div className="flex flex-col md:flex-row gap-6">
      {/* Main content */}
      <div className="flex-1 space-y-6 min-w-0">
        {/* Audio Player */}
        <div className="w-full max-w-lg mx-auto">
          <BlindTestPlayer
            url={currentRound.audioUrl ?? undefined}
            autoPlay
            showProgressBar
            deezerTrackId={info.deezerTrackId ?? undefined}
            artist={info.artist}
            title={info.title}
          />
        </div>

        {/* Answer (always visible to the host in solo mode) */}
        <div className="text-center">
          {info.coverUrl && (
            <img
              src={info.coverUrl}
              alt={info.title}
              className="w-32 h-32 object-cover rounded-lg shadow-lg mx-auto mb-3"
            />
          )}
          <h3 className="text-xl font-bold text-white">{info.title}</h3>
          <p className="text-slate-300">{info.artist}</p>
        </div>

        {/* Next track preview (mobile: inline card below answer) */}
        {nextRound && nextInfo && (
          <div className="md:hidden">
            <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-3 flex items-center gap-3">
              {nextInfo.coverUrl && (
                <img
                  src={nextInfo.coverUrl}
                  alt={nextInfo.title}
                  className="w-14 h-14 object-cover rounded-lg flex-shrink-0"
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-500 uppercase font-medium flex items-center gap-1 mb-0.5">
                  <SkipForward className="w-3 h-3" />
                  Suivant
                </p>
                <p className="text-sm font-medium text-white truncate">{nextInfo.title}</p>
                <p className="text-xs text-slate-400 truncate">{nextInfo.artist}</p>
              </div>
              <button
                onClick={() => handleRemoveNextRound(nextRound.id)}
                disabled={isRemovingRound}
                className="flex-shrink-0 p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg border border-red-500/20 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Team scoring grid */}
        <div>
          <p className="text-sm text-slate-400 text-center mb-3">Attribuer des points :</p>
          <ScoringGrid blindTest={blindTest} onScore={onScore} />
        </div>

        {/* Action buttons */}
        <div className="flex flex-col items-center gap-3">
          {/* Auto-reveal countdown text (before reveal) */}
          {!isRevealed && autoRevealEnabled && timerRemaining !== null && timerRemaining > 0 && (
            <p className="text-sm text-amber-400/80">
              Révélation auto dans {timerRemaining}s...
            </p>
          )}

          {/* Before reveal: Reveal button / After reveal: Next round button */}
          {!isRevealed ? (
            <button
              onClick={() => onReveal()}
              disabled={isRevealing}
              className="px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-colors bg-amber-500 hover:bg-amber-400 text-white shadow-amber-500/20 disabled:opacity-50"
            >
              <Eye className="w-5 h-5" />
              {isRevealing ? 'Révélation...' : 'Révéler la réponse'}
            </button>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {autoAdvanceCountdown !== null && (
                <p className="text-sm text-purple-400">
                  Passage auto dans {autoAdvanceCountdown}s...
                </p>
              )}
              <button
                onClick={() => {
                  if (autoAdvanceTimerRef.current) {
                    clearInterval(autoAdvanceTimerRef.current);
                    autoAdvanceTimerRef.current = null;
                  }
                  setAutoAdvanceCountdown(null);
                  onNext();
                }}
                disabled={isAdvancing}
                className="px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-colors bg-purple-600 hover:bg-purple-500 text-white shadow-purple-500/20 disabled:opacity-50"
              >
                <ChevronRight className="w-5 h-5" />
                Manche suivante
              </button>
            </div>
          )}
        </div>

        {/* Auto-settings toggles */}
        <div className="flex flex-wrap gap-2 justify-center mt-2">
          <button
            onClick={onToggleAutoReveal}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              autoRevealEnabled
                ? 'bg-purple-500/20 border-purple-500/30 text-purple-300'
                : 'bg-white/5 border-white/10 text-slate-500'
            }`}
          >
            Révélation auto {autoRevealEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleAutoAdvance}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              autoAdvanceEnabled
                ? 'bg-purple-500/20 border-purple-500/30 text-purple-300'
                : 'bg-white/5 border-white/10 text-slate-500'
            }`}
          >
            Passage auto {autoAdvanceEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Next track preview (desktop: right sidebar) */}
      {nextRound && nextInfo && (
        <div className="w-48 flex-shrink-0 hidden md:block">
          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-3 sticky top-4">
            <p className="text-xs text-slate-500 uppercase font-medium mb-2 flex items-center gap-1.5">
              <SkipForward className="w-3 h-3" />
              Suivant
            </p>
            {nextInfo.coverUrl && (
              <img
                src={nextInfo.coverUrl}
                alt={nextInfo.title}
                className="w-full aspect-square object-cover rounded-lg mb-2"
              />
            )}
            <p className="text-sm font-medium text-white truncate">{nextInfo.title}</p>
            <p className="text-xs text-slate-400 truncate mb-3">{nextInfo.artist}</p>
            <button
              onClick={() => handleRemoveNextRound(nextRound.id)}
              disabled={isRemovingRound}
              className="w-full px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 border border-red-500/20 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              {isRemovingRound ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- SHARED MODE ----
interface SharedModeProps {
  blindTest: BlindTest;
  currentRound: BlindTestRound | undefined;
  getRoundInfo: (round: BlindTestRound) => { title: string; artist: string; coverUrl: string | null; deezerTrackId: number | null };
  onReveal: () => void;
  onScore: (teamName: string, points: number) => void;
  onNext: () => void;
  isRevealed: boolean;
  isRevealing: boolean;
  isAdvancing: boolean;
  timerRemaining: number | null;
  autoRevealEnabled: boolean;
  autoAdvanceEnabled: boolean;
  autoAdvanceCountdown: number | null;
  onToggleAutoReveal: () => void;
  onToggleAutoAdvance: () => void;
}

function SharedMode({
  blindTest, currentRound, getRoundInfo,
  onReveal, onScore, onNext,
  isRevealed, isRevealing, isAdvancing,
  timerRemaining,
  autoRevealEnabled, autoAdvanceEnabled, autoAdvanceCountdown,
  onToggleAutoReveal, onToggleAutoAdvance,
}: SharedModeProps) {
  if (!currentRound) return null;

  const info = getRoundInfo(currentRound);

  return (
    <div className="space-y-6">
      {/* Audio player - ALWAYS mounted so music continues during reveal */}
      <div className="w-full max-w-md mx-auto">
        <BlindTestPlayer
          url={currentRound.audioUrl ?? undefined}
          autoPlay
          deezerTrackId={isRevealed ? (info.deezerTrackId ?? undefined) : undefined}
          artist={isRevealed ? info.artist : undefined}
          title={isRevealed ? info.title : undefined}
        />
      </div>

      {/* Pre-reveal: mystery mode */}
      {!isRevealed && (
        <div className="flex flex-col items-center">
          <div className="w-28 h-28 bg-white/5 backdrop-blur rounded-full flex items-center justify-center mb-4 animate-pulse border border-white/10">
            <Music className="w-14 h-14 text-slate-500" />
          </div>

          <h3 className="text-2xl font-bold text-white mb-2">Écoutez attentivement !</h3>
          <p className="text-slate-400 mb-2">Quel est ce morceau ?</p>

          {/* Auto-reveal countdown text */}
          {autoRevealEnabled && timerRemaining !== null && timerRemaining > 0 && (
            <p className="text-sm text-amber-400/80 mb-4">
              Révélation auto dans {timerRemaining}s...
            </p>
          )}
        </div>
      )}

      {/* Before reveal: Reveal button / After reveal: answer + scoring + next */}
      {!isRevealed ? (
        <div className="flex justify-center">
          <button
            onClick={onReveal}
            disabled={isRevealing}
            className="px-8 py-4 rounded-xl flex items-center gap-2 font-bold text-lg shadow-lg transition-colors bg-amber-500 hover:bg-amber-400 text-white shadow-amber-500/20 disabled:opacity-50"
          >
            <Eye className="w-6 h-6" />
            {isRevealing ? 'Révélation...' : 'Révéler la réponse'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {/* Answer display */}
          {info.coverUrl && (
            <img
              src={info.coverUrl}
              alt={info.title}
              className="w-40 h-40 object-cover rounded-lg shadow-lg mb-4"
            />
          )}
          <h3 className="text-2xl font-bold text-white mb-1">{info.title}</h3>
          <p className="text-lg text-slate-300 mb-6">{info.artist}</p>

          {/* Team scoring grid */}
          <div className="w-full">
            <p className="text-sm text-slate-400 text-center mb-3">Quelle équipe a trouvé ?</p>
            <ScoringGrid blindTest={blindTest} onScore={onScore} />
          </div>

          {/* Auto-advance countdown + manual next */}
          <div className="flex flex-col items-center gap-2 mt-4">
            {autoAdvanceCountdown !== null && (
              <p className="text-sm text-purple-400">
                Passage auto dans {autoAdvanceCountdown}s...
              </p>
            )}
            <button
              onClick={onNext}
              disabled={isAdvancing}
              className="px-6 py-3 bg-purple-500 hover:bg-purple-400 text-white rounded-lg font-medium flex items-center gap-2 disabled:opacity-50"
            >
              <ChevronRight className="w-5 h-5" />
              Manche suivante
            </button>
          </div>
        </div>
      )}

      {/* Auto-settings toggles */}
      <div className="flex flex-wrap gap-2 justify-center mt-4">
        <button
          onClick={onToggleAutoReveal}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            autoRevealEnabled
              ? 'bg-purple-500/20 border-purple-500/30 text-purple-300'
              : 'bg-white/5 border-white/10 text-slate-500'
          }`}
        >
          Révélation auto {autoRevealEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          onClick={onToggleAutoAdvance}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            autoAdvanceEnabled
              ? 'bg-purple-500/20 border-purple-500/30 text-purple-300'
              : 'bg-white/5 border-white/10 text-slate-500'
          }`}
        >
          Passage auto {autoAdvanceEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
