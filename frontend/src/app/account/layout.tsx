import { SideNav } from '@/components/p1/side-nav';

const links = [
  { href: '/account', label: 'Profile & preferences' },
  { href: '/account/password', label: 'Change password' },
  { href: '/account/delete', label: 'Delete account' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="page-width account-layout">
      <SideNav title="My account" links={links} />
      <div>{children}</div>
    </main>
  );
}
