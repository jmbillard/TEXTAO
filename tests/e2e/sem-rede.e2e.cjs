// Ponta a ponta da rede que cai com a página aberta, rodado à parte do vitest: `npm run e2e:sem-rede`.
//
// As telas sob demanda (#477) são arquivos separados só no site compilado: aqui sobe o servidor com o `vite build` numa
// pasta temporária, sem o Vite de desenvolvimento. Confere:
// - a rede cai antes do adiantamento das outras telas, com a pessoa escrevendo: a página não recarrega, o texto segue
//   na folha e chega ao servidor quando a rede volta;
// - com a rede fora, a pessoa só apaga: a marca diz que falta salvar, e fechar pergunta, até o servidor gravar;
// - sem rede, a tela pedida mostra o aviso da tela que não abriu, sem recarregar; com a rede de volta, o "Tentar de
//   novo" abre;
// - a versão trocou e os arquivos da velha sumiram: o adiantamento que falha não recarrega; a tela pedida recarrega uma
//   vez e abre.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:sem-rede
// Com DIST=pasta, usa um build pronto.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:sem-rede');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const ID = 'sem-rede-1';
const FRASE = 'ESCRITO SEM CONEXÃO NENHUMA.';
/** O adiantamento começa 2,5 s depois do load; aqui ele já tentou e falhou. */
const DEPOIS_DO_ADIANTAMENTO = 7000;

/** O servidor com o site compilado, numa porta que cai e volta. `rede.semArquivos`: os arquivos da versão velha sumiram,
    até a página ser pedida de novo. */
async function subir(dist, pasta) {
  const { abrirBanco, criarApp } = await import(join(RAIZ, 'servidor', 'app.mjs'));
  const semSair = async (url) => {
    throw new Error(`o teste não sai para a rede: ${url}`);
  };
  const db = abrirBanco(join(pasta, 'roteirista.db'));
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE }, teste: true, estaticos: dist, buscarNoGitHub: semSair, buscarNoTeams: semSair, buscarNoN8n: semSair, buscarNoTeable: semSair });
  await app.tabelasProntas;
  const rede = { semArquivos: false, sumidos: 0 };
  const comoAChefe = (req) => (req.headers['cf-access-authenticated-user-email'] = CHEFE);
  const servidor = createServer((req, res) => {
    comoAChefe(req);
    if (req.url === '/') rede.semArquivos = false;
    if (rede.semArquivos && req.url.startsWith('/assets/')) {
      rede.sumidos++;
      return res.writeHead(404, { 'cache-control': 'no-store' }).end();
    }
    app(req, res);
  });
  servidor.on('upgrade', (req, socket, head) => (comoAChefe(req), app.upgrade(req, socket, head)));
  const conexoes = new Set();
  servidor.on('connection', (s) => (conexoes.add(s), s.on('close', () => conexoes.delete(s))));
  const cair = () =>
    new Promise((ok) => {
      servidor.close(ok);
      for (const s of conexoes) s.destroy();
    });
  await new Promise((ok) => servidor.listen(0, ok));
  const porta = servidor.address().port;
  return {
    url: `http://localhost:${porta}/`,
    rede,
    cair,
    voltar: () => new Promise((ok) => servidor.listen(porta, ok)),
    async descer() {
      if (servidor.listening) await cair();
      db.close?.();
    },
  };
}

async function abrir(navegador, s, hash) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  const falhas = [];
  p.on('requestfailed', (r) => r.url().includes('/assets/') && falhas.push(r.url()));
  await p.goto(`${s.url}${hash}`);
  await p.locator('.barra-topo .perfil').waitFor();
  await p.evaluate(() => (window.mesmaPagina = true));
  return { ctx, p, falhas, mesma: () => p.evaluate(() => window.mesmaPagina === true).catch(() => false) };
}
const naoAbriu = (p) => p.locator('.protecao-da-tela', { hasText: 'Esta tela não abriu' });
const roteiros = (p) => p.getByRole('button', { name: 'Novo roteiro' }).first();

