// Ponta a ponta das teclas rápidas na Descrição do card, numa máquina lenta (a irmã da `teclas-rapidas` da escrita),
// rodado à parte do vitest: `NODE_PATH=$(npm root -g) PARTE=descricao-rapida npm run e2e:card-texto`.
//
// O Edu edita a Descrição com a CPU 8 vezes mais lenta e uma tecla a cada 40 ms: Home, Shift+→ 19 vezes, Ctrl+B, End,
// Enter e "fim". O negrito tem de pegar as 19 letras, e o "fim" tem de abrir um parágrafo novo, sem apagar nada. São 10
// rodadas (RODADAS=n muda). Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { abrirTela, abrirCard } = require('../chegar.cjs');
const { TECLA, semEsperar } = require('../escrita/comum.cjs');
const { EDU, VOCAB, CLAQUETE, subirComTeable, semear } = require('./comum.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=descricao-rapida npm run e2e:card-texto');
  process.exit(2);
}

const RODADAS = Number(process.env.RODADAS || 10);
const LENTIDAO = 8;
const ENTRE_TECLAS = 40;
const NEGRITO = 'oito churrasqueiros';
const RESTO = '. um só título.';
const TECLAS = [TECLA.home, { ...TECLA.selecionarADireita, vezes: NEGRITO.length }, TECLA.ctrl('b'), TECLA.end, TECLA.enter];

async function rodada(nav, s) {
  s.db.prepare('UPDATE producoes SET descricao = ? WHERE claquete = ?').run(NEGRITO + RESTO, CLAQUETE);
  const tela = await abrirTela(nav, s, 'producoes', { pessoa: EDU, aparelho: 'computador', vocab: VOCAB });
  const { ctx, p, erros } = tela;
  await abrirCard(tela, { claquete: 'SUPERCHEF' });
  const campo = p.getByRole('dialog').locator('.cu-descricao-texto[contenteditable="true"]');
  await campo.locator('p').click();
  await p.waitForFunction(() => document.querySelector('.cu-descricao-texto').editor.state.selection.head > 1);

  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTIDAO });
  await semEsperar(cdp, TECLAS, ENTRE_TECLAS);
  await p.keyboard.type('fim', { delay: ENTRE_TECLAS });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const achado = await campo.evaluate((e) => e.editor.getJSON().content.map((par) => (par.content ?? []).map((t) => [t.text, ...(t.marks ?? []).map((m) => m.type)])));
  await ctx.close();
  assert.deepEqual(erros, []);
  assert.deepEqual(achado, [[[NEGRITO, 'bold'], [RESTO]], [['fim']]]);
}

async function principal() {
  const s = await subirComTeable();
  await semear(s, { versoes: [['O REALITY MAIS SABOROSO DA TV.']], descricao: NEGRITO + RESTO });
  const nav = await chromium.launch();
  const falhas = [];
  try {
    for (let n = 1; n <= RODADAS; n++) await rodada(nav, s).catch((e) => falhas.push(`rodada ${n}: ${e.message}`));
  } finally {
    await nav.close();
    await s.descer();
  }
  assert.equal(falhas.length, 0, `${falhas.length} de ${RODADAS} rodadas falharam\n${falhas.join('\n')}`);
  console.log(`ok: ${RODADAS} rodadas de teclas rápidas na Descrição a ${LENTIDAO}x, com o negrito e o parágrafo certos`);
}

module.exports = { rodar: principal };
