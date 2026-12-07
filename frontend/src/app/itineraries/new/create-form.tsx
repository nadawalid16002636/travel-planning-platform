'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CityPicker, CountryPicker } from '@/components/itineraries/pickers';
import { api, errorMessage } from '@/lib/api';
import type { City, Itinerary, Visibility } from '@/lib/itinerary-types';

export function CreateItineraryForm() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [countryCodes, setCountryCodes] = useState<string[]>([]);
  const [countryNames, setCountryNames] = useState<Record<string, string>>({});
  const [startDate, setStartDate] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [firstCity, setFirstCity] = useState<City | null>(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!title.trim()) return setError('Give your itinerary a title.');
    if (title.trim().length > 100) return setError('The title can be at most 100 characters.');
    if (!countryCodes.length) return setError('Choose at least one country.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return setError('Choose a start date.');
    setWorking(true);
    try {
      const created = await api<Itinerary>('/itineraries', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          countryCodes,
          startDate,
          visibility,
          ...(firstCity ? { days: [{ cityId: firstCity._id }] } : {}),
        }),
      });
      router.push(`/itineraries/${created._id}`);
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
      setWorking(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit} noValidate>
      <label className="control-label">
        Title
        <input
          className="text-input"
          value={title}
          maxLength={100}
          required
          placeholder="e.g. Ten days along the Nile"
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="control-label">
        Description <span className="cell-sub">optional</span>
        <textarea
          className="text-area"
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <CountryPicker
        value={countryCodes}
        names={countryNames}
        onChange={(codes, names) => {
          setCountryCodes(codes);
          setCountryNames(names);
        }}
      />
      <div className="form-row">
        <label className="control-label">
          Start date
          <input
            className="text-input"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label className="control-label">
          Visibility
          <select
            className="select-input"
            value={visibility}
            onChange={(event) => setVisibility(event.target.value as Visibility)}
          >
            <option value="private">Private — only you can see it</option>
            <option value="public">Public — anyone can view and clone it</option>
          </select>
        </label>
      </div>
      <CityPicker
        label="First day city (optional)"
        value={firstCity?._id ?? ''}
        valueName={firstCity?.name}
        countryCodes={countryCodes}
        onChange={setFirstCity}
      />
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={working}>
          {working ? 'Creating…' : 'Create itinerary'}
        </button>
      </div>
    </form>
  );
}
