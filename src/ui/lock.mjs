// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

function freshStartPanel() {
  if (ui.archiveAvailable)
    return '<details class="spaced"><summary>Switch encrypted vaults</summary><p>Both vaults remain encrypted. Switching does not reset either passphrase.</p><button type="button" data-act="switch-archive">Switch to archived vault</button></details>';
  return '<details class="spaced"><summary>No recovery code? Start fresh</summary><p>Keep your old encrypted records on this device and create a separate, empty vault. You can return to the old vault if you remember its credentials. This does not unlock or recover those records.</p><button type="button" data-act="archive-vault">Preserve old vault and start fresh</button></details>';
}

export function brokenView() {
  const { brandLockup } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Books missing</h2>
<p>The vault on this device has no encrypted books, so it cannot be opened.</p>${freshStartPanel()}</div>`;
}

export function lockView() {
  const { brandLockup } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Unlock</h2>
<form data-form="unlock"><label>Passphrase<input name="pass" type="password" autocomplete="current-password" required></label><button class="p">Unlock</button></form>
<details class="spaced"><summary>Forgot passphrase? Use recovery code</summary>
<p>Enter your saved recovery code to set a new passphrase. Your existing encrypted books will be preserved.</p>
<form data-form="recover-reset">
<label>Recovery code<input name="code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
<label>New passphrase<input name="pass" type="password" autocomplete="new-password" minlength="12" required></label><small data-meter aria-live="polite"></small>
<label>Confirm new passphrase<input name="pass2" type="password" autocomplete="new-password" minlength="12" required></label>
<button class="p">Reset passphrase</button></form>
<form data-form="recover"><label>Recovery code (unlock only)<input name="code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required></label><button>Unlock with recovery code</button></form>
<p class="muted">Without your passphrase or recovery code, a saved encrypted backup and its backup passphrase are required to restore records. Do not clear this site's data.</p></details>
${freshStartPanel()}</div>`;
}

export const handlers = {
  actions: {
    'archive-vault': async () => {
      if (
        !confirm(
          'Preserve the current encrypted vault and create a separate empty vault? You will still need the original passphrase or recovery code to open the archived vault.',
        )
      )
        return;
      await ui.moveVault(false);
    },
    'switch-archive': async () => {
      if (
        !confirm(
          'Switch to the archived encrypted vault? Your current vault, if any, will be kept separately.',
        )
      )
        return;
      await ui.moveVault(true);
    },
  },
  forms: {
    unlock: async (f, d) => {
      ui.dek = await ui.unlockWithPassphrase(ui.record, d.get('pass'));
      await ui.openApp();
    },
    'recover-reset': async (f, d) => {
      if (d.get('pass') !== d.get('pass2')) throw new Error('Passphrases do not match.');
      await ui.resetWithRecovery(d.get('code'), d.get('pass'));
      ui.ok('Passphrase reset. Unlock using your new passphrase.');
    },
    recover: async (f, d) => {
      ui.dek = await ui.unlockWithRecovery(ui.record, d.get('code'));
      await ui.openApp();
    },
  },
  changes: {},
};
