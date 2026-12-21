// AMC-Logs logo is integrated here: the generated list is what the offline shell caches, including the logo.
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function specsIn(file) {
  const text = readFileSync(file, 'utf8');
  const specs = [];
  for (const match of text.matchAll(/from\s+'(\.[^']+)'/g)) specs.push(match[1]);
  for (const match of text.matchAll(/importScripts\(\s*'(\.[^']+)'\)/g)) specs.push(match[1]);
  if (file.endsWith('.html') || file.endsWith('.css')) {
    for (const match of text.matchAll(/(?:src|href)=["'](\.\/[^"']+)["']/g)) specs.push(match[1]);
  }
  if (file.endsWith('.webmanifest')) {
    const json = JSON.parse(text);
    const icons = [
      ...(json.icons || []),
      ...(json.screenshots || []),
      ...(json.shortcuts || []).flatMap((shortcut) => shortcut.icons || []),
    ];
    for (const icon of icons) {
      if (!icon.src) continue;
      specs.push(icon.src.startsWith('./') ? icon.src : `./${icon.src.replace(/^\//, '')}`);
    }
  }
  return specs;
}

function walk(start, seen = new Set()) {
  const file = start;
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const spec of specsIn(file)) {
    if (spec === './sw-version.js') continue;
    const next = join(dirname(file), spec.split('?')[0]);
    try {
      if (!statSync(next).isFile()) throw new Error(`not a file: ${spec}`);
    } catch (error) {
      throw new Error(`Missing import ${spec} from ${relative(root, file)}`, { cause: error });
    }
    walk(next, seen);
  }
  return seen;
}

export function buildManifest() {
  const seen = new Set();
  for (const start of ['app.js', 'index.html', 'sw.js', 'manifest.webmanifest', 'lockup.webp']) {
    walk(join(root, start), seen);
  }
  const files = [...seen]
    .filter((file) => !file.endsWith(`${root}/sw.js`) && !file.endsWith('/sw.js'))
    .sort();
  const hash = createHash('sha256');
  hash.update(readFileSync(join(root, 'sw.js')));
  const assets = [];
  for (const file of files) {
    const rel = relative(root, file).split('\\').join('/');
    const data = readFileSync(file);
    hash.update(rel);
    hash.update(data);
    assets.push(`./${rel}`);
  }
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  return {
    cache: `amc-logs-${pkg.version}-${hash.digest('hex').slice(0, 12)}`,
    assets,
  };
}

if (process.argv[1] && process.argv[1].endsWith('build-manifest.mjs')) {
  const manifest = buildManifest();
  writeFileSync(join(root, 'sw-version.js'), `self.AMC_CACHE_VERSION = '${manifest.cache}';\n`);
  writeFileSync(join(root, 'sw-assets.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${manifest.cache} (${manifest.assets.length} files)`);
}
