'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { HotelCard } from '@/components/hotel-card';
import { api, errorMessage } from '@/lib/api';
import type { Hotel, PageResult } from '@/lib/hotel-types';
import { formatDay, type Page } from '@/lib/itinerary-types';
import { cabinClasses, cabinLabel, duration, localTime, price, type Offer, type OfferPage } from '../../../flights/api';

type Group = {
  cityId: string | null;
  name: string;
  startDayOrder: number;
  endDayOrder: number;
  dayCount: number;
  firstDate: string;
  lastDate: string;
};

type HotelSearch = {
  cityGroup: { checkIn: string; checkOut: string; startDayOrder: number; endDayOrder: number };
  location: { city: string; country: string };
  hotels: PageResult<Hotel>;
};

type FlightSearch = {
  originAirport: { code: string; name: string };
  destinationCity: { name: string };
  departureDate: string;
  returnDate?: string;
  tripType: string;
  options: Array<{ arrivalAirport: { code: string; name: string }; results: { outbound: OfferPage; inbound?: OfferPage } }>;
};

export function TravelSearch({ itineraryId, groups }: { itineraryId: string; groups: Group[] }) {
  return (
    <div className="stack">
      <FlightPanel itineraryId={itineraryId} firstCity={groups[0]} lastDate={groups[groups.length - 1].lastDate} />
      <section className="panel">
        <h2>Hotels for each stay</h2>
        <p className="panel-lead">Consecutive days in the same city are one stay: check in on its first day, check out the day after its last.</p>
        <div className="stack">
          {groups.map((group) => (
            <HotelGroup key={group.startDayOrder} itineraryId={itineraryId} group={group} />
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------- ITN-25 ---------- */

function HotelGroup({ itineraryId, group }: { itineraryId: string; group: Group }) {
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<HotelSearch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  async function search(targetPage = 1) {
    setError('');
    if (rooms > guests) return setError('Each room needs at least one guest.');
    setLoading(true);
    setSearched(true);
    try {
      const params = new URLSearchParams({ guests: String(guests), rooms: String(rooms), page: String(targetPage), limit: '6' });
      setResult(await api<HotelSearch>(`/itineraries/${itineraryId}/city-groups/${group.startDayOrder}/hotels?${params}`));
      setPage(targetPage);
    } catch (cause) {
      setError(errorMessage(cause));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const checkOut = nextDay(group.lastDate);
  const detailSearch = new URLSearchParams({ checkIn: group.firstDate, checkOut, guests: String(guests) }).toString();
  const hotels = result?.hotels;

  return (
    <div className="itn-group">
      <div className="itn-group-head">
        <div>
          <h3>{group.name}</h3>
          <p className="cell-sub">
            {group.startDayOrder === group.endDayOrder ? `Day ${group.startDayOrder}` : `Days ${group.startDayOrder}–${group.endDayOrder}`} ·{' '}
            {formatDay(group.firstDate, { weekday: undefined, year: undefined })} → {formatDay(checkOut, { weekday: undefined, year: undefined })} ·{' '}
            {group.dayCount} night{group.dayCount === 1 ? '' : 's'}
          </p>
        </div>
        <form
          className="itn-inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            search(1);
          }}
        >
          <label className="control-label">
            Guests
            <input className="text-input itn-num" type="number" min={1} max={20} value={guests} onChange={(e) => setGuests(clamp(e.target.value, 1, 20))} />
          </label>
          <label className="control-label">
            Rooms
            <input className="text-input itn-num" type="number" min={1} max={10} value={rooms} onChange={(e) => setRooms(clamp(e.target.value, 1, 10))} />
          </label>
          <button className="button button-dark button-small" disabled={loading}>
            {loading ? 'Searching…' : 'Search hotels'}
          </button>
        </form>
      </div>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      {loading && <div className="loading-state">Looking for available hotels…</div>}
      {!loading && searched && hotels && !hotels.data.length && (
        <div className="empty-state">No hotels have rooms for these dates in {group.name}.</div>
      )}
      {!loading && hotels && hotels.data.length > 0 && (
        <>
          <div className="hotel-grid">
            {hotels.data.map((hotel) => (
              <HotelCard key={hotel._id} hotel={hotel} search={detailSearch} />
            ))}
          </div>
          {hotels.total > hotels.limit && (
            <div className="pager">
              <span>
                {hotels.total} hotels · page {page} of {Math.ceil(hotels.total / hotels.limit)}
              </span>
              <div className="actions-row">
                {page > 1 && (
                  <button className="button button-outline button-small" onClick={() => search(page - 1)}>
                    ← Previous
                  </button>
                )}
                {page * hotels.limit < hotels.total && (
                  <button className="button button-outline button-small" onClick={() => search(page + 1)}>
                    Next →
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- ITN-26 ---------- */

type Airport = { _id: string; name: string; cityId: string };

function FlightPanel({ itineraryId, firstCity, lastDate }: { itineraryId: string; firstCity: Group; lastDate: string }) {
  const [origin, setOrigin] = useState('');
  const [originQuery, setOriginQuery] = useState('');
  const [airports, setAirports] = useState<Airport[]>([]);
  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>('round-trip');
  const [departureDate, setDepartureDate] = useState(firstCity.firstDate);
  const [returnDate, setReturnDate] = useState(lastDate);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [cabinClass, setCabinClass] = useState('economy');
  const [result, setResult] = useState<FlightSearch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (origin && originQuery.toUpperCase().startsWith(origin)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: '8' });
      if (originQuery.trim()) params.set('search', originQuery.trim());
      api<Page<Airport>>(`/reference/airports?${params}`, { signal: controller.signal })
        .then((page) => setAirports(page.data))
        .catch(() => undefined);
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [originQuery, origin]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const code = (origin || originQuery).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) return setError('Choose your departure airport.');
    if (infants > adults) return setError('Each infant must travel with an adult.');
    if (tripType === 'round-trip' && returnDate < departureDate) return setError('The return date must be on or after the departure date.');
    setLoading(true);
    try {
      const params = new URLSearchParams({
        departureAirport: code,
        tripType,
        departureDate,
        adults: String(adults),
        children: String(children),
        infants: String(infants),
        cabinClass,
      });
      if (tripType === 'round-trip') params.set('returnDate', returnDate);
      setResult(await api<FlightSearch>(`/itineraries/${itineraryId}/flight-search?${params}`));
    } catch (cause) {
      setError(errorMessage(cause));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function bookingSearch(arrival: string) {
    const params = new URLSearchParams({
      departureAirport: result?.originAirport.code ?? '',
      arrivalAirport: arrival,
      departureDate: result?.departureDate ?? departureDate,
      tripType: result?.tripType ?? tripType,
      adults: String(adults),
      children: String(children),
      infants: String(infants),
      cabinClass,
    });
    if (result?.returnDate) params.set('returnDate', result.returnDate);
    return '/flights?' + params.toString();
  }

  return (
    <section className="panel">
      <h2>Flights to {firstCity.name}</h2>
      <p className="panel-lead">Arrive for day 1 and, for a round trip, fly back on your last day.</p>
      <form className="stack" onSubmit={submit}>
        <div className="form-row">
          <div className="picker">
            <label className="control-label">
              From (airport)
              <input
                className="text-input"
                placeholder="City, airport or code"
                value={originQuery}
                onChange={(e) => {
                  setOriginQuery(e.target.value);
                  setOrigin('');
                }}
              />
            </label>
            {!origin && originQuery && airports.length > 0 && (
              <ul className="picker-list" role="listbox">
                {airports.map((airport) => (
                  <li key={airport._id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOrigin(airport._id);
                        setOriginQuery(`${airport._id} · ${airport.name}`);
                      }}
                    >
                      {airport.name} <span className="picker-meta">{airport._id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <label className="control-label">
            Trip
            <select className="select-input" value={tripType} onChange={(e) => setTripType(e.target.value as 'one-way' | 'round-trip')}>
              <option value="round-trip">Round trip</option>
              <option value="one-way">One way</option>
            </select>
          </label>
        </div>
        <div className="form-row">
          <label className="control-label">
            Depart
            <input className="text-input" type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
          </label>
          {tripType === 'round-trip' && (
            <label className="control-label">
              Return
              <input className="text-input" type="date" min={departureDate} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
            </label>
          )}
        </div>
        <div className="itn-inline-form">
          <label className="control-label">
            Adults
            <input className="text-input itn-num" type="number" min={1} max={9} value={adults} onChange={(e) => setAdults(clamp(e.target.value, 1, 9))} />
          </label>
          <label className="control-label">
            Children
            <input className="text-input itn-num" type="number" min={0} max={9} value={children} onChange={(e) => setChildren(clamp(e.target.value, 0, 9))} />
          </label>
          <label className="control-label">
            Infants
            <input className="text-input itn-num" type="number" min={0} max={9} value={infants} onChange={(e) => setInfants(clamp(e.target.value, 0, 9))} />
          </label>
          <label className="control-label">
            Cabin
            <select className="select-input" value={cabinClass} onChange={(e) => setCabinClass(e.target.value)}>
              {cabinClasses.map((cabin) => (
                <option key={cabin} value={cabin}>
                  {cabinLabel(cabin)}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-dark" disabled={loading}>
            {loading ? 'Searching…' : 'Search flights'}
          </button>
        </div>
      </form>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      {loading && <div className="loading-state">Searching flights…</div>}
      {!loading && result && (
        <div className="stack itn-flight-results">
          {result.options.map((option) => (
            <div key={option.arrivalAirport.code} className="itn-group">
              <div className="itn-group-head">
                <h3>
                  {result.originAirport.code} → {option.arrivalAirport.code}{' '}
                  <span className="cell-sub">{option.arrivalAirport.name}</span>
                </h3>
                <Link className="button button-outline button-small" href={bookingSearch(option.arrivalAirport.code)}>
                  Open in flight search to book
                </Link>
              </div>
              <OfferList title={`Outbound · ${formatDay(result.departureDate)}`} offers={option.results.outbound?.items ?? []} />
              {result.returnDate && (
                <OfferList title={`Return · ${formatDay(result.returnDate)}`} offers={option.results.inbound?.items ?? []} />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function OfferList({ title, offers }: { title: string; offers: Offer[] }) {
  return (
    <div>
      <p className="itn-subtitle">{title}</p>
      {offers.length ? (
        <ul className="itn-offers">
          {offers.slice(0, 5).map((offer) => (
            <li key={offer._id + offer.cabins.cabinClass}>
              <span className="cell-main">
                {offer.airline?.[0]?.name ?? 'Airline'} {offer.flightNumber}
              </span>
              <span>
                {localTime(offer.departureAt, offer.departureTimeZone)} → {localTime(offer.arrivalAt, offer.arrivalTimeZone)}
              </span>
              <span className="cell-sub">
                {duration(offer.durationMinutes)} · {cabinLabel(offer.cabins.cabinClass)} · {offer.availableSeats} seats left
              </span>
              <strong>{price(offer.cabins.priceMinor, offer.cabins.currency)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="itn-empty">No flights on this date.</p>
      )}
    </div>
  );
}

function clamp(value: string, min: number, max: number) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
}

function nextDay(date: string) {
  const value = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(value.getTime())) return date;
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}
