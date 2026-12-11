import EditHotelForm from './edit-hotel-form';
import { requireUser, serverApi } from '@/lib/server-api';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  address: string;
  description: string;
  starRating: number;
  amenities: string[];
  photos?: string[];
  status: 'active' | 'inactive';
  averageReviewRating: number;
  reviewCount: number;
  policy: {
    checkInTime: string;
    checkOutTime: string;
    cancellationTiers: {
      daysBeforeCheckIn: number;
      refundPercent: number;
    }[];
  };
};

export default async function HotelModeratorPage() {
  const user = await requireUser('/moderator/hotel', ['hotel_moderator']);

  if (!user.providerId) {
    return <p>No hotel is assigned to your moderator account.</p>;
  }

  const hotel = await serverApi<Hotel>(`/hotels/${user.providerId}`);

  return (
    <section>
      <h1>Hotel Overview</h1>
      <p>Manage your assigned hotel.</p>

      <article
        style={{
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '20px',
          marginTop: '16px',
        }}
      >
        <h2>{hotel.name}</h2>
        <p>{hotel.description}</p>

        <p><strong>Location:</strong> {hotel.address}, {hotel.city}, {hotel.country}</p>
        <p><strong>Star rating:</strong> {hotel.starRating} / 5</p>
        <p><strong>Status:</strong> {hotel.status}</p>
        <p><strong>Average review:</strong> {hotel.averageReviewRating}</p>
        <p><strong>Number of reviews:</strong> {hotel.reviewCount}</p>

        <h3>Amenities</h3>
        {hotel.amenities.length === 0 ? (
          <p>No amenities listed.</p>
        ) : (
          <ul>
            {hotel.amenities.map((amenity) => (
              <li key={amenity}>{amenity}</li>
            ))}
          </ul>
        )}

        <h3>Hotel Policies</h3>
        <p>Check-in: {hotel.policy.checkInTime}</p>
        <p>Check-out: {hotel.policy.checkOutTime}</p>
        <p>Cancellation tiers: {hotel.policy.cancellationTiers.length}</p>
      </article>
      <EditHotelForm hotel={hotel} />
    </section>
  );
}
