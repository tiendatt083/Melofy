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

async function insertUser(name = 'Listener'): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO users (display_name, updated_at) VALUES ($1, now()) RETURNING id',
    [name],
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

function insertTrack(playlistId: string, trackRef: string, position: number) {
  return pool.query(
    'INSERT INTO playlist_tracks (playlist_id, track_ref, position) VALUES ($1, $2, $3)',
    [playlistId, trackRef, position],
  );
}

function insertTransaction(intent: 'LOGIN' | 'LINK', userId: string | null) {
  return pool.query(
    `INSERT INTO oauth_transactions
       (state_hash, provider, intent, user_id, code_verifier_encrypted, browser_binding_hash, expires_at)
     VALUES ($1, 'GOOGLE', $2, $3, 'enc', $4, now() + interval '10 minutes')`,
    [randomUUID().replace(/-/g, '').padEnd(64, '0'), intent, userId, 'b'.repeat(64)],
  );
}

describe('migration shape', () => {
  it('creates the nine contract tables and four enums', async () => {
    const tables = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name <> '_prisma_migrations' ORDER BY 1`,
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual([
      'demo_history',
      'liked_songs',
      'oauth_accounts',
      'oauth_transactions',
      'playlist_tracks',
      'playlists',
      'sessions',
      'user_preferences',
      'users',
    ]);

    const enums = await pool.query<{ typname: string; labels: string }>(
      `SELECT t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels
       FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY t.typname ORDER BY 1`,
    );
    expect(enums.rows).toEqual([
      { typname: 'auth_provider', labels: 'GOOGLE,SPOTIFY' },
      { typname: 'catalog_source', labels: 'DEMO' },
      { typname: 'oauth_intent', labels: 'LOGIN,LINK' },
      { typname: 'theme_mode', labels: 'LIGHT,DARK,SYSTEM' },
    ]);
  });

  it('generates UUID ids and defaults preferences to SYSTEM', async () => {
    const userId = await insertUser();
    await pool.query('INSERT INTO user_preferences (user_id, updated_at) VALUES ($1, now())', [
      userId,
    ]);

    const { rows } = await pool.query<{ theme: string }>(
      'SELECT theme FROM user_preferences WHERE user_id = $1',
      [userId],
    );
    expect(userId).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows[0]?.theme).toBe('SYSTEM');
  });
});

describe('unique constraints', () => {
  it('rejects a provider identity linked twice and a second account of one provider per user', async () => {
    const [alice, bob] = [await insertUser('Alice'), await insertUser('Bob')];
    const link = (userId: string, provider: string, subject: string) =>
      pool.query(
        'INSERT INTO oauth_accounts (user_id, provider, provider_user_id, updated_at) VALUES ($1, $2, $3, now())',
        [userId, provider, subject],
      );
    await link(alice, 'GOOGLE', 'google-sub-1');

    expect(await sqlState(link(bob, 'GOOGLE', 'google-sub-1'))).toBe(UNIQUE);
    expect(await sqlState(link(alice, 'GOOGLE', 'google-sub-2'))).toBe(UNIQUE);
    await expect(link(alice, 'SPOTIFY', 'spotify-1')).resolves.toBeDefined();
  });

  it('rejects duplicate session token hashes', async () => {
    const userId = await insertUser();
    const insert = () =>
      pool.query(
        "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '7 days')",
        [userId, 'a'.repeat(64)],
      );
    await insert();
    expect(await sqlState(insert())).toBe(UNIQUE);
  });

  it('rejects duplicate track or position in one playlist but allows them across playlists', async () => {
    const userId = await insertUser();
    const [first, second] = [await insertPlaylist(userId), await insertPlaylist(userId, 'Other')];
    await insertTrack(first, 'demo-track-001', 0);

    expect(await sqlState(insertTrack(first, 'demo-track-001', 1))).toBe(UNIQUE);
    expect(await sqlState(insertTrack(first, 'demo-track-002', 0))).toBe(UNIQUE);
    await expect(insertTrack(second, 'demo-track-001', 0)).resolves.toBeDefined();
  });

  it('rejects a duplicate like and a replayed playback session', async () => {
    const userId = await insertUser();
    const like = () =>
      pool.query('INSERT INTO liked_songs (user_id, track_ref) VALUES ($1, $2)', [
        userId,
        'demo-track-003',
      ]);
    const sessionId = randomUUID();
    const play = (track: string) =>
      pool.query(
        'INSERT INTO demo_history (user_id, demo_track_id, playback_session_id, listened_ms) VALUES ($1, $2, $3, 12000)',
        [userId, track, sessionId],
      );
    await like();
    await play('demo-track-003');

    expect(await sqlState(like())).toBe(UNIQUE);
    expect(await sqlState(play('demo-track-004'))).toBe(UNIQUE);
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

  it('rejects negative playlist version and negative track position, accepts zero', async () => {
    const userId = await insertUser();
    expect(await sqlState(insertPlaylist(userId, 'Neg', -1))).toBe(CHECK);
    const playlistId = await insertPlaylist(userId);
    expect(await sqlState(insertTrack(playlistId, 'demo-track-001', -1))).toBe(CHECK);
    await expect(insertTrack(playlistId, 'demo-track-001', 0)).resolves.toBeDefined();
  });

  it('rejects negative listened_ms and accepts zero', async () => {
    const userId = await insertUser();
    const play = (listenedMs: number) =>
      pool.query(
        'INSERT INTO demo_history (user_id, demo_track_id, playback_session_id, listened_ms) VALUES ($1, $2, $3, $4)',
        [userId, 'demo-track-001', randomUUID(), listenedMs],
      );
    expect(await sqlState(play(-1))).toBe(CHECK);
    await expect(play(0)).resolves.toBeDefined();
  });

  it('only accepts the DEMO catalog source', async () => {
    const userId = await insertUser();
    expect(
      await sqlState(
        pool.query(
          "INSERT INTO liked_songs (user_id, source, track_ref) VALUES ($1, 'SPOTIFY', 'x')",
          [userId],
        ),
      ),
    ).toBe(BAD_ENUM);
  });

  it('ties oauth transaction intent to user presence', async () => {
    const userId = await insertUser();
    await expect(insertTransaction('LOGIN', null)).resolves.toBeDefined();
    await expect(insertTransaction('LINK', userId)).resolves.toBeDefined();
    expect(await sqlState(insertTransaction('LOGIN', userId))).toBe(CHECK);
    expect(await sqlState(insertTransaction('LINK', null))).toBe(CHECK);
  });
});

describe('foreign keys and cascade', () => {
  it('rejects rows that reference a missing user or playlist', async () => {
    expect(
      await sqlState(
        pool.query(
          "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 day')",
          [randomUUID(), 'c'.repeat(64)],
        ),
      ),
    ).toBe(FOREIGN_KEY);
    expect(await sqlState(insertTrack(randomUUID(), 'demo-track-001', 0))).toBe(FOREIGN_KEY);
  });

  it('deleting a user removes every dependent row and leaves other users intact', async () => {
    const [doomed, survivor] = [await insertUser('Doomed'), await insertUser('Survivor')];
    for (const userId of [doomed, survivor]) {
      await pool.query(
        'INSERT INTO oauth_accounts (user_id, provider, provider_user_id, updated_at) VALUES ($1, $2, $3, now())',
        [userId, 'GOOGLE', `sub-${userId}`],
      );
      await pool.query(
        "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 day')",
        [userId, userId.replace(/-/g, '').padEnd(64, 'f')],
      );
      await insertTransaction('LINK', userId);
      await pool.query('INSERT INTO user_preferences (user_id, updated_at) VALUES ($1, now())', [
        userId,
      ]);
      await insertTrack(await insertPlaylist(userId), 'demo-track-001', 0);
      await pool.query('INSERT INTO liked_songs (user_id, track_ref) VALUES ($1, $2)', [
        userId,
        'demo-track-002',
      ]);
      await pool.query(
        'INSERT INTO demo_history (user_id, demo_track_id, playback_session_id, listened_ms) VALUES ($1, $2, $3, 10000)',
        [userId, 'demo-track-002', randomUUID()],
      );
    }

    await pool.query('DELETE FROM users WHERE id = $1', [doomed]);

    const { rows } = await pool.query<Record<string, string>>(`
      SELECT
        (SELECT count(*) FROM oauth_accounts) AS oauth_accounts,
        (SELECT count(*) FROM sessions) AS sessions,
        (SELECT count(*) FROM oauth_transactions) AS oauth_transactions,
        (SELECT count(*) FROM user_preferences) AS user_preferences,
        (SELECT count(*) FROM playlists) AS playlists,
        (SELECT count(*) FROM playlist_tracks) AS playlist_tracks,
        (SELECT count(*) FROM liked_songs) AS liked_songs,
        (SELECT count(*) FROM demo_history) AS demo_history`);
    expect(Object.values(rows[0]!)).toEqual(Array(8).fill('1'));

    const owners = await pool.query<{ user_id: string }>(
      'SELECT DISTINCT user_id FROM sessions UNION SELECT DISTINCT user_id FROM playlists',
    );
    expect(owners.rows).toEqual([{ user_id: survivor }]);
  });
});
