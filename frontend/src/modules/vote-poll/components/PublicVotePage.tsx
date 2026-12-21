import apiClient from '@/shared/api/client';
import { useState, useEffect } from 'react';
import { useParams } from 'react-router';
import { Check, Users, BarChart3, Loader } from 'lucide-react';

interface Vinyl {
  id: number;
  title: string;
  artist: string;
  coverUrl: string | null;
}

interface VinylChoice {
  id: number;
  vinyl: Vinyl;
  sortOrder: number;
  voteCount: number;
}

interface PublicVotePoll {
  id: number;
  title: string;
  description: string;
  status: 'active' | 'closed';
  vinyls: VinylChoice[];
  totalVotes: number;
}

export function PublicVotePage() {
  const { token } = useParams<{ token: string }>();
  const [poll, setPoll] = useState<PublicVotePoll | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVinylId, setSelectedVinylId] = useState<number | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [isVoting, setIsVoting] = useState(false);

  useEffect(() => {
    loadPoll();
  }, [token]);

  const loadPoll = async () => {
    try {
      setIsLoading(true);
      const { data } = await apiClient.get(`/api/vote-polls/public/${token}`);
      setPoll(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVote = async () => {
    if (!selectedVinylId || !token) return;

    try {
      setIsVoting(true);
      const { data: updatedPoll } = await apiClient.post(`/api/vote-polls/public/${token}/vote`, {
        vinylId: selectedVinylId,
      });
      setPoll(updatedPoll);
      setHasVoted(true);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors du vote');
    } finally {
      setIsVoting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <Loader className="w-12 h-12 animate-spin text-purple-500" />
      </div>
    );
  }

  if (error || !poll) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-8 max-w-md text-center">
          <Users className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Sondage introuvable</h1>
          <p className="text-slate-400">{error || 'Ce sondage n\'existe pas ou a été supprimé.'}</p>
        </div>
      </div>
    );
  }

  const showResults = hasVoted || poll.status === 'closed';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Users className="w-16 h-16 text-purple-500 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-white mb-2">{poll.title}</h1>
          {poll.description && (
            <p className="text-lg text-slate-300">{poll.description}</p>
          )}
          <div className="mt-4 flex items-center justify-center gap-4 text-sm">
            <span className="flex items-center gap-1 text-slate-400">
              <BarChart3 className="w-4 h-4" />
              {poll.totalVotes} vote{poll.totalVotes > 1 ? 's' : ''}
            </span>
            {poll.status === 'closed' && (
              <span className="px-3 py-1 bg-slate-700 rounded-full text-slate-300">
                Sondage fermé
              </span>
            )}
          </div>
        </div>

        {/* Vote or Results */}
        {!showResults ? (
          <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6">
            <h2 className="text-xl font-semibold text-white mb-4">Votez pour votre vinyle préféré</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {poll.vinyls.map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => setSelectedVinylId(choice.vinyl.id)}
                  className={`relative p-4 rounded-lg border-2 transition-all text-left ${
                    selectedVinylId === choice.vinyl.id
                      ? 'border-purple-500 bg-purple-500/10 scale-105'
                      : 'border-slate-700 hover:border-slate-600 hover:bg-slate-700/30'
                  }`}
                >
                  <div className="flex gap-4">
                    {choice.vinyl.coverUrl && (
                      <img
                        src={choice.vinyl.coverUrl}
                        alt={choice.vinyl.title}
                        className="w-20 h-20 object-cover rounded flex-shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white truncate">{choice.vinyl.title}</h3>
                      <p className="text-sm text-slate-400 truncate">{choice.vinyl.artist}</p>
                    </div>
                    {selectedVinylId === choice.vinyl.id && (
                      <Check className="w-6 h-6 text-purple-500 flex-shrink-0" />
                    )}
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={handleVote}
              disabled={!selectedVinylId || isVoting}
              className="w-full px-6 py-3 bg-purple-500 hover:bg-purple-400 disabled:bg-slate-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
            >
              {isVoting ? 'Envoi du vote...' : 'Voter'}
            </button>
          </div>
        ) : (
          <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6">
            {hasVoted && (
              <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
                <Check className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-emerald-400 font-medium">Merci pour votre vote !</p>
              </div>
            )}
            <h2 className="text-xl font-semibold text-white mb-4">Résultats</h2>
            <div className="space-y-4">
              {poll.vinyls
                .sort((a, b) => b.voteCount - a.voteCount)
                .map((choice, index) => {
                  const percentage = poll.totalVotes > 0
                    ? Math.round((choice.voteCount / poll.totalVotes) * 100)
                    : 0;

                  return (
                    <div key={choice.id} className="relative">
                      <div className="flex items-center gap-4 relative z-10">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="text-2xl font-bold text-slate-500 w-8 text-center">
                            #{index + 1}
                          </span>
                          {choice.vinyl.coverUrl && (
                            <img
                              src={choice.vinyl.coverUrl}
                              alt={choice.vinyl.title}
                              className="w-16 h-16 object-cover rounded flex-shrink-0"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-white truncate">{choice.vinyl.title}</h3>
                            <p className="text-sm text-slate-400 truncate">{choice.vinyl.artist}</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-2xl font-bold text-white">{percentage}%</div>
                          <div className="text-xs text-slate-400">{choice.voteCount} vote{choice.voteCount > 1 ? 's' : ''}</div>
                        </div>
                      </div>
                      {/* Progress bar */}
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-purple-500/5 rounded-lg"
                           style={{ width: `${percentage}%` }}
                      />
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Powered by */}
        <div className="text-center mt-8">
          <p className="text-sm text-slate-400">
            Propulsé par <span className="text-purple-400 font-semibold">VinylVault</span>
          </p>
        </div>
      </div>
    </div>
  );
}
