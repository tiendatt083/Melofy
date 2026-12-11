import type { AuthProvidersDto } from '@melofy/shared';
import { sanitizeReturnTo } from '@melofy/shared';
import { ArrowRight, AudioLines, LogOut, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Skeleton } from '../../../shared/components/index.js';
import { isProductionBundle } from '../../../shared/config/env.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { useOptionalAuth } from '../context/AuthContext.js';
import { buildOAuthStartUrl, getAuthProviders, type DevDemoUserSlot } from '../services/authApi.js';
import { getGuestDemoTarget } from '../types/auth.types.js';

function GoogleMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold leading-none"
    >
      G
    </span>
  );
}

/**
 * Login page matching `mockups/12-login.png`:
 * - Server-driven Google provider availability (never fabricated)
 * - Optional local/test-only Dev Demo sign-in when `devDemoAuthEnabled` is true
 * - Guest browse navigation + strict `returnTo` open-redirect sanitization
 */
export function LoginPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const session = useAuthSession();
  const auth = useOptionalAuth();

  const [fallbackProviders, setFallbackProviders] = useState<AuthProvidersDto | null>(null);
  const [fallbackLoading, setFallbackLoading] = useState(auth === null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (auth !== null) {
      return;
    }
    const controller = new AbortController();
    setFallbackLoading(true);
    void getAuthProviders(controller.signal)
      .then((data) => {
        setFallbackProviders(data);
      })
      .catch(() => {
        setFallbackProviders({
          googleEnabled: false,
          devDemoAuthEnabled: false,
        });
      })
      .finally(() => {
        setFallbackLoading(false);
      });
    return () => controller.abort();
  }, [auth]);

  const providers = auth ? auth.providers : fallbackProviders;
  const providersLoading = auth ? auth.providersLoading : fallbackLoading;
  const isMutating = auth ? auth.isMutating : false;

  const rawReturnTo = searchParams.get('returnTo');
  const safeReturnTo = sanitizeReturnTo(rawReturnTo);
  const guestTarget = getGuestDemoTarget(rawReturnTo);
  const wasReturnToSanitized = Boolean(rawReturnTo && rawReturnTo !== safeReturnTo);

  const googleEnabled = Boolean(providers?.googleEnabled);
  const showDevDemoButton = Boolean(providers?.devDemoAuthEnabled && !isProductionBundle());

  const handleDevDemoLogin = async (slot: DevDemoUserSlot = 'primary') => {
    if (!auth) {
      return;
    }
    setSubmitError(null);
    try {
      await auth.signInDevDemo(slot);
      const defaultTarget = slot === 'creator' ? '/studio' : '/';
      const destination = rawReturnTo ? safeReturnTo : defaultTarget;
      navigate(destination, { replace: true });
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setSubmitError(normalized.message);
    }
  };

  const handleSignOut = async () => {
    if (!auth) {
      return;
    }
    setSubmitError(null);
    await auth.logout();
  };

  if (session.status === 'authenticated' && session.user) {
    return (
      <section className="space-y-6 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
            <AudioLines className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">melofy.</span>
          <Badge tone="demo">Signed in</Badge>
        </div>

        <div>
          <h2 className="text-2xl font-bold">{t('login.title')}</h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {t('login.subtitleSignedIn')}{' '}
            <strong className="text-[var(--melofy-text)]">{session.user.displayName}</strong>.
          </p>
        </div>

        <div className="space-y-3">
          <Link
            to={safeReturnTo}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
          >
            <span>Continue to Melofy</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          {auth && (
            <Button
              variant="secondary"
              size="md"
              className="w-full"
              isLoading={isMutating}
              onClick={() => void handleSignOut()}
              leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
            >
              {t('settings.signOut')}
            </Button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:p-7">
      <div className="hidden items-center gap-2.5 lg:flex">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
          <AudioLines className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-lg font-semibold tracking-tight">melofy.</span>
      </div>

      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('login.title')}</h2>
        <p className="mt-1 text-sm text-[var(--melofy-muted)]">{t('login.subtitleSignIn')}</p>
      </div>

      {wasReturnToSanitized && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-3.5 py-2.5 text-xs text-[var(--melofy-muted)]"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--melofy-accent)]"
            aria-hidden="true"
          />
          <span>
            External redirect target was blocked for safety. Returning home after sign-in.
          </span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-danger)]/40 bg-[var(--melofy-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--melofy-text)]"
        >
          {submitError}
        </div>
      )}

      <div className="space-y-3" data-return-to={safeReturnTo}>
        {providersLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading sign-in providers"
            className="space-y-3"
          >
            <Skeleton
              className="h-11 w-full rounded-[var(--melofy-radius-sm)]"
              label="Loading Google sign-in"
            />
          </div>
        ) : (
          <>
            <div>
              {googleEnabled ? (
                <a
                  href={buildOAuthStartUrl('google', safeReturnTo)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
                >
                  <GoogleMark />
                  <span>{t('login.continueGoogle')}</span>
                </a>
              ) : (
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  disabled
                  title="Google OAuth is disabled or not configured on the server"
                  leftIcon={<GoogleMark />}
                >
                  {t('login.continueGoogle')}
                </Button>
              )}
              {!googleEnabled && (
                <p className="mt-1 text-[11px] text-[var(--melofy-muted)]">
                  {t('login.googleDisabledHint')}
                </p>
              )}
            </div>

            {showDevDemoButton && auth && (
              <div className="space-y-2">
                <Button
                  variant="primary"
                  size="md"
                  className="w-full"
                  isLoading={isMutating}
                  onClick={() => void handleDevDemoLogin('primary')}
                >
                  {t('login.continueDemo')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  disabled={isMutating}
                  onClick={() => void handleDevDemoLogin('creator')}
                >
                  {t('login.demoCreator')}
                </Button>
              </div>
            )}
          </>
        )}

        <Link
          to={guestTarget}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
        >
          <span>{t('login.continueGuest')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-3.5 text-xs leading-relaxed text-[var(--melofy-muted)]">
        {t('login.guestNote')}
      </div>
    </section>
  );
}
