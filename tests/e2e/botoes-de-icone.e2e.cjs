// Ponta a ponta dos botões de ícone que abrem o texto no hover (#290), rodado à parte do vitest: `npm run e2e:botoes-de-icone`.
//
// O `BotaoQueSeExpande` fechado é só o ícone, e o ícone fica no centro do botão: o recuo do texto que abre no hover não
// pode sobrar ao lado dele (#279 corrigiu só no cadeado; #290 corrige na peça). Mede, nos 5 estilos, no claro e no
// escuro, o centro do desenho do ícone (a tinta: as formas pelo getBBox, na tela, com o traço) contra o centro do botão
// (±0,5 px, nos dois eixos) e que o botão fechado é quadrado ou redondo. A caixa do svg no centro não basta: o cadeado
// tinha a caixa no centro e o desenho 1 px à esquerda no quadro (#290 reaberto):
// - na Agenda, o card resumido: o expandir e o Trello; no card completo, o voltar ao resumo e o Trello;
// - na revisão, o cadeado do canto da folha.
// No celular (sem hover), o texto fica à vista: o ícone e o texto, juntos, no centro do botão (o mesmo recuo dos dois
// lados). O cadeado não existe no celular (o texto é de leitura).
//
// Com CAPTURAS=<pasta>, guarda as capturas de perto (densidade 2) de cada botão e uma do card por estilo; o prefixo das
// capturas vem de PREFIXO (padrão "depois"). Com SO=classico,cyber, só esses estilos.
// Na conferência, só o Clássico no claro (nos dois aparelhos); os 5 estilos nos dois temas ficam no modo visual (#553).
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:botoes-de-icone
process.env.TZ = 'America/Sao_Paulo';
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { semearAgenda, aparelho, levarAteAAgenda, ANDAMENTO_DO_RESUMO, prepararOResumo } = require('./agenda-celular.e2e.cjs');
const cadeado = require('./cadeado.e2e.cjs');
const { variantes } = require('./variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:botoes-de-icone');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const PREFIXO = process.env.PREFIXO || 'depois';
const ESTILOS = ['classico', 'gradientes', 'careta', 'retro', 'cyber'].filter((e) => !process.env.SO || process.env.SO.split(',').includes(e));
const MODOS = ['claro', 'escuro'];
const TOLERANCIA = 0.5;
const medidas = [];

/** Guarda o estilo da Lia no servidor (a preferência `tema.estilo`). */
async function lembrar(api, estilo) {
  const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ 'tema.estilo': estilo }) });
  if (!r.ok) throw new Error(`o estilo ${estilo}: ${r.status}`);
}

/** As medidas do botão: o centro dele, o do ícone e, com o texto à vista, o recuo de cada lado do conteúdo. */
const medir = (b, seletorDoTexto) => {
  const r = b.getBoundingClientRect();
  const svg = b.querySelector(':scope > svg');
  const icone = svg.getBoundingClientRect();
  // a tinta: a união das caixas de cada forma desenhada (getBBox), levadas à tela pela matriz dela (getScreenCTM, que
  // inclui as transformações do CSS) e acrescidas de meio traço de cada lado. O centro dela é o que o olho vê no círculo
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')) {
    const est = getComputedStyle(f);
    if (est.display === 'none' || est.visibility === 'hidden') continue;
    const bb = f.getBBox();
    const m = f.getScreenCTM();
    const meio = est.stroke && est.stroke !== 'none' ? (parseFloat(est.strokeWidth) || 0) / 2 : 0;
    for (const [px, py] of [[bb.x - meio, bb.y - meio], [bb.x + bb.width + meio, bb.y - meio], [bb.x - meio, bb.y + bb.height + meio], [bb.x + bb.width + meio, bb.y + bb.height + meio]]) {
      const q = new DOMPoint(px, py).matrixTransform(m);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
  }
  const tinta = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, largura: x1 - x0, altura: y1 - y0 };
  const caixa = b.querySelector(seletorDoTexto);
  const aberto = Number(getComputedStyle(caixa).opacity) > 0.5;
  // as letras (os nós de texto), não a caixa do span: o vão e a folga dele (::before, ::after) não são tinta
  const texto = { left: Infinity, right: -Infinity };
  const letras = document.createTreeWalker(caixa, NodeFilter.SHOW_TEXT);
  for (let n = letras.nextNode(); n; n = letras.nextNode()) {
    if (!n.textContent.trim()) continue;
    const faixa = document.createRange();
    faixa.selectNodeContents(n);
    const q = faixa.getBoundingClientRect();
    texto.left = Math.min(texto.left, q.left);
    texto.right = Math.max(texto.right, q.right);
  }
  const esq = Math.min(icone.left, aberto ? texto.left : Infinity);
  const dir = Math.max(icone.right, aberto ? texto.right : -Infinity);
  // #298: o que o olho vê é a tinta do ícone e o texto, não a caixa do svg (a folga do desenho dentro do quadro só existe
  // do lado do ícone)
  const esqTinta = Math.min(x0, aberto ? texto.left : Infinity);
  const dirTinta = Math.max(x1, aberto ? texto.right : -Infinity);
  return {
    largura: r.width,
    altura: r.height,
    // a caixa do svg (o que #290 mediu primeiro) e a tinta (o desenho de verdade, #290 reaberto)
    dxCaixa: icone.left + icone.width / 2 - (r.left + r.width / 2),
    dyCaixa: icone.top + icone.height / 2 - (r.top + r.height / 2),
    dx: tinta.x - (r.left + r.width / 2),
    dy: tinta.y - (r.top + r.height / 2),
    tinta,
    aberto,
    // o conteúdo (o ícone e o texto) no centro: o mesmo recuo dos dois lados
    lados: aberto ? esq - r.left - (r.right - dir) : 0,
    // o mesmo, com a tinta do ícone no lugar da caixa do svg
    ladosTinta: aberto ? esqTinta - r.left - (r.right - dirTinta) : 0,
  };
};

