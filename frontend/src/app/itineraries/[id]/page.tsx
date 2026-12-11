import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { loadCityNames, loadCountryNames } from '@/lib/itinerary-server';
import type { Itinerary } from '@/lib/itinerary-types';
import { requireUser, serverApi } from '@/lib/server-api';
import { ItineraryEditor, type LinkableBooking } from './editor';
import '../itineraries.css';

export const metadata: Metadata = { title: 'Edit itinerary', robots: { index: false } };

type FlightBookingPage = {
  data: Array<{
    _id: string;
    reference: string;
    status: string;
    legs: Array<{ flightNumber: string; departureAirport: string; arrivalAirport: string; departureAt: string }>;
  }>;
};

/** Private itinerary editor (Dynamic SSR + client components). ITN-01/03/05/07/08/10/12/14/16/20/27/28. */
export default async function ItineraryEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const user = await requireUser(`/itineraries/${id}`);

  let itinerary: Itinerary;
  try {
    itinerary = await serverApi<Itinerary>(`/itineraries/${id}`);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) notFound();
    throw error;
  }

  const [cityNames, countryNames, bookings] = await Promise.all([
    loadCityNames(itinerary.countryCodes),
    loadCountryNames(),
    serverApi<FlightBookingPage>('/flight-bookings?group=upcoming&limit=50').catch(() => ({ data: [] })),
  ]);

  const linkable: LinkableBooking[] = bookings.data
    .filter((booking) => booking.status === 'confirmed')
    .map((booking) => ({
      id: booking._id,
      label:
        `${booking.reference} · ` +
        booking.legs.map((leg) => `${leg.flightNumber} ${leg.departureAirport}→${leg.arrivalAirport}`).join(', '),
      departureDate: booking.legs[0]?.departureAt?.slice(0, 10) ?? '',
    }));

  return (
    <main className="page-width itn-page">
      <ItineraryEditor
        initial={itinerary}
        initialCityNames={cityNames}
        countryNames={countryNames}
        defaultCurrency={user.preferences?.currency ?? 'USD'}
        linkableBookings={linkable}
      />
    </main>
  );
}
