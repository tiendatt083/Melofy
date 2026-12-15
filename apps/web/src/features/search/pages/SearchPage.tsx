import type { AlbumDto, RecommendationReason, SearchType, TrackDto } from '@melofy/shared';
import {
  Clock,
  Heart,
  ListMusic,
  MoreHorizontal,
  Play,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlbumCardSkeleton,
  Button,
  Dropdown,
  ErrorState,
  IconButton,
  SearchInput,
  SectionHeader,
  Skeleton,
  Tabs,
  TrackRowSkeleton,
  type TabOption,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { cn } from '../../../shared/utils/cn.js';
import { formatDuration } from '../../../shared/utils/format.js';
import { fetchForYou, useRecommendations } from '../../recommendations/index.js';
import { SearchResultsSection } from '../components/SearchResultsSection.js';
import { useSearchCatalog, validateSearchQuery } from '../hooks/useSearchCatalog.js';
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistoryItem,
} from '../services/searchHistory.js';

export interface SearchPageProps {
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onPlayAlbum?: (album: AlbumDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
}

const QUICK_SUGGESTIONS = ['Midnight', 'Luna', 'Velvet', 'Ocean'] as const;

const TASTE_REASON_LABELS: Record<RecommendationReason, { en: string; vi: string }> = {
  co_listened: { en: 'Listeners also played', vi: 'Thính giả cũng nghe' },
  same_album: { en: 'From the same album', vi: 'Từ cùng album' },
  same_artist: { en: 'More from this artist', vi: 'Cùng nghệ sĩ yêu thích' },
  popular: { en: 'Popular on Melofy', vi: 'Thịnh hành theo gu chung' },
};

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
  const { status: authStatus, user } = useAuthSession();
  const userId = user?.id ?? null;
  const forYou = useRecommendations(authStatus === 'authenticated' ? 'for-you' : null, fetchForYou);

