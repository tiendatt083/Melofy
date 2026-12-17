import type { ArtistDto } from '@melofy/shared';
import { UserCheck, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistHeaderProps {
  artist: ArtistDto;
  albumCount?: number;
  totalPlayCount?: number;
  followerCount?: number;
  isFollowing?: boolean;
  isFollowPending?: boolean;
  canFollow?: boolean;
  onToggleFollow?: (artist: ArtistDto) => void;
}

export function ArtistHeader({
  artist,
  albumCount,
  totalPlayCount,
  followerCount,
  isFollowing = false,
  isFollowPending = false,
  canFollow = false,
  onToggleFollow,
}: ArtistHeaderProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const resolvedFollowers = followerCount ?? artist.followerCount;
  return (
    <section
      aria-labelledby="artist-page-heading"
      className="relative flex flex-col gap-5 overflow-hidden rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/50 bg-[var(--melofy-surface)] p-5 shadow-lg sm:flex-row sm:items-center sm:gap-6 sm:p-6"
    >
      {artist.coverUrl && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={artist.coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="melofy-ambient-drift h-full w-full object-cover opacity-20 blur-3xl"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--melofy-surface)]/85 via-[var(--melofy-surface)]/65 to-[var(--melofy-surface)]/90" />
        </div>
      )}

      <img
        src={artist.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${artist.name} cover`}
        referrerPolicy="no-referrer"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }
        }}
        className="relative z-10 h-32 w-32 shrink-0 rounded-full bg-[var(--melofy-bg)] object-cover shadow-2xl ring-2 ring-white/15 transition-transform duration-300 hover:scale-[1.03] sm:h-40 sm:w-40"
      />

      <div className="relative z-10 min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {isVi ? 'Nghệ sĩ Melofy' : 'Melofy Artist'}
          </span>
          <Badge tone="demo">{isVi ? 'Nghệ sĩ' : 'Artist'}</Badge>
        </div>

        <div>
          <h1
            id="artist-page-heading"
            className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl"
          >
            {artist.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {artist.bio || t('artist.defaultBio')}
            {albumCount !== undefined && (
              <span className="ml-1.5">
                ({albumCount} {isVi ? 'album' : albumCount === 1 ? 'album' : 'albums'}
                {totalPlayCount !== undefined && totalPlayCount > 0
                  ? ` · ${formatPlayCount(totalPlayCount)}`
                  : ''}
                {resolvedFollowers !== undefined
                  ? ` · ${resolvedFollowers.toLocaleString()} ${
                      isVi ? 'người theo dõi' : resolvedFollowers === 1 ? 'follower' : 'followers'
                    }`
                  : ''}
                )
              </span>
            )}
          </p>
        </div>

        {canFollow && onToggleFollow && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              size="sm"
              variant={isFollowing ? 'secondary' : 'primary'}
              isLoading={isFollowPending}
              aria-pressed={isFollowing}
              aria-label={
                isFollowing
                  ? isVi
                    ? `Bỏ theo dõi ${artist.name}`
                    : `Unfollow ${artist.name}`
                  : isVi
                    ? `Theo dõi ${artist.name}`
                    : `Follow ${artist.name}`
              }
              onClick={() => onToggleFollow(artist)}
              leftIcon={
                isFollowing ? (
                  <UserCheck className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                )
              }
              className={
                isFollowing
                  ? 'group rounded-full border-[var(--melofy-accent)]/50 bg-[var(--melofy-accent-soft)] px-4 hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-500'
                  : 'rounded-full px-4 shadow-md shadow-[var(--melofy-primary)]/25'
              }
            >
              {isFollowing ? (
                <>
                  <span className="group-hover:hidden">{isVi ? 'Đang theo dõi' : 'Following'}</span>
                  <span className="hidden group-hover:inline">
                    {isVi ? 'Bỏ theo dõi' : 'Unfollow'}
                  </span>
                </>
              ) : isVi ? (
                'Theo dõi'
              ) : (
                'Follow'
              )}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
