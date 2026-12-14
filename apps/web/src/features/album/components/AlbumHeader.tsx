import type { AlbumDto, TrackDto } from '@melofy/shared';
import { Play, Plus, User } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, TooltipIconButton } from '../../../shared/components/index.js';
import {
  formatPlayCount,
  formatReleaseYear,
  formatTotalDuration,
} from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AlbumHeaderProps {
  album: AlbumDto;
  tracks: readonly TrackDto[];
  isTracksComplete: boolean;
  hasMoreTracks: boolean;
  totalDurationMs: number | null;
  onPlayAlbum?: (tracks: readonly TrackDto[], album: AlbumDto) => void;
  onAddAlbumToPlaylist?: (album: AlbumDto, tracks: readonly TrackDto[]) => void;
}

export function formatAlbumTotalDuration(totalMs: number): string {
  return formatTotalDuration(totalMs);
}

export function AlbumHeader({
  album,
  tracks,
  isTracksComplete,
  hasMoreTracks,
  totalDurationMs,
  onPlayAlbum,
  onAddAlbumToPlaylist,
}: AlbumHeaderProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const releaseYear = formatReleaseYear(album.releaseDate);
  const firstArtistId = album.artistIds[0];

  const trackCountText = (() => {
    if (album.totalTracks !== null) {
      return isVi
        ? `${album.totalTracks} bài hát`
        : `${album.totalTracks} ${album.totalTracks === 1 ? 'track' : 'tracks'}`;
    }
    if (tracks.length > 0) {
      const suffix = hasMoreTracks ? '+' : '';
      return isVi
        ? `${tracks.length}${suffix} bài hát`
        : `${tracks.length}${suffix} ${tracks.length === 1 && !hasMoreTracks ? 'track' : 'tracks'}`;
    }
    return null;
  })();

  const formattedTotalDuration =
    isTracksComplete && totalDurationMs !== null ? formatAlbumTotalDuration(totalDurationMs) : null;
  const totalPlayCount = tracks.reduce((sum, track) => sum + Math.max(0, track.playCount), 0);

  return (
    <section
      aria-labelledby="album-page-heading"
      className="relative flex flex-col gap-5 overflow-hidden rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/50 bg-[var(--melofy-surface)] p-5 shadow-lg sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      {album.coverUrl && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={album.coverUrl}
            alt=""
            className="melofy-ambient-drift h-full w-full object-cover opacity-20 blur-3xl"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--melofy-surface)]/85 via-[var(--melofy-surface)]/65 to-[var(--melofy-surface)]/90" />
        </div>
      )}

      <img
        src={album.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${album.title} cover`}
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }
        }}
        className="relative z-10 h-32 w-32 shrink-0 rounded-[var(--melofy-radius-md)] bg-[var(--melofy-bg)] object-cover shadow-2xl ring-1 ring-white/10 transition-transform duration-300 hover:scale-[1.02] sm:h-40 sm:w-40"
      />

      <div className="relative z-10 min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {t('album.typeEyebrow')}
            {releaseYear ? ` · ${releaseYear}` : ''}
          </span>
          <Badge tone="demo">{t('album.badge')}</Badge>
        </div>

        <div>
          <h1
            id="album-page-heading"
            className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
          >
            {album.title}
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-[var(--melofy-muted)]">
            {album.artistNames.map((artistName, index) => {
              const artistId = album.artistIds[index];
              return (
                <Fragment key={`${artistId ?? artistName}-${index}`}>
                  {index > 0 && <span aria-hidden="true">,</span>}
                  {artistId ? (
                    <Link
                      to={`/artist/${encodeURIComponent(artistId)}`}
                      className="font-medium text-[var(--melofy-text)] hover:text-[var(--melofy-accent)] hover:underline"
                    >
                      {artistName}
                    </Link>
                  ) : (
                    <span className="font-medium text-[var(--melofy-text)]">{artistName}</span>
                  )}
                </Fragment>
              );
            })}

            {trackCountText && (
              <>
                {album.artistNames.length > 0 && <span aria-hidden="true">·</span>}
                <span>{trackCountText}</span>
              </>
            )}

            {formattedTotalDuration && (
              <>
                {(album.artistNames.length > 0 || trackCountText) && (
                  <span aria-hidden="true">·</span>
                )}
                <span>{formattedTotalDuration}</span>
              </>
            )}

            {tracks.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatPlayCount(totalPlayCount)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {onPlayAlbum && tracks.length > 0 && (
            <TooltipIconButton
              variant="primary"
              size="lg"
              tooltipAlign="left"
              label={t('album.playAlbum')}
              onClick={() => onPlayAlbum(tracks, album)}
              icon={<Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
            />
          )}

          {onAddAlbumToPlaylist && tracks.length > 0 && (
            <TooltipIconButton
              variant="secondary"
              size="md"
              label={t('common.addToPlaylist')}
              onClick={() => onAddAlbumToPlaylist(album, tracks)}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            />
          )}

          {firstArtistId && (
            <Link
              to={`/artist/${encodeURIComponent(firstArtistId)}`}
              aria-label={isVi ? 'Xem nghệ sĩ' : 'View artist'}
              className="group relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
              >
                {isVi ? 'Xem nghệ sĩ' : 'View artist'}
              </span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
