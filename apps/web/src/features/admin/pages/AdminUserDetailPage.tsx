import type { AdminUserDetailDto, TrackDto, UserRole } from '@melofy/shared';
import {
  ArrowLeft,
  Calendar,
  Disc3,
  Headphones,
  Heart,
  ListMusic,
  Mic2,
  Music2,
  Pause,
  Play,
  Shield,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  ErrorState,
  IconButton,
  Skeleton,
  notify,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { formatDuration, formatPlayCount } from '../../../shared/utils/format.js';
import { fetchAdminUserDetail, updateAdminUserRole } from '../services/adminApi.js';

export interface AdminUserDetailPageProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';
const ROLE_OPTIONS: readonly UserRole[] = ['USER', 'CREATOR'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'M').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function AdminUserDetailPage({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AdminUserDetailPageProps) {
  const { id = '' } = useParams<{ id: string }>();
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { user: currentAdmin } = useAuthSession();

  const [detail, setDetail] = useState<AdminUserDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const loadDetail = useCallback(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    fetchAdminUserDetail(id, controller.signal)
      .then((res) => {
        setDetail(res);
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        setError(normalizeAxiosError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    return loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [detail?.user.avatarUrl]);

  const handleRoleChange = async (nextRole: UserRole) => {
    if (!detail || nextRole === detail.user.role) return;
    setIsUpdatingRole(true);
    try {
      const updated = await updateAdminUserRole(detail.user.id, nextRole);
      setDetail((prev) => (prev ? { ...prev, user: updated } : prev));
      notify.success(`Updated ${updated.displayName} role to ${updated.role}.`);
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsUpdatingRole(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--melofy-muted)] transition-colors hover:text-[var(--melofy-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isVi ? 'Quay lại danh sách người dùng' : 'Back to users'}</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading user detail">
          <Skeleton className="h-44 w-full" label="Loading user profile" />
          <Skeleton className="h-24 w-full" label="Loading user stats" />
          <Skeleton className="h-56 w-full" label="Loading user catalog" />
        </div>
      ) : error || !detail ? (
        <ErrorState
          title={isVi ? 'Không thể tải thông tin người dùng' : 'Unable to load user details'}
          message={error?.message ?? (isVi ? 'Không tìm thấy người dùng.' : 'User not found.')}
          onRetry={loadDetail}
        />
      ) : (
        <>
          <section className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                {detail.user.avatarUrl && !avatarFailed ? (
                  <img
                    src={detail.user.avatarUrl}
                    alt={detail.user.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-20 w-20 shrink-0 rounded-full border-2 border-[var(--melofy-border)] object-cover sm:h-24 sm:w-24"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-2xl font-semibold text-[var(--melofy-accent)] sm:h-24 sm:w-24"
                  >
                    {getInitials(detail.user.artistName?.trim() || detail.user.displayName)}
                  </div>
                )}

                <div className="min-w-0 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--melofy-accent)]">
                    {isVi ? 'THÔNG TIN NGƯỜI DÙNG' : 'USER ACCOUNT'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl">
                      {detail.user.artistName?.trim() || detail.user.displayName}
                    </h1>
                    {currentAdmin?.id === detail.user.id ? (
                      <Badge tone="accent">{isVi ? 'Bạn' : 'You'}</Badge>
                    ) : null}
                  </div>
                  {detail.user.artistName?.trim() &&
                  detail.user.artistName.trim() !== detail.user.displayName ? (
                    <p className="text-sm text-[var(--melofy-muted)]">{detail.user.displayName}</p>
                  ) : null}
                  <p className="flex items-center gap-1.5 text-xs text-[var(--melofy-muted)]">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isVi ? 'Tham gia' : 'Joined'}: {detail.user.createdAt.slice(0, 10)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {detail.user.role === 'ADMIN' ? (
                  <span
                    aria-label={`Locked ADMIN role for ${detail.user.displayName}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-accent)]/35 bg-[var(--melofy-accent-soft)] px-3.5 text-xs font-semibold text-[var(--melofy-accent)]"
                  >
                    <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isVi ? 'ADMIN (Cố định)' : 'ADMIN (Locked)'}</span>
                  </span>
                ) : (
                  <>
                    <label htmlFor="admin-user-detail-role" className="sr-only">
                      Role for {detail.user.displayName}
                    </label>
                    <select
                      id="admin-user-detail-role"
                      aria-label={`Role for ${detail.user.displayName}`}
                      value={detail.user.role}
                      disabled={isUpdatingRole}
                      onChange={(e) => void handleRoleChange(e.target.value as UserRole)}
                      className="h-10 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3.5 text-sm font-medium text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
                    >
                      {ROLE_OPTIONS.map((roleOption) => (
                        <option key={roleOption} value={roleOption}>
                          {roleOption}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              {
                icon: Music2,
                label: isVi ? 'Bài hát' : 'Tracks',
                value: detail.user.trackCount.toLocaleString(),
              },
              {
                icon: Disc3,
                label: 'Album',
                value: detail.user.albumCount.toLocaleString(),
              },
              {
                icon: ListMusic,
                label: 'Playlist',
                value: detail.playlistCount.toLocaleString(),
              },
              {
                icon: Heart,
                label: isVi ? 'Đã thích' : 'Liked',
                value: detail.likedTrackCount.toLocaleString(),
              },
              {
                icon: Users,
                label: isVi ? 'Đang theo dõi' : 'Following',
                value: detail.followingCount.toLocaleString(),
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex items-center justify-between gap-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3.5 py-3"
                >
                  <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--melofy-muted)]">
                    <Icon
                      className="h-4 w-4 shrink-0 text-[var(--melofy-accent)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{stat.label}</span>
                  </span>
                  <span className="shrink-0 text-base font-bold tabular-nums text-[var(--melofy-text)]">
                    {stat.value}
                  </span>
                </div>
              );
            })}
          </div>

          {detail.artists.length > 0 ? (
            <section className="space-y-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5">
              <h2 className="text-base font-semibold text-[var(--melofy-text)]">
                {isVi ? 'Hồ sơ Nghệ sĩ sở hữu' : 'Owned Artist Profiles'}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {detail.artists.map((artist) => (
                  <Link
                    key={artist.id}
                    to={`/studio/artists/${encodeURIComponent(artist.id)}`}
                    className="flex items-center gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3 transition-colors hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)]"
                  >
                    <img
                      src={artist.coverUrl ?? PLACEHOLDER_COVER}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        event.currentTarget.src = PLACEHOLDER_COVER;
                      }}
                      className="h-12 w-12 shrink-0 rounded-full border border-[var(--melofy-border)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                          {artist.name}
                        </p>
                        <Mic2
                          className="h-3.5 w-3.5 shrink-0 text-[var(--melofy-accent)]"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="truncate text-xs text-[var(--melofy-muted)]">
                        {isVi
                          ? `${(artist.followerCount ?? 0).toLocaleString()} người theo dõi`
                          : `${(artist.followerCount ?? 0).toLocaleString()} followers`}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {detail.latestCreatorRequest ? (
            <section className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--melofy-text)]">
                  {isVi ? 'Đơn đăng ký Creator gần nhất' : 'Latest Creator Application'}
                </h2>
                <Badge tone={detail.latestCreatorRequest.status === 'APPROVED' ? 'accent' : 'demo'}>
                  {detail.latestCreatorRequest.status}
                </Badge>
              </div>
              <p className="text-sm font-medium text-[var(--melofy-text)]">
                {detail.latestCreatorRequest.stageName}
              </p>
              {detail.latestCreatorRequest.bio ? (
                <p className="text-xs text-[var(--melofy-muted)]">
                  {detail.latestCreatorRequest.bio}
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--melofy-text)]">
              {isVi ? 'Album đã phát hành' : 'Albums'} ({detail.albums.length})
            </h2>
            {detail.albums.length === 0 ? (
              <p className="text-sm text-[var(--melofy-muted)]">
                {isVi ? 'Người dùng chưa có album nào.' : 'This user has no albums yet.'}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {detail.albums.map((album) => (
                  <Link
                    key={album.id}
                    to={`/album/${encodeURIComponent(album.id)}`}
                    className="flex items-center gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3 transition-colors hover:border-[var(--melofy-accent)]/60"
                  >
                    <img
                      src={album.coverUrl ?? PLACEHOLDER_COVER}
                      alt={album.title}
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        event.currentTarget.src = PLACEHOLDER_COVER;
                      }}
                      className="h-12 w-12 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                        {album.title}
                      </p>
                      <p className="truncate text-xs text-[var(--melofy-muted)]">
                        {isVi
                          ? `${album.totalTracks ?? 0} bài hát`
                          : `${album.totalTracks ?? 0} tracks`}
                        {album.releaseDate ? ` · ${album.releaseDate.slice(0, 4)}` : ''}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--melofy-text)]">
              {isVi ? 'Bài hát đã tải lên' : 'Uploaded Tracks'} ({detail.tracks.length})
            </h2>
            {detail.tracks.length === 0 ? (
              <p className="text-sm text-[var(--melofy-muted)]">
                {isVi
                  ? 'Người dùng chưa tải lên bài hát nào.'
                  : 'This user has no uploaded tracks.'}
              </p>
            ) : (
              <div className="space-y-2">
                {detail.tracks.map((track) => {
                  const isActive = activeTrackId === track.id;
                  const isPlayingCurrent = isActive && isPlayerPlaying;
                  return (
                    <div
                      key={track.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <IconButton
                          label={isPlayingCurrent ? `Pause ${track.title}` : `Play ${track.title}`}
                          icon={
                            isPlayingCurrent ? (
                              <Pause className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Play className="h-4 w-4" aria-hidden="true" />
                            )
                          }
                          variant={isActive ? 'primary' : 'surface'}
                          size="sm"
                          onClick={() => onPlayTrack(track, detail.tracks)}
                          disabled={!track.audioUrl}
                        />
                        <img
                          src={track.coverUrl ?? PLACEHOLDER_COVER}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          onError={(event) => {
                            event.currentTarget.src = PLACEHOLDER_COVER;
                          }}
                          className="h-10 w-10 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {track.title}
                            </p>
                            {track.status ? (
                              <Badge tone={track.status === 'HIDDEN' ? 'demo' : 'accent'}>
                                {track.status}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 flex items-center gap-2 truncate text-xs text-[var(--melofy-muted)]">
                            <span>{track.albumTitle ?? (isVi ? 'Bài hát lẻ' : 'Single')}</span>
                            <span>·</span>
                            <span>{formatDuration(track.durationMs)}</span>
                            <span>·</span>
                            <span
                              aria-label={formatPlayCount(track.playCount)}
                              className="inline-flex items-center gap-1 tabular-nums"
                            >
                              <Headphones className="h-3 w-3" aria-hidden="true" />
                              <span>{track.playCount.toLocaleString()}</span>
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
