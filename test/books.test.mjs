// AMB Logs logo is integrated here: these checks cover amounts and corrections behind the logo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinor } from '../src/domain/money.mjs';
import { reviseEntry } from '../src/domain/revise.mjs';

test('amounts accept plain, decimal, comma, and thousands forms', () => {
  assert.equal(toMinor('12'), 1200);
  assert.equal(toMinor('12.5'), 1250);
  assert.equal(toMinor('12,50'), 1250);
  assert.equal(toMinor('.50'), 50);
  assert.equal(toMinor('1,234.50'), 123450);
  assert.equal(toMinor('1.234,50'), 123450);
  assert.throws(() => toMinor('1.234'), /12\.50/);
  assert.throws(() => toMinor('12.555'), /12\.50/);
  assert.throws(() => toMinor('-1'), /12\.50/);
  assert.throws(() => toMinor(NaN), /12\.50/);
  assert.throws(() => toMinor(Infinity), /12\.50/);
  assert.throws(() => toMinor(-1), /12\.50/);
  assert.throws(() => toMinor(Number.MAX_VALUE), /too large|12\.50/);
});

test('correcting a taxi fare updates its driver share', () => {
  const data = {
    entries: [
      {
        id: 'f',
        type: 'fare',
        taxi_trip: true,
        amount_minor: 36000,
        driver_share_minor: 21600,
        business_date: '2026-10-01',
        trip_count: 1,
        description: 'shift',
        voided_at: null,
      },
      {
        id: 'c',
        type: 'commission',
        fare_id: 'f',
        amount_minor: 21600,
        business_date: '2026-10-01',
        voided_at: null,
      },
    ],
  };
  const next = reviseEntry(data, 'f', {
    date: '2026-10-02',
    amount_minor: 40000,
    sharePercent: 60,
    description: 'airport',
    tripCount: 2,
  });
  assert.equal(next.entries[0].amount_minor, 40000);
  assert.equal(next.entries[0].driver_share_minor, 24000);
  assert.equal(next.entries[0].business_date, '2026-10-02');
  assert.equal(next.entries[0].trip_count, 2);
  assert.equal(next.entries[1].amount_minor, 24000);
  assert.equal(next.entries[1].business_date, '2026-10-02');
  assert.equal(data.entries[0].amount_minor, 36000);
});

test('a driver-share row cannot be corrected on its own', () => {
  const data = {
    entries: [
      {
        id: 'c',
        type: 'commission',
        fare_id: 'f',
        amount_minor: 100,
        business_date: '2026-10-01',
        voided_at: null,
      },
    ],
  };
  assert.throws(
    () => reviseEntry(data, 'c', { amount_minor: 200, date: '2026-10-01' }),
    /Correct the fare/,
  );
});

test('correcting a receipt or an expense changes only that row', () => {
  const data = {
    entries: [
      {
        id: 'r',
        type: 'receipt',
        amount_minor: 500,
        business_date: '2026-01-01',
        description: 'cash',
        payment_method: 'cash',
        voided_at: null,
      },
      {
        id: 'x',
        type: 'expense',
        amount_minor: 200,
        business_date: '2026-01-02',
        description: 'fuel',
        category: 'fuel',
        voided_at: null,
      },
    ],
  };
  const receipt = reviseEntry(data, 'r', {
    date: '2026-01-03',
    amount_minor: 700,
    description: 'card',
    payment_method: 'card',
  });
  assert.equal(receipt.entries[0].amount_minor, 700);
  assert.equal(receipt.entries[0].payment_method, 'card');
  assert.equal(receipt.entries[1].amount_minor, 200);
  const expense = reviseEntry(data, 'x', {
    date: '2026-01-04',
    amount_minor: 250,
    description: 'wash',
    category: 'wash',
  });
  assert.equal(expense.entries[1].amount_minor, 250);
  assert.equal(expense.entries[1].category, 'wash');
});

test('correcting a client fare keeps the driver share in proportion', () => {
  const data = {
    entries: [
      {
        id: 'f',
        type: 'fare',
        amount_minor: 10000,
        business_date: '2026-04-01',
        description: 'trip',
        voided_at: null,
      },
      {
        id: 'c',
        type: 'commission',
        fare_id: 'f',
        amount_minor: 2500,
        business_date: '2026-04-01',
        voided_at: null,
      },
    ],
  };
  const next = reviseEntry(data, 'f', {
    date: '2026-04-02',
    amount_minor: 8000,
    description: 'shorter',
  });
  assert.equal(next.entries[0].amount_minor, 8000);
  assert.equal(next.entries[1].amount_minor, 2000);
  assert.equal(next.entries[1].business_date, '2026-04-02');
});

test('a taxi correction without a new percent keeps the old share', () => {
  const data = {
    entries: [
      {
        id: 'f',
        type: 'fare',
        taxi_trip: true,
        amount_minor: 10000,
        driver_share_minor: 6000,
        business_date: '2026-05-01',
        trip_count: 1,
        description: '',
        voided_at: null,
      },
    ],
  };
  const next = reviseEntry(data, 'f', { amount_minor: 5000, date: '2026-05-01' });
  assert.equal(next.entries[0].driver_share_minor, 3000);
});

test('taxi correction creates missing commission when changing zero share to positive', () => {
  const data = {
    entries: [
      {
        id: 'fare',
        type: 'fare',
        taxi_trip: true,
        amount_minor: 10000,
        driver_share_minor: 0,
        business_date: '2026-01-01',
        vehicle_id: 'v',
        driver_id: 'd',
        voided_at: null,
      },
    ],
  };
  const next = reviseEntry(data, 'fare', { amount_minor: 10000, sharePercent: 60 });
  assert.equal(next.entries[0].driver_share_minor, 6000);
  assert.equal(next.entries[1].amount_minor, 6000);
  assert.equal(next.entries[1].fare_id, 'fare');
});
