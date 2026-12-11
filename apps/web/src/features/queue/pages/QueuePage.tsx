import { DEMO_TRACKS } from '@melofy/shared';
import { ListMusic, Pause, Play, Plus, Repeat, Repeat1, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { usePlayerActions, usePlayerState } from '../../player/index.js';
import {
  fetchSimilarTracks,
  RecommendationSection,
  useRecommendations,
} from '../../recommendations/index.js';
import { QueueItemRow } from '../components/QueueItemRow.js';

const QUICK_ADD_DEMO_TRACKS = DEMO_TRACKS.slice(0, 6);

export function QueuePage() {
  const { queue, activeIndex, activeQueueId, isPlaying, shuffleEnabled, repeatMode } =
    usePlayerState();
  const actions = usePlayerActions();
  const [isClearAllOpen, setIsClearAllOpen] = useState(false);

  const activeItem = activeIndex >= 0 ? (queue[activeIndex] ?? null) : null;
  const upcomingItems = activeIndex >= 0 ? queue.slice(activeIndex + 1) : queue;
  const similar = useRecommendations(activeItem?.track.id ?? null, fetchSimilarTracks);

  const addTrackItems: DropdownItem[] = QUICK_ADD_DEMO_TRACKS.map((track) => ({
    id: track.id,
    label: `${track.title} — ${track.artistNames[0] ?? 'Demo'}`,
    onSelect: () => {
      actions.addToQueue(track, 'end');
      notify.success(`Added "${track.title}" to queue`);
    },
  }));

  const repeatLabel =
    repeatMode === 'one' ? 'Repeat: One' : repeatMode === 'all' ? 'Repeat: All' : 'Repeat: Off';
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow="Melofy Audio"
        title="Play queue"
        subtitle="Manage what comes next in your playback queue."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={shuffleEnabled ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={shuffleEnabled}
              onClick={() => actions.toggleShuffle()}
              leftIcon={<Shuffle className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {shuffleEnabled ? 'Shuffle: On' : 'Shuffle: Off'}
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
              triggerLabel="Add track to queue"
              triggerClassName="min-h-9 w-auto whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 py-1.5 text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
              triggerIcon={
                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add track</span>
                </span>
              }
              items={addTrackItems}
            />
          </div>
        }
      />

      {queue.length === 0 ? (
        <EmptyState
          title="Nothing queued yet"
          description="Add a track from the catalog or load a sample queue to start listening."
          icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="primary"
                onClick={() =>
                  actions.setQueue(DEMO_TRACKS.slice(0, 4), { startIndex: 0, autoplay: false })
                }
              >
                Load sample queue
              </Button>
              <Link
                to="/search"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
              >
                Explore catalog
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {activeItem && (
            <section aria-labelledby="queue-now-playing-heading" className="space-y-3">
              <SectionHeader
                headingId="queue-now-playing-heading"
                title="Now playing"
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
                      {isPlaying ? 'Pause' : 'Play'}
                    </Button>
                    <Badge tone="accent">Audio Queue</Badge>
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
              title="Up next"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[var(--melofy-muted)]">
                    {upcomingItems.length} {upcomingItems.length === 1 ? 'track' : 'tracks'}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={upcomingItems.length === 0}
                    onClick={() => actions.clearUpcoming()}
                  >
                    Clear upcoming
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setIsClearAllOpen(true)}>
                    Clear all
                  </Button>
                </div>
              }
            />

            {upcomingItems.length === 0 ? (
              <div className="rounded-[var(--melofy-radius-md)] border border-dashed border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-6 text-center text-sm text-[var(--melofy-muted)]">
                No upcoming tracks queued. Use &ldquo;Add track&rdquo; to append more tracks.
              </div>
            ) : (
              <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
                <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
                  <span className="w-8 shrink-0 text-center">#</span>
                  <span className="w-10 shrink-0" />
                  <span className="flex-1">Track</span>
                  <span className="flex-1">Album</span>
                  <span className="w-12 text-right">Time</span>
                  <span className="w-28 text-right">Order</span>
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
              Use Move up / Move down controls to reorder upcoming tracks in your audio queue.
            </p>
          </section>
          {activeItem && (
            <RecommendationSection
              headingId="queue-similar-heading"
              title="Similar tracks"
              subtitle="Related to the track playing now, from what listeners play together."
              state={similar}
              onPlay={(track, tracks) => actions.playTrack(track, tracks)}
              onAddToQueue={(track) => {
                actions.addToQueue(track, 'end');
                notify.success(`Added "${track.title}" to queue`);
              }}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={isClearAllOpen}
        onClose={() => setIsClearAllOpen(false)}
        onConfirm={() => {
          actions.clearQueue();
          setIsClearAllOpen(false);
        }}
        title="Clear entire play queue?"
        description="This removes the active track and all upcoming tracks from your play queue."
        confirmLabel="Clear all"
        tone="danger"
      />
    </div>
  );
}
