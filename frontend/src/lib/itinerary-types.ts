/** Shapes returned by the NestJS itineraries module (ITN-01 … ITN-28). */

export type Visibility = 'private' | 'public';

export const DAY_BUDGET_CATEGORIES = ['food', 'accommodation', 'local_transportation', 'activities'] as const;
export type DayBudgetCategory = (typeof DAY_BUDGET_CATEGORIES)[number];
export type BudgetCategory = DayBudgetCategory | 'intercity_transportation';

export const CATEGORY_LABEL: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transportation: 'Local transport',
  activities: 'Activities',
  intercity_transportation: 'Intercity transport',
};

export interface Money {
  amount: number;
  currency: string;
}

export interface Activity {
  _id: string;
  title: string;
  description?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  cost?: Money;
  images: string[];
}

export interface DayBudgetEntry extends Money {
  _id: string;
  category: DayBudgetCategory;
  description?: string;
}

export interface TransportEntry extends Money {
  _id: string;
  mode: string;
  fromCityId: string;
  toCityId: string;
}

export interface LinkedBooking {
  type: 'flight';
  bookingId: string;
  status?: string;
  amount?: number;
  currency?: string;
}

export interface ItineraryDay {
  _id?: string;
  order: number;
  date: string;
  cityId: string | null;
  notes?: string;
  activities: Activity[];
  images: string[];
  budgetEntries: DayBudgetEntry[];
  transportEntries: TransportEntry[];
  bookingAssociations: LinkedBooking[];
  legacyData?: { city?: string };
  cityInfo?: CityInfo | null;
}

export interface Itinerary {
  _id: string;
  userId: string;
  title: string;
  description?: string;
  countryCodes: string[] | null;
  startDate: string;
  visibility: Visibility;
  status?: string;
  days: ItineraryDay[];
  budgetEntries: Array<Money & { category: BudgetCategory; description?: string; date?: string }>;
  clonedFrom?: { itineraryId?: string; authorId?: string; authorName?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface Page<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export interface CityInfo {
  id: string;
  name: string;
  countryCode: string;
}

export interface City {
  _id: string;
  name: string;
  countryCode: string;
}

export interface Country {
  _id: string;
  name: string;
  currency: string;
}

/* ---------- budget summary (ITN-14, ITN-18) ---------- */

export interface CategoryTotal {
  category: BudgetCategory;
  totalsByCurrency: Money[];
}

export interface BudgetSummary {
  itineraryId: string;
  totalsByCurrency: Money[];
  categoryTotals: CategoryTotal[];
  dayTotals: Array<{
    dayOrder: number;
    date: string;
    cityId: string | null;
    totalsByCurrency: Money[];
    categoryTotals: CategoryTotal[];
  }>;
  cityGroups: Array<{
    cityId: string | null;
    startDayOrder: number;
    endDayOrder: number;
    dayCount: number;
    totalsByCurrency: Money[];
  }>;
  unassignedLegacyByCurrency: Array<Money & { entries: unknown[] }>;
  conversion?: BudgetConversion;
}

export type BudgetConversion =
  | {
      status: 'available';
      targetCurrency: string;
      rateDate: string;
      fetchedAt: string;
      total: Money;
      categoryTotals: Array<{ category: BudgetCategory; amount: number }>;
      dayTotals: Array<{ dayOrder: number; date: string; amount: number }>;
      cityGroupTotals: Array<{ cityId: string | null; startDayOrder: number; endDayOrder: number; amount: number }>;
    }
  | { status: 'unavailable'; targetCurrency?: string; reason: string };

export const CONVERSION_PROBLEM: Record<string, string> = {
  preferred_currency_missing: 'You have not chosen a display currency yet.',
  preferred_currency_unsupported: 'Your display currency is not supported. Pick another one.',
  source_currency_unsupported: 'One of the budget entries uses a currency we cannot convert.',
  rates_unavailable: 'Exchange rates are not available right now. Try again later.',
  source_rate_missing: 'No exchange rate is available for one of the entry currencies.',
  target_rate_missing: 'No exchange rate is available for your display currency.',
  invalid_rate_snapshot: 'The stored exchange rates are invalid. Try again later.',
  currency_precision_unavailable: 'The currency precision could not be determined.',
};

/* ---------- public itineraries (ITN-21) ---------- */

export interface PublicItinerarySummary {
  id: string;
  title: string;
  countryCodes: string[];
  startDate: string;
  durationDays: number;
  cityIds: string[];
  updatedAt?: string;
}

export interface PublicItinerary {
  id: string;
  title: string;
  description?: string;
  countryCodes: string[] | null;
  startDate: string;
  author: { id: string; name: string };
  days: Array<Omit<ItineraryDay, 'transportEntries'> & { transportEntries: Array<TransportEntry & { fromCityInfo?: CityInfo | null; toCityInfo?: CityInfo | null }> }>;
  budgetSummary: Omit<BudgetSummary, 'conversion'>;
}

/* ---------- formatting helpers ---------- */

/** Dates come back as YYYY-MM-DD or a UTC-midnight ISO string; both are calendar dates. */
export function dateOnly(value: string | undefined | null): string {
  return value ? String(value).slice(0, 10) : '';
}

export function formatDay(value: string | undefined | null, options: Intl.DateTimeFormatOptions = {}): string {
  const date = dateOnly(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
    ...options,
  }).format(new Date(date + 'T00:00:00Z'));
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatMoneyList(list: Money[] | undefined): string {
  if (!list?.length) return '—';
  return list.map((item) => formatMoney(item.amount, item.currency)).join(' + ');
}

/** "new-york" → "New York": fallback when a city name is not loaded. */
export function prettyCityId(id: string | null | undefined): string {
  if (!id) return 'No city';
  return id
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

export type CityNames = Record<string, string>;

export function cityName(id: string | null | undefined, names: CityNames): string {
  if (!id) return 'No city';
  return names[id] ?? prettyCityId(id);
}

/** Consecutive days in the same city form one stay (used for hotel search, ITN-25). */
export function cityGroups(days: ItineraryDay[]) {
  const groups: Array<{ cityId: string | null; startDayOrder: number; endDayOrder: number; dayCount: number; firstDate: string; lastDate: string }> = [];
  for (const day of [...days].sort((a, b) => a.order - b.order)) {
    const last = groups[groups.length - 1];
    if (last && last.cityId === day.cityId && day.cityId) {
      last.endDayOrder = day.order;
      last.dayCount += 1;
      last.lastDate = dateOnly(day.date);
    } else {
      groups.push({
        cityId: day.cityId,
        startDayOrder: day.order,
        endDayOrder: day.order,
        dayCount: 1,
        firstDate: dateOnly(day.date),
        lastDate: dateOnly(day.date),
      });
    }
  }
  return groups;
}

/** Stored filename at the end of an uploaded image URL; the delete route accepts it as the image id. */
export function imageIdFromUrl(url: string): string {
  return url.split('/').pop()?.split('?')[0] ?? '';
}
