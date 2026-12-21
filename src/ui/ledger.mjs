// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
import { tripText, tripFromForm } from '../domain/trips.mjs';
import { tripFields } from './trip-fields.mjs';
let ui;
export function bind(value) {
  ui = value;
}

export function ledgerView() {
  const { desc, esc, money, entryEdit, CATS, S, ledgerQuery, ledgerFilter } = ui;
  const cur = S.meta.currency,
    name = (id) => S.clients.find((c) => c.id === id)?.name || '';
  const q = ledgerQuery.trim().toLowerCase();
  const rows = S.entries
    .filter((e) => ledgerFilter === 'all' || e.type === ledgerFilter)
    .filter((e) => {
      if (!q) return true;
      const blob = [
        e.type,
        e.business_date,
        name(e.client_id),
        e.category,
        e.description,
        tripText(e),
        (e.amount_minor / 100).toFixed(2),
      ]
        .join(' ')
        .toLowerCase();
      return blob.includes(q);
    })
    .sort(desc)
    .slice(0, 300);
  const body = rows
    .map((e) => {
      const actions = e.voided_at
        ? '<span class="muted">voided</span>'
        : `${e.type === 'commission' ? '<span class="muted">Follows fare</span>' : `<button data-act="entry-edit" data-id="${e.id}">Correct</button><button class="d" data-act="void" data-id="${e.id}">Void</button>`}`;
      return `<tr class="${e.voided_at ? 'voided' : ''}"><td>${e.business_date}</td><td>${e.type}</td><td>${esc(name(e.client_id) || e.category || '')}</td><td class="ledger-note">${esc([e.description, tripText(e)].filter(Boolean).join('\n'))}</td><td class="n">${money(e.amount_minor, cur)}</td><td>${actions}</td></tr>`;
    })
    .join('');
  const editing = entryEdit
    ? S.entries.find((e) => e.id === entryEdit && !e.voided_at && e.type !== 'commission')
    : null;
  const share =
    editing?.taxi_trip && editing.amount_minor
      ? String(Math.round(((editing.driver_share_minor || 0) * 10000) / editing.amount_minor) / 100)
      : '';
  const editCard = editing
    ? `<div class="card"><h2>Correct entry</h2><form data-form="entry-edit" data-id="${editing.id}"><div class="row">
  <div><label>${editing.type === 'fare' && !editing.taxi_trip ? 'Trip date (pickup)' : 'Date'}<input type="date" name="date" value="${esc(editing.business_date)}" required></label></div>
  <div><label>Amount (${esc(cur)})<input name="amount" inputmode="decimal" value="${(editing.amount_minor / 100).toFixed(2)}" required></label></div>
  ${editing.type === 'receipt' ? `<div><label>Method<select name="method">${['cash', 'card', 'bank'].map((m) => `<option ${m === editing.payment_method ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>` : ''}
  ${editing.type === 'expense' ? `<div><label>Category<select name="category">${CATS.map((c) => `<option ${c === (editing.category || 'other') ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>` : ''}
  ${editing.taxi_trip ? `<div><label>Driver share %<input name="share" inputmode="decimal" value="${esc(share)}" required></label></div><div><label>Trip count<input name="trips" type="number" min="1" value="${editing.trip_count || 1}" required></label></div>` : ''}
  </div>${editing.type === 'fare' && !editing.taxi_trip ? tripFields(esc, editing) : ''}<label>Note<input name="desc" value="${esc(editing.description || '')}"></label><button class="p">Save correction</button><button type="button" data-act="entry-edit-cancel">Cancel</button></form></div>`
    : '';
  return `${editCard}<div class="card"><h2>Ledger</h2>
<div class="row"><div><label>Show<select data-act="filter">${['all', 'fare', 'receipt', 'expense', 'commission'].map((x) => `<option value="${x}" ${x === ledgerFilter ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
<div><label>Search<input id="ledgerq" value="${esc(ledgerQuery)}" placeholder="Client, route, time, note"></label></div></div>
<p class="muted">${rows.length} shown. Correct a date, route, trip time, amount or note. Voiding keeps the row but removes it from totals. Driver-share rows follow their fare.</p>
<div class="table-scroll"><table><thead><tr><th>Date</th><th>Type</th><th>Client / category</th><th>Note</th><th class="n">Amount</th><th></th></tr></thead><tbody>${body || '<tr><td class="muted" colspan="6">No entries.</td></tr>'}</tbody></table></div></div>`;
}

export const handlers = {
  actions: {
    void: async (b) => {
      if (
        !confirm(
          'Void this entry? It stays in the ledger for audit but is removed from all totals.',
        )
      )
        return;
      const at = new Date().toISOString();
      const target = ui.S.entries.find((e) => e.id === b.dataset.id);
      if (!target || target.voided_at) return;
      if (target.type === 'commission') throw new Error('Void or correct the linked fare instead.');
      if (target.type === 'fare' && target.taxi_trip && Number(target.distance_km) > 0) {
        const v = (ui.S.vehicles || []).find((x) => x.id === target.vehicle_id);
        if (v)
          v.odometer = Math.max(
            0,
            Math.round(((Number(v.odometer) || 0) - Number(target.distance_km)) * 1000) / 1000,
          );
      }
      ui.S.entries = ui.voidEntry(ui.S.entries, b.dataset.id, at);
      await ui.save({ repair: true });
      ui.ok('Entry voided');
    },
    'entry-edit': (b) => {
      ui.entryEdit = b.dataset.id;
      ui.view = 'ledger';
      ui.render();
    },
    'entry-edit-cancel': () => {
      ui.entryEdit = null;
      ui.render();
    },
  },
  forms: {
    'entry-edit': async function (f, d) {
      const patch = {
        date: d.get('date'),
        amount_minor: ui.toMinor(d.get('amount')),
        description: d.get('desc') || '',
      };
      if (d.has('pickup')) patch.trip = tripFromForm(patch.date, d);
      if (d.get('method')) patch.payment_method = d.get('method');
      if (d.get('category')) patch.category = d.get('category');
      if (d.get('share') != null && String(d.get('share')) !== '')
        patch.sharePercent = Number(d.get('share'));
      if (d.get('trips')) patch.tripCount = Number(d.get('trips'));
      const next = ui.reviseEntry(ui.S, f.dataset.id, patch);
      ui.S.entries = next.entries;
      await ui.save();
      ui.entryEdit = null;
      ui.ok('Entry corrected');
    },
  },
  changes: {
    filter: (t) => {
      ui.ledgerFilter = t.value;
      ui.render();
    },
  },
};
