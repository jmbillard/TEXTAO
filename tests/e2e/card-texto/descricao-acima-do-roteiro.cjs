// Ponta a ponta da Descrição acima do texto do roteiro e da barra do roteiro recolhido (#471), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=descricao-acima-do-roteiro node tests/e2e/card-texto.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a Produção fictícia do linha-do-tempo-sobe ("SUPERCHEF 5/12 SP", com o roteiro ligado, o locutor e o
// selo). No computador, no tablet e no celular, na visão do editor (#459: a Descrição e logo abaixo o Roteiro; no card da
// designer, #501, o Roteiro abre o card e a Descrição abre a coluna das seções, conferido no e2e:texto-no-card):
// 1. com descrição: a Descrição fica logo acima do texto do roteiro, aberto e recolhido; o texto longo quebra dentro da
//    caixa (nada vaza); sem unha;
// 2. recolhido, a barra do texto do roteiro tem a altura de uma linha (nada quebra) e não mostra o nome do arquivo; o
//    selo some antes do locutor quando não cabem;
// 3. sem descrição: nada aparece acima do texto (nenhuma caixa vazia).
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { abrirCard } = require('../chegar.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=descricao-acima-do-roteiro node tests/e2e/card-texto.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';


const ARQUIVO = 'superchef-final.docx';
const DESCRICAO = 'Usar o **logo novo** do programa, na versão clara, e o fundo da cozinha. Asterisco no fim: classificação no pé. Uma palavra comprida para quebrar dentro da caixa: supercalifragilisticoexpialidocioso-da-cozinha-do-programa.';
const { EDU, VOCAB, CLAQUETE, subirComTeable, semear: semearComum } = require('./comum.cjs');

const semear = (s) =>
  semearComum(s, {
    // #508: a V2 do roteiro (a V1 não aparece na barra)
    // a última versão veio de um arquivo: o nome dele não vai na barra recolhida
    versoes: [
      ['O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TELEVISÃO.', `enviado: do arquivo ${ARQUIVO}`],
    ],
    meta: { locutor: 'Rui Voz', selo: 'Verifique a classificação indicativa', versao: 2 },
    descricao: DESCRICAO,
  });





const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['tablet', { width: 834, height: 1112 }],
  ['celular', { width: 390, height: 844 }],
];

async function abrir(nav, s, tamanho) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': EDU } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(EDU), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  await abrirCard(p, { claquete: 'SUPERCHEF' });
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-pe-tempo').waitFor();
  await painel.locator('.cu-texto-caixa, .cu-secao[data-secao="texto"]').first().waitFor();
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
const tocar = async (loc, celular) => (celular ? loc.tap() : loc.click());

/** As caixas da Descrição e do texto do roteiro (a caixa aberta ou a seção recolhida), na tela. */
const geometria = (painel) =>
  painel.evaluate((raiz) => {
    const caixa = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, sw: e.scrollWidth, cw: e.clientWidth };
    };
    const desc = raiz.querySelector('.cu-descricao-destaque');
    const aberto = raiz.querySelector('.cu-texto-caixa');
    const secao = raiz.querySelector('.cu-secao[data-secao="texto"]');
    const recolhida = secao && secao.classList.contains('fechada') ? secao : null;
    const barra = recolhida?.querySelector(':scope > .cu-rotulo');
    // o vizinho de cima do texto, na mesma coluna
    const texto = recolhida ?? (aberto?.closest('.cu-secao[data-secao="texto"]') || aberto);
    const unhas = [desc, ...(desc ? desc.querySelectorAll('*') : [])].filter(Boolean).filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).length;
    const linha = barra ? parseFloat(getComputedStyle(barra.querySelector('h3 button') || barra).lineHeight) || 16 : 0;
    const filhosDaBarra = barra ? [...barra.querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0) : [];
    return {
      desc: caixa(desc),
      descTexto: caixa(desc?.querySelector('.cu-descricao-texto')),
      texto: caixa(texto),
      anterior: texto?.previousElementSibling === desc,
      barra: caixa(barra),
      barraTexto: barra?.textContent ?? '',
      // numa linha só: todas as peças à vista cruzam uma mesma faixa horizontal
      barraLinhas: filhosDaBarra.length && Math.max(...filhosDaBarra.map((r) => r.top)) < Math.min(...filhosDaBarra.map((r) => r.bottom)) ? 1 : 2,
      selo: !!barra?.querySelector('.cu-barra-selo') && getComputedStyle(barra.querySelector('.cu-barra-selo')).display !== 'none',
      locutor: !!barra?.querySelector('.cu-barra-locutor') && getComputedStyle(barra.querySelector('.cu-barra-locutor')).display !== 'none',
      linha,
      unhas,
    };
  });

