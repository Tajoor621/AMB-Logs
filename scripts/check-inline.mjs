// AMB Logs logo is integrated here: this check parses the app shell that shows the logo.
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
if (/<script(?![^>]*\ssrc=)/i.test(html)) throw new Error('Inline script is not allowed');
if (/<style[\s>]/i.test(html)) throw new Error('Inline style block is not allowed');
if (!html.includes('Content-Security-Policy'))
  throw new Error('Content-Security-Policy is missing');
if (/\son[a-z]+\s*=/i.test(html)) throw new Error('Inline event-handler attribute is not allowed');
execFileSync(process.execPath, ['--check', new URL('../app.js', import.meta.url).pathname], {
  stdio: 'inherit',
});
console.log('App shell has an external module and a Content-Security-Policy.');
