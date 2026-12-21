import { Info } from 'lucide-react';

/**
 * GDPR notice shown right before a user initiates the Discogs OAuth flow.
 * Connecting sends account/collection data to Discogs Inc. (United States),
 * a transfer outside the EU, so the user must be informed beforehand.
 *
 * Uses a plain anchor (new tab) rather than react-router's <Link> so the notice
 * has no Router dependency and can be dropped into any connect surface; opening
 * the policy in a new tab also avoids disrupting the in-progress connect flow.
 */
export function DiscogsTransferNotice() {
  return (
    <div className="mx-auto mb-4 max-w-sm rounded-lg border border-slate-600/50 bg-slate-700/40 p-3 text-left">
      <div className="flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-400" />
        <p className="text-xs leading-relaxed text-slate-400">
          En vous connectant, vous autorisez le partage de vos données avec{' '}
          <span className="font-medium text-slate-300">Discogs Inc.</span> (États-Unis),
          un transfert hors Union européenne.{' '}
          <a
            href="/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400 underline hover:text-amber-300"
          >
            En savoir plus
          </a>
          .
        </p>
      </div>
    </div>
  );
}

export default DiscogsTransferNotice;
