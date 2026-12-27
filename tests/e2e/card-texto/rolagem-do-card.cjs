// Ponta a ponta da rolagem do card aberto (#459, a spec 5.1), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=rolagem-do-card node tests/e2e/card-texto.e2e.cjs`.
//
// A cabeça do card encolhe e abre com o gesto, quadro a quadro, sem parar, recuar nem pular, descendo e subindo, com a
// roda (o mouse e a roda seca) e com o dedo, nos 4 aparelhos (computador, tablet, celular e deitado), nas visões da
// designer e do editor. A cada quadro, grava o topo de um pedaço do conteúdo sob o gesto, a rolagem da área e o
// progresso da cabeça (pelo `--hc`): o conteúdo anda sempre no sentido do gesto e 1:1 com a rolagem (o calço em cima
// compensa a cabeça), a cabeça só encolhe descendo e só abre subindo, e termina aberta. Com pouco para rolar, a cabeça
// fica. Sobe o servidor e o Vite como os outros e2e, com o Teable falso e a Produção fictícia "SUPERCHEF 5/12 SP" (os
// mesmos dados da parte texto-no-card). Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { abrirTela, abrirCard } = require('../chegar.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=rolagem-do-card node tests/e2e/card-texto.e2e.cjs');
  process.exit(2);
}


const { LIA, EDU, VOCAB, CLAQUETE, P, subirComTeable, semear: semearComum } = require('./comum.cjs');

const semear = (s) =>
  semearComum(s, {
    versoes: [
      ['O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TELEVISÃO.', 'exportou'],
    ],
    meta: {},
  });

const TAM = { computador: [1440, 900], tablet: [820, 1180], celular: [390, 844], deitado: [844, 390] };
const SEL = { lado: '.cu-lado-rola', texto: '.cu-texto-col .cu-texto-rolar', rola: '.cu-rola' };
const EMAIL = { designer: LIA, editor: EDU };

