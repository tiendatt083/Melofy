import { DEMO_ALBUMS, DEMO_TRACKS, MELOFY_LIMITS, type AlbumDto } from '@melofy/shared';

export function getApiSharedSmokeSummary(): {
  albumCount: number;
  trackCount: number;
  firstAlbum: AlbumDto | undefined;
  csrfHeader: string;
} {
  return {
    albumCount: DEMO_ALBUMS.length,
    trackCount: DEMO_TRACKS.length,
    firstAlbum: DEMO_ALBUMS[0],
    csrfHeader: MELOFY_LIMITS.CSRF_HEADER,
  };
}
