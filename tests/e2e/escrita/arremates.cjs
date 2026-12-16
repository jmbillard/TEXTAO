// Ponta a ponta dos arremates da folha de escrita (#460, a fatia F11), rodado à parte do vitest:
// `PARTE=arremates npm run e2e:escrita`.
//
// A Marina abre um roteiro fictício com a pasta do material citada e um arquivo escrito sem ela. No computador: o cursor
// de 2 px na cor do texto; o arquivo mostra o caminho inteiro, a pasta proposta vem antes do nome, apagada, e o
// "confirmar a pasta" põe o caminho no texto; o arquivo sem pasta nenhuma pede a pasta ("falta a pasta") num balão; a
// imagem do roteiro se arrasta e abre em tela cheia; o rodapé tem folga e respeita a área segura. No celular, a barra
// do polegar e o rodapé são um bloco só, com o mesmo fundo.
//
// Nomes e textos fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=arremates npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { MARINA, subirEscrita } = require('./comum.cjs');
const { semCheckVerde, semUnha } = require('../coerencia.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
/** Um PNG de 1 × 1, para a imagem do roteiro. */
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const P = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const COM_PASTA = {
  type: 'doc',
  content: [
    P('producao', 'MATERIAL NO MC, CAMINHO:'),
    P('producao', 'Projects/Brasa/BRUTOS/EP08'),
    P('producao', 'BRASA_EP08_v2.mxf'),
    P('locucao', 'NESTE SÁBADO, A BRASA DECIDE.'),
    { type: 'paragraph', attrs: { tipo: 'edicao', confirmado: true }, content: [{ type: 'text', text: '00:02 Abre no fogo ' }, { type: 'imagem', attrs: { src: PNG } }] },
  ],
};
const SEM_PASTA = { type: 'doc', content: [P('producao', 'Arquivo: CLIPE_07.mov'), P('locucao', 'A FINAL É AO VIVO.')] };

async function semear(como, id, doc) {
  const m = como(MARINA);
  assert.equal((await m('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'BRASA(FINAL)6/12' }) })).status, 201);
  const r = await (await m(`/roteiros/${id}`)).json();
  const put = await m(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca: 'G5', duracaoAlvoSeg: 30 }, doc }, nArtes: 0 }) });
  assert.equal(put.status, 200);
}

