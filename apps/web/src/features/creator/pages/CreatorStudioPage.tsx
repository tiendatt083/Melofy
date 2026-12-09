import type { TrackDto } from '@melofy/shared';
import { Disc3, Mic2, Music2, PlayCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErrorState, Skeleton, Tabs, type TabOption } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';
import { AlbumsPanel } from '../components/AlbumsPanel.js';
import { ArtistProfilePanel } from '../components/ArtistProfilePanel.js';
import { TracksTablePanel } from '../components/TracksTablePanel.js';
import { UploadTrackForm } from '../components/UploadTrackForm.js';
import { useCreatorStudio } from '../hooks/useCreatorStudio.js';

export type StudioTab = 'artist' | 'albums' | 'upload' | 'tracks';

export interface CreatorStudioPageProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

const STUDIO_TABS: readonly TabOption<StudioTab>[] = [
  { value: 'artist', label: 'Artist Profile' },
  { value: 'albums', label: 'Albums' },
  { value: 'upload', label: 'Upload Track' },
  { value: 'tracks', label: 'My Tracks' },
];

export function CreatorStudioPage({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: CreatorStudioPageProps) {
  const {
    artists,
    albums,
    tracks,
    isLoading,
    error,
    refetch,
    upsertArtist,
    removeArtist,
    upsertAlbum,
    removeAlbum,
    addTrack,
    updateTrackInList,
    removeTrack,
  } = useCreatorStudio();

  const [activeTab, setActiveTab] = useState<StudioTab>('artist');

  const totalPlays = useMemo(
    () => tracks.reduce((sum, track) => sum + track.playCount, 0),
    [tracks],
  );

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          Creator Studio
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Creator Studio</h1>
        <p className="text-sm text-[var(--melofy-muted)]">
          Manage your Artist profile, organize Albums, upload self-hosted tracks, and monitor real
          play counts.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Mic2 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>Artists</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{artists.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Disc3 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>Albums</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{albums.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Music2 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>Tracks</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{tracks.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <PlayCircle className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>Total Plays</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatPlayCount(totalPlays)}</p>
        </div>
      </div>

      {isLoading ? (
        <div
          className="space-y-4"
          role="status"
          aria-busy="true"
          aria-label="Loading Creator Studio"
        >
          <Skeleton className="h-11 w-full max-w-md" label="Loading studio navigation" />
          <Skeleton className="h-64 w-full" label="Loading studio workspace" />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load Creator Studio"
          message={error.message}
          onRetry={refetch}
        />
      ) : (
        <div className="space-y-5">
          <Tabs
            ariaLabel="Creator Studio sections"
            items={STUDIO_TABS}
            value={activeTab}
            onChange={setActiveTab}
          />

          {activeTab === 'artist' ? (
            <ArtistProfilePanel artists={artists} onSaved={upsertArtist} onDeleted={removeArtist} />
          ) : null}

          {activeTab === 'albums' ? (
            <AlbumsPanel
              artists={artists}
              albums={albums}
              onSaved={upsertAlbum}
              onDeleted={removeAlbum}
              onGoToArtist={() => setActiveTab('artist')}
            />
          ) : null}

          {activeTab === 'upload' ? (
            <UploadTrackForm
              albums={albums}
              onUploaded={addTrack}
              onGoToAlbums={() => setActiveTab('albums')}
            />
          ) : null}

          {activeTab === 'tracks' ? (
            <TracksTablePanel
              tracks={tracks}
              activeTrackId={activeTrackId}
              isPlayerPlaying={isPlayerPlaying}
              onPlayTrack={onPlayTrack}
              onUpdated={updateTrackInList}
              onDeleted={removeTrack}
              onGoToUpload={() => setActiveTab('upload')}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
