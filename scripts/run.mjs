// Executa um script TypeScript do projeto (resolução do Vite; sem dependência nova): node scripts/run.mjs <arquivo.ts> [args]
import { createServer } from 'vite';
import { resolve } from 'node:path';

const [file, ...args] = process.argv.slice(2);
if (!file) { console.error('uso: node scripts/run.mjs <arquivo.ts> [args]'); process.exit(2); }
const server = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
try {
  const mod = await server.ssrLoadModule(resolve(file));
  if (typeof mod.main === 'function') process.exitCode = (await mod.main(args)) ?? 0;
} finally {
  await server.close();
}
