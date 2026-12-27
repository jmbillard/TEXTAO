// Ponta a ponta das teclas rápidas numa máquina lenta: o Ctrl+U e o Enter que chegam antes de o editor ler a seleção que o
// teclado acabou de mudar. Rodado à parte do vitest: `PARTE=teclas-rapidas npm run e2e:escrita`.
//
// A Marina escreve uma locução com a CPU 8 vezes mais lenta e uma tecla a cada 40 ms: Home, Shift+→ 19 vezes, Ctrl+U,
// End, Enter e a fala da entrevistada. A arte tem de pegar as 19 letras, e a fala tem de abrir um trecho novo, com o
// palpite de sonora. São 10 rodadas (RODADAS=n muda), porque o defeito aparecia em parte delas.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=teclas-rapidas npm run e2e:escrita
const assert = require('node:assert/strict');
const { MARINA, subirEscrita } = require('./comum.cjs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=teclas-rapidas npm run e2e:escrita');
  process.exit(2);
}

const RODADAS = Number(process.env.RODADAS || 10);
const LENTIDAO = 8;
const ENTRE_TECLAS = 40;
const ARTE = 'oito churrasqueiros';
const LOCUCAO = `${ARTE}. um só título.`;
const FALA = 'Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa, não! 00:12:41:08';
/** As teclas da reprodução, como o CDP as manda (`modifiers`: 2 é o Ctrl, 8 é o Shift). */
const TECLAS = [
  { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 },
  { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, modifiers: 8, vezes: ARTE.length },
  { key: 'u', code: 'KeyU', windowsVirtualKeyCode: 85, modifiers: 2 },
  { key: 'End', code: 'End', windowsVirtualKeyCode: 35 },
  { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
];
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

/** Os trechos do documento, com o tipo, se foi confirmado e o texto coberto pela arte. */
const trechosDoEditor = (p) =>
  p.evaluate(() =>
    document.querySelector('.texto-escrita').editor.getJSON().content.map((t) => ({
      texto: (t.content ?? []).map((x) => x.text ?? '').join(''),
      tipo: t.attrs.tipo,
      confirmado: t.attrs.confirmado,
      arte: (t.content ?? []).filter((x) => x.marks?.some((m) => m.type === 'arte')).map((x) => x.text).join(''),
    })),
  );

async function rodada(navegador, s, n) {
  const id = `teclas-rapidas-${n}`;
  const cabecalhos = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': MARINA };
  assert.equal((await fetch(`${s.api}/roteiros-escritos`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ id, titulo: `Desafio da Brasa ${n}` }) })).status, 201);
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  // o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  await p.keyboard.type('/locucao', { delay: 15 });
  await p.waitForSelector('.menu-da-barra .menu-item.ativo[data-comando="locucao"]');
  await p.keyboard.press('Enter');
  await p.keyboard.type(LOCUCAO, { delay: 6 });

  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTIDAO });
  // no ritmo de quem digita, sem esperar a página responder à tecla anterior (o `keyboard.press` esperaria)
  const enviadas = [];
  for (const { modifiers = 0, vezes = 1, text, ...tecla } of TECLAS)
    for (let i = 0; i < vezes; i++) {
      enviadas.push(cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, text, ...tecla }), cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, ...tecla }));
      await new Promise((ok) => setTimeout(ok, ENTRE_TECLAS));
    }
  await Promise.all(enviadas);
  await p.keyboard.type(FALA, { delay: ENTRE_TECLAS });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 15000 });
  const achado = await trechosDoEditor(p);
  await ctx.close();
  assert.deepEqual(erros, []);
  assert.deepEqual(achado, [
    { texto: LOCUCAO, tipo: 'locucao', confirmado: true, arte: ARTE },
    { texto: FALA, tipo: 'sonora', confirmado: false, arte: '' },
  ]);
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': MARINA } });
  const navegador = await chromium.launch();
  const falhas = [];
  try {
    for (let n = 1; n <= RODADAS; n++) await rodada(navegador, s, n).catch((e) => falhas.push(`rodada ${n}: ${e.message}`));
  } finally {
    await navegador.close();
    await s.descer();
  }
  assert.equal(falhas.length, 0, `${falhas.length} de ${RODADAS} rodadas falharam\n${falhas.join('\n')}`);
  console.log(`ok: ${RODADAS} rodadas de teclas rápidas a ${LENTIDAO}x, com a arte e o tipo certos`);
}

module.exports = { rodar: principal };
