import { DeleteAccountSchema } from '@melofy/shared';
import { AlertTriangle, LogIn } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Modal } from '../../../shared/components/index.js';
import { normalizeAxiosError, type ApiClientError } from '../../../shared/services/index.js';
import { deleteOwnAccount } from '../services/settingsApi.js';

export interface DeleteAccountModalProps {
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteAccountModal({ open, onClose, onDeleted }: DeleteAccountModalProps) {
  const { t } = useTranslation();
  const [confirmText, setConfirmText] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ApiClientError | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmText('');
      setValidationError(null);
      setApiError(null);
      setIsDeleting(false);
    }
  }, [open]);

  const parsedValid = DeleteAccountSchema.safeParse({ confirmText }).success;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = DeleteAccountSchema.safeParse({ confirmText });
    if (!parsed.success) {
      setValidationError('Please type DELETE in all caps to confirm account deletion.');
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsDeleting(true);

    try {
      await deleteOwnAccount(parsed.data.confirmText);
      onDeleted();
    } catch (err) {
      setApiError(normalizeAxiosError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={isDeleting ? () => undefined : onClose}
      closeOnBackdrop={!isDeleting}
      role="alertdialog"
      size="sm"
      title={t('settings.deleteModalTitle')}
      description={t('settings.deleteModalDesc')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isDeleting}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            form="delete-account-form"
            variant="danger"
            disabled={!parsedValid || isDeleting}
            isLoading={isDeleting}
          >
            {t('settings.deleteConfirmButton')}
          </Button>
        </>
      }
    >
      <form id="delete-account-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {apiError ? (
          <div
            role="alert"
            className="space-y-2 rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {apiError.code === 'REAUTH_REQUIRED'
                  ? t('settings.deleteReauthPrompt')
                  : apiError.message}
              </p>
            </div>
            {apiError.code === 'REAUTH_REQUIRED' ? (
              <Link
                to="/login?returnTo=%2Fsettings"
                onClick={onClose}
                className="inline-flex h-8 items-center gap-1.5 rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-accent)] px-3 text-xs font-medium text-[var(--melofy-accent-fg)] transition-opacity hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('settings.deleteSignInAgain')}</span>
              </Link>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="delete-confirm-input" className="block text-sm font-medium">
            {t('settings.deleteTypePrefix')} <span className="font-mono font-semibold">DELETE</span>{' '}
            {t('settings.deleteTypeSuffix')}
          </label>
          <input
            id="delete-confirm-input"
            name="confirmText"
            type="text"
            value={confirmText}
            onChange={(e) => {
              setConfirmText(e.target.value);
              setValidationError(null);
            }}
            placeholder="DELETE"
            autoComplete="off"
            disabled={isDeleting}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? 'delete-confirm-error' : undefined}
            className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
          />
          {validationError ? (
            <p id="delete-confirm-error" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {validationError}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
