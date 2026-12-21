import { useState, useEffect, useRef } from 'react';
import { Plus, Users, BarChart3, Trash2, X as XIcon, Trophy, ChevronDown, ChevronUp, Edit2, Check, Share2, Eye, Clock, Medal } from 'lucide-react';
import { votePollApi } from '@/modules/vote-poll/api/votePollApi';
import type { VotePoll } from '@/shared/types/votePoll';
import FeatureGate from './FeatureGate';
import { useSubscriptionInfo } from '@/shared/subscription/useSubscriptionInfo';

interface VotePollPageProps {
  onCreateNew: () => void;
  refreshTrigger?: number;
}

export function VotePollPage({ onCreateNew, refreshTrigger }: VotePollPageProps) {
  const { info: subInfo } = useSubscriptionInfo();
  const [polls, setPolls] = useState<VotePoll[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedPollId, setExpandedPollId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    loadPolls();
  }, [refreshTrigger]);

  // Auto-refresh active polls every 15s
  useEffect(() => {
    const hasActive = polls.some(p => p.status === 'active');
    if (!hasActive) return;

    const interval = setInterval(async () => {
      try {
        const data = await votePollApi.list();
        setPolls(data);
      } catch { /* silent */ }
    }, 15000);

    return () => clearInterval(interval);
  }, [polls]);

  const loadPolls = async () => {
    try {
      const data = await votePollApi.list();
      setPolls(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer ce sondage et tous ses votes ?')) return;
    try {
      await votePollApi.delete(id);
      setPolls(prev => prev.filter(p => p.id !== id));
      if (expandedPollId === id) setExpandedPollId(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleClose = async (id: number) => {
    if (!confirm('Fermer ce sondage ? Les votes ne seront plus acceptés.')) return;
    try {
      const updated = await votePollApi.close(id);
      setPolls(prev => prev.map(p => p.id === id ? updated : p));
    } catch (err) {
      console.error(err);
    }
  };

  const copyLink = (poll: VotePoll) => {
    const url = `${window.location.origin}/vote/${poll.token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(poll.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleUpdate = async (id: number, data: { title?: string; description?: string | null }) => {
    try {
      const updated = await votePollApi.update(id, data);
      setPolls(prev => prev.map(p => p.id === id ? updated : p));
    } catch (err) {
      console.error(err);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedPollId(prev => prev === id ? null : id);
  };

  return (
    <FeatureGate feature="community_vote" fallback={
      <div className="text-center py-12">
        <Users className="w-16 h-16 text-purple-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Sondage Communautaire</h2>
        <p className="text-slate-400">Demandez à vos amis de voter pour leur vinyle préféré !</p>
      </div>
    }>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-purple-500" />
            Sondages
          </h1>
          <div className="flex items-center gap-3">
            {subInfo && subInfo.vote_poll_weekly_limit != null && (
              <span className="text-xs text-slate-400">
                {subInfo.current_vote_poll_week_count}/{subInfo.vote_poll_weekly_limit} cette semaine
              </span>
            )}
            <button
              onClick={onCreateNew}
              disabled={subInfo != null && subInfo.vote_poll_weekly_limit != null && subInfo.current_vote_poll_week_count >= subInfo.vote_poll_weekly_limit}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-xl flex items-center gap-2 font-medium transition-colors shadow-lg shadow-purple-500/20"
            >
              <Plus className="w-4 h-4" />
              Nouveau
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-slate-400">Chargement...</div>
        ) : polls.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/50 rounded-2xl border border-slate-700/50">
            <Trophy className="w-16 h-16 text-purple-500/50 mx-auto mb-4" />
            <p className="text-slate-300 text-lg font-medium mb-2">Aucun sondage</p>
            <p className="text-slate-500 text-sm mb-6">Créez un sondage et partagez-le avec vos amis</p>
            <button onClick={onCreateNew} className="px-6 py-3 bg-purple-600 hover:bg-purple-500 rounded-xl text-white font-medium transition-colors">
              Créer mon premier sondage
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {polls.map(poll => (
              <PollCard
                key={poll.id}
                poll={poll}
                isExpanded={expandedPollId === poll.id}
                isCopied={copiedId === poll.id}
                onToggle={() => toggleExpand(poll.id)}
                onCopyLink={() => copyLink(poll)}
                onClose={() => handleClose(poll.id)}
                onDelete={() => handleDelete(poll.id)}
                onUpdate={(data) => handleUpdate(poll.id, data)}
              />
            ))}
          </div>
        )}
      </div>
    </FeatureGate>
  );
}

// ---- Poll Card Component ----

interface PollCardProps {
  poll: VotePoll;
  isExpanded: boolean;
  isCopied: boolean;
  onToggle: () => void;
  onCopyLink: () => void;
  onClose: () => void;
  onDelete: () => void;
  onUpdate: (data: { title?: string; description?: string | null }) => void;
}

function PollCard({ poll, isExpanded, isCopied, onToggle, onCopyLink, onClose, onDelete, onUpdate }: PollCardProps) {
  const isActive = poll.status === 'active';

  // Sort vinyls by vote count descending
  const sortedVinyls = [...poll.vinyls].sort((a, b) => {
    const aVotes = poll.voteCounts[a.vinyl.id] || 0;
    const bVotes = poll.voteCounts[b.vinyl.id] || 0;
    return bVotes - aVotes;
  });

  const maxVotes = Math.max(...sortedVinyls.map(v => poll.voteCounts[v.vinyl.id] || 0), 1);
  const leaderId = sortedVinyls.length > 0 ? sortedVinyls[0].vinyl.id : null;
  const leaderVotes = leaderId ? (poll.voteCounts[leaderId] || 0) : 0;

  return (
    <div className={`bg-slate-800/80 border rounded-2xl overflow-hidden transition-all ${
      isActive ? 'border-purple-500/30' : 'border-slate-700/50'
    }`}>
      {/* Header - Always visible */}
      <button
        onClick={onToggle}
        className="w-full p-4 flex items-center gap-4 text-left hover:bg-slate-700/30 transition-colors"
      >
        {/* Mini cover preview */}
        <div className="flex -space-x-3 flex-shrink-0">
          {sortedVinyls.slice(0, 3).map((pv, i) => (
            <img
              key={pv.id}
              src={pv.vinyl.coverUrl || `https://picsum.photos/seed/${pv.vinyl.id}/80/80`}
              alt=""
              className="w-10 h-10 rounded-lg object-cover border-2 border-slate-800"
              style={{ zIndex: 3 - i }}
            />
          ))}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold truncate">{poll.title}</h3>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${
              isActive
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-slate-600/30 text-slate-400'
            }`}>
              {isActive ? 'Actif' : 'Fermé'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-400 mt-0.5">
            <span className="flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5" />
              {poll.totalVotes} vote{poll.totalVotes !== 1 ? 's' : ''}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {poll.vinyls.length} vinyles
            </span>
            {isActive && (
              <span className="flex items-center gap-1 text-emerald-400">
                <Clock className="w-3.5 h-3.5 animate-pulse" />
                En cours
              </span>
            )}
          </div>
        </div>

        {/* Quick leader badge */}
        {leaderVotes > 0 && (
          <div className="hidden sm:flex items-center gap-2 bg-amber-500/10 px-3 py-1.5 rounded-xl flex-shrink-0">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="text-amber-300 text-sm font-medium">{leaderVotes}</span>
          </div>
        )}

        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-slate-400 flex-shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
        )}
      </button>

      {/* Expanded Detail */}
      {isExpanded && (
        <div className="border-t border-slate-700/50">
          {/* Actions bar */}
          <div className="flex items-center gap-2 px-4 py-3 bg-slate-900/30">
            <button
              onClick={onCopyLink}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                isCopied
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/30'
              }`}
            >
              {isCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {isCopied ? 'Copié !' : 'Partager'}
            </button>
            {isActive && (
              <button
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 rounded-lg text-sm font-medium transition-colors"
              >
                <XIcon className="w-4 h-4" />
                Fermer
              </button>
            )}
            <div className="flex-1" />
            <button
              onClick={onDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 text-red-400 hover:bg-red-500/10 rounded-lg text-sm transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Editable title/description */}
          <EditableHeader poll={poll} onUpdate={onUpdate} />

          {/* Results */}
          <div className="px-4 pb-4 space-y-3">
            {/* Stats banner */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-900/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-white">{poll.totalVotes}</p>
                <p className="text-xs text-slate-400">Votes</p>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-white">{poll.vinyls.length}</p>
                <p className="text-xs text-slate-400">Choix</p>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-purple-400">
                  {poll.totalVotes > 0
                    ? `${Math.round((leaderVotes / poll.totalVotes) * 100)}%`
                    : '-'
                  }
                </p>
                <p className="text-xs text-slate-400">Leader</p>
              </div>
            </div>

            {/* Results list */}
            <div className="space-y-2">
              {sortedVinyls.map((pv, index) => {
                const votes = poll.voteCounts[pv.vinyl.id] || 0;
                const percentage = poll.totalVotes > 0 ? (votes / poll.totalVotes) * 100 : 0;
                const isLeader = index === 0 && votes > 0;
                const barWidth = maxVotes > 0 ? (votes / maxVotes) * 100 : 0;

                return (
                  <div
                    key={pv.id}
                    className={`relative rounded-xl overflow-hidden ${
                      isLeader ? 'ring-2 ring-amber-500/50' : ''
                    }`}
                  >
                    {/* Background bar */}
                    <div className="absolute inset-0 bg-slate-900/60" />
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out ${
                        isLeader
                          ? 'bg-gradient-to-r from-amber-500/30 to-amber-600/10'
                          : 'bg-gradient-to-r from-purple-500/20 to-purple-600/5'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />

                    {/* Content */}
                    <div className="relative flex items-center gap-3 p-3">
                      {/* Rank */}
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold ${
                        index === 0 && votes > 0 ? 'bg-amber-500 text-white' :
                        index === 1 && votes > 0 ? 'bg-slate-400 text-white' :
                        index === 2 && votes > 0 ? 'bg-amber-700 text-white' :
                        'bg-slate-700 text-slate-400'
                      }`}>
                        {index === 0 && votes > 0 ? (
                          <Medal className="w-4 h-4" />
                        ) : (
                          index + 1
                        )}
                      </div>

                      {/* Cover */}
                      <img
                        src={pv.vinyl.coverUrl || `https://picsum.photos/seed/${pv.vinyl.id}/80/80`}
                        alt={pv.vinyl.title}
                        className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                      />

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate ${isLeader ? 'text-amber-300' : 'text-white'}`}>
                          {pv.vinyl.title}
                        </p>
                        <p className="text-xs text-slate-400 truncate">{pv.vinyl.artist}</p>
                      </div>

                      {/* Votes */}
                      <div className="text-right flex-shrink-0">
                        <p className={`text-lg font-bold ${isLeader ? 'text-amber-400' : 'text-white'}`}>
                          {votes}
                        </p>
                        <p className="text-xs text-slate-400">
                          {percentage > 0 ? `${percentage.toFixed(0)}%` : '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {poll.totalVotes === 0 && (
              <div className="text-center py-6 text-slate-500">
                <BarChart3 className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Aucun vote pour le moment</p>
                <p className="text-xs mt-1">Partagez le lien pour recevoir des votes</p>
              </div>
            )}

            {/* Share URL */}
            <div className="bg-slate-900/50 rounded-xl p-3 flex items-center gap-2">
              <span className="text-xs text-slate-500 flex-shrink-0">Lien public :</span>
              <code className="text-xs text-purple-300 truncate flex-1">
                {window.location.origin}/vote/{poll.token}
              </code>
              <button
                onClick={onCopyLink}
                className="text-xs text-purple-400 hover:text-purple-300 flex-shrink-0"
              >
                {isCopied ? 'Copié !' : 'Copier'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Editable Header Component ----

interface EditableHeaderProps {
  poll: VotePoll;
  onUpdate: (data: { title?: string; description?: string | null }) => void;
}

function EditableHeader({ poll, onUpdate }: EditableHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(poll.title);
  const [description, setDescription] = useState(poll.description || '');
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && titleRef.current) {
      titleRef.current.focus();
    }
  }, [isEditing]);

  const handleSave = () => {
    if (!title.trim()) return;
    onUpdate({
      title: title.trim(),
      description: description.trim() || null,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setTitle(poll.title);
    setDescription(poll.description || '');
    setIsEditing(false);
  };

  return (
    <div className="px-4 py-3">
      {isEditing ? (
        <div className="space-y-2">
          <input
            ref={titleRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-lg font-semibold text-white bg-slate-900 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 outline-none"
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optionnelle)"
            rows={2}
            className="w-full text-sm text-slate-300 bg-slate-900 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 outline-none resize-none"
          />
          <div className="flex gap-2">
            <button onClick={handleSave} className="px-3 py-1 bg-emerald-600 text-white text-sm rounded-lg flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Enregistrer
            </button>
            <button onClick={handleCancel} className="px-3 py-1 bg-slate-700 text-white text-sm rounded-lg">
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2 group">
          <div className="flex-1">
            {poll.description && (
              <p className="text-sm text-slate-400">{poll.description}</p>
            )}
          </div>
          <button
            onClick={() => setIsEditing(true)}
            className="p-1.5 text-slate-500 hover:text-purple-400 hover:bg-purple-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
            title="Modifier"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
