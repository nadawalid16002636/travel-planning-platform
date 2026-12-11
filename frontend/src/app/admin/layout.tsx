import { SideNav } from '@/components/p1/side-nav';
import { ROLE } from '@/lib/roles';
import { requireUser } from '@/lib/server-api';

const links = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/accounts', label: 'Accounts' },
  { href: '/admin/moderators/new', label: 'Create moderator' },
  { href: '/admin/providers', label: 'Airlines & hotels' },
  { href: '/admin/bookings', label: 'All bookings' },
  { href: '/admin/audit-logs', label: 'Audit log' },
  // P4 adds the content moderation queue at /admin/reports
  { href: '/admin/reports', label: 'Reported content' },
];

/** Admin console: Dynamic SSR, admins only (ACC-14..17, GEN-07). The backend checks the role again on every call. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser('/admin', [ROLE.ADMIN]);
  return (
    <main className="page-width account-layout">
      <SideNav title="Admin console" links={links} />
      <div>{children}</div>
    </main>
  );
}
