// Ponta a ponta dos pontos, do minimapa e das páginas da folha de escrita (#460), rodado à parte do vitest:
// `PARTE=pontos-e-mapa npm run e2e:escrita`.
//
// A Marina abre um roteiro longo (fictício) no computador, no claro e no escuro. A folha leva os pontos finos (não as
// fibras) e cada linha de texto cai numa fileira, no texto corrido, nas colunas e nas páginas A4; sem a textura do
// papel, a folha fica lisa. O minimapa fica fora da folha, à esquerda, cobre a folha inteira (do título ao fim) e a
// janela segue a rolagem no quadro seguinte, sem transição. O "···" tem a linha "Folha" com Páginas | Contínua: começa
// em Contínua, as páginas valem só no texto corrido e a escolha fica guardada. Abaixo de 1360 px o minimapa sai; no
// celular, nem minimapa nem páginas. Impressa, a página não leva borda nem sombra.
//
// Nomes e textos fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=pontos-e-mapa npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { LIA, MARINA, subirEscrita } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
const ID = 'pontos-e-mapa-1';
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const P = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
/** O roteiro longo, fictício: a imagem, a locução, a sonora, a locação, a arte e a trilha, de várias famílias de letra. */
const DOC = {
  type: 'doc',
  content: [
    P('locacao', 'Galpão da final'),
    P('edicao', '00:02 Abre no fogo acendendo'),
    P('locucao', 'Neste sábado, a brasa decide quem leva o título da temporada.'),
    P('sonora', '03:00 Dona Zélia: Aqui ninguém leva carne crua pra casa, não.'),
    P('arte', 'DESAFIO DA BRASA'),
    P('trilha', 'Batida da casa entrando junto com o fogo'),
    ...Array.from({ length: 24 }, (_, i) => [
      P('edicao', `0${i % 9}:1${i % 6} Imagem ${i + 1} da festa`),
      P('locucao', `Cena ${i + 1}: a festa segue na praça com a banda e o público cantando junto até o fim da noite.`),
    ]).flat(),
    P('locacao', 'Bancada dos jurados'),
    P('locucao', 'E a final tem jurado novo na bancada.'),
  ],
};

/**
 * Os trechos fora da grade dos pontos: a linha de base da primeira linha (no meio entre duas fileiras) e o começo do texto de cada trecho, medidos
 * pela métrica da fonte, contra a fase da grade da folha (ou da página A4 em que o trecho cai). Mais de 1 px conta.
 */
