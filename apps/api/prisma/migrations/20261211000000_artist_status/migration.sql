ALTER TABLE "artists" ADD COLUMN "status" "track_status" NOT NULL DEFAULT 'PUBLISHED';
CREATE INDEX "idx_artists_status" ON "artists"("status");
