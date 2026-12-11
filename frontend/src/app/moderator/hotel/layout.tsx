
import { SideNav } from '@/components/p1/side-nav';
import { ROLE } from '@/lib/roles';
import { requireUser } from '@/lib/server-api';

const links = [
  { href: '/moderator/hotel', label: 'Overview' },
  { href: '/moderator/hotel/rooms', label: 'Rooms' },
  { href: '/moderator/hotel/availability', label: 'Availability' },
  { href: '/moderator/hotel/policies', label: 'Policies' },
];

export default async function HotelModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser('/moderator/hotel', [ROLE.HOTEL_MOD]);

  return (
    <main className="page-width account-layout">
      <SideNav title="Hotel management" links={links} />
      <div>{children}</div>
    </main>
  );
}
