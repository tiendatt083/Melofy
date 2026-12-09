import type { PlaybackHistoryItemDto } from '@melofy/shared';

export interface HistoryDateGroup {
  key: string;
  label: string;
  items: PlaybackHistoryItemDto[];
}

function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatHistoryDateLabel(date: Date, today: Date, yesterday: Date): string {
  const key = toLocalDayKey(date);
  if (key === toLocalDayKey(today)) {
    return 'Today';
  }
  if (key === toLocalDayKey(yesterday)) {
    return 'Yesterday';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Groups playback history items (assumed newest first) into local calendar day sections.
 */
export function groupHistoryByDate(
  items: readonly PlaybackHistoryItemDto[],
  now: Date = new Date(),
): HistoryDateGroup[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const groupsByKey = new Map<string, HistoryDateGroup>();

  for (const item of items) {
    const playedDate = new Date(item.playedAt);
    const valid = !Number.isNaN(playedDate.getTime());
    const key = valid ? toLocalDayKey(playedDate) : 'unknown';
    const label = valid ? formatHistoryDateLabel(playedDate, today, yesterday) : 'Earlier';

    let group = groupsByKey.get(key);
    if (!group) {
      group = { key, label, items: [] };
      groupsByKey.set(key, group);
    }
    group.items.push(item);
  }

  return Array.from(groupsByKey.values());
}
