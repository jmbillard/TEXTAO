// #466: no computador, a conversa do card v2 começa e termina onde o card começa e termina (±1 px), com a lista rolando
// por dentro e o campo de comentar no pé. Claro e escuro. `NODE_PATH=$(npm root -g) PARTE=conversa-no-card npm run e2e:conversa`
// #459: na janela estreita do computador (o corte do tablet, 601 a 1100 px), a conversa é a gaveta no formato da linha do
// tempo: dentro do card, presa no topo, com os mesmos recuos de lado da gaveta da linha do tempo; o card não sai do lugar.
// Com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, assentou, comLinhaDoTempo, LIA } = require('../producoes/comum.cjs');
const { abrirCard } = require('../chegar.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');
const CAPTURAS = process.env.CAPTURAS || '';

async function principal() {
  const c = await montar();
  comLinhaDoTempo(c.db);
  let falhou = false;
  try {
    for (const [tela, viewport] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]])
    for (const esquema of esquemasDaRodada()) {
      const { ctx, p } = await abrir(c.navegador, c.url, { viewport, colorScheme: esquema }, 'producoes', { email: LIA });
      await abrirCard(p, { claquete: 'Festa na Praça' });
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await p.locator('.cu-conversa').click();
      await p.locator('.conversa-do-card').waitFor();
      await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
      await assentou(p);
      const m = await p.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const card = r('.card-aberto'), conv = r('.conversa-do-card'), lista = r('.conversa-lista'), pe = r('.conversa-pe');
        return { cardTop: card.top, cardBottom: card.bottom, top: conv.top, bottom: conv.bottom, listaDentro: lista.top >= conv.top && lista.bottom <= conv.bottom + 0.5, peNoPe: Math.abs(pe.bottom - conv.bottom) <= 1, vh: innerHeight };
      });
      if (tela === 'computador') {
        assert.ok(Math.abs(m.top - m.cardTop) <= 1, `${esquema}: topo ${m.top} x card ${m.cardTop}`);
        assert.ok(Math.abs(m.bottom - m.cardBottom) <= 1, `${esquema}: pé ${m.bottom} x card ${m.cardBottom}`);
        assert.ok(m.listaDentro && m.peNoPe, `${esquema}: lista por dentro e campo no pé`);
      }
      // #468: sem a nota "fica só no PROMeiro"; o campo com uma linha e o enviar (só o ícone) à direita, desabilitado vazio
      assert.doesNotMatch(await p.locator('.conversa-do-card').textContent(), /fica só no PROMeiro/);
      const campo = p.locator('.conversa-pe textarea'), enviar = p.locator('.conversa-pe').getByRole('button', { name: 'Comentar' });
      assert.equal(await campo.getAttribute('rows'), '1');
      const alturaVazio = (await campo.boundingBox()).height;
      assert.ok(alturaVazio < 48, `${tela} ${esquema}: o campo vazio tem uma linha (${alturaVazio})`);
      if (tela === 'computador') {
        const centroCampo = await campo.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
        const botao = p.locator('.card-aberto .cu-pe').getByRole('button').first();
        const centroBotao = await botao.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
        assert.ok(Math.abs(centroCampo - centroBotao) <= 2, `${esquema}: centro do campo ${centroCampo} x do botão do pé do card ${centroBotao}`);
      }
      assert.ok(await enviar.isDisabled(), `${tela} ${esquema}: enviar desabilitado com o campo vazio`);
      assert.equal(await enviar.getAttribute('data-dica'), 'Comentar');
      const [bc, be] = await Promise.all([campo.boundingBox(), enviar.boundingBox()]);
      assert.ok(be.x >= bc.x + bc.width - 1, `${tela} ${esquema}: o enviar à direita do campo`);
      await campo.fill('Oi');
      assert.ok(await enviar.isEnabled(), 'com texto, o enviar liga');
      await campo.fill('um\ndois\ntrês');
      assert.ok((await campo.boundingBox()).height > alturaVazio + 30, `${tela} ${esquema}: o campo cresce com 3 linhas`);
      await campo.fill('');
      if (CAPTURAS) { mkdirSync(CAPTURAS, { recursive: true }); await p.screenshot({ path: join(CAPTURAS, `conversa-${tela}-${esquema === 'light' ? 'claro' : 'escuro'}.png`) }); }
      console.log(`ok ${tela} ${esquema}`, JSON.stringify(m));
      await ctx.close();
    }
    // #459: a janela estreita do computador: a gaveta, como a da linha do tempo (não o painel por cima da metade da tela)
    // a linha do tempo sem evento não abre (7a8ee592): a Festa leva um, para a gaveta dela existir
    const agora = new Date().toISOString();
    c.db.prepare("INSERT INTO eventos (id, producao_id, tipo, depois, quem_id, quem_nome, quando, origem, anotado_em) SELECT 'ev-conversa-no-card', id, 'arte-incluida', 'HOJE', ?, 'Lia Moraes', ?, 'PROMeiro', ? FROM producoes WHERE claquete LIKE 'Festa na Praça%'").run(LIA, agora, agora);
    for (const [w, h] of [[900, 800], [700, 800]])
    for (const esquema of esquemasDaRodada()) {
      const nome = `${w}px ${esquema}`;
      const { ctx, p } = await abrir(c.navegador, c.url, { viewport: { width: w, height: h }, colorScheme: esquema }, 'producoes', { email: LIA });
      await abrirCard(p, { claquete: 'Festa na Praça' });
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await assentou(p);
      const antes = await p.locator('.card-aberto').boundingBox();
      // a gaveta da linha do tempo, para comparar
      await p.locator('#cu-rotulo-tempo').click();
      await p.locator('.cu-gaveta.aberta').waitFor();
      await p.waitForTimeout(400);
      const tempo = await p.locator('.cu-tempo-caixa').boundingBox();
      await p.locator('#cu-rotulo-tempo').click();
      await p.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
      await p.locator('.cu-conversa').click();
      const conv = p.locator('.conversa-do-card');
      await conv.waitFor();
      await p.waitForTimeout(400);
      const [caixa, card] = await Promise.all([conv.boundingBox(), p.locator('.card-aberto').boundingBox()]);
      assert.ok(await conv.evaluate((e) => !!e.closest('.card-aberto')), `${nome}: a conversa dentro do card`);
      assert.ok(Math.abs(caixa.x - tempo.x) <= 1 && Math.abs(caixa.width - tempo.width) <= 1, `${nome}: os mesmos recuos de lado da linha do tempo (${JSON.stringify([caixa, tempo])})`);
      assert.ok(Math.abs(caixa.y - (card.y + 8)) <= 1 && caixa.y + caixa.height <= card.y + card.height, `${nome}: presa no topo do card, dentro dele (${JSON.stringify([caixa, card])})`);
      assert.ok(Math.abs(card.x - antes.x) <= 1 && Math.abs(card.width - antes.width) <= 1, `${nome}: o card não sai do lugar`);
      const [raioConv, raioTempo] = await Promise.all([conv.evaluate((e) => getComputedStyle(e).borderRadius), p.locator('.cu-tempo-caixa').evaluate((e) => getComputedStyle(e).borderRadius)]);
      assert.equal(raioConv, raioTempo, `${nome}: o mesmo raio da gaveta da linha do tempo`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado`);
      if (CAPTURAS) { mkdirSync(CAPTURAS, { recursive: true }); await p.screenshot({ path: join(CAPTURAS, `conversa-janela-${w}-${esquema === 'light' ? 'claro' : 'escuro'}.png`) }); }
      // fecha no ×, e o card continua
      await conv.getByRole('button', { name: 'Fechar a conversa' }).click();
      await conv.waitFor({ state: 'detached' });
      console.log(`ok janela estreita ${nome}`);
      await ctx.close();
    }
    // no toque, o nome dos seus comentários na mesma altura dos outros: os botões de 44 px não engordam a linha
    {
      const { ctx, p } = await abrir(c.navegador, c.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'producoes', { email: LIA });
      await abrirCard(p, { claquete: 'Festa na Praça' });
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await p.locator('.cu-conversa').tap();
      const campo = p.locator('.conversa-pe textarea');
      await campo.fill('Recebi.');
      await campo.press('Control+Enter');
      const meu = p.locator('.conversa-lista .comentario-item', { has: p.locator('.conversa-acoes') }).first();
      await meu.waitFor();
      await assentou(p);
      const passo = await meu.evaluate((i) => {
        const meio = (s) => { const r = i.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; };
        return meio('.comentario-papel') - meio('.comentario-quem b');
      });
      assert.ok(passo <= 21, `toque: o nome junto da linha de baixo (${passo} px)`);
      console.log('ok o nome do comentário no toque');
      await ctx.close();
    }
  } catch (e) { falhou = true; console.error(e); } finally { await c.descer(); }
  process.exit(falhou ? 1 : 0);
}

module.exports = { rodar: principal };
