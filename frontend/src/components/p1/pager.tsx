import Link from 'next/link';

/** Server-rendered pagination links that keep the current filters. */
export function Pager({
  basePath,
  params,
  page,
  limit,
  total,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  limit: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const href = (target: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
    search.set('page', String(target));
    return `${basePath}?${search.toString()}`;
  };
  return (
    <div className="pager">
      <span>
        {total} result{total === 1 ? '' : 's'} · page {Math.min(page, pages)} of {pages}
      </span>
      <div className="actions-row">
        {page > 1 ? (
          <Link className="button button-outline button-small" href={href(page - 1)}>
            ← Previous
          </Link>
        ) : null}
        {page < pages ? (
          <Link className="button button-outline button-small" href={href(page + 1)}>
            Next →
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function pageFrom(value: string | undefined): number {
  return value && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : 1;
}
