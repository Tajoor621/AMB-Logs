// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
import { backupPanel } from './backups.mjs';
let ui;
export function bind(value) {
  ui = value;
}

export function settingsView() {
  const { esc, auditList, S, verifyText, verifyOk } = ui;
  return `<div class="card"><h2>Business</h2>
<form data-form="business"><label>Business name<input name="biz" value="${esc(S.meta.business)}" required></label><button class="p">Save name</button></form>
<p class="muted">Currency ${esc(S.meta.currency)} stays as it was at setup. Amounts are not converted.</p>
<form data-form="pass-change"><h2>Change passphrase</h2>
<label>Current passphrase<input name="current" type="password" required autocomplete="current-password"></label>
<label>New passphrase (at least 12 characters)<input name="pass" type="password" minlength="12" required autocomplete="new-password"></label>
<p data-meter class="muted" aria-live="polite"></p>
<label>Confirm new passphrase<input name="pass2" type="password" minlength="12" required autocomplete="new-password"></label>
<button class="p">Change passphrase</button></form>
<label class="narrow">Auto-lock after inactivity<select data-act="lockmin">${[5, 10, 15, 30].map((m) => `<option value="${m}" ${m === (S.lockMinutes || 10) ? 'selected' : ''}>${m} minutes</option>`).join('')}</select></label></div>
${backupPanel()}<div class="card"><h2>Data check</h2><p class="muted">Runs on unlock and before every save. A failed check is not written into the encrypted books. A rejected edit is discarded, so the open books stay on the last good copy. Voiding still saves, so a bad row can be removed.</p>${auditList()}<button type="button" data-act="audit">Run data check</button></div>
<div class="card"><h2>Digital signature</h2><p class="muted">Statement and receipt files are signed with this vault's key. Verification checks the embedded signed accounting payload against this vault; it does not attest to visual formatting or unrelated file bytes. The AMC-Logs logo stays on the file.</p>
<p>Fingerprint <b>${esc(S.signing?.fingerprint || 'Created on the first save')}</b></p>
<form data-form="verify"><label class="file">Statement or receipt file<input class="file" type="file" name="file" accept=".html,.xlsx,.pdf,.docx,text/html,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required></label><button class="p">Verify file</button></form>
${verifyText ? `<p class="${verifyOk ? 'ok' : 'err'}">${esc(verifyText)}</p>` : ''}</div>
<div class="card"><h2>Audit chain</h2><p class="muted">Each save adds a signed block linked to the block before it. An edited history no longer verifies. The chain stays in this vault and is not sent to a public network. The AMC-Logs logo stays on the statement files.</p>
<p>Blocks <b>${(S.audit || []).length}</b> · tip <b>${esc((S.audit || []).length ? S.audit[S.audit.length - 1].hash.slice(0, 16) : '—')}</b></p>
${
  (S.audit || []).length
    ? `<ul>${S.audit
        .slice(-8)
        .reverse()
        .map(
          (r) =>
            `<li><b>${esc(r.action)}</b> · ${esc(r.note)}<br><span class="muted">${esc(
              String(r.at || '')
                .slice(0, 19)
                .replace('T', ' '),
            )} · ${esc(String(r.hash || '').slice(0, 12))}</span></li>`,
        )
        .join('')}</ul>`
    : '<p class="muted">The chain starts with the next save.</p>'
}
<button type="button" data-act="audit-export">Download audit log</button>
<button type="button" data-act="audit-tip">Copy chain tip</button></div>
<div class="card"><button class="d" data-act="lock">Lock now</button></div>`;
}

function describePayload(p) {
  if (!p) return '';
  if (p.kind === 'statement') {
    const bal = (p.summary || []).find((row) => row[0] === 'Balance');
    return `${p.client || 'Statement'} ${p.number || ''} · balance ${bal ? bal[1] : '—'} ${p.currency || ''}`.trim();
  }
  if (p.kind === 'receipts') {
    const n = (p.slips || []).length;
    const total = (p.slips || []).reduce((s, x) => s + Number(x.amount || 0), 0);
    return `${n} receipt${n === 1 ? '' : 's'} · ${total.toFixed(2)} ${p.currency || ''}`.trim();
  }
  return 'Signed file';
}

export const handlers = {
  actions: {
    audit: async () => {
      await ui.refreshAudit();
      if (ui.audit.ok) ui.ok('Data check passed.');
      else ui.fail(ui.audit.errors[0].message);
    },
    'audit-export': () => {
      ui.saveBytes(
        `amc-logs-audit-${ui.localDate()}.json`,
        'application/json',
        JSON.stringify(ui.auditExport(ui.S), null, 2),
      );
      ui.ok('Audit log downloaded.');
    },
    'audit-tip': async () => {
      const tip = (ui.S.audit || []).length ? ui.S.audit[ui.S.audit.length - 1].hash : '';
      if (!tip) throw new Error('The audit chain has not started.');
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(tip);
        ui.ok('Chain tip copied.');
      } else ui.ok(tip);
    },
    lock: () => ui.lock(),
  },
  forms: {
    business: async function (f, d) {
      const name = String(d.get('biz') || '').trim();
      if (!name) throw new Error('Business name is required');
      ui.S.meta.business = name;
      await ui.save();
      ui.ok('Business name saved');
    },
    'pass-change': async function (_f, d) {
      if (d.get('pass') !== d.get('pass2')) throw new Error('Passphrases do not match');
      const next = await ui.changePassphrase(ui.record, ui.dek, d.get('current'), d.get('pass'), {
        businessName: ui.S.meta.business,
      });
      await ui.kvSet('vault', next.record);
      ui.record = next.record;
      ui.ok('Passphrase changed. The previous passphrase no longer opens this vault.');
    },
    verify: async function (_f, d) {
      const file = d.get('file');
      if (!file || !file.size) throw new Error('Choose a statement or receipt file');
      const block = ui.readSignedBytes(new Uint8Array(await file.arrayBuffer()));
      const result = await ui.verifyBlock(block, ui.S.signing?.fingerprint || '');
      ui.verifyOk = result.ok;
      const detail = describePayload(result.payload);
      ui.verifyText = detail ? `${result.message} ${detail}` : result.message;
      if (!result.ok) throw new Error(ui.verifyText);
      ui.ok(ui.verifyText);
    },
  },
  changes: {
    lockmin: async (t) => {
      ui.S.lockMinutes = Number(t.value);
      await ui.save();
      ui.ok('Auto-lock updated');
    },
  },
};
