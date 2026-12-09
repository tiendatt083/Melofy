import type { PlaylistDetailDto, TrackDto } from '@melofy/shared';
import { Pencil, Play, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../../../shared/components/index.js';
import { formatShortDate, formatTotalDuration } from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface PlaylistHeaderProps {
  playlist: PlaylistDetailDto;
  onPlayAll?: (tracks: readonly TrackDto[]) => void;
  onOpenEdit: () => void;
  onOpenDelete: () => void;
}

function PlaylistCover({ playlist }: { playlist: PlaylistDetailDto }) {
  const trackCovers = playlist.tracks
    .map((item) => item.track.coverUrl)
    .filter((url): url is string => Boolean(url));

  if (trackCovers.length >= 4) {
    return (
      <div
        data-testid="playlist-cover-mosaic"
        className="grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] sm:h-40 sm:w-40"
      >
        {trackCovers.slice(0, 4).map((coverUrl, idx) => (
          <img
            key={`${coverUrl}-${idx}`}
            src={coverUrl}
            alt={`${playlist.name} cover tile ${idx + 1}`}
            onError={(event) => {
              if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                event.currentTarget.src = PLACEHOLDER_COVER;
              }
            }}
            className="h-full w-full object-cover"
          />
        ))}
      </div>
    );
  }

  const singleCover = trackCovers[0] ?? PLACEHOLDER_COVER;
  return (
    <img
      src={singleCover}
      alt={`${playlist.name} cover`}
      onError={(event) => {
        if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
          event.currentTarget.src = PLACEHOLDER_COVER;
        }
      }}
      className="h-32 w-32 shrink-0 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] object-cover sm:h-40 sm:w-40"
    />
  );
}

export function PlaylistHeader({
  playlist,
  onPlayAll,
  onOpenEdit,
  onOpenDelete,
}: PlaylistHeaderProps) {
  const tracks = playlist.tracks.map((item) => item.track);
  const trackCountLabel = `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`;
  const totalDurationMs = tracks.reduce((sum, track) => sum + Math.max(0, track.durationMs), 0);
  const formattedDuration = tracks.length > 0 ? formatTotalDuration(totalDurationMs) : null;
  const updatedLabel = formatShortDate(playlist.updatedAt);

  return (
    <section
      aria-labelledby="playlist-page-heading"
      className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      <PlaylistCover playlist={playlist} />

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            Private Playlist
          </span>
          <Badge tone="neutral">v{playlist.version}</Badge>
        </div>

        <div className="space-y-1">
          <h1
            id="playlist-page-heading"
            className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
          >
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="max-w-2xl text-sm text-[var(--melofy-muted)]">{playlist.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-0.5 text-sm text-[var(--melofy-muted)]">
            <span className="font-medium text-[var(--melofy-text)]">{trackCountLabel}</span>
            {formattedDuration && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formattedDuration}</span>
              </>
            )}
            {updatedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>Updated {updatedLabel}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Button
            variant="primary"
            disabled={tracks.length === 0 || !onPlayAll}
            onClick={() => onPlayAll?.(tracks)}
            leftIcon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
          >
            Play all
          </Button>
          <Button
            variant="secondary"
            onClick={onOpenEdit}
            leftIcon={<Pencil className="h-4 w-4" aria-hidden="true" />}
          >
            Edit details
          </Button>
          <Button
            variant="secondary"
            onClick={onOpenDelete}
            leftIcon={<Trash2 className="h-4 w-4 text-[var(--melofy-danger)]" aria-hidden="true" />}
            className="text-[var(--melofy-danger)] hover:border-[var(--melofy-danger)]"
          >
            Delete playlist
          </Button>
          <Link
            to="/library"
            className="inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] px-3 py-2 text-sm font-medium text-[var(--melofy-muted)] transition-colors hover:text-[var(--melofy-text)]"
          >
            Back to library
          </Link>
        </div>
      </div>
    </section>
  );
}
