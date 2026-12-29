// #473: o botão de tela cheia do card aberto, ao lado do X. `NODE_PATH=$(npm root -g) npm run e2e:card-tela-cheia`
// 1. o botão fica ao lado do X, com o mesmo tamanho; title e aria-label "Tela cheia" e aria-pressed;
// 2. o clique leva o card a ocupar ~a janela (inset 0, sem raio); o segundo clique volta ao tamanho de antes;
// 3. fechar e reabrir volta ao normal; o Esc continua fechando;
// 4. no celular não há botão; 5. com a conversa aberta em tela cheia, nada vaza (a conversa ao lado do card);
// 6. (#459) na janela estreita (900 e 700 px), a caixa do card nunca passa da janela, quadro a quadro, ao entrar na tela
// cheia nem ao sair dela; com o movimento reduzido, a troca é direta e acaba no lugar certo.
// 7. (#645) no celular, o voltar do aparelho fecha a conversa e depois o card, sem sair da tela nem perder o texto; no
// computador, o voltar do navegador troca de tela, como antes.
// Com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, assentou, comLinhaDoTempo, LIA } = require('./producoes/comum.cjs');
const { abrirCard } = require('./chegar.cjs');
const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });

const abrirOCard = async (c, viewport, opcoes = {}) => {
  const { ctx, p } = await abrir(c.navegador, c.url, { viewport, ...opcoes }, 'producoes', { email: LIA });
  await abrirCard(p, { claquete: 'Festa na Praça' });
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  await assentou(p);
  return { ctx, p };
};
const caixa = (p, s) => p.locator(s).first().boundingBox();
const foto = async (p, nome) => { if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) }); };

/** #645: no celular, o voltar do aparelho fecha um de cada vez (a conversa, a linha do tempo, o card) e fica na tela. */
async function voltarNoCelular(p) {
  const card = p.locator('.card-aberto');
  const reabrir = async () => {
    await abrirCard(p, { claquete: 'Festa na Praça' });
    await p.getByRole('dialog').locator('.cu-area').waitFor();
    await assentou(p);
  };
  const voltar = () => p.evaluate(() => history.back());
  const aqui = () => p.evaluate(() => location.hash);
  const tela = await aqui();
  // a conversa por cima, com um texto por mandar
  await p.locator('.cu-conversa').click();
  const conversa = p.locator('.conversa-do-card');
  await conversa.locator('textarea').last().fill('Texto que ainda não foi');
  await voltar();
  await conversa.waitFor({ state: 'detached' });
  assert.ok(await card.isVisible(), 'o primeiro gesto fecha só a conversa');
  await p.locator('.cu-conversa').click();
  assert.equal(await conversa.locator('textarea').last().inputValue(), 'Texto que ainda não foi', 'o texto por mandar continua lá');
  await conversa.locator('textarea').last().fill('');
  await voltar();
  await conversa.waitFor({ state: 'detached' });
  // a linha do tempo aberta de novo, depois de fechada com o gesto, fecha outra vez sem levar o card
  for (const vez of ['a primeira', 'a segunda', 'a terceira']) {
    await p.locator('#cu-rotulo-tempo').click();
    await p.locator('.caixa-que-sobe.aberta, .cu-gaveta.aberta').first().waitFor();
    await assentou(p);
    await voltar();
    await p.waitForFunction(() => !document.querySelector('.caixa-que-sobe.aberta, .cu-gaveta.aberta'));
    await p.waitForTimeout(300);
    assert.ok(await card.isVisible(), `${vez} vez: o gesto fecha só a linha do tempo`);
  }
  await voltar();
  await card.waitFor({ state: 'detached' });
  assert.equal(await aqui(), tela, 'o gesto seguinte fecha o card e fica na tela');
  // avançar depois de fechar não abre nada
  await p.evaluate(() => history.forward());
  await p.waitForTimeout(400);
  assert.equal(await card.count(), 0);
  assert.equal(await aqui(), tela);
  // fechado pelo ×, nada sobra: o gesto sai da tela
  await reabrir();
  await p.locator('.card-aberto .card-aberto-fechar').first().click();
  await card.waitFor({ state: 'detached' });
  await p.waitForFunction(() => !history.state?.marcaDoCard);
  // recarregar com o card aberto: a página abre sem ele, e o endereço é o da tela
  await reabrir();
  await p.reload();
  await p.waitForFunction(() => !history.state?.marcaDoCard);
  assert.equal(await card.count(), 0);
  assert.equal(await aqui(), tela);
  // girado, o aparelho é o mesmo
  await p.setViewportSize({ width: 844, height: 390 });
  await reabrir();
  await voltar();
  await card.waitFor({ state: 'detached' });
  assert.equal(await aqui(), tela, 'deitado, o gesto também só fecha o card');
  await p.setViewportSize({ width: 390, height: 844 });
  // de outra tela, sem card: o gesto sai como sempre
  await p.evaluate(() => (location.hash = '#/campanhas'));
  await p.waitForFunction(() => location.hash === '#/campanhas');
  await voltar();
  await p.waitForFunction((h) => location.hash === h, tela);
  console.log('ok o voltar no celular');
}

