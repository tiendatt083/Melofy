import { ListMusic, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlbumCardSkeleton,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
} from '../../../shared/components/index.js';
import { CreatePlaylistModal, DEFAULT_PLAYLISTS_PAGE_LIMIT } from '../../playlist/index.js';
import { PlaylistCard } from '../components/PlaylistCard.js';
import { useLibraryPlaylists } from '../hooks/useLibraryPlaylists.js';

export interface LibraryPageProps {
  pageSize?: number;
}

function LibraryGridSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading playlists"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <AlbumCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function LibraryPage({ pageSize = DEFAULT_PLAYLISTS_PAGE_LIMIT }: LibraryPageProps) {
  const { t } = useTranslation();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const {
    playlists,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
    prependPlaylist,
  } = useLibraryPlaylists(pageSize);

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow={t('library.eyebrow')}
        title={t('library.title')}
        subtitle={t('library.subtitle')}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {!isLoading && !error && (
              <Badge tone="neutral">
                {playlists.length} {playlists.length === 1 ? 'collection' : 'collections'}
              </Badge>
            )}
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              {t('library.newPlaylist')}
            </Button>
          </div>
        }
      />

      {isLoading && <LibraryGridSkeleton />}

      {!isLoading && error && (
        <ErrorState
          title="Unable to load your library"
          message={error.message}
          code={error.code}
          onRetry={reload}
        />
      )}

      {!isLoading && !error && playlists.length === 0 && (
        <EmptyState
          title={t('library.emptyTitle')}
          description={t('library.emptyDesc')}
          icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
          action={
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              {t('library.createPlaylist')}
            </Button>
          }
        />
      )}

      {!isLoading && !error && playlists.length > 0 && (
        <section aria-labelledby="library-playlists-heading" className="space-y-4">
          <SectionHeader headingId="library-playlists-heading" title={t('library.myPlaylists')} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {playlists.map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} />
            ))}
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
                  loadingText="Loading playlists..."
                >
                  Load more
                </Button>
              )}
            </div>
          )}
        </section>
      )}

      <CreatePlaylistModal
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={prependPlaylist}
      />
    </div>
  );
}
