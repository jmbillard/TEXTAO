// Ponta a ponta do banco de atrações na Fila (#510), rodado à parte do vitest: `npm run e2e:banco-de-atracoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios, nada sai para a rede), com as
// atrações num Teable de mentira (o cadastro de verdade, `servidor/cadastros.mjs`, lendo de lá). Confere o banco como a
// segunda forma de ver a Fila ("fila · banco", as mesmas abas da agenda de filmes, a escolha lembrada depois de
// recarregar), a grade compacta agrupada pela categoria (na ordem das opções do campo, a de fora depois e "sem
// categoria" no fim; dentro, em ordem alfabética), cada atração com a capa reserva, o nome e as keys; os grupos que
// recolhem; a lupa do topo que busca no banco inteiro (o nome, a categoria e as keys); e a ficha da atração (a mesma da
// Configuração › Atrações) no card aberto. No computador, no tablet e no celular: nada vaza, a página não rola de lado,
// sem unha e sem check verde.
// Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-atracoes
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, lugarDaLupa, rolagemNosCantos } = require('./coerencia.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-atracoes');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const RUI = 'rui.exemplo@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';

/* ---------- as atrações fictícias, no Teable de mentira ---------- */
const ATRACOES = [
  ['recFlor', 'Flor de Sal', 'Novela', ['FLOR', 'FDS']],
  ['recVento', 'Vento Norte', 'Novela', ['VENTO']],
  ['recDona', 'Dona da Casa', 'Novela', ['DONACASA']],
  ['recArena', 'Arena Total', 'Esporte', ['ARENA']],
  ['recCopa', 'Copa de Bairro', 'Esporte', ['COPA']],
  ['recDomingo', 'Domingo de Festa', 'Variedades', ['DOMFESTA']],
  ['recCafe', 'Café com Prosa', 'Variedades', ['CAFE', 'PROSA']],
  ['recShow', 'Show da Virada', 'Variedades', ['VIRADA']],
  ['recPapo', 'Bate-Papo', 'Talk show', ['PAPO']],
  ['recFestival', 'Festival das Luzes', '', ['FESTLUZ']],
  ['recLonga', 'Os Delírios de Consumo de Uma Atração com o Nome Bem Comprido', '', []],
].map(([id, atracao, categoria, keys]) => ({ id, fields: { atracao, ...(categoria ? { categoria } : {}), acervo: 'sem acervo' }, keys }));
const KEYS = ATRACOES.flatMap((a) => a.keys.map((key, i) => ({ id: `recK${a.id.slice(3)}${i}`, fields: { key, atracoes: [{ id: a.id }] } })));
const ENV = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_CADASTRO: 'tblAtracoes', TEABLE_ATRACOES: 'tblKeys' };

async function teableDasAtracoes(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
  const m = /\/api\/table\/(\w+)\/(record|field)/.exec(u.pathname);
  if (!m) throw new Error(`pedido inesperado ao Teable: ${u.pathname}`);
  const [, tabela, oque] = m;
  if (metodo !== 'GET') throw new Error(`o banco de atrações só lê o Teable: ${metodo} ${u.pathname}`);
  if (oque === 'field' && tabela === 'tblKeys') return ok([{ id: 'fldKey', name: 'key', type: 'singleLineText' }, { id: 'fldKeyAtr', name: 'atracoes', type: 'link' }]);
  if (oque === 'field')
    return ok([
      { id: 'fldNome', name: 'atracao', type: 'singleLineText' },
      { id: 'fldCat', name: 'categoria', type: 'singleSelect', options: { choices: ['Novela', 'Esporte', 'Filme', 'Variedades'].map((name) => ({ name })) } },
      { id: 'fldAcervo', name: 'acervo', type: 'singleSelect', options: { choices: [{ name: 'próprio' }, { name: 'do filme' }, { name: 'sem acervo' }] } },
    ]);
  const lista = tabela === 'tblAtracoes' ? ATRACOES : KEYS;
  return ok({ records: lista.map((r) => ({ id: r.id, fields: r.fields })) });
}

