import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestPool, sqlState, truncateAll } from './pg.js';

const UNIQUE = '23505';
const FOREIGN_KEY = '23503';
const CHECK = '23514';
const TOO_LONG = '22001';
const BAD_ENUM = '22P02';

let pool: pg.Pool;

beforeAll(() => {
  pool = createTestPool();
});
afterAll(async () => {
  await pool.end();
});
beforeEach(async () => {
  await truncateAll(pool);
});

async function insertUser(name = 'Listener', role = 'USER'): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO users (display_name, role, updated_at) VALUES ($1, $2, now()) RETURNING id',
    [name, role],
  );
  return rows[0]!.id;
}

async function insertPlaylist(userId: string, name = 'Mix', version = 0): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO playlists (user_id, name, version, updated_at) VALUES ($1, $2, $3, now()) RETURNING id',
    [userId, name, version],
  );
  return rows[0]!.id;
}

async function insertCatalogTrack(
  overrides: {
    durationMs?: number;
    playCount?: number;
    trackNumber?: number;
    ownerId?: string;
  } = {},
): Promise<string> {
  const artist = await pool.query<{ id: string }>(
    "INSERT INTO artists (name, owner_user_id, updated_at) VALUES ('A', $1, now()) RETURNING id",
    [overrides.ownerId ?? null],
  );
  const album = await pool.query<{ id: string }>(
    "INSERT INTO albums (title, owner_user_id, updated_at) VALUES ('B', $1, now()) RETURNING id",
    [overrides.ownerId ?? null],
  );
  const track = await pool.query<{ id: string }>(
    `INSERT INTO tracks (title, album_id, track_number, duration_ms, audio_url, play_count, owner_user_id, updated_at)
     VALUES ('T', $1, $2, $3, '/api/v1/media/seed/x.mp3', $4, $5, now()) RETURNING id`,
    [
      album.rows[0]!.id,
      overrides.trackNumber ?? 1,
      overrides.durationMs ?? 1000,
      overrides.playCount ?? 0,
      overrides.ownerId ?? null,
    ],
  );
  await pool.query('INSERT INTO track_artists (track_id, artist_id) VALUES ($1, $2)', [
    track.rows[0]!.id,
    artist.rows[0]!.id,
  ]);
  return track.rows[0]!.id;
}

function insertItem(playlistId: string, trackId: string, position: number) {
  return pool.query(
    'INSERT INTO playlist_items (playlist_id, track_id, position) VALUES ($1, $2, $3)',
    [playlistId, trackId, position],
  );
}

function insertRequest(userId: string, status = 'PENDING') {
  return pool.query(
    `INSERT INTO creator_requests (user_id, stage_name, bio, status, updated_at)
     VALUES ($1, 'Stage', 'A long enough bio', $2, now())`,
    [userId, status],
  );
}

function insertTransaction(userId: string | null) {
  return pool.query(
    `INSERT INTO oauth_transactions
       (state_hash, provider, intent, user_id, code_verifier_encrypted, browser_binding_hash, expires_at)
     VALUES ($1, 'GOOGLE', 'LOGIN', $2, 'enc', $3, now() + interval '10 minutes')`,
    [randomUUID().replace(/-/g, '').padEnd(64, '0'), userId, 'b'.repeat(64)],
  );
}

