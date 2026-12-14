import type { HomeResponseDto, PlaybackHistoryItemDto, TopTrackItemDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  fetchHomeCatalog,
  fetchRecentHomeHistory,
  fetchTopHomeTracks,
} from '../services/homeApi.js';

export interface UseHomeDataResult {
  data: HomeResponseDto | null;
  topTracks: TopTrackItemDto[];
  recentHistory: PlaybackHistoryItemDto[];
  error: ApiClientError | null;
  isLoading: boolean;
  reload: () => void;
}

export function useHomeData(): UseHomeDataResult {
  const { status: authStatus } = useAuthSession();
  const [data, setData] = useState<HomeResponseDto | null>(null);
  const [topTracks, setTopTracks] = useState<TopTrackItemDto[]>([]);
  const [recentHistory, setRecentHistory] = useState<PlaybackHistoryItemDto[]>([]);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const catalogGenRef = useRef(0);
  const historyGenRef = useRef(0);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++catalogGenRef.current;

    setIsLoading(true);
    setError(null);

    const runCatalog = async () => {
      try {
        const homeData = await fetchHomeCatalog(controller.signal);
        if (generation !== catalogGenRef.current || controller.signal.aborted) {
          return;
        }
        setData(homeData);
        setIsLoading(false);

        const hasCatalogItems =
          homeData.sections.discoverAlbums.length > 0 ||
          homeData.sections.freshPicks.length > 0 ||
          homeData.sections.featuredArtists.length > 0;
        if (hasCatalogItems) {
          void fetchTopHomeTracks(controller.signal)
            .then((items) => {
              if (generation === catalogGenRef.current && !controller.signal.aborted) {
                setTopTracks(items);
              }
            })
            .catch(() => {
              if (generation === catalogGenRef.current && !controller.signal.aborted) {
                setTopTracks([]);
              }
            });
        } else {
          setTopTracks([]);
        }
      } catch (err) {
        if (generation !== catalogGenRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setData(null);
        setTopTracks([]);
        setIsLoading(false);
      }
    };

    void runCatalog();

    return () => {
      controller.abort();
    };
  }, [reloadTick]);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      historyGenRef.current += 1;
      setRecentHistory([]);
      return;
    }

    const controller = new AbortController();
    const generation = ++historyGenRef.current;

    const runHistory = async () => {
      try {
        const historyItems = await fetchRecentHomeHistory(controller.signal);
        if (generation !== historyGenRef.current || controller.signal.aborted) {
          return;
        }
        setRecentHistory(historyItems);
      } catch {
        if (generation === historyGenRef.current && !controller.signal.aborted) {
          setRecentHistory([]);
        }
      }
    };

    void runHistory();

    return () => {
      controller.abort();
    };
  }, [authStatus, reloadTick]);

  return { data, topTracks, recentHistory, error, isLoading, reload };
}
