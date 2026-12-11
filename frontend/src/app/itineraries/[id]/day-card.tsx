'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { CityPicker, ConfirmButton, CurrencySelect } from '@/components/itineraries/pickers';
import {
  CATEGORY_LABEL,
  DAY_BUDGET_CATEGORIES,
  cityName,
  dateOnly,
  formatDay,
  formatMoney,
  imageIdFromUrl,
  type Activity,
  type City,
  type DayBudgetCategory,
  type ItineraryDay,
} from '@/lib/itinerary-types';
import { useEditor } from './editor';

type Tab = 'activities' | 'budget' | 'transport' | 'bookings';

export function DayCard({
  day,
  isFirst,
  isLast,
  previousCityId,
}: {
  day: ItineraryDay;
  isFirst: boolean;
  isLast: boolean;
  previousCityId: string | null;
}) {
  const { itinerary, cityNames, rememberCity, mutate, busy } = useEditor();
  const [editing, setEditing] = useState(false);
  const [city, setCity] = useState<City | null>(null);
  const [notes, setNotes] = useState(day.notes ?? '');
  const [tab, setTab] = useState<Tab>('activities');
  const base = `/days/${day.order}`;
  const total = itinerary.days.length;
  const counts: Record<Tab, number> = {
    activities: day.activities?.length ?? 0,
    budget: day.budgetEntries?.length ?? 0,
    transport: day.transportEntries?.length ?? 0,
    bookings: day.bookingAssociations?.length ?? 0,
  };

  async function saveDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: Record<string, string> = {};
    if (city && city._id !== day.cityId) body.cityId = city._id;
    if (notes !== (day.notes ?? '')) body.notes = notes;
    if (!Object.keys(body).length) return setEditing(false);
    if (await mutate(base, { method: 'PATCH', body: JSON.stringify(body) })) setEditing(false);
  }

  const move = (newDayOrder: number) =>
    mutate(`${base}/move`, { method: 'POST', body: JSON.stringify({ newDayOrder }) });

  return (
    <article className="panel itn-day" aria-labelledby={`day-${day.order}`}>
      <header className="itn-day-head">
        <div className="itn-day-badge">
          <span>Day</span>
          <strong>{day.order}</strong>
        </div>
        <div className="itn-day-title">
          <h2 id={`day-${day.order}`}>{day.cityId ? cityName(day.cityId, cityNames) : day.legacyData?.city ?? 'No city'}</h2>
          <p className="panel-lead">{formatDay(day.date)}</p>
        </div>
        <div className="actions-row itn-day-actions">
          {total > 1 && (
            <select
              className="select-input itn-move"
              aria-label={`Move day ${day.order} to position`}
              value={day.order}
              disabled={busy}
              onChange={(event) => move(Number(event.target.value))}
            >
              {Array.from({ length: total }, (_, index) => index + 1).map((position) => (
                <option key={position} value={position}>
                  {position === day.order ? `Position ${position}` : `Move to ${position}`}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="button button-outline button-small"
            aria-label={`Move day ${day.order} up`}
            disabled={busy || isFirst}
            onClick={() => move(day.order - 1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="button button-outline button-small"
            aria-label={`Move day ${day.order} down`}
            disabled={busy || isLast}
            onClick={() => move(day.order + 1)}
          >
            ↓
          </button>
          <button type="button" className="button button-outline button-small" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Close' : 'Edit day'}
          </button>
          <ConfirmButton
            label="Delete"
            question={`Delete day ${day.order}? Later days move up.`}
            onConfirm={async () => {
              await mutate(base, { method: 'DELETE', body: JSON.stringify({ confirmed: true }) });
            }}
          />
        </div>
      </header>

      {day.notes && !editing && <p className="itn-notes">{day.notes}</p>}

      {editing && (
        <form className="itn-subform stack" onSubmit={saveDay}>
          <CityPicker
            label="City"
            value={city?._id ?? day.cityId ?? ''}
            valueName={city?.name ?? (day.cityId ? cityName(day.cityId, cityNames) : '')}
            countryCodes={itinerary.countryCodes}
            onChange={(picked) => {
              setCity(picked);
              if (picked) rememberCity(picked);
            }}
          />
          <label className="control-label">
            Notes
            <textarea className="text-area" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="actions-row">
            <button className="button button-dark button-small" disabled={busy}>
              Save day
            </button>
          </div>
        </form>
      )}

      <div className="reservation-tabs itn-tabs" role="tablist">
        {(['activities', 'budget', 'transport', 'bookings'] as Tab[]).map((name) => (
          <button
            key={name}
            role="tab"
            type="button"
            aria-selected={tab === name}
            className={`reservation-tab ${tab === name ? 'active' : ''}`}
            onClick={() => setTab(name)}
          >
            {name === 'bookings' ? 'Linked bookings' : name[0].toUpperCase() + name.slice(1)}
            {counts[name] ? ` (${counts[name]})` : ''}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === 'activities' && <ActivitiesSection day={day} />}
        {tab === 'budget' && <BudgetSection day={day} />}
        {tab === 'transport' && <TransportSection day={day} previousCityId={previousCityId} />}
        {tab === 'bookings' && <BookingsSection day={day} />}
      </div>
    </article>
  );
}

/* ---------- activities (ITN-10, ITN-12) ---------- */

function ActivitiesSection({ day }: { day: ItineraryDay }) {
  const [adding, setAdding] = useState(false);
  const activities = [...(day.activities ?? [])].sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  return (
    <div className="stack">
      {activities.length ? (
        activities.map((activity) => <ActivityItem key={activity._id} day={day} activity={activity} />)
      ) : (
        <p className="itn-empty">No activities planned for this day.</p>
      )}
      {adding ? (
        <ActivityForm day={day} onDone={() => setAdding(false)} />
      ) : (
        <div>
          <button type="button" className="button button-outline button-small" onClick={() => setAdding(true)}>
            + Add activity
          </button>
        </div>
      )}
    </div>
  );
}

function ActivityItem({ day, activity }: { day: ItineraryDay; activity: Activity }) {
  const { mutate } = useEditor();
  const [editing, setEditing] = useState(false);
  const base = `/days/${day.order}/activities/${activity._id}`;
  if (editing) return <ActivityForm day={day} activity={activity} onDone={() => setEditing(false)} />;
  const time = [activity.startTime, activity.endTime].filter(Boolean).join(' – ');
  return (
    <div className="itn-activity">
      <div className="itn-activity-main">
        <div>
          {time && <span className="itn-time">{time}</span>}
          <h3>{activity.title}</h3>
          {activity.location && <p className="cell-sub">📍 {activity.location}</p>}
          {activity.description && <p className="itn-activity-text">{activity.description}</p>}
        </div>
        <div className="itn-activity-side">
          {activity.cost && <strong>{formatMoney(activity.cost.amount, activity.cost.currency)}</strong>}
          <div className="actions-row">
            <button type="button" className="button-link" onClick={() => setEditing(true)}>
              Edit
            </button>
            <ConfirmButton
              label="Delete"
              className="button-link itn-danger-link"
              question="Delete this activity?"
              onConfirm={async () => {
                await mutate(base, { method: 'DELETE' });
              }}
            />
          </div>
        </div>
      </div>
      <ActivityImages day={day} activity={activity} />
    </div>
  );
}

function ActivityImages({ day, activity }: { day: ItineraryDay; activity: Activity }) {
  const { mutate, busy } = useEditor();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const base = `/days/${day.order}/activities/${activity._id}/images`;
  const images = activity.images ?? [];

  async function upload(file: File | undefined) {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setError('Only JPG and PNG images are accepted.');
    if (file.size > 5 * 1024 * 1024) return setError('Images must be 5 MB or smaller.');
    const form = new FormData();
    form.append('file', file);
    await mutate(base, { method: 'POST', body: form });
    if (input.current) input.current.value = '';
  }

  return (
    <div className="itn-images">
      {images.map((url) => (
        <figure key={url} className="itn-thumb">
          {/* eslint-disable-next-line @next/next/no-img-element -- images are served by the backend upload route */}
          <img src={url} alt={`Photo for ${activity.title}`} loading="lazy" />
          <ConfirmButton
            label="×"
            className="itn-thumb-remove"
            question="Remove photo?"
            confirmLabel="Remove"
            onConfirm={async () => {
              await mutate(`${base}/${encodeURIComponent(imageIdFromUrl(url))}`, { method: 'DELETE' });
            }}
          />
        </figure>
      ))}
      {images.length < 5 && (
        <label className="itn-upload">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png"
            disabled={busy}
            onChange={(event) => upload(event.target.files?.[0])}
          />
          <span>+ Photo</span>
        </label>
      )}
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ActivityForm({ day, activity, onDone }: { day: ItineraryDay; activity?: Activity; onDone: () => void }) {
  const { mutate, busy, defaultCurrency } = useEditor();
  const [title, setTitle] = useState(activity?.title ?? '');
  const [description, setDescription] = useState(activity?.description ?? '');
  const [location, setLocation] = useState(activity?.location ?? '');
  const [startTime, setStartTime] = useState(activity?.startTime ?? '');
  const [endTime, setEndTime] = useState(activity?.endTime ?? '');
  const [amount, setAmount] = useState(activity?.cost ? String(activity.cost.amount) : '');
  const [currency, setCurrency] = useState(activity?.cost?.currency ?? defaultCurrency);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!title.trim()) return setError('Give the activity a name.');
    if (startTime && endTime && endTime < startTime) return setError('The end time must be after the start time.');
    const cost = amount.trim() === '' ? undefined : Number(amount);
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) return setError('The cost must be zero or more.');
    const body: Record<string, unknown> = {
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      startTime,
      endTime,
    };
    if (!activity) for (const key of ['description', 'location', 'startTime', 'endTime']) if (!body[key]) delete body[key];
    if (cost !== undefined) body.cost = { amount: cost, currency };
    const path = activity ? `/days/${day.order}/activities/${activity._id}` : `/days/${day.order}/activities`;
    if (await mutate(path, { method: activity ? 'PATCH' : 'POST', body: JSON.stringify(body) })) onDone();
  }

  return (
    <form className="itn-subform stack" onSubmit={submit}>
      <label className="control-label">
        Activity
        <input className="text-input" value={title} required placeholder="e.g. Egyptian Museum" onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="form-row">
        <label className="control-label">
          Starts
          <input className="text-input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>
        <label className="control-label">
          Ends
          <input className="text-input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
      </div>
      <label className="control-label">
        Location <span className="cell-sub">optional</span>
        <input className="text-input" value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>
      <label className="control-label">
        Notes <span className="cell-sub">optional</span>
        <textarea className="text-area" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="form-row">
        <label className="control-label">
          Cost <span className="cell-sub">optional</span>
          <input
            className="text-input"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <CurrencySelect value={currency} onChange={setCurrency} />
      </div>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark button-small" disabled={busy}>
          {activity ? 'Save activity' : 'Add activity'}
        </button>
        <button type="button" className="button button-outline button-small" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/* ---------- day budget entries (ITN-14) ---------- */

function BudgetSection({ day }: { day: ItineraryDay }) {
  const { mutate, busy, defaultCurrency } = useEditor();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<DayBudgetCategory>('food');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const entries = day.budgetEntries ?? [];

  function reset() {
    setEditingId(null);
    setCategory('food');
    setAmount('');
    setDescription('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const value = Number(amount);
    if (amount.trim() === '' || !Number.isFinite(value) || value < 0) return setError('Enter an amount of zero or more.');
    const body: Record<string, unknown> = { category, amount: value, currency };
    if (description.trim() || editingId) body.description = description.trim();
    const path = `/days/${day.order}/budget-entries${editingId ? '/' + editingId : ''}`;
    if (await mutate(path, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(body) })) reset();
  }

  return (
    <div className="stack">
      {entries.length ? (
        <table className="data-table itn-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Note</th>
              <th>Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry._id}>
                <td>{CATEGORY_LABEL[entry.category] ?? entry.category}</td>
                <td>{entry.description || '—'}</td>
                <td className="cell-main">{formatMoney(entry.amount, entry.currency)}</td>
                <td className="itn-row-actions">
                  <button
                    type="button"
                    className="button-link"
                    onClick={() => {
                      setEditingId(entry._id);
                      setCategory(entry.category);
                      setAmount(String(entry.amount));
                      setCurrency(entry.currency);
                      setDescription(entry.description ?? '');
                    }}
                  >
                    Edit
                  </button>
                  <ConfirmButton
                    label="Delete"
                    className="button-link itn-danger-link"
                    question="Delete entry?"
                    onConfirm={async () => {
                      await mutate(`/days/${day.order}/budget-entries/${entry._id}`, { method: 'DELETE' });
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="itn-empty">No budget entries for this day.</p>
      )}
      <form className="itn-subform itn-inline-form" onSubmit={submit}>
        <label className="control-label">
          Category
          <select className="select-input" value={category} onChange={(e) => setCategory(e.target.value as DayBudgetCategory)}>
            {DAY_BUDGET_CATEGORIES.map((name) => (
              <option key={name} value={name}>
                {CATEGORY_LABEL[name]}
              </option>
            ))}
          </select>
        </label>
        <label className="control-label">
          Amount
          <input
            className="text-input"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <CurrencySelect value={currency} onChange={setCurrency} />
        <label className="control-label itn-grow">
          Note
          <input className="text-input" value={description} placeholder="optional" onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="actions-row">
          <button className="button button-dark button-small" disabled={busy}>
            {editingId ? 'Save' : 'Add'}
          </button>
          {editingId && (
            <button type="button" className="button button-outline button-small" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- intercity transport costs (ITN-16) ---------- */

const MODES = ['Flight', 'Train', 'Bus', 'Car', 'Ferry', 'Taxi'];

function TransportSection({ day, previousCityId }: { day: ItineraryDay; previousCityId: string | null }) {
  const { itinerary, mutate, busy, defaultCurrency, cityNames, rememberCity } = useEditor();
  const entries = day.transportEntries ?? [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mode, setMode] = useState('Train');
  const [from, setFrom] = useState<{ id: string; name: string } | null>(
    previousCityId && previousCityId !== day.cityId ? { id: previousCityId, name: cityName(previousCityId, cityNames) } : null,
  );
  const [to, setTo] = useState<{ id: string; name: string } | null>(
    day.cityId ? { id: day.cityId, name: cityName(day.cityId, cityNames) } : null,
  );
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [error, setError] = useState('');

  function reset() {
    setEditingId(null);
    setAmount('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!mode.trim()) return setError('Enter how you travel.');
    if (!from || !to) return setError('Choose both cities.');
    if (from.id === to.id) return setError('The two cities must be different.');
    const value = Number(amount);
    if (amount.trim() === '' || !Number.isFinite(value) || value < 0) return setError('Enter an amount of zero or more.');
    const body = { mode: mode.trim(), fromCityId: from.id, toCityId: to.id, amount: value, currency };
    const path = `/days/${day.order}/transport-entries${editingId ? '/' + editingId : ''}`;
    if (await mutate(path, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(body) })) reset();
  }

  const pick = (setter: typeof setFrom) => (city: City | null) => {
    setter(city ? { id: city._id, name: city.name } : null);
    if (city) rememberCity(city);
  };

  return (
    <div className="stack">
      {entries.length ? (
        <table className="data-table itn-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>Mode</th>
              <th>Cost</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry._id}>
                <td>
                  {cityName(entry.fromCityId, cityNames)} → {cityName(entry.toCityId, cityNames)}
                </td>
                <td>{entry.mode}</td>
                <td className="cell-main">{formatMoney(entry.amount, entry.currency)}</td>
                <td className="itn-row-actions">
                  <button
                    type="button"
                    className="button-link"
                    onClick={() => {
                      setEditingId(entry._id);
                      setMode(entry.mode);
                      setFrom({ id: entry.fromCityId, name: cityName(entry.fromCityId, cityNames) });
                      setTo({ id: entry.toCityId, name: cityName(entry.toCityId, cityNames) });
                      setAmount(String(entry.amount));
                      setCurrency(entry.currency);
                    }}
                  >
                    Edit
                  </button>
                  <ConfirmButton
                    label="Delete"
                    className="button-link itn-danger-link"
                    question="Delete cost?"
                    onConfirm={async () => {
                      await mutate(`/days/${day.order}/transport-entries/${entry._id}`, { method: 'DELETE' });
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="itn-empty">No intercity travel costs on this day.</p>
      )}
      <form className="itn-subform stack" onSubmit={submit}>
        <div className="form-row">
          <CityPicker label="From" value={from?.id ?? ''} valueName={from?.name} countryCodes={itinerary.countryCodes} onChange={pick(setFrom)} />
          <CityPicker label="To" value={to?.id ?? ''} valueName={to?.name} countryCodes={itinerary.countryCodes} onChange={pick(setTo)} />
        </div>
        <div className="itn-inline-form">
          <label className="control-label">
            Mode
            <input className="text-input" list="itn-modes" value={mode} onChange={(e) => setMode(e.target.value)} />
            <datalist id="itn-modes">
              {MODES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </label>
          <label className="control-label">
            Cost
            <input
              className="text-input"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <CurrencySelect value={currency} onChange={setCurrency} />
          <div className="actions-row">
            <button className="button button-dark button-small" disabled={busy}>
              {editingId ? 'Save' : 'Add cost'}
            </button>
            {editingId && (
              <button type="button" className="button button-outline button-small" onClick={reset}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- linked flight bookings (ITN-27) ---------- */

function BookingsSection({ day }: { day: ItineraryDay }) {
  const { itinerary, linkableBookings, mutate, busy } = useEditor();
  const linkedHere = day.bookingAssociations ?? [];
  const linkedAnywhere = new Set(itinerary.days.flatMap((d) => (d.bookingAssociations ?? []).map((b) => b.bookingId)));
  const available = linkableBookings
    .filter((booking) => !linkedAnywhere.has(booking.id))
    .sort((a, b) => Number(b.departureDate === dateOnly(day.date)) - Number(a.departureDate === dateOnly(day.date)));
  const [selected, setSelected] = useState('');
  const labelFor = (id: string) => linkableBookings.find((b) => b.id === id)?.label ?? `Flight booking ${id.slice(-6)}`;

  return (
    <div className="stack">
      {linkedHere.length ? (
        <ul className="itn-linked">
          {linkedHere.map((link) => (
            <li key={link.bookingId}>
              <span>✈ {labelFor(link.bookingId)}</span>
              <span className="actions-row">
                <Link className="button-link" href={`/flights/bookings/${link.bookingId}`}>
                  View booking
                </Link>
                <ConfirmButton
                  label="Unlink"
                  className="button-link itn-danger-link"
                  question="Unlink? The booking itself stays."
                  confirmLabel="Unlink"
                  onConfirm={async () => {
                    await mutate(`/days/${day.order}/bookings/${link.bookingId}`, { method: 'DELETE' });
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="itn-empty">No bookings linked to this day.</p>
      )}
      {available.length ? (
        <form
          className="itn-subform itn-inline-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!selected) return;
            if (await mutate(`/days/${day.order}/bookings`, { method: 'POST', body: JSON.stringify({ bookingId: selected }) })) {
              setSelected('');
            }
          }}
        >
          <label className="control-label itn-grow">
            Link a confirmed flight
            <select className="select-input" value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose a booking…</option>
              {available.map((booking) => (
                <option key={booking.id} value={booking.id}>
                  {booking.label}
                  {booking.departureDate === dateOnly(day.date) ? ' (departs this day)' : ''}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-dark button-small" disabled={busy || !selected}>
            Link
          </button>
        </form>
      ) : (
        <p className="form-note">
          Confirmed upcoming flight bookings can be linked to the day they depart.{' '}
          <Link href="/flights">Find a flight</Link>
        </p>
      )}
    </div>
  );
}
