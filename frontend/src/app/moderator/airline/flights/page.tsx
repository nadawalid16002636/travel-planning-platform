
import { Pager, pageFrom } from '@/components/p1/pager';
import { ROLE } from '@/lib/roles';
import { requireUser, serverApi, toQuery } from '@/lib/server-api';
import CreateFlightForm from './create-flight-form';
import EditFlightForm from './edit-flight-form';
import CabinsManager from './cabins-manager';
import PassengerManifest from './passenger-manifest';

type Flight = {
  _id: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  status: 'scheduled' | 'cancelled' | 'departed';
  cabins: {
  _id: string;
  cabinClass: 'economy' | 'premium-economy' | 'business' | 'first';
  capacity: number;
  freeBags: number;
  maxWeightKgPerBag: number;
  reserved: number;
  priceMinor: number;
  currency: string;
}[];
};

/** FLT-03..FLT-06, FLT-29. Dynamic SSR: the airline's flights, 10 per page (GEN-05). */
export default async function AirlineFlightsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser('/moderator/airline/flights', [
    ROLE.AIRLINE_MOD,
  ]);

  if (!user.providerId) {
    return <p>No airline is assigned to your moderator account.</p>;
  }

  const page = pageFrom((await searchParams).page);
  const result = await serverApi<{ data: Flight[]; total: number }>('/flights/managed' + toQuery({ page, limit: 10 }));
  const flights = result.data;

  return (
    <section>
      <h1>Airline Flights</h1>
      <p>Manage flights operated by your assigned airline.</p>

      <CreateFlightForm airlineId={user.providerId} />

      <h2>Existing Flights</h2>

      {flights.length === 0 ? (
        <p>No flights found for your airline.</p>
      ) : (
        <div>
          {flights.map((flight) => (
            <article
              key={flight._id}
              style={{
                border: '1px solid #ddd',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '12px',
              }}
            >
              <h2>{flight.flightNumber}</h2>
              <p>
                {flight.departureAirport} → {flight.arrivalAirport}
              </p>
              <p>
                Departure: {new Date(flight.departureAt).toLocaleString()}
              </p>
              <p>
                Arrival: {new Date(flight.arrivalAt).toLocaleString()}
              </p>
              <p>Status: {flight.status}</p>
              <p>Cabins: {flight.cabins.length}</p>
              <EditFlightForm
  flightId={flight._id}
  departureAirport={flight.departureAirport}
  arrivalAirport={flight.arrivalAirport}
  status={flight.status}
/>
<CabinsManager
  flightId={flight._id}
  cabins={flight.cabins}
/>
<PassengerManifest flightId={flight._id} />
            </article>
          ))}
        </div>
      )}
      <Pager basePath="/moderator/airline/flights" params={{}} page={page} limit={10} total={result.total} />
    </section>
  );
}
