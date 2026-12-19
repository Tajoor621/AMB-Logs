// AMB Logs logo is integrated here: this scan guards the repository that publishes the logo.
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP = new Set(['node_modules', '.git', 'coverage', 'playwright-report', 'test-results']);
const TEXT = new Set([
  '.mjs',
  '.js',
  '.json',
  '.md',
  '.html',
  '.css',
  '.yml',
  '.yaml',
  '.svg',
  '.webmanifest',
  '.txt',
]);
const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/, 'GitHub fine-grained token'],
  [/\bsk-[A-Za-z0-9]{20,}/, 'API key'],
];

export function scanText(text) {
  const hits = [];
  for (const [rule, name] of RULES) {
    if (rule.test(text)) hits.push(name);
  }
  return hits;
}

export async function scanTree(root) {
  const hits = [];
  async function walk(dir) {
    for (const name of await readdir(dir)) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if ((await stat(path)).isDirectory()) {
        await walk(path);
        continue;
      }
      if (!TEXT.has(extname(name))) continue;
      const text = await readFile(path, 'utf8');
      for (const kind of scanText(text)) hits.push(`${path}: ${kind}`);
    }
  }
  await walk(root);
  return hits;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hits = await scanTree(new URL('..', import.meta.url).pathname);
  if (hits.length) {
    console.error(hits.join('\n'));
    process.exit(1);
  }
}
