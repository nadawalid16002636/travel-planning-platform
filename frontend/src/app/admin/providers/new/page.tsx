import type { Metadata } from 'next';
import Link from 'next/link';
import { publicApi } from '@/lib/itinerary-server';
import { NewProviderForm, type CountryOption } from './new-provider-form';

export const metadata: Metadata = { title: 'Add airline or hotel', robots: { index: false } };

async function loadCountries(): Promise<CountryOption[]> {
  const all: CountryOption[] = [];
  for (let page = 1; page <= 4; page += 1) {
    const result = await publicApi<{ data: { _id: string; name: string; currency?: string }[]; limit: number; total: number }>(
      `/reference/countries?limit=100&page=${page}`,
      3600,
    );
    all.push(...result.data.map((country) => ({ code: country._id, name: country.name })));
    if (page * result.limit >= result.total) break;
  }
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * FLT-01, HTL-01: the admin creates an airline or a hotel profile (then assigns a moderator).
 * Dynamic SSR under the admin layout; the official country list comes from the reference data.
 */
export default async function NewProviderPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const type = (await searchParams).type === 'airline' ? 'airline' : 'hotel';
  const countries = await loadCountries();
  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Add {type === 'airline' ? 'an airline' : 'a hotel'}</h1>
      <div className="reservation-tabs">
        <Link className={`reservation-tab ${type === 'hotel' ? 'active' : ''}`} href="/admin/providers/new?type=hotel">
          Hotel
        </Link>
        <Link className={`reservation-tab ${type === 'airline' ? 'active' : ''}`} href="/admin/providers/new?type=airline">
          Airline
        </Link>
      </div>
      <NewProviderForm key={type} type={type} countries={countries} />
    </>
  );
}
