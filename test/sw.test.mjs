// AMC-Logs logo is integrated here: these checks cover the cache rules for the offline shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import vm from 'node:vm';
import { buildManifest } from '../scripts/build-manifest.mjs';

const root = new URL('..', import.meta.url);
const policy = readFileSync(new URL('../src/sw-policy.js', import.meta.url), 'utf8');
const sandbox = { URL };
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(policy, sandbox);
const { shouldStore, cacheKey, shellFallback } = sandbox;

test('only a complete same-origin 200 is stored', () => {
  assert.equal(shouldStore({ type: 'basic', status: 200 }), true);
  assert.equal(shouldStore({ type: 'basic', status: 206 }), false);
  assert.equal(shouldStore({ type: 'basic', status: 404 }), false);
  assert.equal(shouldStore({ type: 'opaque', status: 0 }), false);
  assert.equal(shouldStore(null), false);
});

test('navigation and query strings share one shell entry', () => {
  const scope = 'https://tajoor621.github.io/AMC-Logs/';
  assert.equal(cacheKey(`${scope}?view=reports`, { navigate: true, scope }), `${scope}index.html`);
  assert.equal(cacheKey(`${scope}taxi.mjs?v=2`, { navigate: false, scope }), `${scope}taxi.mjs`);
});

test('the HTML shell is not used in place of a script', () => {
  assert.equal(shellFallback('navigate'), true);
  assert.equal(shellFallback('same-origin'), false);
  assert.equal(shellFallback('cors'), false);
});

function localImports(file) {
  const text = readFileSync(file, 'utf8');
  const fromModules = [...text.matchAll(/from\s+'(\.[^']+)'/g)].map((match) => match[1]);
  const scripts = [...text.matchAll(/importScripts\(\s*'(\.[^']+)'/g)].map((match) => match[1]);
  const assets = file.endsWith('.html')
    ? [...text.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|mjs|css))"/g)].map((match) => match[1])
    : [];
  return [...fromModules, ...scripts, ...assets];
}

function walk(file, seen = new Set()) {
  const abs = file;
  if (seen.has(abs)) return seen;
  seen.add(abs);
  for (const spec of localImports(abs)) walk(join(dirname(abs), spec), seen);
  return seen;
}

test('the generated precache list covers the app modules and matches the committed manifest', () => {
  const fresh = buildManifest();
  const committed = JSON.parse(readFileSync(new URL('../sw-assets.json', import.meta.url), 'utf8'));
  assert.deepEqual(committed, fresh);
  const needed = new Set();
  for (const start of ['app.js', 'index.html', 'sw.js']) {
    for (const file of walk(join(root.pathname, start))) {
      if (file.endsWith('sw.js') || file.endsWith('sw-version.js')) continue;
      needed.add(relative(root.pathname, file));
    }
  }
  for (const file of needed) {
    assert.ok(fresh.assets.includes(`./${file}`), `missing from the service worker cache: ${file}`);
  }
  assert.match(fresh.cache, /^amc-logs-\d+\.\d+\.\d+-[a-f0-9]{12}$/);
});

test('the generated worker release stamp equals the precache version', () => {
  const stamp = readFileSync(new URL('../sw-version.js', import.meta.url), 'utf8');
  assert.ok(stamp.includes(buildManifest().cache));
});
