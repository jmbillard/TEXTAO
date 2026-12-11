// Ponta a ponta do Enviar da folha de escrita (#194), rodado à parte do vitest: `npm run e2e:enviar`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso (a Marina é redatora; o Davi, designer, não tem cadastro) e a lista de atrações com a "Brasa na Panela" (key
// BRASA). Nomes, e-mails e claquetes fictícios.
//
// #426: o Enviar do escrito virou parte da aprovação. A Marina (computador, claro) escreve o roteiro com uma arte na
// frase e um trecho inteiro de arte e manda para aprovar; a Lia aprova (com a claquete que o navegador propõe) e o
// roteiro vai sozinho para a fila: a folha diz "enviado" com a claquete, sem o botão Enviar, e ao lado aparecem o
// andamento da arte (a Produção nasceu na Entrada) e o envio. O Davi (computador, escuro) vê o roteiro na fila, "escrito
// no PROMeiro", com as duas artes na revisão. A Marina continua escrevendo: o texto mudado volta para aprovação, e a
// aprovação de novo faz a V2, que substitui a anterior na fila (o Davi vê uma ficha só); o histórico abre o envio com o
// que entrou marcado. No celular (claro e escuro), a folha enviada cabe, sem rolar para o lado e sem o Enviar. Sem
// "unha" e sem ✓ verde.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e o vídeo do Enviar (computador, claro).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:enviar
const assert = require('node:assert/strict');
const { mkdirSync, readdirSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, escolherNoBalao } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:enviar');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const DAVI = 'davi.rocha@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [{ nome: 'Brasa na Panela', chaves: ['BRASA'] }], redatores: ['Marina Teles'], editores: ['Caio Brandão'], pauta: [] };
// a data da exibição a poucos dias de hoje (#340): a data fixa (18/12) falhava entre 19 e 31/12, quando ela já tinha
// passado; a poucos dias, o app lê sempre o ano de agora (ou o seguinte, na virada), como a claquete de verdade
const dd = (d) => `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EXIBE = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 3);
const OUTRO_DIA = dd(new Date(EXIBE.getFullYear(), EXIBE.getMonth(), EXIBE.getDate() + 1));
const DIA = dd(EXIBE);
const DIA_ISO = iso(EXIBE);

const ENV_CADASTROS = {
  TEABLE_URL: 'http://teable-falso',
  TEABLE_TOKEN: 'falso',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
};
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [{ id: 'recE1', fields: { editor: 'Caio Brandão' } }], tblKeyEdi: [] };
const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return ok({ records: TABELAS[tabela] });
}

async function entrar(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
const semCheckVerde = async (p, onde) => assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de ✓ verde`);
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.enviar *, .escrita-lado *, .envio-aberto *')].filter((e) => {
      const c = getComputedStyle(e);
      const borda = parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor;
      const sombra = /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      return borda || sombra;
    }).map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
/** A aprovação do roteiro (#425, #426): a Marina manda e a Lia (administradora) aprova, com a claquete que o navegador
    dela proporia (a key da atração, a data do título e a versão lida nas artes); o aprovado vai sozinho para a fila. */
let API = '';
const CONFERIDA = () => ({ claquete: `BRASA ${DIA} (A)`, programa: 'Brasa na Panela', dataExibicao: DIA_ISO });
// #433: `liberada` é a resposta de "já foi liberada para exibição?", que a reaprovação pede (não: V2)
const pedirAprovacao = (id, email, acao, liberada) => fetch(`${API}/roteiros-escritos/${id}/aprovacao`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify({ acao, ...(acao === 'aprovar' ? { conferida: CONFERIDA() } : {}), ...(typeof liberada === 'boolean' ? { liberada } : {}) }) });
async function aprovar(id) {
  assert.equal((await pedirAprovacao(id, MARINA, 'mandar')).status, 200, 'mandou para aprovação');
  const r = await pedirAprovacao(id, LIA, 'aprovar');
  assert.equal(r.status, 200, 'aprovou');
  const feito = await r.json();
  assert.ok(feito.producao?.id && feito.fila, 'aprovado, a Produção nasceu e o roteiro foi para a fila');
  return feito;
}
const fichasNaFila = (p) => p.locator('.ficha[data-ancora^="ficha:"]');

