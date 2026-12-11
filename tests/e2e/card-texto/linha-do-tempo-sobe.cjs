// Ponta a ponta da linha do tempo que sobe do pé do card aberto (#465, a `CaixaQueSobe`; aprovada no protótipo do
// #459), rodado à parte do vitest: `NODE_PATH=$(npm root -g) PARTE=linha-do-tempo-sobe node tests/e2e/card-texto.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a mesma Produção fictícia do texto-no-card ("SUPERCHEF 5/12 SP", com o roteiro ligado e os eventos).
// No computador, no tablet e no celular, no claro e no escuro, na visão da designer:
// 1. recolhida, a linha do tempo é só o rótulo e a última ação no pé; a caixa não aparece;
// 2. aberta, sobe do pé por cima do corpo do card, sem empurrar nada (o texto e as seções ficam onde estavam), entre o
//    alto do corpo e o pé; os grupos rolam por dentro, longe dos cantos; sem unha;
// 3. fecha no mesmo rótulo, no clique fora e no Esc, em camadas: o primeiro Esc fecha a caixa e o card fica; o segundo
//    fecha o card.
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { abrirCard } = require('../chegar.cjs');
const { temasDaRodada } = require('../variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=linha-do-tempo-sobe node tests/e2e/card-texto.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';


const { LIA, VOCAB, subirComTeable, semear: semearComum } = require('./comum.cjs');

const semear = (s) =>
  semearComum(s, {
    versoes: [
      ['O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TELEVISÃO.', 'exportou'],
    ],
    meta: {},
  });




const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['tablet', { width: 834, height: 1112 }],
  ['celular', { width: 390, height: 844 }],
];

async function abrir(nav, s, { tamanho, tema }) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, colorScheme: tema === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  await abrirCard(p, { claquete: 'SUPERCHEF' });
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-pe-tempo').waitFor();
  await assentar(p);
  return { ctx, p, painel, erros };
}
/** Espera as animações e transições do card acabarem. */
const assentar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(200);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const aberta = (painel) => painel.locator('.caixa-que-sobe').evaluate((e) => e.classList.contains('aberta') && getComputedStyle(e).visibility === 'visible');
/** Onde estão as peças do corpo (o texto, as seções, a rolagem do celular): abrir a linha do tempo não pode mexer nelas. */
const pecas = (painel) => painel.evaluate((raiz) => ['.cu-texto-caixa', '.cu-lado-rola', '.cu-rola'].map((c) => raiz.querySelector(c)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
const rotulo = (painel) => painel.locator('#cu-rotulo-tempo');
const tocar = async (p, loc, celular) => (celular ? loc.tap() : loc.click());

async function umTamanho(nav, s, [nomeDoTamanho, tamanho], tema) {
  const nome = `${nomeDoTamanho}-${tema}`;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, { tamanho, tema });
  // 1. recolhida: só o rótulo e a última ação no pé
  assert.equal(await aberta(painel), false, `${nome}: recolhida de início`);
  assert.equal(await rotulo(painel).getAttribute('aria-expanded'), 'false');
  await capturar(p, `${nome}-recolhida`);
  const antes = await pecas(painel);

  // 2. aberta: sobe do pé, por cima, sem empurrar
  await tocar(p, rotulo(painel), celular);
  await painel.locator('.caixa-que-sobe.aberta .lt-item').first().waitFor();
  await assentar(p);
  assert.equal(await aberta(painel), true, `${nome}: abriu`);
  assert.deepEqual(await pecas(painel), antes, `${nome}: o corpo não se mexe ao abrir`);
  const geo = await painel.evaluate((raiz) => {
    const r = (c) => raiz.querySelector(c).getBoundingClientRect();
    const caixa = r('.caixa-que-sobe'), cartao = r('.caixa-que-sobe-cartao'), corpo = r('.cu-corpo-do-card'), pe = r('.cu-pe'), rola = r('.caixa-que-sobe .lt-rola');
    const meio = document.elementFromPoint(caixa.left + caixa.width / 2, caixa.top + Math.min(40, caixa.height / 2));
    const st = getComputedStyle(raiz.querySelector('.caixa-que-sobe-cartao'));
    return { caixa: [caixa.top, caixa.bottom, caixa.left, caixa.right], cartao: [cartao.top, cartao.bottom, cartao.left, cartao.right], corpo: [corpo.top, corpo.bottom], pe: pe.top, rola: [rola.top, rola.bottom, rola.left, rola.right], raio: parseFloat(st.borderTopLeftRadius), porCima: !!meio?.closest('.caixa-que-sobe'), overflow: st.overflow };
  });
  assert.ok(geo.caixa[1] <= geo.pe + 1 && geo.caixa[0] >= geo.corpo[0] - 1, `${nome}: entre o alto do corpo e o pé (${JSON.stringify(geo)})`);
  assert.ok(geo.porCima, `${nome}: por cima do corpo`);
  assert.ok(geo.overflow === 'hidden' && geo.rola[0] >= geo.cartao[0] && geo.rola[1] <= geo.cartao[1] - geo.raio / 3 && geo.rola[3] <= geo.cartao[3] - 1, `${nome}: a rolagem dentro do raio (${JSON.stringify(geo)})`);
  const unhas = await painel.locator('.caixa-que-sobe').evaluate((raiz) => [raiz, ...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
  assert.deepEqual(unhas, [], `${nome}: sem unha`);
  await capturar(p, `${nome}-aberta`);

  // 3. fecha: no mesmo rótulo
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o rótulo fecha`);
  // no clique fora (no título do card)
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  await tocar(p, painel.locator('.cu-cabeca h2').first(), celular);
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o clique fora fecha`);
  assert.ok(await painel.isVisible(), `${nome}: o card fica`);
  // o Esc, em camadas
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  await p.keyboard.press('Escape');
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o primeiro Esc fecha a linha do tempo`);
  assert.ok(await painel.isVisible(), `${nome}: o primeiro Esc não fecha o card`);
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'cu-rotulo-tempo', `${nome}: o foco volta ao rótulo`);
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
}

async function principal() {
  const s = await subirComTeable();
  await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const t of TAMANHOS) for (const tema of temasDaRodada()) await umTamanho(nav, s, t, tema);
    console.log('ok: a linha do tempo sobe do pé por cima do card, sem empurrar; rola por dentro; fecha no rótulo, fora e no Esc em camadas (computador, tablet e celular; claro e escuro)');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
module.exports = { rodar: principal };
