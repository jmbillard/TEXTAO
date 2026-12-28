#!/usr/bin/env node
// A checagem do protótipo (#446): o protótipo é montado com as peças reais do app, e o que ainda não existe é peça
// nova, marcada. Falha quando:
// - um arquivo fora de `novas/` importa de fora de `src/ui`, da base (`prototipos/base`) e do próprio protótipo (o
//   `import type` pode vir de qualquer canto de `src`; os pacotes, só o React). Com um servidor.ts (o servidor de mentira), os `.ts` do protótipo também usam as funções de
//   `src/modelo`: os dados inventados saem das mesmas regras do app; a tela (`.tsx`) continua só com as peças;
// - um arquivo fora de `novas/` desenha à mão: `style`, `<svg>`, `<style>`, CSS próprio, `className` montado numa
//   expressão ou com uma classe que não existe no CSS do app (`src/**/*.css`);
// - um arquivo de `novas/` exporta algo que não passa por `pecaNova(...)` (a peça sem a marca), ou o CSS dele tem
//   classe sem o prefixo `pr-`.
// Uso: node scripts/checar-prototipo.mjs <nome ou pasta>. Sem problemas, sai com 0; com problemas, lista e sai com 1.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACOTES = new Set(['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime']);
const CODIGO = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);

function arquivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    if (n === 'node_modules' || n.startsWith('.') || n === 'prototipo.html') return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : [p];
  });
}

/** O CSS sem comentários, textos e `url(...)`: o que sobra de `.nome` é classe. */
const classesDoCss = (css) =>
  new Set(
    [...css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/url\([^)]*\)/g, '')
      .replace(/(['"])(?:\\.|(?!\1).)*\1/g, '')
      .matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]),
  );

/** Todas as classes que o CSS do app define (`src/**\/*.css`). */
export function classesDoApp(raiz = RAIZ) {
  const todas = new Set();
  for (const f of arquivos(join(raiz, 'src'))) if (f.endsWith('.css')) for (const c of classesDoCss(readFileSync(f, 'utf8'))) todas.add(c);
  return todas;
}

const dentro = (p, dir) => p === dir || p.startsWith(dir + sep);

/** Os problemas do protótipo da pasta `dir` (vazio: está certo). */
export function checarPrototipo(dir, { raiz = RAIZ, classes = classesDoApp(raiz) } = {}) {
  const problemas = [];
  const srcUi = join(raiz, 'src', 'ui');
  const src = join(raiz, 'src');
  const comServidor = existsSync(join(dir, 'servidor.ts'));
  const base = join(raiz, 'prototipos', 'base');
  const novas = join(dir, 'novas');
  for (const precisa of ['main.tsx', 'manifesto.json']) if (!existsSync(join(dir, precisa))) problemas.push(`falta o ${precisa} do protótipo`);
  for (const f of existsSync(dir) ? arquivos(dir) : []) {
    const rel = relative(dir, f).split(sep).join('/');
    const nova = dentro(f, novas);
    const texto = readFileSync(f, 'utf8');
    const ext = extname(f);
    if (ext === '.css') {
      if (!nova) problemas.push(`${rel}: CSS fora de novas/ (a tela usa as classes do app; o que é desenhado à parte é peça nova)`);
      else for (const c of classesDoCss(texto)) if (!c.startsWith('pr-')) problemas.push(`${rel}: a classe .${c} da peça nova precisa do prefixo pr-`);
      continue;
    }
    if (!CODIGO.has(ext)) continue;
    // os imports (e os `export … from`)
    for (const m of texto.matchAll(/^\s*(?:import|export)\s+(type\s+)?(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
      const [, tipo, de] = m;
      if (!de.startsWith('.')) {
        if (!PACOTES.has(de)) problemas.push(`${rel}: importa o pacote "${de}" (só o React; o resto vem das peças de src/ui)`);
        continue;
      }
      const alvo = resolve(dirname(f), de);
      if (extname(alvo) === '.css') {
        if (!nova || !dentro(alvo, novas)) problemas.push(`${rel}: importa o CSS "${de}" (só a peça nova traz CSS, de dentro de novas/)`);
        continue;
      }
      const ok = dentro(alvo, srcUi) || dentro(alvo, dir) || dentro(alvo, base) || (tipo && dentro(alvo, src)) || (comServidor && ext === '.ts' && dentro(alvo, join(src, 'modelo')));
      if (!ok) problemas.push(`${rel}: importa "${de}", fora de src/ui, da base e do protótipo`);
    }
    if (nova) {
      // toda peça exportada de novas/ passa por pecaNova (a marca); tipos podem sair à vontade
      for (const m of texto.matchAll(/^export\s+(?!type\b|interface\b)(.*)$/gm))
        if (!/^const\s+\w+\s*=\s*pecaNova\(/.test(m[1])) problemas.push(`${rel}: "export ${m[1].slice(0, 40)}…" sem pecaNova(...): a peça nova precisa da marca`);
      continue;
    }
    // fora de novas/: nada desenhado à mão
    const linhaDe = (i) => texto.slice(0, i).split('\n').length;
    for (const m of texto.matchAll(/\bstyle\s*=\s*\{/g)) problemas.push(`${rel}:${linhaDe(m.index)}: style à mão (leve para novas/ como peça nova)`);
    for (const m of texto.matchAll(/<(svg|style)\b/g)) problemas.push(`${rel}:${linhaDe(m.index)}: <${m[1]}> à mão (leve para novas/ como peça nova)`);
    if (/dangerouslySetInnerHTML/.test(texto)) problemas.push(`${rel}: dangerouslySetInnerHTML (HTML à mão)`);
    for (const m of texto.matchAll(/\bclassName\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)')\s*\}|())/g)) {
      const valor = m[1] ?? m[2] ?? m[3] ?? m[4];
      if (valor === undefined) {
        problemas.push(`${rel}:${linhaDe(m.index)}: className montado numa expressão (escreva as classes do app por extenso)`);
        continue;
      }
      for (const c of valor.split(/\s+/).filter(Boolean)) if (!classes.has(c)) problemas.push(`${rel}:${linhaDe(m.index)}: a classe "${c}" não existe no app (peça desenhada à mão? leve para novas/)`);
    }
  }
  return problemas;
}

/** A pasta do protótipo pelo nome (`prototipos/<nome>`) ou pelo caminho. */
export const pastaDoPrototipo = (nome, raiz = RAIZ) => (existsSync(join(raiz, 'prototipos', nome)) ? join(raiz, 'prototipos', nome) : resolve(nome));

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const nome = process.argv[2];
  if (!nome) {
    console.error('uso: node scripts/checar-prototipo.mjs <nome ou pasta>');
    process.exit(2);
  }
  const problemas = checarPrototipo(pastaDoPrototipo(nome));
  if (problemas.length) {
    console.error(`O protótipo "${nome}" desenha peça à mão ou usa peça nova sem a marca:\n- ${problemas.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`O protótipo "${nome}" só usa peças do app e peças novas marcadas.`);
}
