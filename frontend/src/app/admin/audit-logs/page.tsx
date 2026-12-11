import type { Metadata } from 'next';
import { Pager, pageFrom } from '@/components/p1/pager';
import { serverApi, toQuery } from '@/lib/server-api';
import { formatDate, type AuditEntry, type Page } from '../types';

export const metadata: Metadata = { title: 'Audit log', robots: { index: false } };

/** GEN-07: every important admin and moderator action, newest first. */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageFrom((await searchParams).page);
  const result = await serverApi<Page<AuditEntry>>('/admin/audit-logs' + toQuery({ page, limit: 10 }));

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Audit log</h1>
      <p className="panel-lead">Read-only record of administrator and moderator actions.</p>
      {result.data.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Target</th>
                <th>Done by</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((entry) => (
                <tr key={entry._id}>
                  <td>{formatDate(entry.createdAt, true)}</td>
                  <td className="cell-main">{entry.action.replace(/_/g, ' ').toLowerCase()}</td>
                  <td>
                    {entry.targetType}
                    <span className="cell-sub mono">{entry.targetId}</span>
                  </td>
                  <td className="mono">{String(entry.actorId)}</td>
                  <td className="mono">
                    {entry.meta && Object.keys(entry.meta).length
                      ? Object.entries(entry.meta)
                          .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`)
                          .join(' · ')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No actions recorded yet.</div>
      )}
      <Pager basePath="/admin/audit-logs" params={{}} page={page} limit={10} total={result.total} />
    </>
  );
}
