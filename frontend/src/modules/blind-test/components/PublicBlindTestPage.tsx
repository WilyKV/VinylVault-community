import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams } from 'react-router';
import { Trophy, Music, Users, AlertCircle, Disc3, Headphones, Star, Crown, Download, QrCode, X, Lock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { blindTestApi } from '@/modules/blind-test/api/blindTestApi';
import { generateBlindTestPDF } from '@/modules/blind-test/utils/blindTestPdfExport';
import type { BlindTest, BlindTestRound, BlindTestPlayer } from '@/shared/types/blindTest';

// Helper to get player name from either string or object format
function getPlayerName(player: string | BlindTestPlayer): string {
  return typeof player === 'string' ? player : player.name;
}

function isQrPlayer(player: string | BlindTestPlayer): boolean {
  return typeof player === 'object' && player.joinedViaQr;
}

const REACTION_EMOJIS = ['🎉', '🔥', '😂', '🤔', '👏', '❤️', '🎵', '👀'];

const SOLO_TIMER_DURATION = 25;

// Floating music particles for background ambiance
function FloatingParticles() {
  const particles = useMemo(() =>
    Array.from({ length: 16 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 8}s`,
      duration: `${8 + Math.random() * 12}s`,
      size: 8 + Math.random() * 14,
      symbol: ['♪', '♫', '♬', '♩'][i % 4],
    })), []);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {particles.map(p => (
        <span
          key={p.id}
          className="absolute text-purple-400/15 animate-float-particle"
          style={{
            left: p.left,
            bottom: '-20px',
            fontSize: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        >
          {p.symbol}
        </span>
      ))}
    </div>
  );
}

// Confetti for finished state
function Confetti() {
  const pieces = useMemo(() =>
    Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      color: ['#f59e0b', '#a855f7', '#ec4899', '#10b981', '#3b82f6', '#f97316'][i % 6],
      delay: `${Math.random() * 3}s`,
      duration: `${2.5 + Math.random() * 2}s`,
      size: Math.random() > 0.5 ? 'w-2 h-3' : 'w-3 h-2',
      rotate: Math.random() * 360,
    })), []);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-10">
      {pieces.map(p => (
        <div
          key={p.id}
          className={`confetti-piece rounded-sm ${p.size}`}
          style={{
            left: p.left,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

// Equalizer bars animation
function EqualizerBars({ active }: { active: boolean }) {
  return (
    <div className="flex items-end gap-[3px] h-8">
      {[0, 1, 2, 3, 4].map(i => (
        <div
          key={i}
          className={`w-[3px] rounded-full transition-all duration-300 ${
            active ? 'bg-gradient-to-t from-purple-500 to-amber-400 animate-equalizer-bar' : 'bg-slate-600 h-1'
          }`}
          style={active ? {
            animationDelay: `${i * 0.15}s`,
            animationDuration: `${0.6 + i * 0.1}s`,
          } : {}}
        />
      ))}
    </div>
  );
}

// Circular progress timer — responsive sizes via props
function CircularTimer({ value, max, size = 120, strokeWidth = 5 }: {
  value: number; max: number; size?: number; strokeWidth?: number;
}) {
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = (value / max) * circumference;
  const isLow = value <= 5 && value > 0;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        {/* Track */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="currentColor"
          className="text-white/5"
          strokeWidth={strokeWidth}
        />
        {/* Glow behind progress */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="currentColor"
          className={isLow ? 'text-red-500/30' : 'text-amber-400/30'}
          strokeWidth={strokeWidth + 6}
          strokeDasharray={`${progress} ${circumference}`}
          strokeLinecap="round"
          style={{ filter: 'blur(4px)' }}
        />
        {/* Progress */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="url(#timerGradient)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${progress} ${circumference}`}
          strokeLinecap="round"
          className="transition-all duration-300"
        />
        <defs>
          <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLow ? '#ef4444' : '#f59e0b'} />
            <stop offset="100%" stopColor={isLow ? '#dc2626' : '#a855f7'} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-black tabular-nums ${
          isLow ? 'text-red-400 animate-timer-tick' : 'text-white'
        }`} style={{ fontSize: size > 150 ? '3.75rem' : '2.25rem' }}>
          {value}
        </span>
        <span className="text-[10px] uppercase tracking-widest text-slate-500 mt-0.5">sec</span>
      </div>
    </div>
  );
}

// Medal/rank component
function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
        <Crown className="w-5 h-5 text-white" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-300 to-slate-500 flex items-center justify-center shadow-lg shadow-slate-400/20">
        <span className="text-sm font-bold text-white">2</span>
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-700 flex items-center justify-center shadow-lg shadow-orange-500/20">
        <span className="text-sm font-bold text-white">3</span>
      </div>
    );
  }
  return (
    <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
      <span className="text-sm font-medium text-slate-400">{rank}</span>
    </div>
  );
}

export function PublicBlindTestPage() {
  const { token } = useParams<{ token: string }>();
  const [blindTest, setBlindTest] = useState<BlindTest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localTimer, setLocalTimer] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRoundRef = useRef<number>(0);

  // Solo mode: timestamp-based local timer
  const soloLastRoundRef = useRef<number>(0);
  const soloStartTimeRef = useRef<number | null>(null);
  const [soloTimer, setSoloTimer] = useState<number | null>(null);
  const [soloShowAnswer, setSoloShowAnswer] = useState(false);

  // QR code modal
  const [qrTeam, setQrTeam] = useState<string | null>(null);

  // QR player identity (from localStorage)
  const [myIdentity, setMyIdentity] = useState<{ playerName: string; teamName: string } | null>(null);

  // Guess state for current round
  const [foundTitle, setFoundTitle] = useState(false);
  const [foundArtist, setFoundArtist] = useState(false);
  const guessRoundRef = useRef<number>(0);

  // Floating reactions
  const [floatingReactions, setFloatingReactions] = useState<Array<{ id: number; emoji: string; left: string }>>([]);
  const reactionCountRef = useRef<number>(0);
  const prevReactionsLenRef = useRef<number>(0);

  // Browser notifications
  const prevRevealedRef = useRef<boolean>(false);
  const prevFinishedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!token) return;

    const load = async () => {
      try {
        const data = await blindTestApi.getPublic(token);
        setBlindTest(data);
        setError(null);
      } catch {
        setError('Blind test introuvable ou lien invalide');
      } finally {
        setIsLoading(false);
      }
    };

    load();

    // Load QR player identity from localStorage
    const stored = localStorage.getItem(`blindtest_${token}_player`);
    if (stored) {
      try {
        setMyIdentity(JSON.parse(stored));
      } catch { /* ignore */ }
    }

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Poll every 3 seconds
    pollRef.current = setInterval(async () => {
      try {
        const data = await blindTestApi.getPublic(token);
        setBlindTest(data);
      } catch {
        // Silently fail polls
      }
    }, 3000);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, [token]);

  // Browser notifications on state changes
  useEffect(() => {
    if (!blindTest || !('Notification' in window) || Notification.permission !== 'granted') return;

    const currentRound = blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound);
    const isRevealed = currentRound?.isRevealed ?? false;
    const isFinished = blindTest.status === 'finished';

    if (isRevealed && !prevRevealedRef.current) {
      const info = currentRound ? getRoundInfoStatic(currentRound) : null;
      new Notification('Reponse revelee !', {
        body: info ? `${info.title} - ${info.artist}` : 'Decouvrez la reponse !',
        icon: '/icon-192.png',
      });
    }

    if (isFinished && !prevFinishedRef.current) {
      const ranking = Object.entries(blindTest.scores).sort(([, a], [, b]) => b - a);
      new Notification('Blind Test termine !', {
        body: ranking.length > 0 ? `Vainqueur : ${ranking[0][0]} (${ranking[0][1]} pts)` : 'Le blind test est termine !',
        icon: '/icon-192.png',
      });
    }

    prevRevealedRef.current = isRevealed;
    prevFinishedRef.current = isFinished;
  }, [blindTest?.rounds, blindTest?.currentRound, blindTest?.status]);

  // Local timer countdown for shared mode (visual only — host controls the reveal)
  useEffect(() => {
    if (!blindTest || blindTest.gameMode !== 'shared' || !blindTest.timerSeconds) return;

    const currentRound = blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound);
    if (!currentRound) return;

    // Round was revealed — stop timer
    if (currentRound.isRevealed) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setLocalTimer(null);
      return;
    }

    // New unrevealed round detected — start countdown
    if (blindTest.currentRound !== lastRoundRef.current) {
      lastRoundRef.current = blindTest.currentRound;

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      setLocalTimer(blindTest.timerSeconds);
      timerRef.current = setInterval(() => {
        setLocalTimer(prev => {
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
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [blindTest?.currentRound, blindTest?.gameMode, blindTest?.timerSeconds, blindTest?.rounds]);

  // Solo mode: detect new rounds → start local countdown timer
  useEffect(() => {
    if (!blindTest || blindTest.gameMode !== 'solo') return;

    if (blindTest.currentRound !== soloLastRoundRef.current) {
      soloLastRoundRef.current = blindTest.currentRound;

      // Reset for new round
      soloStartTimeRef.current = Date.now();
      setSoloShowAnswer(false);
      setSoloTimer(blindTest.timerSeconds ?? SOLO_TIMER_DURATION);
    }
  }, [blindTest?.currentRound, blindTest?.gameMode]);

  // Solo mode: detect when host reveals (isRevealed goes true)
  useEffect(() => {
    if (!blindTest || blindTest.gameMode !== 'solo') return;

    const currentRound = blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound);
    if (!currentRound) return;

    // Host just revealed and we haven't processed it yet
    if (currentRound.isRevealed && !soloShowAnswer) {
      soloStartTimeRef.current = null;
      setSoloShowAnswer(true);
      setSoloTimer(null);
    }
  }, [blindTest?.rounds, blindTest?.currentRound, blindTest?.gameMode, soloShowAnswer]);

  // Solo mode: single tick interval (timestamp-based, visual only — host controls the reveal)
  useEffect(() => {
    const tick = setInterval(() => {
      // Countdown before host reveals
      if (soloStartTimeRef.current && blindTest) {
        const timerDuration = blindTest.timerSeconds ?? SOLO_TIMER_DURATION;
        const elapsed = Math.floor((Date.now() - soloStartTimeRef.current) / 1000);
        const remaining = Math.max(0, timerDuration - elapsed);
        setSoloTimer(remaining);
      }
    }, 250);

    return () => clearInterval(tick);
  }, [token, blindTest?.currentRound]);

  // Reset guess state on new round
  useEffect(() => {
    if (!blindTest) return;
    if (blindTest.currentRound !== guessRoundRef.current) {
      guessRoundRef.current = blindTest.currentRound;
      setFoundTitle(false);
      setFoundArtist(false);

      // Check if we already submitted guesses for this round
      if (myIdentity) {
        const key = `${myIdentity.teamName}::${myIdentity.playerName}`;
        const roundKey = String(blindTest.currentRound);
        const existing = blindTest.playerGuesses?.[roundKey]?.[key];
        if (existing) {
          setFoundTitle(existing.foundTitle);
          setFoundArtist(existing.foundArtist);
        }
      }
    }
  }, [blindTest?.currentRound, myIdentity]);

  // Floating reactions effect
  useEffect(() => {
    if (!blindTest?.reactions) return;
    const newLen = blindTest.reactions.length;
    if (newLen > prevReactionsLenRef.current) {
      const newReactions = blindTest.reactions.slice(prevReactionsLenRef.current);
      newReactions.forEach((r) => {
        const id = ++reactionCountRef.current;
        setFloatingReactions(prev => [...prev, { id, emoji: r.emoji, left: `${20 + Math.random() * 60}%` }]);
        setTimeout(() => {
          setFloatingReactions(prev => prev.filter(fr => fr.id !== id));
        }, 2000);
      });
    }
    prevReactionsLenRef.current = newLen;
  }, [blindTest?.reactions?.length]);

  // Guess submission handler
  const handleGuessChange = useCallback(async (title: boolean, artist: boolean) => {
    if (!token || !myIdentity) return;
    try {
      await blindTestApi.submitGuessPublic(token, {
        teamName: myIdentity.teamName,
        playerName: myIdentity.playerName,
        foundTitle: title,
        foundArtist: artist,
      });
    } catch { /* silently fail */ }
  }, [token, myIdentity]);

  // Reaction handler
  const handleReaction = useCallback(async (emoji: string) => {
    if (!token || !myIdentity) return;
    try {
      await blindTestApi.sendReactionPublic(token, {
        teamName: myIdentity.teamName,
        playerName: myIdentity.playerName,
        emoji,
      });
    } catch { /* silently fail */ }
  }, [token, myIdentity]);

  // --- Loading state ---
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#1a0a2e] to-[#0a0a1a] flex flex-col items-center justify-center gap-6">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin" />
          <Headphones className="w-6 h-6 text-purple-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <p className="text-slate-300 text-sm animate-pulse">Chargement du blind test...</p>
      </div>
    );
  }

  // --- Error state ---
  if (error || !blindTest) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#1a0a2e] to-[#0a0a1a] flex items-center justify-center p-4">
        <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-10 max-w-md w-full text-center border border-white/[0.12] shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">Lien invalide</h1>
          <p className="text-slate-300 leading-relaxed">{error || 'Ce blind test n\'existe pas ou a expire.'}</p>
        </div>
      </div>
    );
  }

  const currentRound = blindTest.rounds.find(r => r.roundNumber === blindTest.currentRound);
  const isFinished = blindTest.status === 'finished';
  const isCreated = blindTest.status === 'created';
  const isFreestyle = blindTest.gameMode === 'freestyle';
  const isSolo = blindTest.gameMode === 'solo';

  const getRoundInfo = (round: BlindTestRound) => {
    if (round.vinyl) {
      return { title: round.trackTitle || round.vinyl.title, artist: round.trackArtist || round.vinyl.artist, coverUrl: round.vinyl.coverUrl ?? null };
    }
    return {
      title: round.externalTitle || 'Inconnu',
      artist: round.externalArtist || 'Inconnu',
      coverUrl: round.externalCoverUrl ?? null,
    };
  };

  const ranking = Object.entries(blindTest.scores)
    .sort(([, a], [, b]) => b - a)
    .map(([team, score], index) => ({ team, score, rank: index + 1 }));

  const maxScore = ranking.length > 0 ? Math.max(ranking[0]?.score || 1, 1) : 1;

  const renderRevealedAnswer = (round: BlindTestRound) => {
    const info = getRoundInfo(round);
    return (
      <div className="animate-reveal-bounce text-center">
        {info.coverUrl ? (
          <div className="relative inline-block mb-5">
            {/* Glow behind cover */}
            <div
              className="absolute inset-0 rounded-2xl blur-2xl opacity-50 scale-110"
              style={{
                backgroundImage: `url(${info.coverUrl})`,
                backgroundSize: 'cover',
              }}
            />
            <img
              src={info.coverUrl}
              alt={info.title}
              className="relative w-40 h-40 lg:w-56 lg:h-56 object-cover rounded-2xl shadow-2xl ring-2 ring-white/20"
            />
          </div>
        ) : (
          <div className="w-40 h-40 lg:w-56 lg:h-56 rounded-2xl bg-gradient-to-br from-purple-600 to-amber-600 flex items-center justify-center mx-auto mb-5 shadow-2xl">
            <Disc3 className="w-14 h-14 lg:w-20 lg:h-20 text-white" />
          </div>
        )}
        <h3 className="text-2xl lg:text-3xl font-bold text-white mb-1">{info.title}</h3>
        <p className="text-purple-300 font-medium text-lg">{info.artist}</p>
      </div>
    );
  };

  // Determine what to show for the current round in solo mode
  const renderSoloRound = () => {
    if (!currentRound) return null;

    if (soloShowAnswer) {
      return renderRevealedAnswer(currentRound);
    }

    // Waiting for host to reveal (with countdown timer)
    return (
      <div className="text-center py-4">
        {soloTimer !== null && soloTimer > 0 ? (
          <>
            <div className="mb-5">
              <div className="hidden lg:block">
                <CircularTimer value={soloTimer} max={blindTest.timerSeconds ?? SOLO_TIMER_DURATION} size={180} strokeWidth={6} />
              </div>
              <div className="lg:hidden">
                <CircularTimer value={soloTimer} max={blindTest.timerSeconds ?? SOLO_TIMER_DURATION} />
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 mb-2">
              <EqualizerBars active />
              <p className="text-white font-semibold text-lg lg:text-xl">Ecoutez bien...</p>
              <EqualizerBars active />
            </div>
            <p className="text-slate-400 text-sm">Le titre sera bientot revele</p>
          </>
        ) : (
          <>
            <div className="w-20 h-20 lg:w-28 lg:h-28 rounded-full bg-gradient-to-br from-purple-500/20 to-amber-500/20 flex items-center justify-center mx-auto mb-5 animate-glow-pulse border border-white/10">
              <Music className="w-10 h-10 lg:w-14 lg:h-14 text-purple-400 animate-pulse" />
            </div>
            <p className="text-slate-300 font-medium">En attente de la revelation...</p>
          </>
        )}
      </div>
    );
  };

  // Scores panel (shared between mobile and desktop)
  const renderScoresPanel = () => {
    if (isFreestyle || ranking.length === 0) return null;
    return (
      <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-5 border border-white/[0.12] shadow-xl shadow-purple-950/20">
        <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          Classement
        </h2>
        <div className="space-y-3">
          {ranking.map((entry) => (
            <div
              key={entry.team}
              className={`relative rounded-xl p-3 transition-all duration-300 ${
                entry.rank === 1 ? 'bg-amber-500/[0.1] border border-amber-500/25' : 'bg-white/[0.03] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <RankBadge rank={entry.rank} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-semibold truncate flex items-center gap-1 ${entry.rank === 1 ? 'text-amber-200' : 'text-white'}`}>
                      {entry.team}
                      {(() => {
                        const teamPlayers = blindTest.players[entry.team] || [];
                        const maxP = blindTest.teamSettings?.[entry.team]?.maxPlayers;
                        const locked = blindTest.teamSettings?.[entry.team]?.locked;
                        return (
                          <>
                            {maxP && <span className="text-[10px] text-slate-400 font-normal">({teamPlayers.length}/{maxP})</span>}
                            {locked && <Lock className="w-3 h-3 text-slate-500" />}
                          </>
                        );
                      })()}
                    </span>
                    <span className={`text-lg font-black tabular-nums ml-3 ${
                      entry.rank === 1 ? 'text-gradient-gold' : 'text-purple-400'
                    }`}>
                      {entry.score}
                    </span>
                  </div>
                  {/* Score bar */}
                  <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full animate-score-fill ${
                        entry.rank === 1
                          ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                          : entry.rank === 2
                            ? 'bg-gradient-to-r from-slate-400 to-slate-300'
                            : 'bg-gradient-to-r from-purple-600 to-purple-400'
                      }`}
                      style={{ width: `${(entry.score / maxScore) * 100}%` }}
                    />
                  </div>
                  {(blindTest.players[entry.team] || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(blindTest.players[entry.team] || []).map((player, pIdx) => {
                        const name = getPlayerName(player);
                        const qr = isQrPlayer(player);
                        // Check if this player has guesses for current round
                        const guessKey = `${entry.team}::${name}`;
                        const roundKey = String(blindTest.currentRound);
                        const guess = blindTest.playerGuesses?.[roundKey]?.[guessKey];
                        const guessScore = guess ? (guess.foundTitle ? 0.5 : 0) + (guess.foundArtist ? 0.5 : 0) : 0;

                        return (
                          <span
                            key={pIdx}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                              qr
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            }`}
                          >
                            {qr && <span className="text-[8px]">QR</span>}
                            {name}
                            {guessScore > 0 && (
                              <span className="text-amber-400 font-bold">+{guessScore}</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                {/* QR code button */}
                {!isFinished && (
                  <button
                    onClick={() => setQrTeam(entry.team)}
                    className="shrink-0 p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                    title={`QR code pour rejoindre ${entry.team}`}
                  >
                    <QrCode className="w-4 h-4 text-slate-400" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Current round panel (shared between mobile and desktop)
  const renderCurrentRoundPanel = () => {
    if (isFinished || !currentRound) return null;
    return (
      <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-6 border border-white/[0.12] shadow-xl shadow-purple-950/20">
        <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-5 flex items-center gap-2">
          <Music className="w-3.5 h-3.5" />
          Manche {blindTest.currentRound}
        </h2>

        {isSolo ? (
          renderSoloRound()
        ) : currentRound.isRevealed ? (
          renderRevealedAnswer(currentRound)
        ) : (
          <div className="text-center py-4">
            {/* Timer countdown for shared mode */}
            {localTimer !== null && localTimer > 0 && blindTest.timerSeconds ? (
              <>
                <div className="mb-5">
                  <div className="hidden lg:block">
                    <CircularTimer value={localTimer} max={blindTest.timerSeconds} size={180} strokeWidth={6} />
                  </div>
                  <div className="lg:hidden">
                    <CircularTimer value={localTimer} max={blindTest.timerSeconds} />
                  </div>
                </div>
                <div className="flex items-center justify-center gap-3 mb-2">
                  <EqualizerBars active />
                  <p className="text-white font-semibold text-lg lg:text-xl">Ecoutez bien...</p>
                  <EqualizerBars active />
                </div>
                <p className="text-slate-400 text-sm">Le titre sera bientot revele</p>
              </>
            ) : (
              <>
                <div className="w-20 h-20 lg:w-28 lg:h-28 rounded-full bg-gradient-to-br from-purple-500/20 to-amber-500/20 flex items-center justify-center mx-auto mb-5 animate-glow-pulse border border-white/10">
                  <Music className="w-10 h-10 lg:w-14 lg:h-14 text-purple-400 animate-pulse" />
                </div>
                <p className="text-slate-300 font-medium">En attente de la revelation...</p>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#1a0a2e] to-[#0a0a1a] relative overflow-hidden">
      <FloatingParticles />
      {isFinished && <Confetti />}

      {/* Floating reactions */}
      {floatingReactions.map(r => (
        <div
          key={r.id}
          className="fixed z-50 text-4xl pointer-events-none animate-float-up"
          style={{ left: r.left, bottom: '20%' }}
        >
          {r.emoji}
        </div>
      ))}

      {/* Ambient background glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 w-[400px] h-[400px] bg-amber-600/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="fixed top-1/3 left-0 w-[300px] h-[300px] bg-indigo-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* QR Code modal */}
      {qrTeam && token && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setQrTeam(null)}>
          <div className="bg-[#1a1a35] rounded-2xl p-8 max-w-sm w-full text-center border border-white/[0.12] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-white">Rejoindre {qrTeam}</h3>
              <button onClick={() => setQrTeam(null)} className="p-1 rounded-lg hover:bg-white/10 transition-colors">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="bg-white rounded-xl p-4 inline-block mb-4">
              <QRCodeSVG
                value={`${window.location.origin}/blind-test/${token}/join?team=${encodeURIComponent(qrTeam)}`}
                size={200}
                level="M"
              />
            </div>
            <p className="text-slate-300 text-sm">
              Scannez ce QR code pour rejoindre l'equipe <strong className="text-white">{qrTeam}</strong>
            </p>
          </div>
        </div>
      )}

      <div className="relative z-10 p-4 pb-8">
        {/* Mobile: single column / Desktop: 2-column grid */}
        <div className="max-w-lg lg:max-w-5xl mx-auto">

          {/* Header — always full width */}
          <div className="relative bg-white/[0.06] backdrop-blur-xl rounded-2xl p-6 border border-white/[0.12] mb-5 overflow-hidden shadow-xl shadow-purple-950/20">
            {/* Shimmer accent line */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-purple-500 to-transparent animate-shimmer" />

            <div className="flex items-start gap-4">
              <div className="p-3 bg-gradient-to-br from-purple-500/20 to-purple-600/10 rounded-xl border border-purple-500/20 shrink-0">
                <Headphones className="w-6 h-6 text-purple-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight truncate">
                  {blindTest.name}
                </h1>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="text-sm text-slate-300">
                    {isFinished ? 'Termine' : `Manche ${blindTest.currentRound} / ${blindTest.totalRounds}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Progress bar */}
            {!isFinished && (
              <div className="mt-4">
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-amber-500 rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${(blindTest.currentRound / blindTest.totalRounds) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Live indicator */}
            {!isFinished && (
              <div className="flex items-center gap-2 mt-3">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider">En direct</span>
              </div>
            )}
          </div>

          {/* Lobby: waiting for host to start */}
          {isCreated && (
            <div className="space-y-5">
              <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-8 border border-white/[0.12] text-center shadow-xl shadow-purple-950/20">
                <Disc3 className="w-20 h-20 text-purple-400 mx-auto mb-4 animate-spin" style={{ animationDuration: '3s' }} />
                <h2 className="text-2xl font-bold text-white mb-2">{blindTest.name}</h2>
                <div className="flex items-center justify-center gap-3 text-sm text-slate-400 mb-4">
                  <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-300">
                    {isSolo ? 'Solo' : isFreestyle ? 'Freestyle' : 'Partagé'}
                  </span>
                  <span>{blindTest.totalRounds} manches</span>
                  {blindTest.timerSeconds && <span>{blindTest.timerSeconds}s par manche</span>}
                </div>
                <div className="flex items-center justify-center gap-2 text-amber-400">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                  </span>
                  <span className="text-sm font-medium">En attente du lancement par l'hôte...</span>
                </div>
              </div>

              {/* Team cards grid */}
              {blindTest.teams.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {blindTest.teams.map(team => {
                    const players = blindTest.players[team] || [];
                    const maxP = blindTest.teamSettings?.[team]?.maxPlayers;
                    const locked = blindTest.teamSettings?.[team]?.locked;

                    return (
                      <div key={team} className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-5 border border-white/[0.12] shadow-xl shadow-purple-950/20">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-lg font-bold text-white flex items-center gap-2">
                            {team}
                            {locked && <Lock className="w-4 h-4 text-slate-500" />}
                          </h3>
                          <span className="text-sm text-slate-400">
                            {players.length}{maxP ? `/${maxP}` : ''} joueur{players.length !== 1 ? 's' : ''}
                          </span>
                        </div>

                        {/* QR code */}
                        {token && (
                          <div className="bg-white rounded-xl p-3 mb-3 flex justify-center">
                            <QRCodeSVG
                              value={`${window.location.origin}/blind-test/${token}/join?team=${encodeURIComponent(team)}`}
                              size={140}
                              level="M"
                            />
                          </div>
                        )}

                        {/* Players list */}
                        {players.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {players.map((player, pIdx) => {
                              const name = getPlayerName(player);
                              const qr = isQrPlayer(player);
                              return (
                                <span
                                  key={pIdx}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                                    qr
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  }`}
                                >
                                  {qr && <span className="text-[8px]">QR</span>}
                                  {name}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-slate-500 text-sm text-center">Scannez pour rejoindre</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Pause overlay */}
          {blindTest.isPaused && !isFinished && !isCreated && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
              <div className="text-center">
                <div className="w-28 h-28 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-6 animate-pulse">
                  <svg className="w-14 h-14 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                </div>
                <h2 className="text-3xl lg:text-4xl font-bold text-white mb-3">Partie en pause</h2>
                {blindTest.pausedAt && (
                  <PublicPauseTimer pausedAt={blindTest.pausedAt} />
                )}
                <p className="text-slate-400 mt-4 text-sm">En attente de la reprise par l'hôte...</p>
              </div>
            </div>
          )}

          {/* Desktop: 2-column grid / Mobile: stacked */}
          {!isFinished && !isCreated ? (
            <div className="lg:grid lg:grid-cols-5 lg:gap-5 space-y-5 lg:space-y-0">
              {/* Left column: current round + QR player UI (3/5 width) */}
              <div className="lg:col-span-3 space-y-5">
                {renderCurrentRoundPanel()}

                {/* QR Player: Guess checkboxes */}
                {myIdentity && currentRound && !currentRound.isRevealed && blindTest.status === 'in_progress' && (
                  <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-5 border border-white/[0.12] shadow-xl shadow-purple-950/20">
                    <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-3">
                      Avez-vous trouve ?
                    </h3>
                    <div className="flex flex-col gap-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={foundTitle}
                          onChange={(e) => {
                            setFoundTitle(e.target.checked);
                            handleGuessChange(e.target.checked, foundArtist);
                          }}
                          className="w-5 h-5 rounded border-white/20 bg-white/5 text-amber-500 focus:ring-amber-500/50"
                        />
                        <span className="text-white font-medium">Titre trouve</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={foundArtist}
                          onChange={(e) => {
                            setFoundArtist(e.target.checked);
                            handleGuessChange(foundTitle, e.target.checked);
                          }}
                          className="w-5 h-5 rounded border-white/20 bg-white/5 text-amber-500 focus:ring-amber-500/50"
                        />
                        <span className="text-white font-medium">Artiste trouve</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* QR Player: Reaction bar */}
                {myIdentity && blindTest.status === 'in_progress' && (
                  <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-4 border border-white/[0.12] shadow-xl shadow-purple-950/20">
                    <div className="flex flex-wrap gap-2 justify-center">
                      {REACTION_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          onClick={() => handleReaction(emoji)}
                          className="text-2xl hover:scale-125 active:scale-90 transition-transform p-1"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* History card: last 3 revealed tracks */}
                {(() => {
                  const revealedRounds = blindTest.rounds
                    .filter(r => r.isRevealed && r.roundNumber < blindTest.currentRound)
                    .sort((a, b) => b.roundNumber - a.roundNumber)
                    .slice(0, 3);

                  if (revealedRounds.length === 0) return null;

                  return (
                    <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-5 border border-white/[0.12] shadow-xl shadow-purple-950/20">
                      <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-3">
                        Derniers morceaux
                      </h3>
                      <div className="space-y-2">
                        {revealedRounds.map(round => {
                          const info = getRoundInfo(round);
                          return (
                            <div key={round.id} className="flex items-center gap-3">
                              {info.coverUrl ? (
                                <img src={info.coverUrl} alt={info.title} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                                  <Disc3 className="w-5 h-5 text-purple-400" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{info.title}</p>
                                <p className="text-xs text-slate-400 truncate">{info.artist}</p>
                              </div>
                              <span className="text-[10px] text-slate-500 shrink-0">#{round.roundNumber}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
              {/* Right column: scores (2/5 width) */}
              <div className="lg:col-span-2">
                {renderScoresPanel()}
              </div>
            </div>
          ) : (
            <>
              {/* Finished state — centered dramatic */}
              <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-8 lg:p-12 border border-white/[0.12] text-center shadow-xl shadow-purple-950/20 animate-reveal-bounce">
                {/* Trophy with glow */}
                <div className="relative inline-block mb-6">
                  <div className="absolute inset-0 bg-amber-500/30 rounded-full blur-3xl scale-[2]" />
                  <div className="relative w-24 h-24 lg:w-32 lg:h-32 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-2xl shadow-amber-500/40">
                    <Trophy className="w-12 h-12 lg:w-16 lg:h-16 text-white" />
                  </div>
                </div>

                {!isFreestyle && ranking[0] && (
                  <>
                    <div className="flex items-center justify-center gap-2 mb-3">
                      <Star className="w-5 h-5 text-amber-400" />
                      <span className="text-sm font-semibold text-amber-400 uppercase tracking-wider">Vainqueur</span>
                      <Star className="w-5 h-5 text-amber-400" />
                    </div>
                    <h2 className="text-4xl lg:text-5xl font-black text-white mb-3">
                      {ranking[0].team}
                    </h2>
                    <p className="text-gradient-gold text-3xl lg:text-4xl font-bold mb-4">
                      {ranking[0].score} point{ranking[0].score > 1 ? 's' : ''}
                    </p>
                  </>
                )}

                {isFreestyle && (
                  <>
                    <h2 className="text-3xl lg:text-4xl font-bold text-white mb-3">Blind Test termine !</h2>
                    <p className="text-slate-300 text-lg">
                      {blindTest.currentRound} manche{blindTest.currentRound > 1 ? 's' : ''} jouee{blindTest.currentRound > 1 ? 's' : ''}
                      {blindTest.currentRound < blindTest.totalRounds && ` / ${blindTest.totalRounds}`}
                    </p>
                  </>
                )}

                {!isFreestyle && !ranking[0] && (
                  <h2 className="text-3xl lg:text-4xl font-bold text-white mb-2">Blind Test termine !</h2>
                )}
              </div>

              {/* Scores below finished state */}
              {!isFreestyle && ranking.length > 0 && (
                <div className="mt-5 max-w-2xl mx-auto">
                  {renderScoresPanel()}
                </div>
              )}

              {/* Individual player stats from guesses */}
              {(() => {
                const guesses = blindTest.playerGuesses || {};
                const playerStats: Record<string, { titles: number; artists: number; total: number; team: string }> = {};

                Object.values(guesses).forEach(roundGuesses => {
                  Object.entries(roundGuesses).forEach(([key, guess]) => {
                    const [team] = key.split('::');
                    if (!playerStats[key]) {
                      playerStats[key] = { titles: 0, artists: 0, total: 0, team };
                    }
                    if (guess.foundTitle) {
                      playerStats[key].titles++;
                      playerStats[key].total += 0.5;
                    }
                    if (guess.foundArtist) {
                      playerStats[key].artists++;
                      playerStats[key].total += 0.5;
                    }
                  });
                });

                const sortedPlayers = Object.entries(playerStats)
                  .map(([key, stats]) => {
                    const parts = key.split('::');
                    return { name: parts.slice(1).join('::'), ...stats };
                  })
                  .sort((a, b) => b.total - a.total);

                if (sortedPlayers.length === 0) return null;

                return (
                  <div className="mt-5 max-w-2xl mx-auto">
                    <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-5 border border-white/[0.12] shadow-xl shadow-purple-950/20">
                      <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Star className="w-3.5 h-3.5" />
                        Classement individuel
                      </h2>
                      <div className="space-y-2">
                        {sortedPlayers.map((p, idx) => (
                          <div key={idx} className="flex items-center gap-3 p-2 rounded-lg bg-white/[0.03]">
                            <span className="text-sm font-bold text-slate-400 w-6 text-center">#{idx + 1}</span>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-white">{p.name}</span>
                              <span className="text-xs text-slate-500 ml-2">{p.team}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-sm font-bold text-amber-400">{p.total} pts</span>
                              <p className="text-[10px] text-slate-500">{p.titles}T / {p.artists}A</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Export PDF button */}
              <div className="mt-5 flex justify-center">
                <button
                  onClick={() => generateBlindTestPDF(blindTest)}
                  className="flex items-center gap-2 px-6 py-3 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] rounded-xl text-white font-medium transition-colors backdrop-blur-xl"
                >
                  <Download className="w-4 h-4" />
                  Exporter les resultats en PDF
                </button>
              </div>
            </>
          )}

          {/* Footer */}
          <div className="flex items-center justify-center gap-2 mt-8 opacity-30">
            <Disc3 className="w-3.5 h-3.5 text-slate-400" />
            <p className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-medium">
              VinylVault Blind Test
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Pause timer for public page
function PublicPauseTimer({ pausedAt }: { pausedAt: string }) {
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

// Static helper for notifications (used outside render)
function getRoundInfoStatic(round: BlindTestRound) {
  if (round.vinyl) {
    return { title: round.trackTitle || round.vinyl.title, artist: round.trackArtist || round.vinyl.artist };
  }
  return {
    title: round.externalTitle || 'Inconnu',
    artist: round.externalArtist || 'Inconnu',
  };
}