async function conferirBotao(p, seletor, onde, conferir, { celular, nome, texto = '.botao-que-se-expande-texto', comTexto = celular }) {
  const b = p.locator(seletor).first();
  await b.waitFor({ timeout: 8000 });
  await b.scrollIntoViewIfNeeded();
  if (!celular) await p.mouse.move(2, 2);
  await p.waitForTimeout(450);
  const m = await b.evaluate(medir, texto);
  medidas.push({ onde, ...m });
  const fmt = (x) => x.toFixed(2);
  if (comTexto) {
    conferir(m.aberto, `${onde}: o texto à vista`);
    // #298: a tinta do ícone e o texto no centro, com a mesma folga do ícone sozinho (a caixa do svg, como antes, junto)
    conferir(Math.abs(m.ladosTinta) <= TOLERANCIA * 2, `${onde}: a tinta do ícone e o texto no centro do botão (diferença dos recuos ${fmt(m.ladosTinta)}px; com a caixa do svg, ${fmt(m.lados)}px)`);
    conferir(Math.abs(m.dy) <= TOLERANCIA, `${onde}: a tinta do ícone no meio da altura (dy ${fmt(m.dy)})`);
  } else {
    conferir(!m.aberto, `${onde}: fechado, só o ícone`);
    conferir(Math.abs(m.dx) <= TOLERANCIA && Math.abs(m.dy) <= TOLERANCIA, `${onde}: o desenho do ícone (a tinta) no centro (dx ${fmt(m.dx)}, dy ${fmt(m.dy)}; a caixa do svg dx ${fmt(m.dxCaixa)}, dy ${fmt(m.dyCaixa)}; ${fmt(m.largura)}×${fmt(m.altura)})`);
    conferir(Math.abs(m.largura - m.altura) <= 1, `${onde}: fechado, quadrado ou redondo (${fmt(m.largura)}×${fmt(m.altura)})`);
  }
  if (CAPTURAS) {
    mkdirSync(CAPTURAS, { recursive: true });
    const r = await b.boundingBox();
    const folga = 14;
    await p.screenshot({ path: join(CAPTURAS, `${PREFIXO}-${nome}.png`), clip: { x: Math.max(0, r.x - folga), y: Math.max(0, r.y - folga), width: r.width + folga * 2, height: r.height + folga * 2 } });
  }
}

