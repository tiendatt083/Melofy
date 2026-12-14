import type { TrackDto } from '@melofy/shared';
import {
  createContext,
  useContext,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import { playerReducer } from '../reducer/playerReducer.js';
import {
  INITIAL_PLAYER_STATE,
  type CompletedPlaybackSession,
  type PlayerAction,
  type PlayerState,
  type QueueItem,
  type RepeatMode,
} from '../types/player.types.js';

export interface PlayerMetaState {
  queue: readonly QueueItem[];
  canonicalOrder: readonly QueueItem[];
  activeQueueId: string | null;
  activeIndex: number;
  activeTrack: TrackDto | null;
  isPlaying: boolean;
  durationMs: number;
  volume: number;
  repeatMode: RepeatMode;
  shuffleEnabled: boolean;
  playbackSessionId: string | null;
  lastCompletedSession: CompletedPlaybackSession | null;
}

export interface PlayerProgressState {
  positionMs: number;
  durationMs: number;
  accumulatedPlayedMs: number;
}

export interface PlayerActions {
  playTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  setQueue: (
    tracks: readonly TrackDto[],
    options?: { startIndex?: number; autoplay?: boolean },
  ) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (positionMs: number) => void;
  syncProgress: (positionMs: number, durationMs?: number, deltaPlayedMs?: number) => void;
  next: (manual?: boolean) => void;
  previous: () => void;
  setVolume: (volume: number) => void;
  setRepeatMode: (repeatMode: RepeatMode) => void;
  cycleRepeat: () => void;
  addToQueue: (track: TrackDto, position?: 'next' | 'end') => void;
  autoplayAppendTrack: (track: TrackDto, options?: { manual?: boolean; queueId?: string }) => void;
  removeFromQueue: (queueId: string) => void;
  moveQueueItem: (queueId: string, direction: 'up' | 'down') => void;
  selectQueueItem: (queueId: string, autoplay?: boolean) => void;
  clearUpcoming: () => void;
  clearQueue: () => void;
  toggleShuffle: (options?: {
    enabled?: boolean;
    random?: () => number;
    shuffledOrder?: readonly string[];
  }) => void;
  reset: () => void;
}

export interface PlayerDispatchValue {
  dispatch: Dispatch<PlayerAction>;
  actions: PlayerActions;
  registerAutoplayNextHandler?: (handler: ((manual: boolean) => boolean) | null) => void;
}

const PlayerStateContext = createContext<PlayerMetaState | null>(null);
const PlayerProgressContext = createContext<PlayerProgressState | null>(null);
const PlayerDispatchContext = createContext<PlayerDispatchValue | null>(null);

let fallbackIdCounter = 0;

function generateRuntimeId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  fallbackIdCounter += 1;
  return `00000000-0000-4000-8000-${fallbackIdCounter.toString(16).padStart(12, '0')}`;
}

export interface PlayerProviderProps {
  children: ReactNode;
  initialState?: Partial<PlayerState>;
}

/**
 * Mounted outside React Router routes so navigation never resets queue or playback state.
 * Splits meta state, high-frequency progress state, and stable dispatch/actions contexts.
 */
