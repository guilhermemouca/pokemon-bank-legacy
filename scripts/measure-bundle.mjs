// Mede o JS/CSS inicial de dist/ (bruto e gzip): entrada + importações estáticas recursivas. Sem dependências.
// Uso: npm run build && node scripts/measure-bundle.mjs [--limit-kb=200]
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const limit = Number((process.argv.find((a) => a.startsWith('--limit-kb=')) ?? '--limit-kb=200').split('=')[1]);
const size = (f) => { const b = readFileSync(join(dist, f)); return { raw: b.length, gz: gzipSync(b).length }; };
const seen = new Set();
const walk = (f) => {
  if (seen.has(f)) return;
  seen.add(f);
  const src = readFileSync(join(dist, f), 'utf8');
  for (const m of src.matchAll(/(?:^|[;}\s])(?:import|export)\s*(?:[^'"()]*?from\s*)?["']\.\/([^"']+\.js)["']/g)) walk('assets/' + m[1].replace(/^assets\//, ''));
};
const entries = [...html.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
entries.filter((f) => f.endsWith('.js')).forEach(walk);
const css = entries.filter((f) => f.endsWith('.css'));
const sum = (files) => files.reduce((a, f) => { const s = size(f); return { raw: a.raw + s.raw, gz: a.gz + s.gz }; }, { raw: 0, gz: 0 });
const js = sum([...seen]);
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('JS inicial :', [...seen].join(', '), '\n          ', kb(js.raw), 'bruto /', kb(js.gz), 'gzip (meta ≤', limit, 'KB gzip)');
console.log('CSS inicial:', css.join(', '), kb(sum(css).raw), 'bruto /', kb(sum(css).gz), 'gzip');
console.log('Maiores chunks (gzip):');
readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.js')).map((f) => [f, size('assets/' + f).gz]).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([f, g]) => console.log('  ', f, kb(g)));
if (js.gz > limit * 1024) { console.error('FALHA: JS inicial acima do orçamento'); process.exit(1); }