/** A Descrição logo acima do texto: na mesma coluna, encostada em cima (o vão da margem), sem vazar. */
function conferirAcima(g, nome) {
  assert.ok(g.desc, `${nome}: a Descrição aparece`);
  assert.ok(g.texto, `${nome}: o texto do roteiro aparece`);
  assert.ok(g.anterior, `${nome}: a Descrição é a peça logo antes do texto`);
  assert.ok(g.desc.bottom <= g.texto.top + 1 && g.texto.top - g.desc.bottom < 40, `${nome}: a Descrição logo acima do texto (${JSON.stringify([g.desc, g.texto])})`);
  assert.ok(Math.abs(g.desc.left - g.texto.left) < 2, `${nome}: na mesma coluna do texto`);
  assert.ok(g.descTexto.sw <= g.descTexto.cw + 1, `${nome}: o texto da Descrição quebra dentro da caixa`);
  assert.equal(g.unhas, 0, `${nome}: sem unha`);
}

async function umTamanho(nav, s, [nomeDoTamanho, tamanho]) {
  const nome = nomeDoTamanho;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho);
  // #459: no card do editor, o Roteiro começa recolhido, em todo tamanho, e abre ali mesmo
  const rotuloRecolhido = painel.locator('#cu-rotulo-texto');
  await tocar(rotuloRecolhido, celular);
  await painel.locator('.cu-texto-caixa').waitFor();
  await assentar(p);
  // 1. aberto
  const g1 = await geometria(painel);
  conferirAcima(g1, `${nome} aberto`);
  await capturar(p, `${nome}-aberto`);

  // 2. recolhido: a barra de uma linha, logo abaixo da Descrição
  await tocar(rotuloRecolhido, celular);
  await painel.locator('.cu-secao[data-secao="texto"].fechada').waitFor();
  await assentar(p);
  const g2 = await geometria(painel);
  conferirAcima(g2, `${nome} recolhido`);
  assert.ok(g2.barra, `${nome}: a barra recolhida`);
  assert.equal(g2.barraLinhas, 1, `${nome}: a barra recolhida numa linha só (${g2.barraTexto})`);
  assert.ok(g2.barra.height <= 48, `${nome}: a barra recolhida tem a altura de uma linha (${g2.barra.height}px)`);
  assert.ok(g2.barra.sw <= g2.barra.cw + 1, `${nome}: nada vaza da barra recolhida`);
  assert.ok(!g2.barraTexto.includes(ARQUIVO) && !/\.docx/i.test(g2.barraTexto) && !/do arquivo/i.test(g2.barraTexto), `${nome}: sem o nome do arquivo (${g2.barraTexto})`);
  assert.match(g2.barraTexto, /V\d/, `${nome}: a versão na barra (#508: a do roteiro, V2)`);
  assert.match(g2.barraTexto, /abrir a revisão/, `${nome}: o "abrir a revisão" na barra`);
  // o selo some antes do locutor
  assert.ok(!g2.selo || g2.locutor, `${nome}: o selo some antes do locutor`);
  await capturar(p, `${nome}-recolhido`);
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
  return g2;
}

/** Sem descrição: nada acima do texto, nenhuma caixa vazia. */
async function semDescricao(nav, s, [nome, tamanho]) {
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho);
  assert.equal(await painel.locator('.cu-descricao-destaque').count(), 0, `${nome} sem descrição: nenhuma caixa`);
  const antes = await painel.evaluate((raiz) => {
    const t = raiz.querySelector('.cu-texto-caixa') ?? raiz.querySelector('.cu-secao[data-secao="texto"]');
    return t?.previousElementSibling?.className ?? null;
  });
  assert.equal(antes, null, `${nome} sem descrição: nada acima do texto`);
  await capturar(p, `${nome}-sem-descricao`);
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
}

async function principal() {
  const s = await subirComTeable();
  await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const t of TAMANHOS) await umTamanho(nav, s, t);
    s.db.prepare("UPDATE producoes SET descricao = '' WHERE claquete = ?").run(CLAQUETE);
    for (const t of TAMANHOS) await semDescricao(nav, s, t);
    console.log('ok: a Descrição logo acima do texto do roteiro, aberto e recolhido; a barra recolhida numa linha, sem o nome do arquivo; sem descrição, nada (computador, tablet e celular)');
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
