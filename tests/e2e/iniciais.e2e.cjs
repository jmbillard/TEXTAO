// As iniciais no centro do círculo (#474), medidas pelo pixel: o meio da tinta das letras contra o meio do círculo. O card
// cai em qualquer fração de pixel (o layout anda de 1/64 em 1/64 px), e o fundo e a letra arredondam cada um por si. Por
// isso cada círculo é medido nas 64 posições, e o que se cobra é o vão (a letra no mesmo lugar em todas) além do desvio.
// Primeiro nas telas de verdade (as Produções no celular, a Lista, o Gantt da campanha e as menções), depois nas peças
// tiradas da Vitrine, soltas e dentro de uma linha de texto, em cada tamanho e estilo.
//
//   NODE_PATH=$(npm root -g) npm run e2e:iniciais
//   PARTE=telas (ou pecas) roda só essa; FOLHAS=<pasta> grava os recortes das telas em cada posição.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { montar, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:iniciais');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
// o desvio: meio pixel, mais o serrilhado da borda da letra
const DESVIO = 0.55;
const VAO = 0.1;
const POSICOES = 64;
const { PARTE, FOLHAS } = process.env;

const PARADO = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important }';
// o círculo sozinho: o anel e a vizinhança sobreposta não entram na medida
const SEM_LETRA = '&, & * { color: transparent !important }';
const SEM_CIRCULO = '&, & * { visibility: hidden !important }';

/** O meio (vertical) do que difere entre duas fotos, em cada recorte, com a borda pesada pela cobertura do pixel. */
const distancias = (p, fotos, recortes, densidade) =>
  p.evaluate(
    async ([fotos, recortes, densidade]) => {
      const [comLetra, semLetra, semCirculo] = await Promise.all(
        fotos.map(async (s) => {
          const img = new Image();
          img.src = `data:image/png;base64,${s}`;
          await img.decode();
          const tela = document.createElement('canvas');
          tela.width = img.width;
          tela.height = img.height;
          const g = tela.getContext('2d');
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, tela.width, tela.height);
        }),
      );
      const meio = (a, b, [x0, y0, x1, y1]) => {
        const linhas = [];
        for (let y = y0; y < Math.min(y1, a.height); y++) {
          let maior = 0;
          for (let x = x0; x < Math.min(x1, a.width); x++) {
            const i = (y * a.width + x) * 4;
            maior = Math.max(maior, Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]));
          }
          linhas.push(maior);
        }
        const teto = Math.max(...linhas);
        if (teto < 30) return NaN;
        const cobre = linhas.map((v) => v / teto);
        const de = cobre.findIndex((v) => v > 0.12);
        const ate = cobre.findLastIndex((v) => v > 0.12);
        return y0 + (de + 1 - cobre[de] + ate + cobre[ate]) / 2;
      };
      return recortes.map((r) => {
        const px = r.map((v) => Math.round(v * densidade));
        return (meio(comLetra, semLetra, px) - meio(semLetra, semCirculo, px)) / densidade;
      });
    },
    [fotos, recortes, densidade],
  );

/** As três fotos do recorte: como está, sem a letra e sem o círculo. */
async function tresFotos(p, seletor, clip) {
  const fotos = [];
  for (const regra of ['', SEM_LETRA, SEM_CIRCULO]) {
    const estilo = await p.addStyleTag({ content: `${seletor} { box-shadow: none !important; outline: 0 !important } ${regra.replaceAll('&', seletor)}` });
    fotos.push((await p.screenshot({ clip })).toString('base64'));
    await estilo.evaluate((e) => e.remove());
  }
  return fotos;
}

const resumo = (nome, desvios) => ({ nome, min: Math.min(...desvios), max: Math.max(...desvios) });
const ruim = ({ min, max, vao = VAO }) => !(max - min <= vao && Math.max(-min, max) <= DESVIO);
const escrito = ({ nome, min, max }) => `${nome}: vão ${(max - min).toFixed(2)} px, de ${min.toFixed(2)} a ${max.toFixed(2)}`;

async function abrirPagina(b, s, email, hash, { densidade, celular = false, modo = 'claro' }) {
  const ctx = await b.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }),
    deviceScaleFactor: densidade,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: modo === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 30000 });
  await p.addStyleTag({ content: PARADO });
  return { ctx, p, erros };
}

