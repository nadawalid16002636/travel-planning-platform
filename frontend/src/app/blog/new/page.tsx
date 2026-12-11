import type { Metadata } from 'next';
import { requireUser } from '@/lib/server-api';
import { NewPostPage } from './new-post';

export const metadata: Metadata = { title: 'Write a post', robots: { index: false } };

/** BLG-01: write a post. Dynamic SSR: the session is checked on the server, then the Client Component handles editing. */
export default async function Page() {
  await requireUser('/blog/new');
  return <NewPostPage />;
}
