// As capturas do catálogo (#447): sobe o app em desenvolvimento (o servidor e o Vite dos e2e, com dados fictícios e nada
// para a rede), abre a Vitrine (`#/vitrine`), captura cada peça que tem vitrine, no claro e no escuro, e grava em
// `docs/componentes/<peça>-claro.png` e `-escuro.png` (PNG, densidade 1, no máximo 1100 x 1400 px). Depois põe a imagem
// na linha da peça em `docs/componentes.md` (e, na peça que mora dentro de outra, a imagem da peça de fora).
// Junto das imagens vai o `<peça>.hash` do que as desenhou: o `tests/capturas-em-dia.test.ts` acusa a captura velha (#642).
// Rode quando uma peça mudar ou entrar: NODE_PATH=$(npm root -g) npm run catalogo:capturas -- velhas
// Sem o `velhas`, captura todas. SO=Peca1,Peca2 captura só essas (as outras imagens ficam como estão); SEM_CATALOGO=1 não mexe no `componentes.md`.
const { execFileSync } = require('node:child_process');
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { montar, abrir, CHEFE } = require('../tests/e2e/temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run catalogo:capturas');
  process.exit(2);
}

const RAIZ = join(__dirname, '..');
const PASTA = join(RAIZ, 'docs', 'componentes');
const CATALOGO = join(RAIZ, 'docs', 'componentes.md');
/** A janela, o relógio parado (o que diz "hoje" não muda de um dia para o outro) e as peças que se escrevem sozinhas: os
    mesmos da checagem da captura velha. */
const { largura: LARGURA, altura: ALTURA_MAXIMA, quando: QUANDO, seEscrevem } = require('./captura.json');
const VELHAS = process.argv.includes('velhas');
let SO = process.env.SO ? process.env.SO.split(',') : null;

/** Roda a checagem da captura velha, que lista as velhas ou grava os hashes, conforme o `env`. */
const checagem = (env) =>
  execFileSync(process.execPath, [join(RAIZ, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'tests/capturas-em-dia.test.ts'], { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });

function lerAsVelhas() {
  const pasta = mkdtempSync(join(tmpdir(), 'capturas-'));
  const lista = join(pasta, 'velhas');
  try {
    checagem({ LISTAR_VELHAS: lista });
    return readFileSync(lista, 'utf8').split(',').filter(Boolean);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

/** As peças que se escrevem sozinhas (por código, fora do CSS): capturadas com o movimento reduzido, que as mostra
    paradas e inteiras. As outras ficam no modo normal, porque o reduzido também muda o desenho delas (o halo do `Fogo`,
    a sombra da `CaixinhaDoDesfazer`). */
const SE_ESCREVEM = new Set(seEscrevem);

/** Só a peça fotografada fica na página: assim ela cai sempre no mesmo lugar. Com o resto em cima, a posição dela em
    fração de pixel mudava com o texto do catálogo, e a imagem da mesma peça saía diferente (#642). A lateral só fica
    invisível, para a coluna das peças manter a largura. */
const SO_A_DA_FOTO =
  '.vitrine-cabeca,.vitrine-grupo-cabeca,.vitrine-peca-cabeca,.vitrine-texto,.vitrine-nota,.vitrine-grupo:not(:has([data-foto])),.vitrine-peca:not([data-foto]){display:none!important}.vitrine-indice{visibility:hidden!important}';

/** O sorteio dá sempre o mesmo número na página: a peça que sorteia uma frase sai sempre com a mesma, em qualquer ordem
    de montagem (uma sequência com semente mudava com o que sorteasse antes). */
function semAcaso() {
  Math.random = () => 0.25;
}

const arquivoDe = (id, modo) => `${id.replace(/[^\w-]/g, '_')}-${modo}.png`;

/** As peças da Vitrine: id, como aparece (variações, dentro de outra, sem vitrine) e, na de dentro, a de fora. */
const lerPecas = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.vitrine-peca[data-mostra]')].map((e) => ({
      id: e.id.replace(/^peca-/, ''),
      mostra: e.getAttribute('data-mostra'),
      fora: e.querySelector('.vitrine-sem a code')?.textContent ?? null,
    })),
  );

async function capturarModo(b, s, modo, pecas, reduzido) {
  if (!pecas.length) return { feitas: [], erros: [] };
  const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo, quando: QUANDO });
  await p.setViewportSize({ width: LARGURA, height: ALTURA_MAXIMA });
  if (reduzido) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.addInitScript(semAcaso);
  await p.reload();
  await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
  await p.addStyleTag({ content: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}' });
  await p.addStyleTag({ content: SO_A_DA_FOTO });
  await p.waitForTimeout(800);
  const feitas = [];
  for (const peca of pecas) {
    const alvo = p.locator(`[id="peca-${peca.id}"] .vitrine-variacoes`);
    if (!(await alvo.count())) continue;
    await p.evaluate((id) => {
      document.querySelector('[data-foto]')?.removeAttribute('data-foto');
      document.getElementById(`peca-${id}`).setAttribute('data-foto', '');
    }, peca.id);
    await p.waitForTimeout(150);
    // a peça no topo da janela (que tem o tamanho máximo da captura): o recorte é em coordenadas da janela
    const caixa = await alvo.evaluate((e) => {
      e.scrollIntoView({ block: 'start', behavior: 'instant' });
      const r = e.getBoundingClientRect();
      return { x: Math.max(0, Math.floor(r.left)), y: Math.max(0, Math.floor(r.top)), width: Math.ceil(r.width), height: Math.ceil(r.height) };
    });
    const clip = { ...caixa, width: Math.min(caixa.width, LARGURA - caixa.x), height: Math.min(caixa.height, ALTURA_MAXIMA - caixa.y) };
    await p.screenshot({ path: join(PASTA, arquivoDe(peca.id, modo)), clip });
    feitas.push(peca.id);
  }
  await ctx.close();
  return { feitas, erros };
}

