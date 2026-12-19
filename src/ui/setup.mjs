// AMB Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function setupView() {
  const { brandLockup } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Create your vault</h2>
<p class="muted">Your data is encrypted on this device. The passphrase unlocks it. If you forget it, only the recovery code you save below can restore access.</p>
<form data-form="setup">
<label>Business name<input name="biz" value="Ali Mubarak Chauffeurs" required></label>
<label>Currency code (3 letters)<input name="cur" value="AED" maxlength="3" pattern="[A-Za-z]{3}" required></label>
<label>Passphrase (at least 12 characters)<input name="pass" type="password" minlength="12" required autocomplete="new-password"></label>
<p data-meter class="muted" aria-live="polite"></p>
<label>Confirm passphrase<input name="pass2" type="password" minlength="12" required autocomplete="new-password"></label>
<button class="p">Create vault</button></form></div>`;
}

export const handlers = {
  actions: {},
  forms: {
    setup: async function (_f, d) {
      if (d.get('pass') !== d.get('pass2')) throw new Error('Passphrases do not match');
      const v = await ui.createVault(d.get('pass'), { businessName: d.get('biz') });
      ui.pending = {
        ...v,
        code: v.recoveryCode,
        S: {
          clients: [],
          entries: [],
          vehicles: [],
          drivers: [],
          seq: 0,
          lockMinutes: 10,
          meta: { business: d.get('biz').trim(), currency: String(d.get('cur')).toUpperCase() },
        },
      };
      ui.render();
    },
  },
  changes: {},
};
