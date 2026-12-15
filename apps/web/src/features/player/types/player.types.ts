import type { TrackDto } from '@melofy/shared';

export type RepeatMode = 'off' | 'one' | 'all';

export const PREVIOUS_RESTART_THRESHOLD_MS = 3_000;
export const DEFAULT_PLAYER_VOLUME = 0.8;

export interface QueueItem {
  queueId: string;
  track: TrackDto;
}

export interface CompletedPlaybackSession {
  trackId: string;
  playbackSessionId: string;
  listenedMs: number;
  durationMs: number;
}

export interface PlayerState {
  queue: readonly QueueItem[];
  canonicalOrder: readonly QueueItem[];
  activeQueueId: string | null;
  activeIndex: number;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  volume: number;
  repeatMode: RepeatMode;
  shuffleEnabled: boolean;
  playbackSessionId: string | null;
  accumulatedPlayedMs: number;
  lastCompletedSession: CompletedPlaybackSession | null;
}

export type PlayerAction =
  | {
      type: 'PLAY_TRACK';
      track: TrackDto;
      queueContext?: readonly TrackDto[];
      sessionId?: string;
      queueIds?: readonly string[];
    }
  | {
      type: 'SET_QUEUE';
      tracks: readonly TrackDto[];
      startIndex?: number;
      autoplay?: boolean;
      sessionId?: string;
      queueIds?: readonly string[];
    }
  | {
      type: 'PLAY';
      sessionId?: string;
    }
  | {
      type: 'PAUSE';
    }
  | {
      type: 'TOGGLE_PLAY';
      sessionId?: string;
    }
  | {
      type: 'SEEK';
      positionMs: number;
    }
  | {
      type: 'TICK';
      deltaMs: number;
      sessionId?: string;
    }
  | {
      type: 'SYNC_PROGRESS';
      positionMs: number;
      durationMs?: number;
      deltaPlayedMs?: number;
    }
  | {
      type: 'NEXT';
      manual?: boolean;
      sessionId?: string;
    }
  | {
      type: 'PREVIOUS';
      sessionId?: string;
    }
  | {
      type: 'SET_VOLUME';
      volume: number;
    }
  | {
      type: 'SET_REPEAT';
      repeatMode: RepeatMode;
    }
  | {
      type: 'CYCLE_REPEAT';
    }
  | {
      type: 'ADD_TO_QUEUE';
      track: TrackDto;
      position?: 'next' | 'end';
      queueId?: string;
      sessionId?: string;
    }
  | {
      type: 'AUTOPLAY_APPEND_TRACK';
      track: TrackDto;
      manual?: boolean;
      queueId?: string;
      sessionId?: string;
    }
  | {
      type: 'REMOVE_FROM_QUEUE';
      queueId: string;
      sessionId?: string;
    }
  | {
      type: 'MOVE_QUEUE_ITEM';
      queueId?: string;
      direction?: 'up' | 'down';
      fromIndex?: number;
      toIndex?: number;
    }
  | {
      type: 'SELECT_QUEUE_ITEM';
      queueId: string;
      autoplay?: boolean;
      sessionId?: string;
    }
  | {
      type: 'CLEAR_UPCOMING';
    }
  | {
      type: 'CLEAR_QUEUE';
    }
  | {
      type: 'TOGGLE_SHUFFLE';
      enabled?: boolean;
      random?: () => number;
      shuffledOrder?: readonly string[];
    }
  | {
      type: 'HYDRATE_STATE';
      state: Partial<PlayerState>;
    }
  | {
      type: 'RESET';
    };

export const INITIAL_PLAYER_STATE: PlayerState = {
  queue: [],
  canonicalOrder: [],
  activeQueueId: null,
  activeIndex: -1,
  isPlaying: false,
  positionMs: 0,
  durationMs: 0,
  volume: DEFAULT_PLAYER_VOLUME,
  repeatMode: 'off',
  shuffleEnabled: false,
  playbackSessionId: null,
  accumulatedPlayedMs: 0,
  lastCompletedSession: null,
};