/** Uma volta: abre o card, estica a área com um bloco no fim (para ter o que rolar), desce e sobe, e mede. */
async function volta(b, servidor, { visao, ap, area, fonte, curto = false }) {
  const [w, h] = TAM[ap];
  const email = EMAIL[visao];
  const toque = fonte === 'dedo';
  const tela = await abrirTela(b, servidor, 'producoes', { pessoa: email, vocab: VOCAB, contexto: { viewport: { width: w, height: h }, isMobile: ap === 'celular', hasTouch: toque || w < 1000, deviceScaleFactor: 1 } });
  const { ctx, p, erros } = tela;
  await abrirCard(tela, { claquete: CLAQUETE });
  await p.getByRole('dialog').locator('.cu').waitFor();
  await p.waitForTimeout(900);
  // no celular o card pode abrir com a cabeça já encolhida (#575, dfcfbf46): a volta começa com ela aberta pelo gesto
  if (await p.locator('.cu-area.encolhida').count()) {
    await p.locator('.cu-cabeca').evaluate((e) => e.dispatchEvent(new WheelEvent('wheel', { deltaY: -2000, bubbles: true, cancelable: true })));
    await p.locator('.cu-area:not(.encolhida)').waitFor();
    await p.waitForTimeout(400);
  }
  const caixa = await p.evaluate(([s, curto]) => {
    const a = document.querySelector(s);
    if (!a) return null;
    const d = document.createElement('div');
    // curto: só um pouco a mais que a vista (menos de 180 px para rolar): o conteúdo de antes sai de cena
    d.style.height = curto ? '0px' : '1600px';
    if (curto) for (const f of a.children) f.style.display = 'none';
    a.appendChild(d);
    if (curto) d.style.height = `${Math.max(0, a.clientHeight - a.scrollHeight + 120)}px`;
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 260), h: r.height, top: r.top };
  }, [SEL[area], curto]);
  assert.ok(caixa, `${visao}/${ap}: a área ${area} existe`);
  const X = caixa.x;
  const Y = Math.min(caixa.y, caixa.top + caixa.h / 2);
  await p.evaluate((s) => {
    const ar = document.querySelector('.cu-area');
    const a = document.querySelector(s);
    const filhos = [...a.querySelectorAll(':scope > *, :scope > .texto > *')];
    const r0 = a.getBoundingClientRect();
    const alvo = filhos.find((f) => f.getBoundingClientRect().bottom > r0.top + 40) || filhos[0];
    const P = () => {
      const h1 = parseFloat(ar.style.getPropertyValue('--h1'));
      const h2 = parseFloat(ar.style.getPropertyValue('--h2'));
      const hc = parseFloat(ar.style.getPropertyValue('--hc'));
      return h1 - h2 > 0 && hc ? (h1 - hc) / (h1 - h2) : 0;
    };
    window.__P = P;
    window.__rec = [];
    const passo = () => {
      window.__rec.push([P(), alvo.getBoundingClientRect().top, a.scrollTop]);
      window.__raf = requestAnimationFrame(passo);
    };
    window.__raf = requestAnimationFrame(passo);
  }, SEL[area]);
  const cdp = await ctx.newCDPSession(p);
  const rolar = async (dist) => {
    if (fonte === 'roda') {
      for (let i = 0; i < Math.ceil(Math.abs(dist) / 100); i++) {
        await p.mouse.move(X, Y);
        await p.mouse.wheel(0, Math.sign(dist) * 100);
        await p.waitForTimeout(40);
      }
      return;
    }
    if (toque) {
      // o dedo de verdade: passos de 8 px a cada 16 ms, em arrastos curtos dentro da área
      let falta = dist;
      while (Math.abs(falta) > 1) {
        const lance = Math.sign(falta) * Math.min(Math.abs(falta), 300, h * 0.35, caixa.h * 0.8);
        falta -= lance;
        let y = Y + lance / 2;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y }] });
        const n = Math.ceil(Math.abs(lance) / 8);
        for (let i = 0; i < n; i++) {
          y -= lance / n;
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: X, y }] });
          await p.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(120);
      }
      return;
    }
    // a roda do mouse e o trackpad: a rolagem suave do Chrome
    await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(X), y: Math.round(Y), yDistance: -dist, gestureSourceType: 'mouse', speed: 900, preventFling: false, repeatCount: 0 });
  };
  const marca = (n) => p.evaluate((n) => window.__rec.push(n), n);
  await marca('desce');
  await rolar(Math.min(1400, caixa.h * 3));
  await p.waitForTimeout(700);
  await marca('sobe');
  await rolar(-3000);
  await p.waitForTimeout(300);
  await rolar(-1500);
  await p.waitForTimeout(700);
  const rec = await p.evaluate(() => (cancelAnimationFrame(window.__raf), window.__rec));
  const fim = await p.evaluate(() => window.__P());
  // o tanto que a cabeça encolhe (sem o que sumir, nada encolhe)
  const n = await p.evaluate(() => { const ar = document.querySelector('.cu-area'); return parseFloat(ar.style.getPropertyValue('--h1')) - parseFloat(ar.style.getPropertyValue('--h2')); });
  await ctx.close();
  // a análise de cada fase
  const out = { desce: { recuo: 0, pMax: 0, pVolta: 0, rolou: 0 }, sobe: { recuo: 0, pMin: 9, pVolta: 0 }, desvio: 0, fim, n, erros };
  let fase = null;
  let ant = null;
  for (const r of rec) {
    if (typeof r === 'string') {
      fase = r;
      ant = null;
      continue;
    }
    if (!fase) continue;
    const [pp, y, st] = r;
    const o = out[fase];
    if (ant) {
      const dy = y - ant[1];
      const dst = st - ant[2];
      if (fase === 'desce') {
        o.recuo = Math.max(o.recuo, dy);
        o.pVolta = Math.max(o.pVolta, ant[0] - pp);
        o.rolou = Math.max(o.rolou, st);
      } else {
        o.recuo = Math.max(o.recuo, -dy);
        o.pVolta = Math.max(o.pVolta, pp - ant[0]);
      }
      // o conteúdo anda 1:1 com a rolagem: a cabeça que muda não o empurra (o calço compensa)
      out.desvio = Math.max(out.desvio, Math.abs(dy + dst));
    }
    if (fase === 'desce') o.pMax = Math.max(o.pMax, pp);
    else o.pMin = Math.min(o.pMin, pp);
    ant = r;
  }
  return out;
}

