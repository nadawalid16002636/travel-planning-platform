'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { AppNotification } from '@/lib/p4';

export function NotificationList({ items }: { items: AppNotification[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function markOne(id: string) {
    setError('');
    setBusy(true);
    try {
      await api(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function markAll() {
    setError('');
    setBusy(true);
    try {
      await api('/notifications/read-all', { method: 'PATCH' });
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const unread = items.some((item) => !item.read);

  return (
    <>
      {unread && (
        <button className="button button-outline button-small" disabled={busy} onClick={markAll}>
          Mark all as read
        </button>
      )}
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
      <ul className="notification-list">
        {items.map((item) => (
          <li key={item._id} className={item.read ? 'notification-item' : 'notification-item notification-unread'}>
            <div>
              <strong>{item.title}</strong>
              <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
            </div>
            {!item.read && (
              <button className="button button-outline button-small" disabled={busy} onClick={() => markOne(item._id)}>
                Mark read
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
