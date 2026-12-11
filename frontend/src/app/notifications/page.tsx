import type { Metadata } from 'next';
import Link from 'next/link';
import { Pager, pageFrom } from '@/components/p1/pager';
import { requireUser, serverApi, toQuery } from '@/lib/server-api';
import type { PageResult } from '@/lib/hotel-types';
import type { AppNotification } from '@/lib/p4';
import { NotificationList } from './notification-list';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };

/** GEN-01. Unread count, list, and mark as read. */
export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; unread?: string }>;
}) {
  const params = await searchParams;
  await requireUser('/notifications' + (params.unread === 'true' ? '?unread=true' : ''));
  const page = pageFrom(params.page);
  const unread = params.unread === 'true';
  const result = await serverApi<PageResult<AppNotification>>(
    '/notifications' + toQuery({ page, limit: 10, unread: unread ? 'true' : undefined }),
  );

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Account</p>
      <h1 className="page-heading">Notifications</h1>
      <div className="actions-row">
        <Link className={unread ? 'button button-outline button-small' : 'button button-dark button-small'} href="/notifications">
          All
        </Link>
        <Link className={unread ? 'button button-dark button-small' : 'button button-outline button-small'} href="/notifications?unread=true">
          Unread
        </Link>
      </div>
      {result.data.length === 0 ? (
        <div className="empty-state">{unread ? 'No unread notifications.' : 'No notifications yet.'}</div>
      ) : (
        <NotificationList items={result.data} />
      )}
      <Pager basePath="/notifications" params={{ unread: unread ? 'true' : undefined }} page={result.page} limit={result.limit} total={result.total} />
    </main>
  );
}
