import type { MusicSource, SearchGroup, SearchResponseDto, SearchType } from '@melofy/shared';
import { MELOFY_LIMITS } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAbortController } from '../../../shared/hooks/index.js';
import {
  ApiClientError,
  isAbortError,
  normalizeAxiosError,
} from '../../../shared/services/index.js';
import { DEFAULT_SEARCH_PAGE_LIMIT, searchCatalog } from '../services/searchApi.js';

export type SearchGroupKey = 'tracks' | 'artists' | 'albums';

export interface SearchValidationHint {
  kind: 'too_short' | 'too_long';
  message: string;
}

export interface GroupLoadMoreState {
  loading: Record<SearchGroupKey, boolean>;
  errors: Record<SearchGroupKey, ApiClientError | null>;
}

const EMPTY_GROUP_LOADING: Record<SearchGroupKey, boolean> = {
  tracks: false,
  artists: false,
  albums: false,
};

const EMPTY_GROUP_ERRORS: Record<SearchGroupKey, ApiClientError | null> = {
  tracks: null,
  artists: null,
  albums: null,
};

const GROUP_TO_SEARCH_TYPE: Record<SearchGroupKey, Exclude<SearchType, 'all'>> = {
  tracks: 'track',
  artists: 'artist',
  albums: 'album',
};

function mergeUniqueGroup<T extends { id: string }>(
  existing: SearchGroup<T> | undefined,
  incoming: SearchGroup<T> | undefined,
): SearchGroup<T> | undefined {
  if (!incoming) {
    return existing;
  }
  if (!existing) {
    return incoming;
  }
  const seen = new Set(existing.items.map((item) => item.id));
  const appended = incoming.items.filter((item) => !seen.has(item.id));
  return {
    items: [...existing.items, ...appended],
    limit: incoming.limit,
    offset: incoming.offset,
    hasMore: incoming.hasMore,
  };
}

export function validateSearchQuery(rawQuery: string): {
  trimmed: string;
  isSearchable: boolean;
  hint: SearchValidationHint | null;
} {
  const trimmed = rawQuery.trim();
  if (trimmed.length === 0) {
    return { trimmed, isSearchable: false, hint: null };
  }
  if (trimmed.length < MELOFY_LIMITS.SEARCH_MIN_CHARS) {
    return {
      trimmed,
      isSearchable: false,
      hint: {
        kind: 'too_short',
        message: `Enter at least ${MELOFY_LIMITS.SEARCH_MIN_CHARS} characters to search.`,
      },
    };
  }
  if (trimmed.length > MELOFY_LIMITS.SEARCH_MAX_CHARS) {
    return {
      trimmed,
      isSearchable: false,
      hint: {
        kind: 'too_long',
        message: `Search query must be ${MELOFY_LIMITS.SEARCH_MAX_CHARS} characters or fewer.`,
      },
    };
  }
  return { trimmed, isSearchable: true, hint: null };
}

