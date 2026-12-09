import type { TrackDto } from '@melofy/shared';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AddToPlaylistModal } from '../components/AddToPlaylistModal.js';

export interface AddToPlaylistContextValue {
  openAddToPlaylist: (track: TrackDto) => void;
}

const AddToPlaylistContext = createContext<AddToPlaylistContextValue | null>(null);

export function AddToPlaylistProvider({ children }: { children: ReactNode }) {
  const [selectedTrack, setSelectedTrack] = useState<TrackDto | null>(null);

  const openAddToPlaylist = useCallback((track: TrackDto) => {
    setSelectedTrack(track);
  }, []);

  const handleClose = useCallback(() => {
    setSelectedTrack(null);
  }, []);

  return (
    <AddToPlaylistContext.Provider value={{ openAddToPlaylist }}>
      {children}
      <AddToPlaylistModal
        open={selectedTrack !== null}
        track={selectedTrack}
        onClose={handleClose}
      />
    </AddToPlaylistContext.Provider>
  );
}

export function useAddToPlaylist(): AddToPlaylistContextValue {
  const ctx = useContext(AddToPlaylistContext);
  if (!ctx) {
    throw new Error('useAddToPlaylist must be used inside AddToPlaylistProvider');
  }
  return ctx;
}
