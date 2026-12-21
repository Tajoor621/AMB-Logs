import { calendarDate, movePeriod } from '../domain/dates.mjs';
let ui;
export function bind(value) {
  ui = value;
}

const periods = [
  ['daily', 'Daily'],
  ['weekly', 'Weekly'],
  ['monthly', 'Monthly'],
  ['all', 'All dates'],
  ['custom', 'Custom'],
];
const formats = [
  ['pdf', 'PDF (.pdf)'],
  ['docx', 'Word (.docx)'],
  ['xlsx', 'Excel (.xlsx)'],
  ['a4', 'Printable HTML (.html)'],
];
const formatName = (fmt) =>
  ({ pdf: 'PDF', docx: 'Word', xlsx: 'Excel', a4: 'Printable HTML' })[fmt] || 'File';

export function reportsView() {
  const {
    reportBounds,
    pl,
    statement,
    money,
    esc,
    aging,
    tbl,
    BUCKETS,
    S,
    repClient,
    cashbookFrom,
    cashbookMarkup,
  } = ui;
  const { from, to, invalid } = reportBounds(),
    cur = S.meta.currency;
  const chosen =
    S.clients.find((c) => c.id === repClient) || S.clients.find((c) => c.is_active) || S.clients[0];
  const kind = ui.repKind || 'monthly',
    anchor = ui.repAnchor || ui.localDate();
  const isCalendar = ['daily', 'weekly', 'monthly'].includes(kind);
  const p = invalid
    ? { income: 0, clientIncome: 0, taxi: 0, byCat: {}, commission: 0, net: 0 }
    : pl(S.entries, from, to);
  let stHTML = invalid
    ? '<p class="err">Choose a valid period. From must be on or before To.</p>'
    : '';
  const badDate =
    chosen &&
    S.entries.some((e) => {
      if (e.client_id !== chosen.id || e.voided_at || !['fare', 'receipt'].includes(e.type))
        return false;
      try {
        calendarDate(e.business_date);
        return false;
      } catch {
        return true;
      }
    });
  if (badDate)
    stHTML =
      '<p class="err">A client transaction has an invalid date. Correct its date in Ledger before creating an official statement.</p>';
  if (ui.audit?.ok === false)
    stHTML =
      '<p class="err">Resolve the data check errors in Settings or Ledger before creating official statements.</p>';
  if (!invalid && chosen && !badDate && ui.audit?.ok !== false) {
    const st = { ...statement(chosen, S.entries, from, to, ''), name: chosen.name };
    const book = cashbookFrom(st);
    const owed = st.closing >= 0;
    stHTML = `<div class="statement-metrics">
      <div><span>Opening owed / credit</span><strong>${money(st.opening, cur)}</strong></div>
      <div><span>Period fares</span><strong>${money(st.fares, cur)}</strong></div>
      <div><span>Period payments</span><strong>${money(st.paid, cur)}</strong></div>
      <div class="statement-due"><span>${owed ? 'Amount due' : 'Credit balance'}</span><strong>${money(Math.abs(st.closing), cur)}</strong></div>
    </div>
    <div class="statement-export">
      <label>File format<select data-act="format" id="statement-format">${formats.map(([v, label]) => `<option value="${v}" ${(ui.repFormat || 'pdf') === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <div class="toolbar"><button type="button" class="p" data-act="download-statement">Download</button><button type="button" data-act="share" data-doc="statement">Share file</button><button type="button" data-act="paper" data-doc="statement">Preview / Print</button></div>
      <p class="muted">Files are created offline, with your logo and signed accounting payload. Sharing downloads the file if your browser cannot share directly.</p>
    </div>
    <details open class="report-details"><summary>Statement transactions (${st.lines.length})</summary>
    ${cashbookMarkup({ title: book.title, asOf: book.asOf, period: book.period, logoHref: './logo.jpg', currency: cur, rows: book.rows, summary: book.summary, thanks: 'Thanks for your business' })}
    <p class="muted">Opening owed / credit is carried forward, not a payment or fare in this period. The cash-book balance uses the reverse sign of amount due.</p></details>`;
  }
  const receiptCount =
    !invalid && chosen
      ? S.entries.filter(
          (e) =>
            e.type === 'receipt' &&
            !e.voided_at &&
            e.client_id === chosen.id &&
            e.business_date >= from &&
            e.business_date <= to,
        ).length
      : 0;
  const plRows = [
    ['Client fares', money(p.clientIncome, cur)],
    ['Taxi revenue', money(p.taxi, cur)],
    ...Object.entries(p.byCat).map(([k, v]) => [`Expense: ${esc(k)}`, money(v, cur)]),
    ['Driver commission', money(p.commission, cur)],
    ['<b>Net profit</b>', `<b>${money(p.net, cur)}</b>`],
  ];
  const agRows = invalid
    ? []
    : S.clients.map((c) => {
        const a = aging(c, S.entries, to);
        return [
          esc(c.name) + (c.is_active ? '' : ' <span class="muted">(inactive)</span>'),
          ...a.map((v) => money(v, cur)),
          money(
            a.reduce((s, v) => s + v, 0),
            cur,
          ),
        ];
      });
  const periodControls = isCalendar
    ? `<div class="period-nav"><button type="button" data-act="period-prev" aria-label="Previous ${kind} period">‹ Previous</button><label>${kind === 'daily' ? 'Statement date' : 'Date in period'}<input id="period-anchor" type="date" min="0001-01-01" max="9999-12-31" value="${esc(anchor)}" data-act="anchor"></label><button type="button" data-act="period-next" aria-label="Next ${kind} period">Next ›</button><button type="button" data-act="period-today">Current</button></div>`
    : kind === 'custom'
      ? `<div class="row"><div><label>From<input type="date" id="pf" data-act="period" value="${esc(from)}" required></label></div><div><label>To<input type="date" id="pt" data-act="period" value="${esc(to)}" required></label></div></div>`
      : '';
  return `<div class="card"><h2>Client statement</h2>
  <label>Client<select id="stc" data-act="clientpick" ${chosen ? '' : 'disabled'}>${S.clients.map((c) => `<option value="${esc(c.id)}" ${c.id === chosen?.id ? 'selected' : ''}>${esc(c.name)}${c.is_active ? '' : ' (inactive)'}</option>`).join('')}</select></label>
  ${chosen ? '' : '<p class="muted">Add a client to build a statement.</p>'}
  <label>Statement period<select data-act="period-kind" id="statement-period">${periods.map(([v, label]) => `<option value="${v}" ${kind === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
  ${periodControls}<p class="period-range">${esc(from)} — ${esc(to)} ${kind === 'weekly' ? '(Monday–Sunday)' : ''}</p>${stHTML}</div>
  <details class="card report-details"><summary>Receipts · ${receiptCount}</summary><p class="muted">${chosen ? esc(chosen.name) : 'Choose a client'} · ${esc(from)} to ${esc(to)}</p>
  ${receiptCount ? `<div class="toolbar"><button class="p" data-act="paper" data-doc="receipts">Preview / print receipts</button><button data-act="sheet" data-doc="receipts">Excel receipts</button><button data-act="share" data-doc="receipts" data-fmt="a4">Share receipts</button><button data-act="share" data-doc="receipts" data-fmt="xlsx">Share Excel receipts</button></div>` : '<p class="muted">No receipts in this period.</p>'}</details>
  <details class="card report-details"><summary>Profit and loss</summary>${invalid ? '<p>Choose a valid period.</p>' : tbl([{ h: 'Item' }, { h: 'Amount', n: 1 }], plRows)}</details>
  <details class="card report-details"><summary>Receivables aging (as of ${esc(to)})</summary>${agRows.length ? tbl([{ h: 'Client' }, ...BUCKETS.map((h) => ({ h, n: 1 })), { h: 'Total', n: 1 }], agRows) : '<p class="muted">No clients or no valid period.</p>'}</details>`;
}

export const handlers = {
  actions: {
    'period-prev': () => {
      ui.repAnchor = movePeriod(ui.repKind, ui.repAnchor || ui.localDate(), -1);
      ui.render();
    },
    'period-next': () => {
      ui.repAnchor = movePeriod(ui.repKind, ui.repAnchor || ui.localDate(), 1);
      ui.render();
    },
    'period-today': () => {
      ui.repAnchor = ui.localDate();
      ui.flash = null;
      ui.render();
    },
    paper: async (b) => {
      const file = await ui.brandedFile(b.dataset.doc, 'a4');
      ui.showPaper(file.data, file.name);
      ui.ok('Print preview is open. Choose Print.');
    },
    sheet: async (b) => {
      const file = await ui.brandedFile(b.dataset.doc, 'xlsx');
      ui.saveBytes(file.name, file.type, file.data);
      ui.ok('Excel file saved.');
    },
    'download-statement': async () => {
      const fmt = ui.repFormat || 'pdf';
      const file = await ui.brandedFile('statement', fmt);
      ui.saveBytes(file.name, file.type, file.data);
      ui.ok(formatName(fmt) + ' statement downloaded.');
    },
    share: async (b) => {
      const fmt =
        b.dataset.doc === 'statement'
          ? ui.repFormat || 'pdf'
          : b.dataset.fmt === 'xlsx'
            ? 'xlsx'
            : 'a4';
      const file = await ui.brandedFile(b.dataset.doc, fmt);
      const shared = new File([file.data], file.name, { type: file.type });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [shared] }))) {
        try {
          await navigator.share({
            files: [shared],
            title: file.name,
            text: `${ui.S.meta.business} · AMC-Logs`,
          });
          ui.ok(formatName(fmt) + ' file shared.');
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      ui.saveBytes(file.name, file.type, file.data);
      ui.ok('File sharing is unavailable in this browser. The file was downloaded instead.');
    },
  },
  forms: {},
  changes: {
    'period-kind': (t) => {
      if (t.value === 'custom') {
        const { from, to } = ui.reportBounds();
        ui.repFrom = from;
        ui.repTo = to;
      }
      ui.repKind = t.value;
      ui.flash = null;
      ui.render();
    },
    anchor: (t) => {
      calendarDate(t.value);
      ui.repAnchor = t.value;
      ui.render();
    },
    period: () => {
      ui.repFrom = document.querySelector('#pf').value;
      ui.repTo = document.querySelector('#pt').value;
      ui.render();
    },
    format: (t) => {
      ui.repFormat = t.value;
    },
    clientpick: (t) => {
      ui.repClient = t.value;
      ui.flash = null;
      ui.render();
    },
  },
};
