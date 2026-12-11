import type { AdminArtistSummaryDto, TrackStatus } from '@melofy/shared';
import { Eye, Mic2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SearchInput,
  Skeleton,
  Tabs,
  type TabOption,
} from '../../../shared/components/index.js';
import { normalizeAxiosError, type ApiClientError } from '../../../shared/services/index.js';
import { fetchAdminArtists } from '../../admin/index.js';

type ArtistStatusFilter = 'ALL' | TrackStatus;

const PAGE_LIMIT = 24;
const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export function AdminArtistsDirectory() {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const statusTabs: readonly TabOption<ArtistStatusFilter>[] = [
    { value: 'ALL', label: isVi ? 'Tất cả' : 'All' },
    { value: 'PUBLISHED', label: isVi ? 'Hiển thị' : 'Published' },
    { value: 'HIDDEN', label: isVi ? 'Ẩn' : 'Hidden' },
  ];

  const [statusFilter, setStatusFilter] = useState<ArtistStatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [artists, setArtists] = useState<AdminArtistSummaryDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchAdminArtists(
      {
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: debouncedQuery || undefined,
        limit: PAGE_LIMIT,
        offset: 0,
      },
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setArtists(res.items);
        setHasMore(res.pagination.hasMore);
        setOffset(res.items.length);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(normalizeAxiosError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery, reloadTick, statusFilter]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetchAdminArtists({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: debouncedQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
      });
      setArtists((prev) => [...prev, ...res.items]);
      setHasMore(res.pagination.hasMore);
      setOffset((prev) => prev + res.items.length);
    } catch (err) {
      setError(normalizeAxiosError(err));
    } finally {
      setIsLoadingMore(false);
    }
  }, [debouncedQuery, hasMore, isLoadingMore, offset, statusFilter]);

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          {isVi ? 'QUẢN LÝ NGHỆ SĨ · ADMIN' : 'ARTIST DIRECTORY · ADMIN'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {isVi ? 'Danh sách nghệ sĩ' : 'Artists Directory'}
        </h1>
        <p className="text-sm text-[var(--melofy-muted)]">
          {isVi
            ? 'Xem hồ sơ chi tiết, danh sách bài hát, album và ẩn hoặc xóa nghệ sĩ khỏi hệ thống.'
            : 'Inspect artist profiles, albums, and tracks, and hide or delete artists from the catalog.'}
        </p>
      </header>

      <section
        aria-label={isVi ? 'Danh sách nghệ sĩ' : 'Artists directory'}
        className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full max-w-md">
            <SearchInput
              label={isVi ? 'Tìm nghệ sĩ theo tên' : 'Search artists by name'}
              placeholder={isVi ? 'Tìm tên nghệ sĩ...' : 'Search artist name...'}
              value={searchInput}
              onChange={setSearchInput}
              maxLength={80}
            />
          </div>

          <Tabs
            ariaLabel={
              isVi ? 'Lọc danh sách nghệ sĩ theo trạng thái' : 'Filter artists by visibility status'
            }
            items={statusTabs}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </div>

        {isLoading ? (
          <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading artists">
            <Skeleton className="h-20 w-full" label="Loading artist row" />
            <Skeleton className="h-20 w-full" label="Loading artist row" />
            <Skeleton className="h-20 w-full" label="Loading artist row" />
          </div>
        ) : error ? (
          <ErrorState
            title={isVi ? 'Không thể tải danh sách nghệ sĩ' : 'Unable to load artists'}
            message={error.message}
            onRetry={() => setReloadTick((prev) => prev + 1)}
          />
        ) : artists.length === 0 ? (
          <EmptyState
            icon={<Mic2 className="h-8 w-8" />}
            title={isVi ? 'Không tìm thấy nghệ sĩ nào' : 'No matching artists'}
            description={
              isVi
                ? 'Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.'
                : 'Try adjusting the visibility filter or search query.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {artists.map((artist) => {
              const isHidden = artist.status === 'HIDDEN';
              const ownerLabel =
                artist.ownerDisplayName ?? (isVi ? 'Hệ thống / Jamendo' : 'System / Jamendo');

              return (
                <div
                  key={artist.id}
                  data-testid={`admin-artist-row-${artist.id}`}
                  className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <img
                      src={artist.coverUrl ?? PLACEHOLDER_COVER}
                      alt={artist.name}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.src = PLACEHOLDER_COVER;
                      }}
                      className="h-12 w-12 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                          {artist.name}
                        </p>
                        <Badge tone={isHidden ? 'demo' : 'accent'}>
                          {isHidden ? (isVi ? 'Đã ẩn' : 'Hidden') : isVi ? 'Hiển thị' : 'Published'}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-xs text-[var(--melofy-muted)]">
                        {isVi
                          ? `${artist.albumCount} album · ${artist.trackCount} bài hát · Nguồn: ${ownerLabel}`
                          : `${artist.albumCount} albums · ${artist.trackCount} tracks · Source: ${ownerLabel}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end">
                    <Link
                      to={`/studio/artists/${encodeURIComponent(artist.id)}`}
                      aria-label={isVi ? 'Xem' : 'View'}
                      className="group relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                      >
                        {isVi ? 'Xem' : 'View'}
                      </span>
                    </Link>
                  </div>
                </div>
              );
            })}

            {hasMore ? (
              <div className="pt-2 text-center">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadMore()}
                  isLoading={isLoadingMore}
                >
                  {isVi ? 'Tải thêm nghệ sĩ' : 'Load more artists'}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
