// Ponta a ponta das duas no mesmo parágrafo: a tecla que anda enquanto a mudança da colega chega. Rodado à parte do
// vitest: `PARTE=mesmo-paragrafo npm run e2e:escrita`.
//
// A Marina repete Home, "1", End, "2", uma tecla a cada 40 ms, enquanto a Bia digita e apaga uma letra no meio do mesmo
// parágrafo, cada uma no seu navegador. Todo "1" tem de ficar no começo e todo "2" no fim. Quando a mudança da Bia
// devolvia o cursor antigo da Marina, o "2" entrava no começo e o "1" no fim. São 5 rodadas (RODADAS=n muda).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=mesmo-paragrafo npm run e2e:escrita
const assert = require('node:assert/strict');
const { LIA, MARINA, TECLA, semEsperar, subirEscrita } = require('./comum.cjs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=mesmo-paragrafo npm run e2e:escrita');
  process.exit(2);
}

const BIA = 'bia.prado@exemplo.com';
const RODADAS = Number(process.env.RODADAS || 5);
const VOLTAS = 12;
const RITMO_DA_MARINA = 40;
/** Os tempos da Bia, sem múltiplo do ritmo da Marina: a mudança dela cai em pontos diferentes da tecla da Marina. */
const RITMOS_DA_BIA = [13, 29, 17, 37, 23];
const TEXTO = 'inicio meio fim';
const NO_MEIO = 1 + 'inicio meio'.length;
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

const textoDe = (p) => p.evaluate(() => document.querySelector('.texto-escrita').editor.getText());
const esperarTexto = (p, texto) => p.waitForFunction((t) => document.querySelector('.texto-escrita').editor.getText() === t, texto, { timeout: 8000 });

async function abrir(navegador, s, id, email) {
  const ctx = await navegador.newContext({ viewport: { width: 1100, height: 760 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  // o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  return { ctx, p, erros, cdp: await ctx.newCDPSession(p) };
}

async function rodada(navegadores, s, como, n) {
  const id = `mesmo-paragrafo-${n}`;
  assert.equal((await como(MARINA)('/roteiros-escritos', { id })).status, 201);
  const marina = await abrir(navegadores[0], s, id, MARINA);
  await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  await marina.p.keyboard.type(TEXTO, { delay: 10 });
  const bia = await abrir(navegadores[1], s, id, BIA);
  await esperarTexto(bia.p, TEXTO);
  await bia.p.evaluate((pos) => document.querySelector('.texto-escrita').editor.chain().focus().setTextSelection(pos).run(), NO_MEIO);
  await bia.p.waitForFunction((pos) => {
    const { editor } = document.querySelector('.texto-escrita');
    return editor.view.hasFocus() && editor.state.selection.head === pos;
  }, NO_MEIO);

  let digitando = true;
  const daBia = (async () => {
    for (let i = 0; digitando; i++) {
      await semEsperar(bia.cdp, [TECLA.numero('7')], RITMOS_DA_BIA[(2 * i) % RITMOS_DA_BIA.length]);
      await semEsperar(bia.cdp, [TECLA.apagar], RITMOS_DA_BIA[(2 * i + 1) % RITMOS_DA_BIA.length]);
    }
  })();
  const volta = [TECLA.home, TECLA.numero('1'), TECLA.end, TECLA.numero('2')];
  await semEsperar(marina.cdp, Array.from({ length: VOLTAS }, () => volta).flat(), RITMO_DA_MARINA);
  digitando = false;
  await daBia;

  const certo = `${'1'.repeat(VOLTAS)}${TEXTO}${'2'.repeat(VOLTAS)}`;
  await Promise.all([marina, bia].map(({ p }) => esperarTexto(p, certo).catch(() => {})));
  const achado = [await textoDe(marina.p), await textoDe(bia.p)];
  await Promise.all([marina.ctx.close(), bia.ctx.close()]);
  assert.deepEqual([...marina.erros, ...bia.erros], []);
  assert.deepEqual(achado, [certo, certo]);
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify(corpo) });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour');
  assert.equal((await como(LIA)('/cadastros/coordenacao', { email: BIA })).status, 200);
  // cada uma no seu navegador: duas abas do mesmo dividiriam o foco e a vez de rodar
  const navegadores = await Promise.all([chromium.launch(), chromium.launch()]);
  const falhas = [];
  try {
    for (let n = 1; n <= RODADAS; n++) await rodada(navegadores, s, como, n).catch((e) => falhas.push(`rodada ${n}: ${e.message}`));
  } finally {
    await Promise.all(navegadores.map((n) => n.close()));
    await s.descer();
  }
  assert.equal(falhas.length, 0, `${falhas.length} de ${RODADAS} rodadas falharam\n${falhas.join('\n')}`);
  console.log(`ok: ${RODADAS} rodadas das duas no mesmo parágrafo, com cada letra no lugar`);
}

module.exports = { rodar: principal };