/** O círculo no lugar dele, descido de 1/64 em 1/64 px. */
async function medirNaTela(p, seletor, densidade, nome) {
  const alvo = p.locator(seletor).first();
  await alvo.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await alvo.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    e.dataset.medido = '';
    // o que gruda na rolagem (a bolinha do Gantt) não desce pelo próprio `top`: desce quem a segura
    (getComputedStyle(e).position === 'sticky' ? e.parentElement : e).dataset.descido = '';
  });
  await p.waitForTimeout(500);
  const r = await alvo.boundingBox();
  const clip = { x: Math.floor(r.x) - 1, y: Math.floor(r.y) - 1, width: Math.ceil(r.width) + 3, height: Math.ceil(r.height) + 4 };
  const desvios = [];
  for (let k = 0; k < POSICOES; k++) {
    const descer = await p.addStyleTag({ content: `[data-descido] { position: relative; top: ${k / POSICOES}px !important }` });
    const fotos = await tresFotos(p, '[data-medido]', clip);
    desvios.push(...(await distancias(p, fotos, [[0, 0, clip.width, clip.height]], densidade)));
    if (FOLHAS && k % 8 === 0) writeFileSync(join(FOLHAS, `${nome}-${densidade}x-${k}.png`), Buffer.from(fotos[0], 'base64'));
    await descer.evaluate((e) => e.remove());
  }
  await p.evaluate(() => document.querySelectorAll('[data-medido], [data-descido]').forEach((e) => (delete e.dataset.medido, delete e.dataset.descido)));
  return desvios;
}

const TELAS = [
  {
    nome: 'producoes-celular',
    onde: 'as Produções no celular',
    celular: true,
    hash: '#/designer/producoes',
    seletor: '.prod-card .prod-bolinhas .cu-bolinha',
  },
  {
    nome: 'lista-celular',
    onde: 'o card em linha da Lista no celular',
    celular: true,
    hash: '#/designer/producoes',
    seletor: ".prod-card.leve[data-densidade='linha'] .cu-bolinha",
    chegar: (p) => p.locator('[data-dica^="Lista"], [title^="Lista"], [aria-label^="Lista"]').first().click(),
  },
  { nome: 'gantt', onde: 'o Gantt da campanha', hash: null, seletor: '.gantt-barra .cu-bolinha' },
  {
    nome: 'mencoes',
    onde: 'as menções do comentário',
    hash: '#/designer/producoes',
    seletor: '.mencao-lista .comentario-avatar:not(.mencao-equipe)',
    chegar: async (p) => {
      await p.locator('.prod-card .prod-claquete').first().click();
      await p.locator('.cu-conversa').first().click();
      await p.locator('.conversa-do-card textarea').last().pressSequentially('@');
    },
  },
];

async function medirTelas(b, s, fora) {
  // a Lia pega os cards da campanha: o Gantt e a Lista ganham a bolinha dela
  {
    const { ctx, p } = await abrirPagina(b, s, LIA, '#/designer/producoes', { densidade: 1 });
    for (const claquete of ['Festa na Praça', 'Show da Noite']) {
      const card = p.locator('.prod-card', { hasText: claquete }).first();
      await card.locator('.prod-pegar').click();
      await card.locator('.cu-bolinha').first().waitFor();
    }
    await p.waitForTimeout(1500);
    await ctx.close();
  }
  for (const densidade of [1, 2]) {
    for (const tela of TELAS) {
      const { ctx, p, erros } = await abrirPagina(b, s, LIA, tela.hash ?? `#/campanhas/${s.campanha}`, { densidade, celular: tela.celular });
      await tela.chegar?.(p);
      const r = resumo(`${tela.onde}, ${densidade}x`, await medirNaTela(p, tela.seletor, densidade, tela.nome));
      console.log(`${ruim(r) ? 'falhou' : 'ok'} - ${escrito(r)}`);
      if (ruim(r)) fora.push(escrito(r));
      assert.deepEqual(erros, [], `sem erro na página (${tela.onde})`);
      await ctx.close();
    }
  }
}

// [a peça, o diâmetro, o corpo da letra (0: o do estilo)]
const TAMANHOS = [
  ...[[18, 7.5], [18, 8.5], [20, 8.5], [22, 9], [24, 10], [26, 10], [28, 11], [30, 11], [32, 12]].map((t) => ['cu-bolinha', ...t]),
  ...[[18, 8], [22, 9], [22, 10], [24, 10], [28, 10.5]].map((t) => ['pauta-avatar', ...t]),
  ['prod-grupo-retrato', 30, 11.5],
  ['perfil-avatar', 28, 0],
  ['perfil-avatar', 34, 0],
  ['comentario-avatar', 22, 9.5],
  ['comentario-avatar', 28, 11],
];
// o retrato do grupo e a bolinha do comentário não têm vitrine: a marcação é montada aqui
const SEM_VITRINE = {
  'prod-grupo-retrato': '<span class="prod-grupo-retrato designer"><span class="iniciais">VM</span></span>',
  'comentario-avatar': '<span class="comentario-avatar"><span class="iniciais">VM</span></span>',
};
// o Clássico nas duas densidades e nos dois modos; os estilos que trocam letra ou forma, no claro
const VOLTAS = [
  ...[1, 2].flatMap((densidade) => ['claro', 'escuro'].map((modo) => ({ densidade, modo, estilo: 'classico' }))),
  ...['gradientes', 'retro', 'cyber'].map((estilo) => ({ densidade: 1, modo: 'claro', estilo })),
];

