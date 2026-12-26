// Ponta a ponta da textura do papel (#262), rodado à parte do vitest: `PARTE=textura npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso. A Marina (redatora) abre um roteiro: a folha vem com a textura (os pontos, #460), e as Preferências, embaixo do
// Tema e do Estilo, mostram o Interruptor "Textura do papel" ligado. Ela desliga: a folha fica lisa na hora (o fundo e a
// sombra ficam) e, depois de recarregar, continua lisa e o interruptor desligado (a preferência no servidor). Liga de novo e,
// recarregando, a textura volta. A escolha é dela: o Rui, no mesmo roteiro, continua com a textura. No computador e no
// celular, no claro e no escuro, sem a letra à mão nem texto torto.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=textura npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { letraAMao, textosInclinados, semCheckVerde, irAsPreferencias } = require('../coerencia.cjs');

const { LIA, MARINA, subirEscrita } = require('./comum.cjs');
let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=textura npm run e2e:escrita');
  process.exit(2);
}

const RUI = 'rui.alves@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'textura-do-papel-1';

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function abrir(navegador, url, email, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${ID}`);
  await liberada(p);
  return { ctx, p, erros };
}
const liberada = (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
/** A folha do roteiro: as camadas do fundo (os pontos e a cor) e a sombra. */
const folha = (p) =>
  p.locator('.folha-escrita').evaluate((e) => {
    const c = getComputedStyle(e);
    return { imagem: c.backgroundImage, cor: c.backgroundColor, sombra: c.boxShadow, raiz: document.documentElement.getAttribute('data-textura') };
  });
const comTextura = (f) => /radial-gradient/.test(f.imagem) && !/url\(/.test(f.imagem);
const lisa = (f) => f.imagem === 'none';

/** A Configuração › Preferências, pelo menu do perfil, onde mora a textura; `voltarAFolha` volta ao roteiro. */
async function abrirPreferencias(p) {
  await p.locator('.perfil-botao').click();
  p.passosDoVoltar = await irAsPreferencias(p);
  await p.locator('.cfg[data-pagina="preferencias"] .escolha-textura').waitFor();
}
async function voltarAFolha(p) {
  await p.evaluate((n) => history.go(-n), p.passosDoVoltar);
  await liberada(p);
}
/** O Interruptor da textura: "Com" ligado, "Sem" desligado. */
const escolhida = async (p) => ((await p.getByRole('switch', { name: 'Textura do papel' }).getAttribute('aria-checked')) === 'true' ? 'Com' : 'Sem');
async function escolher(p, nome) {
  if ((await escolhida(p)) !== nome) await p.getByRole('switch', { name: 'Textura do papel' }).click();
  await p.waitForFunction((v) => document.querySelector('.escolha-textura')?.getAttribute('aria-checked') === v, String(nome === 'Com'));
}
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}
async function sobrio(p, onde) {
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${onde}: sem letra à mão nem texto torto`);
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA, RUI]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Desafio da Brasa, a final' }) })).status, 201);
  const preferencia = async (email) => ((await (await como(email)('/eu')).json()).preferencias ?? {})['papel.textura'];

  const navegador = await chromium.launch();
  try {
    const telas = [
      { nome: 'computador', opcoes: { viewport: { width: 1280, height: 860 } } },
      { nome: 'celular', opcoes: { ...devices['iPhone 13'] } },
    ];
    for (const tela of telas) {
      for (const tema of ['light', 'dark']) {
        const sufixo = `${tela.nome}-${tema === 'light' ? 'claro' : 'escuro'}`;
        const { ctx, p, erros } = await abrir(navegador, s.url, MARINA, { ...tela.opcoes, colorScheme: tema });
        // de fábrica, com a textura
        assert.ok(comTextura(await folha(p)), `${sufixo}: a folha vem com a textura (${(await folha(p)).imagem})`);
        const antes = await folha(p);
        await abrirPreferencias(p);
        // a textura é o Interruptor da Aparência, embaixo do Tema e do Estilo
        const ordem = await p.locator('.cfg-secao[data-secao="aparencia"]').locator('.escolha-tema .rotulo, .escolha-estilo .rotulo, .escolha-textura').allInnerTexts();
        assert.deepEqual(ordem.map((t) => t.trim().toLowerCase()), ['tema', 'estilo', 'textura do papel'], `${sufixo}: a textura embaixo do Tema e do Estilo (${ordem.join(', ')})`);
        assert.equal((await escolhida(p)).trim(), 'Com', `${sufixo}: "Com" escolhido de fábrica`);
        await sobrio(p, `${sufixo}, as Preferências`);
        await capturar(p, `preferencias-com-${sufixo}`);

        // sem a textura: lisa, com o fundo e a sombra
        await escolher(p, 'Sem');
        await p.waitForFunction(() => document.documentElement.getAttribute('data-textura') === 'sem');
        await capturar(p, `preferencias-sem-${sufixo}`);
        await voltarAFolha(p);
        const sem = await folha(p);
        assert.ok(lisa(sem), `${sufixo}: sem a textura, a folha fica lisa (${sem.imagem})`);
        assert.equal(sem.raiz, 'sem', `${sufixo}: a raiz leva data-textura="sem"`);
        assert.equal(sem.cor, antes.cor, `${sufixo}: o fundo da folha não muda`);
        assert.equal(sem.sombra, antes.sombra, `${sufixo}: a sombra da folha fica`);
        for (let i = 0; i < 20 && (await preferencia(MARINA)) !== 'sem'; i++) await p.waitForTimeout(100);
        assert.equal(await preferencia(MARINA), 'sem', `${sufixo}: o servidor guardou "sem"`);
        assert.equal(await preferencia(RUI), undefined, `${sufixo}: a do Rui continua sem escolha`);

        // recarregando, continua lisa (a preferência), e as Preferências dizem "Sem"
        await p.reload();
        await liberada(p);
        await p.waitForFunction(() => document.documentElement.getAttribute('data-textura') === 'sem');
        assert.ok(lisa(await folha(p)), `${sufixo}: depois de recarregar, a folha continua lisa`);
        await capturar(p, `folha-sem-${sufixo}`);
        await abrirPreferencias(p);
        assert.equal((await escolhida(p)).trim(), 'Sem', `${sufixo}: depois de recarregar, as Preferências dizem "Sem"`);
        await voltarAFolha(p);

        // o Rui, no mesmo roteiro, continua com a textura
        if (tela.nome === 'computador' && tema === 'light') {
          const rui = await abrir(navegador, s.url, RUI, { ...tela.opcoes, colorScheme: tema });
          assert.ok(comTextura(await folha(rui.p)), 'a escolha é da Marina: o Rui continua com a textura');
          assert.deepEqual(rui.erros, [], 'o Rui: sem erros na página');
          await rui.ctx.close();
        }

        // volta para "Com": a textura volta e, recarregando, fica
        await abrirPreferencias(p);
        await escolher(p, 'Com');
        await voltarAFolha(p);
        assert.ok(comTextura(await folha(p)), `${sufixo}: "Com" devolve a textura`);
        for (let i = 0; i < 20 && (await preferencia(MARINA)) !== 'com'; i++) await p.waitForTimeout(100);
        assert.equal(await preferencia(MARINA), 'com', `${sufixo}: o servidor guardou "com"`);
        await p.reload();
        await liberada(p);
        await p.waitForTimeout(500);
        const volta = await folha(p);
        assert.ok(comTextura(volta) && volta.raiz === null, `${sufixo}: depois de recarregar, com a textura (${volta.imagem})`);
        await capturar(p, `folha-com-${sufixo}`);
        assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
        await ctx.close();
      }
    }
    console.log('ok: a textura do papel liga, desliga e fica lembrada, por pessoa, no computador e no celular, no claro e no escuro');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
