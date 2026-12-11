import type { Metadata } from 'next';
import Link from 'next/link';
import { serverApi } from '@/lib/server-api';
import { formatDate, type AuditEntry, type Page } from './types';

export const metadata: Metadata = { title: 'Admin console', robots: { index: false } };

async function total(path: string) {
  try {
    return (await serverApi<Page<unknown>>(path)).total;
  } catch {
    return null;
  }
}

export default async function AdminOverviewPage() {
  const [travelers, moderators, suspended, bookings, upcoming, reports, audit] = await Promise.all([
    total('/admin/accounts?role=user&limit=1'),
    Promise.all([
      total('/admin/accounts?role=airline_moderator&limit=1'),
      total('/admin/accounts?role=hotel_moderator&limit=1'),
    ]).then(([a, h]) => (a ?? 0) + (h ?? 0)),
    total('/admin/accounts?status=suspended&limit=1'),
    total('/admin/bookings?limit=1'),
    total('/admin/bookings?status=confirmed&limit=1'),
    total('/admin/reports?status=open&limit=1'),
    serverApi<Page<AuditEntry>>('/admin/audit-logs?limit=5').catch(() => null),
  ]);

  const stats = [
    { label: 'Travelers', value: travelers, href: '/admin/accounts?role=user' },
    { label: 'Moderators', value: moderators, href: '/admin/accounts?role=hotel_moderator' },
    { label: 'Suspended accounts', value: suspended, href: '/admin/accounts?status=suspended' },
    { label: 'Bookings', value: bookings, href: '/admin/bookings' },
    { label: 'Confirmed bookings', value: upcoming, href: '/admin/bookings?status=confirmed' },
    { label: 'Open reports', value: reports, href: '/admin/reports' },
  ];

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Platform overview</h1>
      <div className="stat-grid">
        {stats.map((stat) => (
          <Link key={stat.label} className="stat-card" href={stat.href}>
            <strong>{stat.value ?? '—'}</strong>
            <span>{stat.label}</span>
          </Link>
        ))}
      </div>
      <section className="panel">
        <h2>Latest admin and moderator actions</h2>
        <p className="panel-lead">
          From the audit log. <Link href="/admin/audit-logs">See all</Link>
        </p>
        {audit?.data.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                {audit.data.map((entry) => (
                  <tr key={entry._id}>
                    <td className="cell-main">{entry.action.replace(/_/g, ' ').toLowerCase()}</td>
                    <td>
                      {entry.targetType} <span className="mono">{entry.targetId}</span>
                    </td>
                    <td>{formatDate(entry.createdAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No actions recorded yet.</div>
        )}
      </section>
    </>
  );
}
