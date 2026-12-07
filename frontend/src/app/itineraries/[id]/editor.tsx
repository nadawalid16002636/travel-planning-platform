'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type FormEvent } from 'react';
import { CityPicker, ConfirmButton, CountryPicker } from '@/components/itineraries/pickers';
import { api, errorMessage } from '@/lib/api';
import {
  cityName,
  dateOnly,
  formatDay,
  type City,
  type CityNames,
  type Itinerary,
  type Visibility,
} from '@/lib/itinerary-types';
import { DayCard } from './day-card';

export interface LinkableBooking {
  id: string;
  label: string;
  departureDate: string;
}

/** Shared state for every part of the editor. Each backend call returns the whole updated itinerary. */
interface EditorContextValue {
  itinerary: Itinerary;
  cityNames: CityNames;
  rememberCity: (city: City) => void;
  defaultCurrency: string;
  linkableBookings: LinkableBooking[];
  /** Runs a request that returns the updated itinerary (or { itinerary }) and stores it. */
  mutate: (path: string, init: RequestInit) => Promise<boolean>;
  busy: boolean;
}

const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditor() {
  const value = useContext(EditorContext);
  if (!value) throw new Error('useEditor must be used inside ItineraryEditor');
  return value;
}

export function ItineraryEditor({
  initial,
  initialCityNames,
  countryNames,
  defaultCurrency,
  linkableBookings,
}: {
  initial: Itinerary;
  initialCityNames: CityNames;
  countryNames: Record<string, string>;
  defaultCurrency: string;
  linkableBookings: LinkableBooking[];
}) {
  const [itinerary, setItinerary] = useState(initial);
  const [cityNames, setCityNames] = useState(initialCityNames);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const rememberCity = useCallback((city: City) => {
    setCityNames((names) => (names[city._id] === city.name ? names : { ...names, [city._id]: city.name }));
  }, []);

  const mutate = useCallback(async (path: string, init: RequestInit) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<Itinerary | { itinerary: Itinerary }>(`/itineraries/${initial._id}${path}`, init);
      const next = 'itinerary' in result ? result.itinerary : result;
      if (next && Array.isArray(next.days)) setItinerary(next);
      return true;
    } catch (cause) {
      setError(errorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }, [initial._id]);

  const days = useMemo(() => [...itinerary.days].sort((a, b) => a.order - b.order), [itinerary.days]);
  const lastDate = days.length ? days[days.length - 1].date : itinerary.startDate;

  const context = useMemo(
    () => ({ itinerary, cityNames, rememberCity, defaultCurrency, linkableBookings, mutate, busy }),
    [itinerary, cityNames, rememberCity, defaultCurrency, linkableBookings, mutate, busy],
  );

  return (
    <EditorContext.Provider value={context}>
      <Link className="itn-back" href="/itineraries">
        ← My itineraries
      </Link>
      <div className="itn-heading">
        <div>
          <p className="eyebrow">
            {itinerary.visibility === 'public' ? 'Public itinerary' : 'Private itinerary'} · {days.length} day
            {days.length === 1 ? '' : 's'}
          </p>
          <h1 className="console-title">{itinerary.title}</h1>
          <p className="panel-lead">
            {formatDay(itinerary.startDate)}
            {days.length > 1 ? ` → ${formatDay(lastDate)}` : ''}
          </p>
          {itinerary.clonedFrom?.authorName && (
            <p className="itn-attribution">
              Cloned from{' '}
              {itinerary.clonedFrom.itineraryId ? (
                <Link href={`/itineraries/public/${itinerary.clonedFrom.itineraryId}`}>
                  {itinerary.clonedFrom.authorName}’s itinerary
                </Link>
              ) : (
                `${itinerary.clonedFrom.authorName}’s itinerary`
              )}
            </p>
          )}
        </div>
        <div className="actions-row">
          <Link className="button button-outline button-small" href={`/itineraries/${itinerary._id}/budget`}>
            Budget summary
          </Link>
          <Link className="button button-outline button-small" href={`/itineraries/${itinerary._id}/travel`}>
            Find flights &amp; hotels
          </Link>
          <a className="button button-outline button-small" href={`/api/itineraries/${itinerary._id}/export.pdf`}>
            Export PDF
          </a>
          {itinerary.visibility === 'public' && (
            <Link className="button button-outline button-small" href={`/itineraries/public/${itinerary._id}`}>
              View public page
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="notice itn-error" role="alert">
          {error}
          <button className="button-link" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="notice notice-success" role="status">
          {notice}
        </div>
      )}

      <div className="itn-editor">
        <aside className="itn-side">
          <SettingsPanel countryNames={countryNames} onSaved={() => setNotice('Itinerary details saved.')} />
          <BudgetGlance />
          <DangerPanel />
        </aside>

        <section className="itn-days" aria-label="Days">
          {days.length ? (
            days.map((day, index) => (
              <DayCard
                key={day._id ?? `${day.order}-${day.date}`}
                day={day}
                isFirst={index === 0}
                isLast={index === days.length - 1}
                previousCityId={index > 0 ? days[index - 1].cityId : null}
              />
            ))
          ) : (
            <div className="empty-state">No days yet. Add your first day below.</div>
          )}
          <AddDayForm nextDate={nextDate(itinerary.startDate, days.length)} />
        </section>
      </div>
    </EditorContext.Provider>
  );
}

