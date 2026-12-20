// Ponta a ponta da decupagem colada (#592), rodado à parte do vitest: `PARTE=decupagem-colada npm run e2e:escrita`.
//
// Quem decupa cola na folha o texto que fez assistindo ao material: de um documento (uma linha por TC, com linhas em
// branco entre os itens) ou de uma planilha (a tabela, com o TC, quem fala e o texto). Na folha com texto e na folha
// vazia, cada linha vira um trecho com o palpite certo (a imagem na edição, quem fala na sonora) e a Decupagem da lateral
// mostra cada TC: a fala com quem fala, o intervalo pela entrada, a origem com o ponto que vale para a fala de baixo. O
// número que não é TC ("10.000 PESSOAS") fica de fora, e o "00:" do TC de saída nunca vira o negrito de quem fala. No
// computador (1440) e no celular (390, pela folha que sobe), no claro e no escuro, sem unha, sem ✓ verde e sem rolagem
// de lado. As decupagens são fictícias.
//
// Com CAPTURAS=pasta, grava as capturas de antes e de depois de colar (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { rolagemNosCantos, semCheckVerde, semRolagemDeLado, semUnha } = require('../coerencia.cjs');
const { LIA, MARINA, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem-colada npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: ['Marina Teles'], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

const p = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const COM_TEXTO = { type: 'doc', content: [p('locucao', 'NESTE SÁBADO, A BRASA DECIDE.')] };
const VAZIA = { type: 'doc', content: [{ type: 'paragraph' }] };

/** A decupagem de um documento: uma linha por TC, com linhas em branco entre os itens. */
const DO_DOCUMENTO = [
  '00:02 Fogo acendendo na churrasqueira',
  '',
  '01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final.',
  '02:10 – 02:14 Seu Arlindo: Valeu a pena.',
  '',
  '00:08:23:18 - 00:08:29:20 Plano aberto do palco',
  '(Cap.77/bl03) 03.59',
  'Fulana: Eu volto amanhã.',
  '10.000 PESSOAS NO ESTÁDIO',
].join('\n');
/** A decupagem de uma planilha: o TC (com a saída na segunda coluna, quando há), quem fala e o texto. */
const LINHAS = [
  ['00:02', '', 'Fogo acendendo na churrasqueira'],
  ['01:50', 'Seu Arlindo', 'Eu treinei o ano inteiro para esta final.'],
  ['00:12:41:08', '00:12:44:02', 'Plano aberto da churrasqueira'],
];
const DA_PLANILHA = {
  html: `<meta charset="utf-8"><google-sheets-html-origin><table><tbody>${LINHAS.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
  texto: LINHAS.map((l) => l.join('\t')).join('\n'),
};

let n = 0;
async function novoRoteiro(api, doc) {
  const id = `decupagem-colada-${++n}`;
  const r = await fetch(`${api}/roteiros-escritos`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': MARINA }, body: JSON.stringify({ id, titulo: 'Desafio da Brasa, a decupagem', doc, meta: {}, nArtes: 0 }) });
  assert.equal(r.status, 201);
  return id;
}

async function abrir(navegador, url, id, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/roteiros/${id}`);
  await pg.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await pg.waitForTimeout(500);
  return { ctx, pg, erros };
}

