import type { ArtistDto } from '@melofy/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistHeaderProps {
  artist: ArtistDto;
  albumCount?: number;
  totalPlayCount?: number;
}

export function ArtistHeader({ artist, albumCount, totalPlayCount }: ArtistHeaderProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  return (
    <section
      aria-labelledby="artist-page-heading"
      className="relative flex flex-col gap-5 overflow-hidden rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/50 bg-[var(--melofy-surface)] p-5 shadow-lg sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      {artist.coverUrl && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={artist.coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="melofy-ambient-drift h-full w-full object-cover opacity-20 blur-3xl"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--melofy-surface)]/85 via-[var(--melofy-surface)]/65 to-[var(--melofy-surface)]/90" />
        </div>
      )}

      <img
        src={artist.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${artist.name} cover`}
        referrerPolicy="no-referrer"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }
        }}
        className="relative z-10 h-32 w-32 shrink-0 rounded-full bg-[var(--melofy-bg)] object-cover shadow-2xl ring-2 ring-white/15 transition-transform duration-300 hover:scale-[1.03] sm:h-40 sm:w-40"
      />

      <div className="relative z-10 min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {isVi ? 'Nghệ sĩ Melofy' : 'Melofy Artist'}
          </span>
          <Badge tone="demo">{isVi ? 'Nghệ sĩ' : 'Artist'}</Badge>
        </div>

        <div>
          <h1
            id="artist-page-heading"
            className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
          >
            {artist.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {artist.bio || t('artist.defaultBio')}
            {albumCount !== undefined && (
              <span className="ml-1.5">
                ({albumCount} {isVi ? 'album' : albumCount === 1 ? 'album' : 'albums'}
                {totalPlayCount !== undefined && totalPlayCount > 0
                  ? ` · ${formatPlayCount(totalPlayCount)}`
                  : ''}
                )
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="#artist-discography"
            className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
          >
            {t('artist.exploreAlbums')}
          </a>
        </div>
      </div>
    </section>
  );
}
