import type { Metadata } from 'next';
import { Pager, pageFrom } from '@/components/p1/pager';
import { serverApi, toQuery } from '@/lib/server-api';
import type { PageResult } from '@/lib/hotel-types';
import type { ContentReport } from '@/lib/p4';
import { formatDate } from '../types';
import { DirectModeration, ReportActions } from './report-actions';

export const metadata: Metadata = { title: 'Reported content', robots: { index: false } };

const STATUSES = ['open', 'dismissed', 'hidden', 'deleted'] as const;

/** GEN-10. Open reports, then dismiss, hide or delete. */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number]) ? params.status! : 'open';
  const page = pageFrom(params.page);
  const result = await serverApi<PageResult<ContentReport>>('/admin/reports' + toQuery({ status, page, limit: 10 }));

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Reported content</h1>
      <form className="filter-bar" method="get">
        <label className="control-label">
          Status
          <select className="select-input" name="status" defaultValue={status}>
            {STATUSES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <button className="button button-dark button-small" type="submit">Show</button>
      </form>
      {result.data.length === 0 ? (
        <div className="empty-state">No {status} reports.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Content</th>
                <th>Reason</th>
                <th>When</th>
                {status === 'open' && <th>Resolve</th>}
              </tr>
            </thead>
            <tbody>
              {result.data.map((report) => (
                <tr key={report._id}>
                  <td className="cell-main">
                    {report.targetType}
                    <div className="mono">{report.targetId}</div>
                  </td>
                  <td>{report.reason}</td>
                  <td>{formatDate(report.createdAt, true)}</td>
                  {status === 'open' && (
                    <td>
                      <ReportActions id={report._id} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager basePath="/admin/reports" params={{ status }} page={result.page} limit={result.limit} total={result.total} />
      <DirectModeration />
    </>
  );
}
