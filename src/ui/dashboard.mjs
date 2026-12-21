// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
import { lastClientRoute, tripFromForm } from '../domain/trips.mjs';
import { tripFields, updateLastRoute } from './trip-fields.mjs';
let ui;
export function bind(value) {
  ui = value;
}

export function entryView() {
  const { draftType, esc, CATS, S, localDate } = ui;
  const act = S.clients.filter((c) => c.is_active),
    t = draftType,
    cur = S.meta.currency;
  const tabs = ['fare', 'receipt', 'expense']
    .map(
      (x) =>
        `<button class="${x === t ? 'p' : ''}" data-act="type" data-type="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`,
    )
    .join(' ');
  const needsClient = t !== 'expense';
  if (needsClient && !act.length)
    return '<div class="card"><h2>Record</h2><p>Add an active client first.</p></div>';
  const fareOf = (c) => ((c.default_fare_minor || 0) / 100).toFixed(2);
  const clientSel = `<div><label>Client<select name="client" required>${act.map((c) => `<option value="${c.id}" data-fare="${fareOf(c)}">${esc(c.name)}</option>`).join('')}</select></label></div>`;
  const catSel = `<div><label>Category<select name="category">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></label></div>`;
  const savedRoute = t === 'fare' ? lastClientRoute(S.entries, act[0]?.id) : null;
  const fareValue = t === 'fare' && act[0]?.default_fare_minor ? ` value="${fareOf(act[0])}"` : '';
  return `<div class="card"><h2>Record</h2><div>${tabs}</div>
<form data-form="entry" data-type="${t}"><div class="row">
${needsClient ? clientSel : catSel}
<div><label>${t === 'fare' ? 'Trip date (pickup)' : 'Date'}<input type="date" name="date" value="${localDate()}" required></label></div>
<div><label>Amount (${esc(cur)})<input name="amount" inputmode="decimal" placeholder="0.00" required${fareValue}></label></div>
${t === 'fare' ? '<div><label>Driver share % (optional)<input name="share" inputmode="decimal" placeholder="0"></label></div>' : ''}
${t === 'receipt' ? '<div><label>Method<select name="method"><option>cash</option><option>card</option><option>bank</option></select></label></div>' : ''}
</div>${t === 'fare' ? tripFields(esc, null, true, savedRoute) : ''}<label>Note<input name="desc"></label><button class="p">Save ${t}</button></form></div>`;
}

export function dashboardView() {
  const { localDate, bal, money, auditBanner, tbl, esc, S } = ui;
  const t = localDate(),
    cur = S.meta.currency,
    month = t.slice(0, 8) + '01';
  const today = periodSplit(t, t),
    monthFig = periodSplit(month, t);
  const owing = S.clients
    .map((c) => ({ c, b: bal(c, S.entries, (e) => e.business_date <= t) }))
    .filter((x) => x.b > 0)
    .sort((a, b) => b.b - a.b);
  const outstanding = owing.reduce((s, x) => s + x.b, 0);
  const line = (fig) =>
    `Client ${money(fig.client, cur)} · Taxi ${money(fig.taxi, cur)} · Costs ${money(fig.costs, cur)}`;
  return `${auditBanner()}<div class="stats">
<div class="card"><div class="muted">Outstanding</div><div class="big">${money(outstanding, cur)}</div></div>
<div class="card"><div class="muted">Today</div><div class="big">${money(today.net, cur)}</div><p class="muted">${line(today)}</p></div>
<div class="card"><div class="muted">This month</div><div class="big">${money(monthFig.net, cur)}</div><p class="muted">${line(monthFig)}</p></div></div>
<div class="card"><h2>Quick actions</h2>
<button class="p" data-act="new" data-type="fare">New trip / fare</button><button data-act="nav" data-view="taxi">Taxi Fleet</button>
<button data-act="new" data-type="receipt">Record payment</button>
<button data-act="new" data-type="expense">Add expense</button></div>
<div class="card"><h2>Clients owing</h2>${
    owing.length
      ? tbl(
          [{ h: 'Client' }, { h: 'Balance', n: 1 }],
          owing.map((x) => [
            esc(x.c.name) + (x.c.is_active ? '' : ' <span class="muted">(inactive)</span>'),
            money(x.b, cur),
          ]),
        )
      : '<p class="muted">Nobody owes money right now.</p>'
  }</div>`;
}

function periodSplit(from, to) {
  const { sumOf, S } = ui;
  const rows = S.entries.filter(
    (e) => !e.voided_at && e.business_date >= from && e.business_date <= to,
  );
  const client = sumOf(rows.filter((e) => e.type === 'fare' && !e.taxi_trip));
  const taxi = sumOf(rows.filter((e) => e.type === 'fare' && e.taxi_trip));
  const costs = sumOf(rows.filter((e) => e.type === 'expense' || e.type === 'commission'));
  return { client, taxi, costs, net: client + taxi - costs };
}

export const handlers = {
  actions: {
    'last-route': (b) => {
      const f = b.closest('form');
      const route = lastClientRoute(ui.S.entries, f.elements.client.value);
      if (!route) throw new Error('No previous route recorded for this client.');
      f.elements.pickup.value = route.pickup;
      f.elements.dropoff.value = route.dropoff;
      updateLastRoute(f, route);
    },
    nav: (b) => {
      ui.view = b.dataset.view;
      ui.flash = null;
      ui.newCodeText = null;
      ui.render();
    },
    new: (b) => {
      ui.draftType = b.dataset.type;
      ui.view = 'entry';
      ui.flash = null;
      ui.render();
    },
    type: (b) => {
      ui.draftType = b.dataset.type;
      ui.render();
    },
  },
  forms: {
    entry: async function (f, d) {
      const type = f.dataset.type,
        amount = ui.toMinor(d.get('amount'));
      if (amount <= 0) throw new Error('Amount must be more than zero');
      const now = new Date().toISOString();
      const e = {
        id: crypto.randomUUID(),
        type,
        business_date: d.get('date'),
        amount_minor: amount,
        description: (d.get('desc') || '').trim(),
        created_at: now,
        voided_at: null,
      };
      if (type === 'expense') e.category = d.get('category');
      else {
        e.client_id = d.get('client');
        if (!ui.S.clients.some((c) => c.id === e.client_id && c.is_active))
          throw new Error('Choose an active client');
      }
      if (type === 'receipt') e.payment_method = d.get('method');
      if (type === 'fare') {
        const trip = tripFromForm(e.business_date, d);
        if (trip) e.trip = trip;
      }
      let note = '';
      const bps = type === 'fare' && d.get('share') ? Math.round(Number(d.get('share')) * 100) : 0;
      if (type === 'fare' && d.get('share') && !(bps >= 0 && bps <= 10000))
        throw new Error('Driver share must be 0 to 100');
      ui.S.entries.push(e);
      const cm = ui.taxiCommissionMinor(amount, bps / 100);
      if (cm > 0) {
        ui.S.entries.push({
          id: crypto.randomUUID(),
          type: 'commission',
          fare_id: e.id,
          business_date: e.business_date,
          amount_minor: cm,
          category: 'driver_commission',
          description: 'Driver share',
          created_at: now,
          voided_at: null,
        });
        note = ` (driver share ${ui.money(cm, ui.S.meta.currency)})`;
      }
      await ui.save();
      ui.ok(`Saved ${type}: ${ui.money(amount, ui.S.meta.currency)}${note}`);
    },
  },
  changes: {},
};
