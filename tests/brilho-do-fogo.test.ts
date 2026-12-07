// @vitest-environment node
/* O brilho do fogo (#459): o fogo grande pulsava escuro. O navegador só interpola as sombras (`drop-shadow`) de quadro
   a quadro quando os quadros têm o mesmo número de sombras e a cor de todas é do mesmo tipo: a lista mais curta, ou a
   cor `color-mix(...)` num quadro e a cor pura (`var(--ultra)`, `transparent`) no outro, faz o Chrome passar por uma
   cor quebrada (o preto). Aqui se confere, em todo @keyframes do app que anima o `filter` com sombras. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(__dirname, '..');

function arquivos(pasta: string): string[] {
  const fora: string[] = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) fora.push(...arquivos(caminho));
    else if (nome.endsWith('.css')) fora.push(caminho);
  }
  return fora;
}

/** Os @keyframes de um CSS: o nome e o texto de dentro. */
function quadrosDe(css: string): { nome: string; corpo: string }[] {
  const fora: { nome: string; corpo: string }[] = [];
  const re = /@keyframes\s+([\w-]+)\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    let d = 1;
    let i = re.lastIndex;
    for (; i < css.length && d; i++) d += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    fora.push({ nome: m[1], corpo: css.slice(re.lastIndex, i - 1) });
  }
  return fora;
}

/** As sombras de cada quadro que tem `filter`: quantas e de que tipo é a cor de cada uma. */
function sombras(corpo: string): { n: number; tipos: string[] }[] {
  return [...corpo.matchAll(/filter:\s*([^;}]*)/g)]
    .map((m) => m[1])
    .filter((f) => f.includes('drop-shadow'))
    .map((f) => {
      const cada = f.split(/drop-shadow\(/).slice(1);
      return { n: cada.length, tipos: cada.map((s) => (s.includes('color-mix(') ? 'mistura' : 'pura')) };
    });
}

describe('o brilho do fogo (#459): as sombras animadas interpolam sem passar pelo preto', () => {
  const casos = arquivos(join(RAIZ, 'src')).flatMap((f) => quadrosDe(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).map((k) => ({ ...k, onde: relative(RAIZ, f) })));

  it('acha os brilhos do fogo', () => {
    expect(casos.map((c) => c.nome)).toEqual(expect.arrayContaining(['fogo-pulsa', 'fogo-brilho']));
  });

  it('em cada animação de sombra, todos os quadros têm o mesmo número de sombras e o mesmo tipo de cor', () => {
    const ruins = casos
      .map((c) => ({ c, q: sombras(c.corpo) }))
      .filter(({ q }) => q.length > 1)
      .filter(({ q }) => q.some((x) => x.n !== q[0].n || x.tipos.join() !== q[0].tipos.join()))
      .map(({ c, q }) => `${c.onde} @keyframes ${c.nome}: ${JSON.stringify(q)}`);
    expect(ruins).toEqual([]);
  });
});
