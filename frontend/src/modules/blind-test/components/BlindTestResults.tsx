import { Trophy, Medal, Music, Download } from 'lucide-react';
import type { BlindTest } from '@/shared/types/blindTest';
import { generateBlindTestPDF } from '@/modules/blind-test/utils/blindTestPdfExport';

interface BlindTestResultsProps {
  blindTest: BlindTest;
  onClose: () => void;
}

export function BlindTestResults({ blindTest, onClose }: BlindTestResultsProps) {
  const isFreestyle = blindTest.gameMode === 'freestyle';

  // Sort teams by score
  const ranking = Object.entries(blindTest.scores)
    .sort(([, a], [, b]) => b - a)
    .map(([team, score], index) => ({ team, score, rank: index + 1 }));

  const winner = ranking[0];

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-xl max-w-2xl w-full p-8 border border-slate-700">
        {isFreestyle ? (
          /* Freestyle mode: simple completion message */
          <>
            <div className="text-center mb-8">
              <div className="inline-block p-6 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full mb-4">
                <Music className="w-16 h-16 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-white mb-2">Blind Test Terminé !</h2>
              <p className="text-slate-400">{blindTest.name}</p>
            </div>

            <div className="bg-slate-900/50 rounded-lg p-6 mb-6 text-center">
              <p className="text-2xl font-bold text-purple-400 mb-2">
                {blindTest.currentRound} manche{blindTest.currentRound > 1 ? 's' : ''} jouée{blindTest.currentRound > 1 ? 's' : ''}
                {blindTest.currentRound < blindTest.totalRounds && (
                  <span className="text-base text-slate-500"> / {blindTest.totalRounds}</span>
                )}
              </p>
              <p className="text-slate-400">
                Mode Freestyle - pas de classement
              </p>
            </div>

            <div className="bg-slate-900/50 rounded-lg p-4 mb-6 text-center text-sm text-slate-400">
              <p>
                Créé le {new Date(blindTest.createdAt).toLocaleDateString('fr-FR')}
              </p>
            </div>
          </>
        ) : (
          /* Team mode: full ranking */
          <>
            {/* Trophy animation */}
            <div className="text-center mb-8">
              <div className="inline-block p-6 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full mb-4 animate-bounce">
                <Trophy className="w-16 h-16 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-white mb-2">Blind Test Terminé !</h2>
              <p className="text-slate-400">{blindTest.name}</p>
            </div>

            {/* Winner */}
            {winner && (
              <div className="bg-gradient-to-r from-amber-500/20 to-amber-600/20 border-2 border-amber-500 rounded-xl p-6 mb-6 text-center">
                <Trophy className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                <h3 className="text-2xl font-bold text-amber-400 mb-1">{winner.team}</h3>
                <p className="text-lg text-slate-300">{winner.score} point{winner.score > 1 ? 's' : ''}</p>
              </div>
            )}

            {/* Ranking */}
            <div className="space-y-3 mb-8">
              {ranking.map((entry) => (
                <div
                  key={entry.team}
                  className={`flex items-center justify-between p-4 rounded-lg ${
                    entry.rank === 1
                      ? 'bg-amber-500/10 border-2 border-amber-500/30'
                      : 'bg-slate-700/50 border border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0">
                      {entry.rank === 1 && <Trophy className="w-6 h-6 text-amber-400" />}
                      {entry.rank === 2 && <Medal className="w-6 h-6 text-slate-400" />}
                      {entry.rank === 3 && <Medal className="w-6 h-6 text-orange-600" />}
                      {entry.rank > 3 && <span className="w-6 text-center text-slate-500 font-bold block">{entry.rank}</span>}
                    </div>
                    <div>
                      <span className={`font-medium ${entry.rank === 1 ? 'text-amber-400' : 'text-white'}`}>
                        {entry.team}
                      </span>
                      {/* Show players under team */}
                      {(blindTest.players[entry.team] || []).length > 0 && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          {(blindTest.players[entry.team]).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className={`text-lg font-bold ${entry.rank === 1 ? 'text-amber-400' : 'text-purple-400'}`}>
                    {entry.score} pt{entry.score > 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>

            {/* Stats */}
            <div className="bg-slate-900/50 rounded-lg p-4 mb-6 text-center text-sm text-slate-400">
              <p>{blindTest.currentRound} manche{blindTest.currentRound > 1 ? 's' : ''} jouée{blindTest.currentRound > 1 ? 's' : ''}
                {blindTest.currentRound < blindTest.totalRounds && ` / ${blindTest.totalRounds}`}
              </p>
              <p className="mt-1">
                Créé le {new Date(blindTest.createdAt).toLocaleDateString('fr-FR')}
              </p>
            </div>
          </>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={() => generateBlindTestPDF(blindTest)}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Exporter PDF
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-6 py-3 bg-purple-500 hover:bg-purple-400 text-white rounded-lg font-medium transition-colors"
          >
            Retour à la liste
          </button>
        </div>
      </div>
    </div>
  );
}
