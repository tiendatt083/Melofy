import type { AlbumDto, TrackDto } from '@melofy/shared';
import { Play, Plus, User } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../../../shared/components/index.js';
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
      className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      <img
        src={album.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${album.title} cover`}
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

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onPlayAlbum && tracks.length > 0 && (
            <Button
              variant="primary"
              onClick={() => onPlayAlbum(tracks, album)}
              leftIcon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
            >
              {t('album.playAlbum')}
            </Button>
          )}

          {onAddAlbumToPlaylist && tracks.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => onAddAlbumToPlaylist(album, tracks)}
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              {t('common.addToPlaylist')}
            </Button>
          )}

          {firstArtistId && (
            <Link
              to={`/artist/${encodeURIComponent(firstArtistId)}`}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>{isVi ? 'Xem nghệ sĩ' : 'View artist'}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
