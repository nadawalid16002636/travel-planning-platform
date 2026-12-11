'use client';

import Link from 'next/link';
import { useAuth } from '@/components/app-shell';

/** The only signed-in-dependent part of the blog listing (Client Component). */
export function BlogHeaderActions() {
  const { user } = useAuth();
  return (
    <div className="blog-header-actions">
      {user && (
        <Link className="button button-outline" href="/blog/mine">
          My posts
        </Link>
      )}
      <Link className="button button-dark" href={user ? '/blog/new' : '/login?next=%2Fblog%2Fnew'}>
        Write a post
      </Link>
    </div>
  );
}
