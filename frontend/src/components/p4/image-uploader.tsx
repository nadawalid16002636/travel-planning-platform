'use client';

import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { StoredImage, UploadPurpose } from '@/lib/p4';

const LIMITS: Record<UploadPurpose, number> = {
  'airline-logo': 1,
  hotel: 5,
  post: 5,
  activity: 5,
};

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * GEN-08. JPG or PNG, 5 MB, and the purpose limit (5 images, or 1 airline logo).
 * The caller owns the entity id (hotel, airline, post or activity).
 */
export function ImageUploader({
  purpose,
  entityId,
  images,
  onChange,
  alreadyStored = 0,
}: {
  purpose: UploadPurpose;
  entityId: string;
  images: StoredImage[];
  onChange: (images: StoredImage[]) => void;
  /** Images already saved for this record, so the 5-image (or 1-logo) limit stays correct. */
  alreadyStored?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const limit = LIMITS[purpose];
  const used = alreadyStored + images.length;
  const full = used >= limit;

  async function upload(file: File | undefined) {
    if (!file) return;
    setError('');
    if (!entityId) {
      setError('Save the record first, then attach images.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      setError('Only JPG and PNG images are accepted.');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    setBusy(true);
    try {
      const saved = await api<StoredImage>(
        `/uploads?purpose=${encodeURIComponent(purpose)}&entityId=${encodeURIComponent(entityId)}`,
        { method: 'POST', body },
      );
      onChange([...images, saved]);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function remove(image: StoredImage) {
    setError('');
    setBusy(true);
    try {
      await api(`/uploads/${encodeURIComponent(image.id)}`, { method: 'DELETE' });
      onChange(images.filter((item) => item.id !== image.id));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="uploader">
      <div className="uploader-grid">
        {images.map((image) => (
          <figure className="uploader-thumb" key={image.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt="" />
            <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => remove(image)}>
              Remove
            </button>
          </figure>
        ))}
      </div>
      <label className="button button-outline button-small uploader-pick">
        {busy ? 'Uploading…' : full ? 'Image limit reached' : 'Add JPG or PNG'}
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={busy || full || !entityId}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void upload(file);
          }}
        />
      </label>
      <p className="form-note">
        {used} of {limit} · JPG or PNG · 5 MB maximum
      </p>
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
    </div>
  );
}
