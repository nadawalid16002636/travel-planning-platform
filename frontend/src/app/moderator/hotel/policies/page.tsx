
import { requireUser, serverApi } from '@/lib/server-api';
import { ROLE } from '@/lib/roles';
import PoliciesManager from './policies-manager';

type Hotel = {
  _id: string;
  name: string;
  policy?: {
    checkInTime?: string;
    checkOutTime?: string;
    cancellationTiers?: {
      daysBeforeCheckIn: number;
      refundPercent: number;
    }[];
  };
};

export default async function HotelPoliciesPage() {
  const user = await requireUser('/moderator/hotel/policies', [
    ROLE.HOTEL_MOD,
  ]);

  if (!user.providerId) {
    return <p>No hotel is assigned to your account.</p>;
  }

  const hotel = await serverApi<Hotel>(`/hotels/${user.providerId}`);

  return (
    <section>
      <h1>Hotel Policies</h1>
      <p>Manage check-in, check-out, and cancellation policies for {hotel.name}.</p>
      <PoliciesManager
        hotelId={hotel._id}
        initialPolicy={hotel.policy}
      />
    </section>
  );
}
