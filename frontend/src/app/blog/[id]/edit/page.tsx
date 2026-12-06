'use client';

// BLG-04: the author edits their own post (title, story, tags, status, images, itinerary).
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/app-shell';
import { errorMessage } from '@/lib/api';
import { blogApi, type PostPage } from '@/lib/blog';
import { PostEditor } from '../../post-editor';
import '../../blog.css';

export default function EditPostPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [post, setPost] = useState<PostPage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(`/blog/${id}/edit`)}`);
  }, [loading, user, router, id]);

  useEffect(() => {
    if (!user) return;
    blogApi
      .post(id)
      .then(setPost)
      .catch((cause: unknown) => setError(errorMessage(cause)));
  }, [user, id]);

  if (loading || !user) return <main className="page-width page-pad loading-state">Checking your account…</main>;
  if (error) {
    return (
      <main className="page-width page-pad error-state" role="alert">
        Couldn’t load this post: {error}
      </main>
    );
  }
  if (!post) return <main className="page-width page-pad loading-state">Loading your post…</main>;
  if (post.author.id !== user.id) {
    return (
      <main className="page-width page-pad empty-state">
        <h1>You can only edit your own posts</h1>
        <Link className="button button-dark" href={`/blog/${id}`}>
          Back to the post
        </Link>
      </main>
    );
  }

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Edit post</p>
      <h1 className="page-heading">{post.title}</h1>
      <PostEditor
        initial={{
          id: post.id,
          title: post.title,
          body: post.body,
          tags: post.tags,
          status: post.status,
          images: post.images,
          itinerary: post.itinerary,
        }}
      />
    </main>
  );
}