export function isOfflineBrowser(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function createOfflineError(): ApiClientError {
  return new ApiClientError({
    status: 0,
    code: 'OFFLINE',
    message: 'You are currently offline. Check your internet connection and try again.',
  });
}

export interface UseSearchCatalogOptions {
  initialQuery?: string;
  type: SearchType;
  source?: MusicSource;
  onCommitQuery?: (query: string) => void;
}

/**
 * Manages debounced catalog search, AbortController cancellation, generation guarding,
 * offline/rate-limit error handling, and per-group offset pagination.
 */
export function useSearchCatalog({
  initialQuery = '',
  type,
  source = 'demo',
  onCommitQuery,
}: UseSearchCatalogOptions) {
  const [data, setData] = useState<SearchResponseDto | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(isOfflineBrowser);
  const [activeQuery, setActiveQuery] = useState<string>(initialQuery.trim());
  const [groupLoadState, setGroupLoadState] = useState<GroupLoadMoreState>({
    loading: { ...EMPTY_GROUP_LOADING },
    errors: { ...EMPTY_GROUP_ERRORS },
  });

  const generationRef = useRef(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCommitQueryRef = useRef(onCommitQuery);
  onCommitQueryRef.current = onCommitQuery;

  const { nextSignal, abort: abortMain } = useAbortController();
  const groupControllersRef = useRef<Record<SearchGroupKey, AbortController | null>>({
    tracks: null,
    artists: null,
    albums: null,
  });

  const abortAllGroups = useCallback(() => {
    for (const key of ['tracks', 'artists', 'albums'] as const) {
      const ctrl = groupControllersRef.current[key];
      if (ctrl) {
        ctrl.abort();
        groupControllersRef.current[key] = null;
      }
    }
  }, []);

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsDebouncing(false);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearPendingDebounce();
      abortMain();
      abortAllGroups();
    };
  }, [abortAllGroups, abortMain, clearPendingDebounce]);

  const executeSearch = useCallback(
    async (
      rawQuery: string,
      targetType: SearchType = type,
      targetSource: MusicSource = source,
      options?: { syncUrl?: boolean },
    ) => {
      clearPendingDebounce();
      const validation = validateSearchQuery(rawQuery);
      generationRef.current += 1;
      const currentGeneration = generationRef.current;

      abortAllGroups();
      setGroupLoadState({
        loading: { ...EMPTY_GROUP_LOADING },
        errors: { ...EMPTY_GROUP_ERRORS },
      });

      if (!validation.isSearchable) {
        abortMain();
        setIsLoading(false);
        setError(null);
        setData(null);
        setActiveQuery('');
        return;
      }

      const trimmed = validation.trimmed;
      setActiveQuery(trimmed);

      if (options?.syncUrl) {
        onCommitQueryRef.current?.(trimmed);
      }

      if (isOfflineBrowser()) {
        abortMain();
        setIsOffline(true);
        setIsLoading(false);
        setData(null);
        setError(createOfflineError());
        return;
      }

      const signal = nextSignal();
      setIsLoading(true);
      setError(null);

      try {
        const result = await searchCatalog(
          {
            q: trimmed,
            type: targetType,
            source: targetSource,
            limit: DEFAULT_SEARCH_PAGE_LIMIT,
            offset: 0,
          },
          signal,
        );

        if (currentGeneration !== generationRef.current || signal.aborted) {
          return;
        }

        setData(result);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (currentGeneration !== generationRef.current || isAbortError(err)) {
          return;
        }

        const normalized = normalizeAxiosError(err);
        if (normalized.code === 'NETWORK_ERROR' && isOfflineBrowser()) {
          setIsOffline(true);
          setError(createOfflineError());
        } else {
          setError(normalized);
        }
        setData(null);
        setIsLoading(false);
      }
    },
    [abortAllGroups, abortMain, clearPendingDebounce, nextSignal, source, type],
  );

  const scheduleSearch = useCallback(
    (rawQuery: string, onFire?: (trimmedQuery: string) => void) => {
      clearPendingDebounce();
      const validation = validateSearchQuery(rawQuery);

      if (!validation.isSearchable) {
        generationRef.current += 1;
        abortMain();
        abortAllGroups();
        setIsDebouncing(false);
        setIsLoading(false);
        setError(null);
        setData(null);
        setActiveQuery('');
        setGroupLoadState({
          loading: { ...EMPTY_GROUP_LOADING },
          errors: { ...EMPTY_GROUP_ERRORS },
        });
        return;
      }

      setIsDebouncing(true);
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        setIsDebouncing(false);
        if (onFire) {
          onFire(validation.trimmed);
        } else {
          void executeSearch(validation.trimmed, type, source, { syncUrl: true });
        }
      }, MELOFY_LIMITS.SEARCH_DEBOUNCE_MS);
    },
    [abortAllGroups, abortMain, clearPendingDebounce, executeSearch, source, type],
  );

  const loadMoreGroup = useCallback(
    async (groupKey: SearchGroupKey) => {
      if (!data || !activeQuery) {
        return;
      }
      const existingGroup = data[groupKey];
      if (!existingGroup || !existingGroup.hasMore || groupLoadState.loading[groupKey]) {
        return;
      }

      if (isOfflineBrowser()) {
        setIsOffline(true);
        setGroupLoadState((prev) => ({
          ...prev,
          errors: { ...prev.errors, [groupKey]: createOfflineError() },
        }));
        return;
      }

      const previousController = groupControllersRef.current[groupKey];
      if (previousController) {
        previousController.abort();
      }
      const controller = new AbortController();
      groupControllersRef.current[groupKey] = controller;

      const capturedGeneration = generationRef.current;
      const nextOffset = Math.max(
        existingGroup.items.length,
        existingGroup.offset + existingGroup.limit,
      );

      setGroupLoadState((prev) => ({
        loading: { ...prev.loading, [groupKey]: true },
        errors: { ...prev.errors, [groupKey]: null },
      }));

      try {
        const nextPage = await searchCatalog(
          {
            q: activeQuery,
            type: GROUP_TO_SEARCH_TYPE[groupKey],
            source,
            limit: existingGroup.limit || DEFAULT_SEARCH_PAGE_LIMIT,
            offset: nextOffset,
          },
          controller.signal,
        );

        if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
          return;
        }

        setData((prev) => {
          if (!prev) {
            return prev;
          }
          if (groupKey === 'tracks') {
            return { ...prev, tracks: mergeUniqueGroup(prev.tracks, nextPage.tracks) };
          }
          if (groupKey === 'artists') {
            return { ...prev, artists: mergeUniqueGroup(prev.artists, nextPage.artists) };
          }
          return { ...prev, albums: mergeUniqueGroup(prev.albums, nextPage.albums) };
        });

        setGroupLoadState((prev) => ({
          loading: { ...prev.loading, [groupKey]: false },
          errors: { ...prev.errors, [groupKey]: null },
        }));
      } catch (err) {
        if (capturedGeneration !== generationRef.current || isAbortError(err)) {
          return;
        }
        const normalized = normalizeAxiosError(err);
        const mappedError =
          normalized.code === 'NETWORK_ERROR' && isOfflineBrowser()
            ? createOfflineError()
            : normalized;

        setGroupLoadState((prev) => ({
          loading: { ...prev.loading, [groupKey]: false },
          errors: { ...prev.errors, [groupKey]: mappedError },
        }));
      }
    },
    [activeQuery, data, groupLoadState.loading, source],
  );

  const reset = useCallback(() => {
    clearPendingDebounce();
    generationRef.current += 1;
    abortMain();
    abortAllGroups();
    setData(null);
    setError(null);
    setIsLoading(false);
    setActiveQuery('');
    setGroupLoadState({
      loading: { ...EMPTY_GROUP_LOADING },
      errors: { ...EMPTY_GROUP_ERRORS },
    });
  }, [abortAllGroups, abortMain, clearPendingDebounce]);

  return {
    data,
    error,
    isLoading,
    isDebouncing,
    isOffline,
    activeQuery,
    groupLoadState,
    executeSearch,
    scheduleSearch,
    loadMoreGroup,
    clearPendingDebounce,
    reset,
  };
}