async function naAgenda(navegador, amb, estilo, modo, celular, conferir) {
  const aparelhoNome = celular ? 'celular' : 'computador';
  const sufixo = `${estilo}-${modo}-${aparelhoNome}`;
  const ctx = await navegador.newContext({
    ...(celular ? aparelho('iPhone 13') : { viewport: { width: 1440, height: 900 } }),
    colorScheme: modo === 'escuro' ? 'dark' : 'light',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
    ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}),
  });
  const erros = [];
  try {
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: { programas: [], redatores: ['Redator Fictício'], editores: [], pauta: [] } }));
    await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO_DO_RESUMO }));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${amb.url}#/designer`);
    await p.waitForSelector('.secao-trello .sanfona');
    await p.waitForTimeout(1000);
    await levarAteAAgenda(p);
    const tocar = (l) => (celular ? l.tap() : l.click());
    // #455: o card resumido só abre no card sem Produção (o agdhoje1); o com Produção abre direto o completo
    const abrir = p.locator('.secao-trello .sanfona [data-card="agdhoje1"] .card-semana-abrir');
    await abrir.scrollIntoViewIfNeeded();
    await tocar(abrir);
    await p.locator('.card-aberto .cr').waitFor({ timeout: 8000 });
    await p.waitForTimeout(700);
    const onde = (t) => `${estilo}, ${modo}, ${aparelhoNome}: ${t}`;
    await conferirBotao(p, '.card-aberto .cr .cr-expandir', onde('o expandir do card resumido'), conferir, { celular, nome: `expandir-${sufixo}` });
    await conferirBotao(p, '.card-aberto .cr .botao-do-trello', onde('o Trello do card resumido'), conferir, { celular, nome: `trello-resumo-${sufixo}` });
    if (CAPTURAS && !celular) await p.locator('.card-aberto').screenshot({ path: join(CAPTURAS, `${PREFIXO}-card-resumido-${sufixo}.png`) });
    await tocar(p.locator('.card-aberto .cr .cr-expandir'));
    await p.locator('.card-aberto .cr-completo').waitFor({ timeout: 8000 });
    await p.waitForTimeout(800);
    await conferirBotao(p, '.card-aberto .cr-recolher', onde('o voltar ao resumo do card completo'), conferir, { celular, nome: `recolher-${sufixo}` });
    await p.keyboard.press('Escape');
    await p.locator('.card-aberto-camada').waitFor({ state: 'detached', timeout: 5000 });
    const comProducao = p.locator('.secao-trello .sanfona [data-card="agdhoje2"] .card-semana-abrir');
    await comProducao.scrollIntoViewIfNeeded();
    await tocar(comProducao);
    await p.locator('.card-aberto .cu-corpo-do-card').waitFor({ timeout: 8000 });
    await p.waitForTimeout(800);
    // #298: o balão da conversa, o ícone e o número, no computador e no celular
    await conferirBotao(p, '.card-aberto .cu-conversa', onde('o balão da conversa'), conferir, { celular, nome: `conversa-${sufixo}`, texto: '.cu-conversa-n', comTexto: true });
    // o Trello do card completo, quando a Produção tem o card (no resumo de teste, pode não ter; #441: no card da Produção, o Trello vai no menu "…", conferido nas Produções e na Pauta)
    if (await p.locator('.card-aberto :is(.cu-colunas, .cu-corpo-do-card) .botao-do-trello').count()) await conferirBotao(p, '.card-aberto :is(.cu-colunas, .cu-corpo-do-card) .botao-do-trello', onde('o Trello do card completo'), conferir, { celular, nome: `trello-completo-${sufixo}` });
    conferir(erros.length === 0, onde(`sem erro na página (${erros.join(' | ')})`));
  } finally {
    await ctx.close();
  }
}

async function naRevisao(navegador, amb, estilo, modo, conferir) {
  const { ctx, p, erros } = await cadeado.abrir(navegador, amb.url, LIA, 'botoes-cadeado', { colorScheme: modo === 'escuro' ? 'dark' : 'light', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  try {
    await p.waitForTimeout(600);
    const onde = `${estilo}, ${modo}, computador: o cadeado da revisão`;
    await conferirBotao(p, '.canto-da-folha .cadeado-do-texto', onde, conferir, { celular: false, nome: `cadeado-${estilo}-${modo}-computador` });
    conferir(erros.length === 0, `${onde}: sem erro na página (${erros.join(' | ')})`);
  } finally {
    await ctx.close();
  }
}

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  let falhou = false;
  const conferir = (ok, oque) => {
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`);
    if (!ok) falhou = true;
  };
  try {
    await semearAgenda(amb.api);
    prepararOResumo(amb.db);
    await cadeado.semear(amb.api, 'botoes-cadeado');
    await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
    // a conferência mede o Clássico no claro, nos dois aparelhos; o visual, os 5 estilos nos dois temas
    const aparelhos = ['computador', 'celular'];
    let lembrado = null;
    for (const { estilo, tema: modo, aparelho } of variantes({ temas: MODOS, aparelhos, estilos: ESTILOS, sempre: { aparelhos } })) {
      if (estilo !== lembrado) await lembrar(amb.api, estilo);
      lembrado = estilo;
      await naAgenda(navegador, amb, estilo, modo, aparelho === 'celular', conferir);
      if (aparelho === 'computador') await naRevisao(navegador, amb, estilo, modo, conferir);
    }
  } catch (e) {
    conferir(false, e instanceof Error ? e.stack ?? e.message : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
  }
  if (CAPTURAS) require('node:fs').writeFileSync(join(CAPTURAS, `${PREFIXO}-medidas.json`), JSON.stringify(medidas, null, 1));
  process.exit(falhou ? 1 : 0);
}

if (require.main === module) void principal();
