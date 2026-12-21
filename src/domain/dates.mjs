// AMC-Logs logo is integrated here: the business date on a statement is the local day, not UTC.

// offsetMinutes is the value Date#getTimezoneOffset would return.
export function localDate(d = new Date(), offsetMinutes = d.getTimezoneOffset()) {
  return new Date(d.getTime() - offsetMinutes * 60000).toISOString().slice(0, 10);
}

// Calendar dates are interpreted without a time zone or DST arithmetic.
export function calendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || value.slice(0, 4) === '0000')
    throw new RangeError('Choose a valid date');
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value)
    throw new RangeError('Choose a valid date');
  return d;
}

function iso(d) {
  const value = d.toISOString().slice(0, 10);
  calendarDate(value);
  return value;
}

export function calendarPeriod(kind, anchor) {
  const first = calendarDate(anchor);
  const last = new Date(first);
  if (kind === 'daily') return { from: anchor, to: anchor };
  if (kind === 'weekly') {
    first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7));
    last.setTime(first.getTime());
    last.setUTCDate(last.getUTCDate() + 6);
  } else if (kind === 'monthly') {
    first.setUTCDate(1);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
  } else throw new RangeError('Unknown calendar period');
  return { from: iso(first), to: iso(last) };
}

export function movePeriod(kind, anchor, direction) {
  if (direction !== 1 && direction !== -1) throw new RangeError('Invalid period direction');
  const d = calendarDate(anchor);
  if (kind === 'monthly') {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + direction);
    const end = new Date(d);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    d.setUTCDate(Math.min(day, end.getUTCDate()));
  } else if (kind === 'daily' || kind === 'weekly') {
    d.setUTCDate(d.getUTCDate() + direction * (kind === 'weekly' ? 7 : 1));
  } else throw new RangeError('Unknown calendar period');
  return iso(d);
}
