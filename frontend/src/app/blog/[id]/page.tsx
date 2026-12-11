import type { Metadata } from 'next';
import { cache } from 'react';
import { ApiError } from '@/lib/api';
import type { PostPage } from '@/lib/blog';
import { publicApi } from '@/lib/itinerary-server';
import { PostView } from './post-view';
import '../blog.css';

/**
 * BLG-02: published post page. ISR: the public post is rendered on the server, cached and
 * regenerated at most once a minute, so it loads fast and is indexable. Likes, comments and
 * reporting are a Client Component (PostView). Drafts and hidden posts are never cached here:
 * the public request gets 404 for them and the author's browser loads them with their session.
 */
export const revalidate = 60;

export async function generateStaticParams() {
  return []; // generated on first request, then cached
}

const load = cache(async (id: string): Promise<PostPage | null> => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  try {
    return await publicApi<PostPage>(`/posts/${id}?page=1&limit=20`, revalidate);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const post = await load((await params).id);
  if (!post) return { title: 'Post', robots: { index: false } };
  const description = post.body.replace(/\s+/g, ' ').slice(0, 160);
  return {
    title: post.title,
    description,
    keywords: post.tags,
    authors: [{ name: post.author.name }],
    openGraph: {
      title: post.title,
      description,
      type: 'article',
      publishedTime: post.createdAt,
      images: post.images.slice(0, 1),
    },
  };
}

export default async function PostPageRoute({ params }: { params: Promise<{ id: string }> }) {
  const post = await load((await params).id);
  return <PostView initialPost={post} />;
}
