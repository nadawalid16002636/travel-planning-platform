import type { Metadata } from 'next';
import Link from 'next/link';
import { HotelCard } from '@/components/hotel-card';
import { HotelSearchForm } from '@/components/hotel-search-form';
import { errorMessage } from '@/lib/api';
import type { Hotel, PageResult } from '@/lib/hotel-types';
import { serverApi, toQuery } from '@/lib/server-api';

export const metadata: Metadata = {
  title: 'Hotel search',
  description: 'Search hotels by city, dates and guests. Filter by rating, price per night and amenities.',
};

const platformCurrency = process.env.NEXT_PUBLIC_PLATFORM_CURRENCY ?? 'USD';
const PAGE_SIZE = 9;

type Search = Record<string, string | undefined>;
const SEARCH_KEYS = ['city', 'country', 'checkIn', 'checkOut', 'guests', 'rooms'] as const;
const pick = (value: string | undefined, allowed: string[], fallback: string) =>
  value && allowed.includes(value) ? value : fallback;
const positive = (value: string | undefined) => (value && /^\d{1,6}(\.\d{1,2})?$/.test(value) && Number(value) > 0 ? value : '');

/**
 * HTL-11..HTL-15: hotel search. Dynamic SSR: availability and prices change all the time and the
 * results depend on the query string, so every request is rendered on the server. Filters, sorting
 * and paging are part of the URL (shareable, back/forward works).
 */
export default async function HotelSearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const search: Record<string, string> = {};
  for (const key of SEARCH_KEYS) {
    const value = params[key]?.trim();
    if (value) search[key] = value.slice(0, 60);
  }
  const filters = {
    minRating: pick(params.minRating, ['3', '4', '5'], ''),
    minPrice: positive(params.minPrice),
    maxPrice: positive(params.maxPrice),
    amenity: params.amenity?.trim().slice(0, 40) ?? '',
    sortBy: pick(params.sortBy, ['name', 'rating', 'price'], 'name'),
    sortOrder: pick(params.sortOrder, ['asc', 'desc'], 'asc'),
  };
  const page = /^[1-9]\d{0,3}$/.test(params.page ?? '') ? Number(params.page) : 1;
  const usesPrice = !!(filters.minPrice || filters.maxPrice || filters.sortBy === 'price');

  let result: PageResult<Hotel> | null = null;
  let error = '';
  try {
    result = await serverApi<PageResult<Hotel>>(
      '/hotels/search' +
        toQuery({
          ...search,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
          page,
          limit: PAGE_SIZE,
          minRating: filters.minRating,
          amenity: filters.amenity,
          currency: usesPrice ? platformCurrency : undefined,
          minPricePerNight: filters.minPrice,
          maxPricePerNight: filters.maxPrice,
        }),
    );
  } catch (cause) {
    error = errorMessage(cause);
  }

  const hotels = result?.data ?? [];
  const total = result?.total ?? 0;
  const detailsQuery = toQuery(search).slice(1);
  const pageHref = (target: number) =>
    '/hotels' + toQuery({ ...search, ...filters, sortBy: filters.sortBy === 'name' ? undefined : filters.sortBy, sortOrder: filters.sortOrder === 'asc' ? undefined : filters.sortOrder, page: target > 1 ? target : undefined });

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Stay a little differently</p>
      <h1 className="page-heading">Find your kind of place.</h1>
      <p className="page-subheading">Search stays that make the destination feel even more like yours.</p>
      <div className="search-panel" style={{ width: '100%', margin: '26px 0 0', padding: 12 }}>
        <HotelSearchForm
          key={detailsQuery}
          compact
          initial={{
            city: search.city ?? '',
            country: search.country ?? '',
            checkIn: search.checkIn ?? '',
            checkOut: search.checkOut ?? '',
            guests: Number(search.guests ?? 2) || 2,
            rooms: Number(search.rooms ?? 1) || 1,
          }}
        />
      </div>

      {/* Filters are a plain GET form: the server renders the filtered results. */}
      <form className="results-toolbar" action="/hotels" method="get">
        {Object.entries(search).map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
        <label className="control-label">
          Minimum rating
          <select className="select-input" name="minRating" defaultValue={filters.minRating}>
            <option value="">Any rating</option>
            <option value="3">3+ stars</option>
            <option value="4">4+ stars</option>
            <option value="5">5 stars</option>
          </select>
        </label>
        <label className="control-label">
          Min price / night
          <input className="text-input" name="minPrice" min="1" type="number" defaultValue={filters.minPrice} placeholder="No minimum" />
        </label>
        <label className="control-label">
          Max price / night
          <input className="text-input" name="maxPrice" min="1" type="number" defaultValue={filters.maxPrice} placeholder="No maximum" />
        </label>
        <label className="control-label">
          Amenity
          <input className="text-input" name="amenity" defaultValue={filters.amenity} placeholder="Pool, Wi-Fi…" />
        </label>
        <label className="control-label">
          Sort by
          <select className="select-input" name="sortBy" defaultValue={filters.sortBy}>
            <option value="name">Name</option>
            <option value="rating">Guest rating</option>
            <option value="price">Price</option>
          </select>
        </label>
        <label className="control-label">
          Order
          <select className="select-input" name="sortOrder" defaultValue={filters.sortOrder}>
            <option value="asc">Low to high</option>
            <option value="desc">High to low</option>
          </select>
        </label>
        <button className="button button-dark" type="submit">
          Apply
        </button>
      </form>

      <div className="search-results-summary">
        <span>
          <strong>{total}</strong> stays found
        </span>
        {(search.city || search.country) && <span>in {[search.city, search.country].filter(Boolean).join(', ')}</span>}
      </div>
      {error ? (
        <div className="error-state" role="alert">
          Couldn’t load hotel results: {error}
        </div>
      ) : hotels.length ? (
        <div className="hotel-grid">
          {hotels.map((hotel) => (
            <HotelCard key={hotel._id} hotel={hotel} search={detailsQuery} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No stays match those filters yet</h2>
          <p>Try a different city, broader dates, or fewer filters.</p>
          <Link className="button button-outline" href="/hotels">
            Clear search
          </Link>
        </div>
      )}
      {!error && total > PAGE_SIZE && (
        <nav className="pagination-controls" aria-label="Pages">
          {page > 1 ? (
            <Link className="button button-outline button-small" href={pageHref(page - 1)}>
              ← Previous
            </Link>
          ) : (
            <span className="button button-outline button-small" aria-disabled="true">
              ← Previous
            </span>
          )}
          <span>
            Page {page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          {page * PAGE_SIZE < total ? (
            <Link className="button button-outline button-small" href={pageHref(page + 1)}>
              Next →
            </Link>
          ) : (
            <span className="button button-outline button-small" aria-disabled="true">
              Next →
            </span>
          )}
        </nav>
      )}
    </main>
  );
}
