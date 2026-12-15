import { MELOFY_LIMITS, type ArtistDto } from '@melofy/shared';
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
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { notify } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { fetchFollowedArtistsPage, followArtist, unfollowArtist } from '../services/followApi.js';

export interface FollowedArtistsContextValue {
  followedArtistIds: ReadonlySet<string>;
  pendingArtistIds: ReadonlySet<string>;
  revision: number;
  isFollowing: (artistId: string) => boolean;
  getFollowerCount: (artist: Pick<ArtistDto, 'id' | 'followerCount'>) => number;
  toggleFollow: (artist: ArtistDto) => Promise<boolean>;
}

const FollowedArtistsContext = createContext<FollowedArtistsContextValue | null>(null);

export function FollowedArtistsProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { status: authStatus, user } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();

  const [followedArtistIds, setFollowedArtistIds] = useState<Set<string>>(() => new Set());
  const [followerCountOverrides, setFollowerCountOverrides] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [pendingArtistIds, setPendingArtistIds] = useState<Set<string>>(() => new Set());
  const [revision, setRevision] = useState(0);

  const followedIdsRef = useRef(followedArtistIds);
  followedIdsRef.current = followedArtistIds;
  const pendingIdsRef = useRef(pendingArtistIds);
  pendingIdsRef.current = pendingArtistIds;
  const countOverridesRef = useRef(followerCountOverrides);
  countOverridesRef.current = followerCountOverrides;

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      setFollowedArtistIds(new Set());
      setFollowerCountOverrides(new Map());
      setPendingArtistIds(new Set());
      return;
    }

    const controller = new AbortController();
    const run = async () => {
      try {
        const page = await fetchFollowedArtistsPage(
          { limit: MELOFY_LIMITS.PAGINATION_MAX_LIMIT, offset: 0, skipAuthRedirect: true },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setFollowedArtistIds(new Set(page.items.map((entry) => entry.artist.id)));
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
  }, [authStatus, user?.id]);

  const isFollowing = useCallback(
    (artistId: string) => followedArtistIds.has(artistId),
    [followedArtistIds],
  );

  const getFollowerCount = useCallback(
    (artist: Pick<ArtistDto, 'id' | 'followerCount'>) =>
      followerCountOverrides.get(artist.id) ?? Math.max(0, artist.followerCount ?? 0),
    [followerCountOverrides],
  );

  const toggleFollow = useCallback(
    async (artist: ArtistDto): Promise<boolean> => {
      if (authStatus !== 'authenticated') {
        notify.info(
          isVi
            ? 'Đăng nhập để theo dõi nghệ sĩ và Creator yêu thích.'
            : 'Sign in to follow creators and artists.',
        );
        const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
        void navigate(`/login?returnTo=${returnTo}`);
        return false;
      }

      if (user?.id && artist.ownerUserId && artist.ownerUserId === user.id) {
        notify.info(
          isVi
            ? 'Bạn không thể tự theo dõi hồ sơ Creator của chính mình.'
            : 'You cannot follow your own artist profile.',
        );
        return false;
      }

      if (pendingIdsRef.current.has(artist.id)) {
        return followedIdsRef.current.has(artist.id);
      }

      const wasFollowing = followedIdsRef.current.has(artist.id);
      const prevCount =
        countOverridesRef.current.get(artist.id) ?? Math.max(0, artist.followerCount ?? 0);
      const optimisticCount = Math.max(0, prevCount + (wasFollowing ? -1 : 1));

      setPendingArtistIds((prev) => {
        const next = new Set(prev);
        next.add(artist.id);
        return next;
      });

      setFollowedArtistIds((prev) => {
        const next = new Set(prev);
        if (wasFollowing) {
          next.delete(artist.id);
        } else {
          next.add(artist.id);
        }
        return next;
      });

      setFollowerCountOverrides((prev) => {
        const next = new Map(prev);
        next.set(artist.id, optimisticCount);
        return next;
      });

      try {
        const result = wasFollowing
          ? await unfollowArtist(artist.id)
          : await followArtist(artist.id);

        setFollowerCountOverrides((prev) => {
          const next = new Map(prev);
          next.set(artist.id, result.followerCount);
          return next;
        });

        notify.success(
          wasFollowing
            ? isVi
              ? `Đã bỏ theo dõi "${artist.name}".`
              : `Unfollowed "${artist.name}".`
            : isVi
              ? `Đã theo dõi "${artist.name}".`
              : `Following "${artist.name}".`,
        );
        setRevision((prev) => prev + 1);
        return !wasFollowing;
      } catch (err) {
        setFollowedArtistIds((prev) => {
          const next = new Set(prev);
          if (wasFollowing) {
            next.add(artist.id);
          } else {
            next.delete(artist.id);
          }
          return next;
        });

        setFollowerCountOverrides((prev) => {
          const next = new Map(prev);
          next.set(artist.id, prevCount);
          return next;
        });

        const apiError = normalizeAxiosError(err);
        notify.error(
          isVi
            ? `Không thể cập nhật trạng thái theo dõi: ${apiError.message}`
            : `Unable to update follow status: ${apiError.message}`,
        );
        return wasFollowing;
      } finally {
        setPendingArtistIds((prev) => {
          const next = new Set(prev);
          next.delete(artist.id);
          return next;
        });
      }
    },
    [authStatus, isVi, location.pathname, location.search, navigate, user?.id],
  );

  const value = useMemo<FollowedArtistsContextValue>(
    () => ({
      followedArtistIds,
      pendingArtistIds,
      revision,
      isFollowing,
      getFollowerCount,
      toggleFollow,
    }),
    [followedArtistIds, getFollowerCount, isFollowing, pendingArtistIds, revision, toggleFollow],
  );

  return (
    <FollowedArtistsContext.Provider value={value}>{children}</FollowedArtistsContext.Provider>
  );
}

export function useFollowedArtists(): FollowedArtistsContextValue {
  const ctx = useContext(FollowedArtistsContext);
  if (!ctx) {
    throw new Error('useFollowedArtists must be used inside FollowedArtistsProvider');
  }
  return ctx;
}

export function useOptionalFollowedArtists(): FollowedArtistsContextValue | null {
  return useContext(FollowedArtistsContext);
}
