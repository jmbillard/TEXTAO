// A interface do app (npm run interface, dentro de app-electron): o PROMeiro da web (src) com as peças do protótipo do
// editor, num pacote que vai dentro do app (interface-gerada/, fora do git). O mesmo build do app da web: o React, o
// CSS num pedaço só e as telas sob demanda.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const aqui = (c: string) => fileURLToPath(new URL(c, import.meta.url));

export default defineConfig({
  root: aqui('.'),
  publicDir: aqui('../../public'),
  plugins: [react()],
  build: {
    outDir: aqui('../interface-gerada'),
    emptyOutDir: true,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'estilos', test: (id: string) => /\.css$/.test(id) && !/VisorDocx|@docx-editor/.test(id) }] } },
    },
  },
});
