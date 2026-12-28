#!/usr/bin/env node
// Monta um protótipo de UI com as peças reais do app (#446): npm run prototipo -- <nome> [saida.html]
//
// 1. Confere o protótipo (scripts/checar-prototipo.mjs): só peças de src/ui e peças novas marcadas.
// 2. Empacota prototipos/<nome>/main.tsx com o Vite (o ponto de entrada do protótipo, com o React e as peças de src/ui)
//    num JS e num CSS só.
// 3. Põe os dois embutidos num conteúdo com o manifesto (prototipos/<nome>/manifesto.json) e passa pelo montar.mjs da
//    skill prototype, que injeta o runtime da moldura, o src/estilos.css e as fontes: sai um HTML único, na moldura.
// Sem saída: grava prototipos/<nome>/prototipo.html (fora do git).
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { RAIZ, checarPrototipo, pastaDoPrototipo } from './checar-prototipo.mjs';
import { montar } from '../.claude/skills/prototype/moldura/montar.mjs';

const [nome, saidaArg] = process.argv.slice(2);
if (!nome) {
  console.error('uso: npm run prototipo -- <nome> [saida.html]   (o protótipo mora em prototipos/<nome>/)');
  process.exit(2);
}
const pasta = pastaDoPrototipo(nome);
const problemas = checarPrototipo(pasta);
if (problemas.length) {
  console.error(`O protótipo "${nome}" desenha peça à mão ou usa peça nova sem a marca:\n- ${problemas.join('\n- ')}`);
  process.exit(1);
}

// O que o app carrega sob demanda (os import() dinâmicos: o visor do .docx, o PDF, o OCR, o exportar) fica fora do
// protótipo: são megabytes que nenhuma tela de protótipo abre. Usar um deles rejeita o import() com o aviso. A Descrição
// do card aberto entra quando a tela inteira do app está no protótipo (o servidor.ts): lá, ela se abre com um clique.
const SOB_DEMANDA = '\0prototipo-sob-demanda';
const SERVIDOR = join(pasta, 'servidor.ts');
const foraDoPrototipo = {
  name: 'prototipo-sem-sob-demanda',
  resolveDynamicImport: (alvo) => (alvo === './DescricaoDoCard' && existsSync(SERVIDOR) ? null : SOB_DEMANDA),
  resolveId: (id) => (id === SOB_DEMANDA ? id : null),
  load: (id) => (id === SOB_DEMANDA ? 'throw new Error("O que o app carrega sob demanda fica fora do protótipo (#446).");' : null),
};

// O CSS na ordem do app (19/12/2026): o main.tsx do app importa o estilosVisuais.css e o estilosNaOrdem.ts, que fixa a
// ordem da cascata (#477). Sem eles, o protótipo levava só o CSS das peças que ele importa, na ordem dos imports, e uma
// regra de um arquivo passava a valer sobre a de outro (os pontos da folha saíam da grade do texto). A entrada do
// protótipo importa os dois antes do main.tsx dele; o estilos.css continua vindo pelo montar.mjs, antes de tudo.
const ENTRADA = '\0prototipo-entrada';
const VOCABULARIO = '\0prototipo-vocabulario';
// A tela inteira do app no protótipo: com um servidor.ts na pasta (o servidor de mentira: responde o fetch com os dados
// inventados, antes de qualquer peça carregar), o main.tsx exporta uma função que recebe o `conectar` do app e monta a tela.
const naOrdemDoApp = {
  name: 'prototipo-css-na-ordem-do-app',
  resolveId: (id) => (id === ENTRADA || id === VOCABULARIO ? id : null),
  load: (id) => {
    // o vocabulário da casa (as atrações com as keys e a categoria), quando o protótipo traz um vocabulario.json: posto
    // antes da tela, como o servidor faz ao abrir (/api/vocabulario). Dados, não peça: o protótipo não o desenha
    const vocabulario = join(pasta, 'vocabulario.json');
    if (id === VOCABULARIO)
      return [`import { registrarVocabulario } from ${JSON.stringify(join(RAIZ, 'src', 'modelo', 'vocabularios.ts'))};`, `import vocabulario from ${JSON.stringify(vocabulario)};`, 'registrarVocabulario(vocabulario);'].join('\n');
    if (id !== ENTRADA) return null;
    const daOrdem = [join(RAIZ, 'src', 'estilosVisuais.css'), join(RAIZ, 'src', 'estilosNaOrdem.ts'), ...(existsSync(vocabulario) ? [VOCABULARIO] : []), ...(existsSync(SERVIDOR) ? [] : [join(pasta, 'main.tsx')])].map((f) => `import ${JSON.stringify(f)};`).join('\n');
    if (!existsSync(SERVIDOR)) return daOrdem;
    return [`import ${JSON.stringify(SERVIDOR)};`, daOrdem, `import { conectar } from ${JSON.stringify(join(RAIZ, 'src', 'dados', 'armazenamento.ts'))};`, `import montarATela from ${JSON.stringify(join(pasta, 'main.tsx'))};`, 'montarATela(() => conectar(null));'].join('\n');
  },
};
const temp = mkdtempSync(join(tmpdir(), 'prototipo-'));
try {
  await build({
    configFile: false,
    root: RAIZ,
    publicDir: false,
    logLevel: 'warn',
    mode: 'production',
    plugins: [react(), foraDoPrototipo, naOrdemDoApp],
    build: {
      outDir: temp,
      emptyOutDir: true,
      minify: true,
      cssCodeSplit: false,
      modulePreload: false,
      assetsInlineLimit: () => true,
      chunkSizeWarningLimit: 100000,
      rollupOptions: {
        input: ENTRADA,
        // o import.meta do ajudante dos import() dinâmicos, que aqui ficam fora (foraDoPrototipo): vira {} sem falta
        onLog: (nivel, log, seguir) => (log.code === 'EMPTY_IMPORT_META' ? undefined : seguir(nivel, log)),
        output: { format: 'iife', codeSplitting: false, entryFileNames: 'prototipo.js', assetFileNames: 'prototipo[extname]' },
      },
    },
  });
  const ler = (ext) => readdirSync(temp, { recursive: true }).filter((f) => String(f).endsWith(ext)).map((f) => readFileSync(join(temp, String(f)), 'utf8')).join('\n');
  // um script clássico (iife), no fim do body: o modo cru da moldura escreve o conteúdo com document.write, onde um
  // script type=module não roda. Dentro de um <script> do HTML, "</script" fecharia a tag: no JS, "<\/" vale o mesmo
  const js = ler('.js').replace(/<\/(script)/gi, '<\\/$1');
  const css = ler('.css').replace(/<\/(style)/gi, '<\\/$1');
  const manifesto = readFileSync(join(pasta, 'manifesto.json'), 'utf8');
  const conteudo = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${JSON.parse(manifesto).nome}</title>
<style>
body { background: var(--mesa); color: var(--tinta); margin: 0; }
html.captura *, html.captura *::before, html.captura *::after { animation: none !important; transition: none !important; }
${css}
</style>
</head>
<body>
<script type="application/json" id="manifesto">${manifesto}</script>
<div id="raiz"></div>
<script>${js}</script>
</body>
</html>`;
  const saida = resolve(saidaArg || join(pasta, 'prototipo.html'));
  const { html, resumo } = montar(conteudo);
  writeFileSync(saida, html);
  console.log(`${saida}  ${resumo}`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
