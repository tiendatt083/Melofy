import type { AlbumDto, TrackDto } from '@melofy/shared';
import { useCallback, useRef } from 'react';
import { notify } from '../../../shared/components/Toast.js';
import { api, isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { usePlayerActions } from '../context/PlayerContext.js';

/**
 * Provides discovery-page playback handlers connected to PlayerContext,
 * guarding cleanly against empty albums and rapid aborting clicks.
 */
export function useDiscoveryPlayback() {
  const actions = usePlayerActions();
  const albumRequestAbortRef = useRef<AbortController | null>(null);

  const playTrack = useCallback(
    (track: TrackDto, queueContext?: readonly TrackDto[]) => {
      actions.playTrack(track, queueContext);
    },
    [actions],
  );

  const playAlbumTracks = useCallback(
    (tracks: readonly TrackDto[]) => {
      if (tracks.length === 0) {
        notify.info('No playable tracks found in this album.');
        return;
      }
      actions.setQueue(tracks, { startIndex: 0, autoplay: true });
    },
    [actions],
  );

  const playAlbum = useCallback(
    async (album: AlbumDto) => {
      if (albumRequestAbortRef.current) {
        albumRequestAbortRef.current.abort();
      }
      const controller = new AbortController();
      albumRequestAbortRef.current = controller;

      try {
        const result = await api.getPaginated<TrackDto>(
          `/music/albums/${encodeURIComponent(album.id)}/tracks`,
          {
            signal: controller.signal,
            params: { limit: 50, offset: 0 },
          },
        );

        if (controller.signal.aborted) {
          return;
        }

        if (result.items.length === 0) {
          notify.info(`No tracks available in "${album.title}".`);
          return;
        }

        actions.setQueue(result.items, { startIndex: 0, autoplay: true });
      } catch (err) {
        if (isAbortError(err)) {
          return;
        }
        const normalized = normalizeAxiosError(err);
        notify.error(`Unable to play album: ${normalized.message}`);
      }
    },
    [actions],
  );

  return {
    playTrack,
    playAlbumTracks,
    playAlbum,
  };
}
