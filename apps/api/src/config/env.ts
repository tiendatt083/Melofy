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
    // Google login is active only when the flag is on AND all three are set (see googleOAuthConfig).
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_REDIRECT_URI: z.url({ protocol: /^https?$/ }).optional(),
    DEV_DEMO_AUTH: booleanFlag,
    // Comma-separated emails promoted to ADMIN when they sign in with a *verified* Google email.
    // Bootstrap for the first admin; removing an email does not demote (use the Admin console).
    ADMIN_EMAILS: z
      .string()
      .transform((list) =>
        list
          .split(',')
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      )
      .optional(),
    // Media storage (B10). `local` writes under UPLOAD_DIR and streams via /api/v1/media;
    // `s3` targets any S3-compatible bucket (Cloudflare R2, AWS S3, Supabase Storage).
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    UPLOAD_DIR: z.string().min(1).optional(),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().min(1).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    MEDIA_PUBLIC_BASE_URL: z.url({ protocol: /^https$/ }).optional(),
    // Number of reverse proxies in front of the API (Render/Railway/Nginx: 1), for req.ip.
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.DEV_DEMO_AUTH), {
    path: ['DEV_DEMO_AUTH'],
    message: 'DEV_DEMO_AUTH must be false in production',
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    // The default APP_URL would fail every Origin check, and Secure cookies need HTTPS.
    if (!env.APP_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['APP_URL'], message: 'APP_URL must be https' });
    }
    if (!env.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'DATABASE_URL is required' });
    }
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER !== 's3') return;
    const required = [
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'MEDIA_PUBLIC_BASE_URL',
    ] as const;
    for (const key of required) {
      if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required` });
    }
  });

export type AppConfig = z.infer<typeof envSchema>;

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Lowercased; empty when ADMIN_EMAILS is unset. */
  adminEmails: readonly string[];
}

/** Null (provider disabled) unless the flag is on and every credential is present. */
export function googleOAuthConfig(config: AppConfig): GoogleOAuthConfig | null {
  const { ENABLE_GOOGLE_AUTH, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } =
    config;
  if (!ENABLE_GOOGLE_AUTH || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    return null;
  }
  return {
    clientId: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    redirectUri: GOOGLE_REDIRECT_URI,
    adminEmails: config.ADMIN_EMAILS ?? [],
  };
}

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
