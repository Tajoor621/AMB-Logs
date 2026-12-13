// AST-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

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
  const people = S.clients.slice();
  const p = invalid
    ? { income: 0, clientIncome: 0, taxi: 0, byCat: {}, commission: 0, net: 0 }
    : pl(S.entries, from, to);
  const exportBar = (doc) => `<div class="toolbar">
<button class="p" data-act="paper" data-doc="${doc}">A4 paper</button>
<button data-act="sheet" data-doc="${doc}">Excel sheet</button>
<button data-act="share" data-doc="${doc}" data-fmt="a4">Share A4</button>
<button data-act="share" data-doc="${doc}" data-fmt="xlsx">Share Excel</button></div>`;
  const chosen =
    people.find((c) => c.id === repClient) || people.find((c) => c.is_active) || people[0];
  let stHTML = invalid ? '<p class="err">From must be on or before To.</p>' : '';
  if (!invalid && chosen) {
    const st = { ...statement(chosen, S.entries, from, to, ''), name: chosen.name };
    const book = cashbookFrom(st);
    stHTML = `${cashbookMarkup({
      title: book.title,
      asOf: book.asOf,
      logoHref: './logo.jpg',
      currency: cur,
      rows: book.rows,
      summary: book.summary,
      thanks: 'Thanks for your business',
    })}
  <p class="muted">Each fare is Cash Out and each payment is Cash In. The running balance is cash in minus cash out, so ${st.closing < 0 ? `this client has a credit of ${money(-st.closing, cur)}` : `this client owes ${money(st.closing, cur)}`} — the same figure as Clients. A4 and Excel use this book, carry the AST-Logs logo, and are digitally signed.</p>
  ${exportBar('statement')}`;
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
  const agRows = people.map((c) => {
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
  return `<div class="card"><h2>Period</h2><div class="toolbar"><button type="button" data-act="alldates">All dates</button><button type="button" data-act="thismonth">This month</button></div><div class="row">
<div><label>From</label><input type="date" id="pf" data-act="period" value="${from}"></div>
<div><label>To</label><input type="date" id="pt" data-act="period" value="${to}"></div></div></div>
<div class="card"><h2>Client statement</h2>
<label>Client</label><select id="stc" data-act="clientpick">${people.map((c) => `<option value="${c.id}" ${c.id === chosen?.id ? 'selected' : ''}>${esc(c.name)}${c.is_active ? '' : ' (inactive)'}</option>`).join('')}</select>
${chosen ? '' : '<p class="muted">Add a client to build a statement.</p>'}${stHTML}</div>
<div class="card"><h2>Receipts</h2>
<p class="muted">${chosen ? `${receiptCount} receipt${receiptCount === 1 ? '' : 's'} for ${esc(chosen.name)} from ${from} to ${to}.` : 'Add a client to issue receipts.'} Each file is either clean A4 paper or an Excel sheet, carries the AST-Logs logo, and is digitally signed.</p>
${chosen ? exportBar('receipts') : ''}</div>
<div class="card"><h2>Profit and loss</h2>${tbl([{ h: 'Item' }, { h: 'Amount', n: 1 }], plRows)}</div>
<div class="card"><h2>Receivables aging (as of ${to})</h2>${people.length ? tbl([{ h: 'Client' }, ...BUCKETS.map((h) => ({ h, n: 1 })), { h: 'Total', n: 1 }], agRows) : '<p class="muted">No clients.</p>'}</div>`;
}

export const handlers = {
  actions: {
    thismonth: () => {
      const t = ui.localDate();
      ui.repFrom = `${t.slice(0, 8)}01`;
      ui.repTo = t;
      ui.flash = null;
      ui.render();
    },
    alldates: () => {
      ui.repFrom = null;
      ui.repTo = null;
      ui.flash = null;
      ui.render();
    },
    paper: async (b) => {
      const file = await ui.brandedFile(b.dataset.doc, 'a4');
      ui.showPaper(file.data, file.name);
      ui.ok(
        b.dataset.doc === 'receipts'
          ? 'A4 receipts are open. Use Print.'
          : 'A4 statement is open. Use Print.',
      );
    },
    sheet: async (b) => {
      const file = await ui.brandedFile(b.dataset.doc, 'xlsx');
      ui.saveBytes(file.name, file.type, file.data);
      ui.ok(b.dataset.doc === 'receipts' ? 'Excel receipts saved.' : 'Excel statement saved.');
    },
    share: async (b) => {
      const fmt = b.dataset.fmt === 'xlsx' ? 'xlsx' : 'a4';
      const file = await ui.brandedFile(b.dataset.doc, fmt);
      const blob =
        file.data instanceof Uint8Array
          ? new Blob([file.data], { type: file.type })
          : new Blob([file.data], { type: file.type });
      const shared = new File([blob], file.name, { type: file.type });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [shared] }))) {
        try {
          await navigator.share({
            files: [shared],
            title: file.name,
            text: `${ui.S.meta.business} · AST-Logs`,
          });
          ui.ok(fmt === 'xlsx' ? 'Excel file shared.' : 'A4 paper shared.');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      ui.saveBytes(file.name, file.type, file.data);
      ui.ok('This browser cannot share files directly. The file was downloaded instead.');
    },
  },
  forms: {},
  changes: {
    period: () => {
      ui.repFrom = document.querySelector('#pf').value;
      ui.repTo = document.querySelector('#pt').value;
      if (ui.repFrom && ui.repTo && ui.repFrom > ui.repTo)
        throw new Error('"From" must be on or before "To"');
      ui.render();
    },
    clientpick: (t) => {
      ui.repClient = t.value;
      ui.render();
    },
  },
};
