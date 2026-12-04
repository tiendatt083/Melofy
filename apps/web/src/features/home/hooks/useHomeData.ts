import type { DemoHistoryItemDto, HomeResponseDto, MusicSource } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { fetchHomeCatalog, fetchRecentHomeHistory } from '../services/homeApi.js';

export interface UseHomeDataResult {
  data: HomeResponseDto | null;
  recentHistory: DemoHistoryItemDto[];
  error: ApiClientError | null;
  isLoading: boolean;
  reload: () => void;
}

export function useHomeData(source: MusicSource = 'demo'): UseHomeDataResult {
  const { status: authStatus } = useAuthSession();
  const [data, setData] = useState<HomeResponseDto | null>(null);
  const [recentHistory, setRecentHistory] = useState<DemoHistoryItemDto[]>([]);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const generationRef = useRef(0);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++generationRef.current;

    setIsLoading(true);
    setError(null);

    const run = async () => {
      try {
        const homePromise = fetchHomeCatalog(source, controller.signal);
        const historyPromise =
          authStatus === 'authenticated'
            ? fetchRecentHomeHistory(controller.signal).catch(() => [])
            : Promise.resolve<DemoHistoryItemDto[]>([]);

        const [homeData, historyItems] = await Promise.all([homePromise, historyPromise]);
        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setData(homeData);
        setRecentHistory(historyItems);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setData(null);
        setIsLoading(false);
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [authStatus, reloadTick, source]);

  return { data, recentHistory, error, isLoading, reload };
}