export function PlayerProvider({ children, initialState }: PlayerProviderProps) {
  const [state, dispatch] = useReducer(playerReducer, initialState, (overrides) => ({
    ...INITIAL_PLAYER_STATE,
    ...overrides,
  }));
  const autoplayNextHandlerRef = useRef<((manual: boolean) => boolean) | null>(null);

  const activeTrack =
    state.activeIndex >= 0 ? (state.queue[state.activeIndex]?.track ?? null) : null;

  const metaValue = useMemo<PlayerMetaState>(
    () => ({
      queue: state.queue,
      canonicalOrder: state.canonicalOrder,
      activeQueueId: state.activeQueueId,
      activeIndex: state.activeIndex,
      activeTrack,
      isPlaying: state.isPlaying,
      durationMs: state.durationMs,
      volume: state.volume,
      repeatMode: state.repeatMode,
      shuffleEnabled: state.shuffleEnabled,
      playbackSessionId: state.playbackSessionId,
      lastCompletedSession: state.lastCompletedSession,
    }),
    [
      activeTrack,
      state.activeIndex,
      state.activeQueueId,
      state.canonicalOrder,
      state.durationMs,
      state.isPlaying,
      state.lastCompletedSession,
      state.playbackSessionId,
      state.queue,
      state.repeatMode,
      state.shuffleEnabled,
      state.volume,
    ],
  );

  const progressValue = useMemo<PlayerProgressState>(
    () => ({
      positionMs: state.positionMs,
      durationMs: state.durationMs,
      accumulatedPlayedMs: state.accumulatedPlayedMs,
    }),
    [state.accumulatedPlayedMs, state.durationMs, state.positionMs],
  );

  const dispatchValue = useMemo<PlayerDispatchValue>(
    () => ({
      dispatch,
      registerAutoplayNextHandler: (handler) => {
        autoplayNextHandlerRef.current = handler;
      },
      actions: {
        playTrack: (track, queueContext) =>
          dispatch({
            type: 'PLAY_TRACK',
            track,
            queueContext,
            sessionId: generateRuntimeId(),
          }),
        setQueue: (tracks, options) =>
          dispatch({
            type: 'SET_QUEUE',
            tracks,
            startIndex: options?.startIndex,
            autoplay: options?.autoplay,
            sessionId: generateRuntimeId(),
          }),
        play: () => dispatch({ type: 'PLAY', sessionId: generateRuntimeId() }),
        pause: () => dispatch({ type: 'PAUSE' }),
        togglePlay: () => dispatch({ type: 'TOGGLE_PLAY', sessionId: generateRuntimeId() }),
        seek: (positionMs) => dispatch({ type: 'SEEK', positionMs }),
        syncProgress: (positionMs, durationMs, deltaPlayedMs) =>
          dispatch({ type: 'SYNC_PROGRESS', positionMs, durationMs, deltaPlayedMs }),
        next: (manual = true) => {
          if (manual && autoplayNextHandlerRef.current?.(true)) {
            return;
          }
          dispatch({ type: 'NEXT', manual, sessionId: generateRuntimeId() });
        },
        previous: () => dispatch({ type: 'PREVIOUS', sessionId: generateRuntimeId() }),
        setVolume: (volume) => dispatch({ type: 'SET_VOLUME', volume }),
        setRepeatMode: (repeatMode) => dispatch({ type: 'SET_REPEAT', repeatMode }),
        cycleRepeat: () => dispatch({ type: 'CYCLE_REPEAT' }),
        addToQueue: (track, position = 'end') =>
          dispatch({
            type: 'ADD_TO_QUEUE',
            track,
            position,
            sessionId: generateRuntimeId(),
          }),
        autoplayAppendTrack: (track, options) =>
          dispatch({
            type: 'AUTOPLAY_APPEND_TRACK',
            track,
            manual: options?.manual,
            queueId: options?.queueId,
            sessionId: generateRuntimeId(),
          }),
        removeFromQueue: (queueId) =>
          dispatch({
            type: 'REMOVE_FROM_QUEUE',
            queueId,
            sessionId: generateRuntimeId(),
          }),
        moveQueueItem: (queueId, direction) =>
          dispatch({
            type: 'MOVE_QUEUE_ITEM',
            queueId,
            direction,
          }),
        selectQueueItem: (queueId, autoplay = true) =>
          dispatch({
            type: 'SELECT_QUEUE_ITEM',
            queueId,
            autoplay,
            sessionId: generateRuntimeId(),
          }),
        clearUpcoming: () => dispatch({ type: 'CLEAR_UPCOMING' }),
        clearQueue: () => dispatch({ type: 'CLEAR_QUEUE' }),
        toggleShuffle: (options) =>
          dispatch({
            type: 'TOGGLE_SHUFFLE',
            enabled: options?.enabled,
            random: options?.random,
            shuffledOrder: options?.shuffledOrder,
          }),
        reset: () => dispatch({ type: 'RESET' }),
      },
    }),
    [dispatch],
  );

  return (
    <PlayerDispatchContext.Provider value={dispatchValue}>
      <PlayerStateContext.Provider value={metaValue}>
        <PlayerProgressContext.Provider value={progressValue}>
          {children}
        </PlayerProgressContext.Provider>
      </PlayerStateContext.Provider>
    </PlayerDispatchContext.Provider>
  );
}

export function usePlayerState(): PlayerMetaState {
  const ctx = useContext(PlayerStateContext);
  if (!ctx) {
    throw new Error('usePlayerState must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayerProgress(): PlayerProgressState {
  const ctx = useContext(PlayerProgressContext);
  if (!ctx) {
    throw new Error('usePlayerProgress must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayerDispatch(): Dispatch<PlayerAction> {
  const ctx = useContext(PlayerDispatchContext);
  if (!ctx) {
    throw new Error('usePlayerDispatch must be used within a PlayerProvider');
  }
  return ctx.dispatch;
}

export function usePlayerActions(): PlayerActions {
  const ctx = useContext(PlayerDispatchContext);
  if (!ctx) {
    throw new Error('usePlayerActions must be used within a PlayerProvider');
  }
  return ctx.actions;
}

export function useOptionalPlayerActions(): PlayerActions | null {
  const ctx = useContext(PlayerDispatchContext);
  return ctx ? ctx.actions : null;
}

export function useRegisterAutoplayNextHandler():
  ((handler: ((manual: boolean) => boolean) | null) => void) | undefined {
  const ctx = useContext(PlayerDispatchContext);
  if (!ctx) {
    throw new Error('useRegisterAutoplayNextHandler must be used within a PlayerProvider');
  }
  return ctx.registerAutoplayNextHandler;
}
