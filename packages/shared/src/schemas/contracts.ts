import { z } from 'zod';
import { MELOFY_LIMITS } from '../constants/limits.js';
import {
  AUTH_PROVIDERS,
  MUSIC_SOURCES,
  SEARCH_TYPES,
  THEME_MODES,
  TOP_ITEM_TYPES,
  TOP_TIME_RANGES,
} from '../types/enums.js';

export const MusicSourceSchema = z.enum(MUSIC_SOURCES);
export const AuthProviderSchema = z.enum(AUTH_PROVIDERS);
export const ThemeModeSchema = z.enum(THEME_MODES);
export const SearchTypeSchema = z.enum(SEARCH_TYPES);
export const TopItemTypeSchema = z.enum(TOP_ITEM_TYPES);
export const TopTimeRangeSchema = z.enum(TOP_TIME_RANGES);

export const TrackDtoSchema = z.object({
  id: z.string().min(1),
  source: MusicSourceSchema,
  title: z.string().min(1),
  artistIds: z.array(z.string().min(1)).min(1),
  artistNames: z.array(z.string().min(1)).min(1),
  albumId: z.string().min(1),
  albumTitle: z.string().min(1),
  durationMs: z.number().int().positive(),
  coverUrl: z.string().min(1).nullable(),
  externalUrl: z.string().url().nullable(),
});

export const AlbumDtoSchema = z.object({
  id: z.string().min(1),
  source: MusicSourceSchema,
  title: z.string().min(1),
  artistIds: z.array(z.string().min(1)).min(1),
  artistNames: z.array(z.string().min(1)).min(1),
  coverUrl: z.string().min(1).nullable(),
  releaseDate: z.string().min(1).nullable(),
  totalTracks: z.number().int().positive().nullable(),
  externalUrl: z.string().url().nullable(),
});

export const ArtistDtoSchema = z.object({
  id: z.string().min(1),
  source: MusicSourceSchema,
  name: z.string().min(1),
  coverUrl: z.string().min(1).nullable(),
  externalUrl: z.string().url().nullable(),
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
    source: z.literal('demo'),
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
    demoTrackId: z.string().trim().min(1).max(64),
    playbackSessionId: z.string().uuid(),
    listenedMs: z.number().int().nonnegative(),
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
