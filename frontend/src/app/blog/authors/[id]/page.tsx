import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from '@/lib/api';
import { formatDate, type AuthorPage } from '@/lib/blog';
import { publicApi } from '@/lib/itinerary-server';
import { AuthorPosts } from './author-posts';
import '../../blog.css';

/**
 * BLG-12: public author page. ISR: rendered on the server, cached and regenerated at most once a
 * minute. Only public data is used (no session), so the cached page is the same for everyone.
 */
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

const load = cache(async (id: string): Promise<AuthorPage | null> => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  try {
    return await publicApi<AuthorPage>(`/posts/authors/${id}?page=1&limit=9`, revalidate);
  } catch (error) {
    if (error instanceof ApiError && [400, 404].includes(error.status)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: 'Author not found' };
  const description = `Travel stories and public itineraries by ${data.author.name} on Tripwise.`;
  return { title: `${data.author.name} · Travel stories`, description, openGraph: { title: data.author.name, description, type: 'profile' } };
}

export default async function AuthorPageRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) notFound();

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
        <AuthorPosts authorId={id} initial={data.posts} />
      </section>

      <section className="content-section">
        <h2 className="section-title">Public itineraries</h2>
        {data.itineraries.data.length === 0 ? (
          <p className="blog-muted">No public itineraries yet.</p>
        ) : (
          <div className="blog-itinerary-list">
            {data.itineraries.data.map((itinerary) => (
              <article className="content-card" key={itinerary.id}>
                <h3>
                  <Link href={`/itineraries/public/${itinerary.id}`}>{itinerary.title}</Link>
                </h3>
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
