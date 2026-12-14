import type { AlbumDto, TrackDto } from '@melofy/shared';
import { Compass, Disc3, Play, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  fetchForYou,
  RecommendationSection,
  useRecommendations,
} from '../../recommendations/index.js';
import { HomeChartPanel } from '../components/HomeChartPanel.js';
import { HomeHero } from '../components/HomeHero.js';
import { useHomeData } from '../hooks/useHomeData.js';

export interface HomePageProps {
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
}

const DISCOVERY_TOPICS = [
  { labelVi: 'BXH Thịnh Hành', labelEn: 'Top Charts', to: '/top' },
  { labelVi: 'Album Mới', labelEn: 'New Albums', to: '/search?type=album' },
  { labelVi: 'Nghệ Sĩ Hot', labelEn: 'Hot Artists', to: '/search?type=artist' },
  { labelVi: 'Lofi & Chill', labelEn: 'Lofi & Chill', to: '/search?q=lofi' },
  { labelVi: 'Piano Acoustic', labelEn: 'Piano & Acoustic', to: '/search?q=piano' },
  { labelVi: 'Electronic', labelEn: 'Electronic', to: '/search?q=electronic' },
] as const;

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

function getGreetingLabel(isVi: boolean): string {
  const hour = new Date().getHours();
  if (hour < 12) return isVi ? 'Chào buổi sáng' : 'Good morning';
  if (hour < 18) return isVi ? 'Chào buổi chiều' : 'Good afternoon';
  return isVi ? 'Chào buổi tối' : 'Good evening';
}

