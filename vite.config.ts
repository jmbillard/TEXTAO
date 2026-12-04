import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

// ANALISAR=1 npm run build: grava o relatório de composição do pacote em docs/medicoes/composicao/ (o treemap em HTML e
// os dados em JSON, que o `npm run medir:telas` resume). Fora disso, o build é o de sempre (#477).
const analisar = !!process.env.ANALISAR;

export default defineConfig({
  plugins: [
    react(),
    ...(analisar
      ? [
          visualizer({ filename: 'docs/medicoes/composicao/composicao.html', template: 'treemap', gzipSize: true, brotliSize: false }),
          visualizer({ filename: 'docs/medicoes/composicao/composicao.json', template: 'raw-data', gzipSize: true, brotliSize: false }),
        ]
      : []),
  ],
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
