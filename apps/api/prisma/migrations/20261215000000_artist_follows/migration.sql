-- CreateTable
CREATE TABLE "artist_follows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "artist_id" VARCHAR(64) NOT NULL,
    "followed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artist_follows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_artist_follows_user_followed" ON "artist_follows"("user_id", "followed_at" DESC);

-- CreateIndex
CREATE INDEX "idx_artist_follows_artist" ON "artist_follows"("artist_id");

-- CreateIndex
CREATE UNIQUE INDEX "artist_follows_user_id_artist_id_key" ON "artist_follows"("user_id", "artist_id");

-- AddForeignKey
ALTER TABLE "artist_follows" ADD CONSTRAINT "artist_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_follows" ADD CONSTRAINT "artist_follows_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;
