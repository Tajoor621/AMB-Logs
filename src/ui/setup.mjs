// AMC-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function setupView() {
  const { brandLockup, archiveAvailable } = ui;
  return `<div class="wrap card">${brandLockup}<h2>Create your vault</h2>
<p>First-time setup code: <b>1234</b>. Choose your own private passphrase before saving any client records.</p>
<p class="muted">The public setup code does not unlock encrypted books. The app automatically generates a private recovery code after setup. Save it to regain access if you forget your passphrase.</p>
<form data-form="setup">
<label>Initial setup code<input name="setupCode" inputmode="numeric" maxlength="4" autocomplete="off" required placeholder="1234"></label>
<label>Business name<input name="biz" value="Ali Mubarik Chauffeur" required></label>
<label>Currency code (3 letters)<input name="cur" value="AED" maxlength="3" pattern="[A-Za-z]{3}" required></label>
<label>Passphrase (at least 12 characters)<input name="pass" type="password" minlength="12" required autocomplete="new-password"></label>
<p data-meter class="muted" aria-live="polite"></p>
<label>Confirm passphrase<input name="pass2" type="password" minlength="12" required autocomplete="new-password"></label>
<button class="p">Create vault</button></form>
${archiveAvailable ? '<p>Your previous encrypted vault is preserved on this device.</p><button type="button" data-act="switch-archive">Return to archived vault</button>' : ''}</div>`;
}

export const handlers = {
  actions: {},
  forms: {
    setup: async function (_f, d) {
      if (d.get('setupCode') !== '1234') throw new Error('Enter the initial setup code 1234.');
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
