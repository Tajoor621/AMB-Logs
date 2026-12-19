// AMB Logs logo is integrated here: these fixtures are the on-disk vault and backup formats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unlockWithPassphrase, decryptBackup } from '../src/security/vault.mjs';

const bytes = (value) => Buffer.from(value, 'base64');
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function unpack(file) {
  const packed = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  const record = {
    kdf: {
      iterations: packed.record.kdf.iterations,
      salt: bytes(packed.record.kdf.salt),
    },
    pass: { iv: bytes(packed.record.pass.iv), ct: bytes(packed.record.pass.ct) },
    recov: {
      salt: bytes(packed.record.recov.salt),
      iv: bytes(packed.record.recov.iv),
      ct: bytes(packed.record.recov.ct),
    },
  };
  if (packed.record.v != null) record.v = packed.record.v;
  if (packed.record.kdf.name) record.kdf.name = packed.record.kdf.name;
  return { passphrase: packed.passphrase, record };
}

test('a vault record written by this code still opens', async () => {
  const current = unpack('./fixtures/vault-record.json');
  const legacy = unpack('./fixtures/vault-record-legacy.json');
  const dek = await unlockWithPassphrase(current.record, current.passphrase);
  const old = await unlockWithPassphrase(legacy.record, legacy.passphrase);
  assert.ok(same(dek, old));
  assert.equal(current.record.v, 1);
  assert.equal(current.record.kdf.name, 'PBKDF2-SHA256');
  assert.equal(current.record.kdf.iterations, 600000);
  assert.equal(legacy.record.v, undefined);
  assert.equal(legacy.record.kdf.name, undefined);
});

test('a .astlogs backup written by this code still opens', async () => {
  const { passphrase } = unpack('./fixtures/vault-record.json');
  const file = readFileSync(new URL('./fixtures/sample.astlogs', import.meta.url));
  const plain = await decryptBackup(passphrase, new Uint8Array(file));
  assert.equal(new TextDecoder().decode(plain), 'AST-Logs fixture books');
});
