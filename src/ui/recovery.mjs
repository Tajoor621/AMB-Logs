// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function recoveryView() {
  const { brandLockup, esc, pending } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Save your recovery code</h2>
<p>AMC-Logs has generated this code for you. You do not need to invent or enter one now. Save it somewhere private, separate from this device, so you can reset a forgotten passphrase.</p>
<p class="big break">${esc(pending.code)}</p>
<button type="button" data-act="download-recovery">Download recovery code</button><p class="muted">The downloaded text contains your private recovery credential. Move it to a password manager or other secure storage; do not share it.</p>
<form data-form="ack"><label class="check"><input type="checkbox" required> I have stored this code safely</label><button class="p">Continue</button></form></div>`;
}

export const handlers = {
  actions: {
    'download-recovery': () => {
      if (!ui.pending?.code) throw new Error('No new recovery code available.');
      ui.saveBytes(
        'AMC-Logs-recovery-code.txt',
        'text/plain;charset=utf-8',
        ui.pending.code + '\n',
      );
    },
  },
  forms: {
    ack: async function () {
      const initialRecord = ui.pending.record;
      ui.dek = ui.pending.dek;
      ui.S = ui.pending.S;
      ui.pending = null;
      try {
        await ui.save({ initialRecord });
        ui.record = initialRecord;
      } catch (err) {
        ui.wipeSecrets();
        ui.record = null;
        ui.S = null;
        throw err;
      }
      ui.view = 'dashboard';
      ui.bump();
      ui.ok('Vault created. Your data is encrypted on this device.');
    },
  },
  changes: {},
};
