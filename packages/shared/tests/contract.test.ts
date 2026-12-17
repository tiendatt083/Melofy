import { describe, expect, it } from 'vitest';
import {
  AUTH_PROVIDERS,
  AdminTrackVisibilitySchema,
  AdminUserRolePatchSchema,
  AlbumDtoSchema,
  ArtistDtoSchema,
  CREATOR_REQUEST_STATUSES,
  CreatorAlbumUpsertSchema,
  CreatorArtistUpsertSchema,
  CreatorRequestCreateSchema,
  CreatorRequestReviewSchema,
  CreatorTrackPatchSchema,
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_TRACKS,
  DeleteAccountSchema,
  ErrorResponseSchema,
  GuestPlayEventSchema,
  HistoryCreateSchema,
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  PreferencesPatchSchema,
  RECOMMENDATION_REASONS,
  RecommendationsQuerySchema,
  RecommendedTrackItemDtoSchema,
  TRACK_STATUSES,
  TrackDtoSchema,
  USER_ROLES,
  getHistoryThresholdMs,
  isSafeReturnTo,
  sanitizeReturnTo,
} from '../src/index.js';

describe('Shared contract schemas & boundaries (v2.0.0)', () => {
  it('exposes v2.0.0 RBAC, media upload limits, and Google-only auth providers', () => {
    expect(AUTH_PROVIDERS).toEqual(['GOOGLE']);
    expect(USER_ROLES).toEqual(['USER', 'CREATOR', 'ADMIN']);
    expect(TRACK_STATUSES).toEqual(['PUBLISHED', 'HIDDEN']);
    expect(CREATOR_REQUEST_STATUSES).toEqual(['PENDING', 'APPROVED', 'REJECTED']);
    expect(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES).toBe(15 * 1024 * 1024);
    expect(MELOFY_LIMITS.MAX_COVER_SIZE_BYTES).toBe(2 * 1024 * 1024);
    expect(MELOFY_LIMITS.ALLOWED_AUDIO_MIME_TYPES).toContain('audio/mpeg');
    expect(MELOFY_LIMITS.ALLOWED_IMAGE_MIME_TYPES).toContain('image/webp');
  });

  it('validates all canonical seed DTO fixtures against Zod schemas', () => {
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
        trackId: 'demo-track-001',
        version: 0,
      }).success,
    ).toBe(true);
    expect(
      PlaylistAddTrackSchema.safeParse({
        source: 'demo',
        trackId: 'demo-track-001',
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

  it('validates history, guest play events, preferences, delete confirmation, and error envelope', () => {
    expect(
      HistoryCreateSchema.safeParse({
        trackId: 'demo-track-001',
        playbackSessionId: '550e8400-e29b-41d4-a716-446655440000',
        listenedMs: 10_000,
      }).success,
    ).toBe(true);
    expect(
      HistoryCreateSchema.safeParse({
        trackId: 'demo-track-001',
        playbackSessionId: '550e8400-e29b-41d4-a716-446655440000',
        listenedMs: -1,
      }).success,
    ).toBe(false);

    expect(
      GuestPlayEventSchema.safeParse({
        playbackSessionId: '550e8400-e29b-41d4-a716-446655440000',
      }).success,
    ).toBe(true);
    expect(GuestPlayEventSchema.safeParse({ playbackSessionId: 'bad-id' }).success).toBe(false);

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

  it('validates Creator and Admin RBAC mutation schemas', () => {
    expect(
      CreatorArtistUpsertSchema.safeParse({
        name: '  Moonlight Ensemble  ',
        bio: 'Ambient indie studio.',
      }).success,
    ).toBe(true);
    expect(CreatorArtistUpsertSchema.safeParse({ name: 'A' }).success).toBe(false);

    expect(
      CreatorAlbumUpsertSchema.safeParse({
        title: 'Midnight Tape',
        releaseDate: '2026-12-01',
      }).success,
    ).toBe(true);
    expect(
      CreatorAlbumUpsertSchema.safeParse({
        title: 'Midnight Tape',
        releaseDate: '12/01/2026',
      }).success,
    ).toBe(false);

    expect(CreatorTrackPatchSchema.safeParse({ title: 'Updated Track' }).success).toBe(true);
    expect(CreatorTrackPatchSchema.safeParse({}).success).toBe(false);

    expect(
      CreatorRequestCreateSchema.safeParse({
        stageName: 'Luna Beats',
        bio: 'Producing chill electronic instrumentals.',
        portfolioUrl: 'https://melofy.example/luna',
      }).success,
    ).toBe(true);
    expect(
      CreatorRequestCreateSchema.safeParse({
        stageName: 'Luna Beats',
        bio: 'Producing chill electronic instrumentals.',
        portfolioUrl: 'http://insecure.example',
      }).success,
    ).toBe(false);

    expect(CreatorRequestReviewSchema.safeParse({ reviewNote: 'Verified artist.' }).success).toBe(
      true,
    );
    expect(AdminTrackVisibilitySchema.safeParse({ status: 'HIDDEN' }).success).toBe(true);
    expect(AdminTrackVisibilitySchema.safeParse({ status: 'ARCHIVED' }).success).toBe(false);

    expect(AdminUserRolePatchSchema.safeParse({ role: 'CREATOR' }).success).toBe(true);
    expect(AdminUserRolePatchSchema.safeParse({ role: 'SUPERADMIN' }).success).toBe(false);
  });

  it('validates recommendation query limits and recommended track items', () => {
    expect(RECOMMENDATION_REASONS).toEqual(['co_listened', 'same_album', 'same_artist', 'popular']);
    expect(MELOFY_LIMITS.RECOMMENDATIONS_DEFAULT_LIMIT).toBe(10);
    expect(MELOFY_LIMITS.RECOMMENDATIONS_MAX_LIMIT).toBe(20);

    expect(RecommendationsQuerySchema.parse({})).toEqual({ limit: 10 });
    expect(RecommendationsQuerySchema.parse({ limit: '20' })).toEqual({ limit: 20 });
    expect(RecommendationsQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
    expect(RecommendationsQuerySchema.safeParse({ limit: '21' }).success).toBe(false);
    expect(RecommendationsQuerySchema.safeParse({ limit: '2.5' }).success).toBe(false);

    const track = DEMO_TRACKS[0];
    expect(
      RecommendedTrackItemDtoSchema.safeParse({ track, reason: 'co_listened', score: 0.42 })
        .success,
    ).toBe(true);
    expect(
      RecommendedTrackItemDtoSchema.safeParse({ track, reason: 'popular', score: 0 }).success,
    ).toBe(true);
    expect(
      RecommendedTrackItemDtoSchema.safeParse({ track, reason: 'ai_magic', score: 0 }).success,
    ).toBe(false);
    expect(
      RecommendedTrackItemDtoSchema.safeParse({ track, reason: 'popular', score: 1.5 }).success,
    ).toBe(false);
    expect(
      RecommendedTrackItemDtoSchema.safeParse({ track, reason: 'popular', score: -0.1 }).success,
    ).toBe(false);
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