/** `POSICOES` cópias da peça, cada uma 1/64 px mais baixa que a anterior: soltas ou cada uma dentro de uma linha de texto. */
const montarAmostra = (p, peca, naLinha) =>
  p.evaluate(
    ([[classe, tam, corpo], n, escrita, naLinha]) => {
      const solta = document.createElement('template');
      solta.innerHTML = escrita ?? '';
      const modelo = solta.content.firstElementChild ?? [...document.querySelectorAll(`.${classe}`)].find((e) => /^\p{L}{2}$/u.test(e.textContent.trim()));
      if (!modelo) return false;
      document.getElementById('amostra')?.remove();
      const d = document.createElement('div');
      d.id = 'amostra';
      // a moldura da barra do topo: os estilos pintam o perfil por ela
      d.className = 'barra-topo';
      d.style.cssText = 'position:fixed;left:0;top:0;right:auto;width:820px;height:210px;padding:0;display:block;background:#777;z-index:99999;font:14px/1.5 var(--sans)';
      for (let k = 0; k < n; k++) {
        const e = modelo.cloneNode(true);
        e.style.cssText = `width:${tam}px;height:${tam}px;${corpo ? `font-size:${corpo}px;` : ''}margin:0;--cor:#2e7d32${classe === 'comentario-avatar' ? ';background:var(--cor)' : ''}${naLinha ? '' : ';position:absolute;left:0;top:0'}`;
        const lugar = document.createElement('div');
        lugar.style.cssText = `position:absolute;left:${10 + (k % 16) * 50}px;top:${10 + Math.floor(k / 16) * 50 + k / n}px;width:40px`;
        lugar.append(e);
        d.append(lugar);
      }
      document.body.append(d);
      return true;
    },
    [peca, POSICOES, SEM_VITRINE[peca[0]] ?? null, naLinha],
  );

const RECORTES = Array.from({ length: POSICOES }, (_, k) => {
  const x = 8 + (k % 16) * 50;
  const y = 3 + Math.floor(k / 16) * 50;
  return [x, y, x + 40, y + 48];
});

async function medirPecas(b, s, fora) {
  for (const { densidade, modo, estilo } of VOLTAS) {
    const { ctx, p, erros } = await abrirPagina(b, s, CHEFE, '#/vitrine', { densidade, modo });
    await p.locator('.pauta-avatar').first().waitFor({ state: 'attached' });
    await p.evaluate(() => document.fonts.ready);
    if (estilo !== 'classico') await p.evaluate((e) => document.documentElement.setAttribute('data-estilo', e), estilo);
    for (const peca of TAMANHOS) {
      for (const naLinha of [false, true]) {
        assert.ok(await montarAmostra(p, peca, naLinha), `a Vitrine tem a .${peca[0]} com duas letras`);
        const fotos = await tresFotos(p, '#amostra > div > *', { x: 0, y: 0, width: 820, height: 210 });
        const r = resumo(`${estilo} ${modo} ${densidade}x .${peca[0]} ${peca[1]}/${peca[2]}${naLinha ? ' na linha' : ''}`, await distancias(p, fotos, RECORTES, densidade));
        // a forma recortada (o perfil no Cyber) não encaixa no pixel: é a borda dela que anda, meio pixel no máximo
        if (await p.evaluate(() => getComputedStyle(document.querySelector('#amostra > div > *')).clipPath !== 'none')) r.vao = 0.51;
        if (ruim(r)) fora.push(escrito(r));
      }
    }
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();
    console.log(`ok - ${estilo} ${modo} ${densidade}x: ${TAMANHOS.length} tamanhos medidos`);
  }
}

(async () => {
  if (FOLHAS) mkdirSync(FOLHAS, { recursive: true });
  const s = await montar();
  const b = await chromium.launch();
  const fora = [];
  try {
    if (PARTE !== 'pecas') await medirTelas(b, s, fora);
    if (PARTE !== 'telas') await medirPecas(b, s, fora);
    assert.deepEqual(fora, [], `as iniciais fora do lugar em ${fora.length} medida(s)`);
    console.log('ok - as iniciais no centro do círculo, no mesmo lugar em toda posição');
  } finally {
    await b.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
