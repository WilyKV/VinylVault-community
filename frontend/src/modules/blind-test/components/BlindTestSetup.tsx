import { useState, useEffect } from 'react';
import { X, Plus, Trash2, Music, AlertCircle, Loader, Monitor, Timer, Shuffle, UserPlus, Rocket, CheckSquare, ListMusic } from 'lucide-react';
import { blindTestApi } from '@/modules/blind-test/api/blindTestApi';
import type { VinylRecord } from '@/shared/types/vinyl';
import type { CreateBlindTestRequest, BlindTestGameMode, BlindTestPlaylist } from '@/shared/types/blindTest';
import { isApiError } from '@/shared/api/client';

interface BlindTestSetupProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (id: number) => void;
}

type TrackSource = 'collection' | 'playlist';

export function BlindTestSetup({ isOpen, onClose, onCreated }: BlindTestSetupProps) {
  // Step 1: Name + Source, Step 2: Game mode + timer, Step 3: Teams, Step 4: Recap
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [trackSource, setTrackSource] = useState<TrackSource>('collection');
  const [teams, setTeams] = useState<string[]>(['Équipe 1', 'Équipe 2']);
  const [newTeamName, setNewTeamName] = useState('');
  const [gameMode, setGameMode] = useState<BlindTestGameMode>('shared');
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(20);
  const [revealDuration, setRevealDuration] = useState(5);
  const [selectedVinylIds, setSelectedVinylIds] = useState<number[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<number | null>(null);
  const [playableVinyls, setPlayableVinyls] = useState<VinylRecord[]>([]);
  const [excludedVinyls, setExcludedVinyls] = useState<Array<{ vinyl: VinylRecord; reason: string }>>([]);
  const [adminPlaylists, setAdminPlaylists] = useState<BlindTestPlaylist[]>([]);
  const [showExcluded, setShowExcluded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Players per team
  const [players, setPlayers] = useState<Record<string, string[]>>({});
  const [newPlayerName, setNewPlayerName] = useState<Record<string, string>>({});

  // Load vinyls or playlists when entering step 1
  useEffect(() => {
    if (!isOpen || step !== 1) return;
    if (trackSource === 'collection') {
      loadPlayableVinyls();
    } else {
      loadPlaylists();
    }
  }, [isOpen, step, trackSource]);

  const loadPlayableVinyls = async () => {
    if (playableVinyls.length > 0) return;
    try {
      setIsLoading(true);
      const [vinyls, excluded] = await Promise.all([
        blindTestApi.getPlayableVinyls(),
        blindTestApi.getExcludedVinyls(),
      ]);
      setPlayableVinyls(Array.isArray(vinyls) ? vinyls : []);
      setExcludedVinyls(Array.isArray(excluded) ? excluded : []);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors du chargement');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loadPlaylists = async () => {
    if (adminPlaylists.length > 0) return;
    try {
      setIsLoading(true);
      const playlists = await blindTestApi.getPlaylists();
      setAdminPlaylists(Array.isArray(playlists) ? playlists : []);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors du chargement des playlists');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddTeam = () => {
    if (newTeamName.trim() && teams.length < 10) {
      setTeams([...teams, newTeamName.trim()]);
      setNewTeamName('');
    }
  };

  const handleRemoveTeam = (index: number) => {
    if (teams.length > 1) {
      const teamName = teams[index];
      setTeams(teams.filter((_, i) => i !== index));
      const newPlayers = { ...players };
      delete newPlayers[teamName];
      setPlayers(newPlayers);
    }
  };

  const handleAddPlayer = (teamName: string) => {
    const pName = newPlayerName[teamName]?.trim();
    if (!pName) return;
    setPlayers(prev => ({
      ...prev,
      [teamName]: [...(prev[teamName] || []), pName],
    }));
    setNewPlayerName(prev => ({ ...prev, [teamName]: '' }));
  };

  const handleRemovePlayer = (teamName: string, playerIndex: number) => {
    setPlayers(prev => ({
      ...prev,
      [teamName]: (prev[teamName] || []).filter((_, i) => i !== playerIndex),
    }));
  };

  const handleToggleVinyl = (id: number) => {
    setSelectedVinylIds(prev =>
      prev.includes(id) ? prev.filter(vid => vid !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedVinylIds.length === playableVinyls.length) {
      setSelectedVinylIds([]);
    } else {
      setSelectedVinylIds(playableVinyls.map(v => v.id));
    }
  };

  const totalTracks = trackSource === 'collection'
    ? selectedVinylIds.length
    : (adminPlaylists.find(p => p.id === selectedPlaylistId)?.trackCount ?? 0);

  const handleCreate = async () => {
    if (totalTracks < 3) {
      setError('Sélectionnez au moins 3 pistes');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const request: CreateBlindTestRequest = {
        name,
        teams: gameMode === 'freestyle' ? [] : teams,
        vinylIds: trackSource === 'collection' ? selectedVinylIds : [],
        gameMode,
        timerSeconds: timerEnabled && gameMode === 'shared' ? timerSeconds : (gameMode === 'freestyle' ? timerSeconds : undefined),
        playlistId: trackSource === 'playlist' ? selectedPlaylistId : undefined,
        players: gameMode !== 'freestyle' ? players : undefined,
        revealDurationSeconds: gameMode === 'freestyle' ? revealDuration : undefined,
      };

      const blindTest = await blindTestApi.create(request);
      onCreated(blindTest.id);
      handleClose();
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors de la création');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setName('');
    setTrackSource('collection');
    setTeams(['Équipe 1', 'Équipe 2']);
    setNewTeamName('');
    setGameMode('shared');
    setTimerEnabled(false);
    setTimerSeconds(20);
    setRevealDuration(5);
    setSelectedVinylIds([]);
    setSelectedPlaylistId(null);
    setPlayers({});
    setNewPlayerName({});
    setShowExcluded(false);
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  const stepTitles: Record<number, string> = {
    1: 'Nom & Sélection des pistes',
    2: 'Mode de jeu',
    3: 'Équipes & Joueurs',
    4: 'Récapitulatif',
  };

  const getNextStep = (current: number) => {
    if (current === 2 && gameMode === 'freestyle') return 4;
    return current + 1;
  };

  const getPrevStep = (current: number) => {
    if (current === 4 && gameMode === 'freestyle') return 2;
    return current - 1;
  };

  const canGoNext = () => {
    if (step === 1) return name.trim().length >= 3 && totalTracks >= 3;
    if (step === 3) return teams.length > 0;
    return true;
  };

  const progressSteps = gameMode === 'freestyle' ? [1, 2, 4] : [1, 2, 3, 4];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-slate-700">
        {/* Header */}
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">{stepTitles[step]}</h2>
            <div className="flex gap-2 mt-2">
              {progressSteps.map(s => (
                <div
                  key={s}
                  className={`h-1.5 w-12 rounded-full ${s <= step ? 'bg-purple-500' : 'bg-slate-700'}`}
                />
              ))}
            </div>
          </div>
          <button onClick={handleClose} className="text-slate-400 hover:text-white" aria-label="Fermer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Step 1: Name + Source selection */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Nom du blind test</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Blind Test 80's Rock"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
                />
                {name.length > 0 && name.trim().length < 3 && (
                  <p className="text-xs text-amber-400 mt-1">3 caractères minimum</p>
                )}
              </div>

              {/* Source tabs */}
              <div className="flex border-b border-slate-700">
                <button
                  onClick={() => setTrackSource('collection')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    trackSource === 'collection'
                      ? 'border-purple-500 text-purple-400'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Music className="w-4 h-4 inline mr-1" />
                  Ma collection
                </button>
                <button
                  onClick={() => setTrackSource('playlist')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    trackSource === 'playlist'
                      ? 'border-purple-500 text-purple-400'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <ListMusic className="w-4 h-4 inline mr-1" />
                  Playlists
                </button>
              </div>

              {/* Info banner */}
              <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-purple-300">
                    Pour des raisons légales, seules les previews Deezer (30s) peuvent être utilisées en mode écoute masquée.
                  </p>
                </div>
              </div>

              {/* Track count badge */}
              <div className="flex items-center justify-between">
                <p className="text-sm text-purple-400">
                  {totalTracks} piste{totalTracks !== 1 ? 's' : ''} sélectionnée{totalTracks !== 1 ? 's' : ''}
                </p>
                {totalTracks < 3 && (
                  <p className="text-xs text-slate-500">Minimum 3 pistes</p>
                )}
              </div>

              {/* Collection tab */}
              {trackSource === 'collection' && (
                <>
                  {/* Excluded vinyls */}
                  {excludedVinyls.length > 0 && (
                    <div>
                      <button
                        onClick={() => setShowExcluded(!showExcluded)}
                        className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-2"
                      >
                        <AlertCircle className="w-4 h-4" />
                        {excludedVinyls.length} vinyle{excludedVinyls.length > 1 ? 's' : ''} exclu{excludedVinyls.length > 1 ? 's' : ''}
                        <span className="text-xs">({showExcluded ? 'masquer' : 'voir pourquoi'})</span>
                      </button>

                      {showExcluded && (
                        <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                          {excludedVinyls.map(({ vinyl, reason }) => (
                            <div key={vinyl.id} className="flex items-center gap-2 bg-slate-800/50 border border-slate-700 rounded p-2 text-xs">
                              {vinyl.coverUrl && (
                                <img src={vinyl.coverUrl} alt={vinyl.title} className="w-8 h-8 rounded object-cover" />
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-white truncate">{vinyl.title}</p>
                                <p className="text-slate-400 truncate">{vinyl.artist}</p>
                              </div>
                              <span className="text-red-400 text-xs flex-shrink-0">{reason}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {isLoading ? (
                    <div className="text-center py-12">
                      <Loader className="w-8 h-8 animate-spin text-purple-500 mx-auto" />
                      <p className="text-slate-400 mt-2">Chargement...</p>
                    </div>
                  ) : playableVinyls.length === 0 ? (
                    <div className="text-center py-12">
                      <Music className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                      <p className="text-white font-medium mb-2">Aucun vinyle avec audio disponible</p>
                      <p className="text-sm text-slate-400 max-w-md mx-auto">
                        Vos vinyles doivent avoir une preview Deezer pour être utilisés dans un blind test.
                      </p>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={handleSelectAll}
                        className="mb-3 px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded-lg text-sm flex items-center gap-2 border border-purple-500/30"
                      >
                        <CheckSquare className="w-4 h-4" />
                        {selectedVinylIds.length === playableVinyls.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                      </button>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {playableVinyls.map((vinyl) => (
                          <button
                            key={vinyl.id}
                            onClick={() => handleToggleVinyl(vinyl.id)}
                            className={`relative p-3 rounded-lg border-2 transition-all ${
                              selectedVinylIds.includes(vinyl.id)
                                ? 'border-purple-500 bg-purple-500/10'
                                : 'border-slate-700 hover:border-slate-600'
                            }`}
                          >
                            {vinyl.coverUrl ? (
                              <img src={vinyl.coverUrl} alt={vinyl.title} className="w-full aspect-square object-cover rounded mb-2" />
                            ) : (
                              <div className="w-full aspect-square bg-slate-700 rounded flex items-center justify-center mb-2">
                                <Music className="w-8 h-8 text-slate-500" />
                              </div>
                            )}
                            <p className="text-xs font-medium truncate text-white">{vinyl.title}</p>
                            <p className="text-xs text-slate-400 truncate">{vinyl.artist}</p>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Playlist tab */}
              {trackSource === 'playlist' && (
                <>
                  {isLoading ? (
                    <div className="text-center py-12">
                      <Loader className="w-8 h-8 animate-spin text-purple-500 mx-auto" />
                      <p className="text-slate-400 mt-2">Chargement des playlists...</p>
                    </div>
                  ) : adminPlaylists.length === 0 ? (
                    <div className="text-center py-12">
                      <ListMusic className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                      <p className="text-white font-medium mb-2">Aucune playlist disponible</p>
                      <p className="text-sm text-slate-400">
                        Les playlists sont créées par les administrateurs. Revenez plus tard.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {adminPlaylists.map((playlist) => (
                        <button
                          key={playlist.id}
                          onClick={() => setSelectedPlaylistId(playlist.id)}
                          className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                            selectedPlaylistId === playlist.id
                              ? 'border-purple-500 bg-purple-500/10'
                              : 'border-slate-700 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex gap-3 items-center">
                            {playlist.coverUrl ? (
                              <img src={playlist.coverUrl} alt={playlist.name} className="w-14 h-14 rounded object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-14 h-14 bg-slate-700 rounded flex items-center justify-center flex-shrink-0">
                                <ListMusic className="w-6 h-6 text-slate-500" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-white truncate">{playlist.name}</p>
                              {playlist.description && (
                                <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{playlist.description}</p>
                              )}
                              <p className="text-xs text-purple-400 mt-1">{playlist.trackCount} piste{playlist.trackCount !== 1 ? 's' : ''}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Step 2: Game Mode + Timer */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-white mb-3">Mode de jeu</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => setGameMode('solo')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      gameMode === 'solo'
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Monitor className={`w-8 h-8 mb-2 ${gameMode === 'solo' ? 'text-purple-400' : 'text-slate-400'}`} />
                    <h3 className="font-semibold text-white mb-1">Écran non partagé</h3>
                    <p className="text-xs text-slate-400">
                      Vous êtes le seul à voir l'écran. Les réponses sont affichées directement.
                    </p>
                  </button>

                  <button
                    onClick={() => setGameMode('shared')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      gameMode === 'shared'
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Monitor className={`w-8 h-8 mb-2 ${gameMode === 'shared' ? 'text-purple-400' : 'text-slate-400'}`} />
                    <h3 className="font-semibold text-white mb-1">Écran partagé</h3>
                    <p className="text-xs text-slate-400">
                      Tout le monde voit l'écran. Réponse cachée jusqu'à la révélation.
                    </p>
                  </button>

                  <button
                    onClick={() => setGameMode('freestyle')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      gameMode === 'freestyle'
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Shuffle className={`w-8 h-8 mb-2 ${gameMode === 'freestyle' ? 'text-purple-400' : 'text-slate-400'}`} />
                    <h3 className="font-semibold text-white mb-1">Freestyle</h3>
                    <p className="text-xs text-slate-400">
                      Pas d'équipes, la musique défile. Configurez la durée d'affichage de la réponse.
                    </p>
                  </button>
                </div>
              </div>

              {/* Timer (shared mode) */}
              {gameMode === 'shared' && (
                <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Timer className="w-5 h-5 text-amber-400" />
                      <span className="text-sm font-medium text-white">Timer par manche <span className="text-xs text-slate-400">(recommandé)</span></span>
                    </div>
                    <button
                      onClick={() => setTimerEnabled(!timerEnabled)}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        timerEnabled ? 'bg-purple-500' : 'bg-slate-700'
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                          timerEnabled ? 'translate-x-7' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {timerEnabled && (
                    <div>
                      <input
                        type="range"
                        min="10"
                        max="30"
                        step="5"
                        value={timerSeconds}
                        onChange={(e) => setTimerSeconds(parseInt(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                      <div className="flex justify-between text-xs text-slate-400 mt-1">
                        <span>10s</span>
                        <span className="text-purple-400 font-medium">{timerSeconds}s</span>
                        <span>30s</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Freestyle options */}
              {gameMode === 'freestyle' && (
                <>
                  <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                    <div className="flex items-center gap-2 mb-3">
                      <Timer className="w-5 h-5 text-amber-400" />
                      <span className="text-sm font-medium text-white">Temps de réflexion</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="30"
                      step="5"
                      value={timerSeconds}
                      onChange={(e) => setTimerSeconds(parseInt(e.target.value))}
                      className="w-full accent-purple-500"
                    />
                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                      <span>10s</span>
                      <span className="text-purple-400 font-medium">{timerSeconds}s</span>
                      <span>30s</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                    <div className="flex items-center gap-2 mb-3">
                      <Timer className="w-5 h-5 text-purple-400" />
                      <span className="text-sm font-medium text-white">Durée d'affichage de la réponse</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="15"
                      step="1"
                      value={revealDuration}
                      onChange={(e) => setRevealDuration(parseInt(e.target.value))}
                      className="w-full accent-purple-500"
                    />
                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                      <span>3s</span>
                      <span className="text-purple-400 font-medium">{revealDuration}s</span>
                      <span>15s</span>
                    </div>
                  </div>
                </>
              )}

              {/* Mode explanation */}
              <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3">
                <p className="text-xs text-purple-300">
                  {gameMode === 'solo' ? (
                    <>
                      <strong>Mode Écran non partagé :</strong> L'audio joue et la réponse s'affiche directement sur votre écran.
                      Quand une équipe trouve, cliquez +1 ou +2 pour attribuer les points, puis passez à la manche suivante.
                    </>
                  ) : gameMode === 'shared' ? (
                    <>
                      <strong>Mode Écran partagé :</strong> L'audio joue sans révéler la réponse.
                      {timerEnabled
                        ? ` Après ${timerSeconds}s, la réponse est automatiquement révélée.`
                        : ' Cliquez "Révéler" quand vous voulez montrer la réponse.'
                      }
                      {' '}Attribuez ensuite les points aux équipes.
                    </>
                  ) : (
                    <>
                      <strong>Mode Freestyle :</strong> Pas d'équipes ni de score. La musique joue pendant {timerSeconds}s,
                      puis la réponse s'affiche pendant {revealDuration}s avant de passer automatiquement au morceau suivant.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Teams + Players */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-white mb-2">Équipes ({teams.length})</label>
                <div className="space-y-3 mb-3">
                  {teams.map((team, index) => (
                    <div key={index} className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="text"
                          value={team}
                          onChange={(e) => {
                            const oldName = teams[index];
                            const newTeams = [...teams];
                            newTeams[index] = e.target.value;
                            setTeams(newTeams);
                            if (players[oldName]) {
                              const newP = { ...players };
                              newP[e.target.value] = newP[oldName];
                              delete newP[oldName];
                              setPlayers(newP);
                            }
                          }}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
                        />
                        {teams.length > 1 && (
                          <button
                            onClick={() => handleRemoveTeam(index)}
                            className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Players */}
                      <div className="ml-2">
                        {(players[team] || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {(players[team] || []).map((player, pIdx) => (
                              <span key={pIdx} className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded-full text-xs text-purple-300">
                                {player}
                                <button onClick={() => handleRemovePlayer(team, pIdx)} className="text-purple-400 hover:text-red-400">
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newPlayerName[team] || ''}
                            onChange={(e) => setNewPlayerName(prev => ({ ...prev, [team]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer(team)}
                            placeholder="Ajouter un joueur..."
                            className="flex-1 bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-xs text-white focus:border-purple-500 focus:outline-none"
                          />
                          <button
                            onClick={() => handleAddPlayer(team)}
                            className="px-2 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded text-xs flex items-center gap-1"
                          >
                            <UserPlus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {teams.length < 10 && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddTeam()}
                      placeholder="Nouvelle équipe..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:border-purple-500 focus:outline-none"
                    />
                    <button
                      onClick={handleAddTeam}
                      className="px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white rounded-lg flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Recap */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <div className="inline-block p-4 bg-gradient-to-br from-purple-500/20 to-blue-500/20 rounded-full mb-3 border border-purple-500/30">
                  <Rocket className="w-10 h-10 text-purple-400" />
                </div>
                <h3 className="text-lg font-bold text-white">Tout est prêt !</h3>
                <p className="text-sm text-slate-400">Vérifiez les paramètres puis lancez la partie</p>
              </div>

              <div className="space-y-3">
                <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1">Nom</p>
                  <p className="text-white font-medium">{name}</p>
                </div>

                <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1">Source des pistes</p>
                  <p className="text-white font-medium">
                    {trackSource === 'collection'
                      ? `Ma collection (${selectedVinylIds.length} vinyle${selectedVinylIds.length !== 1 ? 's' : ''})`
                      : `Playlist : ${adminPlaylists.find(p => p.id === selectedPlaylistId)?.name ?? ''}`}
                  </p>
                </div>

                <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1">Mode de jeu</p>
                  <p className="text-white font-medium">
                    {gameMode === 'solo' ? 'Écran non partagé' : gameMode === 'shared' ? 'Écran partagé' : 'Freestyle'}
                  </p>
                </div>

                {gameMode !== 'freestyle' && (
                  <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                    <p className="text-xs text-slate-400 mb-2">Équipes ({teams.length})</p>
                    <div className="space-y-2">
                      {teams.map((team, idx) => (
                        <div key={idx}>
                          <span className="text-white font-medium text-sm">{team}</span>
                          {(players[team] || []).length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {(players[team] || []).map((p, pIdx) => (
                                <span key={pIdx} className="px-2 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded-full text-xs text-purple-300">
                                  {p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {gameMode === 'shared' && timerEnabled && (
                  <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                    <p className="text-xs text-slate-400 mb-1">Timer</p>
                    <p className="text-white font-medium">{timerSeconds} secondes</p>
                  </div>
                )}

                {gameMode === 'freestyle' && (
                  <>
                    <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                      <p className="text-xs text-slate-400 mb-1">Temps de réflexion</p>
                      <p className="text-white font-medium">{timerSeconds} secondes</p>
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                      <p className="text-xs text-slate-400 mb-1">Durée d'affichage</p>
                      <p className="text-white font-medium">{revealDuration} secondes</p>
                    </div>
                  </>
                )}

                <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1">Pistes</p>
                  <p className="text-white font-medium">
                    {totalTracks} piste{totalTracks !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4 text-center">
                <p className="text-sm text-purple-300">
                  Les pistes seront mélangées aléatoirement. Le jeu démarrera directement après la création.
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-700 flex justify-between">
          <button
            onClick={step === 1 ? handleClose : () => setStep(getPrevStep(step))}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
          >
            {step === 1 ? 'Annuler' : 'Retour'}
          </button>
          {(
            <button
              onClick={step < 4 ? () => setStep(getNextStep(step)) : handleCreate}
              disabled={!canGoNext() || (step === 4 && isLoading)}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {step < 4 ? 'Suivant' : isLoading ? 'Création...' : (
                <>
                  <Rocket className="w-4 h-4" />
                  Créer & Lancer
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
