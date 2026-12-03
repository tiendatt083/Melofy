import { describe, expect, it } from 'vitest';
import {
  AlbumDtoSchema,
  ArtistDtoSchema,
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_TRACKS,
  DeleteAccountSchema,
  ErrorResponseSchema,
  HistoryCreateSchema,
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  PreferencesPatchSchema,
  TrackDtoSchema,
  getHistoryThresholdMs,
  isSafeReturnTo,
  sanitizeReturnTo,
} from '../src/index.js';

describe('Shared contract schemas & boundaries', () => {
  it('validates all canonical demo DTO fixtures against Zod schemas', () => {
    for (const track of DEMO_TRACKS) {
      expect(TrackDtoSchema.safeParse(track).success).toBe(true);
    }
    for (const album of DEMO_ALBUMS) {
      expect(AlbumDtoSchema.safeParse(album).success).toBe(true);
    }
    for (const artist of DEMO_ARTISTS) {
      expect(ArtistDtoSchema.safeParse(artist).success).toBe(true);
    }
  });

  it('validates playlist mutations and rejects unknown/invalid fields', () => {
    expect(PlaylistCreateSchema.parse({ name: '  Study Session  ' })).toEqual({
      name: 'Study Session',
    });
    expect(PlaylistCreateSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(PlaylistCreateSchema.safeParse({ name: 'x'.repeat(101) }).success).toBe(false);
    expect(PlaylistCreateSchema.safeParse({ name: 'Valid', extraField: true }).success).toBe(false);

    expect(PlaylistPatchSchema.safeParse({ version: 0 }).success).toBe(false);
    expect(PlaylistPatchSchema.safeParse({ name: 'Updated', version: 1 }).success).toBe(true);

    expect(
      PlaylistAddTrackSchema.safeParse({
        source: 'demo',
        trackId: 'demo-track-001',
        version: 0,
      }).success,
    ).toBe(true);
    expect(
      PlaylistAddTrackSchema.safeParse({
        source: 'spotify',
        trackId: 'sp-123',
        version: 0,
      }).success,
    ).toBe(false);

    expect(
      PlaylistReorderSchema.safeParse({
        itemIds: ['550e8400-e29b-41d4-a716-446655440000'],
        version: 2,
      }).success,
    ).toBe(true);
    expect(
      PlaylistReorderSchema.safeParse({
        itemIds: ['not-a-uuid'],
        version: 2,
      }).success,
    ).toBe(false);
  });

  it('validates history, preferences, delete confirmation, and error envelope', () => {
    expect(
      HistoryCreateSchema.safeParse({
        demoTrackId: 'demo-track-001',
        playbackSessionId: '550e8400-e29b-41d4-a716-446655440000',
        listenedMs: 10_000,
      }).success,
    ).toBe(true);
    expect(
      HistoryCreateSchema.safeParse({
        demoTrackId: 'demo-track-001',
        playbackSessionId: '550e8400-e29b-41d4-a716-446655440000',
        listenedMs: -1,
      }).success,
    ).toBe(false);

    expect(PreferencesPatchSchema.safeParse({ theme: 'DARK' }).success).toBe(true);
    expect(PreferencesPatchSchema.safeParse({ theme: 'dark' }).success).toBe(false);

    expect(DeleteAccountSchema.safeParse({ confirmText: 'DELETE' }).success).toBe(true);
    expect(DeleteAccountSchema.safeParse({ confirmText: 'delete' }).success).toBe(false);

    expect(
      ErrorResponseSchema.safeParse({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: [{ path: 'name', message: 'Required' }],
        },
        requestId: 'req_123',
      }).success,
    ).toBe(true);
  });

  it('computes history threshold and sanitizes returnTo safely', () => {
    expect(getHistoryThresholdMs(8_000)).toBe(8_000);
    expect(getHistoryThresholdMs(10_000)).toBe(10_000);
    expect(getHistoryThresholdMs(222_000)).toBe(10_000);
    expect(getHistoryThresholdMs(0)).toBe(10_000);
    expect(getHistoryThresholdMs(-100)).toBe(10_000);

    expect(isSafeReturnTo('/')).toBe(true);
    expect(isSafeReturnTo('/library?sort=recent')).toBe(true);
    expect(isSafeReturnTo('https://evil.example')).toBe(false);
    expect(isSafeReturnTo('//evil.example')).toBe(false);
    expect(isSafeReturnTo('/bad\\path')).toBe(false);
    expect(isSafeReturnTo(`/${'a'.repeat(MELOFY_LIMITS.RETURN_TO_MAX_LENGTH)}`)).toBe(false);
    expect(sanitizeReturnTo('//evil.example')).toBe('/');
    expect(sanitizeReturnTo('/settings')).toBe('/settings');
  });
});