/* ---------- um roteiro na fila, para o topo dela ---------- */
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
async function porUmRoteiro(api) {
  const agora = new Date().toISOString();
  const d = new Date(Date.now() + 2 * 86_400_000);
  const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const meta = { claquete: 'FLOR TEASER', titulo: 'FLOR TEASER', programa: 'Flor de Sal', tipoPrograma: 'novela', dataExibicao: data, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editora Fictícia', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await fetch(`${api}/roteiros/banco510`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': RUI }, body: JSON.stringify({ roteiro: { id: 'banco510', meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }) });
  if (!r.ok) throw new Error(`semear o roteiro: ${r.status} ${await r.text()}`);
}

/* ---------- as conferências ---------- */
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const [tema, esquema] of [['claro', 'light'], ['escuro', 'dark']]) {
    await p.emulateMedia({ colorScheme: esquema });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/** Nada vaza do banco: cada nome e cada linha ficam dentro do cartão, e cada cartão dentro da tela. */
async function nadaVaza(p, onde) {
  const fora = await p.evaluate(() => {
    const r = [];
    for (const c of document.querySelectorAll('.banco-grade .poster-filme')) {
      const caixa = c.getBoundingClientRect();
      if (!caixa.width) continue;
      if (caixa.right > innerWidth + 0.5) r.push(`fora da tela: ${c.textContent.slice(0, 30)}`);
      for (const e of c.querySelectorAll('.poster-filme-titulo, .poster-filme-linha, .capa-sem-poster-titulo')) {
        const b = e.getBoundingClientRect();
        if (b.right > caixa.right + 0.5 || b.left < caixa.left - 0.5) r.push(`${e.className}: ${e.textContent.slice(0, 30)}`);
      }
    }
    for (const h of document.querySelectorAll('.banco-pasta .hoje-bloco-cabeca')) if (h.scrollWidth > h.clientWidth + 1) r.push(`a cabeça do grupo ${h.textContent}`);
    for (const l of document.querySelectorAll('.atracoes-busca .prod-achado-abrir')) if (l.scrollWidth > l.clientWidth + 1) r.push(`a linha da busca ${l.textContent.slice(0, 30)}`);
    return r;
  });
  assert.deepEqual(fora, [], `${onde}: nada vaza`);
}

/** Sem unha: nenhum item, cartão, linha ou bloco do banco ou da ficha com a faixa colorida na borda esquerda. */
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.banco-na-fila *, .card-aberto *')]
      .filter((e) => {
        const cs = getComputedStyle(e);
        const borda = parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && parseFloat(cs.borderRightWidth) < 1;
        const sombra = cs.boxShadow
          .replace(/rgba?\([^)]*\)/g, '')
          .split(',')
          .filter((x) => /inset/.test(x))
          .some((x) => {
            const [dx, dy, borrao] = (x.match(/-?[\d.]+px/g) ?? []).map(parseFloat);
            return dx >= 3 && dy === 0 && !borrao;
          });
        return borda || sombra;
      })
      .map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: sem unha`);
}

/** Os grupos à vista, na ordem: [nome, quantos]. */
const gruposNaTela = (p) => p.locator('.banco-pasta').evaluateAll((ss) => ss.map((s) => [s.querySelector('h2').textContent, Number(s.querySelector('.prod-conta').textContent)]));
/** Os nomes de um grupo, na ordem da grade. */
const nomesDoGrupo = (p, id) => p.locator(`.banco-pasta[data-categoria="${id}"] .poster-filme-titulo`).allTextContents();
/** Quantas capas na primeira linha da grade de um grupo, e a largura delas. */
const primeiraLinha = (p, id) =>
  p.locator(`.banco-pasta[data-categoria="${id}"] .poster-filme-capa`).evaluateAll((cs) => {
    const topo = Math.round(cs[0].getBoundingClientRect().top);
    const linha = cs.filter((c) => Math.round(c.getBoundingClientRect().top) === topo);
    return { n: linha.length, largura: Math.round(linha[0].getBoundingClientRect().width) };
  });

/** A ficha de uma atração da grade: abre no card aberto e espera o nome. */
async function abrirFicha(p, nome, tocar = false) {
  const capa = p.locator('.banco-grade .poster-filme', { hasText: nome }).first().locator('.poster-filme-capa');
  await capa.scrollIntoViewIfNeeded();
  if (tocar) await capa.tap();
  else await capa.click();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.locator('#cfg-ficha-atracao-titulo', { hasText: nome }).waitFor();
  await p.waitForTimeout(700);
  return painel;
}
async function fecharFicha(p) {
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto[role=dialog]').waitFor({ state: 'detached' });
}

async function noComputador(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.fila-topo .abas-criterio').waitFor({ timeout: 30000 });
  // o seletor da Fila: "fila · banco", a mesma peça das abas da agenda de filmes; sem escolha, a fila
  assert.deepEqual(await p.locator('.fila-topo .abas-criterio [role=tab]').allTextContents(), ['fila', 'banco']);
  assert.equal(await p.getByRole('tab', { name: 'fila' }).getAttribute('aria-selected'), 'true');
  // o convite do tour ("primeira vez por aqui?") fecha no primeiro clique fora: sai antes
  const convite = p.getByRole('button', { name: 'Agora não' });
  if (await convite.count()) await convite.click();
  await p.waitForTimeout(400);
  await capturar(p, 'banco-atracoes-00-fila');
  await p.getByRole('tab', { name: 'banco' }).click();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(800);
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  assert.equal(await p.locator('.fila-topo h2').textContent(), 'Banco de atrações');
  // a fila e a Agenda saem: o banco fica no lugar delas
  assert.equal(await p.locator('.secao-trello').count(), 0, 'sem a Agenda no banco');
  // os grupos pela categoria: a ordem das opções do campo, a de fora (Talk show) depois e "sem categoria" no fim
  assert.deepEqual(await gruposNaTela(p), [['Novela', 3], ['Esporte', 2], ['Variedades', 3], ['Talk show', 1], ['sem categoria', 2]]);
  assert.deepEqual(await nomesDoGrupo(p, 'novela'), ['Dona da Casa', 'Flor de Sal', 'Vento Norte'], 'no grupo, em ordem alfabética');
  // cada atração: a capa reserva com o nome, o nome embaixo e as keys na linha
  const flor = p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' });
  assert.match(await flor.locator('.capa-sem-poster').textContent(), /Flor de Sal/);
  assert.equal(await flor.locator('.poster-filme-linha').textContent(), 'FLOR · FDS');
  assert.equal(await flor.locator('.poster-filme-capa svg').count(), 1, 'o ícone da atração na capa');
  // a grade compacta, como a dos filmes
  const linha = await primeiraLinha(p, 'novela');
  assert.ok(linha.largura >= 110 && linha.largura <= 140, `a capa compacta (${linha.largura} px)`);
  await semRolagemDeLado(p, 'computador, o banco');
  await nadaVaza(p, 'computador, o banco');
  await semUnha(p, 'computador, o banco');
  assert.deepEqual(await checksVerdes(p), [], 'o banco: nenhum check verde');
  assert.deepEqual(await rolagemNosCantos(p), [], 'o banco: nenhuma rolagem no canto');
  const lugar = await lugarDaLupa(p);
  assert.ok(lugar.ok, `o banco: a lupa na barra do topo (${JSON.stringify(lugar)})`);
  await capturar(p, 'banco-atracoes-01-computador');

  // os grupos recolhem: a cabeça toda (o mouse) e a seta (o teclado, com o aria-expanded)
  const cabeca = p.locator('.banco-pasta[data-categoria="novela"] .hoje-bloco-cabeca');
  await cabeca.click();
  await p.locator('.banco-pasta[data-categoria="novela"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  assert.equal(await cabeca.locator('button').getAttribute('aria-expanded'), 'false');
  await p.locator('.banco-pasta[data-categoria="sem"] .prod-grupo-chev').focus();
  await p.keyboard.press('Enter');
  await p.locator('.banco-pasta[data-categoria="sem"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  await p.waitForTimeout(500);
  await capturar(p, 'banco-atracoes-02-recolhidos');
  await cabeca.click();
  await p.locator('.banco-pasta[data-categoria="sem"] .hoje-bloco-cabeca').click();
  await p.waitForFunction(() => !document.querySelector('.banco-pasta .artes-dobra[data-dobrada]'));

  // a ficha: a mesma da Configuração › Atrações, no card aberto, com as permissões de quem cadastra
  const painel = await abrirFicha(p, 'Flor de Sal');
  assert.equal(await painel.locator('.cfg-ficha-atracao').count(), 1);
  assert.match(await painel.locator('.cfg-ficha-sobre').textContent(), /atração · Novela/);
  assert.equal(await painel.getByRole('textbox').first().isDisabled(), false, 'quem cadastra muda o nome');
  assert.equal(await painel.locator('.keys-ficha').textContent().then((t) => /FLOR/.test(t) && /FDS/.test(t)), true);
  await semUnha(p, 'computador, a ficha');
  assert.deepEqual(await checksVerdes(p), [], 'a ficha: nenhum check verde');
  await capturar(p, 'banco-atracoes-03-computador-ficha');
  await fecharFicha(p);

  // a lupa do topo busca no banco inteiro: o nome, a categoria e as keys; o clique abre a ficha; o Esc limpa
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('arena');
  const achados = p.locator('.atracoes-busca .prod-achado');
  await achados.first().waitFor();
  await p.waitForTimeout(700);
  assert.match(await p.locator('.atracoes-busca h2').textContent(), /1 atração com.*arena/);
  assert.match(await p.locator('.atracoes-busca .prod-busca-dica').textContent(), /no banco inteiro/);
  assert.match(await achados.first().textContent(), /Arena Total.*ARENA.*Esporte/);
  await p.locator('.lupa-do-topo .busca input').fill('novela');
  await p.waitForTimeout(600);
  assert.deepEqual(await achados.locator('.atracao-achado-nome').allTextContents(), ['Dona da Casa', 'Flor de Sal', 'Vento Norte']);
  await p.locator('.lupa-do-topo .busca input').fill('prosa');
  await p.waitForTimeout(600);
  assert.deepEqual(await achados.locator('.atracao-achado-nome').allTextContents(), ['Café com Prosa'], 'pela key');
  await nadaVaza(p, 'computador, a busca');
  await semUnha(p, 'computador, a busca');
  await capturar(p, 'banco-atracoes-04-busca');
  await achados.first().locator('button').click();
  await p.locator('.card-aberto[role=dialog] #cfg-ficha-atracao-titulo', { hasText: 'Café com Prosa' }).waitFor();
  await fecharFicha(p);
  await p.locator('.lupa-do-topo .busca input').fill('zzz');
  await p.locator('.atracoes-busca .prod-busca-nada', { hasText: 'nenhuma atração com isso no banco' }).waitFor();
  await p.locator('.lupa-do-topo .busca input').focus();
  await p.keyboard.press('Escape');
  await p.locator('.atracoes-busca').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.banco-de-atracoes').isVisible(), true);

  // a escolha fica lembrada: recarregar volta ao banco; a fila volta pelas abas
  await p.reload();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  await p.getByRole('tab', { name: 'fila' }).click();
  await p.locator('.fila-topo h2', { hasText: /Fila/ }).waitFor();
  assert.equal(await p.locator('.banco-pasta').count(), 0);
  // as setas do teclado trocam de aba
  await p.getByRole('tab', { name: 'fila' }).focus();
  await p.keyboard.press('ArrowRight');
  await p.locator('.banco-pasta').first().waitFor();
  assert.deepEqual(erros, [], 'sem erros na página (computador)');
  await ctx.close();
  console.log('ok   o banco de atrações no computador');
}

async function noTablet(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1000);
  await semRolagemDeLado(p, 'tablet, o banco');
  await nadaVaza(p, 'tablet, o banco');
  await semUnha(p, 'tablet, o banco');
  await capturar(p, 'banco-atracoes-05-tablet');
  const painel = await abrirFicha(p, 'Arena Total', true);
  assert.match(await painel.locator('.cfg-ficha-sobre').textContent(), /Esporte/);
  await semRolagemDeLado(p, 'tablet, a ficha');
  await fecharFicha(p);
  assert.deepEqual(erros, [], 'sem erros na página (tablet)');
  await ctx.close();
  console.log('ok   o banco de atrações no tablet');
}

async function noCelular(navegador, s) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1000);
  const linha = await primeiraLinha(p, 'novela');
  assert.equal(linha.n, 3, 'celular: 3 colunas');
  await semRolagemDeLado(p, 'celular, o banco');
  await nadaVaza(p, 'celular, o banco');
  await semUnha(p, 'celular, o banco');
  // os alvos de toque: as abas e as cabeças dos grupos com 44px de altura
  const pequenos = await p.evaluate(() =>
    [...document.querySelectorAll('.fila-topo .abas-criterio button, .banco-pasta .hoje-bloco-cabeca')]
      .map((b) => ({ r: b.getBoundingClientRect(), t: b.textContent.trim().slice(0, 20) }))
      .filter(({ r }) => r.width > 0 && r.height < 44)
      .map(({ r, t }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
  );
  assert.deepEqual(pequenos, [], 'celular: alvos menores que 44px');
  await capturar(p, 'banco-atracoes-06-celular');
  // o nome comprido quebra dentro da capa e do cartão
  await p.locator('.banco-grade .poster-filme', { hasText: 'Os Delírios' }).scrollIntoViewIfNeeded();
  await nadaVaza(p, 'celular, o nome comprido');
  await capturar(p, 'banco-atracoes-07-celular-sem-categoria');
  // a ficha no celular: só consulta, a tela toda
  const painel = await abrirFicha(p, 'Flor de Sal', true);
  assert.equal(await painel.getByRole('textbox').first().isDisabled(), true, 'no celular, só consulta');
  const r = await painel.boundingBox();
  assert.ok(r.width >= 389, 'no celular, a ficha ocupa a tela toda');
  await semRolagemDeLado(p, 'celular, a ficha');
  await semUnha(p, 'celular, a ficha');
  await capturar(p, 'banco-atracoes-08-celular-ficha');
  await fecharFicha(p);
  // a busca no celular
  await p.locator('.lupa-do-topo .busca.lupa').tap();
  await p.keyboard.type('festa');
  await p.locator('.atracoes-busca .prod-achado').first().waitFor();
  await p.waitForTimeout(700);
  await semRolagemDeLado(p, 'celular, a busca');
  await nadaVaza(p, 'celular, a busca');
  await capturar(p, 'banco-atracoes-09-celular-busca');
  assert.deepEqual(erros, [], 'sem erros na página (celular)');
  await ctx.close();
  console.log('ok   o banco de atrações no celular');
}

(async () => {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = (e, deps) => criarCadastros({ ...e, ...ENV }, { ...deps, buscar: teableDasAtracoes });
  const s = await subir({ cadastros, env: ENV });
  await porUmRoteiro(s.api);
  const navegador = await chromium.launch();
  try {
    await noComputador(navegador, s);
    await noTablet(navegador, s);
    await noCelular(navegador, s);
    console.log('ok: o banco de atrações na Fila (#510), no computador, no tablet e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
