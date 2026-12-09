import { MELOFY_LIMITS, type TrackDto } from '@melofy/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { notify } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { fetchLikedSongsPage, likeTrack, unlikeTrack } from '../services/likedApi.js';

export interface LikedSongsContextValue {
  likedTrackIds: ReadonlySet<string>;
  pendingTrackIds: ReadonlySet<string>;
  revision: number;
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: TrackDto) => Promise<boolean>;
  syncLikedTrackIds: (trackIds: readonly string[], mode?: 'replace' | 'merge') => void;
}

const LikedSongsContext = createContext<LikedSongsContextValue | null>(null);

export function LikedSongsProvider({ children }: { children: ReactNode }) {
  const { status: authStatus } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();

  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(() => new Set());
  const [pendingTrackIds, setPendingTrackIds] = useState<Set<string>>(() => new Set());
  const [revision, setRevision] = useState(0);

  const likedIdsRef = useRef(likedTrackIds);
  likedIdsRef.current = likedTrackIds;
  const pendingIdsRef = useRef(pendingTrackIds);
  pendingIdsRef.current = pendingTrackIds;

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      setLikedTrackIds(new Set());
      setPendingTrackIds(new Set());
      return;
    }

    const controller = new AbortController();
    const run = async () => {
      try {
        const page = await fetchLikedSongsPage(
          { limit: MELOFY_LIMITS.PAGINATION_MAX_LIMIT, offset: 0, skipAuthRedirect: true },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setLikedTrackIds(new Set(page.items.map((entry) => entry.track.id)));
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [authStatus]);

  const syncLikedTrackIds = useCallback(
    (trackIds: readonly string[], mode: 'replace' | 'merge' = 'merge') => {
      setLikedTrackIds((prev) => {
        if (mode === 'replace') {
          return new Set(trackIds);
        }
        const next = new Set(prev);
        for (const id of trackIds) {
          next.add(id);
        }
        return next;
      });
    },
    [],
  );

  const isLiked = useCallback((trackId: string) => likedTrackIds.has(trackId), [likedTrackIds]);

  const toggleLike = useCallback(
    async (track: TrackDto): Promise<boolean> => {
      if (authStatus !== 'authenticated') {
        notify.info('Sign in to save tracks to Liked Songs.');
        const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
        navigate(`/login?returnTo=${returnTo}`);
        return false;
      }

      if (pendingIdsRef.current.has(track.id)) {
        return likedIdsRef.current.has(track.id);
      }

      const wasLiked = likedIdsRef.current.has(track.id);

      setPendingTrackIds((prev) => {
        const next = new Set(prev);
        next.add(track.id);
        return next;
      });

      setLikedTrackIds((prev) => {
        const next = new Set(prev);
        if (wasLiked) {
          next.delete(track.id);
        } else {
          next.add(track.id);
        }
        return next;
      });

      try {
        if (wasLiked) {
          await unlikeTrack(track.id);
          notify.success(`Removed "${track.title}" from Liked Songs.`);
        } else {
          await likeTrack(track.id);
          notify.success(`Added "${track.title}" to Liked Songs.`);
        }
        setRevision((prev) => prev + 1);
        return !wasLiked;
      } catch (err) {
        setLikedTrackIds((prev) => {
          const next = new Set(prev);
          if (wasLiked) {
            next.add(track.id);
          } else {
            next.delete(track.id);
          }
          return next;
        });

        const apiError = normalizeAxiosError(err);
        notify.error(`Unable to update Liked Songs: ${apiError.message}`);
        return wasLiked;
      } finally {
        setPendingTrackIds((prev) => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
        });
      }
    },
    [authStatus, location.pathname, location.search, navigate],
  );

  const value = useMemo<LikedSongsContextValue>(
    () => ({
      likedTrackIds,
      pendingTrackIds,
      revision,
      isLiked,
      toggleLike,
      syncLikedTrackIds,
    }),
    [isLiked, likedTrackIds, pendingTrackIds, revision, syncLikedTrackIds, toggleLike],
  );

  return <LikedSongsContext.Provider value={value}>{children}</LikedSongsContext.Provider>;
}

export function useLikedSongs(): LikedSongsContextValue {
  const ctx = useContext(LikedSongsContext);
  if (!ctx) {
    throw new Error('useLikedSongs must be used inside LikedSongsProvider');
  }
  return ctx;
}

export function useOptionalLikedSongs(): LikedSongsContextValue | null {
  return useContext(LikedSongsContext);
}