  const [inputValue, setInputValue] = useState(urlQuery);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory(userId));
  const currentUrlKey = buildSearchParams(urlQuery, activeType).toString();
  const currentUrlKeyRef = useRef(currentUrlKey);
  currentUrlKeyRef.current = currentUrlKey;

  useEffect(() => {
    if (validateSearchQuery(urlQuery).isSearchable) {
      setSearchHistory(addSearchHistory(userId, urlQuery));
    } else {
      setSearchHistory(loadSearchHistory(userId));
    }
  }, [urlQuery, userId]);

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
      const recommendedTracks = forYou.items.map((entry) => entry.track);

      return (
        <div className="space-y-6">
          {searchHistory.length > 0 && (
            <section
              aria-label={isVi ? 'Lịch sử tìm kiếm' : 'Recent searches'}
              className="flex flex-wrap items-center gap-2 border-b border-[var(--melofy-border)]/45 pb-3"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--melofy-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? 'Gần đây:' : 'Recent:'}</span>
              </span>

              {searchHistory.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center rounded-full border border-[var(--melofy-border)]/70 bg-[var(--melofy-surface)]/80 pl-2.5 pr-1 text-xs text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]/60"
                >
                  <button
                    type="button"
                    onClick={() => handleSuggestionClick(term)}
                    className="py-1 pr-1 hover:text-[var(--melofy-accent)]"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchHistory(removeSearchHistoryItem(userId, term))}
                    aria-label={
                      isVi
                        ? `Xóa "${term}" khỏi lịch sử tìm kiếm`
                        : `Remove "${term}" from search history`
                    }
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--melofy-muted)] hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setSearchHistory(clearSearchHistory(userId))}
                className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-[var(--melofy-muted)] transition-colors hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>{isVi ? 'Xóa' : 'Clear'}</span>
              </button>
            </section>
          )}

          <section aria-labelledby="search-taste-recommendations" className="space-y-4">
            <SectionHeader
              headingId="search-taste-recommendations"
              eyebrow={t('search.discoverHeading')}
              title={isVi ? 'Gợi ý theo gu của bạn' : 'Recommended for your taste'}
              subtitle={
                isVi
                  ? 'Các bài hát được đề xuất dựa trên lịch sử nghe và sở thích âm nhạc của bạn.'
                  : 'Curated tracks matched to your listening history and personal taste.'
              }
              action={
                <div className="flex flex-wrap items-center gap-1.5">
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

            {authStatus === 'authenticated' ? (
              forYou.isLoading ? (
                <div
                  role="status"
                  aria-busy="true"
                  aria-label="Loading personalized suggestions"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {Array.from({ length: 6 }).map((_, index) => (
                    <TrackRowSkeleton key={index} />
                  ))}
                </div>
              ) : forYou.items.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {forYou.items.map(({ track, reason }) => {
                    const isLiked = likedTrackIds?.has(track.id) ?? false;
                    const artistsLabel =
                      track.artistNames.length > 0
                        ? track.artistNames.join(', ')
                        : 'Unknown artist';
                    const reasonText = isVi
                      ? TASTE_REASON_LABELS[reason].vi
                      : TASTE_REASON_LABELS[reason].en;
                    const dropdownItems = onAddTrackToPlaylist
                      ? [
                          {
                            id: 'add-to-playlist',
                            label: t('common.addToPlaylist'),
                            icon: <ListMusic className="h-4 w-4" aria-hidden="true" />,
                            onSelect: () => onAddTrackToPlaylist(track),
                          },
                        ]
                      : [];

                    return (
                      <article
                        key={track.id}
                        className="group flex items-center gap-3.5 rounded-[var(--melofy-radius-md)] border border-transparent bg-[var(--melofy-surface)]/80 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--melofy-border)]/60 hover:bg-[var(--melofy-surface-hover)] hover:shadow-xl"
                      >
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-bg)] shadow-md">
                          <img
                            src={track.coverUrl ?? '/assets/covers/melofy-placeholder.svg'}
                            alt={`${track.title} cover`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(event) => {
                              event.currentTarget.src = '/assets/covers/melofy-placeholder.svg';
                            }}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {onPlayTrack && (
                            <button
                              type="button"
                              aria-label={`Play ${track.title}`}
                              onClick={() => onPlayTrack(track, recommendedTracks)}
                              className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100"
                            >
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--melofy-primary)] shadow-lg shadow-[var(--melofy-primary)]/40">
                                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="inline-flex items-center gap-1 truncate text-[11px] font-medium text-[var(--melofy-accent)]">
                            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{reasonText}</span>
                          </p>
                          <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                            {track.title}
                          </p>
                          <p className="truncate text-xs text-[var(--melofy-muted)]">
                            {artistsLabel} · {formatDuration(track.durationMs)}
                          </p>
                        </div>

                        {(onToggleLikeTrack || dropdownItems.length > 0) && (
                          <div className="flex shrink-0 items-center gap-0.5">
                            {onToggleLikeTrack && (
                              <IconButton
                                label={
                                  isLiked
                                    ? `Remove ${track.title} from liked songs`
                                    : `Like ${track.title}`
                                }
                                aria-pressed={isLiked}
                                size="sm"
                                onClick={() => onToggleLikeTrack(track)}
                                icon={
                                  <Heart
                                    className={cn(
                                      'h-4 w-4',
                                      isLiked
                                        ? 'fill-[var(--melofy-accent)] text-[var(--melofy-accent)]'
                                        : 'text-[var(--melofy-muted)]',
                                    )}
                                    aria-hidden="true"
                                  />
                                }
                              />
                            )}
                            {dropdownItems.length > 0 && (
                              <Dropdown
                                triggerLabel={`More actions for ${track.title}`}
                                triggerIcon={
                                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                }
                                items={dropdownItems}
                              />
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)]/50 bg-[var(--melofy-surface)]/70 p-6 text-center text-sm text-[var(--melofy-muted)]">
                  {isVi
                    ? 'Hãy nghe hoặc thích vài bài hát để Melofy gợi ý chuẩn hơn với gu của bạn, hoặc chọn nhanh một từ khóa bên trên.'
                    : 'Play or like a few tracks to personalize your taste recommendations, or pick a quick keyword above.'}
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)]/50 bg-gradient-to-r from-[var(--melofy-accent)]/10 via-[var(--melofy-surface)]/80 to-[var(--melofy-surface)]/80 p-5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--melofy-text)]">
                    {isVi
                      ? 'Đăng nhập để nhận danh sách bài hát theo gu nghe nhạc riêng của bạn'
                      : 'Sign in to unlock tracks tailored to your listening taste'}
                  </p>
                  <p className="text-xs text-[var(--melofy-muted)]">
                    {isVi
                      ? 'Hoặc nhập tối thiểu 2 ký tự vào ô tìm kiếm để duyệt bài hát, nghệ sĩ và album.'
                      : 'Or type at least 2 characters above to search tracks, artists, and albums.'}
                  </p>
                </div>
                <Link
                  to="/login?returnTo=%2Fsearch"
                  className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
                >
                  {t('topbar.signIn')}
                </Link>
              </div>
            )}
          </section>
        </div>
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
