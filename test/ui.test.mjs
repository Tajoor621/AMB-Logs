// AMC-Logs logo is integrated here: these checks cover the views that show the logo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

const S = {
  meta: { currency: 'USD', business: 'Noor Fleet' },
  clients: [
    {
      id: 'c1',
      name: 'Ada',
      is_active: true,
      default_fare_minor: 1500,
      opening_balance_minor: 0,
      phone: '',
    },
  ],
  entries: [],
  vehicles: [],
  drivers: [],
  audit: [],
  lockMinutes: 10,
  signing: { fingerprint: 'abc' },
  seq: 0,
};

const ui = {
  S,
  brandLockup: '<img alt="AMC-Logs logo">',
  esc: (value) => String(value ?? ''),
  pending: { code: 'code-code' },
  draftType: 'fare',
  CATS: ['fuel', 'other'],
  localDate: () => '2026-01-15',
  money: (minor, currency) => `${(minor / 100).toFixed(2)} ${currency}`,
  sumOf: (list) => list.reduce((total, entry) => total + entry.amount_minor, 0),
  bal: () => 0,
  tbl: () => '<table></table>',
  statement: () => ({ opening: 0, fares: 0, paid: 0, closing: 0, lines: [] }),
  pl: () => ({ income: 0, clientIncome: 0, taxi: 0, byCat: {}, commission: 0, net: 0 }),
  aging: () => [0, 0, 0, 0, 0],
  auditBanner: () => '',
  auditList: () => '<p>check</p>',
  reportBounds: () => ({ from: '2026-01-01', to: '2026-01-31', invalid: false }),
  BUCKETS: ['Current', '1-30', '31-60', '61-90', '90+'],
  clientEdit: null,
  entryEdit: null,
  ledgerQuery: '',
  ledgerFilter: 'all',
  repClient: 'c1',
  taxiEdit: null,
  cashbookFrom: () => ({ title: 'Cash book', asOf: '2026-01-31', rows: [], summary: [] }),
  cashbookMarkup: () => '<article>book</article>',
  hasPreRestore: false,
  newCodeText: '',
  verifyText: '',
  verifyOk: false,
  desc: () => 0,
};

const views = {
  'setup.mjs': ['setupView'],
  'recovery.mjs': ['recoveryView'],
  'lock.mjs': ['lockView', 'brokenView'],
  'dashboard.mjs': ['dashboardView', 'entryView'],
  'clients.mjs': ['clientsView'],
  'ledger.mjs': ['ledgerView'],
  'reports.mjs': ['reportsView'],
  'taxi.mjs': ['taxiView'],
  'settings.mjs': ['settingsView'],
  'backups.mjs': ['backupPanel'],
};

test('each view module renders and exports a handler table', async () => {
  const files = readdirSync(new URL('../src/ui/', import.meta.url)).filter(
    (name) => name.endsWith('.mjs') && name !== 'trip-fields.mjs',
  );
  assert.deepEqual(files.sort(), Object.keys(views).sort());
  const loaded = [];
  for (const [file, names] of Object.entries(views)) {
    const mod = await import(new URL(`../src/ui/${file}`, import.meta.url).href);
    mod.bind(ui);
    loaded.push([file, names, mod]);
  }
  for (const [file, names, mod] of loaded) {
    assert.equal(typeof mod.handlers, 'object');
    assert.ok(mod.handlers.actions && mod.handlers.forms && mod.handlers.changes);
    for (const name of names) {
      const html = mod[name]();
      assert.equal(typeof html, 'string');
      assert.match(
        html,
        /AMC-Logs|form|card|Fleet|backup/i,
        `${file} ${name} rendered nothing useful`,
      );
      const outside = html.replace(/<label\b[^>]*>[\s\S]*?<\/label>/g, '');
      assert.equal(
        /<(input|select)\b/.test(outside),
        false,
        `${file} ${name} has an unlabeled control`,
      );
      assert.equal(html.includes('style='), false, `${file} ${name} still has an inline style`);
    }
  }
});
