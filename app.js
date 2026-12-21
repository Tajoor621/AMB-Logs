import {
  taxiCommissionMinor,
  createTaxiRevenueEntry,
  validateTaxiAssignment,
} from './src/domain/taxi.mjs';
import {
  a4Document,
  excelWorkbook,
  cashbookMarkup,
  cashbookFrom,
} from './src/export/documents.mjs';
import {
  balanceOn,
  statement as checkedStatement,
  receivablesAging,
  AGING_BUCKETS,
  voidEntry,
} from './src/domain/ledger.mjs';
import { validateBooks } from './src/domain/validate.mjs';
import {
  appendAudit,
  verifyAudit,
  describeChange,
  auditExport,
  booksDigest,
} from './src/domain/audit.mjs';
import { toMinor, minorText } from './src/domain/money.mjs';
import { localDate, calendarDate, calendarPeriod } from './src/domain/dates.mjs';
import { lastClientRoute } from './src/domain/trips.mjs';
import { updateLastRoute } from './src/ui/trip-fields.mjs';
import { pdfStatement } from './src/export/pdf.mjs';
import { wordStatement } from './src/export/word.mjs';
import { reviseEntry } from './src/domain/revise.mjs';
import { csvField } from './src/export/cells.mjs';
import { assertPassphrase, passphraseStrength } from './src/security/passphrase.mjs';
import {
  createVault,
  unlockWithPassphrase,
  unlockWithRecovery,
  resetPassphraseWithRecovery,
  rotateRecoveryCode,
  changePassphrase,
  encryptBackup,
  decryptBackup,
} from './src/security/vault.mjs';
import {
  createSigningKey,
  signPayload,
  verifyBlock,
  statementPayload,
  receiptsPayload,
  sealJson,
  readSignedBytes,
} from './src/security/sign.mjs';
import { bind as bindSetup, setupView, handlers as setupHandlers } from './src/ui/setup.mjs';
import {
  bind as bindRecovery,
  recoveryView,
  handlers as recoveryHandlers,
} from './src/ui/recovery.mjs';
import {
  bind as bindLock,
  lockView,
  brokenView,
  handlers as lockHandlers,
} from './src/ui/lock.mjs';
import {
  bind as bindDashboard,
  dashboardView,
  entryView,
  handlers as dashboardHandlers,
} from './src/ui/dashboard.mjs';
import { bind as bindClients, clientsView, handlers as clientHandlers } from './src/ui/clients.mjs';
import { bind as bindLedger, ledgerView, handlers as ledgerHandlers } from './src/ui/ledger.mjs';
import { bind as bindReports, reportsView, handlers as reportHandlers } from './src/ui/reports.mjs';
import { bind as bindTaxi, taxiView, handlers as taxiHandlers } from './src/ui/taxi.mjs';
import {
  bind as bindSettings,
  settingsView,
  handlers as settingsHandlers,
} from './src/ui/settings.mjs';
import { bind as bindBackups, handlers as backupHandlers } from './src/ui/backups.mjs';
// AMC-Logs logo is integrated in this module: header, letterhead, A4 paper, and Excel sheets.
// ===== Helpers =====
const $ = (s) => document.querySelector(s);
const enc = new TextEncoder(),
  dec = new TextDecoder();
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const money = (m, cur) => (Number.isSafeInteger(m) ? `${minorText(m)} ${esc(cur)}` : '—');
const sumOf = (l) => l.reduce((t, e) => t + e.amount_minor, 0);
const stamp = (e) => String(e?.created_at || e?.id || '');
const asc = (a, b) =>
  String(a.business_date || '').localeCompare(String(b.business_date || '')) ||
  stamp(a).localeCompare(stamp(b));
const desc = (a, b) =>
  String(b.business_date || '').localeCompare(String(a.business_date || '')) ||
  stamp(b).localeCompare(stamp(a));
