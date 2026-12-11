import type { Metadata } from 'next';
import Link from 'next/link';
import { Pager, pageFrom } from '@/components/p1/pager';
import { serverApi, toQuery } from '@/lib/server-api';
import type { Page, ProviderRow } from '../types';
import { ProviderToggle } from './provider-toggle';

export const metadata: Metadata = { title: 'Airlines & hotels', robots: { index: false } };

type Search = { type?: string; search?: string; page?: string };

/** ACC-15: deactivate or reactivate an airline or hotel (hidden from search, cannot be booked). */
export default async function ProvidersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const type = params.type === 'airline' ? 'airline' : 'hotel';
  const page = pageFrom(params.page);
  const search = params.search?.trim().slice(0, 100) || undefined;
  const result = await serverApi<Page<ProviderRow>>('/admin/providers' + toQuery({ type, search, page, limit: 10 }));

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Airlines & hotels</h1>
      <div className="actions-row" style={{ margin: '4px 0 12px' }}>
        <Link className="button button-dark button-small" href={`/admin/providers/new?type=${type}`}>
          Add {type === 'airline' ? 'an airline' : 'a hotel'}
        </Link>
      </div>
      <p className="panel-lead">
        A deactivated provider disappears from search and cannot be booked. Existing confirmed bookings stay valid, and
        its moderators and affected travelers are notified.
      </p>
      <div className="reservation-tabs">
        <Link className={`reservation-tab ${type === 'hotel' ? 'active' : ''}`} href="/admin/providers?type=hotel">
          Hotels
        </Link>
        <Link className={`reservation-tab ${type === 'airline' ? 'active' : ''}`} href="/admin/providers?type=airline">
          Airlines
        </Link>
      </div>
      <form className="filter-bar" method="get">
        <input type="hidden" name="type" value={type} />
        <label className="control-label">
          Search
          <input
            className="text-input"
            name="search"
            placeholder={type === 'airline' ? 'Name or code' : 'Name or city'}
            defaultValue={search}
          />
        </label>
        <button className="button button-dark">Search</button>
      </form>
      {result.data.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{type === 'airline' ? 'Airline' : 'Hotel'}</th>
                <th>{type === 'airline' ? 'Country' : 'Location'}</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((provider) => (
                <tr key={provider.id}>
                  <td>
                    <span className="cell-main">{provider.name}</span>
                    {provider.code && <span className="cell-sub">{provider.code}</span>}
                  </td>
                  <td>{provider.location || '—'}</td>
                  <td>
                    <span className={`status-pill ${provider.active ? 'active' : 'inactive'}`}>
                      {provider.active ? 'active' : 'deactivated'}
                    </span>
                  </td>
                  <td>
                    <ProviderToggle provider={provider} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No {type === 'airline' ? 'airlines' : 'hotels'} found.</div>
      )}
      <Pager basePath="/admin/providers" params={{ type, search }} page={page} limit={10} total={result.total} />
    </>
  );
}
