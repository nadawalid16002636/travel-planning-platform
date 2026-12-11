
import type { Metadata } from 'next';
import { requireUser, serverApi } from '@/lib/server-api';
import EditAirlineForm from './edit-airline-form';
export const metadata: Metadata = {
  title: 'Airline dashboard',
  robots: { index: false },
};

type Airline = {
  _id: string;
  name: string;
  code: string;
  country: string;
  description?: string;
  logo?: string;
  active: boolean;
  baggagePolicy?: unknown;
  cancellationPolicy?: unknown;
};

export default async function AirlineOverviewPage() {
  const user = await requireUser('/moderator/airline', ['airline_moderator']);

  if (!user.providerId) {
    return (
      <>
        <p className="eyebrow">Airline management</p>
        <h1 className="console-title">Airline dashboard</h1>
        <div className="error-state">
          No airline has been assigned to your moderator account.
          Please contact an administrator.
        </div>
      </>
    );
  }

  let airline: Airline;

  try {
    airline = await serverApi<Airline>(`/airlines/${user.providerId}`);
  } catch {
    return (
      <>
        <p className="eyebrow">Airline management</p>
        <h1 className="console-title">Airline dashboard</h1>
        <div className="error-state">
          Unable to load your airline information. Please try again later.
        </div>
      </>
    );
  }

  return (
    <>
      <p className="eyebrow">Airline moderator</p>
      <h1 className="console-title">Welcome, {user.firstName}</h1>
      <p className="panel-lead">
        Manage your assigned airline, flights, cabins and policies.
      </p>

      <section className="panel">
        <h2>{airline.name}</h2>
        <p className="panel-lead">
          {airline.code} · {airline.country}
        </p>

        <p>{airline.description || 'No airline description provided.'}</p>

        <p>
          Status:{' '}
          <span className={`status-pill ${airline.active ? 'active' : 'inactive'}`}>
            {airline.active ? 'Active' : 'Deactivated'}
          </span>
        </p>
      </section>

      <div className="stat-grid">
        <div className="stat-card">
          <strong>{airline.baggagePolicy ? 'Set' : 'Not set'}</strong>
          <span>Baggage policy</span>   

        </div>

        <div className="stat-card">
          <strong>{airline.cancellationPolicy ? 'Set' : 'Not set'}</strong>
          <span>Cancellation policy</span>
        </div>
      </div>
      <EditAirlineForm airline={airline} />
    </>
  );
}
