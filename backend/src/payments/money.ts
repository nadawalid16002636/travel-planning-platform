/**
 * Stripe works in the currency's smallest unit (cents for USD, none for JPY, thousandths for KWD).
 * Hotel bookings store prices in major units (280 = 280.00 USD); flights already store totalMinor.
 */
export function minorDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).resolvedOptions()
    .maximumFractionDigits ?? 2;
}

export function toMinorUnits(amount: number, currency: string): number {
  return Math.round(amount * 10 ** minorDigits(currency));
}
