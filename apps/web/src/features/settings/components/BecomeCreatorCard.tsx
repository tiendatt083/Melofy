import { CreatorRequestCreateSchema, type AuthMeDto } from '@melofy/shared';
import { Clock, ExternalLink, Mic2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Skeleton, notify } from '../../../shared/components/index.js';
import { useCreatorRequest } from '../hooks/useCreatorRequest.js';

const STAGE_NAME_MAX_LENGTH = 80;
const BIO_MAX_LENGTH = 500;
const PORTFOLIO_URL_MAX_LENGTH = 500;

export interface BecomeCreatorCardProps {
  user: AuthMeDto;
}

interface FormFieldErrors {
  stageName?: string;
  bio?: string;
  portfolioUrl?: string;
}

function formatDate(isoString: string | null | undefined): string | null {
  if (!isoString) {
    return null;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function BecomeCreatorCard({ user }: BecomeCreatorCardProps) {
  const isUserRole = user.role === 'USER';
  const { request, isLoading, error, isSubmitting, submitError, refetch, submit } =
    useCreatorRequest({
      enabled: isUserRole,
    });

  const [stageName, setStageName] = useState('');
  const [bio, setBio] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

  if (!isUserRole) {
    return (
      <section
        aria-labelledby="settings-creator-heading"
        className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="settings-creator-heading" className="text-base font-semibold">
              Creator Studio
            </h2>
            <p className="mt-1 text-sm text-[var(--melofy-muted)]">
              Publish albums, upload self-hosted audio tracks, and monitor play counts.
            </p>
          </div>
          <Badge tone="accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Creator enabled</span>
          </Badge>
        </div>

        <div className="mt-4">
          <Link
            to="/studio"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-accent)] px-4 text-sm font-medium text-[var(--melofy-accent-fg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--melofy-bg)]"
          >
            <Mic2 className="h-4 w-4" aria-hidden="true" />
            <span>Open Creator Studio</span>
          </Link>
        </div>
      </section>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const candidate = {
      stageName: stageName.trim(),
      bio: bio.trim(),
      ...(portfolioUrl.trim().length > 0 ? { portfolioUrl: portfolioUrl.trim() } : {}),
    };

    const parsed = CreatorRequestCreateSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: FormFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'stageName' && !nextErrors.stageName) {
          nextErrors.stageName =
            issue.code === 'too_small'
              ? 'Stage name must be at least 2 characters.'
              : issue.message;
        } else if (key === 'bio' && !nextErrors.bio) {
          nextErrors.bio =
            issue.code === 'too_small' ? 'Bio must be at least 10 characters.' : issue.message;
        } else if (key === 'portfolioUrl' && !nextErrors.portfolioUrl) {
          nextErrors.portfolioUrl = 'Portfolio URL must be a valid https:// URL.';
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    const created = await submit(parsed.data);
    if (created) {
      notify.success('Creator application submitted for Admin review.');
    }
  };

  const submittedDate = formatDate(request?.createdAt);
  const reviewedDate = request?.status === 'REJECTED' ? formatDate(request.updatedAt) : null;

  return (
    <section
      aria-labelledby="settings-creator-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="settings-creator-heading" className="text-base font-semibold">
            Become a Creator
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            Apply to create an Artist profile, publish Albums, and upload self-hosted tracks.
          </p>
        </div>
        {request?.status === 'PENDING' ? (
          <Badge tone="demo">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Application under Admin review</span>
          </Badge>
        ) : null}
      </div>

      {isLoading ? (
        <div
          className="mt-4 space-y-3"
          role="status"
          aria-busy="true"
          aria-label="Loading Creator status"
        >
          <Skeleton className="h-5 w-48" label="Loading application status" />
          <Skeleton className="h-20 w-full" label="Loading application details" />
        </div>
      ) : null}

      {!isLoading && error ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--melofy-radius-sm)] border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400"
        >
          <span>{error.message}</span>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={refetch}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {!isLoading && !error && request?.status === 'PENDING' ? (
        <div className="mt-4 space-y-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--melofy-text)]">
              Submitted stage name: <span className="font-semibold">{request.stageName}</span>
            </p>
            {submittedDate ? (
              <span className="text-xs text-[var(--melofy-muted)]">Submitted {submittedDate}</span>
            ) : null}
          </div>
          <p className="text-sm text-[var(--melofy-muted)]">{request.bio}</p>
          {request.portfolioUrl ? (
            <a
              href={request.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--melofy-accent)] hover:underline"
            >
              <span>{request.portfolioUrl}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
          <p className="text-xs text-[var(--melofy-muted)]">
            Your application is pending Admin review. You cannot submit a duplicate application
            while this request is open.
          </p>
        </div>
      ) : null}

      {!isLoading && !error && (!request || request.status === 'REJECTED') ? (
        <div className="mt-4 space-y-4">
          {request?.status === 'REJECTED' ? (
            <div
              role="status"
              className="rounded-[var(--melofy-radius-sm)] border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm"
            >
              <div className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-300">
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Previous application was not approved</span>
              </div>
              {request.reviewNote ? (
                <p className="mt-1 text-xs text-[var(--melofy-text)]">
                  Reviewer note: {request.reviewNote}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-[var(--melofy-muted)]">
                {reviewedDate ? `Reviewed on ${reviewedDate}. ` : ''}
                You may update your details below and submit a new application.
              </p>
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            {submitError ? (
              <p
                role="alert"
                className="rounded-[var(--melofy-radius-sm)] border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
              >
                {submitError.message}
              </p>
            ) : null}

            <div>
              <label htmlFor="creator-stage-name" className="block text-sm font-medium">
                Stage name
              </label>
              <input
                id="creator-stage-name"
                name="stageName"
                type="text"
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                maxLength={STAGE_NAME_MAX_LENGTH}
                placeholder="e.g. Midnight Signal"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.stageName)}
                aria-describedby={fieldErrors.stageName ? 'creator-stage-name-error' : undefined}
                className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              />
              {fieldErrors.stageName ? (
                <p
                  id="creator-stage-name-error"
                  className="mt-1 text-xs text-red-600 dark:text-red-400"
                >
                  {fieldErrors.stageName}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="creator-bio" className="block text-sm font-medium">
                Bio &amp; musical focus
              </label>
              <textarea
                id="creator-bio"
                name="bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={BIO_MAX_LENGTH}
                placeholder="Tell Admins what original or royalty-free music you plan to publish (min 10 characters)."
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.bio)}
                aria-describedby={fieldErrors.bio ? 'creator-bio-error' : undefined}
                className="mt-1.5 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              />
              {fieldErrors.bio ? (
                <p id="creator-bio-error" className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.bio}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="creator-portfolio-url" className="block text-sm font-medium">
                Portfolio URL{' '}
                <span className="text-xs font-normal text-[var(--melofy-muted)]">(optional)</span>
              </label>
              <input
                id="creator-portfolio-url"
                name="portfolioUrl"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                maxLength={PORTFOLIO_URL_MAX_LENGTH}
                placeholder="https://example.com/artist"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.portfolioUrl)}
                aria-describedby={fieldErrors.portfolioUrl ? 'creator-portfolio-error' : undefined}
                className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              />
              {fieldErrors.portfolioUrl ? (
                <p
                  id="creator-portfolio-error"
                  className="mt-1 text-xs text-red-600 dark:text-red-400"
                >
                  {fieldErrors.portfolioUrl}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end">
              <Button type="submit" isLoading={isSubmitting}>
                Submit Creator application
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
