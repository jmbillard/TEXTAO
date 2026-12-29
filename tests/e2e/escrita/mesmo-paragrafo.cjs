// Ponta a ponta das duas no mesmo parágrafo: a tecla que anda e o acento que se compõe enquanto a mudança da colega chega.
// Rodado à parte do vitest: `PARTE=mesmo-paragrafo npm run e2e:escrita`.
//
// A Marina repete Home, "1", End, "2", uma tecla a cada 40 ms, enquanto a Bia digita e apaga uma letra no meio do mesmo
// parágrafo, cada uma no seu navegador. Todo "1" tem de ficar no começo e todo "2" no fim. Quando a mudança da Bia
// devolvia o cursor antigo da Marina, o "2" entrava no começo e o "1" no fim. São 5 rodadas (RODADAS=n muda).
//
// Depois, a Marina compõe "áãé" (o acento e, no lugar dele, a letra) no começo do parágrafo, com a Bia no mesmo vai e vem.
// Quando a mudança da Bia cortava a composição, o acento ficava solto ("áã´é"). São mais 5 rodadas.
//
// Por fim (#649), as duas começam juntas um trecho ainda vazio com o servidor morto, e ele volta, com o que estava no
// banco, enquanto elas digitam: nenhuma letra se repete nem se perde, na folha das duas e no banco. Mais 5 rodadas.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=mesmo-paragrafo npm run e2e:escrita
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { ENV_CADASTROS, LIA, MARINA, RAIZ, TECLA, semEsperar, subirEscrita } = require('./comum.cjs');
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
const RITMO_DO_ACENTO = 30;
const ACENTUADAS = [['´', 'á'], ['~', 'ã'], ['´', 'é'], ['´', 'á'], ['~', 'ã'], ['´', 'é']];
/** Os tempos da Bia, sem múltiplo do ritmo da Marina: a mudança dela cai em pontos diferentes da tecla da Marina. */
const RITMOS_DA_BIA = [13, 29, 17, 37, 23];
const TEXTO = 'inicio meio fim';
const NO_MEIO = 1 + 'inicio meio'.length;
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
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

/** Home, "1", End, "2", sem parar. */
async function andarEDigitar(marina) {
  const volta = [TECLA.home, TECLA.numero('1'), TECLA.end, TECLA.numero('2')];
  await semEsperar(marina.cdp, Array.from({ length: VOLTAS }, () => volta).flat(), RITMO_DA_MARINA);
}

/** Cada letra acentuada no começo do parágrafo: o acento em composição e a letra no lugar dele. */
async function acentuar(marina) {
  await semEsperar(marina.cdp, [TECLA.home], RITMO_DA_MARINA);
  for (const [acento, letra] of ACENTUADAS) {
    await marina.cdp.send('Input.imeSetComposition', { text: acento, selectionStart: 1, selectionEnd: 1 });
    await dormir(RITMO_DO_ACENTO);
    await marina.cdp.send('Input.insertText', { text: letra });
    await dormir(RITMO_DO_ACENTO);
  }
}

const CASOS = [
  { nome: 'andar', fazer: andarEDigitar, certo: `${'1'.repeat(VOLTAS)}${TEXTO}${'2'.repeat(VOLTAS)}` },
  { nome: 'acento', fazer: acentuar, certo: `${ACENTUADAS.map(([, letra]) => letra).join('')}${TEXTO}` },
];

/** A Marina faz o do caso, com a Bia digitando e apagando no meio do mesmo parágrafo. */
async function rodada(navegadores, s, como, { nome, fazer, certo }, n) {
  const id = `mesmo-paragrafo-${nome}-${n}`;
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
  await fazer(marina);
  digitando = false;
  await daBia;

  await Promise.all([marina, bia].map(({ p }) => esperarTexto(p, certo).catch(() => {})));
  const achado = [await textoDe(marina.p), await textoDe(bia.p)];
  await Promise.all([marina.ctx.close(), bia.ctx.close()]);
  assert.deepEqual([...marina.erros, ...bia.erros], []);
  assert.deepEqual(achado, [certo, certo]);
}

