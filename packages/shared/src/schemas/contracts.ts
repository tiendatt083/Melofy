import { z } from 'zod';
import { MELOFY_LIMITS } from '../constants/limits.js';
import {
  AUTH_PROVIDERS,
  CREATOR_REQUEST_STATUSES,
  RECOMMENDATION_REASONS,
  SEARCH_TYPES,
  THEME_MODES,
  TOP_ITEM_TYPES,
  TOP_TIME_RANGES,
  TRACK_STATUSES,
  USER_ROLES,
} from '../types/enums.js';

export const AuthProviderSchema = z.enum(AUTH_PROVIDERS);
export const UserRoleSchema = z.enum(USER_ROLES);
export const TrackStatusSchema = z.enum(TRACK_STATUSES);
export const CreatorRequestStatusSchema = z.enum(CREATOR_REQUEST_STATUSES);
export const ThemeModeSchema = z.enum(THEME_MODES);
export const SearchTypeSchema = z.enum(SEARCH_TYPES);
export const TopItemTypeSchema = z.enum(TOP_ITEM_TYPES);
export const TopTimeRangeSchema = z.enum(TOP_TIME_RANGES);
export const RecommendationReasonSchema = z.enum(RECOMMENDATION_REASONS);

const SafeAssetOrHttpsUrlSchema = z
  .string()
  .min(1)
  .refine(
    (val) => val.startsWith('/') || val.startsWith('https://'),
    'URL must be a relative path or HTTPS URL',
  );

export const TrackDtoSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  artistIds: z.array(z.string().min(1)).min(1),
  artistNames: z.array(z.string().min(1)).min(1),
  albumId: z.string().min(1).nullable(),
  albumTitle: z.string().min(1).nullable(),
  trackNumber: z.number().int().positive(),
  durationMs: z.number().int().positive(),
  audioUrl: SafeAssetOrHttpsUrlSchema.nullable(),
  coverUrl: SafeAssetOrHttpsUrlSchema.nullable(),
  playCount: z.number().int().nonnegative(),
  status: TrackStatusSchema,
  ownerUserId: z.string().min(1).nullable().optional(),
  createdAt: z.string().min(1),
});

export const AlbumDtoSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  artistIds: z.array(z.string().min(1)).min(1),
  artistNames: z.array(z.string().min(1)).min(1),
  coverUrl: SafeAssetOrHttpsUrlSchema.nullable(),
  releaseDate: z.string().min(1).nullable(),
  totalTracks: z.number().int().nonnegative().nullable(),
  status: TrackStatusSchema.optional(),
  ownerUserId: z.string().min(1).nullable().optional(),
});

export const ArtistDtoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  bio: z.string().nullable().optional(),
  coverUrl: SafeAssetOrHttpsUrlSchema.nullable(),
  status: TrackStatusSchema.optional(),
  ownerUserId: z.string().min(1).nullable().optional(),
  followerCount: z.number().int().nonnegative().optional(),
});

export const RecommendedTrackItemDtoSchema = z.object({
  track: TrackDtoSchema,
  reason: RecommendationReasonSchema,
  score: z.number().min(0).max(1),
});

/** Query for `GET /music/tracks/:id/similar` and `GET /recommendations/for-you`. */
export const RecommendationsQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MELOFY_LIMITS.RECOMMENDATIONS_MAX_LIMIT)
    .default(MELOFY_LIMITS.RECOMMENDATIONS_DEFAULT_LIMIT),
});

export const PlaylistCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(MELOFY_LIMITS.PLAYLIST_NAME_MIN)
      .max(MELOFY_LIMITS.PLAYLIST_NAME_MAX),
    description: z
      .string()
      .trim()
      .max(MELOFY_LIMITS.PLAYLIST_DESCRIPTION_MAX)
      .nullable()
      .optional(),
  })
  .strict();

export const PlaylistPatchSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(MELOFY_LIMITS.PLAYLIST_NAME_MIN)
      .max(MELOFY_LIMITS.PLAYLIST_NAME_MAX)
      .optional(),
    description: z
      .string()
      .trim()
      .max(MELOFY_LIMITS.PLAYLIST_DESCRIPTION_MAX)
      .nullable()
      .optional(),
    version: z.number().int().nonnegative(),
  })
  .strict()
  .refine((val) => val.name !== undefined || val.description !== undefined, {
    message: 'At least one of name or description must be provided',
  });

export const PlaylistAddTrackSchema = z
  .object({
    trackId: z.string().trim().min(1).max(64),
    version: z.number().int().nonnegative(),
  })
  .strict();

export const PlaylistReorderSchema = z
  .object({
    itemIds: z.array(z.string().uuid()),
    version: z.number().int().nonnegative(),
  })
  .strict();

export const HistoryCreateSchema = z
  .object({
    trackId: z.string().trim().min(1).max(64),
    playbackSessionId: z.string().uuid(),
    listenedMs: z.number().int().nonnegative(),
  })
  .strict();

export const GuestPlayEventSchema = z
  .object({
    playbackSessionId: z.string().uuid(),
  })
  .strict();

export const PreferencesPatchSchema = z
  .object({
    theme: ThemeModeSchema,
  })
  .strict();

export const DeleteAccountSchema = z
  .object({
    confirmText: z.literal('DELETE'),
  })
  .strict();

export const CreatorArtistUpsertSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    bio: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const CreatorAlbumUpsertSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    releaseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Release date must be YYYY-MM-DD')
      .nullable()
      .optional(),
  })
  .strict();

export const CreatorTrackPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    trackNumber: z.number().int().positive().optional(),
  })
  .strict()
  .refine((val) => val.title !== undefined || val.trackNumber !== undefined, {
    message: 'At least one of title or trackNumber must be provided',
  });

export const CreatorRequestCreateSchema = z
  .object({
    stageName: z.string().trim().min(2).max(80),
    bio: z.string().trim().min(10).max(500),
    portfolioUrl: z
      .string()
      .trim()
      .url()
      .refine((url) => url.startsWith('https://'), 'Portfolio URL must use https://')
      .nullable()
      .optional(),
  })
  .strict();

export const CreatorRequestReviewSchema = z
  .object({
    reviewNote: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export const AdminTrackVisibilitySchema = z
  .object({
    status: TrackStatusSchema,
  })
  .strict();

export const AdminArtistVisibilitySchema = AdminTrackVisibilitySchema;
export const AdminAlbumVisibilitySchema = AdminTrackVisibilitySchema;

export const AdminUserRolePatchSchema = z
  .object({
    role: UserRoleSchema,
  })
  .strict();

export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    details: z
      .array(
        z.object({
          path: z.string(),
          message: z.string(),
        }),
      )
      .optional(),
    retryAfter: z.number().int().nonnegative().optional(),
  }),
  requestId: z.string().min(1),
});
