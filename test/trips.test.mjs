import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripDetails, lastClientRoute, tripText, tripFromForm } from '../src/domain/trips.mjs';
import { statement } from '../src/domain/ledger.mjs';
import { reviseEntry } from '../src/domain/revise.mjs';
import { validateBooks } from '../src/domain/validate.mjs';
import { describeChange } from '../src/domain/audit.mjs';
import { a4Document, cashbookFrom } from '../src/export/documents.mjs';

const date = '2026-12-20';
const fields = {
  pickup: ' Marina ',
  dropoff: 'Airport',
  departure: '23:10',
  arrival: '00:15',
  arrival_date: '2026-12-21',
};
const trip = tripDetails(date, fields);
const client = { id: 'c1', name: 'Client A', default_fare_minor: 0, opening_balance_minor: 0 };
const fare = {
  id: 'f1',
  type: 'fare',
  client_id: 'c1',
  amount_minor: 12000,
  business_date: date,
  created_at: '2026-12-20T11:00:00Z',
  trip,
};
test('trip data trims places, supports overnight trips and never invents times', () => {
  assert.deepEqual(trip, { ...fields, pickup: 'Marina' });
  assert.equal(tripDetails(date), null);
  assert.equal(
    tripDetails(date, { ...fields, departure: '08:00', arrival: '09:00', arrival_date: '' })
      .arrival_date,
    date,
  );
  assert.throws(() => tripDetails(date, { ...fields, dropoff: '' }), /locations/);
  assert.throws(() => tripDetails(date, { ...fields, pickup: 'a'.repeat(161) }), /locations/);
  assert.throws(() => tripDetails(date, { ...fields, departure: '25:00' }), /times/);
  assert.throws(() => tripDetails(date, { ...fields, arrival_date: '' }), /overnight/);
  assert.throws(() => tripDetails(date, { ...fields, arrival_date: '2026-02-30' }), /valid date/);
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  assert.deepEqual(tripFromForm(date, form), trip);
});

test('last route is scoped to the client; voids and receipt rows never supply route or times', () => {
  const earlier = { ...fare, id: 'earlier', trip: { ...trip, departure: '01:00', pickup: 'Old' } };
  const latest = { ...fare, id: 'latest', trip: { ...trip, departure: '23:25', pickup: 'New' } };
  const entries = [
    latest,
    earlier,
    { ...fare, id: 'other', client_id: 'c2' },
    { ...fare, business_date: '2026-12-22', voided_at: 'yes' },
    { ...fare, type: 'receipt', business_date: '2026-12-23' },
    { ...fare, taxi_trip: true, business_date: '2026-12-24' },
    { ...fare, trip: undefined },
  ];
  assert.deepEqual(lastClientRoute(entries, 'c1'), { pickup: 'New', dropoff: 'Airport' });
  assert.deepEqual(lastClientRoute(entries, 'c2'), { pickup: 'Marina', dropoff: 'Airport' });
  assert.equal(lastClientRoute(entries, 'missing'), null);
});

test('trip correction preserves accounting, audit and historical route, and reports overnight date', () => {
  const books = { meta: { business: 'AMC', currency: 'AED' }, clients: [client], entries: [fare] };
  const revised = reviseEntry(books, 'f1', {
    date,
    amount_minor: 12000,
    trip: { ...trip, dropoff: 'Terminal 3' },
  });
  assert.equal(fare.trip.dropoff, 'Airport');
  assert.equal(revised.entries[0].trip.dropoff, 'Terminal 3');
  assert.equal(validateBooks({ ...books, ...revised }).ok, true);
  assert.equal(
    validateBooks({
      ...books,
      entries: [{ ...fare, trip: { ...trip, arrival: '99:00' } }],
    }).errors.some((e) => e.code === 'trip'),
    true,
  );
  assert.match(describeChange(books, { ...books, ...revised }).note, /trip route or times/);
  assert.equal(tripText({ ...fare, trip: undefined }), '');
  const r = statement(client, revised.entries, { from: date, to: date, number: '1' });
  const output = cashbookFrom({
    name: client.name,
    from: date,
    to: date,
    opening: r.opening_minor,
    lines: r.lines,
  });
  assert.equal(r.closing_minor, 12000);
  assert.match(
    output.rows[0].notes,
    /Pickup: Marina\nDrop-off: Terminal 3\nTime: 23:10 to 00:15 \(2026-12-21\) local/,
  );
  const html = a4Document({
    ...output,
    kind: 'cashbook',
    logoHref: 'data:image/jpeg;base64,AA',
    watermarkHref: 'data:image/jpeg;base64,BB',
  });
  assert.match(html, /class="report-watermark shaded"/);
  assert.match(html, /Terminal 3/);
  assert.match(html, /2026-12-21/);
  const removed = reviseEntry(books, 'f1', { amount_minor: 12000, trip: null });
  assert.equal(removed.entries[0].trip, undefined);
  assert.throws(
    () => reviseEntry(books, 'f1', { amount_minor: 12000, date: '2026-12-22' }),
    /overnight/,
  );
});

test('statement sorts trips on the same date by actual pickup time', () => {
  const soon = {
    ...fare,
    id: 'f0',
    trip: { ...trip, departure: '08:00', arrival: '09:00', arrival_date: date },
    created_at: '2026-12-21T12:00:00Z',
  };
  const result = statement(client, [fare, soon], { from: date, to: date });
  assert.deepEqual(
    result.lines.map((e) => e.id),
    ['f0', 'f1'],
  );
});
