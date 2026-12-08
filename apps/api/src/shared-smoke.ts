import {
  DEMO_ALBUMS,
  DEMO_TRACKS,
  MELOFY_LIMITS,
  type AlbumDto,
  type MusicSource,
} from '@melofy/shared';

export function getApiSharedSmokeSummary(): {
  source: MusicSource;
  albumCount: number;
  trackCount: number;
  firstAlbum: AlbumDto | undefined;
  csrfHeader: string;
} {
  return {
    source: 'demo',
    albumCount: DEMO_ALBUMS.length,
    trackCount: DEMO_TRACKS.length,
    firstAlbum: DEMO_ALBUMS[0],
    csrfHeader: MELOFY_LIMITS.CSRF_HEADER,
  };
}
