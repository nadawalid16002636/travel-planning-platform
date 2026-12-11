import type { Metadata } from 'next';
import Link from 'next/link';
import { Pager, pageFrom } from '@/components/p1/pager';
import { loadCityNames, loadCountryNames, publicApi } from '@/lib/itinerary-server';
import { cityName, formatDay, type Page, type PublicItinerarySummary } from '@/lib/itinerary-types';
import { toQuery } from '@/lib/server-api';
import '../itineraries.css';

export const metadata: Metadata = {
  title: 'Explore public itineraries',
  description: 'Browse day-by-day trip plans shared by Tripwise travelers and clone one to make it your own.',
};

export const dynamic = 'force-dynamic';

type Search = { keyword?: string; country?: string; city?: string; minDays?: string; maxDays?: string; page?: string };

const dayCount = (value?: string) => (value && /^\d{1,2}$/.test(value) && Number(value) <= 60 ? value : undefined);

/** ITN-21: public itinerary search for guests and travelers (Dynamic SSR). */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const filters = {
    keyword: params.keyword?.trim().slice(0, 100) || undefined,
    country: params.country && /^[A-Za-z]{2}$/.test(params.country) ? params.country.toUpperCase() : undefined,
    city: params.city?.trim().slice(0, 100) || undefined,
    minDays: dayCount(params.minDays),
    maxDays: dayCount(params.maxDays),
  };
  const invalidRange = filters.minDays && filters.maxDays && Number(filters.minDays) > Number(filters.maxDays);

  const countries = await loadCountryNames();
  let result: Page<PublicItinerarySummary> | null = null;
  let error = '';
  if (invalidRange) {
    error = 'The minimum number of days cannot be more than the maximum.';
  } else {
    try {
      result = await publicApi<Page<PublicItinerarySummary>>(
        '/itineraries/public' + toQuery({ ...filters, page, limit: 9 }),
        0,
      );
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Search failed.';
    }
  }
  const cityNames = result ? await loadCityNames([...new Set(result.data.flatMap((item) => item.countryCodes))]) : {};

  return (
    <main className="page-width itn-page">
      <p className="eyebrow">Community trips</p>
      <h1 className="console-title">Explore public itineraries</h1>
      <p className="panel-lead">Find a plan that fits, then clone it into your own private copy.</p>

      <form className="filter-bar" method="get">
        <label className="control-label">
          Keyword
          <input className="text-input" name="keyword" placeholder="Title, country or city" defaultValue={filters.keyword} />
        </label>
        <label className="control-label">
          Country
          <select className="select-input" name="country" defaultValue={filters.country ?? ''}>
            <option value="">Any country</option>
            {Object.entries(countries)
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label className="control-label">
          City
          <input className="text-input" name="city" placeholder="e.g. Cairo" defaultValue={filters.city} />
        </label>
        <label className="control-label itn-days-filter">
          Days
          <span className="itn-range">
            <input className="text-input itn-num" name="minDays" type="number" min={0} max={60} placeholder="min" defaultValue={filters.minDays} />
            <span>–</span>
            <input className="text-input itn-num" name="maxDays" type="number" min={0} max={60} placeholder="max" defaultValue={filters.maxDays} />
          </span>
        </label>
        <button className="button button-dark">Search</button>
        {Object.values(filters).some(Boolean) && (
          <Link className="button button-outline" href="/itineraries/explore">
            Clear
          </Link>
        )}
      </form>

      {error && (
        <div className="error-state" role="alert">
          {error}
        </div>
      )}
      {result && !result.data.length && (
        <div className="empty-state">No public itineraries match your search yet.</div>
      )}
      {result && result.data.length > 0 && (
        <div className="itn-grid">
          {result.data.map((item) => {
            const stops = [...new Set(item.cityIds)].slice(0, 4);
            return (
              <Link key={item.id} className="itn-card" href={`/itineraries/public/${item.id}`}>
                <div className="itn-card-top">
                  <span className="status-pill active">
                    {item.durationDays} day{item.durationDays === 1 ? '' : 's'}
                  </span>
                  <span className="cell-sub">{formatDay(item.startDate, { weekday: undefined })}</span>
                </div>
                <h2>{item.title}</h2>
                <p className="itn-card-meta">{item.countryCodes.map((code) => countries[code] ?? code).join(', ')}</p>
                {stops.length > 0 && (
                  <p className="itn-route">{stops.map((id) => cityName(id, cityNames)).join(' → ')}</p>
                )}
              </Link>
            );
          })}
        </div>
      )}
      {result && <Pager basePath="/itineraries/explore" params={{ ...filters }} page={page} limit={9} total={result.total} />}
    </main>
  );
}
