import type { Metadata } from 'next';
import { requireUser } from '@/lib/server-api';
import { EditPostPage } from './edit-post';

export const metadata: Metadata = { title: 'Edit post', robots: { index: false } };

/** BLG-04: edit my post. Dynamic SSR: the session is checked on the server, then the Client Component handles editing. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(`/blog/${(await params).id}/edit`);
  return <EditPostPage />;
}
