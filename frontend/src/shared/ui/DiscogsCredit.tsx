import { discogsReleaseUrl } from '@/shared/utils/storeUrls';

export function DiscogsCredit({ releaseId }: { releaseId?: number | null }) {
  if (!releaseId) return null;

  return (
    <a
      href={discogsReleaseUrl(releaseId)}
      target="_blank"
      rel="noopener noreferrer"
      lang="en"
      onClick={(event) => event.stopPropagation()}
      className="inline-block text-xs text-slate-300 underline underline-offset-2 hover:text-white"
    >
      Data provided by Discogs.
    </a>
  );
}

export function DiscogsNotice() {
  return (
    <p lang="en" className="mt-4 text-sm text-slate-300">
      This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs.
      {' '}‘Discogs’ is a trademark of Zink Media, LLC.
    </p>
  );
}
