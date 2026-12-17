import type { TrackDto } from '@melofy/shared';

const MAX_SEARCH_HISTORY_ITEMS = 8;
const MAX_TERM_LENGTH = 100;

export type SearchHistoryEntryKind = 'query' | 'track' | 'artist' | 'album';

export interface SearchHistoryEntry {
  kind: SearchHistoryEntryKind;
  term: string;
  id?: string;
  subtitle?: string | null;
  coverUrl?: string | null;
  track?: TrackDto;
}

export function getSearchHistoryStorageKey(userId?: string | null): string {
  return `melofy_search_history_${userId && userId.trim().length > 0 ? userId : 'guest'}`;
}

function normalizeEntry(raw: unknown): SearchHistoryEntry | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().slice(0, MAX_TERM_LENGTH);
    return trimmed ? { kind: 'query', term: trimmed } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<SearchHistoryEntry>;
  if (typeof candidate.term !== 'string') return null;
  const trimmed = candidate.term.trim().slice(0, MAX_TERM_LENGTH);
  if (!trimmed) return null;
  const kind: SearchHistoryEntryKind =
    candidate.kind === 'track' || candidate.kind === 'artist' || candidate.kind === 'album'
      ? candidate.kind
      : 'query';
  return {
    kind,
    term: trimmed,
    ...(typeof candidate.id === 'string' && candidate.id ? { id: candidate.id } : {}),
    ...(typeof candidate.subtitle === 'string' ? { subtitle: candidate.subtitle } : {}),
    ...(typeof candidate.coverUrl === 'string' || candidate.coverUrl === null
      ? { coverUrl: candidate.coverUrl }
      : {}),
    ...(candidate.track && typeof candidate.track === 'object' ? { track: candidate.track } : {}),
  };
}

export function loadRichSearchHistory(userId?: string | null): SearchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getSearchHistoryStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: SearchHistoryEntry[] = [];
    for (const rawEntry of parsed) {
      const normalized = normalizeEntry(rawEntry);
      if (!normalized) continue;
      const key = `${normalized.kind}:${normalized.id ?? normalized.term.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(normalized);
      if (items.length >= MAX_SEARCH_HISTORY_ITEMS) break;
    }
    return items;
  } catch {
    return [];
  }
}

export function loadSearchHistory(userId?: string | null): string[] {
  return loadRichSearchHistory(userId).map((entry) => entry.term);
}

function saveRichSearchHistory(
  userId: string | null | undefined,
  items: readonly SearchHistoryEntry[],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getSearchHistoryStorageKey(userId), JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function addRichSearchHistory(
  userId: string | null | undefined,
  entry: SearchHistoryEntry,
): SearchHistoryEntry[] {
  const normalized = normalizeEntry(entry);
  const existing = loadRichSearchHistory(userId);
  if (!normalized) return existing;
  const dedupKey = `${normalized.kind}:${normalized.id ?? normalized.term.toLowerCase()}`;
  const termLower = normalized.term.toLowerCase();
  const filtered = existing.filter((item) => {
    const itemKey = `${item.kind}:${item.id ?? item.term.toLowerCase()}`;
    if (itemKey === dedupKey) return false;
    if (
      normalized.kind === 'query' &&
      item.kind === 'query' &&
      item.term.toLowerCase() === termLower
    ) {
      return false;
    }
    return true;
  });
  const next = [normalized, ...filtered].slice(0, MAX_SEARCH_HISTORY_ITEMS);
  saveRichSearchHistory(userId, next);
  return next;
}

export function addSearchHistory(userId: string | null | undefined, rawTerm: string): string[] {
  const updated = addRichSearchHistory(userId, { kind: 'query', term: rawTerm });
  return updated.map((entry) => entry.term);
}

export function removeRichSearchHistoryItem(
  userId: string | null | undefined,
  target: Pick<SearchHistoryEntry, 'term'> & Partial<Pick<SearchHistoryEntry, 'kind' | 'id'>>,
): SearchHistoryEntry[] {
  const normalizedTerm = target.term.trim().toLowerCase();
  const next = loadRichSearchHistory(userId).filter((item) => {
    if (target.kind && target.id) {
      return !(item.kind === target.kind && item.id === target.id);
    }
    return item.term.toLowerCase() !== normalizedTerm;
  });
  saveRichSearchHistory(userId, next);
  return next;
}

export function removeSearchHistoryItem(
  userId: string | null | undefined,
  termToRemove: string,
): string[] {
  return removeRichSearchHistoryItem(userId, { term: termToRemove }).map((entry) => entry.term);
}

export function clearSearchHistory(userId?: string | null): string[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(getSearchHistoryStorageKey(userId));
    } catch {
      // Ignore storage errors cleanly.
    }
  }
  return [];
}
