import type { TrackDto } from '@melofy/shared';
import { ListMusic, Pause, Play, Plus, Repeat, Repeat1, Shuffle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  SectionHeader,
  notify,
  type DropdownItem,
} from '../../../shared/components/index.js';
import { fetchHomeCatalog } from '../../home/services/homeApi.js';
import { usePlayerActions, usePlayerState } from '../../player/index.js';
import { QueueItemRow } from '../components/QueueItemRow.js';

export function QueuePage() {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const navigate = useNavigate();
  const { queue, activeIndex, activeQueueId, isPlaying, shuffleEnabled, repeatMode } =
    usePlayerState();
  const actions = usePlayerActions();
  const [isClearAllOpen, setIsClearAllOpen] = useState(false);
  const [catalogTracks, setCatalogTracks] = useState<TrackDto[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchHomeCatalog(controller.signal)
      .then((response) => {
        setCatalogTracks(response.sections.freshPicks.slice(0, 6));
      })
      .catch(() => {
        // Ignore network errors here; the user can always browse /search.
      });
    return () => controller.abort();
  }, []);

  const activeItem = activeIndex >= 0 ? (queue[activeIndex] ?? null) : null;
  const upcomingItems = activeIndex >= 0 ? queue.slice(activeIndex + 1) : queue;

  const addTrackItems: DropdownItem[] =
    catalogTracks.length > 0
      ? catalogTracks.map((track) => ({
          id: track.id,
          label: `${track.title} — ${track.artistNames[0] ?? 'Melofy'}`,
          onSelect: () => {
            actions.addToQueue(track, 'end');
            notify.success(
              isVi ? `Đã thêm "${track.title}" vào hàng chờ` : `Added "${track.title}" to queue`,
            );
          },
        }))
      : [
          {
            id: 'explore-catalog',
            label: t('common.exploreCatalog'),
            onSelect: () => {
              void navigate('/search');
            },
          },
        ];

  const repeatLabel =
    repeatMode === 'one'
      ? t('queue.repeatOne')
      : repeatMode === 'all'
        ? t('queue.repeatAll')
        : t('queue.repeatOff');
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow={t('queue.eyebrow')}
        title={t('queue.title')}
        subtitle={t('queue.subtitle')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={shuffleEnabled ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={shuffleEnabled}
              onClick={() => actions.toggleShuffle()}
              leftIcon={<Shuffle className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {shuffleEnabled ? t('queue.shuffleOn') : t('queue.shuffleOff')}
            </Button>

            <Button
              variant={repeatMode === 'off' ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => actions.cycleRepeat()}
              leftIcon={<RepeatIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {repeatLabel}
            </Button>

            <Dropdown
              triggerLabel={isVi ? 'Thêm bài hát vào hàng đợi' : 'Add track to queue'}
              triggerClassName="min-h-9 w-auto whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 py-1.5 text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
              triggerIcon={
                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('queue.addTrack')}</span>
                </span>
              }
              items={addTrackItems}
            />
          </div>
        }
      />

      {queue.length === 0 ? (
        <EmptyState
          title={t('queue.emptyTitle')}
          description={t('queue.emptyDesc')}
          icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/search"
              className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
            >
              {t('common.exploreCatalog')}
            </Link>
          }
        />
      ) : (
        <>
          {activeItem && (
            <section aria-labelledby="queue-now-playing-heading" className="space-y-3">
              <SectionHeader
                headingId="queue-now-playing-heading"
                title={t('queue.nowPlaying')}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => actions.togglePlay()}
                      leftIcon={
                        isPlaying ? (
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        )
                      }
                    >
                      {isPlaying ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Phát' : 'Play'}
                    </Button>
                    <Badge tone="accent">{t('queue.audioQueue')}</Badge>
                  </div>
                }
              />

              <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
                <QueueItemRow
                  item={activeItem}
                  displayPosition={activeIndex + 1}
                  isActive
                  isPlaying={isPlaying}
                  onSelect={(queueId) => {
                    if (queueId === activeQueueId) {
                      actions.togglePlay();
                    } else {
                      actions.selectQueueItem(queueId, true);
                    }
                  }}
                  onRemove={(queueId) => actions.removeFromQueue(queueId)}
                />
              </div>
            </section>
          )}

          <section aria-labelledby="queue-up-next-heading" className="space-y-3">
            <SectionHeader
              headingId="queue-up-next-heading"
              title={t('queue.upNext')}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[var(--melofy-muted)]">
                    {isVi
                      ? `${upcomingItems.length} bài hát`
                      : `${upcomingItems.length} ${upcomingItems.length === 1 ? 'track' : 'tracks'}`}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={upcomingItems.length === 0}
                    onClick={() => actions.clearUpcoming()}
                  >
                    {t('queue.clearUpcoming')}
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setIsClearAllOpen(true)}>
                    {t('queue.clearAll')}
                  </Button>
                </div>
              }
            />

            {upcomingItems.length === 0 ? (
              <div className="rounded-[var(--melofy-radius-md)] border border-dashed border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-6 text-center text-sm text-[var(--melofy-muted)]">
                {t('queue.noUpcoming')}
              </div>
            ) : (
              <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
                <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
                  <span className="w-8 shrink-0 text-center">#</span>
                  <span className="w-10 shrink-0" />
                  <span className="flex-1">{t('common.track')}</span>
                  <span className="flex-1">{t('common.album')}</span>
                  <span className="w-12 text-right">{t('common.time')}</span>
                  <span className="w-28 text-right">{t('common.order')}</span>
                </div>

                <div className="divide-y divide-[var(--melofy-border)]/40">
                  {upcomingItems.map((item, upcomingIdx) => {
                    const displayPosition =
                      (activeIndex >= 0 ? activeIndex + 1 : 0) + upcomingIdx + 1;
                    return (
                      <QueueItemRow
                        key={item.queueId}
                        item={item}
                        displayPosition={displayPosition}
                        canMoveUp={upcomingIdx > 0}
                        canMoveDown={upcomingIdx < upcomingItems.length - 1}
                        onSelect={(queueId) => actions.selectQueueItem(queueId, true)}
                        onMoveUp={(queueId) => actions.moveQueueItem(queueId, 'up')}
                        onMoveDown={(queueId) => actions.moveQueueItem(queueId, 'down')}
                        onRemove={(queueId) => actions.removeFromQueue(queueId)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <p className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-3 text-xs text-[var(--melofy-muted)]">
              {t('queue.reorderHint')}
            </p>
          </section>
        </>
      )}

      <ConfirmDialog
        open={isClearAllOpen}
        onClose={() => setIsClearAllOpen(false)}
        onConfirm={() => {
          actions.clearQueue();
          setIsClearAllOpen(false);
        }}
        title={isVi ? 'Xóa toàn bộ hàng đợi phát?' : 'Clear entire play queue?'}
        description={
          isVi
            ? 'Thao tác này sẽ xóa bài hát đang phát và toàn bộ danh sách bài hát tiếp theo khỏi hàng đợi.'
            : 'This removes the active track and all upcoming tracks from your play queue.'
        }
        confirmLabel={t('queue.clearAll')}
        tone="danger"
      />
    </div>
  );
}
