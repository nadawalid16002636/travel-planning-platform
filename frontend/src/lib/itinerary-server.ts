import { ApiError, codeFromBody, messageFromBody } from './api';
import type { City, CityNames, Country, Page } from './itinerary-types';

const BACKEND = (process.env.BACKEND_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

/**
 * Cookie-less backend call for public pages, so Next.js can cache them (ISR).
 * Never use this for private data: no session is sent.
 */
export async function publicApi<T>(path: string, revalidate = 60): Promise<T> {
  const response = await fetch(BACKEND + path, { next: { revalidate } });
  const text = await response.text();
  let body: unknown;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!response.ok) throw new ApiError(messageFromBody(body), response.status, codeFromBody(body));
  return body as T;
}

/** City id → name for the countries of an itinerary (reference data, cached for an hour). */
export async function loadCityNames(countryCodes: readonly string[] | null | undefined): Promise<CityNames> {
  const names: CityNames = {};
  const codes = [...new Set((countryCodes ?? []).map((code) => code.toUpperCase()))].slice(0, 8);
  await Promise.all(
    codes.map(async (code) => {
      for (let page = 1; page <= 5; page += 1) {
        try {
          const result = await publicApi<Page<City>>(`/reference/cities?country=${code}&limit=100&page=${page}`, 3600);
          for (const city of result.data) names[city._id] = city.name;
          if (page * result.limit >= result.total) break;
        } catch {
          break; // names fall back to a prettified id
        }
      }
    }),
  );
  return names;
}

export async function loadCountryNames(): Promise<Record<string, string>> {
  const names: Record<string, string> = {};
  for (let page = 1; page <= 4; page += 1) {
    try {
      const result = await publicApi<Page<Country>>(`/reference/countries?limit=100&page=${page}`, 3600);
      for (const country of result.data) names[country._id] = country.name;
      if (page * result.limit >= result.total) break;
    } catch {
      break;
    }
  }
  return names;
}
