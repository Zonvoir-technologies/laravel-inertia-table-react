import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Mirror the declaration graph so NodeNext resolves local dependencies in require mode.
for (const file of readdirSync('dist', { recursive: true })) {
  if (!file.endsWith('.d.ts')) continue;
  const source = resolve('dist', file);
  const types = readFileSync(source, 'utf8').replace(
    /(['"])(\.{1,2}\/[^'"]+)\1/g,
    (match, quote, path) => {
      const base = path.replace(/\.js$/, '');
      const suffix = existsSync(resolve(dirname(source), base + '.d.ts')) ? '.cjs' : '/index.cjs';
      return quote + base + suffix + quote;
    },
  );
  const esm = types.replace(/(['"])(\.{1,2}\/[^'"]+)\.cjs\1/g, '$1$2.js$1');
  writeFileSync(source, esm);
  writeFileSync(source.replace(/\.d\.ts$/, '.d.cts'), types);
}

// Redirect only the require call. The ESM bundle keeps its static peer import.
const entry = readdirSync('dist').find(name => name.endsWith('.cjs') && name !== 'inertia.cjs');
const bundle = readFileSync(resolve('dist', entry), 'utf8');
const peer = /require\(["']@inertiajs\/react["']\)/g;
if (!peer.test(bundle)) throw new Error('Missing Inertia router import in CommonJS bundle');
copyFileSync('scripts/inertia.cjs', 'dist/inertia.cjs');
writeFileSync(resolve('dist', entry), bundle.replace(peer, 'require("./inertia.cjs")'));
