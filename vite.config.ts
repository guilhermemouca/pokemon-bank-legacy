import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import macros from 'unplugin-parcel-macros';
import optimizeLocales from '@react-aria/optimize-locales-plugin';

import pkg from './package.json' with { type: 'json' };

declare const process: { env: Record<string, string | undefined> };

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
