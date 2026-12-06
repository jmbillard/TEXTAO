// #473: o botão de tela cheia do card aberto, ao lado do X. `NODE_PATH=$(npm root -g) npm run e2e:card-tela-cheia`
// 1. o botão fica ao lado do X, com o mesmo tamanho; title e aria-label "Tela cheia" e aria-pressed;
// 2. o clique leva o card a ocupar ~a janela (inset 0, sem raio); o segundo clique volta ao tamanho de antes;
// 3. fechar e reabrir volta ao normal; o Esc continua fechando;
// 4. no celular não há botão; 5. com a conversa aberta em tela cheia, nada vaza (a conversa ao lado do card).
// Com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, cardDe, assentou, LIA } = require('./producoes/comum.cjs');
const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });

const abrirOCard = async (c, viewport, opcoes = {}) => {
  const { ctx, p } = await abrir(c.navegador, c.url, { viewport, ...opcoes }, '#/designer/producoes', { email: LIA });
  const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
  await p.locator('.prod-bloco').first().waitFor();
  if (await sp.count()) await sp.click();
  const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
  await festa.scrollIntoViewIfNeeded();
  await festa.click();
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  await assentou(p);
  return { ctx, p };
};
const caixa = (p, s) => p.locator(s).first().boundingBox();
const foto = async (p, nome) => { if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) }); };

(async () => {
  const c = await montar();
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
      await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await assentou(p);
      const reaberto = await caixa(p, '.card-aberto');
      assert.ok(Math.abs(reaberto.width - normal.width) <= 1 && Math.abs(reaberto.height - normal.height) <= 1, 'reabrir volta ao normal');
      assert.equal(await p.locator('.card-aberto .card-aberto-expandir').getAttribute('aria-pressed'), 'false');
      await ctx.close();
      console.log('ok computador');
    }
    // o tablet: tela cheia sem a conversa; com ela, a conversa cobre a metade direita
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
      const { ctx, p } = await abrirOCard(c, { width: 390, height: 844 });
      assert.equal(await p.locator('.card-aberto .card-aberto-expandir').isVisible(), false, 'no celular não há botão');
      await foto(p, 'celular');
      await ctx.close();
      console.log('ok celular');
    }
  } catch (e) { falhou = true; console.error(e); } finally { await c.descer(); }
  process.exit(falhou ? 1 : 0);
})();
