// O espaço na Produzindo e o acabamento.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { COMPUTADOR, LIA, VIDEO, VOCAB, abrir, capturar, cardDe, quieta } = require('./comum.cjs');

/**
 * #239: toda coluna vazia fica fina, com e sem espaço (antes, #167, só a Produzindo e só quando faltava largura): a 1920 px
 * com duas praças abertas e a 1280 px com três, a coluna sem card é estreita, com o nome na vertical e o zero, sem o
 * "nada aqui"; a com card, larga. A troca desliza (a mesma lista de larguras do #159).
 */
async function produzindoComEspaco(navegador, url, db, api) {
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%'").run();
  const preferir = (recolhidos) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': recolhidos, 'producoes.ordem': [] }) });
  const colunas = (p) =>
    p.locator('.prod-bloco:not(.recolhido) .prod-coluna').evaluateAll((cs) => cs.map((c) => ({ coluna: `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`, cards: Number(c.querySelector('h3 .prod-conta').textContent), fina: c.classList.contains('fina'), w: c.getBoundingClientRect().width, nada: c.querySelector('.prod-nada') ? getComputedStyle(c.querySelector('.prod-nada')).display : 'none' })));
  const certas = async (p, onde) => {
    for (const c of await colunas(p)) assert.ok(c.cards ? !c.fina && c.w > 150 : c.fina && c.w < 50 && c.nada === 'none', `${onde}: ${c.coluna}, a vazia fina e a com card larga (${JSON.stringify(c)})`);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    await preferir(['G5', 'IN']);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    await certas(p, '1920 px, duas praças');
    await capturar(p, `30-producoes-1920-duas-pracas-${nome}`);
    await ctx.close();
    assert.deepEqual(erros, []);
    await preferir(['IN']);
    const tres = await abrir(navegador, url, { viewport: { width: 1280, height: 1000 }, colorScheme: tema });
    await tres.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(tres.p);
    await tres.p.locator('.prod-bloco[data-praca="SP"].recolhido').click().catch(() => {});
    await tres.p.waitForFunction(() => !document.querySelector('.prod-bloco[data-praca="SP"]').classList.contains('recolhido'));
    await quieta(tres.p);
    await certas(tres.p, '1280 px, três praças');
    await capturar(tres.p, `31-producoes-1280-tres-pracas-${nome}`);
    assert.deepEqual(tres.erros, []);
    await tres.ctx.close();
  }
  await preferir([]);
  console.log('ok: #239: toda coluna vazia fica fina (com o nome na vertical, sem o "nada aqui"), com e sem espaço');
}

/** #167: o vídeo do acabamento (VIDEO=pasta): o hover dos cards (só a borda), a área rolando (
    o cabeçalho baixa, a fenda aparece) e voltando, e a janela que alarga (a Produzindo vazia se abre). */
async function filmarOAcabamento(navegador, url, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
  for (const tema of ['light', 'dark']) {
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: COMPUTADOR, height: 560 }, recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 560 } }, colorScheme: tema });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer/producoes`);
    await p.locator('.prod-card').first().waitFor();
    await p.waitForTimeout(1000);
    for (const c of ['Festa na Praça', 'Show da Noite', 'Novela Sinfonia']) {
      await cardDe(p, c).locator('.prod-atracao, .prod-leve-atracao').first().hover();
      await p.waitForTimeout(500);
    }
    await p.mouse.move(700, 300);
    for (let y = 0; y <= 360; y += 20) {
      await p.mouse.wheel(0, 20);
      await p.waitForTimeout(40);
    }
    await p.waitForTimeout(900);
    for (let y = 0; y <= 380; y += 20) {
      await p.mouse.wheel(0, -20);
      await p.waitForTimeout(40);
    }
    await p.waitForTimeout(900);
    await p.setViewportSize({ width: COMPUTADOR, height: 560 });
    const video = p.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, `acabamento-${tema === 'dark' ? 'escuro' : 'claro'}.webm`));
  }
  console.log(`ok: o vídeo do acabamento em ${VIDEO}`);
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['produzindoComEspaco', (c) => produzindoComEspaco(c.navegador, c.url, c.db, c.api)],
  ['filmarOAcabamento', (c) => filmarOAcabamento(c.navegador, c.url, c.api)],
];

module.exports = { passos, funcoes: { produzindoComEspaco, filmarOAcabamento } };
