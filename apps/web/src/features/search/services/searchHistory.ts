const MAX_SEARCH_HISTORY_ITEMS = 8;
const MAX_TERM_LENGTH = 100;

export function getSearchHistoryStorageKey(userId?: string | null): string {
  return `melofy_search_history_${userId && userId.trim().length > 0 ? userId : 'guest'}`;
}

export function loadSearchHistory(userId?: string | null): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getSearchHistoryStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim().slice(0, MAX_TERM_LENGTH);
      if (!trimmed) continue;
      const normalized = trimmed.toLowerCase();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      items.push(trimmed);
      if (items.length >= MAX_SEARCH_HISTORY_ITEMS) break;
    }
    return items;
  } catch {
    return [];
  }
}

function saveSearchHistory(userId: string | null | undefined, items: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getSearchHistoryStorageKey(userId), JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function addSearchHistory(userId: string | null | undefined, rawTerm: string): string[] {
  const trimmed = rawTerm.trim().slice(0, MAX_TERM_LENGTH);
  if (!trimmed) return loadSearchHistory(userId);
  const existing = loadSearchHistory(userId);
  const normalized = trimmed.toLowerCase();
  const next = [trimmed, ...existing.filter((item) => item.toLowerCase() !== normalized)].slice(
    0,
    MAX_SEARCH_HISTORY_ITEMS,
  );
  saveSearchHistory(userId, next);
  return next;
}

export function removeSearchHistoryItem(
  userId: string | null | undefined,
  termToRemove: string,
): string[] {
  const normalized = termToRemove.trim().toLowerCase();
  const next = loadSearchHistory(userId).filter((item) => item.toLowerCase() !== normalized);
  saveSearchHistory(userId, next);
  return next;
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
