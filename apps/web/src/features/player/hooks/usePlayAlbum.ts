import type { AlbumDto, TrackDto } from '@melofy/shared';
import { useCallback, useRef } from 'react';
import { notify } from '../../../shared/components/Toast.js';
import { api, isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { usePlayerActions } from '../context/PlayerContext.js';

/**
 * Provides discovery-page handlers (`playDemoTrack`, `playAlbumTracks`, `playDemoAlbum`)
 * connected to PlayerContext, guarding strictly against non-demo sources and rapid clicks.
 */
export function useDiscoveryPlayback() {
  const actions = usePlayerActions();
  const albumRequestAbortRef = useRef<AbortController | null>(null);

  const playDemoTrack = useCallback(
    (track: TrackDto, queueContext?: readonly TrackDto[]) => {
      if (track.source !== 'demo') {
        notify.info('Spotify tracks cannot be played in the simulation player.');
        return;
      }
      actions.playTrack(track, queueContext);
    },
    [actions],
  );

  const playAlbumTracks = useCallback(
    (tracks: readonly TrackDto[]) => {
      const demoTracks = tracks.filter((track) => track.source === 'demo');
      if (demoTracks.length === 0) {
        notify.info('No playable demo tracks found in this album.');
        return;
      }
      actions.setQueue(demoTracks, { startIndex: 0, autoplay: true });
    },
    [actions],
  );

  const playDemoAlbum = useCallback(
    async (album: AlbumDto) => {
      if (album.source !== 'demo') {
        notify.info('Spotify albums are external-only and cannot be simulated.');
        return;
      }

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
            params: { source: 'demo', limit: 50, offset: 0 },
          },
        );

        if (controller.signal.aborted) {
          return;
        }

        const demoTracks = result.items.filter((track) => track.source === 'demo');
        if (demoTracks.length === 0) {
          notify.info(`No demo tracks available in "${album.title}".`);
          return;
        }

        actions.setQueue(demoTracks, { startIndex: 0, autoplay: true });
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
    playDemoTrack,
    playAlbumTracks,
    playDemoAlbum,
  };
}
