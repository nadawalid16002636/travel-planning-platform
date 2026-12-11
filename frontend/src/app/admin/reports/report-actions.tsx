'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { ReportTarget } from '@/lib/p4';

export function ReportActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function resolve(action: 'dismiss' | 'hide' | 'delete') {
    if (action === 'delete' && !window.confirm('Delete this content? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await api(`/admin/reports/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report-actions">
      <button className="button button-outline button-small" disabled={busy} onClick={() => resolve('dismiss')}>Dismiss</button>
      <button className="button button-outline button-small" disabled={busy} onClick={() => resolve('hide')}>Hide</button>
      <button className="button button-outline button-small" disabled={busy} onClick={() => resolve('delete')}>Delete</button>
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
    </div>
  );
}

/** GEN-10. Hide or delete a post, comment, review or itinerary without a report. */
export function DirectModeration() {
  const router = useRouter();
  const [targetType, setTargetType] = useState<ReportTarget>('review');
  const [targetId, setTargetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function moderate(action: 'hide' | 'delete') {
    if (!/^[a-f\d]{24}$/i.test(targetId.trim())) {
      setError('Enter the content id.');
      return;
    }
    if (action === 'delete' && !window.confirm('Delete this content? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/admin/content/${targetType}/${encodeURIComponent(targetId.trim())}?action=${action}`, { method: 'DELETE' });
      setMessage(`The ${targetType} was ${action === 'hide' ? 'hidden' : 'deleted'}.`);
      setTargetId('');
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="panel direct-moderation"
      onSubmit={(event) => {
        event.preventDefault();
        void moderate('hide');
      }}
    >
      <h2>Hide or delete content directly</h2>
      <p className="panel-lead">Use this when you already know the content id and there is no open report.</p>
      <div className="filter-bar">
        <label className="control-label">
          Type
          <select className="select-input" value={targetType} onChange={(event) => setTargetType(event.target.value as ReportTarget)}>
            <option value="review">Review</option>
            <option value="post">Post</option>
            <option value="comment">Comment</option>
            <option value="itinerary">Itinerary</option>
          </select>
        </label>
        <label className="control-label">
          Content id
          <input className="text-input" value={targetId} onChange={(event) => setTargetId(event.target.value)} placeholder="24-character id" />
        </label>
      </div>
      <div className="actions-row">
        <button className="button button-dark button-small" disabled={busy}>Hide</button>
        <button className="button button-outline button-small" type="button" disabled={busy} onClick={() => moderate('delete')}>
          Delete
        </button>
      </div>
      {message && <p className="form-note">{message}</p>}
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
    </form>
  );
}
