import type { ArtistDto } from '@melofy/shared';
import { ExternalLink, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/index.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistHeaderProps {
  artist: ArtistDto;
  albumCount?: number;
}

export function ArtistHeader({ artist, albumCount }: ArtistHeaderProps) {
  const isSpotify = artist.source === 'spotify';

  return (
    <section
      aria-labelledby="artist-page-heading"
      className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      <img
        src={artist.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${artist.name} cover`}
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }
        }}
        className="h-32 w-32 shrink-0 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] object-cover sm:h-40 sm:w-40"
      />

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {isSpotify ? 'Spotify Artist' : 'Demo Artist'}
          </span>
          <Badge tone={isSpotify ? 'spotify' : 'demo'}>{isSpotify ? 'Spotify' : 'Demo'}</Badge>
        </div>

        <div>
          <h1
            id="artist-page-heading"
            className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
          >
            {artist.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            Explore the artist&apos;s albums and tracks.
            {albumCount !== undefined && (
              <span className="ml-1.5">
                ({albumCount} {albumCount === 1 ? 'album' : 'albums'})
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="#artist-discography"
            className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
          >
            Explore albums
          </a>

          {isSpotify && artist.externalUrl ? (
            <a
              href={artist.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
            >
              <span>Open in Spotify</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <Link
              to="/search"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search catalog</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
