import type { TrackDto } from '@melofy/shared';
import { Disc3, Mic2, Music2, PlayCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState, Skeleton, Tabs } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';
import { useAuth } from '../../auth/index.js';
import { AdminArtistsDirectory } from '../components/AdminArtistsDirectory.js';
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

export function CreatorStudioPage(props: CreatorStudioPageProps) {
  const { user } = useAuth();
  if (user?.role === 'ADMIN') {
    return <AdminArtistsDirectory />;
  }
  return <CreatorStudioWorkspace {...props} />;
}

function CreatorStudioWorkspace({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: CreatorStudioPageProps) {
  const { t } = useTranslation();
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
          {t('studio.eyebrow')}
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('studio.title')}</h1>
        <p className="text-sm text-[var(--melofy-muted)]">{t('studio.subtitle')}</p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Mic2 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{t('studio.artists')}</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{artists.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Disc3 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{t('studio.albums')}</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{albums.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <Music2 className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{t('studio.tracks')}</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">{tracks.length}</p>
        </div>

        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--melofy-muted)]">
            <PlayCircle className="h-3.5 w-3.5 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{t('studio.totalPlays')}</span>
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
            items={[
              { value: 'artist', label: t('studio.tabArtist') },
              { value: 'albums', label: t('studio.tabAlbums') },
              { value: 'upload', label: t('studio.tabUpload') },
              { value: 'tracks', label: t('studio.tabTracks') },
            ]}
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
