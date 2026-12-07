import type { HomeResponseDto, PlaybackHistoryItemDto } from '@melofy/shared';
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
  recentHistory: PlaybackHistoryItemDto[];
  error: ApiClientError | null;
  isLoading: boolean;
  reload: () => void;
}

export function useHomeData(): UseHomeDataResult {
  const { status: authStatus } = useAuthSession();
  const [data, setData] = useState<HomeResponseDto | null>(null);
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
      } catch (err) {
        if (generation !== catalogGenRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setData(null);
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

  return { data, recentHistory, error, isLoading, reload };
}
