
'use client';

import { useState } from 'react';
import { ProviderImages } from '@/components/provider-images';

type Airline = {
  _id: string;
  name: string;
  code: string;
  country: string;
  description?: string;
  logo?: string;
};

export default function EditAirlineForm({
  airline,
}: {
  airline: Airline;
}) {
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [country, setCountry] = useState(airline.country);
  const [description, setDescription] = useState(airline.description || '');
  const [logo, setLogo] = useState(airline.logo || '');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveAirline() {
    setSaving(true);
    setMessage('');

    try {
      const response = await fetch(`/api/airlines/${airline._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          code: code.toUpperCase().trim(),
          country,
          description,
          ...(logo ? { logo } : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message.join(', ')
            : data.message || 'Could not update airline profile.',
        );
      }

      setMessage('Airline profile updated successfully.');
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
      <h2>Edit Airline Information</h2>

      <label>
        Airline name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <br />

      <label>
        Airline code
        <input
          value={code}
          maxLength={3}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
      </label>

      <br />

      <label>
        Country
        <input value={country} onChange={(e) => setCountry(e.target.value)} />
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

      <div className="control-label">
        Logo (1 image, JPG or PNG, 5 MB max)
        <ProviderImages
          purpose="airline-logo"
          entityId={airline._id}
          urls={logo ? [logo] : []}
          onChange={(urls) => setLogo(urls[urls.length - 1] ?? '')}
        />
        <span className="form-note">Upload, then save the profile.</span>
      </div>

      <br />

      <button type="button" onClick={saveAirline} disabled={saving}>
        {saving ? 'Saving...' : 'Save Airline Profile'}
      </button>

      {message && <p>{message}</p>}
    </section>
  );
}
