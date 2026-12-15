import type { RecommendationReason, TrackDto } from '@melofy/shared';
import { ListPlus } from 'lucide-react';
import {
  ErrorState,
  IconButton,
  SectionHeader,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import type { UseRecommendationsResult } from '../hooks/useRecommendations.js';

/** Plain-text reason for every item. The score is never shown: it is an ordering hint only. */
export const REASON_LABELS: Record<RecommendationReason, string> = {
  co_listened: 'Listeners also played',
  same_album: 'From the same album',
  same_artist: 'More from this artist',
  popular: 'Popular on Melofy',
};

const SKELETON_ROWS = 3;

export interface RecommendationSectionProps {
  headingId: string;
  title: string;
  subtitle?: string;
  state: UseRecommendationsResult;
  onPlay?: (track: TrackDto, queue: readonly TrackDto[]) => void;
  onAddToQueue?: (track: TrackDto) => void;
}

export function RecommendationSection({
  headingId,
  title,
  subtitle,
  state,
  onPlay,
  onAddToQueue,
}: RecommendationSectionProps) {
  const { items, error, isLoading, reload } = state;

  if (error) {
    return (
      <ErrorState
        title={`Unable to load ${title.toLowerCase()}`}
        message={error.message}
        code={error.code}
        onRetry={reload}
      />
    );
  }
  if (!isLoading && items.length === 0) return null;

  const tracks = items.map((item) => item.track);

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <SectionHeader headingId={headingId} title={title} subtitle={subtitle} />
      <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
        {isLoading ? (
          Array.from({ length: SKELETON_ROWS }).map((_, i) => <TrackRowSkeleton key={i} />)
        ) : (
          <>
            <TrackListHeader
              hasActions={Boolean(onAddToQueue)}
              actionsWidthClassName={onAddToQueue ? 'w-12' : undefined}
            />
            <ul className="divide-y divide-[var(--melofy-border)]/40">
              {items.map(({ track, reason }, index) => (
                <li key={track.id}>
                  <TrackRow
                    track={track}
                    index={index}
                    subtitleExtra={REASON_LABELS[reason]}
                    actionsWidthClassName={onAddToQueue ? 'w-12' : undefined}
                    onPlay={onPlay ? (selected) => onPlay(selected, tracks) : undefined}
                    trailingSlot={
                      onAddToQueue ? (
                        <IconButton
                          label={`Add ${track.title} to queue`}
                          size="sm"
                          icon={<ListPlus className="h-4 w-4" aria-hidden="true" />}
                          onClick={() => onAddToQueue(track)}
                        />
                      ) : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
