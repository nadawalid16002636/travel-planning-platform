import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from '@/lib/api';
import { loadCountryNames, publicApi } from '@/lib/itinerary-server';
import {
  CATEGORY_LABEL,
  cityGroups,
  formatDay,
  formatMoney,
  formatMoneyList,
  prettyCityId,
  type PublicItinerary,
} from '@/lib/itinerary-types';
import { CloneButton } from './clone-button';
import '../../itineraries.css';

/** ITN-21: public itinerary detail. ISR: cached and regenerated at most once a minute. */
export const revalidate = 60;

export async function generateStaticParams() {
  return []; // pages are generated on first request, then cached
}

const load = cache(async (id: string): Promise<PublicItinerary | null> => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  try {
    return await publicApi<PublicItinerary>(`/itineraries/public/${id}`, revalidate);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const itinerary = await load((await params).id);
  if (!itinerary) return { title: 'Itinerary not found' };
  const days = itinerary.days.length;
  const description = `${days}-day trip by ${itinerary.author.name}${itinerary.description ? ': ' + itinerary.description : ''}`.slice(0, 160);
  return {
    title: itinerary.title,
    description,
    openGraph: { title: itinerary.title, description, type: 'article' },
  };
}

export default async function PublicItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const itinerary = await load(id);
  if (!itinerary) notFound();
  const countries = await loadCountryNames();
  const days = [...itinerary.days].sort((a, b) => a.order - b.order);
  const name = (day: (typeof days)[number]) => day.cityInfo?.name ?? (day.cityId ? prettyCityId(day.cityId) : day.legacyData?.city ?? 'No city');
  const route = cityGroups(days).map((group) => {
    const day = days.find((d) => d.order === group.startDayOrder)!;
    return { ...group, name: name(day) };
  });
  const budget = itinerary.budgetSummary;

  return (
    <main className="page-width itn-page">
      <Link className="itn-back" href="/itineraries/explore">
        ← Explore itineraries
      </Link>
      <div className="itn-heading">
        <div>
          <p className="eyebrow">
            {(itinerary.countryCodes ?? []).map((code) => countries[code] ?? code).join(' · ')} · {days.length} day
            {days.length === 1 ? '' : 's'}
          </p>
          <h1 className="console-title">{itinerary.title}</h1>
          <p className="panel-lead">
            By {itinerary.author.name} · starts {formatDay(itinerary.startDate)}
          </p>
          {itinerary.description && <p className="itn-description">{itinerary.description}</p>}
        </div>
        <CloneButton id={itinerary.id} />
      </div>

      {route.length > 0 && (
        <ol className="itn-route-bar" aria-label="Route">
          {route.map((stop) => (
            <li key={stop.startDayOrder}>
              <strong>{stop.name}</strong>
              <span>
                {stop.dayCount} day{stop.dayCount === 1 ? '' : 's'}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="itn-editor">
        <aside className="itn-side">
          <div className="panel">
            <h2>Budget</h2>
            {budget?.totalsByCurrency?.length ? (
              <>
                <p className="itn-big">{formatMoneyList(budget.totalsByCurrency)}</p>
                <ul className="itn-totals">
                  {budget.categoryTotals
                    .filter((item) => item.totalsByCurrency.length)
                    .map((item) => (
                      <li key={item.category}>
                        <span>{CATEGORY_LABEL[item.category] ?? item.category}</span>
                        <strong>{formatMoneyList(item.totalsByCurrency)}</strong>
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <p className="panel-lead">The author has not added costs.</p>
            )}
          </div>
        </aside>

        <section className="itn-days">
          {days.map((day) => (
            <article key={day.order} className="panel itn-day">
              <header className="itn-day-head">
                <div className="itn-day-badge">
                  <span>Day</span>
                  <strong>{day.order}</strong>
                </div>
                <div className="itn-day-title">
                  <h2>{name(day)}</h2>
                  <p className="panel-lead">{formatDay(day.date)}</p>
                </div>
              </header>
              {day.notes && <p className="itn-notes">{day.notes}</p>}
              {day.activities?.length ? (
                <div className="stack">
                  {[...day.activities]
                    .sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99'))
                    .map((activity) => (
                      <div className="itn-activity" key={activity._id}>
                        <div className="itn-activity-main">
                          <div>
                            {(activity.startTime || activity.endTime) && (
                              <span className="itn-time">{[activity.startTime, activity.endTime].filter(Boolean).join(' – ')}</span>
                            )}
                            <h3>{activity.title}</h3>
                            {activity.location && <p className="cell-sub">📍 {activity.location}</p>}
                            {activity.description && <p className="itn-activity-text">{activity.description}</p>}
                          </div>
                          {activity.cost && <strong>{formatMoney(activity.cost.amount, activity.cost.currency)}</strong>}
                        </div>
                        {activity.images?.length > 0 && (
                          <div className="itn-images">
                            {activity.images.map((url) => (
                              <figure className="itn-thumb" key={url}>
                                {/* eslint-disable-next-line @next/next/no-img-element -- served by the backend upload route */}
                                <img src={url} alt={`Photo for ${activity.title}`} loading="lazy" />
                              </figure>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              ) : (
                <p className="itn-empty">A free day.</p>
              )}
              {day.transportEntries?.length > 0 && (
                <ul className="itn-linked">
                  {day.transportEntries.map((entry) => (
                    <li key={entry._id}>
                      <span>
                        {entry.mode}: {entry.fromCityInfo?.name ?? prettyCityId(entry.fromCityId)} →{' '}
                        {entry.toCityInfo?.name ?? prettyCityId(entry.toCityId)}
                      </span>
                      <strong>{formatMoney(entry.amount, entry.currency)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
