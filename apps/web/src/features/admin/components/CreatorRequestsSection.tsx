import {
  CreatorRequestReviewSchema,
  type CreatorRequestDto,
  type CreatorRequestStatus,
} from '@melofy/shared';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  ListFilter,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  Dropdown,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  TooltipIconButton,
  notify,
  type BadgeTone,
  type DropdownItem,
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
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const statusLabelByValue: Record<CreatorRequestStatus, string> = {
    PENDING: isVi ? 'Chờ duyệt' : 'Pending',
    APPROVED: isVi ? 'Đã duyệt' : 'Approved',
    REJECTED: isVi ? 'Từ chối' : 'Rejected',
  };
  const requestStatusItems: DropdownItem[] = [
    {
      id: 'PENDING',
      label: statusLabelByValue.PENDING,
      icon: <Clock className="h-4 w-4 text-[var(--melofy-warning)]" aria-hidden="true" />,
      onSelect: () => onStatusFilterChange('PENDING'),
    },
    {
      id: 'APPROVED',
      label: statusLabelByValue.APPROVED,
      icon: <CheckCircle2 className="h-4 w-4 text-[var(--melofy-success)]" aria-hidden="true" />,
      onSelect: () => onStatusFilterChange('APPROVED'),
    },
    {
      id: 'REJECTED',
      label: statusLabelByValue.REJECTED,
      icon: <XCircle className="h-4 w-4 text-[var(--melofy-danger)]" aria-hidden="true" />,
      onSelect: () => onStatusFilterChange('REJECTED'),
    },
  ];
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
            {isVi ? 'Đơn đăng ký Creator' : 'Creator Applications'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Xét duyệt yêu cầu nâng cấp tài khoản thính giả lên Creator.'
              : 'Review listener applications to promote qualified accounts to Creator.'}
          </p>
        </div>

        <Dropdown
          triggerLabel={
            isVi
              ? 'Lọc đơn đăng ký Creator theo trạng thái'
              : 'Filter Creator applications by status'
          }
          triggerClassName="min-h-10 w-auto min-w-[148px] justify-between gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
          triggerIcon={
            <>
              <span className="inline-flex items-center gap-2">
                <ListFilter className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
                <span>{statusLabelByValue[statusFilter]}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
            </>
          }
          items={requestStatusItems}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading applications">
          <Skeleton className="h-24 w-full" label="Loading application" />
          <Skeleton className="h-24 w-full" label="Loading application" />
        </div>
      ) : error ? (
        <ErrorState
          title={
            isVi ? 'Không thể tải danh sách đơn Creator' : 'Unable to load Creator applications'
          }
          message={error.message}
          onRetry={onRetry}
        />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-8 w-8" />}
          title={
            isVi
              ? `Không có đơn nào ở trạng thái ${
                  statusFilter === 'PENDING'
                    ? 'chờ duyệt'
                    : statusFilter === 'APPROVED'
                      ? 'đã duyệt'
                      : 'từ chối'
                }`
              : `No ${statusFilter.toLowerCase()} applications`
          }
          description={
            isVi
              ? 'Các đơn đăng ký Creator phù hợp bộ lọc sẽ hiển thị tại đây.'
              : 'Creator applications matching the selected filter will appear here.'
          }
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
                      <TooltipIconButton
                        variant="primary"
                        size="sm"
                        label={`Approve ${req.stageName}`}
                        tooltip={isVi ? 'Duyệt lên Creator' : 'Approve to Creator'}
                        onClick={() => void handleApprove(req)}
                        isLoading={isPendingAction}
                        icon={<Check className="h-4 w-4" aria-hidden="true" />}
                      />
                      <TooltipIconButton
                        variant="danger"
                        size="sm"
                        tooltipAlign="right"
                        label={`Reject ${req.stageName}`}
                        tooltip={isVi ? 'Từ chối' : 'Reject'}
                        onClick={() => openRejectModal(req)}
                        disabled={isPendingAction}
                        icon={<X className="h-4 w-4" aria-hidden="true" />}
                      />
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
        title={isVi ? 'Từ chối đơn đăng ký Creator' : 'Reject Creator application'}
        description={
          isVi
            ? `Nhập ghi chú tùy chọn giải thích lý do "${rejectTarget?.stageName ?? ''}" chưa được duyệt.`
            : `Provide an optional review note explaining why "${rejectTarget?.stageName ?? ''}" was not approved.`
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRejectTarget(null)}
              disabled={isRejecting}
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              form="admin-reject-request-form"
              variant="danger"
              isLoading={isRejecting}
            >
              {isVi ? 'Xác nhận từ chối' : 'Confirm rejection'}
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
              {isVi ? 'Ghi chú đánh giá' : 'Review note'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn)' : '(optional)'}
              </span>
            </label>
            <textarea
              id="reject-review-note"
              rows={3}
              maxLength={300}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder={
                isVi
                  ? 'VD: Vui lòng đính kèm liên kết tới bản thu âm gốc của bạn.'
                  : 'e.g. Please attach a link to original audio samples.'
              }
              disabled={isRejecting}
              className="mt-1.5 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>
        </form>
      </Modal>
    </section>
  );
}
