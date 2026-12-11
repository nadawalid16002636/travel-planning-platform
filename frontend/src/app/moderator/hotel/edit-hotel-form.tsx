
'use client';

import { useState } from 'react';
import { ProviderImages } from '@/components/provider-images';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  address: string;
  description?: string;
  starRating?: number;
  amenities?: string[];
  photos?: string[];
};

export default function EditHotelForm({ hotel }: { hotel: Hotel }) {
  const [name, setName] = useState(hotel.name);
  const [city, setCity] = useState(hotel.city);
  const [country, setCountry] = useState(hotel.country);
  const [address, setAddress] = useState(hotel.address);
  const [description, setDescription] = useState(hotel.description || '');
  const [starRating, setStarRating] = useState(hotel.starRating || 3);
  const [amenities, setAmenities] = useState(
    (hotel.amenities || []).join(', '),
  );
  const [photos, setPhotos] = useState<string[]>(hotel.photos || []);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveHotel() {
    setSaving(true);
    setMessage('');

    try {
      const response = await fetch(`/api/hotels/${hotel._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          city,
          country,
          address,
          description,
          starRating: Number(starRating),
          amenities: amenities
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
          photos,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message.join(', ')
            : data.message || 'Could not update hotel profile.',
        );
      }

      setMessage('Hotel profile updated successfully.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>Edit Hotel Information</h2>

      <label>
        Hotel name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <br />

      <label>
        City
        <input value={city} onChange={(e) => setCity(e.target.value)} />
      </label>

      <br />

      <label>
        Country
        <input value={country} onChange={(e) => setCountry(e.target.value)} />
      </label>

      <br />

      <label>
        Address
        <input value={address} onChange={(e) => setAddress(e.target.value)} />
      </label>

      <br />

      <label>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      <br />

      <label>
        Star rating
        <select
          value={starRating}
          onChange={(e) => setStarRating(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5].map((rating) => (
            <option key={rating} value={rating}>
              {rating} stars
            </option>
          ))}
        </select>
      </label>

      <br />

      <label>
        Amenities (separate with commas)
        <textarea
          value={amenities}
          onChange={(e) => setAmenities(e.target.value)}
          placeholder="WiFi, Pool, Parking"
        />
      </label>

      <br />

      <div className="control-label">
        Photos (up to 5, JPG or PNG, 5 MB each)
        <ProviderImages purpose="hotel" entityId={hotel._id} urls={photos} onChange={setPhotos} />
        <span className="form-note">Upload, then save the profile.</span>
      </div>

      <br />

      <button type="button" onClick={saveHotel} disabled={saving}>
        {saving ? 'Saving...' : 'Save Hotel Profile'}
      </button>

      {message && <p>{message}</p>}
    </section>
  );
}