/** #645: no computador, o voltar do navegador troca de tela, como antes. */
async function voltarNoComputador(p) {
  const antes = await p.evaluate(() => history.length);
  await p.evaluate(() => (location.hash = '#/campanhas'));
  await p.waitForFunction(() => location.hash === '#/campanhas');
  await p.evaluate(() => (location.hash = '#/designer/producoes'));
  await abrirCard(p, { claquete: 'Festa na Praça' });
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  assert.equal(await p.evaluate(() => history.length), antes + 2, 'o card não põe nada no histórico');
  await p.evaluate(() => history.back());
  await p.waitForFunction(() => location.hash === '#/campanhas');
  await p.locator('.card-aberto').waitFor({ state: 'detached' });
  console.log('ok o voltar no computador');
}

(async () => {
  const c = await montar();
  comLinhaDoTempo(c.db);
  let falhou = false;
  try {
    // o computador: o botão, o clique, a volta, o reabrir e a conversa
    {
      const { ctx, p } = await abrirOCard(c, { width: 1440, height: 900 });
      const botao = p.locator('.card-aberto .card-aberto-expandir');
      const x = p.locator('.card-aberto .card-aberto-fechar');
      assert.equal(await botao.count(), 1);
      assert.equal(await botao.getAttribute('data-dica'), 'Tela cheia');
      assert.equal(await botao.getAttribute('aria-label'), 'Tela cheia');
      assert.equal(await botao.getAttribute('aria-pressed'), 'false');
      const [bb, bx] = await Promise.all([botao.boundingBox(), x.boundingBox()]);
      assert.ok(Math.abs(bb.width - bx.width) < 0.5 && Math.abs(bb.height - bx.height) < 0.5, `mesmo tamanho: ${bb.width}x${bb.height} x ${bx.width}x${bx.height}`);
      assert.ok(bb.x + bb.width <= bx.x + 1 && bx.x - (bb.x + bb.width) < 16 && Math.abs(bb.y - bx.y) < 1, `ao lado do X: ${JSON.stringify([bb, bx])}`);
      assert.equal(await botao.evaluate((e) => getComputedStyle(e).borderRadius), await x.evaluate((e) => getComputedStyle(e).borderRadius));
      const normal = await caixa(p, '.card-aberto');
      assert.ok(normal.width < 1300 && normal.height < 860, 'o card normal não ocupa a janela');
      await foto(p, 'computador-normal');

      await botao.click();
      await assentou(p);
      const cheio = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(cheio.x) <= 1 && Math.abs(cheio.y) <= 1 && Math.abs(cheio.width - 1440) <= 1 && Math.abs(cheio.height - 900) <= 1, `tela cheia: ${JSON.stringify(cheio)}`);
      assert.equal(await p.locator('.card-aberto').evaluate((e) => getComputedStyle(e).borderRadius + '|' + getComputedStyle(e).boxShadow), '0px|none', 'sem raio nem sombra');
      assert.equal(await botao.getAttribute('data-dica'), 'Sair da tela cheia');
      assert.equal(await botao.getAttribute('aria-label'), 'Sair da tela cheia');
      assert.equal(await botao.getAttribute('aria-pressed'), 'true');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'a página não rola para o lado');
      assert.ok(await botao.evaluate((e) => { const r = e.getBoundingClientRect(); const m = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(m); }), 'o botão à vista');
      await foto(p, 'computador-tela-cheia');

      // a conversa ao lado, em tela cheia: nada vaza
      await p.locator('.cu-conversa').click();
      await p.locator('.conversa-do-card').waitFor();
      await assentou(p);
      const [card, conv] = await Promise.all([caixa(p, '.card-aberto'), caixa(p, '.conversa-do-card')]);
      assert.ok(Math.abs(card.x + card.width - conv.x) <= 1, `o card não cobre a conversa: ${card.x + card.width} x ${conv.x}`);
      assert.ok(Math.abs(conv.x + conv.width - 1440) <= 1 && Math.abs(conv.y) <= 1 && Math.abs(conv.y + conv.height - 900) <= 1, `a conversa encostada na borda direita: ${JSON.stringify(conv)}`);
      assert.ok(Math.abs(conv.y - card.y) <= 1 && Math.abs(conv.y + conv.height - (card.y + card.height)) <= 1, 'a conversa na altura do card');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'a página não rola para o lado com a conversa');
      const vaza = await p.locator('.card-aberto, .conversa-do-card').evaluateAll((raizes) => raizes.flatMap((raiz) => {
        const r = raiz.getBoundingClientRect();
        return [...raiz.querySelectorAll('*')].filter((e) => !e.closest('.botao-que-se-expande-texto, [aria-hidden="true"], .caixa-que-sobe')).filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && (b.right > r.right + 1 || b.left < r.left - 1) && getComputedStyle(e).position !== 'fixed'; }).map((e) => e.className).slice(0, 5);
      }));
      assert.deepEqual(vaza, [], 'nada passa da borda lateral');
      await foto(p, 'computador-tela-cheia-conversa');
      await p.locator('.conversa-fechar').click();
      await p.locator('.conversa-do-card').waitFor({ state: 'detached' });

      // o segundo clique volta ao tamanho de antes
      await botao.click();
      await assentou(p);
      const volta = await caixa(p, '.card-aberto');
      for (const k of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(volta[k] - normal[k]) <= 1, `volta ao normal (${k}): ${volta[k]} x ${normal[k]}`);
      assert.equal(await botao.getAttribute('aria-pressed'), 'false');

      // não persiste: fechar (o Esc) e reabrir volta ao normal; em tela cheia, o Esc também fecha
      await botao.click();
      await assentou(p);
      await p.keyboard.press('Escape');
      await p.locator('.card-aberto').waitFor({ state: 'detached' });
      await abrirCard(p, { claquete: 'Festa na Praça' });
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await assentou(p);
      const reaberto = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(reaberto.width - normal.width) <= 1 && Math.abs(reaberto.height - normal.height) <= 1, 'reabrir volta ao normal');
      assert.equal(await p.locator('.card-aberto .card-aberto-expandir').getAttribute('aria-pressed'), 'false');
      await p.keyboard.press('Escape');
      await p.locator('.card-aberto').waitFor({ state: 'detached' });
      await voltarNoComputador(p);
      await ctx.close();
      console.log('ok computador');
    }
    // #459: a janela estreita: quadro a quadro, a caixa do card nunca passa da janela, ao entrar e ao sair da tela cheia
    for (const [w, h] of [[900, 800], [700, 800]]) {
      const { ctx, p } = await abrirOCard(c, { width: w, height: h });
      const normal = await caixa(p, '.card-aberto');
      for (const fase of ['entra', 'sai']) {
        await p.evaluate(() => {
          window.__quadros = [];
          const t0 = performance.now();
          const quadro = () => {
            const r = document.querySelector('.card-aberto').getBoundingClientRect();
            window.__quadros.push([r.left, r.top, r.right, r.bottom]);
            if (performance.now() - t0 < 700) requestAnimationFrame(quadro);
          };
          requestAnimationFrame(quadro);
        });
        await p.locator('.card-aberto .card-aberto-expandir').click();
        await p.waitForTimeout(800);
        const quadros = await p.evaluate(() => window.__quadros);
        assert.ok(quadros.length > 10, `quadros medidos: ${quadros.length}`);
        const fora = quadros.filter(([l, t, r, b]) => l < -1 || t < -1 || r > w + 1 || b > h + 1);
        assert.deepEqual(fora, [], `${w}px, ${fase}: a caixa do card passou da janela`);
      }
      const depois = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(depois.x - normal.x) <= 1 && Math.abs(depois.width - normal.width) <= 1, `${w}px: volta ao tamanho de antes`);
      await ctx.close();
      console.log(`ok janela estreita ${w}px`);
    }
    // #459: o movimento reduzido: a troca é direta (sem a animação) e acaba no lugar
    {
      const { ctx, p } = await abrirOCard(c, { width: 900, height: 800 }, { reducedMotion: 'reduce' });
      await p.locator('.card-aberto .card-aberto-expandir').click();
      assert.equal(await p.locator('.card-aberto').evaluate((e) => e.getAnimations().filter((a) => a.playState === 'running').length), 0, 'sem animação no movimento reduzido');
      const cheio = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(cheio.x) <= 1 && Math.abs(cheio.width - 900) <= 1, `reduzido, tela cheia: ${JSON.stringify(cheio)}`);
      await p.locator('.card-aberto .card-aberto-expandir').click();
      const volta = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(volta.x - 24) <= 1 && Math.abs(volta.width - 852) <= 1, `reduzido, de volta: ${JSON.stringify(volta)}`);
      await ctx.close();
      console.log('ok movimento reduzido');
    }
    // o tablet: tela cheia
    {
      const { ctx, p } = await abrirOCard(c, { width: 820, height: 1180 }, { deviceScaleFactor: 2 });
      await p.locator('.card-aberto .card-aberto-expandir').click();
      await assentou(p);
      const cheio = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(cheio.width - 820) <= 1 && Math.abs(cheio.height - 1180) <= 1, `tablet: ${JSON.stringify(cheio)}`);
      await foto(p, 'tablet-tela-cheia');
      await ctx.close();
      console.log('ok tablet');
    }
    // o celular: sem o botão
    {
      const { ctx, p } = await abrirOCard(c, { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
      assert.equal(await p.locator('.card-aberto .card-aberto-expandir').isVisible(), false, 'no celular não há botão');
      await foto(p, 'celular');
      await voltarNoCelular(p);
      await ctx.close();
      console.log('ok celular');
    }
  } catch (e) { falhou = true; console.error(e); } finally { await c.descer(); }
  process.exit(falhou ? 1 : 0);
})();
