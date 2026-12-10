import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { loadCityNames } from '@/lib/itinerary-server';
import {
  CATEGORY_LABEL,
  CONVERSION_PROBLEM,
  cityName,
  formatDay,
  formatMoney,
  formatMoneyList,
  type BudgetSummary,
  type Itinerary,
} from '@/lib/itinerary-types';
import { requireUser, serverApi } from '@/lib/server-api';
import { DisplayCurrency } from './display-currency';
import '../../itineraries.css';

export const metadata: Metadata = { title: 'Budget summary', robots: { index: false } };

/**
 * ITN-14 / ITN-18: totals by category, day and city, converted into the traveler's display currency
 * with cached FXRatesAPI rates (fetched by the backend; no API key reaches the browser).
 */
export default async function BudgetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const user = await requireUser(`/itineraries/${id}/budget`);

  let itinerary: Itinerary;
  let summary: BudgetSummary;
  try {
    [itinerary, summary] = await Promise.all([
      serverApi<Itinerary>(`/itineraries/${id}`),
      serverApi<BudgetSummary>(`/itineraries/${id}/budget`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) notFound();
    throw error;
  }
  const names = await loadCityNames(itinerary.countryCodes);
  const conversion = summary.conversion;
  const converted = conversion?.status === 'available' ? conversion : null;
  const target = conversion?.targetCurrency ?? user.preferences?.currency ?? 'USD';
  const convertedCategory = new Map(converted?.categoryTotals.map((item) => [item.category, item.amount]) ?? []);
  const convertedDay = new Map(converted?.dayTotals.map((item) => [item.dayOrder, item.amount]) ?? []);
  const convertedGroup = new Map(converted?.cityGroupTotals.map((item) => [item.startDayOrder, item.amount]) ?? []);
  const maxCategory = Math.max(1, ...(converted?.categoryTotals.map((item) => item.amount) ?? [1]));
  const empty = !summary.totalsByCurrency.length;

  return (
    <main className="page-width itn-page">
      <Link className="itn-back" href={`/itineraries/${id}`}>
        ← Back to the editor
      </Link>
      <div className="itn-heading">
        <div>
          <p className="eyebrow">Budget summary</p>
          <h1 className="console-title">{itinerary.title}</h1>
          <p className="panel-lead">Food, accommodation, local transport and activities per day, plus intercity travel.</p>
        </div>
        <DisplayCurrency current={target} language={user.preferences?.language} />
      </div>

      {empty ? (
        <div className="empty-state">
          <p>No budget entries yet.</p>
          <Link className="button button-dark" href={`/itineraries/${id}`}>
            Add costs in the editor
          </Link>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card itn-total-card">
              <span>Estimated total in {target}</span>
              <strong>{converted ? formatMoney(converted.total.amount, converted.total.currency) : '—'}</strong>
              {converted ? (
                <span>Rates from {formatDay(converted.rateDate, { weekday: undefined })} (FXRatesAPI)</span>
              ) : (
                <span className="itn-warning">
                  {CONVERSION_PROBLEM[conversion?.status === 'unavailable' ? conversion.reason : ''] ??
                    'Conversion is not available right now.'}
                </span>
              )}
            </div>
            <div className="stat-card">
              <span>In original currencies</span>
              <strong className="itn-stat-small">{formatMoneyList(summary.totalsByCurrency)}</strong>
            </div>
            <div className="stat-card">
              <span>Days with costs</span>
              <strong>
                {summary.dayTotals.filter((day) => day.totalsByCurrency.length).length} / {summary.dayTotals.length}
              </strong>
            </div>
          </div>

          <section className="panel">
            <h2>By category</h2>
            <div className="itn-bars">
              {summary.categoryTotals.map((item) => {
                const amount = convertedCategory.get(item.category);
                return (
                  <div className="itn-bar-row" key={item.category}>
                    <span className="itn-bar-label">{CATEGORY_LABEL[item.category] ?? item.category}</span>
                    <span className="itn-bar-track" aria-hidden>
                      <span className="itn-bar-fill" style={{ width: `${amount ? (amount / maxCategory) * 100 : 0}%` }} />
                    </span>
                    <span className="itn-bar-value">
                      {amount !== undefined ? formatMoney(amount, target) : formatMoneyList(item.totalsByCurrency)}
                      {amount !== undefined && item.totalsByCurrency.length > 0 && (
                        <span className="cell-sub">{formatMoneyList(item.totalsByCurrency)}</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <h2>By city</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>City</th>
                    <th>Days</th>
                    <th>Original currencies</th>
                    <th>In {target}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.cityGroups.map((group) => (
                    <tr key={group.startDayOrder}>
                      <td className="cell-main">{cityName(group.cityId, names)}</td>
                      <td>
                        {group.startDayOrder === group.endDayOrder
                          ? `Day ${group.startDayOrder}`
                          : `Days ${group.startDayOrder}–${group.endDayOrder}`}
                      </td>
                      <td>{formatMoneyList(group.totalsByCurrency)}</td>
                      <td className="cell-main">
                        {convertedGroup.has(group.startDayOrder) ? formatMoney(convertedGroup.get(group.startDayOrder)!, target) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <h2>By day</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>City</th>
                    <th>Breakdown</th>
                    <th>In {target}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.dayTotals.map((day) => (
                    <tr key={day.dayOrder}>
                      <td>
                        <span className="cell-main">Day {day.dayOrder}</span>
                        <span className="cell-sub">{formatDay(day.date)}</span>
                      </td>
                      <td>{cityName(day.cityId, names)}</td>
                      <td>
                        {day.categoryTotals.filter((c) => c.totalsByCurrency.length).length
                          ? day.categoryTotals
                              .filter((c) => c.totalsByCurrency.length)
                              .map((c) => `${CATEGORY_LABEL[c.category] ?? c.category}: ${formatMoneyList(c.totalsByCurrency)}`)
                              .join(' · ')
                          : '—'}
                      </td>
                      <td className="cell-main">
                        {convertedDay.has(day.dayOrder) ? formatMoney(convertedDay.get(day.dayOrder)!, target) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {summary.unassignedLegacyByCurrency.length > 0 && (
            <p className="form-note">
              Older entries not tied to a day: {formatMoneyList(summary.unassignedLegacyByCurrency)}
            </p>
          )}
        </>
      )}
    </main>
  );
}
