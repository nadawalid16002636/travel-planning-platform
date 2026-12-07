'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/lib/hotel-types';
import { homeFor, PASSWORD_RULE, passwordProblem } from '@/lib/roles';

export function PasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const { signIn } = useAuth();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const problem = passwordProblem(newPassword);
    if (problem) return setMessage({ ok: false, text: problem });
    if (newPassword !== confirm) return setMessage({ ok: false, text: 'The two new passwords do not match.' });
    if (newPassword === currentPassword) {
      return setMessage({ ok: false, text: 'The new password must be different from the current one.' });
    }
    setSaving(true);
    try {
      await api('/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const me = await api<User>('/auth/me');
      signIn(me);
      setCurrent('');
      setNew('');
      setConfirm('');
      if (forced) {
        router.replace(homeFor(me));
        router.refresh();
        return;
      }
      setMessage({ ok: true, text: 'Password changed. Your other sessions were signed out.' });
    } catch (cause) {
      setMessage({ ok: false, text: errorMessage(cause) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <div>
        <h2>{forced ? 'Set a new password to continue' : 'Change password'}</h2>
        <p className="panel-lead">
          {forced
            ? 'Your password was set by an administrator. Choose your own password before using the platform.'
            : 'Changing your password signs you out on your other devices.'}
        </p>
      </div>
      {forced && <p className="notice">You need to change your password before you can continue.</p>}
      <label className="control-label">
        {forced ? 'Temporary password' : 'Current password'}
        <input
          className="text-input"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </label>
      <label className="control-label">
        New password
        <input
          className="text-input"
          type="password"
          required
          minLength={8}
          maxLength={64}
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNew(event.target.value)}
        />
      </label>
      <p className="form-note">{PASSWORD_RULE}</p>
      <label className="control-label">
        Confirm new password
        <input
          className="text-input"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </label>
      {message && (
        <p className={message.ok ? 'notice notice-success' : 'form-note form-note-error'} role="status">
          {message.text}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={saving}>
          {saving ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  );
}
