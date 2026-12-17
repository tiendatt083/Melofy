import type { TrackDto } from '@melofy/shared';
import { Disc3, Music2, PlayCircle, Users } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ErrorState, Skeleton } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';
import { useAuth } from '../../auth/index.js';
import { AdminArtistsDirectory } from '../components/AdminArtistsDirectory.js';
import { AlbumsPanel } from '../components/AlbumsPanel.js';
import { ArtistProfilePanel } from '../components/ArtistProfilePanel.js';
import { TracksTablePanel } from '../components/TracksTablePanel.js';
import { UploadTrackForm } from '../components/UploadTrackForm.js';
import { useCreatorStudio } from '../hooks/useCreatorStudio.js';

export type StudioSection = 'artist' | 'albums' | 'upload' | 'tracks';
export type StudioTab = StudioSection;

export interface CreatorStudioPageProps {
  section?: StudioSection;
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
  section = 'artist',
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: CreatorStudioPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    artists,
    albums,
    tracks,
    isLoading,
    error,
    refetch,
    upsertArtist,
    upsertAlbum,
    removeAlbum,
    addTrack,
    updateTrackInList,
    removeTrack,
  } = useCreatorStudio();

  const totalPlays = useMemo(
    () => tracks.reduce((sum, track) => sum + track.playCount, 0),
    [tracks],
  );
  const totalFollowers = useMemo(
    () => artists.reduce((sum, artist) => sum + (artist.followerCount ?? 0), 0),
    [artists],
  );

  const sectionTitles: Record<StudioSection, string> = {
    artist: t('studio.tabArtist'),
    albums: t('studio.tabAlbums'),
    upload: t('studio.tabUpload'),
    tracks: t('studio.tabTracks'),
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          {t('studio.eyebrow')}
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{sectionTitles[section]}</h1>
      </header>

      {isLoading ? (
        <div
          className="space-y-4"
          role="status"
          aria-busy="true"
          aria-label="Loading Creator Studio"
        >
          <Skeleton className="h-24 w-full" label="Loading studio summary" />
          <Skeleton className="h-64 w-full" label="Loading studio workspace" />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load Creator Studio"
          message={error.message}
          onRetry={refetch}
        />
      ) : (
        <div className="space-y-6">
          {section === 'artist' ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { icon: Disc3, label: t('studio.albums'), value: albums.length.toLocaleString() },
                  {
                    icon: Music2,
                    label: t('studio.tracks'),
                    value: tracks.length.toLocaleString(),
                  },
                  {
                    icon: PlayCircle,
                    label: t('studio.totalPlays'),
                    value: totalPlays.toLocaleString(),
                    ariaLabel: formatPlayCount(totalPlays),
                  },
                  {
                    icon: Users,
                    label: t('studio.followers'),
                    value: totalFollowers.toLocaleString(),
                  },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="flex items-center justify-between gap-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--melofy-muted)]">
                        <Icon
                          className="h-4 w-4 shrink-0 text-[var(--melofy-accent)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{stat.label}</span>
                      </div>
                      <p
                        aria-label={stat.ariaLabel}
                        className="shrink-0 text-lg font-bold tabular-nums text-[var(--melofy-text)]"
                      >
                        {stat.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              <ArtistProfilePanel artists={artists} onSaved={upsertArtist} />
            </>
          ) : null}

          {section === 'albums' ? (
            <AlbumsPanel
              artists={artists}
              albums={albums}
              tracks={tracks}
              onSaved={upsertAlbum}
              onDeleted={removeAlbum}
              onGoToArtist={() => void navigate('/studio')}
            />
          ) : null}

          {section === 'upload' ? (
            <UploadTrackForm
              albums={albums}
              onUploaded={addTrack}
              onGoToAlbums={() => void navigate('/studio/albums')}
            />
          ) : null}

          {section === 'tracks' ? (
            <TracksTablePanel
              tracks={tracks}
              activeTrackId={activeTrackId}
              isPlayerPlaying={isPlayerPlaying}
              onPlayTrack={onPlayTrack}
              onUpdated={updateTrackInList}
              onDeleted={removeTrack}
              onGoToUpload={() => void navigate('/studio/upload')}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
