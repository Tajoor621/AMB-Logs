// AST-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function brokenView() {
  const { brandLockup } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Books missing</h2>
<p>The vault on this device has no encrypted books, so it cannot be opened.</p>
<button class="d" data-act="erase-vault">Erase this device and start again</button></div>`;
}

export function lockView() {
  const { brandLockup } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Unlock</h2>
<form data-form="unlock"><label>Passphrase</label><input name="pass" type="password" autocomplete="current-password" required><button class="p">Unlock</button></form>
<details style="margin-top:14px"><summary class="muted">Forgot passphrase? Use recovery code</summary>
<form data-form="recover"><label>Recovery code</label><input name="code" required><button>Unlock with recovery code</button></form></details></div>`;
}

export const handlers = {
  actions: {
    'erase-vault': async () => {
      if (
        !confirm(
          'Erase the vault on this device? The encrypted books on this device will be removed.',
        )
      )
        return;
      ui.wipeSecrets();
      await ui.kvDel('vault');
      await ui.kvDel('data');
      await ui.kvDel('pre-restore');
      ui.record = null;
      ui.dek = null;
      ui.S = null;
      ui.brokenVault = false;
      ui.hasPreRestore = false;
      ui.pending = null;
      ui.ok('This device is clear. Create a new vault.');
    },
  },
  forms: {
    unlock: async (f, d) => {
      ui.dek = await ui.unlockWithPassphrase(ui.record, d.get('pass'));
      await ui.openApp();
    },
    recover: async (f, d) => {
      ui.dek = await ui.unlockWithRecovery(ui.record, d.get('code'));
      await ui.openApp();
    },
  },
  changes: {},
};
