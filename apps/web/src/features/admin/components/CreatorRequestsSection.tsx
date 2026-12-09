import {
  CreatorRequestReviewSchema,
  type CreatorRequestDto,
  type CreatorRequestStatus,
} from '@melofy/shared';
import { Check, ExternalLink, UserCheck, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  Tabs,
  notify,
  type BadgeTone,
  type TabOption,
} from '../../../shared/components/index.js';
import { normalizeAxiosError, type ApiClientError } from '../../../shared/services/index.js';

export interface CreatorRequestsSectionProps {
  statusFilter: CreatorRequestStatus;
  onStatusFilterChange: (status: CreatorRequestStatus) => void;
  requests: readonly CreatorRequestDto[];
  isLoading: boolean;
  error: ApiClientError | null;
  pendingRequestIds: ReadonlySet<string>;
  onRetry: () => void;
  onReview: (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewNote?: string | null,
  ) => Promise<CreatorRequestDto>;
}

const REQUEST_STATUS_TABS: readonly TabOption<CreatorRequestStatus>[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const STATUS_BADGE_TONE: Record<CreatorRequestStatus, BadgeTone> = {
  PENDING: 'demo',
  APPROVED: 'accent',
  REJECTED: 'neutral',
};

export function CreatorRequestsSection({
  statusFilter,
  onStatusFilterChange,
  requests,
  isLoading,
  error,
  pendingRequestIds,
  onRetry,
  onReview,
}: CreatorRequestsSectionProps) {
  const [rejectTarget, setRejectTarget] = useState<CreatorRequestDto | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  const handleApprove = async (req: CreatorRequestDto) => {
    try {
      await onReview(req.id, 'APPROVED');
      notify.success(`Approved "${req.stageName}" to Creator.`);
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      notify.error(normalized.message);
      if (normalized.code === 'CREATOR_REQUEST_RESOLVED') {
        onRetry();
      }
    }
  };

  const openRejectModal = (req: CreatorRequestDto) => {
    setRejectTarget(req);
    setRejectNote('');
    setRejectError(null);
  };

  const handleSubmitReject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rejectTarget) return;

    const parsed = CreatorRequestReviewSchema.safeParse(
      rejectNote.trim().length > 0 ? { reviewNote: rejectNote.trim() } : {},
    );
    if (!parsed.success) {
      setRejectError(
        parsed.error.issues[0]?.message ?? 'Review note must be 300 characters or less.',
      );
      return;
    }

    setRejectError(null);
    setIsRejecting(true);
    try {
      await onReview(rejectTarget.id, 'REJECTED', parsed.data.reviewNote);
      notify.success(`Rejected application for "${rejectTarget.stageName}".`);
      setRejectTarget(null);
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setRejectError(normalized.message);
      if (normalized.code === 'CREATOR_REQUEST_RESOLVED') {
        onRetry();
      }
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <section
      aria-labelledby="admin-creator-requests-heading"
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="admin-creator-requests-heading" className="text-lg font-semibold">
            Creator Applications
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            Review listener applications to promote qualified accounts to Creator.
          </p>
        </div>

        <Tabs
          ariaLabel="Filter Creator applications by status"
          items={REQUEST_STATUS_TABS}
          value={statusFilter}
          onChange={onStatusFilterChange}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading applications">
          <Skeleton className="h-24 w-full" label="Loading application" />
          <Skeleton className="h-24 w-full" label="Loading application" />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load Creator applications"
          message={error.message}
          onRetry={onRetry}
        />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-8 w-8" />}
          title={`No ${statusFilter.toLowerCase()} applications`}
          description="Creator applications matching the selected filter will appear here."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const isPendingAction = pendingRequestIds.has(req.id);
            return (
              <article
                key={req.id}
                data-testid={`admin-creator-request-${req.id}`}
                className="rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--melofy-text)]">
                        {req.stageName}
                      </h3>
                      <Badge tone={STATUS_BADGE_TONE[req.status]}>{req.status}</Badge>
                    </div>
                    <p className="text-sm text-[var(--melofy-muted)]">{req.bio}</p>
                    {req.portfolioUrl ? (
                      <a
                        href={req.portfolioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--melofy-accent)] hover:underline"
                      >
                        <span>{req.portfolioUrl}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                    {req.reviewNote ? (
                      <p className="text-xs text-[var(--melofy-muted)]">
                        Reviewer note: {req.reviewNote}
                      </p>
                    ) : null}
                  </div>

                  {req.status === 'PENDING' ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => void handleApprove(req)}
                        isLoading={isPendingAction}
                        aria-label={`Approve ${req.stageName}`}
                      >
                        Approve to Creator
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => openRejectModal(req)}
                        disabled={isPendingAction}
                        aria-label={`Reject ${req.stageName}`}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => (isRejecting ? undefined : setRejectTarget(null))}
        title="Reject Creator application"
        description={`Provide an optional review note explaining why "${rejectTarget?.stageName ?? ''}" was not approved.`}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRejectTarget(null)}
              disabled={isRejecting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-reject-request-form"
              variant="danger"
              isLoading={isRejecting}
            >
              Confirm rejection
            </Button>
          </>
        }
      >
        <form
          id="admin-reject-request-form"
          onSubmit={(e) => void handleSubmitReject(e)}
          className="space-y-3"
        >
          {rejectError ? (
            <p
              role="alert"
              className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
            >
              {rejectError}
            </p>
          ) : null}

          <div>
            <label htmlFor="reject-review-note" className="block text-sm font-medium">
              Review note{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">(optional)</span>
            </label>
            <textarea
              id="reject-review-note"
              rows={3}
              maxLength={300}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Please attach a link to original audio samples."
              disabled={isRejecting}
              className="mt-1.5 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>
        </form>
      </Modal>
    </section>
  );
}
