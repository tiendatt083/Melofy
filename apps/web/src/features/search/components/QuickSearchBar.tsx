import type { AlbumDto, ArtistDto, SearchResponseDto, TrackDto } from '@melofy/shared';
import { MELOFY_LIMITS } from '@melofy/shared';
import { Clock, Disc3, Play, Search, Trash2, UserRound, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { SearchInput } from '../../../shared/components/SearchInput.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { isAbortError } from '../../../shared/services/index.js';
import { fetchHomeCatalog } from '../../home/services/homeApi.js';
import { useOptionalPlayerActions } from '../../player/index.js';
import { searchCatalog } from '../services/searchApi.js';
import {
  addRichSearchHistory,
  clearSearchHistory,
  loadRichSearchHistory,
  removeRichSearchHistoryItem,
  type SearchHistoryEntry,
} from '../services/searchHistory.js';

interface CatalogCache {
  tracks: TrackDto[];
  artists: ArtistDto[];
  albums: AlbumDto[];
}

const SUGGESTION_DEBOUNCE_MS = 220;

export function QuickSearchBar() {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const navigate = useNavigate();
  const { user } = useAuthSession();
  const userId = user?.id ?? null;
  const playerActions = useOptionalPlayerActions();

  const containerRef = useRef<HTMLDivElement>(null);
  const catalogFetchedRef = useRef(false);

  const [value, setValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<SearchHistoryEntry[]>(() => loadRichSearchHistory(userId));
  const [catalogCache, setCatalogCache] = useState<CatalogCache | null>(null);
  const [liveResults, setLiveResults] = useState<SearchResponseDto | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);

  useEffect(() => {
    setHistory(loadRichSearchHistory(userId));
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen]);

  const warmCatalogCache = () => {
    if (catalogFetchedRef.current) return;
    catalogFetchedRef.current = true;
    void fetchHomeCatalog()
      .then((res) => {
        setCatalogCache({
          tracks: res.sections.freshPicks,
          artists: res.sections.featuredArtists,
          albums: res.sections.discoverAlbums,
        });
      })
      .catch(() => {
        catalogFetchedRef.current = false;
      });
  };

  const trimmed = value.trim();
  const lowerTrimmed = trimmed.toLowerCase();

  useEffect(() => {
    if (!isOpen || trimmed.length < MELOFY_LIMITS.SEARCH_MIN_CHARS) {
      setLiveResults(null);
      setIsSuggesting(false);
      return;
    }

    const controller = new AbortController();
    setIsSuggesting(true);
    const timerId = window.setTimeout(() => {
      void searchCatalog({ q: trimmed, type: 'all', limit: 4 }, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setLiveResults(res);
          }
        })
        .catch((err: unknown) => {
          if (!isAbortError(err) && !controller.signal.aborted) {
            setLiveResults(null);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSuggesting(false);
          }
        });
    }, SUGGESTION_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [isOpen, trimmed]);

  const matchingHistory = useMemo(() => {
    if (!trimmed) return history;
    return history.filter((item) => item.term.toLowerCase().includes(lowerTrimmed)).slice(0, 3);
  }, [history, lowerTrimmed, trimmed]);

  const localFallbackSuggestions = useMemo(() => {
    if (!catalogCache || !trimmed || trimmed.length >= MELOFY_LIMITS.SEARCH_MIN_CHARS) {
      return null;
    }
    return {
      tracks: catalogCache.tracks
        .filter(
          (track) =>
            track.title.toLowerCase().includes(lowerTrimmed) ||
            track.artistNames.some((name) => name.toLowerCase().includes(lowerTrimmed)),
        )
        .slice(0, 4),
      artists: catalogCache.artists
        .filter((artist) => artist.name.toLowerCase().includes(lowerTrimmed))
        .slice(0, 3),
      albums: catalogCache.albums
        .filter(
          (album) =>
            album.title.toLowerCase().includes(lowerTrimmed) ||
            album.artistNames.some((name) => name.toLowerCase().includes(lowerTrimmed)),
        )
        .slice(0, 3),
    };
  }, [catalogCache, lowerTrimmed, trimmed]);

  const suggestedTracks =
    trimmed.length >= MELOFY_LIMITS.SEARCH_MIN_CHARS
      ? (liveResults?.tracks?.items.slice(0, 4) ?? [])
      : (localFallbackSuggestions?.tracks ?? []);
  const suggestedArtists =
    trimmed.length >= MELOFY_LIMITS.SEARCH_MIN_CHARS
      ? (liveResults?.artists?.items.slice(0, 3) ?? [])
      : (localFallbackSuggestions?.artists ?? []);
  const suggestedAlbums =
    trimmed.length >= MELOFY_LIMITS.SEARCH_MIN_CHARS
      ? (liveResults?.albums?.items.slice(0, 3) ?? [])
      : (localFallbackSuggestions?.albums ?? []);

  const hasCatalogMatches =
    suggestedTracks.length > 0 || suggestedArtists.length > 0 || suggestedAlbums.length > 0;

  const commitAndNavigateToSearch = (term: string) => {
    const clean = term.trim();
    setIsOpen(false);
    setValue('');
    if (clean.length > 0) {
      setHistory(addRichSearchHistory(userId, { kind: 'query', term: clean }));
      void navigate(`/search?q=${encodeURIComponent(clean)}`);
    } else {
      void navigate('/search');
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    commitAndNavigateToSearch(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && !value && isOpen) {
      setIsOpen(false);
    }
  };

  const handleSelectTrack = (track: TrackDto) => {
    setHistory(
      addRichSearchHistory(userId, {
        kind: 'track',
        id: track.id,
        term: track.title,
        subtitle: track.artistNames.join(', '),
        coverUrl: track.coverUrl,
        track,
      }),
    );
    setIsOpen(false);
    if (playerActions) {
      playerActions.playTrack(track);
      setValue('');
    } else {
      commitAndNavigateToSearch(track.title);
    }
  };

  const handleSelectArtist = (artist: ArtistDto) => {
    setHistory(
      addRichSearchHistory(userId, {
        kind: 'artist',
        id: artist.id,
        term: artist.name,
        coverUrl: artist.coverUrl,
      }),
    );
    setIsOpen(false);
    setValue('');
    void navigate(`/artist/${encodeURIComponent(artist.id)}`);
  };

  const handleSelectAlbum = (album: AlbumDto) => {
    setHistory(
      addRichSearchHistory(userId, {
        kind: 'album',
        id: album.id,
        term: album.title,
        subtitle: album.artistNames.join(', '),
        coverUrl: album.coverUrl,
      }),
    );
    setIsOpen(false);
    setValue('');
    void navigate(`/album/${encodeURIComponent(album.id)}`);
  };

  const handleSelectHistoryEntry = (entry: SearchHistoryEntry) => {
    if (entry.kind === 'track' && entry.track) {
      handleSelectTrack(entry.track);
      return;
    }
    if (entry.kind === 'artist' && entry.id) {
      setHistory(addRichSearchHistory(userId, entry));
      setIsOpen(false);
      setValue('');
      void navigate(`/artist/${encodeURIComponent(entry.id)}`);
      return;
    }
    if (entry.kind === 'album' && entry.id) {
      setHistory(addRichSearchHistory(userId, entry));
      setIsOpen(false);
      setValue('');
      void navigate(`/album/${encodeURIComponent(entry.id)}`);
      return;
    }
    commitAndNavigateToSearch(entry.term);
  };

  const handleRemoveHistory = (entry: SearchHistoryEntry) => {
    setHistory(removeRichSearchHistoryItem(userId, entry));
  };

  const handleClearAllHistory = () => {
    clearSearchHistory(userId);
    setHistory([]);
  };

  const quickDiscoverTracks = useMemo(() => {
    if (trimmed.length > 0 || history.length > 0 || !catalogCache) return [];
    return catalogCache.tracks.slice(0, 4);
  }, [catalogCache, history.length, trimmed.length]);

  const formatEntrySubtitle = (entry: SearchHistoryEntry): string => {
    if (entry.kind === 'track') {
      return `${isVi ? 'Bài hát' : 'Track'}${entry.subtitle ? ` · ${entry.subtitle}` : ''}`;
    }
    if (entry.kind === 'album') {
      return `${isVi ? 'Album' : 'Album'}${entry.subtitle ? ` · ${entry.subtitle}` : ''}`;
    }
    if (entry.kind === 'artist') {
      return isVi ? 'Nghệ sĩ' : 'Artist';
    }
    return isVi ? 'Tìm kiếm gần đây' : 'Recent search';
  };

  return (
    <div ref={containerRef} className="relative z-50 hidden w-full max-w-md md:block">
      <form onSubmit={handleSubmit} role="search" aria-label={t('topbar.quickSearchLabel')}>
        <SearchInput
          value={value}
          onChange={(nextValue) => {
            setValue(nextValue);
            setIsOpen(true);
            warmCatalogCache();
          }}
          onFocus={() => {
            setHistory(loadRichSearchHistory(userId));
            setIsOpen(true);
            warmCatalogCache();
          }}
          onKeyDown={handleKeyDown}
          onClear={() => {
            setIsOpen(true);
            setLiveResults(null);
          }}
          isLoading={isSuggesting}
          label={t('topbar.quickSearchLabel')}
          placeholder={t('topbar.quickSearchPlaceholder')}
          inputClassName="rounded-full pr-10 shadow-sm focus:border-[var(--melofy-accent)] focus:shadow-[0_0_0_3px_var(--melofy-accent-soft)]"
          aria-expanded={isOpen}
          aria-controls="quick-search-suggestions-panel"
          autoComplete="off"
        />
      </form>

      {isOpen && (
        <div
          id="quick-search-suggestions-panel"
          role="region"
          aria-label={isVi ? 'Lịch sử và gợi ý tìm kiếm' : 'Search history and suggestions'}
          className="melofy-page-enter absolute left-0 right-0 top-full z-50 mt-2 max-h-[72vh] overflow-y-auto rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/80 bg-[var(--melofy-surface-elevated)] p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        >
          {trimmed.length === 0 ? (
            <div className="space-y-2 p-1">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-sm font-bold text-[var(--melofy-text)]">
                  {isVi ? 'Các tìm kiếm gần đây' : 'Recent searches'}
                </span>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllHistory}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--melofy-border)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-muted)] transition-colors hover:border-[var(--melofy-accent)] hover:text-[var(--melofy-text)]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>{isVi ? 'Xóa tất cả' : 'Clear all'}</span>
                  </button>
                )}
              </div>

              {history.length > 0 ? (
                <ul className="space-y-1" aria-label={isVi ? 'Từ khóa đã tìm' : 'Search history'}>
                  {history.map((entry) => (
                    <li
                      key={`${entry.kind}:${entry.id ?? entry.term}`}
                      className="group flex items-center gap-2 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 transition-colors hover:bg-[var(--melofy-surface-hover)]"
                    >
                      <button
                        type="button"
                        aria-label={entry.term}
                        onClick={() => handleSelectHistoryEntry(entry)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        {entry.coverUrl ? (
                          <img
                            src={entry.coverUrl}
                            alt=""
                            className={
                              entry.kind === 'artist'
                                ? 'h-11 w-11 shrink-0 rounded-full object-cover shadow'
                                : 'h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover shadow'
                            }
                          />
                        ) : (
                          <span
                            className={
                              entry.kind === 'artist'
                                ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]'
                                : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]'
                            }
                          >
                            {entry.kind === 'artist' ? (
                              <UserRound className="h-4 w-4" aria-hidden="true" />
                            ) : entry.kind === 'album' ? (
                              <Disc3 className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Clock className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                            {entry.term}
                          </p>
                          <p className="truncate text-xs text-[var(--melofy-muted)]">
                            {formatEntrySubtitle(entry)}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveHistory(entry)}
                        aria-label={
                          isVi
                            ? `Xóa "${entry.term}" khỏi lịch sử tìm kiếm`
                            : `Remove "${entry.term}" from search history`
                        }
                        title={isVi ? 'Xóa' : 'Remove'}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--melofy-muted)] opacity-75 transition-colors hover:bg-[var(--melofy-bg)] hover:text-[var(--melofy-text)] group-hover:opacity-100"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-2 text-xs text-[var(--melofy-muted)]">
                  {isVi ? 'Chưa có lịch sử tìm kiếm gần đây.' : 'No recent searches yet.'}
                </p>
              )}

              {quickDiscoverTracks.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--melofy-border)]/70 pt-2.5">
                  <span className="block px-2 text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
                    {isVi ? 'Gợi ý phổ biến' : 'Popular picks'}
                  </span>
                  <ul className="space-y-0.5">
                    {quickDiscoverTracks.map((track) => (
                      <li key={track.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectTrack(track)}
                          className="group flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--melofy-surface-hover)]"
                        >
                          {track.coverUrl ? (
                            <img
                              src={track.coverUrl}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]">
                              <Disc3 className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-[var(--melofy-muted)]">
                              {isVi ? 'Bài hát' : 'Track'} · {track.artistNames.join(', ')}
                            </p>
                          </div>
                          <Play
                            className="h-4 w-4 shrink-0 text-[var(--melofy-muted)] opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 p-1">
              {matchingHistory.length > 0 && (
                <div className="space-y-0.5">
                  <span className="block px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
                    {isVi ? 'Tìm kiếm gần đây' : 'Recent'}
                  </span>
                  <ul>
                    {matchingHistory.map((entry) => (
                      <li key={`${entry.kind}:${entry.id ?? entry.term}`}>
                        <button
                          type="button"
                          aria-label={entry.term}
                          onClick={() => handleSelectHistoryEntry(entry)}
                          className="flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--melofy-surface-hover)]"
                        >
                          <Clock
                            className="h-4 w-4 shrink-0 text-[var(--melofy-muted)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--melofy-text)]">
                              {entry.term}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {suggestedTracks.length > 0 && (
                <div className="space-y-0.5">
                  <span className="block px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
                    {isVi ? 'Bài hát' : 'Tracks'}
                  </span>
                  <ul>
                    {suggestedTracks.map((track) => (
                      <li key={track.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectTrack(track)}
                          className="group flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--melofy-surface-hover)]"
                        >
                          {track.coverUrl ? (
                            <img
                              src={track.coverUrl}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]">
                              <Disc3 className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-[var(--melofy-muted)]">
                              {isVi ? 'Bài hát' : 'Track'} · {track.artistNames.join(', ')}
                            </p>
                          </div>
                          <Play
                            className="h-4 w-4 shrink-0 text-[var(--melofy-muted)] opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {suggestedArtists.length > 0 && (
                <div className="space-y-0.5">
                  <span className="block px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
                    {isVi ? 'Nghệ sĩ' : 'Artists'}
                  </span>
                  <ul>
                    {suggestedArtists.map((artist) => (
                      <li key={artist.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectArtist(artist)}
                          className="flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--melofy-surface-hover)]"
                        >
                          {artist.coverUrl ? (
                            <img
                              src={artist.coverUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-11 w-11 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]">
                              <UserRound className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {artist.name}
                            </p>
                            <p className="truncate text-xs text-[var(--melofy-muted)]">
                              {isVi ? 'Nghệ sĩ' : 'Artist'}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {suggestedAlbums.length > 0 && (
                <div className="space-y-0.5">
                  <span className="block px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
                    {isVi ? 'Album' : 'Albums'}
                  </span>
                  <ul>
                    {suggestedAlbums.map((album) => (
                      <li key={album.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectAlbum(album)}
                          className="flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--melofy-surface-hover)]"
                        >
                          {album.coverUrl ? (
                            <img
                              src={album.coverUrl}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)]">
                              <Disc3 className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {album.title}
                            </p>
                            <p className="truncate text-xs text-[var(--melofy-muted)]">
                              {isVi ? 'Album' : 'Album'} · {album.artistNames.join(', ')}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!isSuggesting && !hasCatalogMatches && matchingHistory.length === 0 && (
                <p className="px-2.5 py-2 text-xs text-[var(--melofy-muted)]">
                  {trimmed.length < MELOFY_LIMITS.SEARCH_MIN_CHARS
                    ? isVi
                      ? 'Nhập thêm ký tự hoặc nhấn Enter để tìm kiếm.'
                      : 'Type more characters or press Enter to search.'
                    : isVi
                      ? `Không có gợi ý nhanh cho "${trimmed}".`
                      : `No quick suggestions for "${trimmed}".`}
                </p>
              )}

              <button
                type="button"
                onClick={() => commitAndNavigateToSearch(trimmed)}
                className="flex w-full items-center gap-2.5 rounded-[var(--melofy-radius-sm)] border-t border-[var(--melofy-border)]/70 px-2.5 py-2.5 text-left text-xs font-semibold text-[var(--melofy-accent)] transition-colors hover:bg-[var(--melofy-surface-hover)]"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isVi ? `Tìm kiếm "${trimmed}"` : `Search for "${trimmed}"`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
