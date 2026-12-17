import i18n from '../i18n/i18n.js';

export function formatDuration(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return '0:00';
  }
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatReleaseYear(releaseDate: string | null | undefined): string | null {
  if (!releaseDate) {
    return null;
  }
  const year = releaseDate.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : null;
}

export function formatPlayCountNumber(playCount: number): string {
  const safe = Number.isFinite(playCount) && playCount > 0 ? Math.floor(playCount) : 0;
  return safe.toLocaleString(i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatPlayCount(playCount: number): string {
  const safe = Number.isFinite(playCount) && playCount > 0 ? Math.floor(playCount) : 0;
  const formatted = formatPlayCountNumber(safe);
  if (i18n.resolvedLanguage === 'vi') {
    return `${formatted} lượt nghe`;
  }
  return `${formatted} ${safe === 1 ? 'play' : 'plays'}`;
}

export function formatShortDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) {
    return null;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatTotalDuration(totalMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
  }
  if (totalMinutes >= 1) {
    return `${totalMinutes} min`;
  }
  return `${Math.max(1, totalSeconds)} sec`;
}
