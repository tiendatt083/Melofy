import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_HOME_FEATURED,
  DEMO_TOP_SAMPLE_RANKINGS,
  DEMO_TRACKS,
  MELOFY_LIMITS,
  findDemoAlbumById,
  findDemoArtistById,
  findDemoTrackById,
} from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_PUBLIC_DIR = path.resolve(__dirname, '../../../apps/web/public');

describe('Canonical demo catalog integrity', () => {
  it('meets minimum counts and unique stable IDs', () => {
    expect(DEMO_ARTISTS.length).toBeGreaterThanOrEqual(6);
    expect(DEMO_ALBUMS.length).toBeGreaterThanOrEqual(8);
    expect(DEMO_TRACKS.length).toBeGreaterThanOrEqual(24);

    expect(new Set(DEMO_ARTISTS.map((a) => a.id)).size).toBe(DEMO_ARTISTS.length);
    expect(new Set(DEMO_ALBUMS.map((a) => a.id)).size).toBe(DEMO_ALBUMS.length);
    expect(new Set(DEMO_TRACKS.map((t) => t.id)).size).toBe(DEMO_TRACKS.length);
  });

  it('maintains valid references, positive durations, and demo-only metadata', () => {
    const artistMap = new Map(DEMO_ARTISTS.map((a) => [a.id, a]));
    const albumMap = new Map(DEMO_ALBUMS.map((a) => [a.id, a]));
    const coverSet = new Set<string>(MELOFY_LIMITS.DEMO_COVER_PATHS);

    for (const album of DEMO_ALBUMS) {
      expect(album.source).toBe('demo');
      expect(album.externalUrl).toBeNull();
      expect(coverSet.has(album.coverUrl ?? '')).toBe(true);
      expect(album.artistIds.length).toBe(album.artistNames.length);
      album.artistIds.forEach((artistId, idx) => {
        const artist = artistMap.get(artistId);
        expect(artist).toBeDefined();
        expect(artist?.name).toBe(album.artistNames[idx]);
      });

      const albumTracks = DEMO_TRACKS.filter((t) => t.albumId === album.id);
      expect(albumTracks.length).toBe(album.totalTracks);
    }

    for (const track of DEMO_TRACKS) {
      expect(track.source).toBe('demo');
      expect(track.durationMs).toBeGreaterThan(0);
      expect(track.externalUrl).toBeNull();
      expect(coverSet.has(track.coverUrl ?? '')).toBe(true);

      const album = albumMap.get(track.albumId);
      expect(album).toBeDefined();
      expect(album?.title).toBe(track.albumTitle);

      track.artistIds.forEach((artistId, idx) => {
        const artist = artistMap.get(artistId);
        expect(artist).toBeDefined();
        expect(artist?.name).toBe(track.artistNames[idx]);
      });
    }
  });

  it('maps every coverUrl to an existing local SVG asset in apps/web/public', () => {
    for (const coverPath of MELOFY_LIMITS.DEMO_COVER_PATHS) {
      const fullPath = path.join(WEB_PUBLIC_DIR, coverPath.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      const svg = fs.readFileSync(fullPath, 'utf8');
      expect(svg).toContain('<svg');
    }
  });

  it('resolves Home featured and Top sample ranking IDs cleanly', () => {
    expect(findDemoAlbumById(DEMO_HOME_FEATURED.featuredAlbumId)).toBeDefined();
    DEMO_HOME_FEATURED.discoverAlbumIds.forEach((id) =>
      expect(findDemoAlbumById(id)).toBeDefined(),
    );
    DEMO_HOME_FEATURED.freshPickTrackIds.forEach((id) =>
      expect(findDemoTrackById(id)).toBeDefined(),
    );
    DEMO_HOME_FEATURED.featuredArtistIds.forEach((id) =>
      expect(findDemoArtistById(id)).toBeDefined(),
    );

    for (const range of ['short_term', 'medium_term', 'long_term'] as const) {
      DEMO_TOP_SAMPLE_RANKINGS.tracks[range].forEach((id) =>
        expect(findDemoTrackById(id)).toBeDefined(),
      );
      DEMO_TOP_SAMPLE_RANKINGS.artists[range].forEach((id) =>
        expect(findDemoArtistById(id)).toBeDefined(),
      );
    }
  });

  it('returns undefined for unknown demo entity IDs', () => {
    expect(findDemoTrackById('spotify-track-123')).toBeUndefined();
    expect(findDemoAlbumById('missing-album')).toBeUndefined();
    expect(findDemoArtistById('')).toBeUndefined();
  });
});
