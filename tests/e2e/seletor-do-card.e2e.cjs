// #459: os seletores do card aberto na mesma peça (o `SeletorFlutuante`, com o `MenuLigar`): o clique no botão que abriu,
// com o seletor aberto, fecha (antes, o mousedown fechava e o clique abria de novo). Confere o da atração (o "⌄" embaixo
// do título) e o "+" das Campanhas, no computador; e o Esc e o clique fora continuam fechando.
// `NODE_PATH=$(npm root -g) npm run e2e:seletor-do-card`. Nomes e dados fictícios.
const assert = require('node:assert/strict');
const { montar, abrir, cardDe, assentou, LIA, CHEFE } = require('./producoes/comum.cjs');

(async () => {
  const c = await montar();
  let falhou = false;
  try {
    const { ctx, p } = await abrir(c.navegador, c.url, { viewport: { width: 1440, height: 900 } }, '#/designer/producoes', { email: LIA });
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    await p.locator('.prod-bloco').first().waitFor();
    if (await sp.count()) await sp.click();
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await festa.click();
    const card = p.getByRole('dialog');
    await card.locator('.cu-area').waitFor();
    await assentou(p);
    const seletores = [
      ['a atração', card.getByRole('button', { name: 'Atração', exact: true }), '.cu-cab-atracao .seletor-atracao'],
      ['as campanhas', card.getByRole('button', { name: 'Ligar a uma campanha' }), '.pa-menu-campanha'],
    ];
    for (const [nome, gatilho, seletor] of seletores) {
      if (!(await gatilho.count())) throw new Error(`${nome}: sem o botão`);
      await gatilho.waitFor();
      await p.waitForFunction((b) => !b.disabled, await gatilho.elementHandle());
      const aberto = card.locator(`${seletor}:not(.saindo)`);
      // abre
      await gatilho.click();
      await aberto.waitFor();
      assert.equal(await gatilho.getAttribute('aria-expanded'), 'true', `${nome}: aberto`);
      // o mesmo botão de novo: fecha (e não abre de novo)
      await gatilho.click();
      await card.locator(seletor).waitFor({ state: 'detached', timeout: 3000 });
      await p.waitForTimeout(300);
      assert.equal(await card.locator(seletor).count(), 0, `${nome}: o segundo clique no botão fecha`);
      assert.equal(await gatilho.getAttribute('aria-expanded'), 'false', `${nome}: fechado`);
      // abre de novo; o clique fora fecha
      await gatilho.click();
      await aberto.waitFor();
      await card.locator('#pa-rotulo-campanhas').click();
      await card.locator(seletor).waitFor({ state: 'detached', timeout: 3000 });
      // e o Esc fecha o seletor (o card fica)
      await gatilho.click();
      await aberto.waitFor();
      await p.keyboard.press('Escape');
      await card.locator(seletor).waitFor({ state: 'detached', timeout: 3000 });
      assert.equal(await card.count(), 1, `${nome}: o Esc fecha o seletor, não o card`);
      console.log(`ok ${nome}`);
    }
    // #509: o balão de escolha (BalaoDeEscolha, no corpo da página): o Status ⌄ e o "+" do designer. O 2º clique no mesmo
    // botão fecha (antes, o pointerdown fechava e o clique abria de novo); o teclado (Enter, espaço, Esc) segue igual.
    const baloes = [
      ['o Status', card.locator('.cu-status')],
      ['o "+" do designer', card.locator('.cu-mais[aria-label="Atribuir um designer"]')],
    ];
    const balao = p.locator('.cfg-escolher');
    for (const [nome, gatilho] of baloes) {
      if (!(await gatilho.count())) throw new Error(`${nome}: sem o botão`);
      await gatilho.scrollIntoViewIfNeeded();
      await gatilho.click();
      await balao.waitFor();
      assert.equal(await gatilho.getAttribute('aria-expanded'), 'true', `${nome}: aberto`);
      await gatilho.click();
      await balao.waitFor({ state: 'detached', timeout: 3000 });
      await p.waitForTimeout(400);
      assert.equal(await balao.count(), 0, `${nome}: o segundo clique no botão fecha, não reabre`);
      assert.equal(await gatilho.getAttribute('aria-expanded'), 'false', `${nome}: fechado`);
      // pelo teclado: Enter abre, espaço fecha; o Esc fecha e o foco volta ao botão
      await gatilho.focus();
      await p.keyboard.press('Enter');
      await balao.waitFor();
      await gatilho.focus();
      await p.keyboard.press('Space');
      await balao.waitFor({ state: 'detached', timeout: 3000 });
      await gatilho.focus();
      await p.keyboard.press('Enter');
      await balao.waitFor();
      await p.keyboard.press('Escape');
      await balao.waitFor({ state: 'detached', timeout: 3000 });
      assert.equal(await card.count(), 1, `${nome}: o Esc fecha o balão, não o card`);
      await p.waitForTimeout(200);
      assert.equal(await gatilho.evaluate((b) => b === document.activeElement), true, `${nome}: o Esc devolve o foco ao botão`);
      console.log(`ok ${nome}`);
    }
    await ctx.close();
    // #509: a EscolhaNoBalao (a pílula com a setinha), na Vitrine: o segundo clique na pílula fecha
    {
      const v = await abrir(c.navegador, c.url, { viewport: { width: 1440, height: 900 } }, '#/vitrine', { email: CHEFE });
      await v.p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
      const pilula = v.p.locator('#peca-EscolhaNoBalao .escolha-no-balao:not(:disabled)').first();
      const lista = v.p.locator('.escolha-no-balao-lista');
      await pilula.scrollIntoViewIfNeeded();
      await pilula.click();
      await lista.waitFor();
      await pilula.click();
      await lista.waitFor({ state: 'detached', timeout: 3000 });
      await v.p.waitForTimeout(400);
      assert.equal(await lista.count(), 0, 'a EscolhaNoBalao: o segundo clique na pílula fecha, não reabre');
      await v.ctx.close();
      console.log('ok a EscolhaNoBalao');
    }
    // #509: no celular, o Status aberto pelo "…" fecha com o clique no "…"
    {
      const m = await abrir(c.navegador, c.url, { viewport: { width: 390, height: 800 } }, '#/designer/producoes', { email: LIA });
      await m.p.locator('.prod-bloco').first().waitFor();
      const sp = m.p.locator('.prod-bloco.recolhido[data-praca="SP"]');
      if (await sp.count()) await sp.click();
      await cardDe(m.p, 'Festa na Praça').locator('.prod-claquete').click();
      const cel = m.p.getByRole('dialog');
      await cel.locator('.cu-area').waitFor();
      await assentou(m.p);
      const mais = cel.locator('.cu-mais-acoes');
      await mais.click();
      await m.p.getByRole('menuitem', { name: 'Status' }).click();
      await m.p.locator('.cfg-escolher').waitFor();
      await mais.click();
      await m.p.locator('.cfg-escolher').waitFor({ state: 'detached', timeout: 3000 });
      await m.p.waitForTimeout(400);
      assert.equal(await m.p.locator('.cfg-escolher').count(), 0, 'celular: o clique no "…" fecha o Status');
      await m.ctx.close();
      console.log('ok o Status pelo "…" no celular');
    }
  } catch (e) { falhou = true; console.error(e); } finally { await c.descer(); }
  process.exit(falhou ? 1 : 0);
})();