async function escrevendo(navegador, s) {
  const r = await fetch(`${s.url}api/roteiros-escritos`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ID, titulo: 'Título Fictício' }) });
  assert.equal(r.status, 201, `criar o roteiro: ${await r.text()}`);

  const { ctx, p, falhas, mesma } = await abrir(navegador, s, `#/roteiros/${ID}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await s.cair();
  await p.locator('.texto-escrita > p').last().click();
  await p.keyboard.press('Control+End');
  await p.keyboard.type(FRASE, { delay: 15 });
  await p.waitForTimeout(DEPOIS_DO_ADIANTAMENTO);
  assert.ok(await mesma(), 'escrevendo sem rede, a página não recarrega');
  assert.ok(falhas.length, 'o adiantamento tentou com a rede fora');
  assert.match(await p.locator('.texto-escrita').innerText(), new RegExp(FRASE));

  await s.voltar();
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 40000 });
  assert.ok(await mesma(), 'a rede voltou sem recarregar');
  let guardado = '';
  for (let i = 0; i < 40 && !guardado.includes(FRASE); i++) {
    await p.waitForTimeout(250);
    guardado = JSON.stringify(await (await fetch(`${s.url}api/roteiros/${ID}`)).json());
  }
  assert.ok(guardado.includes(FRASE), 'o que foi escrito sem rede chegou ao servidor');
  await ctx.close();
}

/** Só apagar sem rede (#650): a marca diz que falta salvar, e fechar pergunta; com o banco igual à folha, "salvo". */
async function apagando(navegador, s) {
  const id = 'sem-rede-2';
  const marca = (p, qual) => p.waitForSelector(`.escrita-salvo[data-salvamento="${qual}"]`, { timeout: 40000 });
  const noServidor = async () => (await (await fetch(`${s.url}api/roteiros/${id}`)).json()).doc.content.map((t) => (t.content ?? []).map((x) => x.text).join('')).join('|');
  assert.equal((await fetch(`${s.url}api/roteiros-escritos`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })).status, 201);
  const { ctx, p } = await abrir(navegador, s, `#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await p.locator('.texto-escrita > p').last().click();
  await p.keyboard.type('ABCDEF', { delay: 15 });
  await p.waitForFunction(() => document.querySelector('.escrita-salvo').dataset.salvamento === 'salvo');
  assert.equal(await noServidor(), 'ABCDEF');

  await s.cair();
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Backspace');
  await marca(p, 'erro');
  assert.equal(await p.locator('.texto-escrita').innerText(), 'ABCD');
  const perguntou = p.waitForEvent('dialog');
  await p.close({ runBeforeUnload: true });
  const pergunta = await perguntou;
  assert.equal(pergunta.type(), 'beforeunload');
  await pergunta.dismiss();

  await s.voltar();
  await marca(p, 'salvo');
  assert.equal(await noServidor(), 'ABCD');
  // tudo gravado: fechar não pergunta
  const fechou = p.waitForEvent('close');
  await p.close({ runBeforeUnload: true });
  await fechou;
  await ctx.close();
}

async function pedindoATela(navegador, s) {
  const { ctx, p, mesma } = await abrir(navegador, s, '#/hoje');
  await s.cair();
  await p.evaluate(() => (location.hash = '#/roteiros'));
  await naoAbriu(p).waitFor({ timeout: 10000 });
  assert.equal(await p.locator('.barra-topo').count(), 1, 'o topo fica');
  await p.waitForTimeout(DEPOIS_DO_ADIANTAMENTO);
  assert.ok(await mesma(), 'sem rede, a tela pedida não recarrega a página');
  await s.voltar();
  await naoAbriu(p).getByRole('button', { name: 'Tentar de novo' }).click();
  await roteiros(p).waitFor({ timeout: 10000 });
  assert.ok(await mesma(), 'o "Tentar de novo" abre sem recarregar');
  await ctx.close();
}

async function versaoTrocada(navegador, s) {
  const { ctx, p, mesma } = await abrir(navegador, s, '#/hoje');
  s.rede.semArquivos = true;
  await p.waitForTimeout(DEPOIS_DO_ADIANTAMENTO);
  assert.ok(s.rede.sumidos, 'o adiantamento pediu os arquivos que sumiram');
  assert.ok(await mesma(), 'o adiantamento que falha não recarrega');
  await p.evaluate(() => (location.hash = '#/roteiros'));
  await roteiros(p).waitFor({ timeout: 15000 });
  assert.equal(await mesma(), false, 'a tela pedida que sumiu do servidor recarrega a página');
  await ctx.close();
}

(async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-'));
  let navegador, s;
  try {
    const dist = process.env.DIST || join(pasta, 'dist');
    if (!process.env.DIST) await (await import('vite')).build({ root: RAIZ, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
    s = await subir(dist, pasta);
    // sem o convite do tour por cima das telas
    await fetch(`${s.url}api/eu/tour`, { method: 'POST' });
    navegador = await chromium.launch();
    const so = process.env.PARTE;
    for (const [nome, parte] of Object.entries({ escrevendo, apagando, pedindoATela, versaoTrocada })) {
      if (so && so !== nome) continue;
      await parte(navegador, s);
      console.log(`${nome}: certo`);
    }
  } finally {
    await navegador?.close();
    await s?.descer();
    rmSync(pasta, { recursive: true, force: true });
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
