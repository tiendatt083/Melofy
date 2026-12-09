-- Contract v2.0.0 (CR-001): drop Spotify/demo-ref leftovers, add 4-role RBAC,
-- relational self-hosted catalog, creator requests and play tracking.
-- Destructive for legacy demo-ref rows (playlist_tracks, liked_songs, demo_history):
-- they referenced static fixture ids, not real tracks, and cannot be carried over.

-- Legacy Spotify / account-link rows cannot survive the narrowed enums.
DELETE FROM "oauth_transactions" WHERE "provider"::text = 'SPOTIFY' OR "intent"::text = 'LINK';
DELETE FROM "oauth_accounts" WHERE "provider"::text = 'SPOTIFY';
ALTER TABLE "oauth_transactions" DROP CONSTRAINT IF EXISTS "oauth_transactions_intent_user_check";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('USER', 'CREATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "track_status" AS ENUM ('PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "creator_request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
BEGIN;
CREATE TYPE "auth_provider_new" AS ENUM ('GOOGLE');
ALTER TABLE "oauth_accounts" ALTER COLUMN "provider" TYPE "auth_provider_new" USING ("provider"::text::"auth_provider_new");
ALTER TABLE "oauth_transactions" ALTER COLUMN "provider" TYPE "auth_provider_new" USING ("provider"::text::"auth_provider_new");
ALTER TYPE "auth_provider" RENAME TO "auth_provider_old";
ALTER TYPE "auth_provider_new" RENAME TO "auth_provider";
DROP TYPE "public"."auth_provider_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "oauth_intent_new" AS ENUM ('LOGIN');
ALTER TABLE "oauth_transactions" ALTER COLUMN "intent" TYPE "oauth_intent_new" USING ("intent"::text::"oauth_intent_new");
ALTER TYPE "oauth_intent" RENAME TO "oauth_intent_old";
ALTER TYPE "oauth_intent_new" RENAME TO "oauth_intent";
DROP TYPE "public"."oauth_intent_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "demo_history" DROP CONSTRAINT "demo_history_user_id_fkey";

-- DropForeignKey
ALTER TABLE "liked_songs" DROP CONSTRAINT "liked_songs_user_id_fkey";

-- DropForeignKey
ALTER TABLE "playlist_tracks" DROP CONSTRAINT "playlist_tracks_playlist_id_fkey";

-- AlterTable
ALTER TABLE "oauth_accounts" DROP COLUMN "access_token_encrypted",
DROP COLUMN "expires_at",
DROP COLUMN "refresh_token_encrypted",
DROP COLUMN "scopes";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "role" "user_role" NOT NULL DEFAULT 'USER';

-- DropTable
DROP TABLE "demo_history";

-- DropTable
DROP TABLE "liked_songs";

-- DropTable
DROP TABLE "playlist_tracks";

-- DropEnum
DROP TYPE "catalog_source";

-- CreateTable
CREATE TABLE "creator_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "stage_name" VARCHAR(80) NOT NULL,
    "bio" VARCHAR(500) NOT NULL,
    "portfolio_url" TEXT,
    "status" "creator_request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_user_id" UUID,
    "review_note" VARCHAR(300),
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "creator_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artists" (
    "id" VARCHAR(64) NOT NULL DEFAULT (gen_random_uuid())::text,
    "name" VARCHAR(80) NOT NULL,
    "bio" VARCHAR(500),
    "cover_url" TEXT,
    "owner_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "artists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "albums" (
    "id" VARCHAR(64) NOT NULL DEFAULT (gen_random_uuid())::text,
    "title" VARCHAR(120) NOT NULL,
    "cover_url" TEXT,
    "release_date" DATE,
    "owner_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "albums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "album_artists" (
    "album_id" VARCHAR(64) NOT NULL,
    "artist_id" VARCHAR(64) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "album_artists_pkey" PRIMARY KEY ("album_id","artist_id")
);

-- CreateTable
CREATE TABLE "tracks" (
    "id" VARCHAR(64) NOT NULL DEFAULT (gen_random_uuid())::text,
    "title" VARCHAR(120) NOT NULL,
    "album_id" VARCHAR(64) NOT NULL,
    "track_number" INTEGER NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "audio_url" TEXT NOT NULL,
    "cover_url" TEXT,
    "play_count" INTEGER NOT NULL DEFAULT 0,
    "status" "track_status" NOT NULL DEFAULT 'PUBLISHED',
    "owner_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "track_artists" (
    "track_id" VARCHAR(64) NOT NULL,
    "artist_id" VARCHAR(64) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "track_artists_pkey" PRIMARY KEY ("track_id","artist_id")
);

-- CreateTable
CREATE TABLE "playlist_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "playlist_id" UUID NOT NULL,
    "track_id" VARCHAR(64) NOT NULL,
    "position" INTEGER NOT NULL,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playlist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liked_tracks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "track_id" VARCHAR(64) NOT NULL,
    "liked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "liked_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "playback_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "track_id" VARCHAR(64) NOT NULL,
    "playback_session_id" UUID NOT NULL,
    "listened_ms" INTEGER NOT NULL,
    "played_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playback_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_play_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "track_id" VARCHAR(64) NOT NULL,
    "playback_session_id" UUID NOT NULL,
    "ip_hash" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_play_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_creator_requests_user_created" ON "creator_requests"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_creator_requests_status_created" ON "creator_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "idx_artists_owner" ON "artists"("owner_user_id");

-- CreateIndex
CREATE INDEX "idx_albums_owner" ON "albums"("owner_user_id");

-- CreateIndex
CREATE INDEX "idx_album_artists_artist" ON "album_artists"("artist_id");

-- CreateIndex
CREATE INDEX "idx_tracks_album_number" ON "tracks"("album_id", "track_number");

-- CreateIndex
CREATE INDEX "idx_tracks_status_play_count" ON "tracks"("status", "play_count" DESC);

-- CreateIndex
CREATE INDEX "idx_tracks_owner" ON "tracks"("owner_user_id");

-- CreateIndex
CREATE INDEX "idx_track_artists_artist" ON "track_artists"("artist_id");

-- CreateIndex
CREATE INDEX "idx_playlist_items_track" ON "playlist_items"("track_id");

-- CreateIndex
CREATE UNIQUE INDEX "playlist_items_playlist_id_track_id_key" ON "playlist_items"("playlist_id", "track_id");

-- CreateIndex
CREATE UNIQUE INDEX "playlist_items_playlist_id_position_key" ON "playlist_items"("playlist_id", "position");

-- CreateIndex
CREATE INDEX "idx_liked_tracks_user_liked" ON "liked_tracks"("user_id", "liked_at" DESC);

-- CreateIndex
CREATE INDEX "idx_liked_tracks_track" ON "liked_tracks"("track_id");

-- CreateIndex
CREATE UNIQUE INDEX "liked_tracks_user_id_track_id_key" ON "liked_tracks"("user_id", "track_id");

-- CreateIndex
CREATE INDEX "idx_playback_history_user_played" ON "playback_history"("user_id", "played_at" DESC);

-- CreateIndex
CREATE INDEX "idx_playback_history_track_played" ON "playback_history"("track_id", "played_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "playback_history_user_id_playback_session_id_key" ON "playback_history"("user_id", "playback_session_id");

-- CreateIndex
CREATE INDEX "idx_guest_play_events_track_created" ON "guest_play_events"("track_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_guest_play_events_created" ON "guest_play_events"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "guest_play_events_track_id_playback_session_id_key" ON "guest_play_events"("track_id", "playback_session_id");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- AddForeignKey
ALTER TABLE "creator_requests" ADD CONSTRAINT "creator_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_requests" ADD CONSTRAINT "creator_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artists" ADD CONSTRAINT "artists_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "album_artists" ADD CONSTRAINT "album_artists_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "album_artists" ADD CONSTRAINT "album_artists_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracks" ADD CONSTRAINT "tracks_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracks" ADD CONSTRAINT "tracks_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "track_artists" ADD CONSTRAINT "track_artists_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "track_artists" ADD CONSTRAINT "track_artists_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlist_items" ADD CONSTRAINT "playlist_items_playlist_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlist_items" ADD CONSTRAINT "playlist_items_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liked_tracks" ADD CONSTRAINT "liked_tracks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liked_tracks" ADD CONSTRAINT "liked_tracks_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playback_history" ADD CONSTRAINT "playback_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playback_history" ADD CONSTRAINT "playback_history_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_play_events" ADD CONSTRAINT "guest_play_events_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CHECK constraints and partial indexes (docs/database-design.md §4), not expressible in Prisma.
ALTER TABLE "oauth_transactions" ADD CONSTRAINT "oauth_transactions_login_user_check"
  CHECK ("user_id" IS NULL);

ALTER TABLE "artists" ADD CONSTRAINT "artists_name_check" CHECK (char_length(btrim("name")) >= 1);
ALTER TABLE "albums" ADD CONSTRAINT "albums_title_check" CHECK (char_length(btrim("title")) >= 1);
ALTER TABLE "album_artists" ADD CONSTRAINT "album_artists_position_check" CHECK ("position" >= 0);
ALTER TABLE "track_artists" ADD CONSTRAINT "track_artists_position_check" CHECK ("position" >= 0);

ALTER TABLE "tracks" ADD CONSTRAINT "tracks_title_check" CHECK (char_length(btrim("title")) >= 1);
ALTER TABLE "tracks" ADD CONSTRAINT "tracks_numbers_check"
  CHECK ("duration_ms" > 0 AND "play_count" >= 0 AND "track_number" >= 1);

ALTER TABLE "playlist_items" ADD CONSTRAINT "playlist_items_position_check" CHECK ("position" >= 0);
ALTER TABLE "playback_history" ADD CONSTRAINT "playback_history_listened_ms_check"
  CHECK ("listened_ms" >= 0);

ALTER TABLE "creator_requests" ADD CONSTRAINT "creator_requests_stage_name_check"
  CHECK (char_length(btrim("stage_name")) >= 2);

-- At most one PENDING creator request per user.
CREATE UNIQUE INDEX "creator_requests_one_pending_per_user"
  ON "creator_requests"("user_id") WHERE "status" = 'PENDING';
