// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
import { lastClientRoute } from '../domain/trips.mjs';
let ui;
export function bind(value) {
  ui = value;
}

export function clientsView() {
  const { localDate, esc, money, bal, tbl, S, clientEdit } = ui;
  const cur = S.meta.currency,
    t = localDate();
  const rows = S.clients.map((c) => {
    const route = lastClientRoute(S.entries, c.id);
    return [
      esc(c.name) + (c.is_active ? '' : ' <span class="muted">(inactive)</span>'),
      money(
        bal(c, S.entries, (e) => e.business_date <= t),
        cur,
      ),
      money(c.default_fare_minor, cur),
      route ? esc(route.pickup + ' → ' + route.dropoff) : '—',
      `<button class="p" data-act="client-statement" data-id="${c.id}">Statement</button><button data-act="client-edit" data-id="${c.id}">Edit</button><button data-act="toggle" data-id="${c.id}">${c.is_active ? 'Deactivate' : 'Reactivate'}</button>`,
    ];
  });
  const editing = clientEdit ? S.clients.find((c) => c.id === clientEdit) : null;
  return `<div class="card"><h2>Add client</h2><form data-form="client"><div class="row">
<div><label>Name<input name="name" required></label></div>
<div><label>Phone<input name="phone"></label></div>
<div><label>Default fare<input name="fare" inputmode="decimal" placeholder="0.00"></label></div>
<div><label>Opening balance owed<input name="open" inputmode="decimal" placeholder="0.00"></label></div></div>
<button class="p">Add client</button></form></div>
<div class="card"><h2>Clients</h2>${S.clients.length ? tbl([{ h: 'Name' }, { h: 'Balance', n: 1 }, { h: 'Default fare', n: 1 }, { h: 'Last route' }, { h: '' }], rows) : '<p class="muted">No clients yet.</p>'}</div>
${editing ? `<div class="card"><h2>Edit client</h2><form data-form="client-edit" data-id="${editing.id}"><div class="row"><div><label>Client name<input name="name" value="${esc(editing.name)}" required></label></div><div><label>Phone<input name="phone" value="${esc(editing.phone || '')}"></label></div><div><label>Default fare (${esc(cur)})<input name="fare" inputmode="decimal" value="${(editing.default_fare_minor / 100).toFixed(2)}"></label></div></div><p class="muted">Opening balance and previous transactions are not changed.</p><button class="p">Save client</button><button type="button" data-act="client-edit-cancel">Cancel</button></form></div>` : ''}`;
}

export const handlers = {
  actions: {
    'client-statement': (b) => {
      ui.repClient = b.dataset.id;
      ui.view = 'reports';
      ui.render();
      window.scrollTo(0, 0);
    },
    toggle: async (b) => {
      const c = ui.S.clients.find((x) => x.id === b.dataset.id);
      c.is_active = !c.is_active;
      await ui.save();
      ui.ok(c.is_active ? 'Client reactivated' : 'Client deactivated');
    },
    'client-edit': (b) => {
      ui.clientEdit = b.dataset.id;
      ui.view = 'clients';
      ui.render();
    },
    'client-edit-cancel': () => {
      ui.clientEdit = null;
      ui.render();
    },
  },
  forms: {
    client: async function (_f, d) {
      const name = String(d.get('name')).trim();
      if (!name) throw new Error('Name is required');
      if (ui.S.clients.some((c) => c.name.toLowerCase() === name.toLowerCase()))
        throw new Error('This client already exists.');
      ui.S.clients.push({
        id: crypto.randomUUID(),
        name,
        phone: String(d.get('phone') || '').trim(),
        default_fare_minor: ui.toMinor(d.get('fare') || '0'),
        opening_balance_minor: ui.toMinor(d.get('open') || '0'),
        is_active: true,
        created_at: new Date().toISOString(),
      });
      await ui.save();
      ui.ok(`Client added: ${name}`);
    },
    'client-edit': async function (f, d) {
      const c = ui.S.clients.find((x) => x.id === f.dataset.id);
      if (!c) throw new Error('Client record unavailable.');
      const name = String(d.get('name')).trim();
      if (ui.S.clients.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase()))
        throw new Error('Another client has that name.');
      c.name = name;
      c.phone = String(d.get('phone') || '').trim();
      c.default_fare_minor = ui.toMinor(d.get('fare') || '0');
      ui.clientEdit = null;
      await ui.save();
      ui.ok('Client profile updated');
    },
  },
  changes: {},
};
