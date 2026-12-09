'use client';

import { useState } from 'react';
import { useAuth } from '@/components/app-shell';
import { ImageUploader } from '@/components/p4/image-uploader';
import { api, errorMessage } from '@/lib/api';
import type { Hotel } from '@/lib/hotel-types';
import { ROLE } from '@/lib/roles';
import type { StoredImage } from '@/lib/p4';

/** GEN-08. The assigned hotel moderator (or an admin) attaches up to 5 hotel photos. */
export function HotelPhotoEditor({
  hotel,
  onUpdated,
}: {
  hotel: Hotel;
  onUpdated: (hotel: Hotel) => void;
}) {
  const { user } = useAuth();
  const [images, setImages] = useState<StoredImage[]>([]);
  const [error, setError] = useState('');
  const allowed =
    user?.role === ROLE.ADMIN || (user?.role === ROLE.HOTEL_MOD && user.providerId === hotel._id);

  if (!allowed) return null;

  async function change(next: StoredImage[]) {
    const added = next.filter((image) => !images.some((current) => current.id === image.id));
    const removed = images.filter((image) => !next.some((current) => current.id === image.id));
    const photos = [
      ...(hotel.photos ?? []).filter((url) => !removed.some((image) => image.url === url)),
      ...added.map((image) => image.url),
    ].slice(0, 20);
    setError('');
    try {
      const updated = await api<Hotel>(`/hotels/${encodeURIComponent(hotel._id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ photos }),
      });
      setImages([]);
      onUpdated(updated);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <section className="content-section">
      <p className="eyebrow">Hotel photos</p>
      <h2>Add photos</h2>
      <ImageUploader
        purpose="hotel"
        entityId={hotel._id}
        images={images}
        alreadyStored={(hotel.photos ?? []).length}
        onChange={change}
      />
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
    </section>
  );
}
