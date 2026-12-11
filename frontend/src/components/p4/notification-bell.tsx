'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/app-shell';
import { api } from '@/lib/api';

/** GEN-01. Unread count in the header; the list lives at /notifications. */
export function NotificationBell() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = () => {
      api<{ count: number }>('/notifications/unread-count')
        .then((result) => {
          if (active) setCount(result.count);
        })
        .catch(() => {
          if (active) setCount(0);
        });
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  if (!user) return null;

  return (
    <Link className="notification-bell" href="/notifications" aria-label={count ? `${count} unread notifications` : 'Notifications'}>
      <span aria-hidden>Notifications</span>
      {count > 0 && <span className="notification-count">{count > 9 ? '9+' : count}</span>}
    </Link>
  );
}