describe('migration shape (v2.0.0)', () => {
  it('creates the contract tables and enums, with zero Spotify or demo-ref leftovers', async () => {
    const tables = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name <> '_prisma_migrations' ORDER BY 1`,
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual([
      'album_artists',
      'albums',
      'artist_follows',
      'artists',
      'creator_requests',
      'guest_play_events',
      'liked_tracks',
      'oauth_accounts',
      'oauth_transactions',
      'playback_history',
      'playlist_items',
      'playlists',
      'sessions',
      'track_artists',
      'tracks',
      'user_preferences',
      'users',
    ]);

    const enums = await pool.query<{ typname: string; labels: string }>(
      `SELECT t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels
       FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY t.typname ORDER BY 1`,
    );
    expect(enums.rows).toEqual([
      { typname: 'auth_provider', labels: 'GOOGLE' },
      { typname: 'creator_request_status', labels: 'PENDING,APPROVED,REJECTED' },
      { typname: 'oauth_intent', labels: 'LOGIN' },
      { typname: 'theme_mode', labels: 'LIGHT,DARK,SYSTEM' },
      { typname: 'track_status', labels: 'PUBLISHED,HIDDEN' },
      { typname: 'user_role', labels: 'USER,CREATOR,ADMIN' },
    ]);
  });

  it('defaults role to USER, track status to PUBLISHED and play count to 0', async () => {
    const userId = await insertUser();
    const trackId = await insertCatalogTrack();
    const user = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
    const track = await pool.query('SELECT status, play_count FROM tracks WHERE id = $1', [
      trackId,
    ]);
    expect(user.rows[0]).toEqual({ role: 'USER' });
    expect(track.rows[0]).toEqual({ status: 'PUBLISHED', play_count: 0 });
  });
});

describe('unique constraints', () => {
  it('rejects a Google identity linked twice and SPOTIFY as a provider', async () => {
    const [alice, bob] = [await insertUser('Alice'), await insertUser('Bob')];
    const link = (userId: string, provider: string, subject: string) =>
      pool.query(
        'INSERT INTO oauth_accounts (user_id, provider, provider_user_id, updated_at) VALUES ($1, $2, $3, now())',
        [userId, provider, subject],
      );
    await link(alice, 'GOOGLE', 'google-sub-1');
    expect(await sqlState(link(bob, 'GOOGLE', 'google-sub-1'))).toBe(UNIQUE);
    expect(await sqlState(link(alice, 'GOOGLE', 'google-sub-2'))).toBe(UNIQUE);
    expect(await sqlState(link(alice, 'SPOTIFY', 'spotify-1'))).toBe(BAD_ENUM);
  });

  it('rejects duplicate track or position in one playlist but allows them across playlists', async () => {
    const userId = await insertUser();
    const [t1, t2] = [await insertCatalogTrack(), await insertCatalogTrack()];
    const [first, second] = [await insertPlaylist(userId), await insertPlaylist(userId, 'Other')];
    await insertItem(first, t1, 0);
    expect(await sqlState(insertItem(first, t1, 1))).toBe(UNIQUE);
    expect(await sqlState(insertItem(first, t2, 0))).toBe(UNIQUE);
    await expect(insertItem(second, t1, 0)).resolves.toBeDefined();
  });

  it('dedupes likes, user playback sessions and guest play events', async () => {
    const userId = await insertUser();
    const trackId = await insertCatalogTrack();
    const sessionId = randomUUID();
    const like = () =>
      pool.query('INSERT INTO liked_tracks (user_id, track_id) VALUES ($1, $2)', [userId, trackId]);
    const play = () =>
      pool.query(
        'INSERT INTO playback_history (user_id, track_id, playback_session_id, listened_ms) VALUES ($1, $2, $3, 12000)',
        [userId, trackId, sessionId],
      );
    const guest = () =>
      pool.query('INSERT INTO guest_play_events (track_id, playback_session_id) VALUES ($1, $2)', [
        trackId,
        sessionId,
      ]);
    await like();
    await play();
    await guest();
    expect(await sqlState(like())).toBe(UNIQUE);
    expect(await sqlState(play())).toBe(UNIQUE);
    expect(await sqlState(guest())).toBe(UNIQUE);
  });

  it('allows at most one PENDING creator request per user', async () => {
    const userId = await insertUser();
    await insertRequest(userId, 'REJECTED');
    await insertRequest(userId);
    expect(await sqlState(insertRequest(userId))).toBe(UNIQUE);
    await expect(insertRequest(userId, 'APPROVED')).resolves.toBeDefined();
  });
});

describe('check constraints', () => {
  it.each([
    ['blank name', '   '],
    ['empty name', ''],
  ])('rejects a playlist with %s', async (_label, name) => {
    const userId = await insertUser();
    expect(await sqlState(insertPlaylist(userId, name))).toBe(CHECK);
  });

  it('enforces playlist name length boundary at 100 characters', async () => {
    const userId = await insertUser();
    await expect(insertPlaylist(userId, 'x'.repeat(100))).resolves.toBeDefined();
    expect(await sqlState(insertPlaylist(userId, 'x'.repeat(101)))).toBe(TOO_LONG);
  });

  it('rejects negative playlist version and item position', async () => {
    const userId = await insertUser();
    expect(await sqlState(insertPlaylist(userId, 'Neg', -1))).toBe(CHECK);
    const playlistId = await insertPlaylist(userId);
    expect(await sqlState(insertItem(playlistId, await insertCatalogTrack(), -1))).toBe(CHECK);
  });

  it.each([
    ['zero duration', { durationMs: 0 }],
    ['negative play count', { playCount: -1 }],
    ['track number 0', { trackNumber: 0 }],
  ])('rejects a track with %s', async (_label, overrides) => {
    expect(await sqlState(insertCatalogTrack(overrides))).toBe(CHECK);
  });

  it('rejects an unknown role and a LOGIN transaction bound to a user', async () => {
    expect(await sqlState(insertUser('X', 'SUPERUSER'))).toBe(BAD_ENUM);
    const userId = await insertUser();
    await expect(insertTransaction(null)).resolves.toBeDefined();
    expect(await sqlState(insertTransaction(userId))).toBe(CHECK);
  });
});

describe('foreign keys and cascade', () => {
  it('rejects items that reference a missing playlist or track', async () => {
    const userId = await insertUser();
    expect(await sqlState(insertItem(randomUUID(), await insertCatalogTrack(), 0))).toBe(
      FOREIGN_KEY,
    );
    expect(await sqlState(insertItem(await insertPlaylist(userId), 'no-such-track', 0))).toBe(
      FOREIGN_KEY,
    );
  });

  it('deleting a track removes every row that references it (no orphans)', async () => {
    const userId = await insertUser();
    const trackId = await insertCatalogTrack();
    await insertItem(await insertPlaylist(userId), trackId, 0);
    await pool.query('INSERT INTO liked_tracks (user_id, track_id) VALUES ($1, $2)', [
      userId,
      trackId,
    ]);
    await pool.query(
      'INSERT INTO playback_history (user_id, track_id, playback_session_id, listened_ms) VALUES ($1, $2, $3, 1)',
      [userId, trackId, randomUUID()],
    );
    await pool.query(
      'INSERT INTO guest_play_events (track_id, playback_session_id) VALUES ($1, $2)',
      [trackId, randomUUID()],
    );

    await pool.query('DELETE FROM tracks WHERE id = $1', [trackId]);

    const { rows } = await pool.query<Record<string, string>>(`
      SELECT
        (SELECT count(*) FROM playlist_items) AS items,
        (SELECT count(*) FROM liked_tracks) AS likes,
        (SELECT count(*) FROM playback_history) AS history,
        (SELECT count(*) FROM guest_play_events) AS guest,
        (SELECT count(*) FROM track_artists) AS credits,
        (SELECT count(*) FROM playlists) AS playlists`);
    expect(rows[0]).toEqual({
      items: '0',
      likes: '0',
      history: '0',
      guest: '0',
      credits: '0',
      playlists: '1',
    });
  });

  it('deleting a user cascades its own rows and un-owns catalog rows (SET NULL)', async () => {
    const [doomed, survivor] = [
      await insertUser('Doomed', 'CREATOR'),
      await insertUser('Survivor'),
    ];
    await pool.query(
      "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 day')",
      [doomed, 'f'.repeat(64)],
    );
    await insertRequest(doomed);
    await insertPlaylist(doomed);
    await insertPlaylist(survivor);
    const trackId = await insertCatalogTrack({ ownerId: doomed });

    await pool.query('DELETE FROM users WHERE id = $1', [doomed]);

    const { rows } = await pool.query<Record<string, string | null>>(
      `SELECT
        (SELECT count(*) FROM sessions) AS sessions,
        (SELECT count(*) FROM creator_requests) AS requests,
        (SELECT count(*) FROM playlists) AS playlists,
        (SELECT owner_user_id FROM tracks WHERE id = $1) AS owner`,
      [trackId],
    );
    expect(rows[0]).toEqual({ sessions: '0', requests: '0', playlists: '1', owner: null });
  });
});
