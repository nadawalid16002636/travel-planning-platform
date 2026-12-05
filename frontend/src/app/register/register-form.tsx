'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/lib/hotel-types';
import { homeFor, PASSWORD_RULE, passwordProblem } from '@/lib/roles';

const empty = { firstName: '', lastName: '', email: '', phone: '', password: '', confirm: '' };

export function RegisterForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [form, setForm] = useState(empty);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key: keyof typeof empty) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    // Friendly checks only; the backend validates the same rules (ACC-01).
    const problem = passwordProblem(form.password);
    if (problem) return setError(problem);
    if (form.password !== form.confirm) return setError('The two passwords do not match.');
    if (!acceptTerms) return setError('Please accept the terms and privacy policy.');

    setSubmitting(true);
    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
          acceptTerms,
        }),
      });
      // Sign the new traveler in straight away.
      const result = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.trim(), password: form.password }),
      });
      signIn(result.user);
      router.replace(homeFor(result.user));
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit} noValidate>
      <div className="form-row">
        <label className="control-label">
          First name
          <input className="text-input" required maxLength={50} autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
        </label>
        <label className="control-label">
          Last name
          <input className="text-input" required maxLength={50} autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
        </label>
      </div>
      <label className="control-label">
        Email address
        <input className="text-input" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
      </label>
      <label className="control-label">
        Phone (optional)
        <input className="text-input" type="tel" autoComplete="tel" placeholder="+201001234567" value={form.phone} onChange={set('phone')} />
      </label>
      <label className="control-label">
        Password
        <input className="text-input" type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={form.password} onChange={set('password')} />
      </label>
      <p className="form-note">{PASSWORD_RULE}</p>
      <label className="control-label">
        Confirm password
        <input className="text-input" type="password" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
      </label>
      <label className="check-line">
        <input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} />
        <span>I accept the terms of use and the privacy policy.</span>
      </label>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-dark button-full" disabled={submitting}>
        {submitting ? 'Creating your account…' : 'Create account'}
      </button>
      <p className="form-note">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </form>
  );
}
