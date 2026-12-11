// Ponta a ponta do nascimento da Produção na aprovação (#426, spec #421, ADR 0013), rodado à parte do vitest:
// `npm run e2e:nascimento-da-producao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres), SEM nenhum conector: nem o
// Trello, nem o Teable, nem o Teams; qualquer pedido para fora falha no servidor. O PROMeiro manda:
// - a Chefe (administradora: escreve, aprova e monta a pauta) escreve o roteiro do Show da Tarde com dois trechos de arte e
//   manda para aprovar; na página, o Aprovar da faixa: o roteiro vai sozinho para a fila (a folha diz "enviado", com a
//   claquete, e não há o Enviar) e a Produção nasce;
// - nas Produções, o card do Show na Entrada, com as duas artes, sem o Trello;
// - na Pauta de hoje, o Show em "para escalar" (sem dia); arrastado para o bloco da Elis, entra na pauta publicada e sai
//   da lista: a montagem da Pauta;
// - nada vaza, sem unha, sem check verde, sem rolagem de lado; tudo no escuro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:nascimento-da-producao
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, rolagemNosCantos, escolherNoBalao } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:nascimento-da-producao');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
// a atração do Show na lista do navegador: a claquete proposta no Aprovar é a key dela e a data do título
const VOCAB = { programas: [{ nome: 'Show da Tarde', chaves: ['SHOW DA TARDE'] }], redatores: [], editores: [], pauta: [] };
const ID = 'show-da-tarde-426';

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();


const pedir = (api) => (caminho, init = {}) => fetch(`${api}${caminho}`, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });

