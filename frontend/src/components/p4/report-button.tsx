'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/app-shell';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { ReportTarget } from '@/lib/p4';

/** GEN-09. One report per user per post, comment, review or itinerary. */
export function ReportButton({
  targetType,
  targetId,
  authorId,
}: {
  targetType: ReportTarget;
  targetId: string;
  authorId?: string;
}) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);

  if (user && authorId && user.id === authorId) return null;
  if (!user) {
    return (
      <Link className="report-link" href={`/login?next=${encodeURIComponent(pathname)}`}>
        Report
      </Link>
    );
  }
  if (done) return <p className="form-note">Report sent. An admin will review it.</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, reason: reason.trim() }),
      });
      setDone(true);
    } catch (cause) {
      setMessage(
        cause instanceof ApiError && cause.status === 409
          ? 'You have already reported this.'
          : errorMessage(cause),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report-control">
      {!open ? (
        <button className="report-link" type="button" onClick={() => setOpen(true)}>
          Report
        </button>
      ) : (
        <form className="report-form" onSubmit={submit}>
          <label className="control-label">
            Why are you reporting this {targetType}?
            <textarea
              className="text-area"
              required
              minLength={1}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe the problem"
            />
          </label>
          <span className="form-note">{reason.length}/500</span>
          {message && <p className="form-note form-note-error" role="alert">{message}</p>}
          <div className="actions-row">
            <button className="button button-dark button-small" disabled={busy || reason.trim().length === 0}>
              {busy ? 'Sending…' : 'Submit report'}
            </button>
            <button className="button button-outline button-small" type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
