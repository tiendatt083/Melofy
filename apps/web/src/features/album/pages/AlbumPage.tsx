import type { AlbumDto, MusicSource, TrackDto } from '@melofy/shared';
import { Disc3, Loader2 } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { AlbumHeader } from '../components/AlbumHeader.js';
import { useAlbumDetail } from '../hooks/useAlbumDetail.js';

export interface AlbumPageProps {
  onPlayAlbum?: (tracks: readonly TrackDto[], album: AlbumDto) => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onToggleLikeTrack?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  onAddAlbumToPlaylist?: (album: AlbumDto, tracks: readonly TrackDto[]) => void;
}

function parseMusicSource(raw: string | null): MusicSource {
  return raw === 'spotify' ? 'spotify' : 'demo';
}

function AlbumSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading album" className="space-y-8">
      <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:flex-row sm:items-center">
        <Skeleton
          className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)]"
          label="Loading album cover"
        />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-32" label="Loading album release info" />
          <Skeleton className="h-8 w-60" label="Loading album title" />
          <Skeleton className="h-4 w-56" label="Loading album artist info" />
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-36" label="Loading track list header" />
        {Array.from({ length: 6 }).map((_, index) => (
          <TrackRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function AlbumPage({
  onPlayAlbum,
  onPlayTrack,
  onToggleLikeTrack,
  likedTrackIds,
  onAddTrackToPlaylist,
  onAddAlbumToPlaylist,
}: AlbumPageProps) {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const source = parseMusicSource(searchParams.get('source'));

  const {
    album,
    tracks,
    tracksPagination,
    isTracksComplete,
    totalDurationMs,
    error,
    loadMoreError,
    isLoading,
    isLoadingMoreTracks,
    reload,
    loadMoreTracks,
  } = useAlbumDetail(id, source);

  if (isLoading) {
    return <AlbumSkeleton />;
  }

  if (error) {
    const isNotFound =
      error.status === 404 || error.code === 'ALBUM_NOT_FOUND' || error.code === 'NOT_FOUND';

    if (isNotFound) {
      return (
        <EmptyState
          title="Album not found"
          description="We could not find this album in the Melofy catalog."
          icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/search"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
              >
                Explore catalog
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
              >
                Back home
              </Link>
            </div>
          }
        />
      );
    }

    return (
      <ErrorState
        title="Unable to load album"
        message={
          error.status === 429 && error.retryAfter !== undefined
            ? `${error.message} Try again in ${error.retryAfter}s.`
            : error.message
        }
        code={error.code}
        onRetry={reload}
      />
    );
  }

  if (!album) {
    return null;
  }

  const isDemo = album.source === 'demo';
  const hasMoreTracks = Boolean(tracksPagination?.hasMore);

  return (
    <div className="space-y-8">
      <AlbumHeader
        album={album}
        tracks={tracks}
        isTracksComplete={isTracksComplete}
        hasMoreTracks={hasMoreTracks}
        totalDurationMs={totalDurationMs}
        onPlayAlbum={isDemo ? onPlayAlbum : undefined}
        onAddAlbumToPlaylist={isDemo ? onAddAlbumToPlaylist : undefined}
      />

      <section aria-labelledby="album-tracklist-heading" className="space-y-3">
        <SectionHeader
          headingId="album-tracklist-heading"
          title="Track list"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {tracks.length > 0 && (
                <span className="text-xs font-medium text-[var(--melofy-muted)]">
                  {hasMoreTracks
                    ? `${tracks.length}+ tracks`
                    : `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`}
                </span>
              )}
              <Badge tone={isDemo ? 'demo' : 'spotify'}>{isDemo ? 'Demo album' : 'Spotify'}</Badge>
            </div>
          }
        />

        {tracks.length === 0 ? (
          <EmptyState
            title="No tracks available"
            description="This album currently has no listed tracks."
            icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
              <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
                <span className="w-8 shrink-0 text-center">#</span>
                <span className="w-10 shrink-0" />
                <span className="flex-1">Track</span>
                <span className="flex-1">Album</span>
                <span className="w-12 text-right">Time</span>
              </div>

              <div className="divide-y divide-[var(--melofy-border)]/40">
                {tracks.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={index}
                    isLiked={isDemo ? likedTrackIds?.has(track.id) : false}
                    onPlay={
                      isDemo && onPlayTrack
                        ? (selected) => onPlayTrack(selected, tracks)
                        : undefined
                    }
                    onToggleLike={isDemo && onToggleLikeTrack ? onToggleLikeTrack : undefined}
                    actions={
                      isDemo && onAddTrackToPlaylist
                        ? [
                            {
                              id: 'add-to-playlist',
                              label: 'Add to playlist',
                              onSelect: () => onAddTrackToPlaylist(track),
                            },
                          ]
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>

            {loadMoreError && (
              <ErrorState
                title="Unable to load more tracks"
                message={loadMoreError.message}
                code={loadMoreError.code}
                onRetry={() => {
                  void loadMoreTracks();
                }}
              />
            )}

            {hasMoreTracks && (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void loadMoreTracks();
                  }}
                  disabled={isLoadingMoreTracks}
                  leftIcon={
                    isLoadingMoreTracks ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : undefined
                  }
                >
                  {isLoadingMoreTracks ? 'Loading more tracks...' : 'Load more tracks'}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
