// AMC-Logs logo is integrated here: backup files stay on this device, beside the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function backupPanel() {
  const { esc, hasPreRestore, newCodeText } = ui;
  return `<div class="card"><h2>Encrypted backup</h2><p class="muted">Downloads an .amclogs file encrypted with your passphrase. Keep a copy somewhere other than this device.</p>
<form data-form="backup"><label>Passphrase<input name="pass" type="password" required></label><button class="p">Download backup</button></form></div>
<div class="card"><h2>Restore backup</h2><p class="muted">Replaces all current data. The current data is kept as a local pre-restore copy first.</p>
<form data-form="restore"><label class="file">Backup file<input class="file" type="file" name="file" accept=".amclogs,.amblogs,.astlogs" required></label>
<label>Passphrase used when the backup was made<input name="pass" type="password" required></label>
<label class="check"><input type="checkbox" required> I understand current data will be replaced</label><button class="p">Restore</button></form>
${hasPreRestore ? '<p><button type="button" data-act="revert-restore">Put back the books from before the last restore</button></p>' : ''}</div>
<div class="card"><h2>Recovery code</h2><form data-form="rotate"><label>Passphrase<input name="pass" type="password" required></label><button class="p">Generate new recovery code</button></form>
${newCodeText ? `<p class="big break">${esc(newCodeText)}</p><p class="muted">The previous code no longer works. Store this one now.</p><button type="button" data-act="download-rotated-recovery">Download recovery code</button>` : ''}</div>`;
}

export const handlers = {
  actions: {
    'download-rotated-recovery': () => {
      if (!ui.newCodeText) throw new Error('No new recovery code available.');
      ui.saveBytes('AMC-Logs-recovery-code.txt', 'text/plain;charset=utf-8', ui.newCodeText + '\n');
    },
    'revert-restore': async () => {
      const sealed = await ui.kvGet('pre-restore');
      if (!sealed) throw new Error('No pre-restore copy on this device.');
      const obj = await ui.openJSON(sealed);
      if (!obj || !Array.isArray(obj.clients) || !Array.isArray(obj.entries))
        throw new Error('The pre-restore copy is not valid.');
      ui.saveNote = { action: 'restore', note: 'Pre-restore copy put back' };
      ui.S = obj;
      ui.S.vehicles ||= [];
      ui.S.drivers ||= [];
      ui.S.clients ||= [];
      ui.S.entries ||= [];
      if (!Array.isArray(ui.S.audit)) ui.S.audit = [];
      await ui.save();
      await ui.kvDel('pre-restore');
      ui.hasPreRestore = false;
      ui.ok('The books from before the last restore are back.');
    },
  },
  forms: {
    backup: async function (_f, d) {
      await ui.unlockWithPassphrase(ui.record, d.get('pass'));
      const bytes = await ui.encryptBackup(d.get('pass'), ui.enc.encode(JSON.stringify(ui.S)));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      Object.assign(document.createElement('a'), {
        href: url,
        download: `amc-logs-${ui.localDate()}.amclogs`,
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      ui.ok('Encrypted backup downloaded.');
    },
    restore: async function (_f, d) {
      const file = d.get('file');
      if (!file || !file.size) throw new Error('Choose an .amclogs, .amblogs or .astlogs file');
      let obj;
      try {
        obj = JSON.parse(
          ui.dec.decode(
            await ui.decryptBackup(d.get('pass'), new Uint8Array(await file.arrayBuffer())),
          ),
        );
      } catch (err) {
        if (err && /backup|passphrase|AMC-Logs|unsupported|KDF|corrupted/i.test(err.message || ''))
          throw err;
        throw new Error('Backup content is not valid');
      }
      if (!obj || !Array.isArray(obj.clients) || !Array.isArray(obj.entries) || !obj.meta)
        throw new Error('Backup content is not valid');
      const restored = {
        ...obj,
        vehicles: obj.vehicles || [],
        drivers: obj.drivers || [],
        lockMinutes: obj.lockMinutes || 10,
        seq: obj.seq || 0,
      };
      const report = ui.validateBooks(restored, { today: ui.localDate() });
      if (!report.ok) throw new Error(report.errors[0].message);
      const chain = await ui.verifyAudit(restored);
      if (!chain.ok) throw new Error(chain.errors[0].message);
      await ui.kvSet('pre-restore', await ui.sealJSON(ui.S));
      ui.hasPreRestore = true;
      ui.saveNote = { action: 'restore', note: 'Backup restored' };
      ui.S = {
        ...obj,
        vehicles: obj.vehicles || [],
        drivers: obj.drivers || [],
        lockMinutes: obj.lockMinutes || 10,
        seq: obj.seq || 0,
        audit: obj.audit || [],
      };
      await ui.save();
      ui.ok('Backup restored. Previous data is kept as a local pre-restore copy.');
    },
    rotate: async function (_f, d) {
      const r = await ui.rotateRecoveryCode(ui.record, ui.dek, d.get('pass'));
      await ui.kvSet('vault', r.record);
      ui.record = r.record;
      ui.newCodeText = r.recoveryCode;
      ui.ok('New recovery code generated. Store it now; the old one no longer works.');
    },
  },
  changes: {},
};
