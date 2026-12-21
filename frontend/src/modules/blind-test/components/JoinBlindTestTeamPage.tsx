import { useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { Users, Loader2, AlertCircle, Headphones, UserPlus } from 'lucide-react';
import { blindTestApi } from '@/modules/blind-test/api/blindTestApi';

export function JoinBlindTestTeamPage() {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const teamName = searchParams.get('team') || '';
  const [playerName, setPlayerName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !teamName || !playerName.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      await blindTestApi.joinTeamPublic(token, teamName, playerName.trim());
      // Store identity for QR player features
      localStorage.setItem(`blindtest_${token}_player`, JSON.stringify({
        playerName: playerName.trim(),
        teamName,
      }));
      navigate(`/blind-test/${token}`);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const message = axiosErr?.response?.data?.message || 'Impossible de rejoindre l\'equipe';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!token || !teamName) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#1a0a2e] to-[#0a0a1a] flex items-center justify-center p-4">
        <div className="bg-white/[0.06] backdrop-blur-xl rounded-2xl p-10 max-w-md w-full text-center border border-white/[0.12] shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">Lien invalide</h1>
          <p className="text-slate-300">Ce lien d'invitation est invalide ou incomplet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#1a0a2e] to-[#0a0a1a] flex items-center justify-center p-4">
      {/* Ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 bg-white/[0.06] backdrop-blur-xl rounded-2xl p-8 max-w-md w-full border border-white/[0.12] shadow-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/20 to-purple-600/10 border border-purple-500/20 mb-4">
            <Headphones className="w-8 h-8 text-purple-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Rejoindre le Blind Test</h1>
          <div className="flex items-center justify-center gap-2 text-slate-300">
            <Users className="w-4 h-4" />
            <span className="font-medium">Equipe : {teamName}</span>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-3 mb-5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleJoin} className="space-y-5">
          <div>
            <label htmlFor="playerName" className="block text-sm font-medium text-slate-300 mb-2">
              Votre pseudo
            </label>
            <input
              id="playerName"
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Entrez votre pseudo..."
              maxLength={50}
              autoFocus
              className="w-full px-4 py-3 bg-white/[0.05] border border-white/[0.12] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || !playerName.trim()}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <UserPlus className="w-5 h-5" />
                Rejoindre
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
