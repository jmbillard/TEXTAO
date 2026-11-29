// @vitest-environment node
/* O PROMeiro sóbrio (#262): a letra manuscrita (a Caveat) sai de tudo e nenhum texto fica inclinado. As ilustrações
   das telas de exceção, os ícones que giram, o grifo da prioridade e o rabisco das abas ficam como estão: o que se
   confere aqui é a letra e o texto. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(__dirname, '..');

function arquivos(pasta: string, fim: RegExp): string[] {
  const fora: string[] = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) fora.push(...arquivos(caminho, fim));
    else if (fim.test(nome)) fora.push(caminho);
  }
  return fora;
}

const FONTES = arquivos(join(RAIZ, 'src'), /\.(css|tsx?|html)$/).concat(join(RAIZ, 'index.html'));
const CSS = FONTES.filter((f) => f.endsWith('.css'));
const ler = (f: string) => readFileSync(f, 'utf8');
const onde = (f: string) => relative(RAIZ, f);

/** As regras de um CSS (o seletor e as declarações), sem os comentários; as de dentro de @media e @keyframes também. */
function regras(css: string): { seletor: string; corpo: string }[] {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const fora: { seletor: string; corpo: string }[] = [];
  const re = /([^{};]+)\{([^{}]*)\}/g;
  for (let m = re.exec(limpo); m; m = re.exec(limpo)) fora.push({ seletor: m[1].trim(), corpo: m[2] });
  return fora;
}

describe('sem a letra à mão (#262)', () => {
  it('nenhum fonte, CSS ou página usa a Caveat nem cai numa letra cursiva', () => {
    const achados = FONTES.flatMap((f) =>
      ler(f)
        .split('\n')
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => /caveat|\bcursive\b/i.test(l))
        .map(({ l, i }) => `${onde(f)}:${i + 1}: ${l.trim().slice(0, 80)}`),
    );
    expect(achados).toEqual([]);
  });
  it('a fonte da Caveat não é instalada nem carregada', () => {
    const pacote = JSON.parse(ler(join(RAIZ, 'package.json'))) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    expect(Object.keys({ ...pacote.dependencies, ...pacote.devDependencies }).filter((d) => /caveat/i.test(d))).toEqual([]);
    expect(CSS.filter((f) => /@font-face[^}]*caveat/i.test(ler(f))).map(onde)).toEqual([]);
  });
});

describe('sem texto inclinado (#262)', () => {
  it('nenhuma regra que dá a letra a um texto o inclina', () => {
    const achados = CSS.flatMap((f) =>
      regras(ler(f))
        .filter(({ corpo }) => /(^|[;\s])(font|font-family|font-size)\s*:/.test(corpo) && /(transform\s*:[^;]*rotate\(|(^|[;\s])rotate\s*:)/.test(corpo))
        .map(({ seletor }) => `${onde(f)}: ${seletor}`),
    );
    expect(achados).toEqual([]);
  });
  it('os textos que se inclinavam sem a letra na mesma regra ficam retos', () => {
    // as regras que giravam um texto cuja letra vem de outra regra (a linha recente, o bilhete da folha, a tira de rascunho)
    const SELETORES = ['.prod-recente > span', '.anotacao-folha.esquerda', '.anotacao-folha.direita', '.item-cad.rascunho'];
    const achados = CSS.flatMap((f) =>
      regras(ler(f))
        .filter(({ seletor, corpo }) => seletor.split(',').some((s) => SELETORES.includes(s.trim())) && /(transform\s*:[^;]*rotate\(|(^|[;\s])rotate\s*:)/.test(corpo))
        .map(({ seletor }) => `${onde(f)}: ${seletor}`),
    );
    expect(achados).toEqual([]);
  });
  it('nenhum texto de SVG solto nem o "???" é girado pelo código', () => {
    const achados = FONTES.filter((f) => f.endsWith('.tsx')).flatMap((f) =>
      ler(f)
        .split('\n')
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => /<text\b[^>]*\btransform=/.test(l) || (/<i\b[^>]*rotate\(/.test(l) && l.includes('?</i>')))
        .map(({ l, i }) => `${onde(f)}:${i + 1}: ${l.trim().slice(0, 80)}`),
    );
    expect(achados).toEqual([]);
  });
});
