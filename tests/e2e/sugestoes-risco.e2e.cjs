// Ponta a ponta do risco das sugestões (#470), rodado à parte do vitest: `npm run e2e:sugestoes-risco`.
//
// Em `SugestoesEmBotoes` ("SP? RJ?"), o risco único feito à mão não desliza: ele se risca como um trim path. O que anima
// é o trecho visível do caminho (stroke-dasharray e stroke-dashoffset); a ponta do lado da nova opção estica primeiro e a
// outra segue com um atraso leve. Confere, na Vitrine:
// (a) parado, o risco cobre só a escolhida, e o elemento não tem transform;
// (b) na troca, no meio da animação, as duas pontas estão em lugares diferentes dos de antes e dos de depois, a da
//     frente adiantada em relação à de trás, e o elemento segue sem transform;
// (c) no fim, o risco cobre só a nova opção (as pontas sobre as bordas dela);
// (d) no movimento reduzido, a troca é direta (nenhuma animação);
// (e) as etiquetas "novo" e "mudou" da Vitrine têm o canto quase reto de 3 px (o `--raio-etiqueta`, #470).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:sugestoes-risco
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:sugestoes-risco');
  process.exit(2);
}

/** As pontas do trecho visível (no comprimento do caminho todo e em x na tela) e se o traço tem transform, lidas do que está
    desenhado agora: o caminho é um trecho por opção, cada um mostrando a parte do trim que cai nele. */
const pontas = (grupo) =>
  grupo.evaluate((g) => {
    const svg = g.querySelector('.sug-traco');
    const caixa = svg.getBoundingClientRect();
    let ini = 0;
    let s = Infinity;
    let e = -Infinity;
    const xs = [];
    let transform = [getComputedStyle(svg).transform];
    let animacoes = 0;
    for (const path of svg.querySelectorAll('path')) {
      const cs = getComputedStyle(path);
      const len = path.getTotalLength();
      animacoes += path.getAnimations().length;
      transform.push(cs.transform);
      if (cs.visibility === 'visible') {
        const a = -parseFloat(cs.strokeDashoffset);
        const dash = parseFloat(cs.strokeDasharray);
        s = Math.min(s, ini + a);
        e = Math.max(e, ini + a + dash);
        for (let i = 0; i <= 20; i++) xs.push(caixa.left + path.getPointAtLength(Math.min(len, a + ((dash - 1) * i) / 20 + 0.5)).x);
      }
      ini += len;
    }
    return { s, e, ini: Math.min(...xs), fim: Math.max(...xs), transform, animacoes };
  });
const bordas = (loc) => loc.boundingBox().then((b) => ({ ini: b.x, fim: b.x + b.width }));

async function conferir(b, s, reduzido) {
  const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo: 'claro' });
  if (reduzido) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
  await p.waitForTimeout(500);
  const grupo = p.locator('#peca-SugestoesEmBotoes .sugestoes-em-botoes').nth(1); // a com a escolhida (RJ)
  await grupo.scrollIntoViewIfNeeded();
  const op = grupo.locator('.ligar-sug');
  await p.mouse.move(0, 0);
  await p.waitForTimeout(900);
  const [bSP, bRJ, bRede] = [await bordas(op.nth(0)), await bordas(op.nth(1)), await bordas(op.nth(2))];
  const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 6, `${msg}: ${a.toFixed(1)} ≠ ${b.toFixed(1)}`);
  // (a) parado, só a escolhida (RJ)
  const parado = await pontas(grupo);
  perto(parado.ini, bRJ.ini, 'parado: o início sob o começo do RJ');
  perto(parado.fim, bRJ.fim, 'parado: o fim sob o fim do RJ');
  assert.ok(parado.transform.every((t) => t === 'none'), 'parado, sem transform');
  let meioDaTroca = null;
  // a troca: RJ → Rede (o hover), congelada no meio
  await op.nth(2).hover();
  await p.waitForTimeout(30);
  const durou = await grupo.evaluate((g) => {
    const as = [...g.querySelectorAll('.sug-traco path')].flatMap((x) => x.getAnimations());
    if (!as.length) return null;
    as.forEach((a) => { a.pause(); a.currentTime = a.effect.getComputedTiming().duration * 0.25; });
    return as[0].effect.getComputedTiming().duration;
  });
  if (reduzido) {
    assert.equal(durou, null, 'no movimento reduzido, a troca é direta (nenhuma animação)');
  } else {
    assert.ok(durou > 0, 'a troca anima o trecho do caminho');
    const meio = await pontas(grupo);
    assert.ok(meio.transform.every((t) => t === 'none'), 'no meio, o elemento sem transform (nada se move nem se escala)');
    assert.ok(Math.abs(meio.s - parado.s) > 3 && Math.abs(meio.e - parado.e) > 3, 'no meio, as duas pontas já saíram de onde estavam');
    assert.ok(meio.e > parado.e + 3, 'no meio, a ponta da frente (o fim) já foi adiante de onde estava');
    meioDaTroca = meio;
    assert.ok(meio.e - meio.s > 3, 'no meio, o trecho é visível');
    assert.ok(meio.s - parado.s < meio.e - parado.e, 'no meio, a ponta de trás segue atrás da da frente (o atraso leve)');
    await grupo.evaluate((g) => g.querySelectorAll('.sug-traco path').forEach((x) => x.getAnimations().forEach((a) => a.play())));
  }
  // (c) no fim, só a nova opção
  await p.waitForTimeout(900);
  const fim = await pontas(grupo);
  perto(fim.ini, bRede.ini, 'no fim: o início sob o começo da Rede');
  perto(fim.fim, bRede.fim, 'no fim: o fim sob o fim da Rede');
  assert.ok(fim.transform.every((t) => t === 'none'), 'no fim, sem transform');
  if (meioDaTroca) assert.ok(meioDaTroca.e < fim.e - 1 && meioDaTroca.s > parado.s + 0.5 && meioDaTroca.s < fim.s - 1, 'no meio, as duas pontas ainda a caminho (nenhuma chegou)');
  // e de volta, para a esquerda: SP (a ponta da frente passa a ser o início)
  await op.nth(0).hover();
  await p.waitForTimeout(900);
  const volta = await pontas(grupo);
  perto(volta.ini, bSP.ini, 'de volta: o início sob o começo do SP');
  perto(volta.fim, bSP.fim, 'de volta: o fim sob o fim do SP');
  if (!reduzido) {
    const raios = await p.evaluate(() => [...document.querySelectorAll('.cu-conversa-novos')].map((e) => getComputedStyle(e).borderRadius));
    assert.ok(raios.length >= 2 && raios.every((r) => r === '3px'), `as etiquetas com o canto de 3 px (${raios})`);
  }
  assert.deepEqual(erros, [], 'sem erro na página');
  await ctx.close();
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    await conferir(b, s, false);
    await conferir(b, s, true);
    console.log('e2e sugestões do risco: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
