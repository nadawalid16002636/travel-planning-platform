'use client';

// BLG-03 my posts including drafts (title, status, date, like and comment counts), BLG-04 delete.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/app-shell';
import { errorMessage } from '@/lib/api';
import { blogApi, formatDate, type MyPost, type Paginated, type PostStatus } from '@/lib/blog';
import { Pager } from '../post-card';
import '../blog.css';

const filters: Array<{ value: PostStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
];

export default function MyPostsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<PostStatus | ''>('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<MyPost> | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login?next=%2Fblog%2Fmine');
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    blogApi
      .mine(page, status || undefined)
      .then((data) => {
        if (!active) return;
        setError('');
        setResult(data);
      })
      .catch((cause: unknown) => active && setError(errorMessage(cause)));
    return () => {
      active = false;
    };
  }, [user, page, status, reload]);

  async function remove(post: MyPost) {
    if (!window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;
    try {
      await blogApi.remove(post.id);
      setReload((n) => n + 1);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  if (authLoading || !user) return <main className="page-width page-pad loading-state">Checking your account…</main>;

  return (
    <main className="page-width page-pad">
      <div className="blog-header">
        <div>
          <p className="eyebrow">Your writing</p>
          <h1 className="page-heading">My posts.</h1>
        </div>
        <div className="blog-header-actions">
          <Link className="button button-outline" href={`/blog/authors/${user.id}`}>
            View my author page
          </Link>
          <Link className="button button-dark" href="/blog/new">
            Write a post
          </Link>
        </div>
      </div>

      <div className="reservation-tabs" role="tablist" aria-label="Post status">
        {filters.map((filter) => (
          <button
            key={filter.label}
            className={`reservation-tab${status === filter.value ? ' active' : ''}`}
            role="tab"
            aria-selected={status === filter.value}
            onClick={() => {
              setStatus(filter.value);
              setPage(1);
            }}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="error-state" role="alert">
          {error}
        </div>
      )}
      {!result ? (
        <div className="loading-state">Loading your posts…</div>
      ) : result.data.length === 0 ? (
        <div className="empty-state">
          <h2>No posts here yet</h2>
          <p>Drafts you save and posts you publish will show up here.</p>
          <Link className="button button-dark" href="/blog/new">
            Write your first post
          </Link>
        </div>
      ) : (
        <>
          <div className="reservation-list">
            {result.data.map((post) => (
              <article className="reservation-card" key={post.id}>
                <div>
                  <h3>
                    <Link href={`/blog/${post.id}`}>{post.title}</Link>
                  </h3>
                  <p>
                    {formatDate(post.date)} · ♥ {post.likeCount} · 💬 {post.commentCount}
                  </p>
                </div>
                <div className="reservation-card-actions">
                  <span className={`status-pill blog-status-${post.status}`}>{post.status}</span>
                  <Link className="button button-outline button-small" href={`/blog/${post.id}/edit`}>
                    Edit
                  </Link>
                  <button className="button button-outline button-small blog-danger" onClick={() => remove(post)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
          <Pager page={result.page} limit={result.limit} total={result.total} onChange={setPage} />
        </>
      )}
    </main>
  );
}
