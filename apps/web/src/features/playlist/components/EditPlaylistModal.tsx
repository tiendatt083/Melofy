import type { PlaylistDetailDto } from '@melofy/shared';
import { RefreshCw } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, notify } from '../../../shared/components/index.js';
import { isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { updatePlaylist } from '../services/playlistApi.js';
import {
  PlaylistMetadataFields,
  extractPlaylistValidationErrors,
  validatePlaylistMetadataInput,
  type PlaylistMetadataFieldErrors,
} from './PlaylistMetadataFields.js';

export interface EditPlaylistModalProps {
  open: boolean;
  playlist: PlaylistDetailDto;
  onClose: () => void;
  onUpdated: (playlist: PlaylistDetailDto) => void;
  onRefreshPlaylist: () => Promise<PlaylistDetailDto | null>;
}

export function EditPlaylistModal({
  open,
  playlist,
  onClose,
  onUpdated,
  onRefreshPlaylist,
}: EditPlaylistModalProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const formId = useId();
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description ?? '');
  const [fieldErrors, setFieldErrors] = useState<PlaylistMetadataFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hasVersionConflict, setHasVersionConflict] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const submitControllerRef = useRef<AbortController | null>(null);

  const latestPlaylistRef = useRef(playlist);
  latestPlaylistRef.current = playlist;

  useEffect(() => {
    if (open) {
      setName(latestPlaylistRef.current.name);
      setDescription(latestPlaylistRef.current.description ?? '');
      setFieldErrors({});
      setSubmitError(null);
      setHasVersionConflict(false);
      setIsSubmitting(false);
      setIsRefreshing(false);
    } else if (submitControllerRef.current) {
      submitControllerRef.current.abort();
      submitControllerRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (submitControllerRef.current) {
        submitControllerRef.current.abort();
        submitControllerRef.current = null;
      }
    };
  }, []);

  const isBusy = isSubmitting || isRefreshing;

  const handleClose = () => {
    if (isBusy) {
      return;
    }
    onClose();
  };

  const handleRefresh = async () => {
    if (isBusy) {
      return;
    }
    setIsRefreshing(true);
    const refreshed = await onRefreshPlaylist();
    setIsRefreshing(false);
    if (refreshed) {
      setName(refreshed.name);
      setDescription(refreshed.description ?? '');
      setFieldErrors({});
      setSubmitError(null);
      setHasVersionConflict(false);
      notify.info('Playlist refreshed to latest version.');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    const validation = validatePlaylistMetadataInput(name, description);
    if (!validation.ok) {
      setFieldErrors(validation.errors);
      setSubmitError(null);
      return;
    }

    if (submitControllerRef.current) {
      submitControllerRef.current.abort();
    }
    const controller = new AbortController();
    submitControllerRef.current = controller;

    setFieldErrors({});
    setSubmitError(null);
    setHasVersionConflict(false);
    setIsSubmitting(true);

    try {
      const updated = await updatePlaylist(
        playlist.id,
        {
          name: validation.data.name,
          description: validation.data.description,
          version: playlist.version,
        },
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }
      setIsSubmitting(false);
      notify.success(`Updated playlist "${updated.name}".`);
      onUpdated(updated);
      onClose();
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }

      const apiError = normalizeAxiosError(err);
      setIsSubmitting(false);

      if (apiError.status === 409 || apiError.code === 'VERSION_CONFLICT') {
        setHasVersionConflict(true);
        setSubmitError(
          'This playlist was updated elsewhere. Refresh to load the latest version before saving.',
        );
        return;
      }

      if (apiError.status === 400 || apiError.code === 'VALIDATION_ERROR') {
        const extracted = extractPlaylistValidationErrors(apiError);
        setFieldErrors(extracted.fieldErrors);
        setSubmitError(extracted.message);
        return;
      }

      setSubmitError(apiError.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closeOnBackdrop={!isBusy}
      title={isVi ? 'Chỉnh sửa danh sách phát' : 'Edit playlist details'}
      description={
        isVi
          ? 'Cập nhật tên hoặc mô tả danh sách phát.'
          : 'Update the playlist name or description.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isBusy}>
            {isVi ? 'Hủy' : 'Cancel'}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            disabled={isRefreshing || hasVersionConflict}
            isLoading={isSubmitting}
            loadingText={isVi ? 'Đang lưu...' : 'Saving...'}
          >
            {isVi ? 'Lưu thay đổi' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="space-y-4"
      >
        <PlaylistMetadataFields
          name={name}
          description={description}
          fieldErrors={fieldErrors}
          submitError={submitError}
          submitErrorAction={
            hasVersionConflict ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleRefresh()}
                isLoading={isRefreshing}
                loadingText={isVi ? 'Đang làm mới...' : 'Refreshing...'}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {isVi ? 'Làm mới danh sách phát' : 'Refresh playlist'}
              </Button>
            ) : undefined
          }
          disabled={isBusy}
          onNameChange={(value) => {
            setName(value);
            if (fieldErrors.name) {
              setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }
          }}
          onDescriptionChange={(value) => {
            setDescription(value);
            if (fieldErrors.description) {
              setFieldErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
        />
      </form>
    </Modal>
  );
}
