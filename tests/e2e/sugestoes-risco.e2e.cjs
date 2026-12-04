// Ponta a ponta do risco das sugestões (#470), rodado à parte do vitest: `npm run e2e:sugestoes-risco`.
//
// Em `SugestoesEmBotoes` ("SP? RJ?"), o risco único feito à mão não desliza: ele se risca como um trim path. O que anima
// é o trecho visível do caminho (stroke-dasharray e stroke-dashoffset); a ponta do lado da nova opção estica primeiro e a
// outra segue com um atraso leve. Confere, na Vitrine:
// (0) um path só, contínuo, de ponta a ponta;
// (a) parado, o risco cobre só a escolhida, e o elemento não tem transform;
// (b) na troca, no meio da animação, o trecho atravessa o vão entre as opções e as duas pontas estão em lugares diferentes dos de antes e dos de depois, a da
//     frente adiantada em relação à de trás, e o elemento segue sem transform;
// (c) no fim, o risco cobre só a nova opção (as pontas sobre as bordas dela);
// (d) no movimento reduzido, a troca é direta (nenhuma animação);
// (f) as emendas: o traço inteiro (sem o trim) não tem degrau nem bico, e o fim de cada opção cai na linha de base do começo da seguinte;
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

/** O traço (um path só) lido do que está desenhado agora: as pontas do trecho visível no comprimento do caminho, o alcance
    em x na tela, e o transform do svg e do path. Também diz em que comprimento começa e acaba cada opção (o mapa), pelo
    ponto do caminho que fica sob a borda de cada botão. */
const pontas = (grupo) =>
  grupo.evaluate((g) => {
    const svg = g.querySelector('.sug-traco');
    const paths = svg.querySelectorAll('path');
    const path = paths[0];
    const caixa = svg.getBoundingClientRect();
    const cs = getComputedStyle(path);
    const len = path.getTotalLength();
    const a = -parseFloat(cs.strokeDashoffset);
    const dash = parseFloat(cs.strokeDasharray);
    const xs = [];
    for (let i = 0; i <= 30; i++) xs.push(caixa.left + path.getPointAtLength(Math.min(len, a + ((dash - 1) * i) / 30 + 0.5)).x);
    const bts = [...g.querySelectorAll('.ligar-sug')].map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right]; });
    return { n: paths.length, s: a, e: a + dash, total: len, ini: Math.min(...xs), fim: Math.max(...xs), bts, transform: [getComputedStyle(svg).transform, cs.transform], animacoes: path.getAnimations().length };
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
  // (0) um path só, contínuo, de ponta a ponta;
// (a) parado, só a escolhida (RJ)
  // (f) as emendas: amostra o caminho inteiro de 0,5 em 0,5 px: sem salto em y e sem bico (a tangente muda aos poucos)
  const emendas = await grupo.evaluate((g) => {
    const path = g.querySelector('.sug-traco path');
    const L = path.getTotalLength();
    const pts = [];
    for (let l = 0; l <= L; l += 0.5) { const q = path.getPointAtLength(l); pts.push([q.x, q.y]); }
    let maxDy = 0;
    let maxAngulo = 0;
    for (let i = 2; i < pts.length; i++) {
      maxDy = Math.max(maxDy, Math.abs(pts[i][1] - pts[i - 1][1]));
      const a1 = Math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0]);
      const a2 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
      maxAngulo = Math.max(maxAngulo, Math.abs(a2 - a1));
    }
    return { maxDy, maxAngulo, subtrechos: (path.getAttribute('d').match(/M/g) || []).length };
  });
  assert.equal(emendas.subtrechos, 1, 'um M só');
  assert.ok(emendas.maxDy < 0.9, `sem degrau: o maior salto em y entre pontos a 0,5 px é ${emendas.maxDy.toFixed(2)}`);
  assert.ok(emendas.maxAngulo < 0.25, `sem bico: a maior mudança de direção entre amostras é ${emendas.maxAngulo.toFixed(3)} rad`);
  const parado = await pontas(grupo);
  assert.equal(parado.n, 1, 'um path só');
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
    assert.equal(meio.n, 1, 'um path só, contínuo');
    const sobreVao = meio.ini < meio.bts[1][1] && meio.fim > meio.bts[2][0] - 1;
    assert.ok(sobreVao, `no meio, o trecho visível atravessa o vão entre as opções (${meio.ini.toFixed(0)}–${meio.fim.toFixed(0)}, RJ até ${meio.bts[1][1].toFixed(0)}, Rede desde ${meio.bts[2][0].toFixed(0)})`);
    assert.ok(meio.fim < meio.bts[2][1] - 2, 'no meio, a ponta da frente ainda não chegou ao fim da Rede');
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
