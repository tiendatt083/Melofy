import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

interface JamendoTrack {
  id: string;
  name: string;
  duration: number;
  artist_id: string;
  artist_name: string;
  album_id: string;
  album_name: string;
  album_image?: string;
  image?: string;
  releasedate?: string;
  audio: string;
}

interface JamendoResponse {
  results?: JamendoTrack[];
}

function parseTotalLimit(raw: string | undefined): number {
  const parsed = Number(raw ?? 50);
  if (!Number.isFinite(parsed)) return 50;
  return Math.min(2000, Math.max(1, Math.trunc(parsed)));
}

function parseStartOffset(raw: string | undefined): number {
  const parsed = Number(raw ?? 0);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.trunc(parsed));
}

const JAMENDO_PAGE_MAX = 200;

function normalizeImageUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

function normalizeAudioUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  return null;
}

async function main(): Promise<void> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!clientId) {
    throw new Error('Thiếu JAMENDO_CLIENT_ID trong apps/api/.env');
  }
  if (!databaseUrl) {
    throw new Error('Thiếu DATABASE_URL trong apps/api/.env');
  }

  const totalLimit = parseTotalLimit(process.env.JAMENDO_LIMIT);
  const startOffset = parseStartOffset(process.env.JAMENDO_OFFSET);
  const tags = process.env.JAMENDO_TAGS?.trim();

  const tracks: JamendoTrack[] = [];
  let pageOffset = startOffset;

  while (tracks.length < totalLimit) {
    const batchLimit = Math.min(JAMENDO_PAGE_MAX, totalLimit - tracks.length);
    const url = new URL('https://api.jamendo.com/v3.0/tracks/');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', String(batchLimit));
    url.searchParams.set('offset', String(pageOffset));
    url.searchParams.set('audioformat', 'mp32');
    url.searchParams.set('order', 'popularity_total');
    if (tags) {
      url.searchParams.set('tags', tags);
    }

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Jamendo API lỗi HTTP ${res.status}`);
    }

    const payload = (await res.json()) as JamendoResponse;
    const rawBatch = payload.results ?? [];
    if (rawBatch.length === 0) {
      break;
    }

    for (const item of rawBatch) {
      if (normalizeAudioUrl(item.audio)) {
        tracks.push(item);
      }
    }

    if (rawBatch.length < batchLimit) {
      break;
    }

    pageOffset += rawBatch.length;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const trackOrderByAlbum = new Map<string, number>();

  try {
    let importedCount = 0;

    for (const item of tracks) {
      const audioUrl = normalizeAudioUrl(item.audio);
      if (!audioUrl) continue;

      const artistId = `jamendo-artist-${item.artist_id || item.id}`.slice(0, 64);
      const albumId = (
        item.album_id ? `jamendo-album-${item.album_id}` : `jamendo-single-${item.id}`
      ).slice(0, 64);
      const trackId = `jamendo-track-${item.id}`.slice(0, 64);

      const artistName = item.artist_name?.trim().slice(0, 80) || 'Unknown Artist';
      const albumTitle =
        (item.album_name?.trim() || item.name?.trim() || 'Single').slice(0, 120) || 'Single';
      const trackTitle = item.name?.trim().slice(0, 120) || 'Untitled';
      const coverUrl = normalizeImageUrl(item.album_image) ?? normalizeImageUrl(item.image);
      const durationMs = Math.max(1000, Math.round((Number(item.duration) || 0) * 1000));
      const releaseDate =
        item.releasedate && /^\d{4}-\d{2}-\d{2}$/.test(item.releasedate.trim())
          ? new Date(`${item.releasedate.trim()}T00:00:00Z`)
          : null;

      let nextTrackNum = trackOrderByAlbum.get(albumId);
      if (nextTrackNum === undefined) {
        const maxExisting = await prisma.track.aggregate({
          where: { albumId },
          _max: { trackNumber: true },
        });
        nextTrackNum = (maxExisting._max.trackNumber ?? 0) + 1;
      } else {
        nextTrackNum += 1;
      }
      trackOrderByAlbum.set(albumId, nextTrackNum);

      await prisma.$transaction(async (tx) => {
        await tx.artist.upsert({
          where: { id: artistId },
          update: { name: artistName, coverUrl },
          create: { id: artistId, name: artistName, coverUrl },
        });

        await tx.album.upsert({
          where: { id: albumId },
          update: { title: albumTitle, coverUrl, releaseDate },
          create: { id: albumId, title: albumTitle, coverUrl, releaseDate },
        });

        await tx.albumArtist.createMany({
          data: [{ albumId, artistId, position: 0 }],
          skipDuplicates: true,
        });

        await tx.track.upsert({
          where: { id: trackId },
          update: {
            title: trackTitle,
            durationMs,
            audioUrl,
            coverUrl,
          },
          create: {
            id: trackId,
            title: trackTitle,
            albumId,
            trackNumber: nextTrackNum,
            durationMs,
            audioUrl,
            coverUrl,
            playCount: 0,
            status: 'PUBLISHED',
          },
        });

        await tx.trackArtist.createMany({
          data: [{ trackId, artistId, position: 0 }],
          skipDuplicates: true,
        });
      });

      importedCount += 1;
    }

    process.stdout.write(`Đã import thành công ${importedCount} bài hát từ Jamendo.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Import Jamendo thất bại: ${error instanceof Error ? error.message : 'unknown error'}\n`,
  );
  process.exit(1);
});
