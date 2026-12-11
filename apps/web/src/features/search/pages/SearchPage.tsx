import type { AlbumDto, SearchType, TrackDto } from '@melofy/shared';
import { Search, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import {
  AlbumCardSkeleton,
  Button,
  EmptyState,
  ErrorState,
  SearchInput,
  SectionHeader,
  Skeleton,
  Tabs,
  TrackRowSkeleton,
  type TabOption,
} from '../../../shared/components/index.js';
import { SearchResultsSection } from '../components/SearchResultsSection.js';
import { useSearchCatalog, validateSearchQuery } from '../hooks/useSearchCatalog.js';

export interface SearchPageProps {
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
}

const QUICK_SUGGESTIONS = ['Midnight', 'Luna', 'Velvet', 'Ocean'] as const;

function parseSearchType(raw: string | null): SearchType {
  if (raw === 'track' || raw === 'artist' || raw === 'album' || raw === 'all') {
    return raw;
  }
  return 'all';
}

function buildSearchParams(q: string, type: SearchType): URLSearchParams {
  const params = new URLSearchParams();
  const trimmed = q.trim();
  if (trimmed.length > 0) {
    params.set('q', trimmed);
  }
  if (type !== 'all') {
    params.set('type', type);
  }
  return params;
}

function SearchSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Searching catalog" className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" label="Loading tracks heading" />
        <div className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <TrackRowSkeleton key={index} />
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <Skeleton className="h-5 w-36" label="Loading albums heading" />
        <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <AlbumCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function SearchPage({
  onPlayTrack,
  onPlayAlbum,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
}: SearchPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const searchTabOptions: readonly TabOption<SearchType>[] = [
    { value: 'all', label: t('search.all') },
    { value: 'track', label: t('search.tracks') },
    { value: 'artist', label: t('search.artists') },
    { value: 'album', label: t('search.albums') },
  ];
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const activeType = parseSearchType(searchParams.get('type'));

  const [inputValue, setInputValue] = useState(urlQuery);
  const currentUrlKey = buildSearchParams(urlQuery, activeType).toString();
  const currentUrlKeyRef = useRef(currentUrlKey);
  currentUrlKeyRef.current = currentUrlKey;

  const {
    data,
    error,
    isLoading,
    isDebouncing,
    isOffline,
    groupLoadState,
    executeSearch,
    scheduleSearch,
    loadMoreGroup,
    clearPendingDebounce,
    reset,
  } = useSearchCatalog({
    initialQuery: urlQuery,
    type: activeType,
  });

  const commitQuery = useCallback(
    (committedQuery: string, targetType: SearchType = activeType) => {
      const nextParams = buildSearchParams(committedQuery, targetType);
      const nextKey = nextParams.toString();
      if (nextKey !== currentUrlKeyRef.current) {
        setSearchParams(nextParams);
        return;
      }
      if (validateSearchQuery(committedQuery).isSearchable) {
        void executeSearch(committedQuery, targetType);
      } else {
        reset();
      }
    },
    [activeType, executeSearch, reset, setSearchParams],
  );

  useEffect(() => {
    setInputValue(urlQuery);

    if (validateSearchQuery(urlQuery).isSearchable) {
      void executeSearch(urlQuery, activeType);
    } else {
      reset();
    }
  }, [activeType, currentUrlKey, executeSearch, reset, urlQuery]);

  const validation = validateSearchQuery(inputValue);

  const handleInputChange = (nextValue: string) => {
    setInputValue(nextValue);

    const nextValidation = validateSearchQuery(nextValue);
    if (nextValidation.trimmed.length === 0) {
      clearPendingDebounce();
      commitQuery('');
      return;
    }

    scheduleSearch(nextValue, () => {
      commitQuery(nextValidation.trimmed);
    });
  };

  const handleClear = () => {
    clearPendingDebounce();
    setInputValue('');
    commitQuery('');
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validation.isSearchable) {
      return;
    }
    clearPendingDebounce();
    commitQuery(validation.trimmed);
  };

  const handleTabChange = (nextType: SearchType) => {
    clearPendingDebounce();
    const effectiveQuery = validation.isSearchable
      ? validation.trimmed
      : validateSearchQuery(urlQuery).isSearchable
        ? urlQuery.trim()
        : '';

    commitQuery(effectiveQuery, nextType);
  };

  const handleSuggestionClick = (term: string) => {
    clearPendingDebounce();
    setInputValue(term);
    commitQuery(term);
  };

  const handleRetry = () => {
    if (!validation.isSearchable) {
      return;
    }
    clearPendingDebounce();
    void executeSearch(validation.trimmed, activeType);
  };

  const renderBody = () => {
    if (validation.hint?.kind === 'too_long') {
      return (
        <div
          role="alert"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-danger)]/40 bg-[var(--melofy-surface)] px-4 py-3 text-sm text-[var(--melofy-danger)]"
        >
          {validation.hint.message}
        </div>
      );
    }

    if (validation.hint?.kind === 'too_short') {
      return (
        <div
          role="status"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-6 text-center text-sm text-[var(--melofy-muted)]"
        >
          {validation.hint.message}
        </div>
      );
    }

    if (validation.trimmed.length === 0) {
      return (
        <EmptyState
          title={t('search.discoverHeading')}
          description={
            isVi
              ? 'Nhập tối thiểu 2 ký tự để duyệt bài hát, nghệ sĩ và album.'
              : 'Type at least 2 characters to browse tracks, artists, and albums.'
          }
          icon={<Search className="h-6 w-6" aria-hidden="true" />}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {QUICK_SUGGESTIONS.map((term) => (
                <Button
                  key={term}
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSuggestionClick(term)}
                >
                  {term}
                </Button>
              ))}
            </div>
          }
        />
      );
    }

    if (isLoading) {
      return <SearchSkeleton />;
    }

    if (error) {
      const isOfflineError = error.code === 'OFFLINE' || error.code === 'NETWORK_ERROR';
      if (isOfflineError) {
        return (
          <ErrorState
            title={isVi ? 'Bạn đang ngoại tuyến' : 'You appear to be offline'}
            message={error.message}
            code={error.code}
            onRetry={handleRetry}
          />
        );
      }

      if (error.status === 429) {
        const retryNotice =
          error.retryAfter !== undefined
            ? `${error.message} ${isVi ? `Vui lòng đợi ${error.retryAfter} giây trước khi thử lại.` : `Please wait ${error.retryAfter}s before trying again.`}`
            : error.message;
        return (
          <ErrorState
            title={isVi ? 'Quá nhiều yêu cầu tìm kiếm' : 'Too many search requests'}
            message={retryNotice}
            code={error.code}
            onRetry={handleRetry}
          />
        );
      }

      return (
        <ErrorState
          title={isVi ? 'Không thể tìm kiếm danh mục' : 'Unable to search catalog'}
          message={error.message}
          code={error.code}
          onRetry={handleRetry}
        />
      );
    }

    if (!data) {
      if (isDebouncing) {
        return (
          <div
            role="status"
            className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-6 text-center text-sm text-[var(--melofy-muted)]"
          >
            {isVi ? (
              <>Nhấn Enter để tìm ngay &ldquo;{validation.trimmed}&rdquo; hoặc tạm ngừng gõ...</>
            ) : (
              <>
                Press Enter to search for &ldquo;{validation.trimmed}&rdquo; immediately, or pause
                typing...
              </>
            )}
          </div>
        );
      }
      return <SearchSkeleton />;
    }

    return (
      <SearchResultsSection
        results={data}
        activeType={activeType}
        groupLoadState={groupLoadState}
        onLoadMore={(key) => {
          void loadMoreGroup(key);
        }}
        onClearSearch={handleClear}
        onPlayTrack={onPlayTrack}
        onPlayAlbum={onPlayAlbum}
        onAddTrackToPlaylist={onAddTrackToPlaylist}
        likedTrackIds={likedTrackIds}
        onToggleLikeTrack={onToggleLikeTrack}
      />
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={t('search.eyebrow')}
        title={t('search.title')}
        subtitle={t('search.subtitle')}
      />

      {isOffline && !error && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-warning)]/40 bg-[var(--melofy-surface)] px-4 py-3 text-sm text-[var(--melofy-text)]"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-[var(--melofy-warning)]" aria-hidden="true" />
          <span>{t('search.offlineNotice')}</span>
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        role="search"
        aria-label={isVi ? 'Tìm kiếm danh mục nhạc' : 'Search music catalog'}
        className="space-y-4"
      >
        <SearchInput
          value={inputValue}
          onChange={handleInputChange}
          onClear={handleClear}
          isLoading={isLoading}
          label="Search catalog query"
          placeholder={t('search.placeholder')}
        />

        <Tabs
          items={searchTabOptions}
          value={activeType}
          onChange={handleTabChange}
          ariaLabel={isVi ? 'Bộ lọc kết quả tìm kiếm' : 'Search result filters'}
        />
      </form>

      {renderBody()}
    </div>
  );
}