async function aMarinaEnvia(navegador, url) {
  const video = CAPTURAS ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 1280, height: 800 } } } : {};
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light', ...video });
  await p.waitForSelector('.roteiros-escritos');
  await p.click('.novo-roteiro');
  await p.waitForSelector('.folha-escrita');
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  const id = decodeURIComponent(/#\/roteiros\/([\w-]+)$/.exec(p.url())[1]);
  // a locução com a arte na frase (Ctrl+U no selecionado) e um trecho inteiro de arte (Ctrl+U sem seleção)
  await p.keyboard.type('NESTE SÁBADO, OITO CHURRASQUEIROS', { delay: 8 });
  for (let i = 0; i < 'OITO CHURRASQUEIROS'.length; i++) await p.keyboard.press('Shift+ArrowLeft');
  await p.keyboard.press('ControlOrMeta+u');
  await p.keyboard.press('End');
  await p.keyboard.type(' NA BRASA.', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.press('Enter');
  await p.keyboard.type('AMANHÃ, NA BRASA', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.fill('.folha-escrita-titulo', `Brasa na Panela ${DIA}, a final`);
  // #433: a praça na folha, obrigatória para mandar para aprovar
  await escolherNoBalao(p.locator('.folha-escrita-praca'), 'RJ');
  await salvou(p);
  await p.waitForSelector('.artes-da-escrita .arte-da-escrita >> nth=1');
  await capturar(p, '01-folha-escrita');
  await aprovar(id);

  // aprovado: foi sozinho para a fila, com a claquete; o Enviar não aparece
  await p.waitForFunction((c) => document.querySelector('.folha-escrita-sobre')?.textContent?.includes(c), `BRASA ${DIA}`, { timeout: 10000 });
  assert.match(await p.locator('.folha-escrita-sobre').innerText(), new RegExp(`enviado · BRASA ${DIA}`, 'i'));
  assert.equal(await p.locator('.escrita-barra .escrita-enviar').count(), 0, 'sem o Enviar: a aprovação já mandou');
  await p.waitForSelector('.andamento-da-arte .passos-da-arte li');
  await p.waitForFunction(() => document.querySelectorAll('.lista-de-envios .envio-linha').length === 1, null, { timeout: 10000 });
  await semUnha(p, 'ao lado da folha enviada');
  await capturar(p, '03-folha-enviada');
  assert.deepEqual(erros, []);
  return { id, ctx, p };
}

async function oDaviNaFila(navegador, url, { ficha = 1, artes = 2 } = {}, nome) {
  // a Fila do designer (o "#/" abre o Hoje desde o #269)
  const { ctx, p, erros } = await entrar(navegador, url, '#/designer', DAVI, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await p.waitForSelector('.ficha .ficha-escrito');
  assert.equal(await fichasNaFila(p).count(), ficha, 'uma ficha só: o último envio');
  assert.match(await fichasNaFila(p).first().innerText(), new RegExp(`BRASA[\\s\\S]*escrito no PROMeiro`));
  await semCheckVerde(p, 'a fila');
  await capturar(p, `${nome}-fila-escuro`);
  // na revisão, as artes do texto: a da frase e o trecho inteiro
  await fichasNaFila(p).first().locator('.ficha-claquete').click();
  await p.waitForSelector('.texto .arte, .texto [data-arte], .texto u');
  await p.waitForFunction((n) => document.querySelectorAll('.lista-artes li, .artes li').length >= n, artes, { timeout: 8000 });
  await capturar(p, `${nome}-revisao-escuro`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function aMarinaReenvia({ p, ctx }) {
  await p.click('.texto-escrita');
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.press('Enter');
  await p.keyboard.type('E O PUDIM DA CIDA FECHA A NOITE.', { delay: 8 });
  await salvou(p);
  // o texto mudou depois de aprovado: volta para aprovação (#425); a Lia aprova de novo, e a V2 vai sozinha (#426)
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  await capturar(p, '06-de-volta-para-aprovacao');
  const id = decodeURIComponent(/#\/roteiros\/([\w-]+)$/.exec(p.url())[1]);
  assert.equal((await pedirAprovacao(id, LIA, 'aprovar')).status, 400, 'a reaprovação pede a resposta da liberação');
  const r = await pedirAprovacao(id, LIA, 'aprovar', false);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).producao?.nova, false, 'a mesma Produção: nenhuma outra nasce');
  await p.waitForFunction(() => /V2/.test(document.querySelector('.folha-escrita-sobre')?.textContent ?? ''), null, { timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.lista-de-envios .envio-linha').length === 2, null, { timeout: 10000 });
  // o histórico: o envio aberto com o que entrou desde o anterior
  await p.locator('.lista-de-envios .envio-linha').first().click();
  await p.waitForSelector('.envio-aberto .comparar-texto mark.entrou');
  assert.match(await p.locator('.envio-aberto mark.entrou').first().innerText(), /PUDIM DA CIDA/);
  await semUnha(p, 'o envio aberto');
  await capturar(p, '07-historico-do-envio');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.card-aberto', { state: 'detached' });
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho) renameSync(caminho, join(CAPTURAS, 'enviar-computador-claro.webm'));
}

async function noCelular(navegador, url, id) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { ...devices['iPhone 13'], colorScheme: tema });
    await p.waitForSelector('.folha-escrita .texto-escrita p');
    await p.waitForSelector('.andamento-da-arte .passos-da-arte li, .lista-de-envios .envio-linha');
    // #426: o aprovado já foi: nem o Enviar na barra do polegar (#198)
    assert.equal(await p.locator('.barra-do-polegar .polegar-enviar').count(), 0, 'sem o Enviar no polegar');
    await semRolagemDeLado(p, `a folha enviada no celular (${tema})`);
    await semUnha(p, `a folha no celular (${tema})`);
    await semCheckVerde(p, `a folha no celular (${tema})`);
    await capturar(p, `08-folha-celular-${tema}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

(async () => {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
  API = s.api;
  const navegador = await chromium.launch();
  try {
    for (const email of [MARINA, DAVI]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    const marina = await aMarinaEnvia(navegador, s.url);
    console.log('✔ aprovado, o roteiro vai sozinho para a fila: a folha mostra a claquete, o andamento e o envio, sem o Enviar');
    await oDaviNaFila(navegador, s.url, {}, '04');
    console.log('✔ o designer vê o roteiro na fila, "escrito no PROMeiro", com as duas artes (a da frase e o trecho inteiro)');
    await aMarinaReenvia(marina);
    console.log('✔ o texto mudado volta para aprovação; aprovado de novo, vira a V2; o histórico mostra o que entrou');
    await oDaviNaFila(navegador, s.url, { artes: 2 }, '05');
    console.log('✔ na fila, a V2 no lugar da anterior: uma ficha só');
    await noCelular(navegador, s.url, marina.id);
    console.log('✔ no celular, claro e escuro, a folha enviada cabe, sem rolar para o lado e sem o Enviar');
    if (CAPTURAS) for (const f of readdirSync(join(CAPTURAS, 'video'), { withFileTypes: true }).filter((f) => f.isFile())) console.log(`vídeo: ${f.name}`);
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
