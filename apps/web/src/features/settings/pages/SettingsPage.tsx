import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button, notify } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { useOptionalAuth } from '../../auth/index.js';
import { usePlayerActions } from '../../player/index.js';
import { BecomeCreatorCard } from '../components/BecomeCreatorCard.js';
import { LanguageSegmentedControl } from '../components/LanguageSegmentedControl.js';
import { PlaybackAutomixCard } from '../components/PlaybackAutomixCard.js';
import { ProfileCard } from '../components/ProfileCard.js';
import { ThemeSegmentedControl } from '../components/ThemeSegmentedControl.js';

export function SettingsPage() {
  const { t } = useTranslation();
  const authSession = useAuthSession();
  const authContext = useOptionalAuth();
  const playerActions = usePlayerActions();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const user = authContext?.user ?? authSession.user;

  if (!user) {
    return null;
  }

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
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          {t('settings.eyebrow')}
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('settings.title')}</h1>
        <p className="text-sm text-[var(--melofy-muted)]">{t('settings.subtitle')}</p>
      </header>

      <ProfileCard user={user} onAvatarUpdated={() => authContext?.refreshSession()} />

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="settings-appearance-heading"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
        >
          <h2 id="settings-appearance-heading" className="text-base font-semibold">
            {t('settings.appearanceTitle')}
          </h2>
          <p className="mt-1 mb-4 text-sm text-[var(--melofy-muted)]">
            {t('settings.appearanceDesc')}
          </p>
          <ThemeSegmentedControl />
        </section>

        <section
          aria-labelledby="settings-language-heading"
          className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
        >
          <h2 id="settings-language-heading" className="text-base font-semibold">
            {t('settings.languageTitle')}
          </h2>
          <p className="mt-1 mb-4 text-sm text-[var(--melofy-muted)]">
            {t('settings.languageDesc')}
          </p>
          <LanguageSegmentedControl />
        </section>
      </div>

      <PlaybackAutomixCard />

      <BecomeCreatorCard user={user} />

      <section
        aria-label="Account security and session controls"
        className="flex items-center justify-end rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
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
    </div>
  );
}
