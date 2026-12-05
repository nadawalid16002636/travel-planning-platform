'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/lib/hotel-types';

/** ACC-09: edit name, phone, nationality, date of birth and preferences. Email and role are read-only. */
export function ProfileForm({ user, currencies }: { user: User; currencies: string[] }) {
  const router = useRouter();
  const { signIn } = useAuth();
  const [form, setForm] = useState({
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    phone: user.phone ?? '',
    nationality: user.nationality ?? '',
    dateOfBirth: user.dateOfBirth ? String(user.dateOfBirth).slice(0, 10) : '',
    currency: user.preferences?.currency ?? '',
    language: user.preferences?.language ?? 'en',
  });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!form.firstName.trim() || !form.lastName.trim()) {
      return setMessage({ ok: false, text: 'First and last name are required.' });
    }
    setSaving(true);
    try {
      const updated = await api<User>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
          ...(form.nationality.trim() ? { nationality: form.nationality.trim() } : {}),
          ...(form.dateOfBirth ? { dateOfBirth: form.dateOfBirth } : {}),
          preferences: {
            ...(form.currency ? { currency: form.currency } : {}),
            ...(form.language ? { language: form.language } : {}),
          },
        }),
      });
      signIn(updated); // keeps the header greeting in sync
      setMessage({ ok: true, text: 'Your profile was saved.' });
      router.refresh();
    } catch (cause) {
      setMessage({ ok: false, text: errorMessage(cause) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <div>
        <h2>Profile & preferences</h2>
        <p className="panel-lead">Your email address and role can only be changed by an administrator.</p>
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
          <input className="text-input" value={user.email} disabled />
        </label>
        <label className="control-label">
          Phone
          <input className="text-input" type="tel" placeholder="+201001234567" value={form.phone} onChange={set('phone')} />
        </label>
      </div>
      <div className="form-row">
        <label className="control-label">
          Nationality
          <input className="text-input" maxLength={60} value={form.nationality} onChange={set('nationality')} />
        </label>
        <label className="control-label">
          Date of birth
          <input
            className="text-input"
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            value={form.dateOfBirth}
            onChange={set('dateOfBirth')}
          />
        </label>
      </div>
      <div className="form-row">
        <label className="control-label">
          Preferred currency
          <select className="select-input" value={form.currency} onChange={set('currency')}>
            <option value="">Platform default</option>
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label className="control-label">
          Language
          <select className="select-input" value={form.language} onChange={set('language')}>
            <option value="en">English</option>
            <option value="ar">العربية</option>
            <option value="de">Deutsch</option>
          </select>
        </label>
      </div>
      {message && (
        <p className={message.ok ? 'notice notice-success' : 'form-note form-note-error'} role="status">
          {message.text}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