async function principal() {
  const s = await subirComTeable();
  let falhou = false;
  const b = await chromium.launch();
  try {
    await semear(s);
    const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
    s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run('Usar as **fotos novas da cozinha**, na pasta do projeto.', producao);
    const voltas = [
      { visao: 'designer', ap: 'computador', area: 'lado', fonte: 'mouse' },
      { visao: 'designer', ap: 'computador', area: 'texto', fonte: 'roda' },
      { visao: 'editor', ap: 'computador', area: 'lado', fonte: 'roda' },
      { visao: 'designer', ap: 'tablet', area: 'lado', fonte: 'dedo' },
      { visao: 'editor', ap: 'tablet', area: 'lado', fonte: 'mouse' },
      { visao: 'designer', ap: 'celular', area: 'rola', fonte: 'dedo' },
      { visao: 'editor', ap: 'celular', area: 'rola', fonte: 'dedo' },
      { visao: 'designer', ap: 'deitado', area: 'lado', fonte: 'dedo' },
      { visao: 'editor', ap: 'deitado', area: 'lado', fonte: 'roda' },
    ];
    for (const v of voltas) {
      const nome = `${v.visao}/${v.ap}/${v.area}/${v.fonte}`;
      const r = await volta(b, s, v);
      try {
        assert.deepEqual(r.erros, [], `${nome}: sem erro na página`);
        assert.ok(r.desce.rolou > 0, `${nome}: a área rolou`);
        assert.ok(r.n > 0, `${nome}: a cabeça tem o que encolher`);
        assert.equal(r.desce.pMax, 1, `${nome}: descendo, a cabeça encolhe de todo`);
        assert.ok(r.desce.pVolta < 1e-3, `${nome}: descendo, a cabeça nunca volta a abrir (${r.desce.pVolta})`);
        assert.ok(r.desce.recuo <= 0.5, `${nome}: descendo, o conteúdo nunca anda contra o gesto (${r.desce.recuo} px)`);
        assert.ok(r.sobe.pVolta < 1e-3, `${nome}: subindo, a cabeça nunca volta a encolher (${r.sobe.pVolta})`);
        assert.ok(r.sobe.recuo <= 0.5, `${nome}: subindo, o conteúdo nunca anda contra o gesto (${r.sobe.recuo} px)`);
        assert.ok(r.desvio <= 1, `${nome}: o conteúdo anda 1:1 com a rolagem, sem pulo (${r.desvio} px)`);
        assert.equal(r.fim, 0, `${nome}: no fim, a cabeça está aberta`);
        console.log(`ok ${nome}`);
      } catch (e) {
        falhou = true;
        console.error(`FALHOU ${nome}: ${e.message}\n${JSON.stringify(r)}`);
      }
    }
    // pouco para rolar (até 180 px): a cabeça fica
    const curto = await volta(b, s, { visao: 'designer', ap: 'computador', area: 'lado', fonte: 'roda', curto: true });
    try {
      assert.equal(curto.desce.pMax, 0, 'com pouco para rolar, a cabeça não encolhe');
      console.log('ok pouco para rolar');
    } catch (e) {
      falhou = true;
      console.error(`FALHOU pouco para rolar: ${e.message}\n${JSON.stringify(curto)}`);
    }
  } finally {
    await b.close();
    await s.descer();
  }
  if (!falhou) console.log('rolagem do card: tudo certo');
  process.exit(falhou ? 1 : 0);
}

module.exports = { rodar: principal, semear, TAM };
