// AMB Logs logo is integrated here: the shell that shows the logo is checked as a page, not only as modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

test('the app shell is a static page with the logo, the policy, and no inline script', async () => {
  const root = new URL('..', import.meta.url);
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /alt="AMB Logs logo"/);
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
    assert.match(text, /AMB Logs logo/);
    const script = await fetch(`http://127.0.0.1:${port}/app.js`);
    assert.equal(script.status, 200);
    assert.match(await script.text(), /checkedStatement/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
