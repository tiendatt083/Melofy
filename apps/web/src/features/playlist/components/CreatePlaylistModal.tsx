import { MELOFY_LIMITS, type PlaylistDetailDto } from '@melofy/shared';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, notify } from '../../../shared/components/index.js';
import { isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { createPlaylist } from '../services/playlistApi.js';
import {
  PlaylistMetadataFields,
  extractPlaylistValidationErrors,
  validatePlaylistMetadataInput,
  type PlaylistMetadataFieldErrors,
} from './PlaylistMetadataFields.js';

export interface CreatePlaylistModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (playlist: PlaylistDetailDto) => void;
}

export function CreatePlaylistModal({ open, onClose, onCreated }: CreatePlaylistModalProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const formId = useId();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PlaylistMetadataFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setFieldErrors({});
      setSubmitError(null);
      setIsSubmitting(false);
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

  const handleClose = () => {
    if (isSubmitting) {
      return;
    }
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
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
    setIsSubmitting(true);

    try {
      const created = await createPlaylist(validation.data, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      setIsSubmitting(false);
      notify.success(`Created playlist "${created.name}".`);
      onCreated(created);
      onClose();
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }

      const apiError = normalizeAxiosError(err);
      setIsSubmitting(false);

      if (apiError.code === 'PLAYLIST_LIMIT_REACHED' || apiError.status === 422) {
        setSubmitError(
          `You have reached the maximum of ${MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER} playlists. Delete an existing playlist before creating another.`,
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
      closeOnBackdrop={!isSubmitting}
      title={isVi ? 'Tạo danh sách phát' : 'Create playlist'}
      description={
        isVi
          ? 'Đặt tên và mô tả tùy chọn cho bộ sưu tập của bạn.'
          : 'Give your collection a name and optional description.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            {isVi ? 'Hủy' : 'Cancel'}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            isLoading={isSubmitting}
            loadingText={isVi ? 'Đang tạo...' : 'Creating...'}
          >
            {isVi ? 'Tạo danh sách phát' : 'Create playlist'}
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
          disabled={isSubmitting}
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
