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
  // The most specific link that matches the current path is the current page.
  const active = links
    .filter((link) => pathname === link.href || pathname.startsWith(link.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav className="side-nav" aria-label={title}>
      <p className="side-nav-title">{title}</p>
      {links.map((link) => {
        const current = link.href === active;
        return (
          <Link key={link.href} href={link.href} aria-current={current ? 'page' : undefined}>
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