async function capturar(pg, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

async function coerente(pg, onde) {
  await semCheckVerde(pg, onde);
  await semUnha(pg, onde);
  await semRolagemDeLado(pg, onde);
  assert.deepEqual(await rolagemNosCantos(pg), [], `${onde}: nenhuma barra de rolagem sobre canto arredondado`);
}

/** Cola no fim da folha (numa linha nova, se já tem texto), como o Ctrl+V. */
async function colar(pg, { html = '', texto }) {
  await pg.locator('.texto-escrita').click();
  await pg.keyboard.press('Control+End');
  if ((await pg.locator('.texto-escrita').innerText()).trim()) await pg.keyboard.press('Enter');
  await pg.evaluate(
    ({ html, texto }) => {
      const dt = new DataTransfer();
      if (html) dt.setData('text/html', html);
      dt.setData('text/plain', texto);
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
    },
    { html, texto },
  );
  await pg.waitForSelector('.decupagem-tcs [data-tc]', { state: 'attached' });
  await pg.waitForTimeout(600);
}

/** Os trechos com texto da folha: o tipo (com "?" no palpite) e o texto. */
const trechos = (pg) => pg.locator('.texto-escrita p').evaluateAll((ps) => ps.filter((x) => x.textContent.trim()).map((x) => [`${x.dataset.tipo}${x.dataset.confirmado === 'true' ? '' : '?'}`, x.textContent]));
/** Os TCs da Decupagem, na ordem: o TC e o texto do item numa linha (ao lado, com o "N de M" no fim; na folha que sobe,
    sem ele). */
const tcs = (pg, onde) => pg.locator(`${onde} .decupagem-tcs [data-tc]`).evaluateAll((bs) => bs.map((b) => [b.dataset.tc, b.innerText.replace(/\s+/g, ' ').trim()]));

/** A decupagem do documento na lista: a imagem, a fala com quem fala, a origem com o ponto e o intervalo pela entrada. */
async function listaDoDocumento(pg, onde, sufixo) {
  const lidos = await tcs(pg, onde);
  assert.deepEqual(lidos.map(([tc]) => tc), ['00:00:02:00', '00:01:50:00', '00:02:10:00', '00:03:59:00', '00:08:23:18'], `${sufixo}: um TC por linha, na ordem do material, sem o 10.000 (${JSON.stringify(lidos)})`);
  // P39: o TC inteiro, com a saída quando o texto dá ("entrada – saída"), e a conta da lista ao lado (na folha que sobe, sem ela)
  assert.match(lidos[0][1], /^00:00:02:00 Fogo acendendo na churrasqueira(?: 1 de 5)?$/, `${sufixo}: a imagem`);
  assert.match(lidos[1][1], /^00:01:50:00 Eu treinei o ano inteiro para esta final\. Seu Arlindo(?: 2 de 5)?$/, `${sufixo}: a fala com quem fala`);
  assert.match(lidos[2][1], /^00:02:10:00 – 00:02:14:00 Valeu a pena\. Seu Arlindo(?: 3 de 5)?$/, `${sufixo}: o intervalo com quem fala`);
  assert.match(lidos[3][1], /^00:03:59:00 Eu volto amanhã\. Fulana(?: 4 de 5)?$/, `${sufixo}: a origem com o ponto vale para a fala de baixo`);
  assert.match(lidos[4][1], /^00:08:23:18 – 00:08:29:20 Plano aberto do palco(?: 5 de 5)?$/, `${sufixo}: o intervalo da imagem`);
}

/** A tela do roteiro (a revisão) com a decupagem: o negrito de quem fala é o nome, nunca o "00:" do TC de saída. */
async function naTelaDoRoteiro(navegador, s, tema) {
  const sufixo = `roteiro 1440 ${tema === 'light' ? 'claro' : 'escuro'}`;
  const id = `decupagem-colada-revisao-${++n}`;
  const agora = new Date().toISOString();
  const meta = { claquete: 'CHAMADA_DESAFIO_DA_BRASA', titulo: 'Desafio da Brasa', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: agora.slice(0, 10), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: '', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const linhas = [...DO_DOCUMENTO.split('\n').filter(Boolean), 'BL 01 - 00:08:23:18 - 00:08:29:20 no palco'];
  const doc = { type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) };
  const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  assert.ok(r.ok, `${sufixo}: o roteiro da revisão (${r.status})`);
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: 1440, height: 900 }, colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.route('**/api/vocabulario', (x) => x.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${s.url}#/r/${id}`);
  // a Decupagem da revisão fica na seção embaixo do texto (#248): lá e no texto, quem fala é nome
  await pg.waitForSelector('.area article .decupagem td.fala', { timeout: 45000 });
  await pg.waitForTimeout(600);
  const naSecao = (await pg.locator('.area article .decupagem td.fala small').allInnerTexts()).filter((q) => q.trim());
  assert.ok(naSecao.length && !naSecao.some((q) => /^\s*\d/.test(q)), `${sufixo}: na Decupagem embaixo do texto, quem fala é nome, nunca o TC (${naSecao.join(' | ')})`);
  const noTexto = await pg.locator('.area .folha .quem').allInnerTexts();
  assert.ok(noTexto.length && !noTexto.some((q) => /^\s*\d/.test(q)), `${sufixo}: no texto, o negrito de quem fala é o nome (${noTexto.join(' | ')})`);
  await coerente(pg, sufixo);
  await capturar(pg, `colar-roteiro-1440-${tema === 'light' ? 'claro' : 'escuro'}`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A planilha: uma linha de texto por linha da planilha, com o palpite, e um TC por linha na lista. */
async function planilhaCerta(pg, onde, sufixo) {
  const t = (await trechos(pg)).filter(([, x]) => /^\d/.test(x));
  assert.deepEqual(t, [
    ['edicao?', '00:02 Fogo acendendo na churrasqueira'],
    ['sonora?', '01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final.'],
    ['edicao?', '00:12:41:08 - 00:12:44:02 Plano aberto da churrasqueira'],
  ], `${sufixo}: um trecho por linha da planilha`);
  const lidos = await tcs(pg, onde);
  assert.deepEqual(lidos.map(([tc]) => tc), ['00:00:02:00', '00:01:50:00', '00:12:41:08'], `${sufixo}: um TC por linha`);
  assert.match(lidos[1][1], /^00:01:50:00 Eu treinei o ano inteiro para esta final\. Seu Arlindo(?: 2 de 3)?$/, `${sufixo}: quem fala, da coluna do meio`);
  assert.match(lidos[2][1], /^00:12:41:08 – 00:12:44:02 Plano aberto da churrasqueira(?: 3 de 3)?$/, `${sufixo}: o intervalo, da primeira e da segunda coluna`);
}

async function noComputador(navegador, s, tema) {
  const t = tema === 'light' ? 'claro' : 'escuro';
  const opcoes = { viewport: { width: 1440, height: 900 }, colorScheme: tema };
  // o documento, na folha com texto
  {
    const sufixo = `documento 1440 ${t}`;
    const { ctx, pg, erros } = await abrir(navegador, s.url, await novoRoteiro(s.api, COM_TEXTO), opcoes);
    await pg.waitForSelector('.escrita-lado .decupagem-na-lateral');
    await capturar(pg, `colar-documento-1440-${t}-antes`);
    await colar(pg, { texto: DO_DOCUMENTO });
    const t2 = (await trechos(pg)).slice(1);
    assert.deepEqual(t2.map(([tipo]) => tipo), ['edicao?', 'sonora?', 'sonora?', 'edicao?', 'texto?', 'sonora?', 'locucao?'], `${sufixo}: um trecho por linha, sem as linhas em branco, com o palpite (${JSON.stringify(t2)})`);
    await listaDoDocumento(pg, '.decupagem-na-lateral', sufixo);
    await coerente(pg, sufixo);
    await capturar(pg, `colar-documento-1440-${t}-depois`);
    assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
    await ctx.close();
  }
  // a planilha, na folha com texto e na folha vazia
  for (const [nome, doc] of [['com-texto', COM_TEXTO], ['vazia', VAZIA]]) {
    const sufixo = `planilha ${nome} 1440 ${t}`;
    const { ctx, pg, erros } = await abrir(navegador, s.url, await novoRoteiro(s.api, doc), opcoes);
    await capturar(pg, `colar-planilha-${nome}-1440-${t}-antes`);
    await colar(pg, DA_PLANILHA);
    await planilhaCerta(pg, '.decupagem-na-lateral', sufixo);
    await coerente(pg, sufixo);
    await capturar(pg, `colar-planilha-${nome}-1440-${t}-depois`);
    assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
    await ctx.close();
  }
  // o documento, na folha vazia (a leitura inteira do colado)
  {
    const sufixo = `documento na folha vazia 1440 ${t}`;
    const { ctx, pg, erros } = await abrir(navegador, s.url, await novoRoteiro(s.api, VAZIA), opcoes);
    await colar(pg, { texto: DO_DOCUMENTO });
    await listaDoDocumento(pg, '.decupagem-na-lateral', sufixo);
    assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
    await ctx.close();
  }
}

/** No celular, a Decupagem abre na folha que sobe pelo "···": o documento e a planilha. */
async function noCelular(navegador, s, tema) {
  const t = tema === 'light' ? 'claro' : 'escuro';
  for (const [nome, colado, certa] of [['documento', { texto: DO_DOCUMENTO }, listaDoDocumento], ['planilha', DA_PLANILHA, planilhaCerta]]) {
    const sufixo = `${nome} 390 ${t}`;
    const { ctx, pg, erros } = await abrir(navegador, s.url, await novoRoteiro(s.api, COM_TEXTO), { ...devices['iPhone 13'], colorScheme: tema });
    await capturar(pg, `colar-${nome}-390-${t}-antes`);
    await colar(pg, colado);
    await pg.keyboard.press('Escape');
    await pg.locator('.texto-escrita').evaluate((e) => e.blur());
    await capturar(pg, `colar-${nome}-390-${t}-depois`);
    await pg.locator('#escrita-mais').click();
    await pg.locator('.escrita-item-decupagem').click();
    await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe.aberta');
    await pg.waitForTimeout(500);
    await certa(pg, '.folha-da-decupagem', sufixo);
    await coerente(pg, sufixo);
    await capturar(pg, `colar-${nome}-390-${t}-decupagem`);
    assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
    await ctx.close();
  }
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  for (const email of [LIA, MARINA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
  const navegador = await chromium.launch();
  try {
    for (const tema of ['light', 'dark']) {
      await noComputador(navegador, s, tema);
      await noCelular(navegador, s, tema);
      await naTelaDoRoteiro(navegador, s, tema);
    }
    console.log('ok: a decupagem colada de um documento e de uma planilha, na folha com texto e na vazia, com os TCs na Decupagem');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
