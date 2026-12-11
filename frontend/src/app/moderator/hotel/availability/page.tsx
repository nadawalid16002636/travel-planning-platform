import { requireUser, serverApi } from '@/lib/server-api';
import { ROLE } from '@/lib/roles';
import AvailabilityManager from './availability-manager';

type Hotel = {
  _id: string;
  name: string;
};

export default async function HotelAvailabilityPage() {
  const user = await requireUser('/moderator/hotel/availability', [
    ROLE.HOTEL_MOD,
  ]);

  if (!user.providerId) {
    return <p>No hotel is assigned to your account.</p>;
  }

  const hotel = await serverApi<Hotel>(`/hotels/${user.providerId}`);

  return (
    <section>
      <h1>Room Availability</h1>
      <p>Manage availability and blocked dates for {hotel.name}.</p>
      <AvailabilityManager hotelId={hotel._id} />
    </section>
  );
}