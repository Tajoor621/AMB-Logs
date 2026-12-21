// AMC-Logs logo is integrated here: the shell that shows the logo is checked as a page, not only as modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

test('the app shell is a static page with the logo, the policy, and no inline script', async () => {
  const root = new URL('..', import.meta.url);
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /alt="AMC-Logs logo"/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /<script type="module" src="\.\/app\.js"><\/script>/);
  assert.equal(/<script(?![^>]*src=)/.test(html), false);
  const server = createServer((req, res) => {
    const path = req.url === '/' ? '/index.html' : req.url;
    readFile(new URL(`.${path}`, root))
      .then((body) => {
        res.writeHead(200);
        res.end(body);
      })
      .catch(() => {
        res.writeHead(404);
        res.end('missing');
      });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const page = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(page.status, 200);
    const text = await page.text();
    assert.match(text, /AMC-Logs logo/);
    const script = await fetch(`http://127.0.0.1:${port}/app.js`);
    assert.equal(script.status, 200);
    assert.match(await script.text(), /checkedStatement/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('AMC-Logs uses the exact supplied lockup, consistent install artwork, and offline assets', async () => {
  const root = new URL('..', import.meta.url);
  const read = (path) => readFile(new URL(path, root));
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  const assets = JSON.parse(await read('sw-assets.json'));
  const app = await read('app.js');
  assert.equal(manifest.name, 'AMC-Logs — Ali Mubarik Chauffeur Logs');
  assert.equal(manifest.short_name, 'AMC-Logs');
  assert.equal(manifest.id, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.match(assets.cache, /^amc-logs-1\.10\.0-/);
  assert.ok(assets.assets.includes('./lockup.webp'));
  assert.match(app.toString(), /lockup\.webp/);
  assert.equal(
    createHash('sha256')
      .update(await read('lockup.webp'))
      .digest('hex'),
    '2114ce392e38fcef1aa0b6b1f9eb338b4161ea33d992ae88806cace1b59fafe8',
  );
  for (const item of manifest.icons) {
    const png = await read(item.src);
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), item.sizes);
    assert.ok(assets.assets.includes(item.src));
  }
  assert.match(
    (await read('src/ui/backups.mjs')).toString(),
    /accept="\.amclogs,\.amblogs,\.astlogs"/,
  );
});