/** Põe (ou troca) a imagem na linha de cada peça do catálogo: depois do nome, `<br>` e as duas capturas. */
function atualizarCatalogo(pecas) {
  const comImagem = new Map(); // id da linha do catálogo -> id da peça que tem a imagem
  for (const p of pecas) {
    if (p.mostra === 'variacoes' && existsSync(join(PASTA, arquivoDe(p.id, 'claro')))) comImagem.set(p.id, p.id);
  }
  for (const p of pecas) if (p.mostra === 'dentro' && comImagem.has(p.fora)) comImagem.set(p.id, p.fora);
  const CABECA = /^\|\s*Peça\s*\|\s*Onde mora\s*\|\s*O que é\s*\|\s*Quando usar\s*\|/;
  const IMAGENS = /<br><img src="componentes\/[^"]*"[^>]*>(?: <img src="componentes\/[^"]*"[^>]*>)?/g;
  let naTabela = false;
  let n = 0;
  const linhas = readFileSync(CATALOGO, 'utf8')
    .split('\n')
    .map((l) => {
      if (CABECA.test(l)) {
        naTabela = true;
        return l;
      }
      if (!l.startsWith('|')) {
        naTabela = false;
        return l;
      }
      if (!naTabela || /^\|\s*-/.test(l)) return l;
      // o fim da primeira célula: o `|` fora do código
      let noCodigo = false;
      let fim = -1;
      for (let i = 1; i < l.length; i++) {
        if (l[i] === '`') noCodigo = !noCodigo;
        if (l[i] === '|' && !noCodigo) {
          fim = i;
          break;
        }
      }
      if (fim < 0) return l;
      const celula = l.slice(0, fim).replace(IMAGENS, '').replace(/\s+$/, '');
      const nome = [...celula.replace(/\[[^\]]*\]\([^)]*\)/g, '').matchAll(/`([^`]+)`/g)][0]?.[1];
      const id = nome?.replace(/^\./, '');
      const dono = id && comImagem.get(id);
      if (!dono) return `${celula} ${l.slice(fim)}`;
      n++;
      const img = (modo) => `<img src="componentes/${arquivoDe(dono, modo)}" alt="${id} no ${modo}" width="260">`;
      return `${celula}<br>${img('claro')} ${img('escuro')} ${l.slice(fim)}`;
    });
  if (!process.env.SEM_CATALOGO) writeFileSync(CATALOGO, linhas.join('\n'));
  return n;
}

(async () => {
  mkdirSync(PASTA, { recursive: true });
  if (VELHAS) {
    SO = lerAsVelhas();
    if (!SO.length) return console.log('nenhuma captura velha');
    console.log(`velhas: ${SO.join(', ')}`);
  }
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    const sonda = await abrir(b, s, CHEFE, '#/vitrine', { modo: 'claro' });
    await sonda.p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
    await sonda.p.waitForTimeout(800);
    const todas = await lerPecas(sonda.p);
    await sonda.ctx.close();
    const pecas = todas.filter((p) => p.mostra === 'variacoes' && (!SO || SO.includes(p.id)));
    let erros = [];
    for (const modo of ['claro', 'escuro']) {
      const normal = await capturarModo(b, s, modo, pecas.filter((p) => !SE_ESCREVEM.has(p.id)), false);
      const reduzido = await capturarModo(b, s, modo, pecas.filter((p) => SE_ESCREVEM.has(p.id)), true);
      const r = { feitas: normal.feitas.concat(reduzido.feitas), erros: normal.erros.concat(reduzido.erros) };
      erros = erros.concat(r.erros);
      console.log(`${modo}: ${r.feitas.length} peças`);
      if (r.feitas.length !== pecas.length) throw new Error(`faltou capturar: ${pecas.filter((p) => !r.feitas.includes(p.id)).map((p) => p.id).join(', ')}`);
    }
    if (erros.length) throw new Error(`erro na página: ${erros.join(' | ')}`);
    if (pecas.length) checagem({ GRAVAR_HASHES: pecas.map((p) => p.id).join(',') });
    const linhas = atualizarCatalogo(todas);
    console.log(`catálogo: ${linhas} linhas com imagem (${todas.filter((p) => p.mostra === 'variacoes').length} peças com vitrine de ${todas.length})`);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
