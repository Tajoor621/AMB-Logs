// AMC-Logs logo is integrated here: spreadsheet cells written beside the logo are neutralized first.

export function neutralizeCell(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Spreadsheet numbers must be finite');
    return value;
  }
  const text = String(value ?? '');
  const body = text.replace(/^[\t\r\n\f \u00a0]+/, '');
  if (/^[=+\-@\t\r]/.test(body) || /^[\t\r]/.test(text)) return `'${text}`;
  return text;
}

export function csvField(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return `"${String(neutralizeCell(value)).replace(/"/g, '""')}"`;
}

export function csvRow(values) {
  return values.map((value) => csvField(value)).join(',');
}
