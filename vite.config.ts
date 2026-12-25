import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';

// ANALISAR=1 npm run build: grava o relatório de composição do pacote em docs/medicoes/composicao/ (o treemap em HTML e
// os dados em JSON, que o `npm run medir:telas` resume). Fora disso, o build é o de sempre (#477).
const analisar = !!process.env.ANALISAR;

// o React num pedaço só dele: não muda de uma versão do PROMeiro para a outra, então quem volta não o baixa de novo
const REACT = { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ };

// as letras do primeiro desenho saem junto com o código: sem isto, o navegador só as descobre depois de montar a tela, e o
// texto aparece numa letra e troca para outra
const LETRAS_DO_INICIO = /(?:inter|newsreader)-latin-wght-normal-[\w-]+\.woff2$/;
const adiantarAsLetras: Plugin = {
  name: 'adiantar-as-letras',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle }) =>
      Object.keys(bundle ?? {})
        .filter((arquivo) => LETRAS_DO_INICIO.test(arquivo))
        .map((arquivo) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${arquivo}` }, injectTo: 'head' as const })),
  },
};

export default defineConfig({
  plugins: [
    react(),
    adiantarAsLetras,
    ...(analisar
      ? [
          visualizer({ filename: 'docs/medicoes/composicao/composicao.html', template: 'treemap', gzipSize: true, brotliSize: false }),
          visualizer({ filename: 'docs/medicoes/composicao/composicao.json', template: 'raw-data', gzipSize: true, brotliSize: false }),
        ]
      : []),
  ],
  build: {
    rolldownOptions: {
      // #477: as telas carregam sob demanda, mas todo o CSS (fora o do visor de .docx) fica num pedaço só, baixado no
      // início, na ordem do src/estilosNaOrdem.ts: a cascata continua a de quando o app era um pacote só
      output: { codeSplitting: { groups: [{ name: 'estilos', test: (id: string) => /\.css$/.test(id) && !/VisorDocx|@docx-editor/.test(id) }, REACT] } },
    },
  },
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
