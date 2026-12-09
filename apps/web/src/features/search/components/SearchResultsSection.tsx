import type {
  AlbumDto,
  ArtistDto,
  SearchGroup,
  SearchResponseDto,
  SearchType,
  TrackDto,
} from '@melofy/shared';
import { Loader2, Search } from 'lucide-react';
import {
  AlbumCard,
  ArtistCard,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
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

function formatGroupCount(group: SearchGroup<unknown>): string {
  const count = group.items.length;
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
  const isLoadingMore = groupLoadState.loading[groupKey];
  const groupError = groupLoadState.errors[groupKey];

  if (!hasMore && !groupError) {
    return null;
  }

  return (
    <div className="space-y-3 pt-1">
      {groupError && (
        <ErrorState
          title={`Unable to load more ${label}`}
          message={
            groupError.status === 429 && groupError.retryAfter !== undefined
              ? `${groupError.message} Try again in ${groupError.retryAfter}s.`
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
            {isLoadingMore ? `Loading more ${label}...` : `Load more ${label}`}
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
        title={`No results for "${results.query}"`}
        description="Try another keyword, switch result tabs, or clear your search."
        icon={<Search className="h-6 w-6" aria-hidden="true" />}
        action={
          <Button variant="secondary" onClick={onClearSearch}>
            Clear search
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
            title="Tracks"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--melofy-muted)]">
                  {formatGroupCount(tracks)}
                </span>
                {!onPlayTrack && <Badge tone="neutral">Playback controls unlock in A10</Badge>}
              </div>
            }
          />

          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
              <span className="w-8 shrink-0 text-center">#</span>
              <span className="w-10 shrink-0" />
              <span className="flex-1">Track</span>
              <span className="flex-1">Album</span>
              <span className="w-12 text-right">Time</span>
            </div>

            <div className="divide-y divide-[var(--melofy-border)]/40">
              {tracks.items.map((track, index) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={index}
                  isLiked={likedTrackIds?.has(track.id) ?? false}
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
            label="tracks"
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
            title={activeType === 'all' ? 'Related albums' : 'Albums'}
            action={
              <span className="text-xs font-medium text-[var(--melofy-muted)]">
                {formatGroupCount(albums)}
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
            label="albums"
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
            title="Artists"
            action={
              <span className="text-xs font-medium text-[var(--melofy-muted)]">
                {formatGroupCount(artists)}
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
            label="artists"
            hasMore={artists.hasMore}
            groupLoadState={groupLoadState}
            onLoadMore={onLoadMore}
          />
        </section>
      )}
    </div>
  );
}
