import type { Metadata } from 'next';
import { ROLE } from '@/lib/roles';
import { requireUser, serverApi } from '@/lib/server-api';
import { AirlinePoliciesManager, type Airline } from './policies-manager';

export const metadata: Metadata = { title: 'Airline policies', robots: { index: false } };

/** FLT-08, FLT-09. Dynamic SSR: the assigned airline's current policies are loaded on the server. */
export default async function AirlinePoliciesPage() {
  const user = await requireUser('/moderator/airline/policies', [ROLE.AIRLINE_MOD]);
  if (!user.providerId) return <p className="notice">No airline is assigned to your moderator account.</p>;
  const airline = await serverApi<Airline>(`/airlines/${user.providerId}`);
  return <AirlinePoliciesManager airlineId={user.providerId} airline={airline} />;
}
