// AST-Logs logo is integrated here: vault tests stay independent of the logo printed on A4 paper and Excel sheets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createVault,
  unlockWithPassphrase,
  unlockWithRecovery,
  rotateRecoveryCode,
  encryptBackup,
  decryptBackup,
  changePassphrase,
} from '../src/security/vault.mjs';

const PASS = 'correct horse battery';
const bytesEq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

test('passphrase unlock returns the same DEK', async () => {
  const v = await createVault(PASS);
  const dek = await unlockWithPassphrase(v.record, PASS);
  assert.ok(bytesEq(dek, v.dek));
});

test('wrong passphrase is rejected', async () => {
  const v = await createVault(PASS);
  await assert.rejects(unlockWithPassphrase(v.record, 'wrong passphrase!'), /wrong passphrase/);
});

test('short passphrase is refused at creation', async () => {
  await assert.rejects(createVault('short'), /at least 12/);
  await assert.rejects(createVault('12345678901'), /at least 12/);
});

test('a passphrase that matches the business name is refused', async () => {
  await assert.rejects(
    createVault('Northwind Cars', { businessName: 'northwind cars' }),
    /business name/,
  );
});

test('a wrong passphrase cannot rotate the recovery code', async () => {
  const v = await createVault(PASS);
  await assert.rejects(
    rotateRecoveryCode(v.record, v.dek, 'not the passphrase'),
    /wrong passphrase/,
  );
  assert.ok(bytesEq(await unlockWithRecovery(v.record, v.recoveryCode), v.dek));
});

test('changing the passphrase keeps the same DEK and recovery code', async () => {
  const v = await createVault(PASS);
  const next = 'a different longer passphrase';
  const changed = await changePassphrase(v.record, v.dek, PASS, next, { businessName: 'Fleet' });
  assert.ok(bytesEq(await unlockWithPassphrase(changed.record, next), v.dek));
  await assert.rejects(unlockWithPassphrase(changed.record, PASS), /wrong passphrase/);
  assert.ok(bytesEq(await unlockWithRecovery(changed.record, v.recoveryCode), v.dek));
  await assert.rejects(
    changePassphrase(v.record, v.dek, 'wrong passphrase!!', next),
    /wrong passphrase/,
  );
});

test('a vault with too few PBKDF2 iterations does not open', async () => {
  const v = await createVault(PASS);
  const weak = { ...v.record, kdf: { ...v.record.kdf, iterations: 1000 } };
  await assert.rejects(unlockWithPassphrase(weak, PASS), /minimum/);
  const other = { ...v.record, kdf: { ...v.record.kdf, name: 'Argon2id' } };
  await assert.rejects(unlockWithPassphrase(other, PASS), /unsupported KDF/);
});

test('a vault record that omits v and the KDF name still opens', async () => {
  const v = await createVault(PASS);
  const legacy = {
    kdf: { iterations: v.record.kdf.iterations, salt: v.record.kdf.salt },
    pass: v.record.pass,
    recov: v.record.recov,
  };
  assert.ok(bytesEq(await unlockWithPassphrase(legacy, PASS), v.dek));
});

test('recovery code unlocks the same DEK', async () => {
  const v = await createVault(PASS);
  const dek = await unlockWithRecovery(v.record, v.recoveryCode);
  assert.ok(bytesEq(dek, v.dek));
});

test('rotated recovery code works and the old one stops working', async () => {
  const v = await createVault(PASS);
  const rotated = await rotateRecoveryCode(v.record, v.dek, PASS);
  assert.ok(bytesEq(await unlockWithRecovery(rotated.record, rotated.recoveryCode), v.dek));
  await assert.rejects(unlockWithRecovery(rotated.record, v.recoveryCode), /wrong recovery code/);
  assert.ok(bytesEq(await unlockWithPassphrase(rotated.record, PASS), v.dek));
});

test('backup round trip restores exact bytes', async () => {
  const data = new TextEncoder().encode('SQLite file bytes stand-in');
  const blob = await encryptBackup(PASS, data);
  const out = await decryptBackup(PASS, blob);
  assert.ok(bytesEq(out, data));
});

test('backup with wrong passphrase is rejected', async () => {
  const blob = await encryptBackup(PASS, new Uint8Array([1, 2, 3]));
  await assert.rejects(decryptBackup('not the passphrase', blob), /wrong passphrase or corrupted/);
});

test('tampering with backup header fails (AAD)', async () => {
  const blob = await encryptBackup(PASS, new Uint8Array([1, 2, 3]));
  blob[30] ^= 0x01; // inside the IV
  await assert.rejects(decryptBackup(PASS, blob), /corrupted/);
});

test('tampering with backup ciphertext fails', async () => {
  const blob = await encryptBackup(PASS, new Uint8Array([1, 2, 3]));
  blob[blob.length - 1] ^= 0x01;
  await assert.rejects(decryptBackup(PASS, blob), /corrupted/);
});

test('non-AST-Logs and weak-KDF files are rejected before decryption', async () => {
  await assert.rejects(decryptBackup(PASS, new Uint8Array(64)), /not an AST-Logs backup/);
  const blob = await encryptBackup(PASS, new Uint8Array([1]));
  const weak = new Uint8Array(blob);
  new DataView(weak.buffer).setUint32(7, 1000);
  await assert.rejects(decryptBackup(PASS, weak), /too weak/);
  await assert.rejects(encryptBackup(PASS, new Uint8Array([1]), { iterations: 1000 }), /minimum/);
});
