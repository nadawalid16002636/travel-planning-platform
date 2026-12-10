'use client';

import { useEffect, useId, useState } from 'react';
import { api } from '@/lib/api';
import type { City, Country, Page } from '@/lib/itinerary-types';

/* ---------- currencies (shared, loaded once per page) ---------- */

let currencyCache: Promise<string[]> | null = null;

function loadCurrencies(): Promise<string[]> {
  if (!currencyCache) {
    currencyCache = (async () => {
      const codes: string[] = [];
      for (let page = 1; page <= 4; page += 1) {
        const result = await api<Page<{ _id: string }>>(`/reference/currencies?limit=100&page=${page}`);
        codes.push(...result.data.map((item) => item._id));
        if (page * result.limit >= result.total) break;
      }
      return codes.sort();
    })().catch((error) => {
      currencyCache = null;
      throw error;
    });
  }
  return currencyCache;
}

/** Supported currencies from the seeded reference data (Countries.csv). */
export function CurrencySelect({
  value,
  onChange,
  name,
  label = 'Currency',
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  name?: string;
  label?: string;
  required?: boolean;
}) {
  const [codes, setCodes] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    loadCurrencies()
      .then((list) => active && setCodes(list))
      .catch(() => active && setCodes([]));
    return () => {
      active = false;
    };
  }, []);
  const options = codes.length ? codes : value ? [value] : [];
  return (
    <label className="control-label">
      {label}
      <select
        className="select-input"
        name={name}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      >
        {!value && <option value="">Choose…</option>}
        {options.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
        {value && codes.length > 0 && !codes.includes(value) && <option value={value}>{value}</option>}
      </select>
    </label>
  );
}

/* ---------- city search ---------- */

/**
 * Searches the seeded cities (GEN-12). When the itinerary has exactly one country the search is
 * limited to it; otherwise the country code is shown next to each result.
 */
export function CityPicker({
  label = 'City',
  value,
  valueName,
  countryCodes,
  onChange,
  required,
}: {
  label?: string;
  value: string;
  valueName?: string;
  countryCodes?: string[] | null;
  onChange: (city: City | null) => void;
  required?: boolean;
}) {
  const listId = useId();
  const [query, setQuery] = useState(valueName ?? '');
  const [results, setResults] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const countriesKey = (countryCodes ?? []).join(',').toUpperCase();

  // Keep the text in step with the chosen city when the parent changes it (no effect needed).
  const [shownName, setShownName] = useState(valueName);
  if (shownName !== valueName) {
    setShownName(valueName);
    if (valueName) setQuery(valueName); // clearing the choice while typing keeps the typed text
  }

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: '10' });
      if (query.trim()) params.set('search', query.trim());
      const allowedCodes = countriesKey ? countriesKey.split(',') : [];
      if (allowedCodes.length === 1) params.set('country', allowedCodes[0]);
      api<Page<City>>('/reference/cities?' + params.toString(), { signal: controller.signal })
        .then((page) => {
          const allowed = allowedCodes.length
            ? page.data.filter((city) => allowedCodes.includes(city.countryCode.toUpperCase()))
            : page.data;
          setResults(allowed.length ? allowed : page.data);
          setError('');
        })
        .catch((cause: unknown) => {
          if ((cause as Error)?.name !== 'AbortError') setError('Could not load cities.');
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, countriesKey]);

  return (
    <div className="picker">
      <label className="control-label">
        {label}
        <input
          className="text-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder="Search a city…"
          value={query}
          required={required && !value}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            if (value) onChange(null);
          }}
        />
      </label>
      {open && (
        <ul className="picker-list" id={listId} role="listbox">
          {error && <li className="picker-empty">{error}</li>}
          {!error && !results.length && <li className="picker-empty">No matching cities.</li>}
          {results.map((city) => (
            <li key={city._id} role="option" aria-selected={city._id === value}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(city);
                  setQuery(city.name);
                  setOpen(false);
                }}
              >
                {city.name} <span className="picker-meta">{city.countryCode}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- multi-country selection ---------- */

export function CountryPicker({
  value,
  names,
  onChange,
}: {
  value: string[];
  names: Record<string, string>;
  onChange: (codes: string[], names: Record<string, string>) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Country[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: '10' });
      if (query.trim()) params.set('search', query.trim());
      api<Page<Country>>('/reference/countries?' + params.toString(), { signal: controller.signal })
        .then((page) => setResults(page.data))
        .catch(() => undefined);
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  return (
    <div className="picker">
      <label className="control-label">
        Countries
        <input
          className="text-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          placeholder={value.length ? 'Add another country…' : 'Search a country…'}
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
      </label>
      {value.length > 0 && (
        <div className="chip-row">
          {value.map((code) => (
            <span className="chip" key={code}>
              {names[code] ?? code}
              <button
                type="button"
                aria-label={`Remove ${names[code] ?? code}`}
                onClick={() => onChange(value.filter((item) => item !== code), names)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {open && (
        <ul className="picker-list" id={listId} role="listbox">
          {!results.length && <li className="picker-empty">No matching countries.</li>}
          {results.map((country) => (
            <li key={country._id} role="option" aria-selected={value.includes(country._id)}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (!value.includes(country._id)) {
                    onChange([...value, country._id], { ...names, [country._id]: country.name });
                  }
                  setQuery('');
                  setOpen(false);
                }}
              >
                {country.name} <span className="picker-meta">{country._id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- inline confirmation for destructive actions (GEN-03) ---------- */

export function ConfirmButton({
  label,
  confirmLabel = 'Yes, delete',
  question = 'Are you sure?',
  onConfirm,
  className = 'button button-outline button-small',
  disabled,
}: {
  label: string;
  confirmLabel?: string;
  question?: string;
  onConfirm: () => void | Promise<void>;
  className?: string;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="confirm-inline" role="group" aria-label={question}>
      <span>{question}</span>
      <button
        type="button"
        className="button button-danger button-small"
        disabled={working}
        onClick={async () => {
          setWorking(true);
          try {
            await onConfirm();
          } finally {
            setWorking(false);
            setAsking(false);
          }
        }}
      >
        {working ? 'Working…' : confirmLabel}
      </button>
      <button type="button" className="button button-outline button-small" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
