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

export function formatPlayCount(playCount: number): string {
  const safe = Number.isFinite(playCount) && playCount > 0 ? Math.floor(playCount) : 0;
  return `${safe.toLocaleString('en-US')} ${safe === 1 ? 'play' : 'plays'}`;
}
