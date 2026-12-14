import type { ArtistDto } from '@melofy/shared';
import { Loader2, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  AlbumCardSkeleton,
  ArtistCard,
  Button,
  EmptyState,
  ErrorState,
  SearchInput,
  SectionHeader,
} from '../../../shared/components/index.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { DEFAULT_ARTISTS_DIRECTORY_LIMIT, fetchPublicArtists } from '../services/artistApi.js';

export function ArtistsDirectoryPage() {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [artists, setArtists] = useState<ArtistDto[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const loadGenRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++loadGenRef.current;

    setIsLoading(true);
    setError(null);
    setLoadMoreError(null);

    const run = async () => {
      try {
        const page = await fetchPublicArtists(
          {
            limit: DEFAULT_ARTISTS_DIRECTORY_LIMIT,
            offset: 0,
            q: debouncedQuery,
          },
          controller.signal,
        );
        if (generation !== loadGenRef.current || controller.signal.aborted) return;
        setArtists(page.items);
        setOffset(page.items.length);
        setHasMore(page.pagination.hasMore);
        setIsLoading(false);
      } catch (err) {
        if (generation !== loadGenRef.current || isAbortError(err)) return;
        setError(normalizeAxiosError(err));
        setArtists([]);
        setIsLoading(false);
      }
    };

    void run();
    return () => controller.abort();
  }, [debouncedQuery, reloadTick]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await fetchPublicArtists({
        limit: DEFAULT_ARTISTS_DIRECTORY_LIMIT,
        offset,
        q: debouncedQuery,
      });
      setArtists((prev) => {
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
  }, [debouncedQuery, hasMore, isLoadingMore, offset]);

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={isVi ? 'Khám phá nghệ sĩ' : 'Catalog discovery'}
        title={t('home.featuredArtists')}
        subtitle={
          isVi
            ? 'Tất cả nghệ sĩ công khai trên Melofy — bấm vào nghệ sĩ để nghe toàn bộ album và ca khúc.'
            : 'Explore every public artist on Melofy — open an artist profile to view their discography and tracks.'
        }
        action={
          <Link to="/" className="text-sm font-medium text-[var(--melofy-accent)] hover:underline">
            {t('common.backHome')}
          </Link>
        }
      />

      <div className="max-w-md">
        <SearchInput
          label={isVi ? 'Lọc nghệ sĩ theo tên' : 'Filter artists by name'}
          placeholder={isVi ? 'Tìm theo tên nghệ sĩ...' : 'Filter by artist name...'}
          value={searchInput}
          onChange={setSearchInput}
          maxLength={100}
        />
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading artists"
          className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 8 }).map((_, index) => (
            <AlbumCardSkeleton key={index} />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title={isVi ? 'Không thể tải danh sách nghệ sĩ' : 'Unable to load artists'}
          message={error.message}
          code={error.code}
          onRetry={() => setReloadTick((tick) => tick + 1)}
        />
      ) : artists.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title={isVi ? 'Chưa tìm thấy nghệ sĩ phù hợp' : 'No matching artists found'}
          description={
            debouncedQuery
              ? isVi
                ? 'Hãy thử xóa từ khóa lọc để xem toàn bộ nghệ sĩ.'
                : 'Try clearing the filter to view all public artists.'
              : isVi
                ? 'Kho nhạc hiện chưa có nghệ sĩ công khai nào.'
                : 'There are currently no public artists available.'
          }
          action={
            debouncedQuery ? (
              <Button variant="secondary" onClick={() => setSearchInput('')}>
                {isVi ? 'Xóa bộ lọc' : 'Clear filter'}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>

          {loadMoreError && (
            <ErrorState
              title={isVi ? 'Không thể tải thêm nghệ sĩ' : 'Could not load more artists'}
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