const foraDaGrade = (p, folha) =>
  p.evaluate((sel) => {
    const c = document.createElement('canvas').getContext('2d');
    const f = document.querySelector(sel);
    const paginas = [...f.querySelectorAll('.folhas-a4-fundo .folha-a4')];
    const passo = parseFloat(getComputedStyle(f).getPropertyValue('--entrelinha'));
    const fora = [];
    for (const t of f.querySelectorAll(':is(.texto-escrita, .ProseMirror.texto) > p')) {
      if (!t.offsetHeight || !t.textContent.trim()) continue;
      const s = getComputedStyle(t);
      c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const m = c.measureText('Hg');
      const r = t.getBoundingClientRect();
      const y = r.top + parseFloat(s.paddingTop) + (parseFloat(s.lineHeight) - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      const x = r.left + parseFloat(s.paddingLeft);
      const papel = paginas.find((pg) => r.top >= pg.getBoundingClientRect().top - 1 && r.top < pg.getBoundingClientRect().bottom) ?? f;
      const q = papel.getBoundingClientRect();
      const resto = (v) => Math.min(((v % passo) + passo) % passo, passo - (((v % passo) + passo) % passo));
      const dx = resto(x - q.left - parseFloat(papel.style.getPropertyValue('--pontos-x0')));
      // a linha no meio entre duas fileiras (19/12/2026): a fileira no alto da linha, a linha de base a --pontos-base dela
      const dy = resto(y - q.top - parseFloat(papel.style.getPropertyValue('--pontos-y0')) - parseFloat(papel.style.getPropertyValue('--pontos-base')));
      if (!(dx <= 1 && dy <= 1)) fora.push(`${t.dataset.tipo || t.className}: "${t.textContent.slice(0, 20)}" (${dx.toFixed(1)}, ${dy.toFixed(1)})`);
    }
    return fora;
  }, folha);

/**
 * A janela do minimapa segue a rolagem no quadro seguinte (#460): rola de uma vez e, dois quadros depois (o da rolagem
 * e o da pintura), confere o lugar da janela contra o trecho à vista, sem transição.
 */
const janelaNoQuadro = (p, corpo) =>
  p.evaluate(async (sel) => {
    const janela = document.querySelector('.minimapa-roteiro-janela');
    const mapa = document.querySelector('.minimapa-roteiro-dentro');
    const texto = document.querySelector(sel);
    const transicao = getComputedStyle(janela).transitionDuration;
    const desvios = [];
    for (const y of [700, 1900, 1100]) {
      scrollTo(0, y);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const r = texto.getBoundingClientRect();
      const inicio = document.querySelector('.pagina .topo')?.getBoundingClientRect().bottom ?? 0;
      const ini = Math.min(1, Math.max(0, (inicio - r.top) / r.height));
      const m = mapa.getBoundingClientRect();
      desvios.push(Math.abs(janela.getBoundingClientRect().top - (m.top + ini * m.height)));
    }
    return { transicao, desvio: Math.max(...desvios) };
  }, corpo);

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

async function abrir(navegador, url, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${ID}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  // o roteiro longo, escrito de uma vez pelo editor (a sala guarda)
  await p.evaluate((d) => {
    const ed = document.querySelector('.folha-escrita .ProseMirror').editor;
    if (ed.state.doc.childCount < 10) ed.commands.setContent(d);
  }, DOC);
  await p.waitForFunction(() => document.querySelectorAll('.folha-escrita .texto-escrita > p').length > 40);
  // a folha chega deslizando: a medida da grade vale depois da animação
  await p.waitForTimeout(900);
  return { ctx, p, erros };
}

const fundo = (p) => p.locator('.folha-escrita').evaluate((e) => getComputedStyle(e).backgroundImage);
const abrirOMenu = async (p) => {
  await p.locator('.escrita-menu .mais-acoes').click();
  await p.locator('.escrita-menu .menu').waitFor();
};
const fecharOMenu = (p) => p.keyboard.press('Escape');

async function noComputador(navegador, url, tema) {
  const sufixo = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
  // os pontos, não as fibras, e cada linha numa fileira
  const f = await fundo(p);
  assert.ok(/radial-gradient/.test(f) && !/url\(/.test(f), `${sufixo}: a folha com os pontos, sem as fibras (${f})`);
  assert.deepEqual(await foraDaGrade(p, '.folha-escrita'), [], `${sufixo}: no texto corrido, cada linha numa fileira de pontos`);
  await capturar(p, `pontos-texto-${sufixo}`);

  // o minimapa: fora da folha, à esquerda, cobrindo a folha inteira
  const [mapa, trilho, folha] = await Promise.all([p.locator('.minimapa-roteiro').boundingBox(), p.locator('.minimapa-trilho').boundingBox(), p.locator('.folha-escrita').boundingBox()]);
  assert.ok(Math.abs(folha.x - (mapa.x + mapa.width) - 24) <= 1.5 && mapa.x >= 0, `${sufixo}: o minimapa à esquerda da folha, fora dela (${JSON.stringify({ mapa, folha })})`);
  assert.ok(Math.abs(trilho.y - folha.y) <= 1.5 && Math.abs(trilho.height - folha.height) <= 2, `${sufixo}: o minimapa cobre a folha inteira (${JSON.stringify({ trilho, folha })})`);
  const quadro = await janelaNoQuadro(p, '.folha-escrita');
  assert.equal(quadro.transicao, '0s', `${sufixo}: a janela do minimapa sem transição`);
  assert.ok(quadro.desvio <= 1.5, `${sufixo}: a janela segue a rolagem no quadro seguinte (desvio de ${quadro.desvio.toFixed(1)} px)`);
  const presa = await p.locator('.minimapa-roteiro').boundingBox();
  assert.ok(presa.y >= 0 && presa.y < 120, `${sufixo}: o minimapa preso embaixo do topo ao rolar (${presa.y})`);
  await capturar(p, `minimapa-rolado-${sufixo}`);
  await p.evaluate(() => scrollTo(0, 0));

  // as colunas: cada coluna num ponto, cada linha numa fileira
  await p.locator('.escrita-ver-seletor button[data-ver="colunas"]').click();
  await p.waitForFunction(() => document.querySelector('.texto-escrita')?.getAttribute('data-visao') === 'colunas');
  await p.waitForTimeout(700);
  assert.deepEqual(await foraDaGrade(p, '.folha-escrita'), [], `${sufixo}: nas colunas, cada linha numa fileira de pontos`);
  // nas colunas, a folha também escolhe Páginas | Contínua (19/12/2026), sem a nota de antes
  await abrirOMenu(p);
  assert.equal(await p.locator('.folha-no-menu .folha-do-texto').count(), 1, `${sufixo}: nas colunas, o menu tem a escolha da folha`);
  assert.equal(await p.locator('.folha-no-menu-nota').count(), 0, `${sufixo}: nas colunas, sem a nota de folha contínua`);
  await fecharOMenu(p);
  await p.locator('.escrita-ver-seletor button[data-ver="texto"]').click();
  await p.waitForFunction(() => document.querySelector('.texto-escrita')?.getAttribute('data-visao') !== 'colunas');

  // a vista Folha (o documento) sem pontos, e o minimapa sai
  await p.locator('.escrita-ver-seletor button[data-ver="folha"]').click();
  await p.waitForSelector('.folha-escrita.modo-folha');
  await p.waitForTimeout(500);
  assert.ok(!/radial-gradient/.test(await fundo(p)), `${sufixo}: na vista Folha, sem pontos`);
  assert.equal(await p.locator('.minimapa-trilho.fora').count(), 1, `${sufixo}: na vista Folha, o minimapa sai`);
  await p.locator('.sair-da-folha button.botao').click();
  await p.waitForSelector('.folha-escrita:not(.modo-folha)');

  // Páginas | Contínua no "···": começa em Contínua; Páginas põe as páginas, com os pontos alinhados em cada uma
  await abrirOMenu(p);
  const linha = p.locator('.folha-no-menu');
  assert.equal((await linha.locator('[aria-checked="true"]').innerText()).trim(), 'Contínua', `${sufixo}: a folha começa em Contínua`);
  await capturar(p, `menu-da-folha-${sufixo}`);
  await linha.getByRole('radio', { name: 'Páginas' }).click();
  await fecharOMenu(p);
  await p.waitForFunction(() => document.querySelectorAll('.folha-escrita .folhas-a4-fundo .folha-a4').length > 1);
  await p.waitForTimeout(900);
  assert.deepEqual(await foraDaGrade(p, '.folha-escrita'), [], `${sufixo}: nas páginas, cada linha numa fileira de pontos da página dela`);
  const pagina = await p.locator('.folha-escrita .folha-a4').first().evaluate((e) => getComputedStyle(e).backgroundImage);
  assert.ok(/radial-gradient/.test(pagina), `${sufixo}: cada página com os pontos`);
  await capturar(p, `paginas-${sufixo}`);
  // impressa, a página não leva borda nem sombra
  await p.emulateMedia({ media: 'print' });
  const impressa = await p.locator('.folha-escrita .folha-a4').first().evaluate((e) => ({ borda: getComputedStyle(e).borderTopWidth, sombra: getComputedStyle(e).boxShadow }));
  assert.deepEqual(impressa, { borda: '0px', sombra: 'none' }, `${sufixo}: a página impressa sem borda nem sombra`);
  await p.emulateMedia({ media: 'screen' });
  // a escolha fica guardada
  await p.reload();
  await p.waitForSelector('.folha-escrita:not(.chegando)');
  await p.waitForFunction(() => document.querySelectorAll('.folha-escrita .folhas-a4-fundo .folha-a4').length > 1, null, { timeout: 10000 });
  await abrirOMenu(p);
  await p.locator('.folha-no-menu').getByRole('radio', { name: 'Contínua' }).click();
  await fecharOMenu(p);
  await p.waitForFunction(() => !document.querySelector('.folha-escrita .folhas-a4-fundo'));
  assert.deepEqual(erros, [], `${sufixo}: sem erro na página`);
  await ctx.close();
}

async function semTextura(navegador, url, api) {
  const como = (caminho, init = {}) => fetch(`${api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': MARINA } });
  assert.ok((await como('/eu/preferencias', { method: 'PUT', body: JSON.stringify({ 'papel.textura': 'sem' }) })).ok);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } });
  await p.waitForFunction(() => document.documentElement.getAttribute('data-textura') === 'sem');
  assert.ok(!/radial-gradient|url\(/.test(await fundo(p)), 'sem a textura do papel, a folha fica lisa');
  await capturar(p, 'sem-textura-claro');
  assert.deepEqual(erros, [], 'sem a textura: sem erro na página');
  await ctx.close();
  assert.ok((await como('/eu/preferencias', { method: 'PUT', body: JSON.stringify({ 'papel.textura': 'com' }) })).ok);
}

async function semMapa(navegador, url) {
  // abaixo de 1360 px, o minimapa sai; a escolha das páginas continua no "···" (a partir de 1280)
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1280, height: 800 } });
    assert.equal(await p.locator('.minimapa-roteiro').isVisible(), false, '1280: sem o minimapa');
    await abrirOMenu(p);
    assert.equal(await p.locator('.folha-no-menu').count(), 1, '1280: o "···" com a linha da folha');
    await fecharOMenu(p);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '1280: nada rola para o lado');
    assert.deepEqual(erros, [], '1280: sem erro na página');
    await ctx.close();
  }
  // no celular, nem minimapa nem páginas, e os pontos na grade
  const { devices } = require('playwright');
  const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'] });
  assert.equal(await p.locator('.minimapa-trilho').count(), 0, 'celular: sem o minimapa');
  assert.equal(await p.locator('.folha-no-menu').count(), 0, 'celular: sem a escolha das páginas');
  assert.deepEqual(await foraDaGrade(p, '.folha-escrita'), [], 'celular: cada linha numa fileira de pontos');
  await capturar(p, 'pontos-celular-claro');
  assert.deepEqual(erros, [], 'celular: sem erro na página');
  await ctx.close();
}

async function principal() {
  const { chromium } = require('playwright');
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Desafio da Brasa, a final' }) })).status, 201);
  const navegador = await chromium.launch();
  try {
    for (const tema of esquemasDaRodada()) await noComputador(navegador, s.url, tema);
    await semTextura(navegador, s.url, s.api);
    await semMapa(navegador, s.url);
    console.log('ok: os pontos na grade do texto, o minimapa fora da folha seguindo a rolagem e as páginas no "···"');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal, foraDaGrade, janelaNoQuadro };
