import { z } from 'zod';

const booleanFlag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    APP_URL: z.url({ protocol: /^https?$/ }).default('http://127.0.0.1:5173'),
    DATABASE_URL: z.string().min(1).optional(),
    JSON_BODY_LIMIT: z
      .string()
      .regex(/^\d+(b|kb|mb)$/i)
      .default('100kb'),
    ENABLE_GOOGLE_AUTH: booleanFlag,
    ENABLE_SPOTIFY_AUTH: booleanFlag,
    ENABLE_SPOTIFY_CATALOG: booleanFlag,
    DEV_DEMO_AUTH: booleanFlag,
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.DEV_DEMO_AUTH), {
    path: ['DEV_DEMO_AUTH'],
    message: 'DEV_DEMO_AUTH must be false in production',
  });

export type AppConfig = z.infer<typeof envSchema>;

/**
 * Validates process environment once at startup and fails fast.
 * Error messages list only variable names, never values, so secrets cannot leak.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // Treat `KEY=` (empty string) as unset so optional values fall back to defaults.
  const defined = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(defined);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid environment configuration: ${fields.join(', ')}`);
  }
  return result.data;
}
