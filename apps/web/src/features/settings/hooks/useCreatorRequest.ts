import type { CreatorRequestDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  fetchMyCreatorRequest,
  submitCreatorRequest,
  type CreatorRequestCreateInput,
} from '../services/settingsApi.js';

export interface UseCreatorRequestOptions {
  enabled: boolean;
}

export interface UseCreatorRequestResult {
  request: CreatorRequestDto | null;
  isLoading: boolean;
  error: ApiClientError | null;
  isSubmitting: boolean;
  submitError: ApiClientError | null;
  refetch: () => void;
  submit: (input: CreatorRequestCreateInput) => Promise<CreatorRequestDto | null>;
}

export function useCreatorRequest({ enabled }: UseCreatorRequestOptions): UseCreatorRequestResult {
  const [request, setRequest] = useState<CreatorRequestDto | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ApiClientError | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const hasLoadedRef = useRef(false);

  const refetch = useCallback(() => {
    hasLoadedRef.current = false;
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      hasLoadedRef.current = false;
      setRequest(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    if (!hasLoadedRef.current) {
      setIsLoading(true);
    }
    setError(null);

    const run = async () => {
      try {
        const result = await fetchMyCreatorRequest(controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        hasLoadedRef.current = true;
        setRequest(result);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        setError(normalizeAxiosError(err));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [enabled, refreshTick]);

  const submit = useCallback(async (input: CreatorRequestCreateInput) => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await submitCreatorRequest(input);
      hasLoadedRef.current = true;
      setRequest(created);
      return created;
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setSubmitError(normalized);
      if (normalized.code === 'CREATOR_REQUEST_EXISTS') {
        setRefreshTick((tick) => tick + 1);
      }
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return {
    request,
    isLoading,
    error,
    isSubmitting,
    submitError,
    refetch,
    submit,
  };
}
