'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';
import type { Itinerary } from '@/lib/itinerary-types';
import { ROLE } from '@/lib/roles';

/** ITN-21: clone into an independent private copy that keeps attribution to the author. */
export function CloneButton({ id }: { id: string }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  if (loading) return null;
  if (!user) {
    return (
      <Link className="button button-dark" href={`/login?next=${encodeURIComponent(`/itineraries/public/${id}`)}`}>
        Sign in to clone this trip
      </Link>
    );
  }
  if (user.role !== ROLE.USER) return null;

  return (
    <div className="itn-clone">
      <button
        className="button button-dark"
        disabled={working}
        onClick={async () => {
          setWorking(true);
          setError('');
          try {
            const copy = await api<Itinerary>(`/itineraries/public/${id}/clone`, { method: 'POST' });
            router.push(`/itineraries/${copy._id}`);
          } catch (cause) {
            setError(errorMessage(cause));
            setWorking(false);
          }
        }}
      >
        {working ? 'Cloning…' : 'Clone to my itineraries'}
      </button>
      <p className="form-note">You get a private copy you can change freely.</p>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
