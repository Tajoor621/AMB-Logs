// AMC-Logs logo is integrated here: amounts parsed here are the figures printed with the logo.

export function toMinor(value) {
  if (typeof value === 'number' && (!Number.isFinite(value) || value < 0)) {
    throw new Error('Enter an amount such as 12.50');
  }
  if (typeof value === 'bigint') throw new Error('Enter an amount such as 12.50');
  let text = String(value ?? '')
    .trim()
    .replace(/\s/g, '');
  if (!text) throw new Error('Enter an amount such as 12.50');
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(text)) text = text.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text))
    text = text.replace(/\./g, '').replace(',', '.');
  else if (text.includes(',') && !text.includes('.')) text = text.replace(',', '.');
  if (text.startsWith('.')) text = `0${text}`;
  const match = text.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) throw new Error('Enter an amount such as 12.50');
  const minor = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(minor)) throw new Error('Amount is too large');
  return minor;
}

// Preserve exact cents even at the upper end of the safe-integer range.
export function minorText(minor) {
  if (!Number.isSafeInteger(minor)) throw new RangeError('Invalid minor-unit amount');
  const abs = BigInt(Math.abs(minor));
  return (
    (minor < 0 ? '-' : '') +
    (abs / 100n).toString() +
    '.' +
    (abs % 100n).toString().padStart(2, '0')
  );
}

// Normal spreadsheet cells stay numeric. Excel stores at most 15 significant digits;
// larger values must remain exact decimal text instead of silently losing cents.
export function exportMajor(minor) {
  const decimal = minorText(minor);
  const n = Number(decimal);
  return Math.abs(minor) <= 999999999999999 && n.toFixed(2) === decimal ? n : decimal;
}

export function displayMajor(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'string' && /^-?\d+\.\d{2}$/.test(value)) return value;
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '';
}
