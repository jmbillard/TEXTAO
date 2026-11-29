// Ponta a ponta da textura do papel (#262), rodado à parte do vitest: `npm run e2e:textura`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso. A Marina (redatora) abre um roteiro: a folha vem com a textura (as fibras e o grão), e o perfil, logo depois do
// tema, mostra "Textura do papel" com "Com" escolhido. Ela escolhe "Sem": a folha fica lisa na hora (o fundo e a sombra
// ficam) e, depois de recarregar, continua lisa e o perfil diz "Sem" (a preferência no servidor). Volta para "Com" e,
// recarregando, a textura volta. A escolha é dela: o Rui, no mesmo roteiro, continua com a textura. No computador e no
// celular, no claro e no escuro, sem a letra à mão nem texto torto.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:textura
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, letraAMao, textosInclinados } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:textura');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const RUI = 'rui.alves@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'textura-do-papel-1';

const ENV_CADASTROS = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi' };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
}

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
/** A folha do roteiro: as camadas do fundo (as fibras, o grão e a cor) e a sombra. */
const folha = (p) =>
  p.locator('.folha-escrita').evaluate((e) => {
    const c = getComputedStyle(e);
    return { imagem: c.backgroundImage, cor: c.backgroundColor, sombra: c.boxShadow, raiz: document.documentElement.getAttribute('data-textura') };
  });
const comTextura = (f) => /papel-grao\.svg/.test(f.imagem) && /papel-(claro|escuro)\.svg/.test(f.imagem);
const lisa = (f) => f.imagem === 'none' || !/url\(/.test(f.imagem);

async function abrirPerfil(p) {
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel').waitFor();
}
const escolhida = (p) => p.locator('.escolha-textura [aria-checked="true"]').innerText();
async function escolher(p, nome) {
  await p.getByRole('radiogroup', { name: 'Textura do papel' }).getByRole('radio', { name: nome, exact: true }).click();
  await p.waitForFunction((v) => document.querySelector('.escolha-textura [aria-checked="true"]')?.textContent?.trim() === v, nome);
}
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}
async function sobrio(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de check verde`);
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${onde}: sem letra à mão nem texto torto`);
}

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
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
        await abrirPerfil(p);
        // a opção fica logo depois do tema
        const ordem = await p.locator('.perfil-painel .escolha-tema .rotulo').allInnerTexts();
        assert.deepEqual(ordem.slice(0, 2).map((t) => t.trim().toLowerCase()), ['tema', 'textura do papel'], `${sufixo}: a textura logo depois do tema (${ordem.join(', ')})`);
        assert.equal((await escolhida(p)).trim(), 'Com', `${sufixo}: "Com" escolhido de fábrica`);
        await sobrio(p, `${sufixo}, o perfil`);
        await capturar(p, `perfil-com-${sufixo}`);

        // sem a textura: lisa na hora, com o fundo e a sombra
        const antes = await folha(p);
        await escolher(p, 'Sem');
        const sem = await folha(p);
        assert.ok(lisa(sem), `${sufixo}: sem a textura, a folha fica lisa (${sem.imagem})`);
        assert.equal(sem.raiz, 'sem', `${sufixo}: a raiz leva data-textura="sem"`);
        assert.equal(sem.cor, antes.cor, `${sufixo}: o fundo da folha não muda`);
        assert.equal(sem.sombra, antes.sombra, `${sufixo}: a sombra da folha fica`);
        await capturar(p, `perfil-sem-${sufixo}`);
        for (let i = 0; i < 20 && (await preferencia(MARINA)) !== 'sem'; i++) await p.waitForTimeout(100);
        assert.equal(await preferencia(MARINA), 'sem', `${sufixo}: o servidor guardou "sem"`);
        assert.equal(await preferencia(RUI), undefined, `${sufixo}: a do Rui continua sem escolha`);

        // recarregando, continua lisa (a preferência), e o perfil diz "Sem"
        await p.keyboard.press('Escape');
        await p.reload();
        await liberada(p);
        await p.waitForFunction(() => document.documentElement.getAttribute('data-textura') === 'sem');
        assert.ok(lisa(await folha(p)), `${sufixo}: depois de recarregar, a folha continua lisa`);
        await abrirPerfil(p);
        assert.equal((await escolhida(p)).trim(), 'Sem', `${sufixo}: depois de recarregar, o perfil diz "Sem"`);
        await p.keyboard.press('Escape');
        await p.waitForTimeout(300);
        await capturar(p, `folha-sem-${sufixo}`);

        // o Rui, no mesmo roteiro, continua com a textura
        if (tela.nome === 'computador' && tema === 'light') {
          const rui = await abrir(navegador, s.url, RUI, { ...tela.opcoes, colorScheme: tema });
          assert.ok(comTextura(await folha(rui.p)), 'a escolha é da Marina: o Rui continua com a textura');
          assert.deepEqual(rui.erros, [], 'o Rui: sem erros na página');
          await rui.ctx.close();
        }

        // volta para "Com": a textura volta e, recarregando, fica
        await abrirPerfil(p);
        await escolher(p, 'Com');
        assert.ok(comTextura(await folha(p)), `${sufixo}: "Com" devolve a textura na hora`);
        for (let i = 0; i < 20 && (await preferencia(MARINA)) !== 'com'; i++) await p.waitForTimeout(100);
        assert.equal(await preferencia(MARINA), 'com', `${sufixo}: o servidor guardou "com"`);
        await p.keyboard.press('Escape');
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

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
