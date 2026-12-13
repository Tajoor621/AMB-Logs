// AST-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function recoveryView() {
  const { brandLockup, esc, pending } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Save your recovery code</h2>
<p>This code is shown once. Write it down and keep it apart from this device. It is the only way back in if you forget your passphrase.</p>
<p class="big" style="word-break:break-all;letter-spacing:.06em">${esc(pending.code)}</p>
<form data-form="ack"><label><input type="checkbox" required style="width:auto"> I have stored this code safely</label><button class="p">Continue</button></form></div>`;
}

export const handlers = {
  actions: {},
  forms: {
    ack: async function () {
      await ui.kvSet('vault', ui.pending.record);
      ui.record = ui.pending.record;
      ui.dek = ui.pending.dek;
      ui.S = ui.pending.S;
      ui.pending = null;
      try {
        await ui.save();
      } catch (err) {
        try {
          await ui.kvDel('vault');
        } catch {
          /* leave the device able to start again */
        }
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
