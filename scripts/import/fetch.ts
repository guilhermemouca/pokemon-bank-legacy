/**
 * Baixa os CSV da PokéAPI na revisão FIXADA em source.json (arquivos brutos, uma requisição por tabela;
 * nunca a API REST). Grava data-raw/ (ignorado pelo git) e verifica/gera scripts/import/source.lock.json (SHA-256).
 * Uso: npm run data:fetch [-- --update-lock]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const source = JSON.parse(readFileSync(new URL('scripts/import/source.json', root), 'utf8'));
const lockUrl = new URL('scripts/import/source.lock.json', root);

export async function main(args: string[]): Promise<number> {
  const updateLock = args.includes('--update-lock');
  const dir = new URL(`data-raw/${source.id}/${source.revision}/`, root);
  mkdirSync(dir, { recursive: true });
  const lock: Record<string, string> = existsSync(lockUrl) ? JSON.parse(readFileSync(lockUrl, 'utf8')).files : {};
  const out: Record<string, string> = {};
  let mismatch = 0;
  for (const name of source.files as string[]) {
    const file = new URL(`${name}.csv`, dir);
    let bytes: Buffer;
    if (existsSync(file)) bytes = readFileSync(file);
    else {
      const url = `https://raw.githubusercontent.com/${source.repository}/${source.revision}/${source.directory}/${name}.csv`;
      const res = await fetch(url);
      if (!res.ok) { console.error(`falha ${res.status}: ${url}`); return 1; }
      bytes = Buffer.from(await res.arrayBuffer());
      writeFileSync(file, bytes);
    }
    out[name] = createHash('sha256').update(bytes).digest('hex');
    if (lock[name] && lock[name] !== out[name]) { mismatch++; console.error(`hash divergente: ${name}`); }
  }
  // Listagem (somente nomes) dos sprites padrão, na revisão fixada — para referenciar, nunca baixar imagens.
  const spriteFile = new URL('sprites-pokemon-tree.json', dir);
  if (!existsSync(spriteFile)) {
    const res = await fetch(`https://api.github.com/repos/${source.sprites.repository}/git/trees/${source.sprites.revision}:${source.sprites.path}`);
    if (!res.ok) { console.error(`falha ${res.status} na listagem de sprites`); return 1; }
    writeFileSync(spriteFile, Buffer.from(await res.arrayBuffer()));
  }
  out['sprites-pokemon-tree'] = createHash('sha256').update(readFileSync(spriteFile)).digest('hex');
  if (lock['sprites-pokemon-tree'] && lock['sprites-pokemon-tree'] !== out['sprites-pokemon-tree']) { mismatch++; console.error('hash divergente: sprites-pokemon-tree'); }
  if (mismatch && !updateLock) return 1;
  if (!existsSync(lockUrl) || updateLock || !lock['sprites-pokemon-tree']) {
    writeFileSync(lockUrl, JSON.stringify({ revision: source.revision, files: out }, null, 2) + '\n');
    console.log('lock gravado');
  }
  console.log(`ok: ${Object.keys(out).length} tabelas @ ${source.revision.slice(0, 10)}`);
  return 0;
}
