
import { SideNav } from '@/components/p1/side-nav';
import { ROLE } from '@/lib/roles';
import { requireUser } from '@/lib/server-api';

const links = [
  { href: '/moderator/airline', label: 'Overview' },
  { href: '/moderator/airline/flights', label: 'Flights' },
  { href: '/moderator/airline/policies', label: 'Policies' },
];

export default async function AirlineModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser('/moderator/airline', [ROLE.AIRLINE_MOD]);

  return (
    <main className="page-width account-layout">
      <SideNav title="Airline management" links={links} />
      <div className="moderator-area">{children}</div>
    </main>
  );
}
