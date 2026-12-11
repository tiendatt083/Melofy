import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button.js';
import { Modal } from './Modal.js';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  isConfirming?: boolean;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  isConfirming = false,
  children,
}: ConfirmDialogProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const resolvedConfirmLabel = confirmLabel ?? (isVi ? 'Xác nhận' : 'Confirm');
  const resolvedCancelLabel = cancelLabel ?? (isVi ? 'Hủy' : 'Cancel');
  return (
    <Modal
      open={open}
      onClose={isConfirming ? () => undefined : onClose}
      closeOnBackdrop={!isConfirming}
      role="alertdialog"
      size="sm"
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isConfirming}>
            {resolvedCancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            isLoading={isConfirming}
          >
            {resolvedConfirmLabel}
          </Button>
        </>
      }
    >
      {children ?? null}
    </Modal>
  );
}
