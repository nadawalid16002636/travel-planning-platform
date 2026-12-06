import Link from 'next/link';
import { formatDate, type PostCard } from '@/lib/blog';

export function BlogPostCard({ post }: { post: PostCard }) {
  return (
    <article className="blog-card">
      {post.images?.[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="blog-card-image" src={post.images[0]} alt="" />
      )}
      <div className="blog-card-body">
        <p className="blog-meta">
          {post.author ? (
            <Link href={`/blog/authors/${post.author.id}`}>{post.author.name}</Link>
          ) : (
            'Unknown author'
          )}
          {' · '}
          {formatDate(post.createdAt)}
        </p>
        <h3>
          <Link href={`/blog/${post.id}`}>{post.title}</Link>
        </h3>
        <p className="blog-excerpt">{post.excerpt}</p>
        {post.tags.length > 0 && (
          <div className="blog-tags">
            {post.tags.map((tag) => (
              <Link className="blog-tag" key={tag} href={`/blog?tag=${encodeURIComponent(tag)}`}>
                #{tag}
              </Link>
            ))}
          </div>
        )}
        <p className="blog-stats">
          ♥ {post.likeCount} · 💬 {post.commentCount}
        </p>
      </div>
    </article>
  );
}

export function Pager({
  page,
  limit,
  total,
  onChange,
}: {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="pagination-controls">
      <button className="button button-outline button-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className="button button-outline button-small" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next →
      </button>
    </div>
  );
}
