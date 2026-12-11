import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { loadCityNames } from '@/lib/itinerary-server';
import { cityGroups, cityName, type Itinerary } from '@/lib/itinerary-types';
import { requireUser, serverApi } from '@/lib/server-api';
import { TravelSearch } from './travel-search';
import '../../itineraries.css';

export const metadata: Metadata = { title: 'Flights and hotels for your trip', robots: { index: false } };

/** ITN-25 / ITN-26: reuse the flight and hotel searches from the itinerary context (Dynamic SSR). */
export default async function TravelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  await requireUser(`/itineraries/${id}/travel`);
  let itinerary: Itinerary;
  try {
    itinerary = await serverApi<Itinerary>(`/itineraries/${id}`);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) notFound();
    throw error;
  }
  const names = await loadCityNames(itinerary.countryCodes);
  const groups = cityGroups(itinerary.days)
    .filter((group) => group.cityId)
    .map((group) => ({ ...group, name: cityName(group.cityId, names) }));

  return (
    <main className="page-width itn-page">
      <Link className="itn-back" href={`/itineraries/${id}`}>
        ← Back to the editor
      </Link>
      <p className="eyebrow">{itinerary.title}</p>
      <h1 className="console-title">Flights &amp; hotels for this trip</h1>
      <p className="panel-lead">
        Dates and destinations come from your days. Searching does not book anything — open a result to book it.
      </p>
      {groups.length ? (
        <TravelSearch itineraryId={id} groups={groups} />
      ) : (
        <div className="empty-state">
          <p>Add at least one day with a city to search flights and hotels.</p>
          <Link className="button button-dark" href={`/itineraries/${id}`}>
            Add days
          </Link>
        </div>
      )}
    </main>
  );
}
