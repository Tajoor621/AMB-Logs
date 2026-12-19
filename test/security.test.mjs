// AMB Logs logo is integrated here: export and shell checks sit beside the branded files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { neutralizeCell, csvField } from '../src/export/cells.mjs';
import { excelWorkbook } from '../src/export/documents.mjs';
import { passphraseStrength } from '../src/security/passphrase.mjs';

test('spreadsheet text is neutralized and numbers stay numeric', () => {
  for (const payload of [
    '=HYPERLINK("x")',
    '+1+1',
    '-2+3',
    '@SUM(A1)',
    '\t=cmd',
    '\r=cmd',
    '  =1',
  ]) {
    const neutralized = neutralizeCell(payload);
    assert.equal(neutralized, `'${payload}`);
    assert.equal(csvField(payload), `"${neutralized.replaceAll('"', '""')}"`);
  }
  assert.equal(neutralizeCell(5), 5);
  assert.equal(csvField(5), '5');
  assert.equal(neutralizeCell('Amina'), 'Amina');
  const bytes = excelWorkbook([
    {
      name: 'Taxi',
      rows: [
        ['Driver', '=HYPERLINK("x")'],
        ['Trips', 5],
      ],
    },
  ]);
  const xml = new TextDecoder().decode(bytes);
  assert.match(xml, /&#39;=HYPERLINK/);
  assert.match(xml, /<v>5<\/v>/);
  assert.equal(xml.includes("<v>'5</v>"), false);
});

test('the shell has no inline script and publishes a content security policy', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /script-src 'self'/);
  assert.equal(/<script(?![^>]*\ssrc=)/i.test(html), false);
  assert.equal(/<style[\s>]/i.test(html), false);
  assert.equal(/\son[a-z]+\s*=/i.test(html), false);
  assert.match(html, /src="\.\/app\.js"/);
  assert.match(html, /href="\.\/app\.css"/);
});

test('passphrase strength is estimated on the device', () => {
  assert.equal(passphraseStrength('').score, 0);
  assert.ok(passphraseStrength('correct horse battery').score >= 2);
  assert.ok(passphraseStrength('passwordpassword').score <= 2);
});
