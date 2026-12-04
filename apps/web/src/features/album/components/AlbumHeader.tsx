import type { AlbumDto, TrackDto } from '@melofy/shared';
import { ExternalLink, Play, Plus, User } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../../../shared/components/index.js';
import { formatReleaseYear } from '../../../shared/utils/format.js';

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
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
  }
  if (totalMinutes >= 1) {
    return `${totalMinutes} min`;
  }
  return `${Math.max(1, totalSeconds)} sec`;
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
  const isSpotify = album.source === 'spotify';
  const releaseYear = formatReleaseYear(album.releaseDate);
  const firstArtistId = album.artistIds[0];

  const trackCountText = (() => {
    if (album.totalTracks !== null) {
      return `${album.totalTracks} ${album.totalTracks === 1 ? 'track' : 'tracks'}`;
    }
    if (tracks.length > 0) {
      const suffix = hasMoreTracks ? '+' : '';
      return `${tracks.length}${suffix} ${tracks.length === 1 && !hasMoreTracks ? 'track' : 'tracks'}`;
    }
    return null;
  })();

  const formattedTotalDuration =
    isTracksComplete && totalDurationMs !== null ? formatAlbumTotalDuration(totalDurationMs) : null;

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
            {isSpotify ? 'Spotify Album' : 'Demo Album'}
            {releaseYear ? ` · ${releaseYear}` : ''}
          </span>
          <Badge tone={isSpotify ? 'spotify' : 'demo'}>{isSpotify ? 'Spotify' : 'Demo'}</Badge>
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
                      to={`/artist/${encodeURIComponent(artistId)}?source=${album.source}`}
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
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {isSpotify ? (
            <>
              {album.externalUrl && (
                <a
                  href={album.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-spotify)] px-4 py-2 text-sm font-semibold text-black transition-opacity hover:opacity-90"
                >
                  <span>Open in Spotify</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              <Badge tone="neutral">External metadata only</Badge>
            </>
          ) : (
            <>
              {onPlayAlbum && tracks.length > 0 ? (
                <Button
                  variant="primary"
                  onClick={() => onPlayAlbum(tracks, album)}
                  leftIcon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
                >
                  Play demo
                </Button>
              ) : (
                tracks.length > 0 && <Badge tone="neutral">Playback controls unlock in A10</Badge>
              )}

              {onAddAlbumToPlaylist && tracks.length > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => onAddAlbumToPlaylist(album, tracks)}
                  leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add to playlist
                </Button>
              )}

              {firstArtistId && (
                <Link
                  to={`/artist/${encodeURIComponent(firstArtistId)}?source=${album.source}`}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span>View artist</span>
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
