/**
 * Normaliza os CSV brutos (data-raw/, hashes verificados contra source.lock.json) e gera public/data/v1/.
 * Determinístico: mesma revisão + mesmo código ⇒ mesmos bytes. Uso: npm run data:build [-- --check]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parseCsv } from '../../src/importer/csv';
import { normalize } from '../../src/importer/normalize';
import { buildFiles, spriteRefs, stableStringify } from '../../src/importer/shards';
import type { Tables } from '../../src/importer/types';
import { buildDerived } from './derived';

const root = new URL('../../', import.meta.url);
const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

export async function main(args: string[]): Promise<number> {
  const check = args.includes('--check');
  const source = JSON.parse(readFileSync(new URL('scripts/import/source.json', root), 'utf8'));
  const lock = JSON.parse(readFileSync(new URL('scripts/import/source.lock.json', root), 'utf8'));
  if (lock.revision !== source.revision) { console.error('source.lock.json não corresponde à revisão fixada'); return 1; }
  const dir = new URL(`data-raw/${source.id}/${source.revision}/`, root);

  const tables: Tables = {};
  for (const name of source.files as string[]) {
    const f = new URL(`${name}.csv`, dir);
    if (!existsSync(f)) { console.error(`ausente: ${name}.csv — execute npm run data:fetch`); return 1; }
    const bytes = readFileSync(f);
    if (sha256(bytes) !== lock.files[name]) { console.error(`hash diverge do lock: ${name}`); return 1; }
    tables[name] = parseCsv(bytes.toString('utf8'));
  }
  const spriteBytes = readFileSync(new URL('sprites-pokemon-tree.json', dir));
  if (sha256(spriteBytes) !== lock.files['sprites-pokemon-tree']) { console.error('hash diverge do lock: sprites-pokemon-tree'); return 1; }

  const n = normalize(tables);
  const files = buildFiles(n, spriteRefs(JSON.parse(spriteBytes.toString('utf8')), {
    revision: source.sprites.revision, urlTemplate: source.sprites.urlTemplate, license: source.sprites.license,
  }));
  const derived = await buildDerived(n, files, source, tables);
  for (const [p, c] of derived.files) files.set(p, c);

  const manifest = {
    schemaVersion: 1,
    layer: 'imported+derived',
    source: {
      id: source.id, repository: source.repository, revision: source.revision, revisionDate: source.revisionDate, license: source.license,
      tables: lock.files,
      sprites: { repository: source.sprites.repository, revision: source.sprites.revision, license: source.sprites.license },
    },
    notice: 'Dados derivados da PokéAPI (BSD-3-Clause, © 2013–2023 Paul Hallett e colaboradores da PokéAPI). Pokémon e nomes de personagens são marcas da Nintendo/The Pokémon Company. Projeto de fã independente; arte não incluída. Dados importados NÃO são evidência de legalidade de transferência nem de registro no HOME.',
    counts: derived.counts,
    files: Object.fromEntries([...files].sort().map(([p, c]) => [p, { bytes: Buffer.byteLength(c), gzip: gzipSync(c).length, sha256: sha256(c) }])),
  };
  files.set('manifest.json', stableStringify(manifest));

  const out = new URL('public/data/v1/', root);
  if (check) {
    let diff = 0;
    for (const [p, c] of files) {
      const f = new URL(p, out);
      if (!existsSync(f) || readFileSync(f, 'utf8') !== c) { diff++; console.error(`diferente: ${p}`); }
    }
    console.log(diff ? `${diff} arquivo(s) diferem` : 'reprodutível: saída idêntica');
    return diff ? 1 : 0;
  }
  rmSync(out, { recursive: true, force: true });
  for (const [p, c] of files) {
    const f = new URL(p, out);
    mkdirSync(dirname(f.pathname.replace(/^\/([A-Za-z]:)/, '$1')), { recursive: true });
    writeFileSync(f, c);
  }
  for (const [p, c] of derived.docs) writeFileSync(new URL(p, root), c);
  const total = [...files.values()].reduce((a, c) => a + Buffer.byteLength(c), 0);
  console.log(`${files.size} arquivos, ${(total / 1024).toFixed(0)} KiB`);
  void readdirSync; void statSync;
  return 0;
}
