import type { AlbumDto, MusicSource, SearchType, TrackDto } from '@melofy/shared';
import { Search, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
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
  source?: MusicSource;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
}

const SEARCH_TAB_OPTIONS: readonly TabOption<SearchType>[] = [
  { value: 'all', label: 'All' },
  { value: 'track', label: 'Tracks' },
  { value: 'artist', label: 'Artists' },
  { value: 'album', label: 'Albums' },
];

const QUICK_SUGGESTIONS = ['Midnight', 'Luna', 'Velvet', 'Ocean'] as const;

function parseSearchType(raw: string | null): SearchType {
  if (raw === 'track' || raw === 'artist' || raw === 'album' || raw === 'all') {
    return raw;
  }
  return 'all';
}

function parseMusicSource(raw: string | null, fallback: MusicSource): MusicSource {
  if (raw === 'demo' || raw === 'spotify') {
    return raw;
  }
  return fallback;
}

function buildSearchParams(q: string, type: SearchType, source: MusicSource): URLSearchParams {
  const params = new URLSearchParams();
  const trimmed = q.trim();
  if (trimmed.length > 0) {
    params.set('q', trimmed);
  }
  if (type !== 'all') {
    params.set('type', type);
  }
  if (source !== 'demo') {
    params.set('source', source);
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
  source: defaultSource = 'demo',
  onPlayTrack,
  onPlayAlbum,
}: SearchPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const activeType = parseSearchType(searchParams.get('type'));
  const activeSource = parseMusicSource(searchParams.get('source'), defaultSource);

  const [inputValue, setInputValue] = useState(urlQuery);
  const currentUrlKey = buildSearchParams(urlQuery, activeType, activeSource).toString();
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
    source: activeSource,
  });

  const commitQuery = useCallback(
    (
      committedQuery: string,
      targetType: SearchType = activeType,
      targetSource: MusicSource = activeSource,
    ) => {
      const nextParams = buildSearchParams(committedQuery, targetType, targetSource);
      const nextKey = nextParams.toString();
      if (nextKey !== currentUrlKeyRef.current) {
        setSearchParams(nextParams);
        return;
      }
      if (validateSearchQuery(committedQuery).isSearchable) {
        void executeSearch(committedQuery, targetType, targetSource);
      } else {
        reset();
      }
    },
    [activeSource, activeType, executeSearch, reset, setSearchParams],
  );

  useEffect(() => {
    setInputValue(urlQuery);

    if (validateSearchQuery(urlQuery).isSearchable) {
      void executeSearch(urlQuery, activeType, activeSource);
    } else {
      reset();
    }
  }, [activeSource, activeType, currentUrlKey, executeSearch, reset, urlQuery]);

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

    commitQuery(effectiveQuery, nextType, activeSource);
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
    void executeSearch(validation.trimmed, activeType, activeSource);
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
          title="Discover demo music"
          description="Type at least 2 characters to browse tracks, artists, and albums."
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
            title="You appear to be offline"
            message={error.message}
            code={error.code}
            onRetry={handleRetry}
          />
        );
      }

      if (error.status === 429) {
        const retryNotice =
          error.retryAfter !== undefined
            ? `${error.message} Please wait ${error.retryAfter}s before trying again.`
            : error.message;
        return (
          <ErrorState
            title={
              error.code === 'SPOTIFY_QUOTA_EXCEEDED'
                ? 'Spotify search quota reached'
                : 'Too many search requests'
            }
            message={retryNotice}
            code={error.code}
            onRetry={handleRetry}
          />
        );
      }

      return (
        <ErrorState
          title="Unable to search catalog"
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
            Press Enter to search for &ldquo;{validation.trimmed}&rdquo; immediately, or pause
            typing...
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
      />
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        eyebrow="Discover"
        title="Search"
        subtitle="Find tracks, artists and albums in your music space."
      />

      {isOffline && !error && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-warning)]/40 bg-[var(--melofy-surface)] px-4 py-3 text-sm text-[var(--melofy-text)]"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-[var(--melofy-warning)]" aria-hidden="true" />
          <span>You are offline. Reconnect to search the catalog.</span>
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        role="search"
        aria-label="Search music catalog"
        className="space-y-4"
      >
        <SearchInput
          value={inputValue}
          onChange={handleInputChange}
          onClear={handleClear}
          isLoading={isLoading}
          label="Search catalog query"
          placeholder="Search tracks, artists, albums (min 2 characters)"
        />

        <Tabs
          items={SEARCH_TAB_OPTIONS}
          value={activeType}
          onChange={handleTabChange}
          ariaLabel="Search result filters"
        />
      </form>

      {renderBody()}
    </div>
  );
}
