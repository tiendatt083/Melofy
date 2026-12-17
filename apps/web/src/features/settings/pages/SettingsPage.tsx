import { LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button, Skeleton, notify } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { useOptionalAuth } from '../../auth/index.js';
import { usePlayerActions } from '../../player/index.js';
import { BecomeCreatorCard } from '../components/BecomeCreatorCard.js';
import { LanguageSegmentedControl } from '../components/LanguageSegmentedControl.js';
import { PlaybackAutomixCard } from '../components/PlaybackAutomixCard.js';
import { ProfileCard } from '../components/ProfileCard.js';
import { ThemeSegmentedControl } from '../components/ThemeSegmentedControl.js';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const authSession = useAuthSession();
  const authContext = useOptionalAuth();
  const playerActions = usePlayerActions();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const status = authContext?.status ?? authSession.status;
  const user = authContext?.user ?? authSession.user;

  if (status === 'unknown') {
    return (
      <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading settings">
        <Skeleton className="h-12 w-48" label="Loading settings heading" />
        <Skeleton className="h-32 w-full" label="Loading settings controls" />
      </div>
    );
  }

  const isAuthenticated = status === 'authenticated' && Boolean(user);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      playerActions.clearQueue();
      navigate('/login', { replace: true });
      if (authContext) {
        await authContext.logout();
      }
      notify.success('Signed out cleanly.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          {t('settings.eyebrow')}
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('settings.title')}</h1>
      </header>

      {isAuthenticated && user ? (
        <ProfileCard user={user} onAvatarUpdated={() => authContext?.refreshSession()} />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-labelledby="settings-appearance-heading"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 sm:p-5"
        >
          <h2 id="settings-appearance-heading" className="mb-3 text-base font-semibold">
            {t('settings.appearanceTitle')}
          </h2>
          <ThemeSegmentedControl />
        </section>

        <section
          aria-labelledby="settings-language-heading"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 sm:p-5"
        >
          <h2 id="settings-language-heading" className="mb-3 text-base font-semibold">
            {t('settings.languageTitle')}
          </h2>
          <LanguageSegmentedControl />
        </section>
      </div>

      {isAuthenticated && user ? (
        <>
          <PlaybackAutomixCard />

          <BecomeCreatorCard user={user} />

          <section
            aria-label="Account security and session controls"
            className="flex items-center justify-end rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 sm:p-5"
          >
            <Button
              variant="secondary"
              leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleSignOut()}
              isLoading={isSigningOut}
            >
              {t('settings.signOut')}
            </Button>
          </section>
        </>
      ) : (
        <section
          aria-label={isVi ? 'Đăng nhập tài khoản' : 'Account sign-in'}
          className="flex flex-col gap-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <p className="text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Đăng nhập tài khoản để đồng bộ giao diện, quản lý hồ sơ và mở khóa toàn bộ tính năng.'
              : 'Sign in to your account to sync preferences, manage your profile, and unlock all features.'}
          </p>
          <Button
            type="button"
            variant="primary"
            className="shrink-0"
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/login?returnTo=%2Fsettings')}
          >
            {t('topbar.signIn')}
          </Button>
        </section>
      )}
    </div>
  );
}
