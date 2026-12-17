import type { AlbumDto } from '@melofy/shared';
import { Disc3, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlbumCard,
  AlbumCardSkeleton,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
} from '../../../shared/components/index.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { DEFAULT_ALBUMS_DIRECTORY_LIMIT, fetchPublicAlbums } from '../services/albumApi.js';

export interface AlbumsDirectoryPageProps {
  onPlayAlbum?: (album: AlbumDto) => void;
}

export function AlbumsDirectoryPage({ onPlayAlbum }: AlbumsDirectoryPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const [albums, setAlbums] = useState<AlbumDto[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const loadGenRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++loadGenRef.current;

    setIsLoading(true);
    setError(null);
    setLoadMoreError(null);

    const run = async () => {
      try {
        const page = await fetchPublicAlbums(
          {
            limit: DEFAULT_ALBUMS_DIRECTORY_LIMIT,
            offset: 0,
          },
          controller.signal,
        );
        if (generation !== loadGenRef.current || controller.signal.aborted) return;
        setAlbums(page.items);
        setOffset(page.items.length);
        setHasMore(page.pagination.hasMore);
        setIsLoading(false);
      } catch (err) {
        if (generation !== loadGenRef.current || isAbortError(err)) return;
        setError(normalizeAxiosError(err));
        setAlbums([]);
        setIsLoading(false);
      }
    };

    void run();
    return () => controller.abort();
  }, [reloadTick]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await fetchPublicAlbums({
        limit: DEFAULT_ALBUMS_DIRECTORY_LIMIT,
        offset,
      });
      setAlbums((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const nextItems = page.items.filter((a) => !existingIds.has(a.id));
        return [...prev, ...nextItems];
      });
      setOffset((prev) => prev + page.items.length);
      setHasMore(page.pagination.hasMore);
    } catch (err) {
      if (!isAbortError(err)) {
        setLoadMoreError(normalizeAxiosError(err));
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingMore, offset]);

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={isVi ? 'Khám phá kho nhạc' : 'Catalog discovery'}
        title={t('home.discoverAlbums')}
      />

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading albums"
          className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 8 }).map((_, index) => (
            <AlbumCardSkeleton key={index} />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title={isVi ? 'Không thể tải danh sách album' : 'Unable to load albums'}
          message={error.message}
          code={error.code}
          onRetry={() => setReloadTick((tick) => tick + 1)}
        />
      ) : albums.length === 0 ? (
        <EmptyState
          icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          title={isVi ? 'Chưa có album công khai' : 'No public albums yet'}
          description={
            isVi
              ? 'Kho nhạc hiện chưa có album công khai nào.'
              : 'There are currently no public albums available.'
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} onPlay={onPlayAlbum} />
            ))}
          </div>

          {loadMoreError && (
            <ErrorState
              title={isVi ? 'Không thể tải thêm album' : 'Could not load more albums'}
              message={loadMoreError.message}
              code={loadMoreError.code}
              onRetry={() => void handleLoadMore()}
            />
          )}

          {hasMore && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                onClick={() => void handleLoadMore()}
                disabled={isLoadingMore}
              >
                {isLoadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{t('common.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
