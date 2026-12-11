import { sanitizeReturnTo } from '@melofy/shared';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Badge } from '../../../shared/components/index.js';
import { useOptionalAuth } from '../context/AuthContext.js';
import { getSanitizedOAuthError, stripSensitiveQueryParams } from '../types/auth.types.js';

type ResultStage = 'verifying' | 'verified' | 'error';

/**
 * Handles OAuth callback redirect landing (`/auth/result`):
 * - Never reads or persists tokens from query string or web storage
 * - Strips unexpected token-like params if present in browser history
 * - Sanitizes `returnTo` and allowlists OAuth error codes
 * - Refreshes server session cookie via `GET /auth/me` before navigating onward
 */
export function OAuthResultPage() {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useOptionalAuth();

  const statusParam = searchParams.get('status');
  const codeParam = searchParams.get('code');
  const safeReturnTo = sanitizeReturnTo(searchParams.get('returnTo'));

  const [stage, setStage] = useState<ResultStage>(
    statusParam === 'success' ? 'verifying' : 'error',
  );
  const [errorCode, setErrorCode] = useState<string | null>(
    statusParam === 'success' ? null : codeParam,
  );

  // Defensive scrub: strip unexpected token-like query params if any upstream appended them
  useEffect(() => {
    const cleanedSearch = stripSensitiveQueryParams(location.search);
    if (cleanedSearch !== null) {
      navigate(`${location.pathname}${cleanedSearch}`, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    if (statusParam !== 'success') {
      setStage('error');
      setErrorCode(codeParam);
      return;
    }

    let cancelled = false;

    const verifyAndProceed = async () => {
      setStage('verifying');
      if (!auth) {
        if (!cancelled) {
          setStage('error');
          setErrorCode('SERVICE_UNAVAILABLE');
        }
        return;
      }

      const me = await auth.refreshSession();
      if (cancelled) {
        return;
      }

      if (me) {
        setStage('verified');
        navigate(safeReturnTo, { replace: true });
      } else {
        setStage('error');
        setErrorCode('OAUTH_STATE_INVALID');
      }
    };

    void verifyAndProceed();
    return () => {
      cancelled = true;
    };
  }, [auth, codeParam, navigate, safeReturnTo, statusParam]);

  if (stage === 'verifying') {
    return (
      <section
        role="status"
        aria-busy="true"
        className="space-y-4 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6"
      >
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-[var(--melofy-accent)]"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold">
            {isVi ? 'Đang hoàn tất đăng nhập…' : 'Completing sign-in…'}
          </h2>
        </div>
        <p className="text-sm text-[var(--melofy-muted)]">
          {isVi
            ? 'Đang xác minh phiên đăng nhập an toàn với máy chủ Melofy.'
            : 'Confirming your session securely with the Melofy server.'}
        </p>
      </section>
    );
  }

  if (stage === 'verified') {
    const providerLabel = 'Google';
    const actionLabel = isVi ? 'Đã đăng nhập' : 'Signed in';

    return (
      <section className="space-y-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            <h2 className="text-xl font-bold">{actionLabel}</h2>
          </div>
          <Badge tone="demo">{providerLabel}</Badge>
        </div>

        <p className="text-sm text-[var(--melofy-muted)]">
          {isVi
            ? 'Phiên đăng nhập của bạn đã kích hoạt. Đang chuyển hướng bạn tới trang đích.'
            : 'Your session is active. Redirecting you to your destination.'}
        </p>

        <Link
          to={safeReturnTo}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
        >
          <span>{isVi ? 'Tiếp tục' : 'Continue'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const sanitizedError = getSanitizedOAuthError(errorCode);

  return (
    <section
      role="alert"
      className="space-y-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--melofy-danger)]"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="text-xl font-bold">{sanitizedError.title}</h2>
          <p className="text-sm text-[var(--melofy-muted)]">{sanitizedError.description}</p>
          <p className="pt-1 font-mono text-xs text-[var(--melofy-muted)]">
            {isVi ? 'Mã' : 'Code'}: {sanitizedError.code}
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        <Link
          to={`/login?returnTo=${encodeURIComponent(safeReturnTo)}`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
        >
          {isVi ? 'Quay lại đăng nhập' : 'Back to sign in'}
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
        >
          {isVi ? 'Tiếp tục ở Chế độ Demo' : 'Continue in Demo Mode'}
        </Link>
      </div>
    </section>
  );
}
