import type { Metadata } from 'next';
import Link from 'next/link';
import { Pager, pageFrom } from '@/components/p1/pager';
import { loadCountryNames } from '@/lib/itinerary-server';
import { dateOnly, formatDay, type Itinerary, type Page } from '@/lib/itinerary-types';
import { requireUser, serverApi, toQuery } from '@/lib/server-api';
import './itineraries.css';

export const metadata: Metadata = { title: 'My itineraries', robots: { index: false } };

/** ITN-03: the signed-in traveler's own itineraries, newest first (Dynamic SSR, private). */
export default async function MyItinerariesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireUser('/itineraries');
  const page = pageFrom((await searchParams).page);
  const [result, countries] = await Promise.all([
    serverApi<Page<Itinerary>>('/itineraries' + toQuery({ page, limit: 10 })),
    loadCountryNames(),
  ]);

  return (
    <main className="page-width itn-page">
      <div className="itn-heading">
        <div>
          <p className="eyebrow">Trip planning</p>
          <h1 className="console-title">My itineraries</h1>
          <p className="panel-lead">Plan your days, keep the budget in check, and share the trips you are proud of.</p>
        </div>
        <div className="actions-row">
          <Link className="button button-outline" href="/itineraries/explore">
            Explore public trips
          </Link>
          <Link className="button button-dark" href="/itineraries/new">
            New itinerary
          </Link>
        </div>
      </div>

      {result.data.length ? (
        <div className="itn-grid">
          {result.data.map((itinerary) => {
            const days = itinerary.days?.length ?? 0;
            const last = days ? itinerary.days.reduce((a, b) => (a.order > b.order ? a : b)).date : itinerary.startDate;
            return (
              <Link key={itinerary._id} className="itn-card" href={`/itineraries/${itinerary._id}`}>
                <div className="itn-card-top">
                  <span className={`status-pill ${itinerary.visibility === 'public' ? 'active' : ''}`}>
                    {itinerary.visibility === 'public' ? 'Public' : 'Private'}
                  </span>
                  <span className="cell-sub">{days} day{days === 1 ? '' : 's'}</span>
                </div>
                <h2>{itinerary.title}</h2>
                <p className="itn-card-meta">
                  {(itinerary.countryCodes ?? []).map((code) => countries[code] ?? code).join(', ') || 'No country'}
                </p>
                <p className="itn-card-meta">
                  {formatDay(itinerary.startDate, { weekday: undefined })}
                  {days > 1 && dateOnly(last) !== dateOnly(itinerary.startDate)
                    ? ' → ' + formatDay(last, { weekday: undefined })
                    : ''}
                </p>
                {itinerary.clonedFrom?.authorName && (
                  <p className="itn-attribution">Cloned from {itinerary.clonedFrom.authorName}</p>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p>You have no itineraries yet.</p>
          <div className="actions-row itn-center">
            <Link className="button button-dark" href="/itineraries/new">
              Plan your first trip
            </Link>
            <Link className="button button-outline" href="/itineraries/explore">
              Get inspired by public trips
            </Link>
          </div>
        </div>
      )}
      <Pager basePath="/itineraries" params={{}} page={page} limit={10} total={result.total} />
    </main>
  );
}
