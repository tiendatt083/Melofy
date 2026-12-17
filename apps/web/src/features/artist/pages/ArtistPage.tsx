import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import { Disc3, Loader2, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  AlbumCard,
  AlbumCardSkeleton,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { useOptionalFollowedArtists } from '../../library/index.js';
import { ArtistHeader } from '../components/ArtistHeader.js';
import { useArtistDetail } from '../hooks/useArtistDetail.js';

export interface ArtistPageProps {
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
  canFollow?: boolean;
  onToggleFollowArtist?: (artist: ArtistDto) => void;
}

function ArtistSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading artist" className="space-y-8">
      <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:flex-row sm:items-center">
        <Skeleton
          className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)]"
          label="Loading artist cover"
        />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-28" label="Loading artist label" />
          <Skeleton className="h-8 w-56" label="Loading artist name" />
          <Skeleton className="h-4 w-72" label="Loading artist subtitle" />
        </div>
      </div>

      <div className="space-y-4">
        <Skeleton className="h-6 w-36" label="Loading discography header" />
        <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <AlbumCardSkeleton key={index} />
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-44" label="Loading tracks header" />
        {Array.from({ length: 4 }).map((_, index) => (
          <TrackRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function ArtistPage({
  onPlayTrack,
  onPlayAlbum,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
  canFollow = true,
  onToggleFollowArtist,
}: ArtistPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { id } = useParams<{ id: string }>();
  const { status: authStatus, user } = useAuthSession();
  const followedCtx = useOptionalFollowedArtists();

  const {
    artist,
    albums,
    albumsPagination,
    tracks,
    error,
    tracksError,
    loadMoreError,
    isLoading,
    isTracksLoading,
    isLoadingMoreAlbums,
    reload,
    loadMoreAlbums,
  } = useArtistDetail(id);

  if (isLoading) {
    return <ArtistSkeleton />;
  }

  if (error) {
    const isNotFound =
      error.status === 404 || error.code === 'ARTIST_NOT_FOUND' || error.code === 'NOT_FOUND';

    if (isNotFound) {
      return (
        <EmptyState
          title={isVi ? 'Không tìm thấy nghệ sĩ' : 'Artist not found'}
          description={
            isVi
              ? 'Chúng tôi không tìm thấy nghệ sĩ này trong danh mục Melofy.'
              : 'We could not find this artist in the Melofy catalog.'
          }
          icon={<UserX className="h-6 w-6" aria-hidden="true" />}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/search"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
              >
                {t('common.exploreCatalog')}
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
              >
                {t('common.backHome')}
              </Link>
            </div>
          }
        />
      );
    }

    return (
      <ErrorState
        title={isVi ? 'Không thể tải nghệ sĩ' : 'Unable to load artist'}
        message={
          error.status === 429 && error.retryAfter !== undefined
            ? `${error.message} ${isVi ? `Thử lại sau ${error.retryAfter} giây.` : `Try again in ${error.retryAfter}s.`}`
            : error.message
        }
        code={error.code}
        onRetry={reload}
      />
    );
  }

  if (!artist) {
    return null;
  }

  const totalPlayCount = tracks.reduce((sum, track) => sum + Math.max(0, track.playCount), 0);
  const isOwnArtist =
    authStatus === 'authenticated' &&
    Boolean(user?.id) &&
    Boolean(artist.ownerUserId) &&
    artist.ownerUserId === user?.id;
  const followHandler = onToggleFollowArtist ?? followedCtx?.toggleFollow;
  const showFollowButton = canFollow && !isOwnArtist && Boolean(followHandler);

  return (
    <div className="space-y-8">
      <ArtistHeader
        artist={artist}
        albumCount={albums.length}
        totalPlayCount={totalPlayCount}
        followerCount={followedCtx?.getFollowerCount(artist) ?? artist.followerCount}
        isFollowing={followedCtx?.isFollowing(artist.id) ?? false}
        isFollowPending={followedCtx?.pendingArtistIds.has(artist.id) ?? false}
        canFollow={showFollowButton}
        onToggleFollow={followHandler ? (target) => void followHandler(target) : undefined}
      />

      <section
        id="artist-discography"
        aria-labelledby="artist-discography-heading"
        className="space-y-4"
      >
        <SectionHeader
          headingId="artist-discography-heading"
          title={t('artist.discography')}
          action={
            <span className="text-xs font-medium text-[var(--melofy-muted)]">
              {albumsPagination?.hasMore
                ? `${albums.length}+ ${isVi ? 'album' : 'albums'}`
                : isVi
                  ? `${albums.length} album`
                  : `${albums.length} albums`}
            </span>
          }
        />

        {albums.length === 0 ? (
          <EmptyState
            title={t('artist.noAlbumsTitle')}
            description={t('artist.noAlbumsDesc')}
            icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
              {albums.map((album) => (
                <AlbumCard key={album.id} album={album} onPlay={onPlayAlbum} />
              ))}
            </div>

            {loadMoreError && (
              <ErrorState
                title={isVi ? 'Không thể tải thêm album' : 'Unable to load more albums'}
                message={loadMoreError.message}
                code={loadMoreError.code}
                onRetry={() => {
                  void loadMoreAlbums();
                }}
              />
            )}

            {albumsPagination?.hasMore && (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void loadMoreAlbums();
                  }}
                  disabled={isLoadingMoreAlbums}
                  leftIcon={
                    isLoadingMoreAlbums ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : undefined
                  }
                >
                  {isLoadingMoreAlbums
                    ? isVi
                      ? 'Đang tải thêm album...'
                      : 'Loading more albums...'
                    : isVi
                      ? 'Tải thêm album'
                      : 'Load more albums'}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {albums.length > 0 && (
        <section aria-labelledby="artist-tracks-heading" className="space-y-3">
          <SectionHeader
            headingId="artist-tracks-heading"
            title={isVi ? 'Bài hát từ các album' : 'Tracks from albums'}
            action={<Badge tone="demo">{isVi ? 'Danh mục bài hát' : 'Catalog tracks'}</Badge>}
          />

          {isTracksLoading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Loading album tracks"
              className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3"
            >
              {Array.from({ length: 4 }).map((_, index) => (
                <TrackRowSkeleton key={index} />
              ))}
            </div>
          ) : tracksError ? (
            <ErrorState
              title={isVi ? 'Không thể tải bài hát từ album' : 'Unable to load album tracks'}
              message={tracksError.message}
              code={tracksError.code}
              onRetry={reload}
            />
          ) : tracks.length > 0 ? (
            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
              <TrackListHeader hasActions={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)} />

              <div className="divide-y divide-[var(--melofy-border)]/40">
                {tracks.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={index}
                    isLiked={likedTrackIds?.has(track.id) ?? false}
                    reserveActionSpace={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)}
                    onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                    onToggleLike={onToggleLikeTrack}
                    onAddToPlaylist={onAddTrackToPlaylist}
                  />
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title={isVi ? 'Không tìm thấy bài hát' : 'No tracks found'}
              description={
                isVi
                  ? 'Không có bài hát nào trong các album hiện có của nghệ sĩ này.'
                  : "No tracks are available across this artist's listed albums."
              }
              icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
            />
          )}
        </section>
      )}
    </div>
  );
}
