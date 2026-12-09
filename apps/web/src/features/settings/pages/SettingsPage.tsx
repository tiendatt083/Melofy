import { LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, notify } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { useOptionalAuth } from '../../auth/index.js';
import { usePlayerActions } from '../../player/index.js';
import { BecomeCreatorCard } from '../components/BecomeCreatorCard.js';
import { DeleteAccountModal } from '../components/DeleteAccountModal.js';
import { ProfileCard } from '../components/ProfileCard.js';
import { ThemeSegmentedControl } from '../components/ThemeSegmentedControl.js';

export function SettingsPage() {
  const authSession = useAuthSession();
  const authContext = useOptionalAuth();
  const playerActions = usePlayerActions();
  const navigate = useNavigate();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const clearOnUnmountRef = useRef(false);
  const authContextRef = useRef(authContext);
  authContextRef.current = authContext;

  useEffect(() => {
    return () => {
      if (clearOnUnmountRef.current) {
        authContextRef.current?.clearLocalSession();
      }
    };
  }, []);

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

  const handleAccountDeleted = () => {
    setIsDeleteOpen(false);
    playerActions.clearQueue();
    clearOnUnmountRef.current = true;
    notify.success('Your account has been permanently deleted.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
          Your Music Space
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="text-sm text-[var(--melofy-muted)]">
          Manage your profile, theme preferences, Creator status, and account security.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-6">
          <ProfileCard user={user} />

          <section
            aria-labelledby="settings-appearance-heading"
            className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
          >
            <h2 id="settings-appearance-heading" className="text-base font-semibold">
              Appearance
            </h2>
            <p className="mt-1 mb-4 text-sm text-[var(--melofy-muted)]">
              Choose your preferred theme. Changes sync to your account and persist offline.
            </p>
            <ThemeSegmentedControl />
          </section>

          <BecomeCreatorCard user={user} />
        </div>

        <aside aria-label="Account security and session controls" className="space-y-6">
          <section
            aria-labelledby="settings-privacy-heading"
            className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--melofy-accent)]"
                aria-hidden="true"
              />
              <div>
                <h2 id="settings-privacy-heading" className="text-base font-semibold">
                  Privacy &amp; account
                </h2>
                <p className="mt-1 text-sm text-[var(--melofy-muted)]">
                  Sessions are secured via HttpOnly cookies and CSRF protection. Signing out clears
                  local playback queue and session tokens.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <Button
                variant="secondary"
                leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void handleSignOut()}
                isLoading={isSigningOut}
                className="justify-start"
              >
                Sign out
              </Button>
            </div>

            <div className="mt-6 rounded-[var(--melofy-radius-sm)] border border-red-500/30 bg-red-500/5 p-4">
              <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">Danger zone</h3>
              <p className="mt-1 text-xs text-[var(--melofy-muted)]">
                Permanently remove your account, personal playlists, liked tracks, and listening
                history.
              </p>
              <div className="mt-3">
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => setIsDeleteOpen(true)}
                >
                  Delete account
                </Button>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <DeleteAccountModal
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onDeleted={handleAccountDeleted}
      />
    </div>
  );
}
