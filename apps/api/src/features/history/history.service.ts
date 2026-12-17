import { getHistoryThresholdMs, MELOFY_LIMITS, type PlaybackHistoryItemDto } from '@melofy/shared';
import type { Database, DbClient } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { PUBLISHED, toTrackDto, trackInclude } from '../../repositories/catalog.repository.js';

export interface HistoryInput {
  trackId: string;
  playbackSessionId: string;
  listenedMs: number;
}

export interface RecordResult {
  created: boolean;
  item: PlaybackHistoryItemDto;
}

const historyInclude = { track: { include: trackInclude } } as const;

async function loadItem(db: DbClient, id: string): Promise<PlaybackHistoryItemDto> {
  const row = await db.playbackHistory.findUniqueOrThrow({
    where: { id },
    include: historyInclude,
  });
  return {
    id: row.id,
    trackId: row.trackId,
    playbackSessionId: row.playbackSessionId,
    playedAt: row.playedAt.toISOString(),
    listenedMs: row.listenedMs,
    track: toTrackDto(row.track),
  };
}

export async function listHistory(
  db: DbClient,
  userId: string,
  slice: { take: number; skip: number },
): Promise<PlaybackHistoryItemDto[]> {
  const rows = await db.playbackHistory.findMany({
    where: { userId, track: PUBLISHED },
    include: historyInclude,
    orderBy: [{ playedAt: 'desc' }, { id: 'desc' }],
    ...slice,
  });
  return rows.map((row) => ({
    id: row.id,
    trackId: row.trackId,
    playbackSessionId: row.playbackSessionId,
    playedAt: row.playedAt.toISOString(),
    listenedMs: row.listenedMs,
    track: toTrackDto(row.track),
  }));
}

/** Replays of a `(userId, playbackSessionId)` pair resolve to the stored row, never a second count. */
async function resolveExisting(
  db: DbClient,
  userId: string,
  input: HistoryInput,
): Promise<RecordResult | null> {
  const existing = await db.playbackHistory.findUnique({
    where: { userId_playbackSessionId: { userId, playbackSessionId: input.playbackSessionId } },
    select: { id: true, trackId: true },
  });
  if (!existing) {
    return null;
  }
  if (existing.trackId !== input.trackId) {
    throw new AppError(
      409,
      'PLAYBACK_SESSION_CONFLICT',
      'Playback session already belongs to another track',
    );
  }
  return { created: false, item: await loadItem(db, existing.id) };
}

/**
 * Inserts the history row and bumps `tracks.play_count` in one transaction. The unique
 * `(user_id, playback_session_id)` index serialises concurrent retries: the loser's
 * `ON CONFLICT DO NOTHING` waits for the winner, then resolves to its row.
 */
export async function recordPlay(
  db: Database,
  userId: string,
  input: HistoryInput,
): Promise<RecordResult> {
  return db.$transaction(async (tx) => {
    const replay = await resolveExisting(tx, userId, input);
    if (replay) {
      return replay;
    }
    const track = await tx.track.findFirst({
      where: { id: input.trackId, ...PUBLISHED },
      select: { durationMs: true },
    });
    if (!track) {
      throw new AppError(422, 'INVALID_TRACK', 'Unknown or unavailable track identifier');
    }
    if (input.listenedMs < getHistoryThresholdMs(track.durationMs)) {
      throw new AppError(422, 'THRESHOLD_NOT_MET', 'Listened time is below the history threshold');
    }
    if (input.listenedMs > track.durationMs + MELOFY_LIMITS.HISTORY_OVERAGE_TOLERANCE_MS) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', [
        { path: 'listenedMs', message: 'Listened time exceeds the track duration' },
      ]);
    }
    const inserted = await tx.playbackHistory.createMany({
      data: [{ userId, ...input }],
      skipDuplicates: true,
    });
    if (inserted.count === 0) {
      const raced = await resolveExisting(tx, userId, input);
      if (raced) {
        return raced;
      }
    }
    await tx.track.update({
      where: { id: input.trackId },
      data: { playCount: { increment: 1 } },
    });
    const row = await tx.playbackHistory.findUniqueOrThrow({
      where: { userId_playbackSessionId: { userId, playbackSessionId: input.playbackSessionId } },
      select: { id: true },
    });
    return { created: true, item: await loadItem(tx, row.id) };
  });
}