function nextDate(startDate: string, count: number) {
  const date = new Date(dateOnly(startDate) + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/* ---------- itinerary settings (ITN-01, ITN-20) ---------- */

function SettingsPanel({ countryNames, onSaved }: { countryNames: Record<string, string>; onSaved: () => void }) {
  const router = useRouter();
  const { itinerary, mutate, busy } = useEditor();
  const [title, setTitle] = useState(itinerary.title);
  const [description, setDescription] = useState(itinerary.description ?? '');
  const [countryCodes, setCountryCodes] = useState<string[]>(itinerary.countryCodes ?? []);
  const [names, setNames] = useState(countryNames);
  const [startDate, setStartDate] = useState(dateOnly(itinerary.startDate));
  const [visibility, setVisibility] = useState<Visibility>(itinerary.visibility);
  const [localError, setLocalError] = useState('');

  const dirty =
    title !== itinerary.title ||
    description !== (itinerary.description ?? '') ||
    countryCodes.join() !== (itinerary.countryCodes ?? []).join() ||
    startDate !== dateOnly(itinerary.startDate) ||
    visibility !== itinerary.visibility;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError('');
    if (!title.trim()) return setLocalError('The title cannot be empty.');
    if (!countryCodes.length) return setLocalError('Keep at least one country.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return setLocalError('Choose a start date.');
    const body: Record<string, unknown> = {};
    if (title.trim() !== itinerary.title) body.title = title.trim();
    if (description !== (itinerary.description ?? '')) body.description = description;
    if (countryCodes.join() !== (itinerary.countryCodes ?? []).join()) body.countryCodes = countryCodes;
    if (startDate !== dateOnly(itinerary.startDate)) body.startDate = startDate;
    if (visibility !== itinerary.visibility) body.visibility = visibility;
    if (await mutate('', { method: 'PATCH', body: JSON.stringify(body) })) {
      onSaved();
      router.refresh();
    }
  }

  return (
    <form className="panel stack" onSubmit={save}>
      <h2>Trip details</h2>
      <label className="control-label">
        Title
        <input className="text-input" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="control-label">
        Description
        <textarea className="text-area" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <CountryPicker
        value={countryCodes}
        names={names}
        onChange={(codes, nextNames) => {
          setCountryCodes(codes);
          setNames(nextNames);
        }}
      />
      <label className="control-label">
        Start date
        <input className="text-input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </label>
      {startDate !== dateOnly(itinerary.startDate) && (
        <p className="form-note">Every day’s date will move with the new start date.</p>
      )}
      <fieldset className="itn-radio">
        <legend className="control-label">Visibility</legend>
        <label className="check-line">
          <input type="radio" checked={visibility === 'private'} onChange={() => setVisibility('private')} />
          <span>Private — only you can see it</span>
        </label>
        <label className="check-line">
          <input type="radio" checked={visibility === 'public'} onChange={() => setVisibility('public')} />
          <span>Public — anyone can find, view and clone it</span>
        </label>
      </fieldset>
      {localError && (
        <p className="form-note form-note-error" role="alert">
          {localError}
        </p>
      )}
      <button className="button button-dark" disabled={busy || !dirty}>
        {busy ? 'Saving…' : 'Save details'}
      </button>
    </form>
  );
}

/* ---------- quick totals, computed from the entries on screen ---------- */

function BudgetGlance() {
  const { itinerary } = useEditor();
  const totals = new Map<string, number>();
  const add = (amount: number | undefined, currency: string | undefined) => {
    if (typeof amount !== 'number' || !currency) return;
    totals.set(currency, (totals.get(currency) ?? 0) + amount);
  };
  for (const day of itinerary.days) {
    for (const entry of day.budgetEntries ?? []) add(entry.amount, entry.currency);
    for (const entry of day.transportEntries ?? []) add(entry.amount, entry.currency);
  }
  return (
    <div className="panel">
      <h2>Budget</h2>
      {totals.size ? (
        <ul className="itn-totals">
          {[...totals.entries()].map(([currency, amount]) => (
            <li key={currency}>
              <span>{currency}</span>
              <strong>{new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(amount)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel-lead">No budget entries yet.</p>
      )}
      <Link className="section-link" href={`/itineraries/${itinerary._id}/budget`}>
        Full summary in your currency →
      </Link>
    </div>
  );
}

/* ---------- delete itinerary (ITN-01, GEN-03) ---------- */

function DangerPanel() {
  const router = useRouter();
  const { itinerary } = useEditor();
  const [error, setError] = useState('');
  return (
    <div className="panel danger-panel">
      <h2>Delete itinerary</h2>
      <p className="panel-lead">This removes every day, activity and budget entry. Booked flights are not cancelled.</p>
      <ConfirmButton
        label="Delete itinerary"
        className="button button-danger button-small"
        question="Delete for good?"
        onConfirm={async () => {
          setError('');
          try {
            await api(`/itineraries/${itinerary._id}`, { method: 'DELETE', body: JSON.stringify({ confirmed: true }) });
            router.replace('/itineraries');
            router.refresh();
          } catch (cause) {
            setError(errorMessage(cause));
          }
        }}
      />
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- add a day (ITN-05) ---------- */

function AddDayForm({ nextDate: date }: { nextDate: string }) {
  const { itinerary, cityNames, rememberCity, mutate, busy } = useEditor();
  const days = itinerary.days;
  const lastCity = days.length ? [...days].sort((a, b) => b.order - a.order)[0].cityId : null;
  const [city, setCity] = useState<City | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const cityId = city?._id ?? lastCity;
    if (!cityId) return setError('Choose the city for this day.');
    if (days.length >= 60) return setError('An itinerary can have at most 60 days.');
    const body: Record<string, string> = { cityId };
    if (notes.trim()) body.notes = notes.trim();
    if (await mutate('/days', { method: 'POST', body: JSON.stringify(body) })) {
      setNotes('');
      setCity(null);
    }
  }

  return (
    <form className="panel stack itn-add-day" onSubmit={submit}>
      <h2>Add day {days.length + 1}</h2>
      <p className="panel-lead">{date ? formatDay(date) : ''} · dates follow the start date and the order of days.</p>
      <CityPicker
        value={city?._id ?? ''}
        valueName={city?.name}
        countryCodes={itinerary.countryCodes}
        onChange={(picked) => {
          setCity(picked);
          if (picked) rememberCity(picked);
        }}
      />
      {!city && lastCity && <p className="form-note">Leave empty to stay in {cityName(lastCity, cityNames)}.</p>}
      <label className="control-label">
        Notes <span className="cell-sub">optional</span>
        <textarea className="text-area" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-dark" disabled={busy}>
          {busy ? 'Adding…' : 'Add day'}
        </button>
      </div>
    </form>
  );
}
