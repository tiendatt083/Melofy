import type { TrackDto } from '@melofy/shared';
import { DEMO_TRACKS } from '@melofy/shared';
import { describe, expect, it } from 'vitest';
import {
  INITIAL_PLAYER_STATE,
  PREVIOUS_RESTART_THRESHOLD_MS,
  clampPosition,
  clampVolume,
  isValidPlayableTrack,
  playerReducer,
} from '../src/features/player/index.js';

const track1 = DEMO_TRACKS[0]!;
const track2 = DEMO_TRACKS[1]!;
const track3 = DEMO_TRACKS[2]!;

const invalidIdTrack: TrackDto = {
  ...track1,
  id: '   ',
};

const invalidDurationTrack: TrackDto = {
  ...track1,
  id: 'demo-invalid-0',
  durationMs: 0,
};

describe('A10 playerReducer', () => {
  it('ignores playback actions cleanly when queue is empty', () => {
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'PLAY' })).toBe(INITIAL_PLAYER_STATE);
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'PAUSE' })).toBe(INITIAL_PLAYER_STATE);
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'TOGGLE_PLAY' })).toBe(INITIAL_PLAYER_STATE);
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'SEEK', positionMs: 12_000 })).toBe(
      INITIAL_PLAYER_STATE,
    );
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'NEXT' })).toBe(INITIAL_PLAYER_STATE);
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'PREVIOUS' })).toBe(INITIAL_PLAYER_STATE);
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'TICK', deltaMs: 500 })).toBe(
      INITIAL_PLAYER_STATE,
    );
  });

  it('validates playable tracks and assigns unique queueIds for duplicate tracks', () => {
    expect(isValidPlayableTrack(track1)).toBe(true);
    expect(isValidPlayableTrack(invalidIdTrack)).toBe(false);
    expect(isValidPlayableTrack(invalidDurationTrack)).toBe(false);

    // Invalid track rejected when idle
    expect(playerReducer(INITIAL_PLAYER_STATE, { type: 'PLAY_TRACK', track: invalidIdTrack })).toBe(
      INITIAL_PLAYER_STATE,
    );

    // Playing duplicate tracks creates unique queueIds deterministically
    const state1 = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'PLAY_TRACK',
      track: track1,
      queueContext: [track1, invalidIdTrack, track2, track1, invalidDurationTrack],
    });
    const state2 = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'PLAY_TRACK',
      track: track1,
      queueContext: [track1, invalidIdTrack, track2, track1, invalidDurationTrack],
    });

    expect(state1).toEqual(state2);
    expect(state1.queue).toHaveLength(3);
    const queueIds = state1.queue.map((item) => item.queueId);
    expect(new Set(queueIds).size).toBe(3);
    expect(state1.activeIndex).toBe(0);
    expect(state1.isPlaying).toBe(true);
    expect(state1.durationMs).toBe(track1.durationMs);

    // All-invalid SET_QUEUE preserves active playback; empty array clears queue
    const rejectedSet = playerReducer(state1, {
      type: 'SET_QUEUE',
      tracks: [invalidIdTrack, invalidDurationTrack],
    });
    expect(rejectedSet).toBe(state1);

    const cleared = playerReducer(state1, { type: 'SET_QUEUE', tracks: [] });
    expect(cleared.queue).toHaveLength(0);
    expect(cleared.activeIndex).toBe(-1);
    expect(cleared.activeQueueId).toBeNull();
    expect(cleared.isPlaying).toBe(false);
  });

  it('clamps seek position and volume without incrementing accumulatedPlayedMs on seek', () => {
    expect(clampVolume(-0.4, 0.5)).toBe(0);
    expect(clampVolume(1.8, 0.5)).toBe(1);
    expect(clampVolume(Number.NaN, 0.5)).toBe(0.5);
    expect(clampPosition(-100, 10_000)).toBe(0);
    expect(clampPosition(99_999, 10_000)).toBe(10_000);
    expect(clampPosition(Number.POSITIVE_INFINITY, 10_000, 4_000)).toBe(4_000);

    let state = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'PLAY_TRACK',
      track: track1,
      queueContext: [track1, track2],
    });

    state = playerReducer(state, { type: 'SET_VOLUME', volume: 2.5 });
    expect(state.volume).toBe(1);
    state = playerReducer(state, { type: 'SET_VOLUME', volume: -1 });
    expect(state.volume).toBe(0);
    state = playerReducer(state, { type: 'SET_VOLUME', volume: Number.NaN });
    expect(state.volume).toBe(0);

    state = playerReducer(state, { type: 'SEEK', positionMs: 45_000 });
    expect(state.positionMs).toBe(45_000);
    expect(state.accumulatedPlayedMs).toBe(0);

    state = playerReducer(state, { type: 'SEEK', positionMs: track1.durationMs + 5_000 });
    expect(state.positionMs).toBe(track1.durationMs);
    expect(state.accumulatedPlayedMs).toBe(0);

    state = playerReducer(state, { type: 'SEEK', positionMs: -25 });
    expect(state.positionMs).toBe(0);
  });

  it('handles play, pause, toggle, tick, and repeat modes (off, all, one) plus manual next override', () => {
    let state = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'SET_QUEUE',
      tracks: [track1, track2],
      startIndex: 99, // clamps to last index (1)
      autoplay: false,
      sessionId: 'sess-a',
    });

    expect(state.activeIndex).toBe(1);
    expect(state.isPlaying).toBe(false);
    expect(state.playbackSessionId).toBe('sess-a');

    // Ticking while paused does nothing
    expect(playerReducer(state, { type: 'TICK', deltaMs: 1_000 })).toBe(state);

    // Toggle starts playing; pause stops
    state = playerReducer(state, { type: 'TOGGLE_PLAY' });
    expect(state.isPlaying).toBe(true);
    state = playerReducer(state, { type: 'TICK', deltaMs: 2_500 });
    expect(state.positionMs).toBe(2_500);
    expect(state.accumulatedPlayedMs).toBe(2_500);

    // Natural end on last track with repeat='off' stops playback at durationMs
    state = playerReducer(state, { type: 'TICK', deltaMs: track2.durationMs });
    expect(state.activeIndex).toBe(1);
    expect(state.isPlaying).toBe(false);
    expect(state.positionMs).toBe(track2.durationMs);

    // Pressing PLAY when stopped at end restarts from 0 with a new session
    state = playerReducer(state, { type: 'PLAY', sessionId: 'sess-restart' });
    expect(state.isPlaying).toBe(true);
    expect(state.positionMs).toBe(0);
    expect(state.playbackSessionId).toBe('sess-restart');
    expect(state.accumulatedPlayedMs).toBe(0);

    // Cycle repeat: off -> all -> one -> off
    state = playerReducer(state, { type: 'CYCLE_REPEAT' });
    expect(state.repeatMode).toBe('all');

    // Natural end on last track with repeat='all' wraps to index 0
    state = playerReducer(state, {
      type: 'TICK',
      deltaMs: track2.durationMs,
      sessionId: 'sess-loop',
    });
    expect(state.activeIndex).toBe(0);
    expect(state.isPlaying).toBe(true);
    expect(state.positionMs).toBe(0);
    expect(state.playbackSessionId).toBe('sess-loop');

    // Repeat='one': natural end replays track 0 with fresh session; manual NEXT still skips to track 1!
    state = playerReducer(state, { type: 'CYCLE_REPEAT' });
    expect(state.repeatMode).toBe('one');
    state = playerReducer(state, {
      type: 'TICK',
      deltaMs: track1.durationMs,
      sessionId: 'sess-repeat-one',
    });
    expect(state.activeIndex).toBe(0);
    expect(state.isPlaying).toBe(true);
    expect(state.playbackSessionId).toBe('sess-repeat-one');

    state = playerReducer(state, { type: 'NEXT', manual: true, sessionId: 'sess-manual-skip' });
    expect(state.activeIndex).toBe(1);
    expect(state.playbackSessionId).toBe('sess-manual-skip');

    // Manual NEXT on last track when repeat='off' stops cleanly
    state = playerReducer(state, { type: 'CYCLE_REPEAT' });
    expect(state.repeatMode).toBe('off');
    state = playerReducer(state, { type: 'NEXT' });
    expect(state.isPlaying).toBe(false);
    expect(state.positionMs).toBe(0);
  });

  it('restarts track on PREVIOUS when positionMs > 3000ms and steps backward otherwise', () => {
    let state = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'SET_QUEUE',
      tracks: [track1, track2, track3],
      startIndex: 1,
      autoplay: true,
      sessionId: 'sess-start',
    });

    // At 3001ms (>3s) -> PREVIOUS restarts track2 at 0ms
    state = playerReducer(state, { type: 'SEEK', positionMs: PREVIOUS_RESTART_THRESHOLD_MS + 1 });
    state = playerReducer(state, { type: 'PREVIOUS' });
    expect(state.activeIndex).toBe(1);
    expect(state.positionMs).toBe(0);

    // At 3000ms (<=3s) -> PREVIOUS goes back to track1
    state = playerReducer(state, { type: 'SEEK', positionMs: PREVIOUS_RESTART_THRESHOLD_MS });
    state = playerReducer(state, { type: 'PREVIOUS', sessionId: 'sess-prev' });
    expect(state.activeIndex).toBe(0);
    expect(state.positionMs).toBe(0);
    expect(state.playbackSessionId).toBe('sess-prev');

    // At index 0 with repeat='off' -> PREVIOUS stays at 0
    state = playerReducer(state, { type: 'PREVIOUS' });
    expect(state.activeIndex).toBe(0);

    // At index 0 with repeat='all' -> PREVIOUS wraps to last track
    state = playerReducer(state, { type: 'SET_REPEAT', repeatMode: 'all' });
    state = playerReducer(state, { type: 'PREVIOUS', sessionId: 'sess-wrap-back' });
    expect(state.activeIndex).toBe(2);
    expect(state.playbackSessionId).toBe('sess-wrap-back');

    // RESET clears queue/session while keeping volume
    state = playerReducer(state, { type: 'SET_VOLUME', volume: 0.35 });
    state = playerReducer(state, { type: 'RESET' });
    expect(state.queue).toHaveLength(0);
    expect(state.activeQueueId).toBeNull();
    expect(state.volume).toBe(0.35);
    expect(state.repeatMode).toBe('off');
  });

  it('adds duplicate tracks with unique queueIds, rejects invalid tracks, removes current cleanly, and preserves activeIndex on reorder', () => {
    const track4 = DEMO_TRACKS[3]!;

    // Reject adding invalid track to queue
    expect(
      playerReducer(INITIAL_PLAYER_STATE, { type: 'ADD_TO_QUEUE', track: invalidIdTrack }),
    ).toBe(INITIAL_PLAYER_STATE);

    // Adding first demo track activates paused at 0ms
    let state = playerReducer(INITIAL_PLAYER_STATE, { type: 'ADD_TO_QUEUE', track: track1 });
    expect(state.queue).toHaveLength(1);
    expect(state.activeIndex).toBe(0);
    expect(state.isPlaying).toBe(false);

    // Add duplicate track1 and track2, track3
    state = playerReducer(state, { type: 'ADD_TO_QUEUE', track: track2 });
    state = playerReducer(state, { type: 'ADD_TO_QUEUE', track: track1 }); // duplicate!
    state = playerReducer(state, { type: 'ADD_TO_QUEUE', track: track3, position: 'next' });
    state = playerReducer(state, { type: 'ADD_TO_QUEUE', track: track4 });
    state = playerReducer(state, { type: 'PLAY' });

    const ids = state.queue.map((q) => q.queueId);
    expect(new Set(ids).size).toBe(5);
    // Order: [track1(0), track3(1), track2(2), track1-dup(3), track4(4)]
    expect(state.queue.map((q) => q.track.id)).toEqual([
      track1.id,
      track3.id,
      track2.id,
      track1.id,
      track4.id,
    ]);

    // Move upcoming track2 up around position -> activeIndex tracks activeQueueId accurately
    const activeId = state.activeQueueId!;
    state = playerReducer(state, { type: 'MOVE_QUEUE_ITEM', fromIndex: 2, toIndex: 0 });
    expect(state.queue[0]?.track.id).toBe(track2.id);
    expect(state.activeQueueId).toBe(activeId);
    expect(state.activeIndex).toBe(1);

    // Remove item BEFORE activeIndex -> activeIndex shifts down without stopping playback
    const beforeId = state.queue[0]!.queueId;
    state = playerReducer(state, { type: 'REMOVE_FROM_QUEUE', queueId: beforeId });
    expect(state.activeQueueId).toBe(activeId);
    expect(state.activeIndex).toBe(0);
    expect(state.isPlaying).toBe(true);

    // Remove CURRENT item (index 0) -> selects next track (track3) and keeps playing
    state = playerReducer(state, {
      type: 'REMOVE_FROM_QUEUE',
      queueId: activeId,
      sessionId: '00000000-0000-4000-8000-0000000000aa',
    });
    expect(state.queue[state.activeIndex]?.track.id).toBe(track3.id);
    expect(state.activeIndex).toBe(0);
    expect(state.isPlaying).toBe(true);

    // Move to last track and remove it: repeat='off' stops playback; repeat='all' wraps to 0
    const lastItem = state.queue[state.queue.length - 1]!;
    state = playerReducer(state, { type: 'SELECT_QUEUE_ITEM', queueId: lastItem.queueId });
    expect(state.activeIndex).toBe(state.queue.length - 1);
    const stoppedAfterRemovingLast = playerReducer(state, {
      type: 'REMOVE_FROM_QUEUE',
      queueId: lastItem.queueId,
    });
    expect(stoppedAfterRemovingLast.isPlaying).toBe(false);

    const repeatAllState = playerReducer(state, { type: 'SET_REPEAT', repeatMode: 'all' });
    const wrappedAfterRemovingLast = playerReducer(repeatAllState, {
      type: 'REMOVE_FROM_QUEUE',
      queueId: lastItem.queueId,
    });
    expect(wrappedAfterRemovingLast.activeIndex).toBe(0);
    expect(wrappedAfterRemovingLast.isPlaying).toBe(true);
  });

  it('toggles deterministic shuffle retaining current, playing upcoming once, and restores canonical remaining order when off', () => {
    const track4 = DEMO_TRACKS[3]!;
    let state = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'SET_QUEUE',
      tracks: [track1, track2, track3, track4],
      startIndex: 1, // active = track2
      autoplay: true,
    });

    state = playerReducer(state, { type: 'SEEK', positionMs: 12_000 });
    const activeId = state.activeQueueId!;
    const expectedIds = new Set(state.queue.map((q) => q.queueId));

    // Injected deterministic RNG: retains track2 at index 0, shuffles [track1, track3, track4] once
    let rngStep = 0;
    const injectedRng = () => {
      const seq = [0.1, 0.85, 0.4];
      return seq[rngStep++ % seq.length] ?? 0.5;
    };

    const shuffled = playerReducer(state, { type: 'TOGGLE_SHUFFLE', random: injectedRng });
    expect(shuffled.shuffleEnabled).toBe(true);
    expect(shuffled.activeQueueId).toBe(activeId);
    expect(shuffled.activeIndex).toBe(0);
    expect(shuffled.positionMs).toBe(12_000);
    expect(shuffled.isPlaying).toBe(true);
    expect(new Set(shuffled.queue.map((q) => q.queueId))).toEqual(expectedIds);
    expect(shuffled.queue).toHaveLength(4);

    // Same RNG produces identical deterministic order
    rngStep = 0;
    const shuffledAgain = playerReducer(state, { type: 'TOGGLE_SHUFFLE', random: injectedRng });
    expect(shuffledAgain.queue).toEqual(shuffled.queue);

    // Remove one upcoming track while shuffled -> canonicalOrder updates too
    const removedUpcomingId = shuffled.queue[2]!.queueId;
    const afterRemove = playerReducer(shuffled, {
      type: 'REMOVE_FROM_QUEUE',
      queueId: removedUpcomingId,
    });
    expect(afterRemove.queue).toHaveLength(3);

    // Turn shuffle OFF -> restores canonical remaining order without the removed track!
    const restored = playerReducer(afterRemove, { type: 'TOGGLE_SHUFFLE', enabled: false });
    expect(restored.shuffleEnabled).toBe(false);
    expect(restored.activeQueueId).toBe(activeId);
    expect(restored.queue.map((q) => q.queueId)).toEqual(
      restored.canonicalOrder.map((q) => q.queueId),
    );
    expect(restored.queue.some((q) => q.queueId === removedUpcomingId)).toBe(false);

    // CLEAR_UPCOMING keeps active & earlier tracks; CLEAR_QUEUE empties queue completely
    const clearedUpcoming = playerReducer(restored, { type: 'CLEAR_UPCOMING' });
    expect(clearedUpcoming.activeQueueId).toBe(activeId);
    expect(clearedUpcoming.queue.slice(clearedUpcoming.activeIndex + 1)).toHaveLength(0);

    const clearedAll = playerReducer(restored, { type: 'CLEAR_QUEUE' });
    expect(clearedAll.queue).toHaveLength(0);
    expect(clearedAll.activeQueueId).toBeNull();
    expect(clearedAll.isPlaying).toBe(false);
  });

  it('appends and activates autoplay tracks cleanly while preserving completed session stats', () => {
    let state = playerReducer(INITIAL_PLAYER_STATE, {
      type: 'PLAY_TRACK',
      track: track1,
      sessionId: 'sess-track-1',
    });
    state = playerReducer(state, {
      type: 'SYNC_PROGRESS',
      positionMs: 12_000,
      deltaPlayedMs: 12_000,
    });

    const appended = playerReducer(state, {
      type: 'AUTOPLAY_APPEND_TRACK',
      track: track3,
      manual: false,
      queueId: 'track3-autoplay',
      sessionId: 'sess-autoplay-1',
    });

    expect(appended.queue).toHaveLength(2);
    expect(appended.activeIndex).toBe(1);
    expect(appended.activeQueueId).toBe('track3-autoplay');
    expect(appended.isPlaying).toBe(true);
    expect(appended.playbackSessionId).toBe('sess-autoplay-1');
    expect(appended.lastCompletedSession).toEqual({
      trackId: track1.id,
      playbackSessionId: 'sess-track-1',
      listenedMs: 12_000,
      durationMs: track1.durationMs,
    });

    expect(
      playerReducer(appended, {
        type: 'AUTOPLAY_APPEND_TRACK',
        track: invalidIdTrack,
      }),
    ).toBe(appended);
  });
});
