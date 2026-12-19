// AMB Logs logo is integrated here: the scan covers the repository that ships the logo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanText, scanTree } from '../scripts/secret-scan.mjs';

test('the secret scan flags a token and accepts ordinary books', async () => {
  assert.deepEqual(scanText('driver share 60'), []);
  assert.ok(scanText('ghp_' + 'a'.repeat(20)).includes('GitHub token'));
  const hits = await scanTree(new URL('..', import.meta.url).pathname);
  assert.deepEqual(hits, []);
});
