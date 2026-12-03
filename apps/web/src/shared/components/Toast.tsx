import { Toaster, toast } from 'sonner';

export interface MelofyToasterProps {
  theme?: 'light' | 'dark' | 'system';
}

export function MelofyToaster({ theme = 'system' }: MelofyToasterProps) {
  return <Toaster theme={theme} position="bottom-right" richColors closeButton />;
}

export const notify = {
  success: (message: string) => toast.success(message),
  error: (message: string) => toast.error(message),
  info: (message: string) => toast.message(message),
};
