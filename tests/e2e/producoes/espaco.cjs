// O espaço na Produzindo e o acabamento.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { COMPUTADOR, LIA, VIDEO, VOCAB, abrir, capturar, cardDe, quieta } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/**
 * #239 no quadro (#520): a coluna fina sai com a pilha; no quadro, toda coluna tem a mesma largura, com e sem card, e o
 * quadro rola de lado dentro dele (a página não). A 1920 px e a 1280 px: as colunas iguais, a vazia com o "nada aqui"
 * dentro dela, a Entregue recolhida só com o topo.
 */
async function produzindoComEspaco(navegador, url, db) {
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%'").run();
  const colunas = (p) =>
    p.locator('.quadro-coluna').evaluateAll((cs) =>
      cs.filter((c) => !c.closest('.saindo')).map((c) => ({ coluna: c.dataset.alvo, cards: Number(c.querySelector('.quadro-coluna-n').textContent), recolhida: c.hasAttribute('data-recolhida'), w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height) })),
    );
  const certas = async (p, onde) => {
    const cs = await colunas(p);
    assert.ok(cs.length > 3, `${onde}: as colunas (${cs.length})`);
    assert.equal(new Set(cs.map((c) => c.w)).size, 1, `${onde}: todas as colunas com a mesma largura, com e sem card (${JSON.stringify(cs)})`);
    for (const c of cs.filter((x) => x.recolhida)) assert.ok(c.h < 80, `${onde}: ${c.coluna}, a recolhida só com o topo (${c.h} px)`);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
    assert.ok(await p.locator('.quadro-grade').evaluate((q) => ['auto', 'scroll'].includes(getComputedStyle(q).overflowX)), `${onde}: o quadro rola de lado dentro dele (com poucas colunas, só se faltar espaço)`);
  };
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    for (const largura of [1920, 1280]) {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 1000 }, colorScheme: tema });
      await p.locator('.quadro-coluna').first().waitFor();
      await quieta(p);
      await certas(p, `${largura} px`);
      await capturar(p, `${largura === 1920 ? 30 : 31}-producoes-${largura}-${nome}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  console.log('ok: #239 no quadro (#520): as colunas com a mesma largura, com e sem card; o quadro rola de lado dentro dele');
}

/** #167: o vídeo do acabamento (VIDEO=pasta): o hover dos cards (só a borda), a área rolando (
    o cabeçalho baixa, a fenda aparece) e voltando, e a janela que alarga (a Produzindo vazia se abre). */
async function filmarOAcabamento(navegador, url, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
  for (const tema of esquemasDaRodada()) {
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: COMPUTADOR, height: 560 }, recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 560 } }, colorScheme: tema });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer/producoes`);
    await p.locator('.prod-card').first().waitFor();
    await p.waitForTimeout(1000);
    for (const c of ['Festa na Praça', 'Show da Noite', 'Novela Sinfonia']) {
      await cardDe(p, c).locator('.prod-atracao, .prod-claquete-texto').first().hover();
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
  ['produzindoComEspaco', (c) => produzindoComEspaco(c.navegador, c.url, c.db)],
  ['filmarOAcabamento', (c) => filmarOAcabamento(c.navegador, c.url, c.api)],
];

module.exports = { passos, funcoes: { produzindoComEspaco, filmarOAcabamento } };