const tbl = (cols, rows) =>
  `<div class="table-scroll"><table><thead><tr>${cols.map((c) => `<th class="${c.n ? 'n' : ''}">${c.h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => `<td class="${cols[i].n ? 'n' : ''}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const TABS = [
  ['dashboard', 'Dashboard'],
  ['taxi', 'Taxi Fleet'],
  ['clients', 'Clients'],
  ['ledger', 'Ledger'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
];
const CATS = ['fuel', 'maintenance', 'insurance', 'toll', 'parking', 'wash', 'other'];
const BUCKETS = ['Current', '1-30', '31-60', '61-90', '90+'];

// ===== Accounting (mirrors src/domain/ledger.mjs) =====
function bal(c, E, ok) {
  let b = c.opening_balance_minor;
  for (const e of E) {
    if (e.client_id !== c.id || e.voided_at || !ok(e)) continue;
    if (e.type === 'fare') b += e.amount_minor;
    else if (e.type === 'receipt') b -= e.amount_minor;
  }
  return b;
}
function statement(c, E, from, to, number) {
  const report = checkedStatement(c, E, { from, to, number });
  return {
    number: report.number,
    from,
    to,
    opening: report.opening_minor,
    fares: report.fares_minor,
    paid: report.paid_minor,
    closing: report.closing_minor,
    lines: report.lines,
  };
}
function pl(E, from, to) {
  const r = E.filter((e) => !e.voided_at && e.business_date >= from && e.business_date <= to);
  const fares = r.filter((e) => e.type === 'fare');
  const income = sumOf(fares);
  const taxi = sumOf(fares.filter((e) => e.taxi_trip));
  const exp = r.filter((e) => e.type === 'expense');
  const commission = sumOf(r.filter((e) => e.type === 'commission'));
  const byCat = Object.create(null);
  for (const e of exp) {
    const k = e.category || 'other';
    byCat[k] = (byCat[k] || 0) + e.amount_minor;
  }
  return {
    income,
    clientIncome: income - taxi,
    taxi,
    byCat,
    commission,
    net: income - sumOf(exp) - commission,
  };
}
function aging(c, E, asOf) {
  const report = receivablesAging(c, E, asOf);
  return AGING_BUCKETS.map((bucket) => report.buckets[bucket]);
}

// ===== Crypto: vault.mjs is the only KDF and recovery implementation =====
const subtle = crypto.subtle;
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));

function zeroPrivateJwk(obj) {
  const jwk = obj?.signing?.privateJwk;
  if (!jwk || typeof jwk.d !== 'string') return;
  const bytes = new Uint8Array(jwk.d.length);
  bytes.fill(0);
  jwk.d = '';
  delete obj.signing.privateJwk;
  bytes.fill(0);
}
function wipeSecrets() {
  if (dek) dek.fill(0);
  dek = null;
  zeroPrivateJwk(S);
  zeroPrivateJwk(booksSnap);
  zeroPrivateJwk(pending?.S);
  clearTimeout(idle);
}

// ===== Storage: only ciphertext is persisted =====
const idb = () => {
  if (!idb.promise) {
    idb.promise = new Promise((res, rej) => {
      const r = indexedDB.open('ast-logs', 1); // Keep existing encrypted books.
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv');
      };
      r.onsuccess = () => {
        const db = r.result;
        db.onclose = () => {
          idb.promise = null;
        };
        db.onversionchange = () => {
          db.close();
          idb.promise = null;
        };
        res(db);
      };
      r.onerror = () => {
        idb.promise = null;
        rej(r.error);
      };
    });
  }
  return idb.promise;
};
async function kvGet(k) {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = db.transaction('kv').objectStore('kv').get(k);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
// Refuse writes from a tab that still holds a different vault's key.
async function guardedWrite(k, v, remove = false) {
  const db = await idb();
  const expected = record;
  if (!expected) throw new Error('Unlock your vault first.');
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    const read = store.get('vault');
    let conflict = false;
    read.onsuccess = () => {
      if (JSON.stringify(read.result) !== JSON.stringify(expected)) {
        conflict = true;
        tx.abort();
      } else if (remove) store.delete(k);
      else store.put(v, k);
    };
    tx.oncomplete = res;
    tx.onabort = () =>
      rej(
        conflict
          ? new Error('The active vault changed in another tab. Reload before continuing.')
          : tx.error || new Error('Storage write failed.'),
      );
  });
}
async function kvSet(k, v) {
  return guardedWrite(k, v);
}
async function kvDel(k) {
  return guardedWrite(k, undefined, true);
}

// Archive/switch never needs a DEK: it only moves opaque encrypted records.
// A single archive slot prevents accidentally replacing an older locked vault.
async function moveVault(switchArchive) {
  if (S || pending) throw new Error('Lock the vault before switching.');
  const db = await idb();
  const expected = record;
  const next = await new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    const vault = store.get('vault');
    const data = store.get('data');
    const preRestore = store.get('pre-restore');
    const archive = store.get('locked-archive');
    let error;
    let result;
    const abort = (message) => {
      error = new Error(message);
      tx.abort();
    };
    archive.onsuccess = () => {
      if (JSON.stringify(vault.result || null) !== JSON.stringify(expected)) {
        abort('The active vault changed in another tab. Reload before continuing.');
        return;
      }
      const old = archive.result;
      if (switchArchive ? !old?.record : old || !vault.result) {
        abort(
          switchArchive
            ? 'No archived vault is available.'
            : 'An archive already exists or there is no active vault.',
        );
        return;
      }
      if (!vault.result && (data.result || preRestore.result)) {
        abort('Unexpected encrypted data is present. Nothing was changed.');
        return;
      }
      const active = vault.result
        ? { record: vault.result, data: data.result, preRestore: preRestore.result }
        : null;
      const replacement = switchArchive ? old : null;
      if (active) store.put(active, 'locked-archive');
      else store.delete('locked-archive');
      for (const [key, value] of [
        ['vault', replacement?.record],
        ['data', replacement?.data],
        ['pre-restore', replacement?.preRestore],
      ]) {
        if (value === undefined) store.delete(key);
        else store.put(value, key);
      }
      result = { record: replacement?.record || null, archiveAvailable: !!active };
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () =>
      reject(error || tx.error || new Error('Vault switch failed. Nothing was changed.'));
  });
  wipeSecrets();
  record = next.record;
  archiveAvailable = next.archiveAvailable;
  brokenVault = false;
  hasPreRestore = false;
  savedSnap = null;
  ok(
    switchArchive
      ? 'Archived vault selected. Use its original credentials to unlock.'
      : 'Old vault encrypted and preserved. You may now create a new vault.',
  );
}
async function sealJSON(obj) {
  const k = await subtle.importKey('raw', dek, 'AES-GCM', false, ['encrypt']);
  const iv = rnd(12);
  return {
    iv,
    ct: new Uint8Array(
      await subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj))),
    ),
  };
}
async function openJSON(sealed, keyBytes = dek) {
  const k = await subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(
    dec.decode(await subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, k, sealed.ct)),
  );
}
// Change only the authenticated wrapping record. Compare both stored values in
// the write transaction so a concurrent tab cannot replace the verified vault.
async function resetWithRecovery(code, next) {
  const current = await kvGet('vault');
  const sealed = await kvGet('data');
  if (!current || !sealed) throw new Error('Encrypted books missing. Nothing was changed.');
  const result = await resetPassphraseWithRecovery(current, code, next);
  let books;
  try {
    try {
      books = await openJSON(sealed, result.dek);
    } catch {
      throw new Error('Encrypted books could not be opened. Nothing was changed.');
    }
    assertPassphrase(next, books?.meta?.business);
    const db = await idb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      const store = tx.objectStore('kv');
      const vaultRead = store.get('vault');
      const dataRead = store.get('data');
      let changed = false;
      dataRead.onsuccess = () => {
        if (
          JSON.stringify(vaultRead.result) !== JSON.stringify(current) ||
          JSON.stringify(dataRead.result) !== JSON.stringify(sealed)
        ) {
          changed = true;
          tx.abort();
          return;
        }
        store.put(result.record, 'vault');
      };
      tx.oncomplete = resolve;
      tx.onabort = () =>
        reject(
          changed
            ? new Error('Vault changed in another tab. Close other tabs and try again.')
            : tx.error || new Error('Passphrase reset was not saved.'),
        );
    });
    record = result.record;
  } finally {
    result.dek.fill(0);
    zeroPrivateJwk(books);
  }
}
const save = async ({ repair = false, initialRecord = null } = {}) => {
  const before = savedSnap ? JSON.parse(JSON.stringify(savedSnap)) : null;
  try {
    await refreshAudit({ allowTipDrift: true });
    const chainErrors = (audit.errors || []).filter((error) =>
      String(error.code || '').startsWith('chain'),
    );
    const otherErrors = (audit.errors || []).filter(
      (error) => !String(error.code || '').startsWith('chain'),
    );
    if (chainErrors.length) throw new Error(chainErrors[0].message);
    if (!repair && otherErrors.length) throw new Error(otherErrors[0].message);
    if (!(S.signing?.privateJwk?.d && S.signing?.publicJwk?.x && S.signing?.fingerprint))
      S.signing = await createSigningKey();
    const change = saveNote || describeChange(before, S);
    saveNote = null;
    S.audit = await appendAudit(S, {
      at: new Date().toISOString(),
      action: change.action,
      note: change.note,
    });
    await refreshAudit();
    const chainAfter = (audit.errors || []).filter((error) =>
      String(error.code || '').startsWith('chain'),
    );
    const otherAfter = (audit.errors || []).filter(
      (error) => !String(error.code || '').startsWith('chain'),
    );
    if (chainAfter.length) throw new Error(chainAfter[0].message);
    if (!repair && otherAfter.length) throw new Error(otherAfter[0].message);
    const sealed = await sealJSON(S);
    if (initialRecord) {
      // The vault and encrypted books must become visible in the same transaction.
      const db = await idb();
      await new Promise((resolve, reject) => {
        const t = db.transaction('kv', 'readwrite');
        const store = t.objectStore('kv');
        // add, not put, so a second tab cannot replace a vault during setup.
        store.add(initialRecord, 'vault');
        store.add(sealed, 'data');
        t.oncomplete = resolve;
        t.onabort = () => reject(t.error || new Error('Vault creation aborted'));
        t.onerror = () => reject(t.error);
      });
    } else await kvSet('data', sealed);
    savedSnap = JSON.parse(JSON.stringify(S));
  } catch (err) {
    saveNote = null;
    await restoreUndo();
    throw err;
  }
};

// ===== App state =====
let storageError = '';
let archiveAvailable = false;
let record = null,
  dek = null,
  S = null,
  pending = null,
  view = 'dashboard',
  flash = null,
  newCodeText = null;
let draftType = 'fare',
  ledgerFilter = 'all',
  repFrom = null,
  repTo = null,
  repKind = 'monthly',
  repAnchor = null,
  repFormat = 'pdf',
  repClient = null,
  lastSt = null,
  statementIssuance = null,
  idle = 0,
  hiddenAt = 0,
  taxiEdit = null,
  clientEdit = null;
let logoBytes = null,
  logoHref = '',
  watermarkHref = '',
  watermarkBytes = null,
  watermarkTransparent = null;
let audit = { ok: true, errors: [], warnings: [] };
let booksSnap = null,
  savedSnap = null,
  saveNote = null,
  fileSeal = null,
  verifyText = '',
  verifyOk = false,
  busy = false;
let entryEdit = null,
  ledgerQuery = '',
  brokenVault = false,
  hasPreRestore = false;
function armUndo() {
  if (S) booksSnap = JSON.parse(JSON.stringify(S));
}
async function restoreUndo() {
  if (!booksSnap) return;
  const reverted = booksSnap;
  booksSnap = null;
  const dirty = savedSnap && booksDigest(savedSnap) !== booksDigest(reverted);
  S = reverted;
  if (dirty && dek) {
    try {
      await kvSet('data', await sealJSON(S));
    } catch {
      /* the next successful save writes the restored books */
    }
  }
  if (dirty) savedSnap = JSON.parse(JSON.stringify(S));
  try {
    await refreshAudit();
  } catch {
    audit = {
      ok: false,
      errors: [{ level: 'error', code: 'audit', message: 'Data check could not finish.' }],
      warnings: [],
    };
  }
}
function crossCheckBooks() {
  const drift = [];
  const asOf = '9999-12-31';
  for (const c of S.clients || []) {
    const inline = bal(c, S.entries, (e) => e.business_date <= asOf);
    if (inline !== balanceOn(c, S.entries, asOf))
      drift.push({
        level: 'error',
        code: 'drift',
        message: `${c.name}: the on-screen balance does not match the checked ledger.`,
      });
    const st = statement(c, S.entries, '0001-01-01', asOf, 'check');
    const off = checkedStatement(c, S.entries, {
      from: '0001-01-01',
      to: asOf,
      number: 'check',
    });
    if (
      st.opening !== off.opening_minor ||
      st.fares !== off.fares_minor ||
      st.paid !== off.paid_minor ||
      st.closing !== off.closing_minor
    ) {
      drift.push({
        level: 'error',
        code: 'drift',
        message: `${c.name}: the statement does not match the checked totals.`,
      });
    }
  }
  return drift;
}
async function refreshAudit({ allowTipDrift = false } = {}) {
  const report = validateBooks(S, { today: localDate() });
  const drift = crossCheckBooks();
  let chain = { ok: true, errors: [], warnings: [] };
  try {
    chain = await verifyAudit(S, { allowTipDrift });
  } catch (err) {
    chain = {
      ok: false,
      errors: [
        {
          level: 'error',
          code: 'chain',
          message: err.message || 'Audit chain check failed.',
        },
      ],
      warnings: [],
    };
  }
  audit = {
    ok: report.ok && drift.length === 0 && chain.ok,
    errors: [...report.errors, ...drift, ...chain.errors],
    warnings: [...report.warnings, ...chain.warnings],
  };
}
function auditBanner() {
  const items = [...(audit.errors || []), ...(audit.warnings || [])].filter(
    (item) => item.code !== 'chain-new',
  );
  if (!items.length) return '';
  return `<div class="card"><h2>Data check</h2><ul>${items
    .slice(0, 6)
    .map((i) => `<li class="${i.level === 'error' ? 'err' : ''}">${esc(i.message)}</li>`)
    .join('')}</ul></div>`;
}
function auditList() {
  const items = [...(audit.errors || []), ...(audit.warnings || [])];
  if (!items.length)
    return '<p class="ok">Automatic data check passed. Balances, fares, payments, and taxi shares agree.</p>';
  return `<ul>${items.map((i) => `<li class="${i.level === 'error' ? 'err' : ''}">${esc(i.message)}</li>`).join('')}</ul>`;
}
const brandLockup = `<img class="lockup" src="./lockup.webp" alt="AMC-Logs logo">`;

async function ensureLogo() {
  if (logoHref || logoBytes) return;
  try {
    const res = await fetch('./logo.jpg');
    if (!res.ok) throw new Error('logo');
    const buf = new Uint8Array(await res.arrayBuffer());
    logoBytes = buf;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000)
      bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    logoHref = `data:image/jpeg;base64,${btoa(bin)}`;
  } catch {
    logoBytes = null;
    logoHref = '';
  }
}
// Recolor the exact app logo onto white paper, without a black rectangle.
async function ensureWatermark() {
  if (watermarkBytes && watermarkHref && watermarkTransparent) return;
  const img = new Image();
  img.src = logoHref;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Report watermark rendering is unavailable.');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const tint = [134, 101, 46];
  const transparent = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const strength =
      Math.max(0, (Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]) - 13) / 242) *
      0.29;
    for (let channel = 0; channel < 3; channel++) {
      pixels.data[i + channel] = Math.round(255 - (255 - tint[channel]) * strength);
      transparent.data[i + channel] = tint[channel];
    }
    transparent.data[i + 3] = Math.round(strength * 255);
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const paleJpeg = canvas.toDataURL('image/jpeg', 0.93);
  watermarkBytes = Uint8Array.from(atob(paleJpeg.split(',')[1]), (char) => char.charCodeAt(0));
  ctx.putImageData(transparent, 0, 0);
  watermarkHref = canvas.toDataURL('image/png');
  watermarkTransparent = Uint8Array.from(atob(watermarkHref.split(',')[1]), (char) =>
    char.charCodeAt(0),
  );
}
const fileSafe = (s) =>
  String(s || 'amc-logs')
    .replace(/[^\p{L}\p{N}_.-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'amc-logs';
function reportBounds() {
  const today = localDate();
  if (['daily', 'weekly', 'monthly'].includes(repKind)) {
    return { ...calendarPeriod(repKind, repAnchor || today), invalid: false };
  }
  if (repKind === 'custom') {
    const from = repFrom ?? today,
      to = repTo ?? today;
    try {
      calendarDate(from);
      calendarDate(to);
      return { from, to, invalid: from > to };
    } catch {
      return { from, to, invalid: true };
    }
  }
  // All dates includes every active recorded business date, even a future-dated entry.
  const dates = (S?.entries || [])
    .filter((e) => !e.voided_at && e.business_date)
    .map((e) => e.business_date)
    .sort();
  return {
    from: dates.length && dates[0] < today ? dates[0] : today,
    to: dates.length && dates.at(-1) > today ? dates.at(-1) : today,
    invalid: false,
  };
}
function liveStatement(number) {
  const c = activeClient();
  for (const e of S.entries) {
    if (!e.voided_at && e.client_id === c.id && ['fare', 'receipt'].includes(e.type)) {
      try {
        calendarDate(e.business_date);
      } catch {
        throw new Error('Correct the invalid client transaction date in Ledger before exporting.');
      }
    }
  }
  const { from, to, invalid } = reportBounds();
  if (invalid) throw new Error('"From" must be on or before "To"');
  return { ...statement(c, S.entries, from, to, number || ''), name: c.name };
}
async function stampedStatement() {
  const preview = liveStatement('');
  const key = JSON.stringify([activeClient().id, S.meta, S.signing?.fingerprint, preview]);
  // The same unchanged statement has the same reference across PDF, Word, Excel and print.
  // If the ledger changes or a restored vault has a different sequence, issue a new reference.
  if (statementIssuance?.key === key && statementIssuance.seq === S.seq)
    return { ...preview, number: statementIssuance.number };
  S.seq = (S.seq || 0) + 1;
  const number = `AMC-${preview.to.slice(0, 4)}-${String(S.seq).padStart(6, '0')}`;
  await save();
  statementIssuance = { key, number, seq: S.seq };
  return { ...preview, number };
}
function activeClient() {
  const list = S.clients || [];
  const c = list.find((x) => x.id === repClient) || list.find((x) => x.is_active) || list[0];
  if (!c) throw new Error('Choose a client');
  return c;
}
function receiptList(client, from, to) {
  return S.entries
    .filter(
      (e) =>
        e.type === 'receipt' &&
        !e.voided_at &&
        e.client_id === client.id &&
        e.business_date >= from &&
        e.business_date <= to,
    )
    .sort(asc);
}
const slipNo = (e) =>
  `RCT-${e.business_date.split('-').join('')}-${e.id.slice(0, 4).toUpperCase()}`;
function statementData() {
  if (!lastSt) throw new Error('Choose a client first');
  const book = cashbookFrom(lastSt);
  return {
    kind: 'cashbook',
    business: S.meta.business,
    period: book.period,
    title: book.title,
    asOf: book.asOf,
    logoHref,
    watermarkHref,
    currency: S.meta.currency,
    docNo: lastSt.number,
    rows: book.rows,
    summary: book.summary,
    thanks: 'Thanks for your business',
    sealJson: fileSeal?.json,
    sealFingerprint: fileSeal?.fingerprint,
  };
}
function statementPaper() {
  return a4Document(statementData());
}
function statementBook() {
  if (!lastSt) throw new Error('Choose a client first');
  const book = cashbookFrom(lastSt);
  const head = ['Date', 'Trip route / time / notes', 'Cash In', 'Cash Out', 'Balance'].map((h) => ({
    v: h,
    header: true,
  }));
  return excelWorkbook(
    [
      {
        name: 'Statement',
        rows: [
          [{ v: String(book.title || 'Statement').toUpperCase(), header: true }],
          [book.period, S.meta.currency],
          [],
          head,
          ...book.rows.map((r) => [
            { v: r.date, top: true },
            { v: r.notes, wrap: true },
            r.cashIn == null ? '' : r.cashIn,
            r.cashOut == null ? '' : { v: r.cashOut, out: true },
            r.balance,
          ]),
          [],
          [{ v: 'Summary', header: true }],
          ...book.summary.map(([label, value]) => [{ v: label, wrap: true }, value]),
          [],
          ['Thanks for your business'],
          [lastSt.number, S.meta.currency],
          ...(fileSeal ? [['Digital signature', fileSeal.fingerprint]] : []),
        ],
      },
    ],
    logoBytes,
    watermarkTransparent,
    fileSeal?.json,
  );
}
function receiptsPaper() {
  const c = activeClient();
  const { from, to, invalid } = reportBounds();
  if (invalid) throw new Error('"From" must be on or before "To"');
  const list = receiptList(c, from, to);
  if (!list.length) throw new Error('No receipts in this period');
  return a4Document({
    business: S.meta.business,
    currency: S.meta.currency,
    logoHref,
    watermarkHref,
    footer: `${S.meta.business} · ${from} to ${to}`,
    slips: list.map((e) => ({
      number: slipNo(e),
      date: e.business_date,
      client: c.name,
      method: e.payment_method || '',
      amount: e.amount_minor / 100,
      note: e.description || '',
    })),
    sealJson: fileSeal?.json,
    sealFingerprint: fileSeal?.fingerprint,
  });
}
function receiptsBook() {
  const c = activeClient();
  const { from, to, invalid } = reportBounds();
  if (invalid) throw new Error('"From" must be on or before "To"');
  const list = receiptList(c, from, to);
  if (!list.length) throw new Error('No receipts in this period');
  return excelWorkbook(
    [
      {
        name: 'Receipts',
        rows: [
          [
            { v: 'AMC-Logs', header: true },
            { v: 'Receipts', header: true },
          ],
          ['Business', S.meta.business],
          ['Client', c.name],
          ['Period', `${from} to ${to}`],
          ['Currency', S.meta.currency],
          [],
          ['Receipt', 'Date', 'Received from', 'Method', 'Note', 'Amount'],
          ...list.map((e) => [
            slipNo(e),
            e.business_date,
            c.name,
            e.payment_method || '',
            e.description || '',
            e.amount_minor / 100,
          ]),
          ...(fileSeal ? [[], ['Digital signature', fileSeal.fingerprint]] : []),
        ],
      },
    ],
    logoBytes,
    watermarkTransparent,
    fileSeal?.json,
  );
}
function showPaper(html, name) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  document.getElementById('paper-close')?.click();
  const wrap = document.createElement('div');
  wrap.id = 'paper-view';
  wrap.innerHTML = `<div class="bar">
  <button type="button" id="paper-print">Print</button>
  <button type="button" id="paper-save">Download HTML</button>
  <button type="button" id="paper-close" class="ghost">Close</button>
</div><iframe id="paper-frame" title="AMC-Logs paper"></iframe>`;
  document.body.appendChild(wrap);
  const frame = wrap.querySelector('#paper-frame');
  frame.src = url;
  wrap.querySelector('#paper-print').onclick = () => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      saveBytes(name, 'text/html;charset=utf-8', html);
    }
  };
  wrap.querySelector('#paper-save').onclick = () =>
    saveBytes(name, 'text/html;charset=utf-8', html);
  wrap.querySelector('#paper-close').onclick = () => {
    URL.revokeObjectURL(url);
    wrap.remove();
  };
}
function saveBytes(name, type, data) {
  const blob = data instanceof Uint8Array ? new Blob([data], { type }) : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob;
}
async function ensureSigningKey() {
  if (S.signing?.privateJwk?.d && S.signing?.publicJwk?.x && S.signing?.fingerprint) return;
  await save();
}
function statementSealPayload() {
  const book = cashbookFrom(lastSt);
  return statementPayload({
    business: S.meta.business,
    currency: S.meta.currency,
    number: lastSt.number,
    client: book.title,
    from: lastSt.from,
    to: lastSt.to,
    rows: book.rows,
    summary: book.summary,
  });
}
function receiptsSealPayload() {
  const c = activeClient();
  const { from, to, invalid } = reportBounds();
  if (invalid) throw new Error('"From" must be on or before "To"');
  const list = receiptList(c, from, to);
  if (!list.length) throw new Error('No receipts in this period');
  return receiptsPayload({
    business: S.meta.business,
    currency: S.meta.currency,
    client: c.name,
    from,
    to,
    slips: list.map((e) => ({
      number: slipNo(e),
      date: e.business_date,
      method: e.payment_method || '',
      amount: e.amount_minor / 100,
      note: e.description || '',
    })),
  });
}
async function signCurrent(kind) {
  const payload = kind === 'statement' ? statementSealPayload() : receiptsSealPayload();
  const signature = await signPayload(S.signing.privateJwk, payload);
  const block = {
    v: 1,
    payload,
    signature,
    publicJwk: S.signing.publicJwk,
    fingerprint: S.signing.fingerprint,
  };
  return { json: sealJson(block), fingerprint: block.fingerprint };
}
async function brandedFile(doc, fmt) {
  if (doc !== 'statement' && doc !== 'receipts') throw new Error('Unknown export');
  if (!(doc === 'statement' ? ['pdf', 'docx', 'a4', 'xlsx'] : ['a4', 'xlsx']).includes(fmt))
    throw new Error('Unknown file format');
  await ensureLogo();
  if (!logoBytes || !logoHref)
    throw new Error('The AMC-Logs logo could not load. Reload the app before exporting.');
  await ensureWatermark();
  if (!audit.ok) throw new Error('Resolve data check errors before exporting official documents.');
  await ensureSigningKey();
  if (doc === 'statement') lastSt = await stampedStatement();
  fileSeal = await signCurrent(doc);
  const htmlType = 'text/html;charset=utf-8';
  const sheetType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const statementName =
    doc === 'statement'
      ? fileSafe(
          `${lastSt.number}-${fileSafe(lastSt.name).slice(0, 28)}-${lastSt.from}-${lastSt.to}`,
        )
      : '';
  if (doc === 'statement' && (fmt === 'pdf' || fmt === 'docx')) {
    const data = statementData();

    return fmt === 'pdf'
      ? {
          name: statementName + '.pdf',
          type: 'application/pdf',
          data: await pdfStatement(data, logoHref),
        }
      : {
          name: statementName + '.docx',
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          data: wordStatement(data, logoBytes, watermarkBytes),
        };
  }
  if (doc === 'statement' && fmt === 'a4')
    return {
      name: statementName + '.html',
      type: htmlType,
      data: statementPaper(),
    };
  if (doc === 'statement' && fmt === 'xlsx')
    return {
      name: statementName + '.xlsx',
      type: sheetType,
      data: statementBook(),
    };
  const c = activeClient();
  const { from } = reportBounds();
  if (fmt === 'a4')
    return {
      name: `${fileSafe(`receipts-${c.name}-${from}`)}.html`,
      type: htmlType,
      data: receiptsPaper(),
    };
  return {
    name: `${fileSafe(`receipts-${c.name}-${from}`)}.xlsx`,
    type: sheetType,
    data: receiptsBook(),
  };
}

const ok = (m) => {
  flash = { m, ok: true };
  render();
};
const fail = (m) => {
  flash = { m, ok: false };
  render();
};
function bump() {
  clearTimeout(idle);
  if (S) idle = setTimeout(lock, (S.lockMinutes || 10) * 6e4);
}
function lock() {
  if (busy) {
    if (S) idle = setTimeout(lock, 250);
    return;
  }
  document.getElementById('paper-close')?.click();
  wipeSecrets();
  S = null;
  savedSnap = null;
  booksSnap = null;
  fileSeal = null;
  pending = null;
  newCodeText = null;
  lastSt = null;
  statementIssuance = null;
  verifyText = '';
  verifyOk = false;
  repClient = null;
  repFrom = null;
  repTo = null;
  repKind = 'monthly';
  repAnchor = null;
  repFormat = 'pdf';
  entryEdit = null;
  clientEdit = null;
  taxiEdit = null;
  ledgerQuery = '';
  flash = null;
  view = 'dashboard';
  render();
}
async function openApp() {
  const sealed = await kvGet('data');
  if (!sealed) {
    brokenVault = true;
    S = null;
    render();
    return;
  }
  brokenVault = false;
  try {
    S = await openJSON(sealed);
  } catch {
    wipeSecrets();
    S = null;
    throw new Error('Encrypted books could not be opened. Keep your backup; no data was changed.');
  }
  S.vehicles ||= [];
  S.drivers ||= [];
  S.clients ||= [];
  S.entries ||= [];
  if (!Array.isArray(S.audit)) S.audit = [];
  savedSnap = JSON.parse(JSON.stringify(S));
  hasPreRestore = !!(await kvGet('pre-restore'));
  if (!TABS.some(([v]) => v === view) && view !== 'entry') view = 'dashboard';
  await refreshAudit();
  flash = null;
  bump();
  render();
}

// ===== Views =====

// ===== Rendering =====
function render() {
  const app = $('#app');
  const keep = document.activeElement;
  const keepId = keep?.id || '';
  const keepSel =
    keep && typeof keep.selectionStart === 'number'
      ? [keep.selectionStart, keep.selectionEnd]
      : null;
  const fl = flash ? `<div class="card ${flash.ok ? 'ok' : 'err'}">${esc(flash.m)}</div>` : '';
  $('#hdr').hidden = !S || !!pending;
  if (pending) {
    app.innerHTML = fl + recoveryView();
    return;
  }
  if (storageError) {
    app.innerHTML =
      fl +
      '<div class="wrap card"><h2>Storage unavailable</h2><p>Enable browser storage and reload the app. Your existing encrypted books have not been replaced.</p></div>';
    return;
  }
  if (!record) {
    app.innerHTML = fl + setupView();
    return;
  }
  if (brokenVault || !S) {
    app.innerHTML = fl + (brokenVault ? brokenView() : lockView());
    return;
  }
  const tab = view === 'entry' ? 'dashboard' : view;
  $('#nav').innerHTML = TABS.map(
    ([v, l]) =>
      `<button data-act="nav" data-view="${v}" class="${v === tab ? 'on' : ''}">${l}</button>`,
  ).join('');
  const V = {
    dashboard: dashboardView,
    taxi: taxiView,
    entry: entryView,
    clients: clientsView,
    ledger: ledgerView,
    reports: reportsView,
    settings: settingsView,
  };
  app.innerHTML = fl + V[view]();
  if (keepId) {
    const next = document.getElementById(keepId);
    if (next) {
      next.focus({ preventScroll: true });
      if (keepSel) next.setSelectionRange(keepSel[0], keepSel[1]);
    }
  }
}

// ===== View wiring =====
const ui = {
  get archiveAvailable() {
    return archiveAvailable;
  },
  moveVault,
  get record() {
    return record;
  },
  set record(value) {
    record = value;
  },
  get dek() {
    return dek;
  },
  set dek(value) {
    dek = value;
  },
  get S() {
    return S;
  },
  set S(value) {
    S = value;
    if (value == null) savedSnap = null;
  },
  get pending() {
    return pending;
  },
  set pending(value) {
    pending = value;
  },
  get view() {
    return view;
  },
  set view(value) {
    view = value;
  },
  get flash() {
    return flash;
  },
  set flash(value) {
    flash = value;
  },
  get newCodeText() {
    return newCodeText;
  },
  set newCodeText(value) {
    newCodeText = value;
  },
  get draftType() {
    return draftType;
  },
  set draftType(value) {
    draftType = value;
  },
  get ledgerFilter() {
    return ledgerFilter;
  },
  set ledgerFilter(value) {
    ledgerFilter = value;
  },
  get repFrom() {
    return repFrom;
  },
  set repFrom(value) {
    repFrom = value;
  },
  get repTo() {
    return repTo;
  },
  set repTo(value) {
    repTo = value;
  },
  get repKind() {
    return repKind;
  },
  set repKind(value) {
    repKind = value;
  },
  get repAnchor() {
    return repAnchor;
  },
  set repAnchor(value) {
    repAnchor = value;
  },
  get repFormat() {
    return repFormat;
  },
  set repFormat(value) {
    repFormat = value;
  },
  get repClient() {
    return repClient;
  },
  set repClient(value) {
    repClient = value;
  },
  get taxiEdit() {
    return taxiEdit;
  },
  set taxiEdit(value) {
    taxiEdit = value;
  },
  get clientEdit() {
    return clientEdit;
  },
  set clientEdit(value) {
    clientEdit = value;
  },
  get audit() {
    return audit;
  },
  set audit(value) {
    audit = value;
  },
  get saveNote() {
    return saveNote;
  },
  set saveNote(value) {
    saveNote = value;
  },
  get verifyText() {
    return verifyText;
  },
  set verifyText(value) {
    verifyText = value;
  },
  get verifyOk() {
    return verifyOk;
  },
  set verifyOk(value) {
    verifyOk = value;
  },
  get entryEdit() {
    return entryEdit;
  },
  set entryEdit(value) {
    entryEdit = value;
  },
  get ledgerQuery() {
    return ledgerQuery;
  },
  set ledgerQuery(value) {
    ledgerQuery = value;
  },
  get brokenVault() {
    return brokenVault;
  },
  set brokenVault(value) {
    brokenVault = value;
  },
  get hasPreRestore() {
    return hasPreRestore;
  },
  set hasPreRestore(value) {
    hasPreRestore = value;
  },
  esc,
  money,
  localDate,
  sumOf,
  tbl,
  bal,
  statement,
  pl,
  aging,
  desc,
  auditBanner,
  auditList,
  reportBounds,
  brandLockup,
  CATS,
  BUCKETS,
  cashbookFrom,
  cashbookMarkup,
  save,
  ok,
  fail,
  render,
  lock,
  openApp,
  resetWithRecovery,
  wipeSecrets,
  bump,
  showPaper,
  saveBytes,
  brandedFile,
  refreshAudit,
  csvField,
  createVault,
  kvSet,
  kvDel,
  kvGet,
  openJSON,
  sealJSON,
  unlockWithPassphrase,
  unlockWithRecovery,
  encryptBackup,
  decryptBackup,
  enc,
  dec,
  changePassphrase,
  rotateRecoveryCode,
  toMinor,
  validateBooks,
  validateTaxiAssignment,
  taxiCommissionMinor,
  createTaxiRevenueEntry,
  reviseEntry,
  readSignedBytes,
  verifyBlock,
  verifyAudit,
  auditExport,
  voidEntry,
};
bindSetup(ui);
bindRecovery(ui);
bindLock(ui);
bindDashboard(ui);
bindClients(ui);
bindLedger(ui);
bindReports(ui);
bindTaxi(ui);
bindSettings(ui);
bindBackups(ui);
const actions = Object.assign(
  {},
  setupHandlers.actions,
  recoveryHandlers.actions,
  lockHandlers.actions,
  dashboardHandlers.actions,
  clientHandlers.actions,
  ledgerHandlers.actions,
  reportHandlers.actions,
  taxiHandlers.actions,
  settingsHandlers.actions,
  backupHandlers.actions,
);
const forms = Object.assign(
  {},
  setupHandlers.forms,
  recoveryHandlers.forms,
  lockHandlers.forms,
  dashboardHandlers.forms,
  clientHandlers.forms,
  ledgerHandlers.forms,
  reportHandlers.forms,
  taxiHandlers.forms,
  settingsHandlers.forms,
  backupHandlers.forms,
);
const changes = Object.assign(
  {},
  setupHandlers.changes,
  recoveryHandlers.changes,
  lockHandlers.changes,
  dashboardHandlers.changes,
  clientHandlers.changes,
  ledgerHandlers.changes,
  reportHandlers.changes,
  taxiHandlers.changes,
  settingsHandlers.changes,
  backupHandlers.changes,
);

// ===== Event wiring =====
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || !actions[b.dataset.act]) return;
  if (busy) return;
  bump();
  busy = true;
  armUndo();
  try {
    await actions[b.dataset.act](b);
  } catch (err) {
    await restoreUndo();
    fail(err.message || 'Something went wrong.');
  } finally {
    busy = false;
    booksSnap = null;
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target,
    a = t.dataset.act;
  if (t.name === 'client' && t.form?.dataset.form === 'entry' && t.form.dataset.type === 'fare') {
    const fare = t.selectedOptions[0]?.dataset.fare;
    const amount = t.form.elements.amount;
    if (amount) amount.value = fare && Number(fare) > 0 ? fare : '';
    updateLastRoute(t.form, lastClientRoute(S.entries, t.value), { clear: true });
  }
  if (!a) return;
  if (busy) return;
  bump();
  busy = true;
  armUndo();
  try {
    const change = changes[a];
    if (change) await change(t);
  } catch (err) {
    await restoreUndo();
    fail(err.message || 'Something went wrong.');
  } finally {
    busy = false;
    booksSnap = null;
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const f = e.target,
    kind = f.dataset.form,
    d = new FormData(f);
  bump();
  busy = true;
  armUndo();
  try {
    if (forms[kind]) await forms[kind](f, d);
    if (
      kind === 'entry' ||
      kind === 'client' ||
      kind === 'vehicle' ||
      kind === 'driver' ||
      kind === 'taxi' ||
      kind === 'taxi-expense' ||
      kind === 'assign' ||
      kind === 'taxi-edit-vehicle' ||
      kind === 'taxi-edit-driver' ||
      kind === 'client-edit' ||
      kind === 'backup' ||
      kind === 'restore' ||
      kind === 'rotate' ||
      kind === 'verify' ||
      kind === 'business' ||
      kind === 'pass-change' ||
      kind === 'entry-edit'
    )
      f.reset?.();
  } catch (err) {
    await restoreUndo();
    fail(err.message || 'Something went wrong.');
    if (kind === 'entry' || kind === 'entry-edit') {
      const restored = document.querySelector(`form[data-form="${kind}"]`);
      if (restored) {
        for (const [name, value] of d.entries()) {
          if (typeof value === 'string' && restored.elements[name])
            restored.elements[name].value = value;
        }
        if (kind === 'entry' && restored.elements.client && restored.dataset.type === 'fare')
          updateLastRoute(restored, lastClientRoute(S.entries, restored.elements.client.value));
      }
    }
  } finally {
    busy = false;
    booksSnap = null;
  }
});
$('#lockBtn').onclick = lock;
document.addEventListener('input', (e) => {
  const form = e.target.form;
  if (
    form &&
    e.target.name === 'pass' &&
    ['setup', 'pass-change', 'recover-reset'].includes(form.dataset.form)
  ) {
    const meter = form.querySelector('[data-meter]');
    if (meter) {
      const business = form.elements.biz?.value || S?.meta?.business || '';
      const { score, label } = passphraseStrength(e.target.value);
      const same =
        business.trim() && e.target.value.trim().toLowerCase() === business.trim().toLowerCase();
      meter.textContent = !e.target.value
        ? ''
        : same
          ? 'Passphrase must not match the business name.'
          : `${label}. ${score} of 4.`;
    }
  }
  if (e.target.id !== 'ledgerq' || busy) return;
  ledgerQuery = e.target.value;
  render();
});
document.addEventListener('pointerdown', bump);
document.addEventListener('keydown', bump);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S && hiddenAt && Date.now() - hiddenAt > (S.lockMinutes || 10) * 6e4) lock();
});

// ===== Boot =====
try {
  record = (await kvGet('vault')) || null;
  archiveAvailable = !!(await kvGet('locked-archive'));
} catch (err) {
  record = null;
  storageError = err.message || 'This browser blocked local storage.';
  flash = { m: storageError, ok: false };
}
const qView = new URLSearchParams(location.search).get('view');
if (qView && (TABS.some(([v]) => v === qView) || qView === 'entry')) view = qView;
ensureLogo();
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .catch(() => {});
