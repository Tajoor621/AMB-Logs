// AMC-Logs logo is integrated here: these checks cover the figures printed with the logo.
import { test } from 'node:test';
import fc from 'fast-check';
import { toMinor } from '../src/domain/money.mjs';
import { taxiCommissionMinor, fleetNetMinor } from '../src/domain/taxi.mjs';
import { balanceOn, statement, receivablesAging } from '../src/domain/ledger.mjs';
import { cashbookFrom } from '../src/export/documents.mjs';

const minor = fc.integer({ min: 0, max: 5_000_000 });
const day = fc.integer({ min: 1, max: 28 });

function iso(month, date) {
  return `2026-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

test('a two-decimal amount comes back as the same minor units', () => {
  fc.assert(fc.property(minor, (amount) => toMinor((amount / 100).toFixed(2)) === amount));
});

test('driver share stays inside the fare and the fleet keeps the remainder', () => {
  fc.assert(
    fc.property(minor, fc.integer({ min: 0, max: 100 }), (gross, percent) => {
      const driver = taxiCommissionMinor(gross, percent);
      return driver >= 0 && driver <= gross && driver + fleetNetMinor(gross, driver) === gross;
    }),
  );
});

test('aging, the statement, and the cash book describe the same client balance', () => {
  const clientArb = fc.record({
    id: fc.constant('c1'),
    name: fc.constant('Ada'),
    opening: minor,
    lines: fc.array(
      fc.record({
        kind: fc.constantFrom('fare', 'receipt'),
        amount: fc.integer({ min: 1, max: 200_000 }),
        month: fc.integer({ min: 1, max: 6 }),
        date: day,
      }),
      { maxLength: 12 },
    ),
  });
  fc.assert(
    fc.property(clientArb, ({ opening, lines }) => {
      const client = { id: 'c1', name: 'Ada', opening_balance_minor: opening };
      const entries = lines.map((line, index) => ({
        id: `e${index}`,
        type: line.kind,
        client_id: 'c1',
        business_date: iso(line.month, line.date),
        amount_minor: line.amount,
        created_at: `${iso(line.month, line.date)}T${String(index).padStart(2, '0')}:00:00.000Z`,
        voided_at: null,
      }));
      const asOf = '2026-06-30';
      const owed = balanceOn(client, entries, asOf);
      const aged = receivablesAging(client, entries, asOf).total_minor;
      const report = statement(client, entries, {
        from: '2026-01-01',
        to: asOf,
        number: 'P',
      });
      const book = cashbookFrom({
        name: client.name,
        from: '2026-01-01',
        to: asOf,
        opening: report.opening_minor,
        lines: report.lines,
      });
      return (
        aged === Math.max(owed, 0) &&
        report.closing_minor === report.opening_minor + report.fares_minor - report.paid_minor &&
        report.closing_minor === owed &&
        Math.round(book.closing * 100) === -owed
      );
    }),
  );
});
