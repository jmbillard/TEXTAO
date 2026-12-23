// Ponta a ponta do fundo das sugestões (#638), rodado à parte do vitest: `npm run e2e:sugestoes-fundo`.
//
// Em `SugestoesEmBotoes` ("SP? RJ?"), a opção do alvo (a do hover ou do foco, ou a escolhida) ganha o fundo suave das
// outras escolhas do app; o traço à mão de antes (#469, #470) saiu, porque o risco à mão fica só na barra do topo.
// Confere, na Vitrine:
// (a) parado, só a escolhida (RJ) tem o fundo, nenhum traço desenhado na peça, e o fundo da primeira opção não encosta
//     na pergunta;
// (b) no hover de outra opção, o fundo passa para ela (a escolhida fica sem, e segue no peso e no tom mais fortes), com a
//     transição do fundo; no movimento reduzido, a troca é direta;
// (c) as opções não se mexem quando o fundo troca de lugar;
// (d) sem o hover, o fundo volta para a escolhida;
// (e) as etiquetas "novo" e "mudou" da Vitrine têm o canto quase reto de 3 px (o `--raio-etiqueta`, #470).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:sugestoes-fundo
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:sugestoes-fundo');
  process.exit(2);
}

const TRANSPARENTE = 'rgba(0, 0, 0, 0)';

/** Cada opção do grupo: o nome, se é o alvo, o fundo e a caixa. */
const opcoes = (grupo) =>
  grupo.evaluate((g) =>
    [...g.querySelectorAll('.ligar-sug')].map((b) => {
      const r = b.getBoundingClientRect();
      const c = getComputedStyle(b);
      return { nome: b.textContent, alvo: b.hasAttribute('data-alvo'), fundo: c.backgroundColor, peso: c.fontWeight, cor: c.color, caixa: [r.left, r.top, r.width, r.height].map(Math.round).join(',') };
    }),
  );

async function conferir(b, s, reduzido) {
  const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo: 'claro' });
  if (reduzido) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
  await p.waitForTimeout(500);
  const grupo = p.locator('#peca-SugestoesEmBotoes .sugestoes-em-botoes').nth(1); // a com a escolhida (RJ)
  await grupo.scrollIntoViewIfNeeded();
  const op = grupo.locator('.ligar-sug');
  await p.mouse.move(0, 0);
  await p.waitForTimeout(600);
  // (a) parado, só a escolhida
  const parado = await opcoes(grupo);
  assert.deepEqual(parado.map((o) => o.alvo), [false, true, false], 'parado, o alvo é a escolhida (RJ)');
  assert.notEqual(parado[1].fundo, TRANSPARENTE, 'a escolhida com o fundo suave');
  assert.ok(parado[0].fundo === TRANSPARENTE && parado[2].fundo === TRANSPARENTE, 'as outras sem fundo');
  assert.equal(await grupo.locator('svg').count(), 0, 'nenhum traço desenhado nas sugestões');
  // R635-7: o fundo da primeira opção não encosta no "?" da pergunta
  const vao = await grupo.evaluate((g) => g.querySelector('.ligar-sug').getBoundingClientRect().left - g.querySelector('small').getBoundingClientRect().right);
  assert.ok(vao >= 3, `um vão entre a pergunta e o fundo da primeira opção (${vao} px)`);
  // (b) o hover leva o fundo para o G5
  // #638: as transições que começam são anotadas (o transitionrun) e lidas depois de acabar: ler a animação em curso
  // logo depois do hover falhava com a máquina carregada, quando ela já tinha terminado
  await op.nth(2).evaluate((e) => {
    e.transicoesVistas = [];
    e.addEventListener('transitionrun', (ev) => e.transicoesVistas.push(ev.propertyName));
  });
  await op.nth(2).hover();
  await p.waitForTimeout(600);
  const transicoes = await op.nth(2).evaluate((e) => e.transicoesVistas);
  // (no movimento reduzido, a regra geral ainda dispara o `color` em 0,01 ms: o que conta é o fundo não andar)
  if (reduzido) assert.ok(!transicoes.includes('background-color'), `no movimento reduzido, o fundo troca direto (${transicoes})`);
  else assert.ok(transicoes.includes('background-color'), `o fundo chega com a transição (${transicoes})`);
  const noG5 = await opcoes(grupo);
  assert.deepEqual(noG5.map((o) => o.alvo), [false, false, true], 'no hover, o alvo é o G5');
  assert.equal(noG5[2].fundo, parado[1].fundo, 'o G5 com o mesmo fundo da escolhida de antes');
  assert.equal(noG5[1].fundo, TRANSPARENTE, 'o RJ fica sem fundo enquanto o G5 está apontado');
  // R635-6: a escolhida se distingue também sem o fundo, no peso e no tom (como a PilulaDeFiltro ligada)
  assert.ok(Number(noG5[1].peso) > Number(noG5[0].peso), `sem o fundo, a escolhida no peso maior (${noG5[1].peso} contra ${noG5[0].peso})`);
  assert.notEqual(noG5[1].cor, noG5[0].cor, 'sem o fundo, a escolhida no tom mais forte que a outra parada (SP)');
  // (c) nada se mexe
  assert.deepEqual(noG5.map((o) => o.caixa), parado.map((o) => o.caixa), 'as opções não se mexem');
  // (d) sem o hover, volta à escolhida
  await p.mouse.move(0, 0);
  await p.waitForTimeout(600);
  assert.deepEqual((await opcoes(grupo)).map((o) => o.alvo), [false, true, false], 'sem o hover, o alvo volta à escolhida');
  // (e) as etiquetas da Vitrine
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
    console.log('e2e fundo das sugestões: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
