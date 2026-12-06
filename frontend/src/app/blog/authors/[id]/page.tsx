'use client';

// BLG-12 public author page: name, join date, published posts and public itineraries.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, errorMessage } from '@/lib/api';
import { blogApi, formatDate, type AuthorPage } from '@/lib/blog';
import { BlogPostCard, Pager } from '../../post-card';
import '../../blog.css';

export default function AuthorPageView() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuthorPage | null>(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    blogApi
      .author(id, page)
      .then((result) => active && setData(result))
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 404) setNotFound(true);
        else setError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [id, page]);

  if (notFound) {
    return (
      <main className="page-width page-pad empty-state">
        <h1>Author not found</h1>
        <Link className="button button-dark" href="/blog">
          Back to the blog
        </Link>
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-width page-pad error-state" role="alert">
        Couldn’t load this author: {error}
      </main>
    );
  }
  if (!data) return <main className="page-width page-pad loading-state">Loading author…</main>;

  const initials = data.author.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="page-width page-pad">
      <Link className="section-link" href="/blog">
        ← All stories
      </Link>
      <header className="blog-author-header">
        <span className="blog-avatar" aria-hidden="true">
          {initials || '?'}
        </span>
        <div>
          <h1 className="page-heading">{data.author.name}</h1>
          <p className="blog-meta">
            Joined {formatDate(data.author.joinedAt)} · {data.posts.total} {data.posts.total === 1 ? 'post' : 'posts'}
          </p>
        </div>
      </header>

      <section className="content-section">
        <h2 className="section-title">Posts</h2>
        {data.posts.data.length === 0 ? (
          <p className="blog-muted">No published posts yet.</p>
        ) : (
          <>
            <div className="blog-grid">
              {data.posts.data.map((post) => (
                <BlogPostCard key={post.id} post={post} />
              ))}
            </div>
            <Pager page={data.posts.page} limit={data.posts.limit} total={data.posts.total} onChange={setPage} />
          </>
        )}
      </section>

      <section className="content-section">
        <h2 className="section-title">Public itineraries</h2>
        {data.itineraries.data.length === 0 ? (
          <p className="blog-muted">No public itineraries yet.</p>
        ) : (
          <div className="blog-itinerary-list">
            {data.itineraries.data.map((itinerary) => (
              <article className="content-card" key={itinerary.id}>
                <h3>{itinerary.title}</h3>
                <p>
                  {itinerary.durationDays} {itinerary.durationDays === 1 ? 'day' : 'days'} · starts{' '}
                  {formatDate(itinerary.startDate)}
                  {itinerary.countryCodes?.length ? ` · ${itinerary.countryCodes.join(', ')}` : ''}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
