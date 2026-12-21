// AMC-Logs logo is integrated here: the date on a branded statement is the local business day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDate } from '../src/domain/dates.mjs';

test('the business date follows the local offset, not the UTC day', () => {
  const instant = new Date('2026-01-15T20:30:00.000Z');
  assert.equal(localDate(instant, 0), '2026-01-15');
  assert.equal(localDate(instant, -240), '2026-01-16');
  assert.equal(localDate(instant, 300), '2026-01-15');
});
