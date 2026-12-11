'use client';

import { useState } from 'react';
import { ImageUploader } from '@/components/p4/image-uploader';
import type { StoredImage, UploadPurpose } from '@/lib/p4';

/**
 * GEN-08: airline logo (1) or hotel photos (up to 5), uploaded as JPG/PNG files (5 MB max) through
 * POST /api/uploads and saved on the airline/hotel as URLs. Existing URLs can be removed; new files
 * are added with P4's ImageUploader. The parent saves `urls` with its PATCH.
 */
export function ProviderImages({
  purpose,
  entityId,
  urls,
  onChange,
}: {
  purpose: Extract<UploadPurpose, 'airline-logo' | 'hotel'>;
  entityId: string;
  urls: string[];
  onChange: (urls: string[]) => void;
}) {
  const [uploaded, setUploaded] = useState<StoredImage[]>([]);
  const existing = urls.filter((url) => !uploaded.some((image) => image.url === url));

  return (
    <div className="stack" style={{ gap: 8 }}>
      {existing.length > 0 && (
        <div className="uploader-grid">
          {existing.map((url) => (
            <figure className="uploader-thumb" key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" />
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => onChange(urls.filter((item) => item !== url))}
              >
                Remove
              </button>
            </figure>
          ))}
        </div>
      )}
      <ImageUploader
        purpose={purpose}
        entityId={entityId}
        images={uploaded}
        alreadyStored={existing.length}
        onChange={(next) => {
          setUploaded(next);
          onChange([...existing, ...next.map((image) => image.url)]);
        }}
      />
    </div>
  );
}
