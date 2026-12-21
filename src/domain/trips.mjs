// A trip uses the business (pickup) date and explicitly entered local wall-clock times.
import { calendarDate } from './dates.mjs';

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const LIMIT = 160;
const locationText = (value) => String(value ?? '').trim();

export function tripDetails(date, input = {}) {
  const pickup = locationText(input.pickup);
  const dropoff = locationText(input.dropoff);
  const departure = locationText(input.departure);
  const arrival = locationText(input.arrival);
  const arrivalDate = locationText(input.arrival_date);
  // Legacy fares and non-trip charges have no fabricated trip information.
  if (!pickup && !dropoff && !departure && !arrival && !arrivalDate) return null;
  calendarDate(date);
  if (!pickup || !dropoff || pickup.length > LIMIT || dropoff.length > LIMIT)
    throw new Error('Enter both pickup and drop-off locations (up to 160 characters each).');
  if (!TIME.test(departure) || !TIME.test(arrival))
    throw new Error('Enter both pickup and drop-off times in 24-hour format.');
  const end = arrivalDate || date;
  calendarDate(end);
  if (end < date || (end === date && arrival < departure))
    throw new Error(
      'Drop-off must be on or after pickup. Select the next date for overnight trips.',
    );
  return { pickup, dropoff, departure, arrival, arrival_date: end };
}

export function tripFromForm(date, formData) {
  return tripDetails(date, {
    pickup: formData.get('pickup'),
    dropoff: formData.get('dropoff'),
    departure: formData.get('departure'),
    arrival: formData.get('arrival'),
    arrival_date: formData.get('arrival_date'),
  });
}

// Most recent actual non-voided trip, not last edited row. Stable tie-breaking.
export function compareTripOrder(a, b) {
  return (
    String(a.business_date || '').localeCompare(String(b.business_date || '')) ||
    String(a.trip?.departure || '99:99').localeCompare(String(b.trip?.departure || '99:99')) ||
    String(a.created_at || '').localeCompare(String(b.created_at || '')) ||
    String(a.id || '').localeCompare(String(b.id || ''))
  );
}

export function lastClientRoute(entries, clientId) {
  let latest = null;
  for (const e of entries || []) {
    if (e.client_id !== clientId || e.type !== 'fare' || e.taxi_trip || e.voided_at || !e.trip)
      continue;
    if (!latest || compareTripOrder(e, latest) > 0) latest = e;
  }
  return latest ? { pickup: latest.trip.pickup, dropoff: latest.trip.dropoff } : null;
}

export function tripText(entry) {
  if (!entry.trip) return '';
  const t = entry.trip;
  return [
    'Pickup: ' + t.pickup,
    'Drop-off: ' + t.dropoff,
    'Time: ' +
      t.departure +
      ' to ' +
      t.arrival +
      (t.arrival_date !== entry.business_date ? ' (' + t.arrival_date + ')' : '') +
      ' local',
  ].join('\n');
}
