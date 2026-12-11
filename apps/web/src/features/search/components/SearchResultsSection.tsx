import type {
  AlbumDto,
  ArtistDto,
  SearchGroup,
  SearchResponseDto,
  SearchType,
  TrackDto,
} from '@melofy/shared';
import { Loader2, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  AlbumCard,
  ArtistCard,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  TrackListHeader,
  TrackRow,
} from '../../../shared/components/index.js';
import type { GroupLoadMoreState, SearchGroupKey } from '../hooks/useSearchCatalog.js';

export interface SearchResultsSectionProps {
  results: SearchResponseDto;
  activeType: SearchType;
  groupLoadState: GroupLoadMoreState;
  onLoadMore: (groupKey: SearchGroupKey) => void;
  onClearSearch: () => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
}

function formatGroupCount(group: SearchGroup<unknown>, isVi: boolean): string {
  const count = group.items.length;
  if (isVi) {
    return group.hasMore ? `${count}+ kết quả` : `${count} kết quả`;
  }
  if (group.hasMore) {
    return `${count}+ results`;
  }
  return count === 1 ? '1 result' : `${count} results`;
}

function GroupPaginationFooter({
  groupKey,
  label,
  hasMore,
  groupLoadState,
  onLoadMore,
}: {
  groupKey: SearchGroupKey;
  label: string;
  hasMore: boolean;
  groupLoadState: GroupLoadMoreState;
  onLoadMore: (key: SearchGroupKey) => void;
}) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const isLoadingMore = groupLoadState.loading[groupKey];
  const groupError = groupLoadState.errors[groupKey];

  if (!hasMore && !groupError) {
    return null;
  }

  return (
    <div className="space-y-3 pt-1">
      {groupError && (
        <ErrorState
          title={isVi ? `Không thể tải thêm ${label}` : `Unable to load more ${label}`}
          message={
            groupError.status === 429 && groupError.retryAfter !== undefined
              ? `${groupError.message} ${isVi ? `Thử lại sau ${groupError.retryAfter} giây.` : `Try again in ${groupError.retryAfter}s.`}`
              : groupError.message
          }
          code={groupError.code}
          onRetry={() => onLoadMore(groupKey)}
        />
      )}

      {hasMore && (
        <div className="flex justify-center sm:justify-start">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onLoadMore(groupKey)}
            disabled={isLoadingMore}
            leftIcon={
              isLoadingMore ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : undefined
            }
          >
            {isLoadingMore
              ? isVi
                ? `Đang tải thêm ${label}...`
                : `Loading more ${label}...`
              : isVi
                ? `Tải thêm ${label}`
                : `Load more ${label}`}
          </Button>
        </div>
      )}
    </div>
  );
}

export function SearchResultsSection({
  results,
  activeType,
  groupLoadState,
  onLoadMore,
  onClearSearch,
  onPlayTrack,
  onPlayAlbum,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
}: SearchResultsSectionProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const tracks = results.tracks;
  const albums = results.albums;
  const artists = results.artists;

  const showTracks = Boolean(
    (activeType === 'all' || activeType === 'track') && tracks?.items.length,
  );
  const showAlbums = Boolean(
    (activeType === 'all' || activeType === 'album') && albums?.items.length,
  );
  const showArtists = Boolean(
    (activeType === 'all' || activeType === 'artist') && artists?.items.length,
  );

  if (!showTracks && !showAlbums && !showArtists) {
    return (
      <EmptyState
        title={
          isVi ? `Không có kết quả cho "${results.query}"` : `No results for "${results.query}"`
        }
        description={
          isVi
            ? 'Thử từ khóa khác, chuyển tab kết quả hoặc xóa bộ lọc tìm kiếm.'
            : 'Try another keyword, switch result tabs, or clear your search.'
        }
        icon={<Search className="h-6 w-6" aria-hidden="true" />}
        action={
          <Button variant="secondary" onClick={onClearSearch}>
            {isVi ? 'Xóa tìm kiếm' : 'Clear search'}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {showTracks && tracks && (
        <section aria-labelledby="search-tracks-heading" className="space-y-3">
          <SectionHeader
            headingId="search-tracks-heading"
            title={t('search.tracks')}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--melofy-muted)]">
                  {formatGroupCount(tracks, isVi)}
                </span>
                {!onPlayTrack && <Badge tone="neutral">Playback controls unlock in A10</Badge>}
              </div>
            }
          />

          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <TrackListHeader hasActions={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)} />

            <div className="divide-y divide-[var(--melofy-border)]/40">
              {tracks.items.map((track, index) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={index}
                  isLiked={likedTrackIds?.has(track.id) ?? false}
                  reserveActionSpace={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)}
                  onPlay={
                    onPlayTrack ? (selected) => onPlayTrack(selected, tracks.items) : undefined
                  }
                  onToggleLike={onToggleLikeTrack}
                  onAddToPlaylist={onAddTrackToPlaylist}
                />
              ))}
            </div>
          </div>

          <GroupPaginationFooter
            groupKey="tracks"
            label={isVi ? 'bài hát' : 'tracks'}
            hasMore={tracks.hasMore}
            groupLoadState={groupLoadState}
            onLoadMore={onLoadMore}
          />
        </section>
      )}

      {showAlbums && albums && (
        <section aria-labelledby="search-albums-heading" className="space-y-4">
          <SectionHeader
            headingId="search-albums-heading"
            title={
              activeType === 'all'
                ? isVi
                  ? 'Album liên quan'
                  : 'Related albums'
                : t('search.albums')
            }
            action={
              <span className="text-xs font-medium text-[var(--melofy-muted)]">
                {formatGroupCount(albums, isVi)}
              </span>
            }
          />

          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {albums.items.map((album: AlbumDto) => (
              <AlbumCard key={album.id} album={album} onPlay={onPlayAlbum} />
            ))}
          </div>

          <GroupPaginationFooter
            groupKey="albums"
            label={isVi ? 'album' : 'albums'}
            hasMore={albums.hasMore}
            groupLoadState={groupLoadState}
            onLoadMore={onLoadMore}
          />
        </section>
      )}

      {showArtists && artists && (
        <section aria-labelledby="search-artists-heading" className="space-y-4">
          <SectionHeader
            headingId="search-artists-heading"
            title={t('search.artists')}
            action={
              <span className="text-xs font-medium text-[var(--melofy-muted)]">
                {formatGroupCount(artists, isVi)}
              </span>
            }
          />

          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {artists.items.map((artist: ArtistDto) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>

          <GroupPaginationFooter
            groupKey="artists"
            label={isVi ? 'nghệ sĩ' : 'artists'}
            hasMore={artists.hasMore}
            groupLoadState={groupLoadState}
            onLoadMore={onLoadMore}
          />
        </section>
      )}
    </div>
  );
}
