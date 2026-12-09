import type { AlbumDto, TrackDto } from '@melofy/shared';
import { Disc3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AlbumCard,
  AlbumCardSkeleton,
  ArtistCard,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { HomeHero } from '../components/HomeHero.js';
import { useHomeData } from '../hooks/useHomeData.js';

export interface HomePageProps {
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
}

function HomeSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading home page">
      <Skeleton className="h-56 w-full rounded-[var(--melofy-radius-lg)]" label="Loading hero" />

      <div className="space-y-4">
        <Skeleton className="h-6 w-44" label="Loading albums header" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <AlbumCardSkeleton key={i} />
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-36" label="Loading tracks header" />
        {Array.from({ length: 4 }).map((_, i) => (
          <TrackRowSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function HomePage({
  onPlayTrack,
  onPlayAlbum,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
}: HomePageProps) {
  const { status: authStatus } = useAuthSession();
  const { data, recentHistory, error, isLoading, reload } = useHomeData();

  if (isLoading) {
    return <HomeSkeleton />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load Home catalog"
        message={error.message}
        code={error.code}
        onRetry={reload}
      />
    );
  }

  const albums = data?.sections.discoverAlbums ?? [];
  const tracks = data?.sections.freshPicks ?? [];
  const artists = data?.sections.featuredArtists ?? [];
  const isEmpty = albums.length === 0 && tracks.length === 0 && artists.length === 0;

  if (!data || isEmpty) {
    return (
      <EmptyState
        title="No catalog items available"
        description="The Melofy catalog returned no albums, tracks, or artists."
        icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
        action={<Button onClick={reload}>Refresh catalog</Button>}
      />
    );
  }

  return (
    <div className="space-y-8">
      {data.hero && <HomeHero hero={data.hero} />}

      {albums.length > 0 && (
        <section aria-labelledby="home-discover-albums" className="space-y-4">
          <SectionHeader
            headingId="home-discover-albums"
            title="Discover albums"
            action={
              <Link
                to="/search?type=album"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                View all →
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} onPlay={onPlayAlbum} />
            ))}
          </div>
        </section>
      )}

      {tracks.length > 0 && (
        <section aria-labelledby="home-fresh-picks" className="space-y-3">
          <SectionHeader
            headingId="home-fresh-picks"
            title="Fresh picks"
            action={<Badge tone="demo">Catalog picks</Badge>}
          />

          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
              <span className="w-8 shrink-0 text-center">#</span>
              <span className="w-10 shrink-0" />
              <span className="flex-1">Track</span>
              <span className="flex-1">Album</span>
              <span className="hidden w-24 text-right sm:block">Plays</span>
              <span className="w-12 text-right">Time</span>
            </div>

            <div className="divide-y divide-[var(--melofy-border)]/40">
              {tracks.map((track, index) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={index}
                  isLiked={likedTrackIds?.has(track.id) ?? false}
                  onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                  onToggleLike={onToggleLikeTrack}
                  onAddToPlaylist={onAddTrackToPlaylist}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {artists.length > 0 && (
        <section aria-labelledby="home-featured-artists" className="space-y-4">
          <SectionHeader
            headingId="home-featured-artists"
            title="Featured artists"
            action={
              <Link
                to="/search?type=artist"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                View all →
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </section>
      )}

      {authStatus === 'authenticated' && recentHistory.length > 0 && (
        <section aria-labelledby="home-recently-played" className="space-y-3">
          <SectionHeader
            headingId="home-recently-played"
            title="Recently played"
            action={
              <Link
                to="/recently-played"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                View all →
              </Link>
            }
          />
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            {recentHistory.map((item, index) => (
              <TrackRow
                key={item.id}
                track={item.track}
                index={index}
                isLiked={likedTrackIds?.has(item.track.id) ?? false}
                onPlay={onPlayTrack ? (selected) => onPlayTrack(selected) : undefined}
                onToggleLike={onToggleLikeTrack}
                onAddToPlaylist={onAddTrackToPlaylist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
