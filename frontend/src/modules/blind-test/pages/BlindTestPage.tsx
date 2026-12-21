import { useState, useEffect, useRef } from 'react';
import { Plus, Play, Trophy, Users, Clock, Trash2, AlertCircle, Share2, Check, Shuffle, ChevronDown, Square, Pencil, UserPlus, X } from 'lucide-react';
import { blindTestApi } from '@/modules/blind-test/api/blindTestApi';
import type { BlindTest } from '@/shared/types/blindTest';
import FeatureGate from './FeatureGate';
import { isApiError } from '@/shared/api/client';
import { useSubscriptionInfo } from '@/shared/subscription/useSubscriptionInfo';

interface BlindTestPageProps {
  onCreateNew: () => void;
  onOpenGame: (id: number) => void;
}

export function BlindTestPage({ onCreateNew, onOpenGame }: BlindTestPageProps) {
  const [blindTests, setBlindTests] = useState<BlindTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { info: subInfo } = useSubscriptionInfo();
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    loadBlindTests();
  }, []);

  const loadBlindTests = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const tests = await blindTestApi.list();
      setBlindTests(tests);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors du chargement des blind tests');
      } else {
        setError('Une erreur est survenue');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce blind test ?')) {
      return;
    }

    try {
      await blindTestApi.delete(id);
      setBlindTests(prev => prev.filter(bt => bt.id !== id));
    } catch (err) {
      if (isApiError(err)) {
        alert(err.response?.data?.message || 'Erreur lors de la suppression');
      }
    }
  };

  const handleShare = (blindTest: BlindTest) => {
    if (!blindTest.shareToken) return;
    const link = `${window.location.origin}/blind-test/${blindTest.shareToken}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedId(blindTest.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <FeatureGate feature="blind_test" fallback={
      <div className="text-center py-12">
        <Trophy className="w-16 h-16 text-amber-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Blind Test</h2>
        <p className="text-slate-400 mb-6">
          Testez vos connaissances musicales avec vos amis !
        </p>
        <p className="text-sm text-slate-500">
          Cette fonctionnalité est réservée aux abonnés Premium.
        </p>
      </div>
    }>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-500" />
              Blind Test
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Créez des blind tests musicaux avec votre collection
            </p>
          </div>
          <div className="flex items-center gap-3">
            {subInfo && subInfo.blind_test_weekly_limit != null && (
              <span className="text-xs text-slate-400">
                {subInfo.current_blind_test_week_count}/{subInfo.blind_test_weekly_limit} cette semaine
              </span>
            )}
            <button
              onClick={onCreateNew}
              disabled={subInfo != null && subInfo.blind_test_weekly_limit != null && subInfo.current_blind_test_week_count >= subInfo.blind_test_weekly_limit}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-400 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nouveau Blind Test
            </button>
          </div>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto"></div>
            <p className="text-slate-400 mt-4">Chargement...</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-400 font-medium">Erreur</p>
              <p className="text-sm text-red-300 mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && blindTests.length === 0 && (
          <div className="text-center py-12 bg-slate-800/50 rounded-lg border border-slate-700">
            <Trophy className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400 mb-4">Aucun blind test pour le moment</p>
            <button
              onClick={onCreateNew}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white rounded-lg inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Créer mon premier blind test
            </button>
          </div>
        )}

        {/* Blind tests list */}
        {!isLoading && blindTests.length > 0 && (
          <div className="space-y-4">
            {blindTests.map((blindTest) => (
              <BlindTestCard
                key={blindTest.id}
                blindTest={blindTest}
                copiedId={copiedId}
                onShare={handleShare}
                onOpenGame={onOpenGame}
                onDelete={handleDelete}
                onUpdate={(updated) => setBlindTests(prev => prev.map(bt => bt.id === updated.id ? updated : bt))}
                onFinish={async (id) => {
                  try {
                    const updated = await blindTestApi.finish(id);
                    setBlindTests(prev => prev.map(bt => bt.id === id ? updated : bt));
                  } catch (err) {
                    if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
                  }
                }}
              />
            ))}
          </div>
        )}
      </div>
    </FeatureGate>
  );
}

// ---- EXPANDABLE BLIND TEST CARD ----
interface BlindTestCardProps {
  blindTest: BlindTest;
  copiedId: number | null;
  onShare: (bt: BlindTest) => void;
  onOpenGame: (id: number) => void;
  onDelete: (id: number) => void;
  onUpdate: (bt: BlindTest) => void;
  onFinish: (id: number) => void;
}

function BlindTestCard({ blindTest, copiedId, onShare, onOpenGame, onDelete, onUpdate, onFinish }: BlindTestCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(blindTest.name);
  const [editingTimer, setEditingTimer] = useState(false);
  const [timerValue, setTimerValue] = useState(blindTest.timerSeconds ?? 30);
  const [newPlayerNames, setNewPlayerNames] = useState<Record<string, string>>({});
  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeamName, setEditingTeamName] = useState<string | null>(null);
  const [teamNameValue, setTeamNameValue] = useState('');
  const [editingScoreTeam, setEditingScoreTeam] = useState<string | null>(null);
  const [scoreValue, setScoreValue] = useState(0);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const winner = (() => {
    if (blindTest.status !== 'finished' || blindTest.gameMode === 'freestyle') return null;
    const entries = Object.entries(blindTest.scores);
    if (entries.length === 0) return null;
    const [w] = entries.reduce((a, b) => a[1] > b[1] ? a : b);
    return w;
  })();

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      created: 'bg-slate-700 text-slate-300',
      in_progress: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
      finished: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    };
    const labels: Record<string, string> = { created: 'Créé', in_progress: 'En cours', finished: 'Terminé' };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${styles[status] || styles.created}`}>
        {labels[status] || status}
      </span>
    );
  };

  const handleSaveName = async () => {
    if (nameValue.trim() && nameValue !== blindTest.name) {
      try {
        const updated = await blindTestApi.updateSettings(blindTest.id, { name: nameValue.trim() });
        onUpdate(updated);
      } catch (err) {
        if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
      }
    }
    setEditingName(false);
  };

  const handleSaveTimer = async () => {
    if (timerValue !== blindTest.timerSeconds) {
      try {
        const updated = await blindTestApi.updateSettings(blindTest.id, { timerSeconds: timerValue });
        onUpdate(updated);
      } catch (err) {
        if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
      }
    }
    setEditingTimer(false);
  };

  const handleAddTeam = async () => {
    if (!newTeamName.trim()) return;
    try {
      const updated = await blindTestApi.addTeam(blindTest.id, { teamName: newTeamName.trim() });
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
      const updated = await blindTestApi.addPlayer(blindTest.id, teamName, { playerName });
      onUpdate(updated);
      setNewPlayerNames(prev => ({ ...prev, [teamName]: '' }));
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
  };

  const handleRenameTeam = async (oldName: string) => {
    if (!teamNameValue.trim() || teamNameValue === oldName) {
      setEditingTeamName(null);
      return;
    }
    try {
      const updated = await blindTestApi.renameTeam(blindTest.id, oldName, teamNameValue.trim());
      onUpdate(updated);
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
    setEditingTeamName(null);
  };

  const handleDeleteTeam = async (teamName: string) => {
    if (!confirm(`Supprimer l'équipe "${teamName}" ?`)) return;
    try {
      const updated = await blindTestApi.deleteTeam(blindTest.id, teamName);
      onUpdate(updated);
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
  };

  const handleSetScore = async (teamName: string) => {
    try {
      const updated = await blindTestApi.setTeamScore(blindTest.id, teamName, scoreValue);
      onUpdate(updated);
    } catch (err) {
      if (isApiError(err)) alert(err.response?.data?.message || 'Erreur');
    }
    setEditingScoreTeam(null);
  };

  const canEdit = blindTest.status === 'created' || blindTest.status === 'in_progress';

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden hover:border-slate-600 transition-colors">
      {/* Card Header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              {editingName ? (
                <input
                  ref={nameInputRef}
                  type="text"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onBlur={handleSaveName}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  className="text-lg font-semibold text-white bg-slate-700 border border-slate-600 rounded-lg px-2 py-0.5 focus:border-purple-500 focus:outline-none"
                  autoFocus
                />
              ) : (
                <h3
                  className={`text-lg font-semibold text-white ${canEdit ? 'cursor-pointer hover:text-purple-300' : ''}`}
                  onClick={() => {
                    if (canEdit) {
                      setEditingName(true);
                      setTimeout(() => nameInputRef.current?.focus(), 50);
                    }
                  }}
                  title={canEdit ? 'Cliquer pour modifier' : undefined}
                >
                  {blindTest.name}
                  {canEdit && <Pencil className="w-3 h-3 inline ml-1.5 text-slate-500" />}
                </h3>
              )}
              {getStatusBadge(blindTest.status)}
              {blindTest.gameMode === 'freestyle' && (
                <span className="px-2 py-0.5 rounded text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                  <Shuffle className="w-3 h-3" />
                  Freestyle
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-slate-400">
              {blindTest.gameMode !== 'freestyle' && (
                <span className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {blindTest.teams.length} équipe{blindTest.teams.length > 1 ? 's' : ''}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Play className="w-4 h-4" />
                {blindTest.totalRounds} manches
              </span>
              {blindTest.timerSeconds && (
                editingTimer ? (
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <input
                      type="number"
                      min="5"
                      max="120"
                      value={timerValue}
                      onChange={(e) => setTimerValue(parseInt(e.target.value) || 30)}
                      onBlur={handleSaveTimer}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveTimer()}
                      className="w-14 bg-slate-700 border border-slate-600 rounded px-1.5 py-0.5 text-sm text-white focus:border-purple-500 focus:outline-none"
                      autoFocus
                    />
                    s
                  </span>
                ) : (
                  <span
                    className={`flex items-center gap-1 ${canEdit ? 'cursor-pointer hover:text-purple-300' : ''}`}
                    onClick={() => canEdit && setEditingTimer(true)}
                  >
                    <Clock className="w-4 h-4" />
                    {blindTest.timerSeconds}s
                    {canEdit && <Pencil className="w-3 h-3 text-slate-500" />}
                  </span>
                )
              )}
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {new Date(blindTest.createdAt).toLocaleDateString('fr-FR')}
              </span>
            </div>

            {winner && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-amber-500/20 border border-amber-500/30 rounded text-sm text-amber-400">
                <Trophy className="w-4 h-4" />
                Gagnant : {winner} ({blindTest.scores[winner]} pts)
              </div>
            )}
          </div>

          <div className="flex gap-2 flex-shrink-0">
            {blindTest.shareToken && (
              <button
                onClick={() => onShare(blindTest)}
                className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-lg transition-colors"
                title="Partager"
              >
                {copiedId === blindTest.id ? <Check className="w-4 h-4 text-green-400" /> : <Share2 className="w-4 h-4" />}
              </button>
            )}
            {blindTest.status !== 'finished' && (
              <button
                onClick={() => onOpenGame(blindTest.id)}
                className="px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white rounded-lg flex items-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" />
                {blindTest.status === 'created' ? 'Démarrer' : 'Continuer'}
              </button>
            )}
            {blindTest.status === 'in_progress' && (
              <button
                onClick={() => {
                  if (confirm('Terminer ce blind test ?')) onFinish(blindTest.id);
                }}
                className="p-2 text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors"
                title="Terminer"
              >
                <Square className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => onDelete(blindTest.id)}
              className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              title="Supprimer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expand toggle */}
      {blindTest.gameMode !== 'freestyle' && blindTest.teams.length > 0 && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full px-4 py-2 border-t border-slate-700 flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-slate-300 hover:bg-slate-800/50 transition-colors"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          {isExpanded ? 'Masquer les équipes' : `Voir les équipes (${blindTest.teams.length})`}
        </button>
      )}

      {/* Expandable content - Teams */}
      {isExpanded && blindTest.gameMode !== 'freestyle' && (
        <div className="px-4 pb-4 border-t border-slate-700 pt-3 space-y-3">
          {blindTest.teams.map(team => {
            const players = (blindTest.players[team] || []);
            const score = blindTest.scores[team] || 0;

            return (
              <div key={team} className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {editingTeamName === team ? (
                      <input
                        type="text"
                        value={teamNameValue}
                        onChange={(e) => setTeamNameValue(e.target.value)}
                        onBlur={() => handleRenameTeam(team)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRenameTeam(team)}
                        className="font-medium text-white bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-sm focus:border-purple-500 focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span
                        className={`font-medium text-white ${canEdit ? 'cursor-pointer hover:text-purple-300' : ''}`}
                        onClick={() => {
                          if (canEdit) {
                            setEditingTeamName(team);
                            setTeamNameValue(team);
                          }
                        }}
                      >
                        {team}
                        {canEdit && <Pencil className="w-2.5 h-2.5 inline ml-1 text-slate-500" />}
                      </span>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => handleDeleteTeam(team)}
                        className="p-0.5 text-slate-500 hover:text-red-400 transition-colors"
                        title="Supprimer l'équipe"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {editingScoreTeam === team ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={scoreValue}
                        onChange={(e) => setScoreValue(parseInt(e.target.value) || 0)}
                        onBlur={() => handleSetScore(team)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSetScore(team)}
                        className="w-16 bg-slate-700 border border-slate-600 rounded px-1.5 py-0.5 text-sm text-purple-400 font-bold text-right focus:border-purple-500 focus:outline-none"
                        autoFocus
                      />
                      <span className="text-purple-400 text-sm">pts</span>
                    </div>
                  ) : (
                    <span
                      className={`text-purple-400 font-bold ${canEdit ? 'cursor-pointer hover:text-purple-300' : ''}`}
                      onClick={() => {
                        if (canEdit) {
                          setEditingScoreTeam(team);
                          setScoreValue(score);
                        }
                      }}
                      title={canEdit ? 'Cliquer pour modifier' : undefined}
                    >
                      {score} pts
                      {canEdit && <Pencil className="w-2.5 h-2.5 inline ml-1 text-slate-500" />}
                    </span>
                  )}
                </div>

                {/* Players */}
                {players.length > 0 && (
                  <div className="space-y-1 mb-2">
                    {players.map((player, pIdx) => {
                      const name = typeof player === 'string' ? player : player.name;
                      const qr = typeof player === 'object' && player.joinedViaQr;
                      return (
                        <div key={pIdx} className="flex items-center gap-1.5 group">
                          <span className={`px-2 py-0.5 rounded-full text-xs flex-1 truncate ${
                            qr ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
                              : 'bg-purple-500/20 border border-purple-500/30 text-purple-300'
                          }`}>
                            {qr && <span className="text-[8px] mr-1">QR</span>}
                            {name}
                          </span>
                          {canEdit && (
                            <>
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
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add player */}
                {canEdit && (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newPlayerNames[team] || ''}
                      onChange={(e) => setNewPlayerNames(prev => ({ ...prev, [team]: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer(team)}
                      placeholder="Ajouter un joueur..."
                      className="flex-1 bg-slate-800 border border-slate-600 rounded px-2.5 py-1 text-xs text-white focus:border-purple-500 focus:outline-none"
                    />
                    <button
                      onClick={() => handleAddPlayer(team)}
                      className="px-2 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded text-xs flex items-center gap-1"
                    >
                      <UserPlus className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add team */}
          {canEdit && (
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
          )}
        </div>
      )}
    </div>
  );
}
