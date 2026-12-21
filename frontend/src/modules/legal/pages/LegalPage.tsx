import { useState, useEffect } from 'react';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router';
import DOMPurify from 'dompurify';
import { legalApi } from '@/modules/legal/api/legalApi';
import type { LegalPage as LegalPageData } from '@/modules/legal/api/legalApi';
import { DiscogsNotice } from '@/shared/ui/DiscogsCredit';

interface LegalPageProps {
  slug: string;
}

export function LegalPage({ slug }: LegalPageProps) {
  const navigate = useNavigate();
  const [page, setPage] = useState<LegalPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    legalApi.getPage(slug)
      .then(setPage)
      .catch(() => setError('Page introuvable ou indisponible.'))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="min-h-screen bg-slate-900 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour
        </button>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400">
            <AlertCircle className="w-5 h-5 shrink-0" />
            {error}
          </div>
        )}

        {page && (
          <div className="bg-slate-800 rounded-xl p-6 md:p-8 border border-slate-700">
            <h1 className="text-2xl font-bold text-white mb-2">{page.title}</h1>
            <p className="text-slate-400 text-sm mb-6">
              Dernière mise à jour : {new Date(page.updatedAt).toLocaleDateString('fr-FR', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </p>
            {page.content ? (
              <div
                className="prose prose-invert prose-sm max-w-none prose-headings:text-white prose-p:text-slate-300 prose-li:text-slate-300 prose-a:text-amber-400 prose-a:hover:text-amber-300"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(page.content) }}
              />
            ) : (
              <p className="text-slate-400 italic">Cette page n'a pas encore de contenu. Revenez bientôt.</p>
            )}
          </div>
        )}
        {slug === 'cgu' && <DiscogsNotice />}
      </div>
    </div>
  );
}

export default LegalPage;
