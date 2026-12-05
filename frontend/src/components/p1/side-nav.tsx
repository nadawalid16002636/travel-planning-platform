'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface SideNavLink {
  href: string;
  label: string;
}

/** Sidebar for the account and admin areas; highlights the current page. */
export function SideNav({ title, links }: { title: string; links: SideNavLink[] }) {
  const pathname = usePathname();
  return (
    <nav className="side-nav" aria-label={title}>
      <p className="side-nav-title">{title}</p>
      {links.map((link) => {
        const current = link.href === pathname || (link.href !== '/admin' && pathname.startsWith(link.href + '/'));
        return (
          <Link key={link.href} href={link.href} aria-current={current ? 'page' : undefined}>
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
