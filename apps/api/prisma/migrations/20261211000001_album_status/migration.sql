ALTER TABLE "albums" ADD COLUMN "status" "track_status" NOT NULL DEFAULT 'PUBLISHED';
CREATE INDEX "idx_albums_status" ON "albums"("status");
