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

import { calendarDate, calendarPeriod, movePeriod } from '../src/domain/dates.mjs';

test('calendar statement periods include both ends, Monday–Sunday and leap days', () => {
  assert.deepEqual(calendarPeriod('daily', '2024-02-29'), { from: '2024-02-29', to: '2024-02-29' });
  assert.deepEqual(calendarPeriod('weekly', '2026-01-01'), {
    from: '2025-12-29',
    to: '2026-01-04',
  });
  assert.deepEqual(calendarPeriod('monthly', '2024-02-29'), {
    from: '2024-02-01',
    to: '2024-02-29',
  });
  assert.deepEqual(calendarPeriod('monthly', '2026-02-15'), {
    from: '2026-02-01',
    to: '2026-02-28',
  });
  assert.equal(movePeriod('monthly', '2024-01-31', 1), '2024-02-29');
  assert.equal(movePeriod('weekly', '2026-01-01', -1), '2025-12-25');
  assert.equal(movePeriod('daily', '2026-12-31', 1), '2027-01-01');
  assert.throws(() => calendarDate('2026-02-29'));
  assert.throws(() => calendarPeriod('weekly', '0000-01-01'));
});
