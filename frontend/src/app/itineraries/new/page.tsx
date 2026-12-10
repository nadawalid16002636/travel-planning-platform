import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/server-api';
import { CreateItineraryForm } from './create-form';
import '../itineraries.css';

export const metadata: Metadata = { title: 'New itinerary', robots: { index: false } };

/** ITN-01: create an itinerary (private by default). */
export default async function NewItineraryPage() {
  await requireUser('/itineraries/new');
  return (
    <main className="page-width itn-page itn-narrow">
      <Link className="itn-back" href="/itineraries">
        ← My itineraries
      </Link>
      <p className="eyebrow">Trip planning</p>
      <h1 className="console-title">Start a new itinerary</h1>
      <p className="panel-lead">
        Give your trip a name, a start date and the countries you will visit. You can add days, activities and a
        budget right after.
      </p>
      <CreateItineraryForm />
    </main>
  );
}
