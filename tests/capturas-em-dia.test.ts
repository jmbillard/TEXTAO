/* A captura velha (#642): cada imagem de `docs/componentes/` tem ao lado o `<peça>.hash` do que a desenhou
   (`tests/capturas/desenho.ts`). Mudou o que a peça desenha e a captura não foi gerada de novo, o teste falha e diz quais.
   `npm run catalogo:capturas -- velhas` gera só essas e grava os hashes. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { lerFolha } from './capturas/css';
import { desenhista, prepararAmbiente, type Desenho } from './capturas/desenho';

const PASTA = join(__dirname, '..', 'docs', 'componentes');
/** As peças a gravar (`Peca1,Peca2` ou `todas`): quem pede é o `catalogo-capturas.cjs`, depois de capturar. */
const GRAVAR = process.env.GRAVAR_HASHES;
/** O arquivo onde anotar as peças velhas, para o `catalogo-capturas.cjs` capturar só elas. */
const LISTAR = process.env.LISTAR_VELHAS;

/** O nome dos arquivos da peça em `docs/componentes/` (o mesmo do `catalogo-capturas.cjs`). */
const arquivoDe = (id: string) => id.replace(/[^\w-]/g, '_');
const ler = (nome: string) => (existsSync(join(PASTA, nome)) ? readFileSync(join(PASTA, nome), 'utf8') : null);

describe('as capturas do catálogo (#642)', () => {
  const desenhos = new Map<string, Desenho>();

  beforeAll(async () => {
    prepararAmbiente();
    const { VITRINE } = await import('../src/ui/vitrine/pecasDaVitrine');
    const { VariacoesDaPeca } = await import('../src/ui/vitrine/VariacoesDaPeca');
    const { desenhar } = desenhista();
    for (const [id, p] of Object.entries(VITRINE)) {
      if ('variacoes' in p) desenhos.set(id, await desenhar(id, createElement(VariacoesDaPeca, { variacoes: p.variacoes })));
    }
  }, 120_000);

  it('toda peça monta sem erro', () => {
    expect([...desenhos].flatMap(([id, d]) => d.erros.map((e) => `${id}: ${e}`))).toEqual([]);
  });

  it('nenhuma captura velha, sem par (claro e escuro) ou sobrando', () => {
    if (GRAVAR) {
      const ids = GRAVAR === 'todas' ? [...desenhos.keys()] : GRAVAR.split(',');
      for (const id of ids) writeFileSync(join(PASTA, `${arquivoDe(id)}.hash`), `${desenhos.get(id)!.hash}\n`);
    }
    // velha: sem as duas imagens, ou com o hash diferente do que a desenha agora
    const velhas = [...desenhos].filter(([id, d]) => ler(`${arquivoDe(id)}.hash`)?.trim() !== d.hash || ['claro', 'escuro'].some((m) => !existsSync(join(PASTA, `${arquivoDe(id)}-${m}.png`)))).map(([id]) => id);
    if (LISTAR) writeFileSync(LISTAR, velhas.join(','));
    if (LISTAR || GRAVAR) return;
    expect(velhas, `captura velha. Rode: NODE_PATH=$(npm root -g) npm run catalogo:capturas -- velhas`).toEqual([]);
    const esperados = new Set([...desenhos.keys()].flatMap((id) => [`${arquivoDe(id)}.hash`, `${arquivoDe(id)}-claro.png`, `${arquivoDe(id)}-escuro.png`]));
    expect(readdirSync(PASTA).filter((n) => !esperados.has(n)), 'arquivo de peça que saiu da Vitrine: apague').toEqual([]);
  });
});

