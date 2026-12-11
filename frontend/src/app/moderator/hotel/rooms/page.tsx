import CreateRoomForm from './create-room-form';
import { requireUser, serverApi } from '@/lib/server-api';
import EditRoomForm from './edit-room-form';
import DeleteRoomButton from './delete-room-button';
type Room = {
  _id: string;
  name: string;
  type: string;
  bedCount: number;
  maxOccupancy: number;
  pricePerNight: number;
  currency: string;
  amenities: string[];
  blockedDates: string[];
  isActive: boolean;
  everReserved: boolean;
};

type HotelDetails = {
  _id: string;
  name: string;
  rooms: Room[];
};

export default async function HotelRoomsPage() {
  const user = await requireUser('/moderator/hotel/rooms', [
    'hotel_moderator',
  ]);

  if (!user.providerId) {
    return <p>No hotel is assigned to your account.</p>;
  }

  const hotel = await serverApi<HotelDetails>(
    `/hotels/${user.providerId}`,
  );

  return (
    <section>
      <h1>Room Management</h1>
      <p>Manage rooms for {hotel.name}.</p>

      <h2>Existing Rooms</h2>
<CreateRoomForm hotelId={hotel._id} />
      {hotel.rooms.length === 0 ? (
        <p>No rooms found for this hotel.</p>
      ) : (
        hotel.rooms.map((room) => (
          <article
            key={room._id}
            style={{
              border: '1px solid #ddd',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '12px',
            }}
          >
            <h3>{room.name}</h3>
            <p>Type: {room.type}</p>
            <p>Beds: {room.bedCount}</p>
            <p>Maximum occupancy: {room.maxOccupancy}</p>
            <p>Price per night: {room.pricePerNight} {room.currency}</p>
            <p>Status: {room.isActive ? 'Active' : 'Inactive'}</p>
            <p>Ever reserved: {room.everReserved ? 'Yes' : 'No'}</p>

            <h4>Amenities</h4>
            {room.amenities.length === 0 ? (
              <p>No amenities listed.</p>
            ) : (
              <ul>
                {room.amenities.map((amenity) => (
                  <li key={amenity}>{amenity}</li>
                ))}
              </ul>
            )}

            <p>Blocked dates: {room.blockedDates.length}</p>
            <EditRoomForm hotelId={hotel._id} room={room} />
            <DeleteRoomButton
  hotelId={hotel._id}
  roomId={room._id}
  everReserved={room.everReserved}
/>
          </article>
        ))
      )}
    </section>
  );
}
