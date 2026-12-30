import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import macros from 'unplugin-parcel-macros';
import optimizeLocales from '@react-aria/optimize-locales-plugin';

import pkg from './package.json' with { type: 'json' };

declare const process: { env: Record<string, string | undefined> };

/**
 * `offline.json`: os arquivos do app e o tamanho compactado de cada um. É o que o "Baixar tudo" usa para guardar telas que a pessoa ainda
 * não abriu (os nomes têm hash e só existem depois do build).
 */
const offlineList = (): Plugin => ({
  name: 'pbl-offline-list', apply: 'build', enforce: 'post',
  async generateBundle(_, bundle) {
    const gzip = async (data: BlobPart) => (await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;
    const files = await Promise.all(Object.values(bundle).filter((f) => f.fileName.startsWith('assets/') && !f.fileName.endsWith('.map'))
      .map(async (f) => [f.fileName, await gzip((f.type === 'chunk' ? f.code : f.source) as BlobPart)] as const));
    this.emitFile({ type: 'asset', fileName: 'offline.json', source: JSON.stringify(files.sort(([a], [b]) => (a < b ? -1 : 1))) });
  },
});

/**
 * `base` relativo ('./') funciona em qualquer subdiretório do GitHub Pages (roteamento por hash, sem fallback 404).
 * Para um caminho absoluto: `PBL_BASE=/<repo>/ npm run build`.
 */
export default defineConfig({
  base: process.env.PBL_BASE ?? './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    macros.vite(), // deve ser o primeiro
    { ...optimizeLocales.vite({ locales: ['pt-BR', 'en-US'] }), enforce: 'pre' },
    react(),
    offlineList(),
  ],
  build: {
    target: ['es2022'],
    cssMinify: 'lightningcss',
    rollupOptions: {
      output: {
        // CSS atômico do S2 e dos style macros em um único pacote (menor que dividir por rota).
        manualChunks(id) {
          if (/macro-(.*)\.css$/.test(id) || /@react-spectrum\/s2\/.*\.css$/.test(id)) return 's2-styles';
        },
      },
    },
  },
});