async function prepararTudo(api) {
  const chefe = pedir(api);
  await chefe('/eu/tour', { method: 'POST' });
  // a pauta de hoje, publicada: o Rui e a Elis escalados, sem nada ainda
  const posicoes = [
    { id: 'pos-rui', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [] },
    { id: 'pos-elis', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h53', demandas: [] },
  ];
  assert.equal((await chefe(`/montar-pauta?dia=${hoje}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status, 200, 'o rascunho de hoje');
  assert.equal((await chefe(`/montar-pauta/publicar?dia=${hoje}`, { method: 'POST' })).status, 200, 'publicar hoje');
  // o roteiro escrito no PROMeiro, com duas artes, mandado para aprovar
  assert.equal((await chefe('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: `Show da Tarde ${diaMes(mais(hoje, 1))}` }) })).status, 201);
}

async function abrir(navegador, url, hash, opcoes = {}, { relogio = true } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE }, viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(CHEFE), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  // o relógio a partir do meio-dia de hoje: da meia-noite às 6h, o dia da pauta ainda é o de ontem
  if (relogio) await p.clock.setSystemTime(new Date(sp(hoje, '12:00')));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const capturar = async (p, nome, fullPage = false) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage });
};
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
const unhas = (p, seletor) =>
  p.evaluate((s) =>
    [...document.querySelectorAll(s)]
      .filter((e) => {
        const c = getComputedStyle(e);
        return (parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      })
      .map((e) => e.className),
  seletor);
async function regrasDeUI(p, onde, seletor) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: sem check verde`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
  assert.deepEqual(await unhas(p, seletor), [], `${onde}: sem unha`);
  await semRolagemDeLado(p, onde);
}

async function aprovarNaPagina(navegador, url, api) {
  // a sala do roteiro (o WebSocket) com o relógio de verdade
  const { ctx, p, erros } = await abrir(navegador, url, `#/roteiros/${ID}`, {}, { relogio: false });
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  // a Chefe escreve na folha (a sala guarda o texto): a arte na frase (Ctrl+U no selecionado) e um trecho de arte
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  await p.keyboard.type('NESTA TARDE, AO VIVO.', { delay: 8 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('O SHOW DA PRAÇA', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.keyboard.press('Enter');
  await p.keyboard.type('HOJE, 15H', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.waitForSelector('.artes-da-escrita .arte-da-escrita >> nth=1');
  // #433: a praça na folha, obrigatória para mandar para aprovar
  await escolherNoBalao(p.locator('.folha-escrita-praca'), 'RJ');
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
  assert.equal((await pedir(api)(`/roteiros-escritos/${ID}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) })).status, 200, 'mandou para aprovar');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  assert.equal(await p.locator('.escrita-barra .escrita-enviar').count(), 0, 'em aprovação: sem o Enviar');
  await capturar(p, '01-para-aprovar-escuro');
  await p.click('.escrita-aprovar');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="aprovado"]', { timeout: 10000 });
  // aprovado: foi sozinho para a fila, com a claquete, e a Produção nasceu (o aviso diz)
  await p.waitForFunction(() => /enviado/.test(document.querySelector('.folha-escrita-sobre')?.textContent ?? ''), null, { timeout: 10000 });
  await p.waitForSelector('.avisos .aviso');
  assert.match(await p.locator('.avisos .aviso').first().innerText(), /Entrada da arte[\s\S]*para escalar/);
  assert.equal(await p.locator('.escrita-barra .escrita-enviar').count(), 0, 'aprovado: sem o Enviar');
  await p.waitForSelector('.andamento-da-arte .passos-da-arte li');
  await regrasDeUI(p, 'o aprovado', '.escrita-lado *, .escrita-aprovacao *');
  await capturar(p, '02-aprovado-escuro');
  const fila = (await (await pedir(api)('/roteiros')).json()).find((x) => x.escritoDe === ID);
  assert.ok(fila, 'a cópia do aprovado na fila');
  assert.equal(fila.trello?.estado, 'herdado', 'a cópia já tem a Produção');
  assert.deepEqual(erros, []);
  await ctx.close();
  return fila.meta.claquete;
}

async function naEntrada(navegador, url, claquete) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/designer/producoes');
  const card = p.locator('.quadro-coluna[data-coluna="entrada"] .prod-card', { has: p.locator('.prod-claquete', { hasText: claquete }) });
  await card.waitFor({ timeout: 15000 });
  assert.match(await card.locator('.barra-das-artes-conta').first().innerText(), /\/2$/, 'as duas artes marcadas');
  await regrasDeUI(p, 'a Entrada', '.prod-card, .prod-card *');
  await card.scrollIntoViewIfNeeded();
  await capturar(p, '03-na-entrada-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function naPauta(navegador, url, claquete) {
  const { ctx, p, erros } = await abrir(navegador, url, `#/pauta/dia/${hoje}`);
  await p.locator('.pauta-sanfona').waitFor();
  const lista = p.locator('.pauta-para-escalar');
  await lista.waitFor();
  const cartao = lista.locator('.coluna-claquete', { hasText: claquete });
  await cartao.waitFor();
  assert.equal(await p.locator('.pauta-falha').count(), 0, 'sem a falha do Teable');
  await regrasDeUI(p, 'o "para escalar"', '.pauta-para-escalar *, .pauta-turno-editor');
  await capturar(p, '04-para-escalar-escuro');
  // a montagem: arrastar para o bloco da Elis
  const alvo = p.locator('.pauta-dia-aberto .pauta-turno-editor[data-editor="Elis Furtado"]');
  await p.waitForTimeout(900);
  await alvo.scrollIntoViewIfNeeded();
  const de = await cartao.boundingBox();
  const para = await alvo.boundingBox();
  await p.mouse.move(de.x + 60, de.y + de.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(de.x + 60 + ((para.x + 80 - de.x - 60) * i) / 12, de.y + de.height / 2 + ((para.y + 20 - de.y - de.height / 2) * i) / 12);
  await p.waitForFunction(() => document.querySelector('.pauta-turno-editor.sobre'));
  await p.mouse.up();
  // a claquete no bloco da Elis (o código das versões vai à parte, no fim)
  const base = claquete.replace(/\s*\([A-Z]+\)$/, '');
  await p.waitForFunction((c) => [...document.querySelectorAll('.pauta-turno-editor[data-editor="Elis Furtado"] .pauta-texto')].some((e) => e.textContent.includes(c)), base, { timeout: 10000 }).catch(async (e) => {
    console.log('ELIS', await p.locator('.pauta-dia-aberto').innerText());
    throw e;
  });
  await p.waitForFunction((c) => ![...document.querySelectorAll('.pauta-para-escalar .coluna-claquete')].some((e) => e.textContent.includes(c)), claquete);
  await regrasDeUI(p, 'a Pauta montada', '.pauta-turno-editor, .pauta-turno-editor *');
  await capturar(p, '05-montada-na-pauta-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: CHEFE } });
  await prepararTudo(s.api);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const claquete = await aprovarNaPagina(navegador, s.url, s.api);
    console.log(`ok: aprovado na página, ${claquete} foi sozinho para a fila, sem o Enviar`);
    await naEntrada(navegador, s.url, claquete);
    console.log('ok: a Produção nasceu na Entrada, com as duas artes, sem o Trello');
    await naPauta(navegador, s.url, claquete);
    console.log('ok: no "para escalar" da Pauta, e arrastada para a Elis: a Pauta montada');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
