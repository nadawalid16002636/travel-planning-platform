'use client';

import { useState } from 'react';
import { errorMessage } from '@/lib/api';
import { blogApi, type Paginated, type PostCard } from '@/lib/blog';
import { BlogPostCard, Pager } from '../../post-card';

/** Later pages of an author's posts load in the browser; page 1 comes from the ISR page. */
export function AuthorPosts({ authorId, initial }: { authorId: string; initial: Paginated<PostCard> }) {
  const [posts, setPosts] = useState(initial);
  const [error, setError] = useState('');

  async function goTo(page: number) {
    setError('');
    try {
      setPosts((await blogApi.author(authorId, page)).posts);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  if (posts.data.length === 0) return <p className="blog-muted">No published posts yet.</p>;
  return (
    <>
      <div className="blog-grid">
        {posts.data.map((post) => (
          <BlogPostCard key={post.id} post={post} />
        ))}
      </div>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <Pager page={posts.page} limit={posts.limit} total={posts.total} onChange={goTo} />
    </>
  );
}
