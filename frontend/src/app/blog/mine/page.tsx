import type { Metadata } from 'next';
import { requireUser } from '@/lib/server-api';
import { MyPostsPage } from './my-posts';

export const metadata: Metadata = { title: 'My posts', robots: { index: false } };

/** BLG-03: my posts and drafts. Dynamic SSR: the session is checked on the server, then the Client Component handles editing. */
export default async function Page() {
  await requireUser('/blog/mine');
  return <MyPostsPage />;
}
