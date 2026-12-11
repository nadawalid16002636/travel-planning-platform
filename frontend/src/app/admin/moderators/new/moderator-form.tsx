'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/lib/hotel-types';
import { PASSWORD_RULE, passwordProblem } from '@/lib/roles';
import type { ProviderRow } from '../../types';

const empty = { firstName: '', lastName: '', email: '', password: '', providerId: '' };

export function ModeratorForm({ airlines, hotels }: { airlines: ProviderRow[]; hotels: ProviderRow[] }) {
  const [providerType, setProviderType] = useState<'airline' | 'hotel'>('hotel');
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const providers = providerType === 'airline' ? airlines : hotels;

  const set = (key: keyof typeof empty) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const problem = passwordProblem(form.password);
    if (problem) return setError(problem);
    if (!form.providerId) return setError(`Choose the ${providerType} this moderator manages.`);
    setSaving(true);
    try {
      const user = await api<User>('/admin/moderators', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email.trim(),
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          password: form.password,
          providerType,
          providerId: form.providerId,
        }),
      });
      setCreated(user);
      setForm(empty);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <section className="panel stack">
        <p className="notice notice-success">
          {created.name} ({created.email}) can now sign in with the password you set and will be asked to change it.
        </p>
        <div className="actions-row">
          <button className="button button-dark" onClick={() => setCreated(null)}>
            Create another moderator
          </button>
          <Link className="button button-outline" href="/admin/accounts?role=hotel_moderator">
            See moderators
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <div className="form-row">
        <label className="control-label">
          Moderator type
          <select
            className="select-input"
            value={providerType}
            onChange={(event) => {
              setProviderType(event.target.value as 'airline' | 'hotel');
              setForm((current) => ({ ...current, providerId: '' }));
            }}
          >
            <option value="hotel">Hotel moderator</option>
            <option value="airline">Airline moderator</option>
          </select>
        </label>
        <label className="control-label">
          {providerType === 'airline' ? 'Airline' : 'Hotel'}
          <select className="select-input" required value={form.providerId} onChange={set('providerId')}>
            <option value="">Choose…</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
                {provider.code ? ` (${provider.code})` : ''}
                {provider.active ? '' : ' — deactivated'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-row">
        <label className="control-label">
          First name
          <input className="text-input" required maxLength={50} value={form.firstName} onChange={set('firstName')} />
        </label>
        <label className="control-label">
          Last name
          <input className="text-input" required maxLength={50} value={form.lastName} onChange={set('lastName')} />
        </label>
      </div>
      <div className="form-row">
        <label className="control-label">
          Email
          <input className="text-input" type="email" required maxLength={254} value={form.email} onChange={set('email')} />
        </label>
        <label className="control-label">
          Initial password
          <input className="text-input" type="text" required autoComplete="off" value={form.password} onChange={set('password')} />
        </label>
      </div>
      <p className="form-note">{PASSWORD_RULE} Share it with the moderator privately.</p>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={saving}>
          {saving ? 'Creating…' : 'Create moderator'}
        </button>
      </div>
    </form>
  );
}
