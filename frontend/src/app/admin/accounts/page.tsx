import type { Metadata } from 'next';
import { Pager, pageFrom } from '@/components/p1/pager';
import { ROLE_LABEL } from '@/lib/roles';
import { serverApi, toQuery } from '@/lib/server-api';
import { formatDate, type Account, type Page } from '../types';
import { AccountActions } from './account-actions';

export const metadata: Metadata = { title: 'Accounts', robots: { index: false } };

type Search = { role?: string; status?: string; search?: string; page?: string };

/** ACC-14: list and search accounts; ACC-15/16 suspend and reactivate; ACC-07a admin password reset. */
export default async function AccountsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const filters = {
    role: params.role && params.role in ROLE_LABEL ? params.role : undefined,
    status: ['active', 'suspended', 'deactivated'].includes(params.status ?? '') ? params.status : undefined,
    search: params.search?.trim().slice(0, 100) || undefined,
  };
  const result = await serverApi<Page<Account>>('/admin/accounts' + toQuery({ ...filters, page, limit: 10 }));

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Accounts</h1>
      <form className="filter-bar" method="get">
        <label className="control-label">
          Search
          <input className="text-input" name="search" placeholder="Name or email" defaultValue={filters.search} />
        </label>
        <label className="control-label">
          Role
          <select className="select-input" name="role" defaultValue={filters.role ?? ''}>
            <option value="">All roles</option>
            {Object.entries(ROLE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="control-label">
          Status
          <select className="select-input" name="status" defaultValue={filters.status ?? ''}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated by user</option>
          </select>
        </label>
        <button className="button button-dark">Filter</button>
      </form>

      {result.data.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((account) => (
                <tr key={account.id}>
                  <td>
                    <span className="cell-main">{account.name}</span>
                    <span className="cell-sub">{account.email}</span>
                  </td>
                  <td>
                    {ROLE_LABEL[account.role] ?? account.role}
                    {account.providerType && <span className="cell-sub">{account.providerType}</span>}
                  </td>
                  <td>
                    <span className={`status-pill ${account.status}`}>{account.status}</span>
                    {account.mustChangePassword && <span className="cell-sub">must change password</span>}
                  </td>
                  <td>{formatDate(account.createdAt)}</td>
                  <td>
                    <AccountActions account={account} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No accounts match these filters.</div>
      )}
      <Pager basePath="/admin/accounts" params={{ ...filters }} page={page} limit={10} total={result.total} />
    </>
  );
}
