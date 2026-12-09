import type { TrackDto } from '@melofy/shared';
import { Heart, Play, Shuffle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackRow,
  TrackRowSkeleton,
  notify,
} from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { formatTotalDuration } from '../../../shared/utils/format.js';
import { useOptionalLikedSongs } from '../context/LikedSongsContext.js';
import { useLikedSongsList } from '../hooks/useLikedSongsList.js';
import { DEFAULT_LIKED_PAGE_LIMIT, unlikeTrack } from '../services/likedApi.js';

export interface LikedSongsPageProps {
  pageSize?: number;
  onPlayAll?: (tracks: readonly TrackDto[]) => void;
  onShufflePlay?: (tracks: readonly TrackDto[]) => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
}

function LikedSongsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading liked songs" className="space-y-6">
      <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:flex-row sm:items-center">
        <Skeleton
          className="h-32 w-32 shrink-0 rounded-[var(--melofy-radius-md)] sm:h-40 sm:w-40"
          label="Loading favorites cover"
        />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-32" label="Loading collection eyebrow" />
          <Skeleton className="h-8 w-44" label="Loading favorites title" />
          <Skeleton className="h-4 w-52" label="Loading saved tracks count" />
        </div>
      </div>

      <div className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <TrackRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function LikedSongsPage({
  pageSize = DEFAULT_LIKED_PAGE_LIMIT,
  onPlayAll,
  onShufflePlay,
  onPlayTrack,
  onAddTrackToPlaylist,
  activeTrackId = null,
  isPlayerPlaying = false,
}: LikedSongsPageProps) {
  const likedContext = useOptionalLikedSongs();
  const [unlikingTrackId, setUnlikingTrackId] = useState<string | null>(null);
  const initialRevisionRef = useRef<number | null>(null);

  const {
    entries,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
    removeEntryByTrackId,
  } = useLikedSongsList(pageSize);

  const contextRevision = likedContext?.revision ?? 0;

  useEffect(() => {
    if (initialRevisionRef.current === null) {
      initialRevisionRef.current = contextRevision;
      return;
    }
    if (contextRevision !== initialRevisionRef.current) {
      initialRevisionRef.current = contextRevision;
      reload();
    }
  }, [contextRevision, reload]);

  const tracks = entries.map((entry) => entry.track);
  const totalDurationMs = tracks.reduce((sum, track) => sum + Math.max(0, track.durationMs), 0);
  const formattedDuration =
    tracks.length > 0 && !pagination?.hasMore ? formatTotalDuration(totalDurationMs) : null;

  const handleUnlike = async (track: TrackDto) => {
    if (unlikingTrackId === track.id) {
      return;
    }

    if (likedContext) {
      setUnlikingTrackId(track.id);
      const stillLiked = await likedContext.toggleLike(track);
      setUnlikingTrackId(null);
      if (!stillLiked) {
        removeEntryByTrackId(track.id);
      }
      return;
    }

    setUnlikingTrackId(track.id);
    try {
      await unlikeTrack(track.id);
      removeEntryByTrackId(track.id);
      notify.success(`Removed "${track.title}" from Liked Songs.`);
    } catch (err) {
      const apiError = normalizeAxiosError(err);
      notify.error(`Unable to remove track: ${apiError.message}`);
    } finally {
      setUnlikingTrackId(null);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow="Your Library"
        title="Liked Songs"
        subtitle="All your saved tracks, in one place."
      />

      {isLoading && <LikedSongsSkeleton />}

      {!isLoading && error && (
        <ErrorState
          title="Unable to load Liked Songs"
          message={error.message}
          code={error.code}
          onRetry={reload}
        />
      )}

      {!isLoading && !error && entries.length === 0 && (
        <EmptyState
          title="No liked songs yet"
          description="Tap the heart icon on any track across Melofy to save your favorites here."
          icon={<Heart className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/search"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
            >
              Explore catalog
            </Link>
          }
        />
      )}

      {!isLoading && !error && entries.length > 0 && (
        <>
          <section
            aria-labelledby="liked-collection-heading"
            className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
          >
            <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-[var(--melofy-radius-md)] bg-gradient-to-br from-[#7C3AED] via-[#5B21B6] to-[#1E1B4B] text-white shadow-md sm:h-40 sm:w-40">
              <Heart className="h-14 w-14 fill-current opacity-95" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
                  Personal Collection
                </span>
                <Badge tone="neutral">Private</Badge>
              </div>

              <div className="space-y-1">
                <h2
                  id="liked-collection-heading"
                  className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
                >
                  Favorites
                </h2>
                <p className="text-sm text-[var(--melofy-muted)]">
                  {entries.length}
                  {pagination?.hasMore ? '+' : ''}{' '}
                  {entries.length === 1 && !pagination?.hasMore ? 'saved track' : 'saved tracks'}
                  {formattedDuration ? ` · ${formattedDuration}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button
                  variant="primary"
                  disabled={!onPlayAll}
                  onClick={() => onPlayAll?.(tracks)}
                  leftIcon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
                >
                  Play all
                </Button>
                {onShufflePlay && (
                  <Button
                    variant="secondary"
                    disabled={tracks.length < 2}
                    onClick={() => onShufflePlay(tracks)}
                    leftIcon={<Shuffle className="h-4 w-4" aria-hidden="true" />}
                  >
                    Shuffle
                  </Button>
                )}
              </div>
            </div>
          </section>

          <section aria-label="Liked tracks list" className="space-y-4">
            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
              <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
                <span className="w-8 text-center">#</span>
                <span className="w-10 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">Track</span>
                <span className="min-w-0 flex-1">Album</span>
                <span className="shrink-0">Plays</span>
                <span className="shrink-0">Time</span>
              </div>

              <div className="mt-1 divide-y divide-[var(--melofy-border)]/40">
                {entries.map((entry, index) => {
                  const isCurrent = activeTrackId === entry.track.id;
                  const isPending =
                    unlikingTrackId === entry.track.id ||
                    Boolean(likedContext?.pendingTrackIds.has(entry.track.id));
                  return (
                    <TrackRow
                      key={entry.id}
                      track={entry.track}
                      index={index}
                      showAlbum
                      isActive={isCurrent}
                      isPlaying={isCurrent && isPlayerPlaying}
                      isLiked
                      likeDisabled={isPending}
                      onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                      onToggleLike={(selected) => void handleUnlike(selected)}
                      onAddToPlaylist={onAddTrackToPlaylist}
                    />
                  );
                })}
              </div>
            </div>

            {(pagination?.hasMore || loadMoreError) && (
              <div className="flex flex-col items-center gap-3 pt-2">
                {loadMoreError && (
                  <p role="alert" className="text-xs text-[var(--melofy-danger)]">
                    {loadMoreError.message}
                  </p>
                )}
                {pagination?.hasMore && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void loadMore()}
                    isLoading={isLoadingMore}
                    loadingText="Loading liked songs..."
                  >
                    Load more
                  </Button>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
