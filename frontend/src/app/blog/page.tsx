'use client';

// BLG-02 browse published posts (filter by tag), BLG-08 clickable tags, BLG-09 search.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { errorMessage } from '@/lib/api';
import { blogApi, type Paginated, type PostCard } from '@/lib/blog';
import { BlogPostCard, Pager } from './post-card';
import './blog.css';

export default function BlogPage() {
  return (
    <Suspense fallback={<main className="page-width page-pad loading-state">Loading stories…</main>}>
      <BlogList />
    </Suspense>
  );
}

function BlogList() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const tag = params.get('tag') ?? '';
  const keyword = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [input, setInput] = useState(keyword);
  const [syncedKeyword, setSyncedKeyword] = useState(keyword);
  if (syncedKeyword !== keyword) {
    // Keep the search box in step with the URL (back/forward, tag links).
    setSyncedKeyword(keyword);
    setInput(keyword);
  }

  const requestKey = `${keyword}|${tag}|${page}`;
  const [state, setState] = useState<{ key: string; result: Paginated<PostCard> | null; error: string }>({
    key: '',
    result: null,
    error: '',
  });
  const loading = state.key !== requestKey;
  const { result, error } = state;

  useEffect(() => {
    let active = true;
    const request = keyword ? blogApi.search(keyword, page, tag || undefined) : blogApi.browse(page, tag || undefined);
    request
      .then((data) => active && setState({ key: requestKey, result: data, error: '' }))
      .catch((cause: unknown) => active && setState({ key: requestKey, result: null, error: errorMessage(cause) }));
    return () => {
      active = false;
    };
  }, [keyword, page, tag, requestKey]);

  function go(next: { q?: string; tag?: string; page?: number }) {
    const search = new URLSearchParams();
    const q = next.q ?? keyword;
    const t = next.tag ?? tag;
    if (q) search.set('q', q);
    if (t) search.set('tag', t);
    if (next.page && next.page > 1) search.set('page', String(next.page));
    router.push(`/blog${search.toString() ? `?${search}` : ''}`);
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    go({ q: input.trim(), page: 1 });
  }

  const posts = result?.data ?? [];

  return (
    <main className="page-width page-pad">
      <div className="blog-header">
        <div>
          <p className="eyebrow">Travel stories</p>
          <h1 className="page-heading">The Tripwise blog.</h1>
          <p className="page-subheading">Trips, tips and itineraries shared by travelers.</p>
        </div>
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
      </div>

      <form className="blog-search" onSubmit={onSearch} role="search">
        <input
          className="text-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Search by title, tag or author"
          aria-label="Search posts"
        />
        <button className="button button-lime" type="submit">
          Search
        </button>
        {(keyword || tag) && (
          <button className="button button-outline" type="button" onClick={() => router.push('/blog')}>
            Clear
          </button>
        )}
      </form>

      {(keyword || tag) && (
        <p className="blog-filter-note">
          {keyword && (
            <>
              Results for <strong>“{keyword}”</strong>
              {' '}(most liked and commented first)
            </>
          )}
          {keyword && tag && ' · '}
          {tag && (
            <>
              Tagged <strong>#{tag}</strong>
            </>
          )}
        </p>
      )}

      {loading ? (
        <div className="loading-state">Loading stories…</div>
      ) : error ? (
        <div className="error-state" role="alert">
          Couldn’t load posts: {error}
        </div>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <h2>{keyword || tag ? 'No results' : 'No stories yet'}</h2>
          <p>{keyword || tag ? 'Try another word or tag.' : 'Be the first to share a trip.'}</p>
        </div>
      ) : (
        <>
          <div className="blog-grid">
            {posts.map((post) => (
              <BlogPostCard key={post.id} post={post} />
            ))}
          </div>
          {result && <Pager page={result.page} limit={result.limit} total={result.total} onChange={(p) => go({ page: p })} />}
        </>
      )}
    </main>
  );
}
