import type { Metadata } from 'next';
import Link from 'next/link';
import { errorMessage } from '@/lib/api';
import type { Paginated, PostCard } from '@/lib/blog';
import { serverApi, toQuery } from '@/lib/server-api';
import { BlogHeaderActions } from './header-actions';
import { BlogPostCard, LinkPager } from './post-card';
import './blog.css';

export const metadata: Metadata = {
  title: 'Travel stories',
  description: 'Trips, tips and itineraries shared by Tripwise travelers. Search stories by place, tag or author.',
};

type Search = { q?: string; tag?: string; page?: string };

/**
 * BLG-02 browse (filter by tag), BLG-08 tags, BLG-09 search. Dynamic SSR: the results depend on
 * the query string and must always be fresh, so the page is rendered on the server per request.
 */
export default async function BlogPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const keyword = params.q?.trim().slice(0, 100) ?? '';
  const tag = params.tag?.trim().toLowerCase().slice(0, 30) ?? '';
  const page = /^[1-9]\d{0,3}$/.test(params.page ?? '') ? Number(params.page) : 1;

  let result: Paginated<PostCard> | null = null;
  let error = '';
  try {
    result = keyword
      ? await serverApi<Paginated<PostCard>>('/posts/search' + toQuery({ keyword, tag, page, limit: 9 }))
      : await serverApi<Paginated<PostCard>>('/posts' + toQuery({ tag, page, limit: 9 }));
  } catch (cause) {
    error = errorMessage(cause);
  }

  const hrefFor = (target: number) => '/blog' + toQuery({ q: keyword, tag, page: target > 1 ? target : undefined });
  const posts = result?.data ?? [];

  return (
    <main className="page-width page-pad">
      <div className="blog-header">
        <div>
          <p className="eyebrow">Travel stories</p>
          <h1 className="page-heading">The Tripwise blog.</h1>
          <p className="page-subheading">Trips, tips and itineraries shared by travelers.</p>
        </div>
        <BlogHeaderActions />
      </div>

      {/* A plain GET form: searching works without client-side JavaScript. */}
      <form className="blog-search" action="/blog" method="get" role="search">
        <input
          className="text-input"
          name="q"
          defaultValue={keyword}
          maxLength={100}
          placeholder="Search by title, tag or author"
          aria-label="Search posts"
        />
        {tag && <input type="hidden" name="tag" value={tag} />}
        <button className="button button-lime" type="submit">
          Search
        </button>
        {(keyword || tag) && (
          <Link className="button button-outline" href="/blog">
            Clear
          </Link>
        )}
      </form>

      {(keyword || tag) && (
        <p className="blog-filter-note">
          {keyword && (
            <>
              Results for <strong>“{keyword}”</strong> (most liked and commented first)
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

      {error ? (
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
          {result && <LinkPager page={result.page} limit={result.limit} total={result.total} hrefFor={hrefFor} />}
        </>
      )}
    </main>
  );
}
