
'use client';

import { useState } from 'react';

export default function DeleteRoomButton({
  hotelId,
  roomId,
  everReserved,
}: {
  hotelId: string;
  roomId: string;
  everReserved: boolean;
}) {
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');

  async function handleDelete() {
    if (!window.confirm('Are you sure you want to delete this room?')) {
      return;
    }

    setDeleting(true);
    setMessage('');

    try {
      const response = await fetch(
        `/api/hotels/${hotelId}/rooms/${roomId}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || 'Could not delete room.');
      }

      setMessage('Room deleted successfully. Refreshing...');
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setDeleting(false);
    }
  }

  if (everReserved) {
    return <p>This room has been reserved and cannot be deleted.</p>;
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        style={{ marginTop: '12px' }}
      >
        {deleting ? 'Deleting...' : 'Delete Room'}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}