describe('a prova de que a checagem pega (#642)', () => {
  const CSS = '.caixa { color: var(--tinta); } .fora { color: red; } :root { --tinta: black; --outro: white; }';
  const hashDe = async (css: string, texto = 'Show', classe = 'caixa') => (await desenhista(lerFolha([css])).desenhar('Exemplo', createElement('p', { className: classe }, texto))).hash;

  it('acusa o que muda a imagem: o texto, a regra que casa e o token que ela usa', async () => {
    const antes = await hashDe(CSS);
    expect(await hashDe(CSS, 'Festa')).not.toBe(antes);
    expect(await hashDe(`${CSS} .caixa { padding: 2px; }`)).not.toBe(antes);
    expect(await hashDe(CSS.replace('--tinta: black', '--tinta: blue'))).not.toBe(antes);
  });

  it('deixa passar o que não muda: comentário, regra de outra peça, token sem uso, gesto, outro estilo e o nome da classe', async () => {
    const antes = await hashDe(CSS);
    expect(await hashDe(`/* nota */ ${CSS} .fora { margin: 0; } .outra .caixa { margin: 0; }`)).toBe(antes);
    expect(await hashDe(CSS.replace('--outro: white', '--outro: blue'))).toBe(antes);
    expect(await hashDe(`${CSS} .caixa:hover { color: red; } :root[data-estilo='retro'] .caixa { color: red; } @media (max-width: 600px) { .caixa { color: red; } }`)).toBe(antes);
    expect(await hashDe(CSS.replaceAll('.caixa', '.moldura'), 'Show', 'moldura')).toBe(antes);
    expect(await hashDe(`${CSS} .caixa { color: #fffefb; }`)).toBe(await hashDe(`${CSS} .caixa { color: #FFFEFB; }`));
  });

  it('acusa a regra de filho direto, de vizinho e de `:has`, que casam pelo lugar', async () => {
    const antes = await hashDe(CSS);
    for (const seletor of ['.vitrine-peca > .caixa', 'article>p', '.vitrine-grupo > * > .caixa', '.vitrine-peca:has(> .caixa) p']) expect(await hashDe(`${CSS} ${seletor} { padding: 2px; }`), seletor).not.toBe(antes);
    for (const seletor of ['.vitrine-grupo > .caixa', '.fora + .caixa', 'section > p']) expect(await hashDe(`${CSS} ${seletor} { padding: 2px; }`), seletor).toBe(antes);
  });

  it('deixa passar a regra repetida e o mesmo valor escrito de outro jeito', async () => {
    const com = (regra: string, antes = '') => hashDe(`${antes} ${CSS} ${regra}`);
    const caixa = '.caixa { color: #ffffff; opacity: 0.5; transition: none; font-family: Inter, serif; }';
    expect(await com(`${caixa} .caixa { color: #ffffff; }`)).toBe(await com(caixa));
    expect(await com(`* { margin: 0; } ${caixa} * { margin: 0; }`)).toBe(await com(`* { margin: 0; } ${caixa}`));
    expect(await com('.caixa{color:#FFF;opacity:.5;font-family:Inter,serif}')).toBe(await com(caixa));
    expect(await com(`${caixa} .caixa { color: #fffffe; }`)).not.toBe(await com(caixa));
    // a repetida que volta a valer por cima de outra muda a imagem
    expect(await com('.caixa { margin: 1px; } .caixa { margin: 2px; } .caixa { margin: 1px; }')).not.toBe(await com('.caixa { margin: 1px; } .caixa { margin: 2px; }'));
  });

  it('da animação, só o último quadro que ela segura', async () => {
    const com = (fim: string, enchimento = 'both', duracao = '1s') => hashDe(`${CSS} .caixa { animation: entra ${duracao} ${enchimento}; } @keyframes entra { from { opacity: 0; } to { opacity: ${fim}; } }`);
    const antes = await com('1');
    expect(await com('0.5')).not.toBe(antes);
    expect(await com('1', 'both', '2s')).toBe(antes);
    expect(await com('0.5', 'ease')).toBe(await com('1', 'ease'));
  });

  it('o style vazio não conta', async () => {
    const com = async (style?: object) => (await desenhista(lerFolha([CSS])).desenhar('Exemplo', createElement('p', { className: 'caixa', ref: (e: HTMLElement | null) => void (style && e?.setAttribute('style', '')) }, 'Show'))).hash;
    expect(await com({})).toBe(await com());
  });
});
