import { defineConfig } from 'prisma/config';

// Prisma 7 no longer auto-loads .env; use Node's built-in loader when the file exists.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file: rely on the real environment.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // `prisma generate` needs no database, so an empty URL is allowed there.
    url: process.env.DATABASE_URL ?? '',
  },
});