async function entrar(navegador, url, id, { celular = false, tema = 'light' } = {}) {
  const { devices } = require('playwright');
  const aparelho = celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } };
  const ctx = await navegador.newContext({ ...aparelho, colorScheme: tema, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita[contenteditable="true"]', { timeout: 20000 });
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const textoDe = (p, i) => p.locator('.texto-escrita > p').nth(i).evaluate((e) => e.textContent.replace(/[⁠-⁤]/g, ''));

async function noComputador(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, 'arremates-com-pasta');

  // o cursor: 2 px, na cor do texto, no lugar do cursor do navegador
  await p.locator('.texto-escrita > p').nth(3).click();
  await p.waitForSelector('.cursor-do-texto', { state: 'visible' });
  const cursor = await p.evaluate(() => {
    const c = document.querySelector('.cursor-do-texto');
    const t = document.querySelector('.texto-escrita');
    return { largura: c.getBoundingClientRect().width, cor: getComputedStyle(c).backgroundColor, caret: getComputedStyle(t).caretColor, texto: getComputedStyle(t.querySelectorAll(':scope > p')[3]).color };
  });
  assert.equal(cursor.largura, 2, 'o cursor tem 2 px');
  assert.equal(cursor.cor, cursor.texto, 'na cor do texto do trecho');
  assert.equal(cursor.caret, 'rgba(0, 0, 0, 0)', 'o cursor do navegador some');

  // o arquivo: o caminho inteiro, com a pasta mais clara; a pasta proposta antes do nome e o "confirmar a pasta" depois
  await p.waitForSelector('.caminho-proposto');
  assert.match(await p.locator('.caminho-proposto').innerText(), /Projects\/Brasa\/BRUTOS\/EP08\//);
  const confirmar = p.locator('.confirmar-caminho');
  assert.equal((await confirmar.innerText()).trim(), 'confirmar a pasta');
  assert.equal(await confirmar.evaluate((e) => getComputedStyle(e).textDecorationLine), 'none', 'sem sublinhado parado');
  await semUnha(p, 'o caminho proposto', '.folha-escrita *');
  await semCheckVerde(p, 'o caminho proposto');
  await capturar(p, '01-caminho-proposto-1440-claro');
  await confirmar.click();
  await p.waitForFunction(() => !document.querySelector('.confirmar-caminho'));
  assert.equal(await textoDe(p, 2), 'Projects/Brasa/BRUTOS/EP08/BRASA_EP08_v2.mxf', 'a pasta confirmada entra no texto');

  // o clique na ficha do arquivo põe o cursor nela, sem trocar a fonte
  const ficha = p.locator('.texto-escrita > p').nth(2).locator('.ficha-do-texto-arquivo').last();
  const fonte = await ficha.evaluate((e) => getComputedStyle(e).fontFamily);
  await ficha.click();
  await p.waitForSelector('.ficha-do-texto-arquivo.ficha-em-edicao');
  assert.equal(await p.locator('.ficha-em-edicao').last().evaluate((e) => getComputedStyle(e).fontFamily), fonte, 'a ficha não troca de fonte ao clicar');
  await capturar(p, '02-ficha-em-edicao-1440-claro');

  // a imagem: se arrasta (o nó selecionável e arrastável) e o clique abre em tela cheia
  const img = p.locator('.texto-escrita img.imagem-roteiro');
  assert.equal(await img.getAttribute('draggable'), 'true', 'a imagem se arrasta');
  await img.click();
  await p.waitForSelector('.imagem-tela-cheia');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.imagem-tela-cheia', { state: 'detached' });

  // o rodapé: a folga embaixo e dos lados
  const rodape = await p.evaluate(() => {
    const s = getComputedStyle(document.querySelector('footer.rodape-da-escrita'));
    return { baixo: parseFloat(s.paddingBottom), esquerda: parseFloat(s.paddingLeft), altura: document.querySelector('footer.rodape-da-escrita').getBoundingClientRect().height };
  });
  assert.ok(rodape.baixo >= 8 && rodape.esquerda >= 24 && rodape.altura >= 34, `o rodapé com folga (${JSON.stringify(rodape)})`);
  assert.deepEqual(erros, []);
  await ctx.close();

  // o arquivo sem pasta nenhuma: o "falta a pasta" abre o balão, que pede o caminho inteiro
  const sem = await entrar(navegador, url, 'arremates-sem-pasta');
  const falta = sem.p.locator('.confirmar-caminho', { hasText: 'falta a pasta' });
  await falta.waitFor();
  await falta.click();
  const balao = sem.p.locator('.balao-do-caminho');
  await balao.waitFor();
  await balao.locator('input').fill('CLIPE_07.mov');
  await balao.locator('button', { hasText: 'Usar o caminho' }).click();
  assert.match(await balao.innerText(), /Cole o caminho inteiro, com as pastas\./);
  await capturar(sem.p, '03-falta-a-pasta-1440-claro');
  await balao.locator('input').fill('/Volumes/BRUTOS/FINAL/CLIPE_07.mov');
  await balao.locator('button', { hasText: 'Usar o caminho' }).click();
  await balao.waitFor({ state: 'detached' });
  assert.equal(await textoDe(sem.p, 0), 'Arquivo: /Volumes/BRUTOS/FINAL/CLIPE_07.mov');
  assert.deepEqual(sem.erros, []);
  await sem.ctx.close();
  console.log('ok: o cursor de 2 px, o caminho inteiro com a pasta proposta e o "confirmar a pasta", o "falta a pasta", a imagem e o rodapé');
}

async function noCelular(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, 'arremates-com-pasta', { celular: true });
  await p.locator('.texto-escrita > p').nth(3).click();
  await p.waitForSelector('.barra-do-polegar');
  await p.waitForTimeout(400);
  const bloco = await p.evaluate(() => {
    const b = document.querySelector('.barra-do-polegar').getBoundingClientRect();
    const r = document.querySelector('footer.rodape-da-escrita').getBoundingClientRect();
    const fundo = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
    return { baseDaBarra: b.bottom, topoDoRodape: r.top, barra: fundo('.barra-do-polegar'), rodape: fundo('footer.rodape-da-escrita') };
  });
  assert.ok(Math.abs(bloco.baseDaBarra - bloco.topoDoRodape) <= 1, `a barra encosta no rodapé (${JSON.stringify(bloco)})`);
  assert.equal(bloco.barra, bloco.rodape, 'a barra e o rodapé com o mesmo fundo');
  assert.ok(!/rgba\(.*, 0\)$/.test(bloco.barra), 'o fundo fechado');
  await capturar(p, '04-bloco-do-polegar-390-claro');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: no celular, a barra do polegar e o rodapé num bloco só');
}

async function principal() {
  const { chromium } = require('playwright');
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await como(MARINA)('/eu/tour', { method: 'POST' });
  await semear(como, 'arremates-com-pasta', COM_PASTA);
  await semear(como, 'arremates-sem-pasta', SEM_PASTA);
  const navegador = await chromium.launch();
  try {
    await noComputador(navegador, s.url);
    await noCelular(navegador, s.url);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
