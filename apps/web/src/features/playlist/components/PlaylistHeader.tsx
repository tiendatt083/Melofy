import type { PlaylistDetailDto, TrackDto } from '@melofy/shared';
import { Pencil, Play, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../../shared/components/index.js';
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
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const tracks = playlist.tracks.map((item) => item.track);
  const trackCountLabel = isVi
    ? `${tracks.length} bài hát`
    : `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`;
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
            {t('playlist.badgeType')}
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
                <span>
                  {isVi ? 'Cập nhật' : 'Updated'} {updatedLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            aria-label={t('playlist.playAll')}
            disabled={tracks.length === 0 || !onPlayAll}
            onClick={() => onPlayAll?.(tracks)}
            className="group relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--melofy-primary)] text-white shadow-sm transition-colors duration-150 hover:bg-[var(--melofy-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
            >
              {t('playlist.playAll')}
            </span>
          </button>

          <button
            type="button"
            aria-label={t('playlist.editDetails')}
            onClick={onOpenEdit}
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
            >
              {t('playlist.editDetails')}
            </span>
          </button>

          <button
            type="button"
            aria-label={t('playlist.deletePlaylist')}
            onClick={onOpenDelete}
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--melofy-danger)]/40 bg-[var(--melofy-danger)]/10 text-[var(--melofy-danger)] transition-colors duration-150 hover:border-[var(--melofy-danger)] hover:bg-[var(--melofy-danger)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-danger)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
            >
              {t('playlist.deletePlaylist')}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
