'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ProviderImages } from '@/components/provider-images';
import { api, errorMessage } from '@/lib/api';

export interface CountryOption {
  code: string;
  name: string;
}

interface City {
  _id: string;
  name: string;
}

const emptyHotel = { name: '', address: '', description: '', starRating: '3', amenities: '' };

/** Step 1 creates the airline/hotel; step 2 uploads its logo or photos (the upload needs its id). */
export function NewProviderForm({ type, countries }: { type: 'airline' | 'hotel'; countries: CountryOption[] }) {
  const [country, setCountry] = useState('EG');
  const [cities, setCities] = useState<City[] | null>(null);
  const [city, setCity] = useState('');
  const [airline, setAirline] = useState({ name: '', code: '', description: '' });
  const [hotel, setHotel] = useState(emptyHotel);
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const countryName = countries.find((item) => item.code === country)?.name ?? country;

  useEffect(() => {
    if (type !== 'hotel' || !country) return;
    let active = true;
    (async () => {
      const all: City[] = [];
      for (let page = 1; page <= 5; page += 1) {
        const result = await api<{ data: City[]; limit: number; total: number }>(
          `/reference/cities?country=${encodeURIComponent(country)}&limit=100&page=${page}`,
        );
        all.push(...result.data);
        if (page * result.limit >= result.total) break;
      }
      if (!active) return;
      all.sort((a, b) => a.name.localeCompare(b.name));
      setCities(all);
      setCity(all[0]?.name ?? '');
    })().catch((cause) => active && setError(errorMessage(cause)));
    return () => {
      active = false;
    };
  }, [type, country]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (type === 'airline') {
        const saved = await api<{ _id: string; name: string }>('/airlines', {
          method: 'POST',
          body: JSON.stringify({
            name: airline.name.trim(),
            code: airline.code.trim().toUpperCase(),
            country: countryName,
            ...(airline.description.trim() ? { description: airline.description.trim() } : {}),
          }),
        });
        setCreated({ id: saved._id, name: saved.name });
      } else {
        if (!city) throw new Error('Choose a city from the official list.');
        const saved = await api<{ _id: string; name: string }>('/hotels', {
          method: 'POST',
          body: JSON.stringify({
            name: hotel.name.trim(),
            address: hotel.address.trim(),
            city,
            country: countryName,
            starRating: Number(hotel.starRating),
            amenities: hotel.amenities.split(',').map((item) => item.trim()).filter(Boolean),
            ...(hotel.description.trim() ? { description: hotel.description.trim() } : {}),
          }),
        });
        setCreated({ id: saved._id, name: saved.name });
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function saveImages() {
    if (!created) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api(`/${type === 'airline' ? 'airlines' : 'hotels'}/${created.id}`, {
        method: 'PATCH',
        body: JSON.stringify(type === 'airline' ? { logo: images[images.length - 1] } : { photos: images }),
      });
      setNotice(type === 'airline' ? 'Logo saved.' : 'Photos saved.');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    return (
      <section className="panel stack">
        <p className="notice notice-success">
          {created.name} was created. {type === 'airline' ? 'Add its logo' : 'Add up to 5 photos'}, then create its
          moderator.
        </p>
        <div className="control-label">
          {type === 'airline' ? 'Logo (1 image, JPG or PNG, 5 MB max)' : 'Photos (up to 5, JPG or PNG, 5 MB each)'}
          <ProviderImages
            purpose={type === 'airline' ? 'airline-logo' : 'hotel'}
            entityId={created.id}
            urls={images}
            onChange={setImages}
          />
        </div>
        {notice && <p className="notice notice-success">{notice}</p>}
        {error && (
          <p className="form-note form-note-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions-row">
          <button className="button button-dark" disabled={busy || images.length === 0} onClick={saveImages}>
            {busy ? 'Saving…' : type === 'airline' ? 'Save logo' : 'Save photos'}
          </button>
          <Link className="button button-outline" href="/admin/moderators/new">
            Create its moderator
          </Link>
          <Link className="button-link" href={`/admin/providers?type=${type}`}>
            Back to the list
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form className="panel stack" onSubmit={create}>
      {type === 'airline' ? (
        <>
          <div className="form-row">
            <label className="control-label">
              Airline name
              <input
                className="text-input"
                required
                maxLength={100}
                value={airline.name}
                onChange={(event) => setAirline({ ...airline, name: event.target.value })}
              />
            </label>
            <label className="control-label">
              Code (2–3 letters or digits)
              <input
                className="text-input"
                required
                pattern="[A-Za-z0-9]{2,3}"
                maxLength={3}
                value={airline.code}
                onChange={(event) => setAirline({ ...airline, code: event.target.value.toUpperCase() })}
              />
            </label>
          </div>
          <label className="control-label">
            Country
            <select className="select-input" value={country} onChange={(event) => setCountry(event.target.value)}>
              {countries.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="control-label">
            Description (optional)
            <textarea
              className="text-input"
              rows={3}
              value={airline.description}
              onChange={(event) => setAirline({ ...airline, description: event.target.value })}
            />
          </label>
        </>
      ) : (
        <>
          <label className="control-label">
            Hotel name
            <input
              className="text-input"
              required
              maxLength={120}
              value={hotel.name}
              onChange={(event) => setHotel({ ...hotel, name: event.target.value })}
            />
          </label>
          <div className="form-row">
            <label className="control-label">
              Country
              <select className="select-input" value={country} onChange={(event) => {
                  setCities(null);
                  setCountry(event.target.value);
                }}>
                {countries.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="control-label">
              City (official list)
              <select className="select-input" required value={city} onChange={(event) => setCity(event.target.value)}>
                {cities === null && <option value="">Loading cities…</option>}
                {cities?.length === 0 && <option value="">No cities for this country</option>}
                {(cities ?? []).map((item) => (
                  <option key={item._id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="control-label">
            Address
            <input
              className="text-input"
              required
              maxLength={200}
              value={hotel.address}
              onChange={(event) => setHotel({ ...hotel, address: event.target.value })}
            />
          </label>
          <div className="form-row">
            <label className="control-label">
              Star class
              <select
                className="select-input"
                value={hotel.starRating}
                onChange={(event) => setHotel({ ...hotel, starRating: event.target.value })}
              >
                {[1, 2, 3, 4, 5].map((stars) => (
                  <option key={stars} value={stars}>
                    {stars} star{stars === 1 ? '' : 's'}
                  </option>
                ))}
              </select>
            </label>
            <label className="control-label">
              Amenities (comma separated)
              <input
                className="text-input"
                placeholder="Pool, Wi-Fi, Parking"
                value={hotel.amenities}
                onChange={(event) => setHotel({ ...hotel, amenities: event.target.value })}
              />
            </label>
          </div>
          <label className="control-label">
            Description (optional)
            <textarea
              className="text-input"
              rows={3}
              value={hotel.description}
              onChange={(event) => setHotel({ ...hotel, description: event.target.value })}
            />
          </label>
        </>
      )}
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={busy}>
          {busy ? 'Creating…' : type === 'airline' ? 'Create airline' : 'Create hotel'}
        </button>
      </div>
    </form>
  );
}
