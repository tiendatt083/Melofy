export { ArtistPage, type ArtistPageProps } from './pages/ArtistPage.js';
export { ArtistHeader, type ArtistHeaderProps } from './components/ArtistHeader.js';
export { useArtistDetail, type UseArtistDetailResult } from './hooks/useArtistDetail.js';
export {
  DEFAULT_ARTIST_ALBUMS_LIMIT,
  fetchAlbumTracksForArtist,
  fetchArtistAlbums,
  fetchArtistDetail,
} from './services/artistApi.js';