/** O servidor da sala que morre à força (SIGKILL): as conexões caem, e o que volta só tem o que já estava no banco. */
async function servidorQueMorre(s) {
  const { abrirBanco, criarApp } = await import(join(RAIZ, 'servidor', 'app.mjs'));
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-morre-'));
  const conexoes = new Set();
  const daSala = (app) => (req, socket, cabeca) => (conexoes.add(socket), socket.on('close', () => conexoes.delete(socket)), app.upgrade(req, socket, cabeca));
  const primeiro = { upgrade: s.app.upgrade };
  const voltou = [];
  s.app.upgrade = daSala(primeiro);
  return {
    /** devolve o `voltar`, que devolve o banco do servidor que voltou */
    matar() {
      const copia = join(pasta, `${voltou.length}.db`);
      s.db.exec(`VACUUM INTO '${copia}'`);
      s.app.upgrade = (_req, socket) => socket.destroy();
      conexoes.forEach((c) => c.destroy());
      return async () => {
        const db = abrirBanco(copia);
        const semSair = async (url) => {
          throw new Error(`o teste não sai para a rede: ${url}`);
        };
        const app = criarApp({ db, env: { ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, teste: true, buscarNoGitHub: semSair, buscarNoTeams: semSair, buscarNoN8n: semSair, buscarNoTeable: semSair });
        await app.tabelasProntas;
        voltou.push({ app, db });
        s.app.upgrade = daSala(app);
        return db;
      };
    },
    /** o de antes atende de novo: a rodada seguinte cria o roteiro nele */
    trocarDeVolta: () => (s.app.upgrade = daSala(primeiro)),
    async fechar() {
      for (const { app, db } of voltou) {
        await app.fechar();
        db.close();
      }
      rmSync(pasta, { recursive: true, force: true });
    },
  };
}

const DA_MARINA = 'abcdefghijklm';
const DA_BIA = 'nopqrstuvwxyz';
/** As duas no mesmo trecho vazio, com o servidor morto e de volta enquanto digitam. */
async function noTrechoVazio(navegadores, s, como, servidor, n) {
  const id = `mesmo-trecho-vazio-${n}`;
  assert.equal((await como(MARINA)('/roteiros-escritos', { id })).status, 201);
  const marina = await abrir(navegadores[0], s, id, MARINA);
  await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  const bia = await abrir(navegadores[1], s, id, BIA);
  await bia.p.locator('.texto-escrita > p').click();
  await bia.p.waitForFunction(() => document.querySelector('.texto-escrita').editor.view.hasFocus());
  // a sala grava 1,5 s depois da última mudança
  await dormir(2000);

  const voltar = servidor.matar();
  let digitando = true;
  const digitar = async ({ p }, alfabeto) => {
    let certo = '';
    for (let i = 0; digitando; i++) {
      certo += alfabeto[i % alfabeto.length];
      await p.keyboard.type(certo.at(-1), { delay: 20 });
    }
    return certo;
  };
  const digitadas = Promise.all([digitar(marina, DA_MARINA), digitar(bia, DA_BIA)]);
  await dormir(1000);
  const db = await voltar();
  await dormir(5000);
  digitando = false;
  const certo = await digitadas;
  await Promise.all([marina, bia].map(({ p }) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 15_000 })));
  await dormir(2000);
  const noBanco = JSON.parse(db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id).doc).content.map((t) => (t.content ?? []).map((x) => x.text).join('')).join('\n');
  const achado = [await textoDe(marina.p), await textoDe(bia.p), noBanco];
  await Promise.all([marina.ctx.close(), bia.ctx.close()]);
  await dormir(200);
  servidor.trocarDeVolta();
  assert.deepEqual([...marina.erros, ...bia.erros], []);
  for (const texto of achado) assert.deepEqual([DA_MARINA, DA_BIA].map((alfabeto) => [...texto].filter((l) => alfabeto.includes(l)).join('')), certo, texto);
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify(corpo) });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour');
  assert.equal((await como(LIA)('/cadastros/coordenacao', { email: BIA })).status, 200);
  // cada uma no seu navegador: duas abas do mesmo dividiriam o foco e a vez de rodar
  const navegadores = await Promise.all([chromium.launch(), chromium.launch()]);
  const falhas = [];
  const servidor = await servidorQueMorre(s);
  try {
    for (const caso of CASOS)
      for (let n = 1; n <= RODADAS; n++) await rodada(navegadores, s, como, caso, n).catch((e) => falhas.push(`${caso.nome}, rodada ${n}: ${e.message}`));
    for (let n = 1; n <= RODADAS; n++) await noTrechoVazio(navegadores, s, como, servidor, n).catch((e) => falhas.push(`trecho vazio, rodada ${n}: ${e.message}`));
  } finally {
    await Promise.all(navegadores.map((n) => n.close()));
    await servidor.fechar();
    await s.descer();
  }
  assert.equal(falhas.length, 0, `${falhas.length} de ${(CASOS.length + 1) * RODADAS} rodadas falharam\n${falhas.join('\n')}`);
  console.log(`ok: ${(CASOS.length + 1) * RODADAS} rodadas das duas no mesmo parágrafo, com cada letra no lugar`);
}

module.exports = { rodar: principal };