export function HomePage({
  onPlayTrack,
  onPlayAlbum,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
}: HomePageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.language.startsWith('vi');
  const { status: authStatus, user } = useAuthSession();
  const isAdmin = authStatus === 'authenticated' && user?.role === 'ADMIN';
  const { data, topTracks, recentHistory, error, isLoading, reload } = useHomeData();
  const forYou = useRecommendations(authStatus === 'authenticated' ? 'for-you' : null, fetchForYou);
  const hasRowActions = Boolean(onToggleLikeTrack || onAddTrackToPlaylist);

  if (isLoading) {
    return <HomeSkeleton />;
  }

  if (error) {
    return (
      <ErrorState
        title={
          t('home.discoverAlbums') === 'Khám phá album'
            ? 'Không thể tải danh mục Trang chủ'
            : 'Unable to load Home catalog'
        }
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
        title={t('home.noCatalogTitle')}
        description={t('home.noCatalogDesc')}
        icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
        action={<Button onClick={reload}>{t('common.refreshCatalog')}</Button>}
      />
    );
  }

  const quickPlayTracks = tracks.slice(0, 6);

  return (
    <div className="space-y-8">
      {data.hero && <HomeHero hero={data.hero} albums={albums} onPlayAlbum={onPlayAlbum} />}

      {/* NhacCuaTui-style quick topic & listen bar */}
      <section
        aria-label={t('home.moodsHeading')}
        className="space-y-4 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/80 bg-[var(--melofy-surface)]/75 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
            <h2 className="text-lg font-bold tracking-tight text-[var(--melofy-text)] sm:text-xl">
              {getGreetingLabel(isVi)}
            </h2>
            {user?.displayName && (
              <span className="rounded-full bg-[var(--melofy-bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--melofy-muted)]">
                {user.displayName}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DISCOVERY_TOPICS.map((topic) => (
              <Link
                key={topic.to}
                to={topic.to}
                className="rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)] hover:text-[var(--melofy-accent)]"
              >
                {isVi ? topic.labelVi : topic.labelEn}
              </Link>
            ))}
          </div>
        </div>

        {quickPlayTracks.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
              {t('home.quickListen')}
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {quickPlayTracks.map((track) => (
                <button
                  key={`quick-${track.id}`}
                  type="button"
                  aria-label={`Quick play ${track.title}`}
                  disabled={!onPlayTrack}
                  onClick={() => onPlayTrack?.(track, tracks)}
                  className="group flex items-center gap-3 overflow-hidden rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)]/70 bg-[var(--melofy-bg-elevated)]/90 pr-3 text-left transition-colors hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] disabled:cursor-default"
                >
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden bg-[var(--melofy-surface-muted)]">
                    {track.coverUrl ? (
                      <img src={track.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Disc3 className="h-5 w-5 text-[var(--melofy-muted)]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-[var(--melofy-muted)]">
                      {track.artistNames.join(', ')}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--melofy-accent)] text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {authStatus === 'authenticated' && (
        <RecommendationSection
          headingId="home-recommended-for-you"
          title="Recommended for you"
          subtitle="Based on what you and other listeners like, add to playlists and play."
          state={forYou}
          onPlay={onPlayTrack}
        />
      )}

      {albums.length > 0 && (
        <section aria-labelledby="home-discover-albums" className="space-y-4">
          <SectionHeader
            headingId="home-discover-albums"
            title={t('home.discoverAlbums')}
            action={
              <Link
                to="/search?type=album"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                {t('home.viewAll')}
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

      {/* NhacCuaTui signature 2-column core: Fresh Picks + Melofy Top Chart (BXH) */}
      {tracks.length > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section aria-labelledby="home-fresh-picks" className="space-y-3 xl:col-span-7">
            <SectionHeader
              headingId="home-fresh-picks"
              title={t('home.freshPicks')}
              action={<Badge tone="demo">{t('home.catalogPicks')}</Badge>}
            />

            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
              <TrackListHeader hasActions={hasRowActions} />

              <div className="divide-y divide-[var(--melofy-border)]/40">
                {tracks.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={index}
                    isLiked={likedTrackIds?.has(track.id) ?? false}
                    reserveActionSpace={hasRowActions}
                    onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                    onToggleLike={onToggleLikeTrack}
                    onAddToPlaylist={onAddTrackToPlaylist}
                  />
                ))}
              </div>
            </div>
          </section>

          <div className="xl:col-span-5">
            <HomeChartPanel items={topTracks} fallbackTracks={tracks} onPlayTrack={onPlayTrack} />
          </div>
        </div>
      )}

      {artists.length > 0 && (
        <section aria-labelledby="home-featured-artists" className="space-y-4">
          <SectionHeader
            headingId="home-featured-artists"
            title={t('home.featuredArtists')}
            action={
              <Link
                to="/search?type=artist"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                {t('home.viewAll')}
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

      {authStatus === 'authenticated' && !isAdmin && recentHistory.length > 0 && (
        <section aria-labelledby="home-recently-played" className="space-y-3">
          <SectionHeader
            headingId="home-recently-played"
            title={t('home.recentlyPlayed')}
            action={
              <Link
                to="/recently-played"
                className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
              >
                {t('home.viewAll')}
              </Link>
            }
          />
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <TrackListHeader hasActions={hasRowActions} />
            <div className="divide-y divide-[var(--melofy-border)]/40">
              {recentHistory.map((item, index) => (
                <TrackRow
                  key={item.id}
                  track={item.track}
                  index={index}
                  isLiked={likedTrackIds?.has(item.track.id) ?? false}
                  reserveActionSpace={hasRowActions}
                  onPlay={onPlayTrack ? (selected) => onPlayTrack(selected) : undefined}
                  onToggleLike={onToggleLikeTrack}
                  onAddToPlaylist={onAddTrackToPlaylist}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)]/70 bg-[var(--melofy-surface)]/60 px-4 py-3 text-xs text-[var(--melofy-muted)]">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
          <span>
            {isVi
              ? 'Melofy — Nền tảng nghe nhạc & xuất bản âm thanh tự chủ.'
              : 'Melofy — Self-hosted audio discovery and creator publishing.'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-medium">
          <Link to="/top" className="hover:text-[var(--melofy-text)]">
            {t('nav.topMusic')}
          </Link>
          <Link to="/search" className="hover:text-[var(--melofy-text)]">
            {t('nav.search')}
          </Link>
          <Link to="/queue" className="hover:text-[var(--melofy-text)]">
            {t('nav.queue')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
