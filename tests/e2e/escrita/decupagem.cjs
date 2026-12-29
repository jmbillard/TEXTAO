// A Decupagem da escrita (#460): `PARTE=decupagem npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede) e abre um roteiro fictício com
// TCs de fala e de imagem, cada um com o TC inteiro e a conta da lista (P39). A 1440, a claquete e os cartões ficam à
// vista e a Decupagem é o último cartão, na ordem da tela; com a claquete, as Artes e a Decupagem abertas, a lateral é
// mais alta que a janela e anda com a página, com o pé dela acima do rodapé no fim. A 1100 e a 1000, as listas ficam
// numa gaveta à direita, fechada de começo, e a Dock abre a Decupagem nela (#610). O clique num TC leva ao trecho; sem
// fonte de takes de fora do roteiro, nenhum "Pôr aqui" (todo TC já está no texto). O minimapa fica à esquerda da folha a
// partir de 1360 px e sai abaixo disso. No modo Folha, a Decupagem no fim (nas páginas, dentro delas). No tablet em pé (820)
// e no celular (390), a lista abre na folha que sobe pelo primeiro item do "···", sem o "N de M". O roteiro sem
// TC mostra o vazio. Na tela do roteiro (a revisão), com ou sem TC, a claquete e os cartões ficam na lateral e a
// Decupagem embaixo do texto (#248). No claro e no escuro, sem unha, sem ✓ verde, sem rolagem de lado e sem barra de
// rolagem sobre canto arredondado.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { rolagemNosCantos, semCheckVerde, semRolagemDeLado, semUnha } = require('../coerencia.cjs');
const { LIA, MARINA, modoFolha, mostrarLista, subirEscrita } = require('./comum.cjs');


let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: ['Marina Teles'], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const ID = 'decupagem-na-lateral-1';
const VAZIO = 'decupagem-vazia-1';
const REVISAO = 'decupagem-revisao-1';
const REVISAO_SEM_TC = 'decupagem-revisao-sem-tc-1';

const p = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
/** O roteiro fictício: a locução, as imagens com o TC e as sonoras com quem fala. */
const DOC = {
  type: 'doc',
  content: [
    p('locacao', 'Galpão da final'),
    p('locucao', 'NESTE SÁBADO, A BRASA DECIDE.'),
    p('edicao', '00:02 Fogo acendendo na churrasqueira'),
    p('sonora', '03:00 Dona Zélia: Aqui ninguém leva carne crua para casa.'),
    p('edicao', '04:39 Close na faca cortando a picanha'),
    p('locucao', 'OITO CHURRASQUEIROS. UM SÓ TÍTULO.'),
    p('edicao', '03:43 Plateia aplaudindo de pé'),
    p('sonora', '01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final, com a família toda torcendo.'),
    p('edicao', '06:28 Jurados provando o corte'),
    p('locucao', 'E A FINAL TEM JURADO NOVO NA BANCADA.'),
    p('edicao', '02:59 Bancada dos jurados'),
    p('sonora', '05:30 Jurado: O ponto da carne diz tudo.'),
    p('edicao', '07:12 Troféu em cima da mesa'),
    p('locucao', 'A GRANDE FINAL DO DESAFIO DA BRASA. SÁBADO, DEPOIS DO JORNAL.'),
    p('edicao', '08:05 Público cantando junto com a banda'),
    p('edicao', 'de novo, 02:59 Bancada dos jurados no fim'),
    // o "aos 1'20''" do texto é um TC: entra na lista na ordem do tempo, com o escrito na dica
    p('edicao', "Brasa no ponto aos 1'20''"),
  ],
};
const TCS = 11;

async function abrir(navegador, url, opcoes, id = ID) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/roteiros/${id}`);
  await liberada(pg);
  return { ctx, p: pg, erros };
}
const liberada = (pg) => pg.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
async function capturar(pg, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}
/** Abre a claquete, as Artes e a Decupagem da lateral (as que estiverem recolhidas). */
async function abrirOsCartoes(pg) {
  for (const fechada of ['.claquete-da-escrita .claquete-cabeca[aria-expanded="false"]', '.artes-da-escrita .hoje-bloco-cabeca[data-recolhido]', '.decupagem-na-lateral .hoje-bloco-cabeca[data-recolhido]'].map((c) => pg.locator(`.escrita ${c}`))) {
    if (await fechada.count()) await fechada.click();
  }
  await pg.waitForTimeout(600);
}
/** Os cartões da lateral à vista, na ordem em que aparecem na tela (de cima para baixo), com as bordas de cada um. */
const cartoesNaTela = (pg) =>
  pg.evaluate(() =>
    [...document.querySelectorAll('.escrita-lado > .vaga-y > .vaga-dentro > *')]
      .map((e) => ({ classe: e.className, ...e.getBoundingClientRect().toJSON() }))
      .filter((c) => c.height > 0)
      .sort((a, b) => a.top - b.top),
  );
/** A lateral e o rodapé: onde cada um começa e termina, e se a lateral rola por dentro. */
const lateralERodape = (pg) =>
  pg.evaluate(() => {
    const lado = document.querySelector('.escrita-lado');
    const r = lado.getBoundingClientRect();
    return { topo: r.top, baixo: r.bottom, rodape: document.querySelector('.rodape-da-escrita').getBoundingClientRect().top, rola: lado.scrollHeight > lado.clientHeight + 1 };
  });
async function coerente(pg, onde) {
  await semCheckVerde(pg, onde);
  await semUnha(pg, onde);
  await semRolagemDeLado(pg, onde);
  assert.deepEqual(await rolagemNosCantos(pg), [], `${onde}: nenhuma barra de rolagem sobre canto arredondado`);
}
/** O minimapa está à vista (o trilho desenhado), e o recuo da grade à esquerda. */
const minimapa = (pg) =>
  pg.evaluate(() => {
    const t = document.querySelector('.minimapa-trilho');
    return { aVista: !!t && getComputedStyle(t).display !== 'none', recuo: parseFloat(getComputedStyle(document.querySelector('.escrita')).paddingLeft) };
  });

async function noComputador(navegador, url, largura, altura, tema) {
  const sufixo = `${largura}x${altura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: largura, height: altura }, colorScheme: tema });
  // #610: até 1180 px, as listas ficam numa gaveta à direita, fechada de começo; a Dock abre a Decupagem nela
  const naGaveta = largura <= 1180;
  if (naGaveta) {
    await pg.waitForSelector('main.escrita[data-gaveta]');
    assert.equal(await pg.locator('.escrita-lado .decupagem-na-lateral').isVisible(), false, `${sufixo}: a gaveta começa fechada`);
    await mostrarLista(pg, 'Decupagem');
  }
  await pg.waitForSelector('.escrita-lado .decupagem-na-lateral .decupagem-tc');
  await pg.waitForTimeout(600);
  assert.equal(await pg.locator('.decupagem-na-lateral .decupagem-tc').count(), TCS, `${sufixo}: um item por TC, sem repetir`);
  assert.equal(await pg.locator('.decupagem-na-lateral .decupagem-tc-tempo').first().innerText(), '00:00:02:00', `${sufixo}: na ordem do material, com o TC inteiro (P39)`);
  assert.match(await pg.locator('.decupagem-na-lateral .decupagem-tc[data-tc="00:03:00:00"]').innerText(), /00:03:00:00\s*Aqui ninguém leva carne crua para casa\.\s*Dona Zélia\s*5 de 11/, `${sufixo}: o TC, a fala, quem fala e a conta da lista (P39)`);
  // P39: a lista mostra o TC inteiro; o que foi escrito no texto fica na dica
  const aos = pg.locator('.decupagem-na-lateral .decupagem-tc-tempo').nth(1);
  assert.equal(await aos.innerText(), '00:01:20:00', `${sufixo}: o "aos 1'20''" depois do 00:02, com o TC inteiro`);
  assert.equal(await aos.evaluate((e) => e.dataset.dica ?? e.title), `Escrito "1'20''" no texto`, `${sufixo}: a dica diz como foi escrito no texto`);
  assert.match(await pg.locator('.decupagem-na-lateral .decupagem-tc[data-tc="00:01:20:00"]').innerText(), /Brasa no ponto\s*2 de 11/, `${sufixo}: o "aos 1'20''" com a imagem e a conta da lista`);
  assert.match(await pg.locator('.decupagem-na-lateral .decupagem-tc[data-tc="00:02:59:00"]').innerText(), /2×/, `${sufixo}: o TC que se repete mostra as vezes`);
  assert.match(await pg.locator('.decupagem-na-lateral').innerText(), /no roteiro/, `${sufixo}: a cabeça diz quantos estão no roteiro`);
  assert.equal(await pg.locator('.escrita-item-decupagem').count(), 0, `${sufixo}: com o cartão na lateral, o "···" não tem a decupagem`);
  // ao lado da folha, a claquete e os cartões à vista, e a Decupagem por último, na ordem da tela (não só na do DOM); na
  // gaveta, só a lista que a pessoa abriu
  const cartoes = await cartoesNaTela(pg);
  const nomes = cartoes.map((c) => c.classe).join(' | ');
  if (naGaveta) assert.equal(cartoes.length, 1, `${sufixo}: na gaveta, só a Decupagem (${nomes})`);
  else {
    assert.ok(await pg.locator('.escrita-lado .claquete-da-escrita').isVisible(), `${sufixo}: a claquete à vista`);
    assert.ok(cartoes.length > 2 && /claquete-da-escrita/.test(cartoes[0].classe), `${sufixo}: a claquete primeiro (${nomes})`);
  }
  const ultimo = cartoes[cartoes.length - 1];
  assert.ok(/decupagem-na-lateral/.test(ultimo.classe), `${sufixo}: a Decupagem é o último cartão na tela (${nomes})`);
  assert.ok(cartoes.slice(0, -1).every((c) => c.bottom <= ultimo.top + 1), `${sufixo}: a Decupagem abaixo de todos os outros cartões`);
  const folha = await pg.locator('.folha-escrita').boundingBox();
  if (!naGaveta) assert.ok(ultimo.left >= folha.x + folha.width, `${sufixo}: a Decupagem na lateral, à direita da folha`);
  else {
    // de 1000 a 1180 px, a gaveta encosta na direita da janela, por cima da folha
    const g = await pg.locator('.escrita-lado').boundingBox();
    assert.ok(Math.abs(largura - 16 - (g.x + g.width)) <= 1 && g.x > folha.x, `${sufixo}: a gaveta à direita, por cima da folha (${g.x}+${g.width})`);
  }
  const mapa = await minimapa(pg);
  if (largura >= 1360) {
    assert.ok(mapa.aVista, `${sufixo}: o minimapa à esquerda da folha`);
    const m = await pg.locator('.minimapa-roteiro').boundingBox();
    const f = await pg.locator('.folha-escrita').boundingBox();
    assert.ok(m.x >= 0 && m.x + m.width <= f.x, `${sufixo}: o minimapa fora da folha, à esquerda (${m.x}+${m.width} ≤ ${f.x})`);
  } else assert.ok(!mapa.aVista, `${sufixo}: abaixo de 1360, sem o minimapa`);
  // o cartão da Decupagem mede de verdade, também na gaveta
  assert.ok(ultimo.right <= largura, `${sufixo}: a Decupagem dentro da tela (${ultimo.right})`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);

  // o clique no TC leva ao trecho e o realça
  await pg.locator('.decupagem-na-lateral .decupagem-tc[data-tc="00:08:05:00"] .decupagem-tc-ir').click();
  await pg.waitForSelector('.folha-escrita-corpo > .linha-realcada', { state: 'attached' });
  await pg.waitForTimeout(700);
  const alvo = await pg.locator('.texto-escrita > p', { hasText: 'Público cantando' }).boundingBox();
  assert.ok(alvo.y > 0 && alvo.y + alvo.height < altura, `${sufixo}: o trecho à vista depois do clique`);

  // sem fonte de takes de fora do roteiro, todo TC da lista já está no texto: nenhum "Pôr aqui", nem no hover
  await pg.locator('.decupagem-na-lateral .decupagem-tc[data-tc="00:07:12:00"]').hover();
  assert.equal(await pg.locator('.decupagem-na-lateral .decupagem-por-aqui').count(), 0, `${sufixo}: nenhum "Pôr aqui" num TC que já está no roteiro`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A 1440x900, com a claquete, as Artes e a Decupagem abertas, a lateral é mais alta que a janela: não rola por dentro
 * (19/12: o último cartão ficava cortado no pé); anda com a página e gruda quando o pé dela chega ao rodapé. No topo da
 * página ela começa dentro da janela; no fim, o pé dela e o último TC ficam à vista, acima do rodapé. */
async function lateralQueCabe(navegador, url, tema) {
  const sufixo = `lateral-1440x900-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
  await pg.waitForSelector('.escrita-lado .decupagem-na-lateral .decupagem-tc');
  await abrirOsCartoes(pg);
  await capturar(pg, `decupagem-${sufixo}-aberta`);
  assert.ok(await pg.locator('.escrita-lado').evaluate((l) => l.hasAttribute('data-mais-alta')), `${sufixo}: a lateral mais alta que a janela`);
  // abrir os cartões de baixo rola a página até eles
  await pg.evaluate(() => scrollTo(0, 0));
  await pg.waitForTimeout(300);
  let m = await lateralERodape(pg);
  assert.ok(m.topo >= 0, `${sufixo}, no topo da página: a lateral começa dentro da janela (${Math.round(m.topo)})`);
  assert.ok(!m.rola, `${sufixo}: a lateral não rola por dentro`);
  await pg.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await pg.waitForTimeout(300);
  m = await lateralERodape(pg);
  assert.ok(m.baixo <= m.rodape, `${sufixo}, no fim: o pé da lateral acima do rodapé (${Math.round(m.baixo)} ≤ ${Math.round(m.rodape)})`);
  const ultimoTc = await pg.locator('.decupagem-na-lateral .decupagem-tc').last().boundingBox();
  assert.ok(ultimoTc.y >= 0 && ultimoTc.y + ultimoTc.height <= m.rodape, `${sufixo}, no fim: o último TC à vista`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}-rolada`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** No tablet em pé e no celular: nada ao lado; a lista na folha que sobe pelo "···". */
async function pelaFolhaQueSobe(navegador, url, nome, opcoes, tema) {
  const sufixo = `${nome}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
  await pg.waitForTimeout(400);
  assert.equal(await pg.locator('.escrita-lado .decupagem-na-lateral').count(), 0, `${sufixo}: sem o cartão na lateral`);
  await pg.locator('#escrita-mais').click();
  assert.ok(await pg.locator('.escrita-menu .menu > .menu-item').first().evaluate((e) => e.classList.contains('escrita-item-decupagem')), `${sufixo}: a Decupagem é o primeiro item do "···"`);
  await pg.locator('.escrita-item-decupagem').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe.aberta');
  await pg.waitForTimeout(500);
  assert.equal(await pg.locator('.folha-da-decupagem .decupagem-tc').count(), TCS, `${sufixo}: a lista inteira na folha que sobe`);
  assert.doesNotMatch(await pg.locator('.folha-da-decupagem .decupagem-tcs').innerText(), /\d+ de \d+/, `${sufixo}: na folha que sobe, sem o "N de M"`);
  const c = await pg.locator('.folha-da-decupagem .caixa-que-sobe-cartao').boundingBox();
  const vp = pg.viewportSize();
  assert.ok(c.x >= 0 && c.x + c.width <= vp.width && c.y >= 0 && c.y + c.height <= vp.height, `${sufixo}: a folha que sobe dentro da tela`);
  await coerente(pg, `${sufixo}, a folha que sobe`);
  await capturar(pg, `decupagem-${sufixo}-aberta`);
  // o Esc fecha; o "···" abre de novo
  await pg.keyboard.press('Escape');
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe:not(.aberta)');
  await pg.locator('#escrita-mais').click();
  await pg.locator('.escrita-item-decupagem').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe.aberta');
  await pg.waitForTimeout(400);
  await pg.locator('.folha-da-decupagem .decupagem-tc[data-tc="00:08:05:00"] .decupagem-tc-ir').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe:not(.aberta)');
  await pg.waitForSelector('.folha-escrita-corpo > .linha-realcada', { state: 'attached' });
  await capturar(pg, `decupagem-${sufixo}-depois-do-tc`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** O roteiro sem TC: o vazio no lugar da lista. */
async function semTc(navegador, url, tema) {
  const sufixo = `sem-tc-1440-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema }, VAZIO);
  await pg.waitForSelector('.decupagem-na-lateral .decupagem-vazia');
  assert.equal(await pg.locator('.decupagem-na-lateral .decupagem-tc').count(), 0, `${sufixo}: nenhum TC`);
  assert.match(await pg.locator('.decupagem-na-lateral .decupagem-vazia').innerText(), /Os TCs do texto aparecem aqui/, `${sufixo}: o texto do vazio`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A tela do roteiro (a revisão), com TC: a Decupagem não vai para o lado (o usuário pediu para desfazer, 17/12/2026);
 * a claquete e os cartões ficam à vista na lateral e a Decupagem segue na seção embaixo do texto, como no #248. */
async function naTelaDoRoteiro(navegador, url, largura, tema) {
  const sufixo = `roteiro-${largura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: largura, height: 900 }, colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/r/${REVISAO}`);
  await pg.locator('aside.lado .claquete').waitFor({ timeout: 15000 });
  // a folha já tem um parágrafo, vazio, antes de o texto chegar da sala; a Decupagem só vem com ele
  await pg.locator('.area article .decupagem').waitFor({ timeout: 45000 });
  await pg.waitForTimeout(400);
  assert.equal(await pg.locator('.decupagem-na-lateral').count(), 0, `${sufixo}: com TC, a Decupagem fora da lateral`);
  assert.ok(await pg.locator('aside.lado .claquete').isVisible(), `${sufixo}: a claquete à vista`);
  assert.ok(await pg.locator('aside.lado section[aria-label="Artes"]').isVisible(), `${sufixo}: os cartões à vista`);
  assert.equal(await pg.locator('.area article .decupagem').count(), 1, `${sufixo}: a Decupagem embaixo do texto`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A revisão sem TC no texto: nada ao lado; a claquete e os cartões à vista, como no #248. */
async function revisaoSemTc(navegador, url, tema) {
  const sufixo = `roteiro-sem-tc-1440-${tema === 'light' ? 'claro' : 'escuro'}`;
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: 1440, height: 900 }, colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/r/${REVISAO_SEM_TC}`);
  await pg.locator('.area .folha .texto p', { hasText: /\S/ }).first().waitFor({ timeout: 45000 });
  await pg.locator('aside.lado .claquete').waitFor({ timeout: 15000 });
  await pg.waitForTimeout(400);
  assert.ok(await pg.locator('aside.lado .claquete').isVisible(), `${sufixo}: a claquete à vista`);
  assert.ok(await pg.locator('aside.lado section[aria-label="Artes"]').isVisible(), `${sufixo}: os cartões à vista`);
  await pg.locator('#roteiro-mais').click();
  assert.equal(await pg.locator('.roteiro-item-decupagem').count(), 0, `${sufixo}: no computador, o "···" não tem a decupagem`);
  // as mesmas saídas, com o mesmo nome e na mesma ordem do "···" da escrita
  assert.deepEqual(await pg.locator('.menu-exportar .menu-item').allInnerTexts(), ['Roteiro em Word', 'Imprimir ou salvar em PDF', 'Copiar lista de artes', 'Dados do roteiro'], `${sufixo}: o menu de exportar`);
  await pg.keyboard.press('Escape');
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** Na vista Folha, a Decupagem no fim, depois do texto; nas páginas, cada pedaço dentro de uma página. */
async function noFimDaFolha(navegador, url, tema) {
  const sufixo = `folha-1440-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
  assert.equal(await pg.locator('.decupagem-da-folha').count(), 0, `${sufixo}: fora da vista Folha, sem a Decupagem no fim`);
  await modoFolha(pg, true);
  await pg.waitForSelector('.folha-escrita.modo-folha .decupagem-da-folha .decupagem');
  await pg.waitForTimeout(600);
  const fim = pg.locator('.decupagem-da-folha .decupagem').first();
  assert.match(await fim.innerText(), /Para a edição\s*Decupagem/i, `${sufixo}: "Para a edição · Decupagem"`);
  assert.ok((await pg.locator('.decupagem-da-folha tbody tr:not(.decupagem-grupo)').count()) >= TCS, `${sufixo}: todo TC na tabela`);
  const [ultimo, tabela] = await Promise.all([pg.locator('.texto-escrita > p').last().boundingBox(), fim.boundingBox()]);
  assert.ok(tabela.y >= ultimo.y + ultimo.height, `${sufixo}: depois do texto`);
  await coerente(pg, sufixo);
  await fim.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 120));
  await capturar(pg, `decupagem-${sufixo}`);
  await modoFolha(pg, false);
  // nas páginas (o A4 da Dock): cada pedaço da Decupagem dentro de uma página
  await pg.locator('[data-dock-folha="a4"]').click();
  await modoFolha(pg, true);
  await pg.waitForSelector('.folha-escrita.modo-folha.em-a4 .decupagem-da-folha .decupagem');
  await pg.waitForTimeout(1200);
  const foraDasPaginas = await pg.evaluate(() => {
    const paginas = [...document.querySelectorAll('.folhas-a4-fundo .folha-a4')].map((e) => e.getBoundingClientRect());
    return [...document.querySelectorAll('.decupagem-da-folha .decupagem')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => !paginas.some((pg) => r.top >= pg.top - 1 && r.bottom <= pg.bottom + 1))
      .map((r) => `${Math.round(r.top)}..${Math.round(r.bottom)}`);
  });
  assert.deepEqual(foraDasPaginas, [], `${sufixo}: nas páginas, a Decupagem dentro de uma página`);
  await pg.locator('.decupagem-da-folha .decupagem').first().evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 120));
  await capturar(pg, `decupagem-${sufixo}-paginas`);
  await pg.evaluate(() => localStorage.clear());
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Desafio da Brasa, a final', doc: DOC, meta: {}, nArtes: 0 }) })).status, 201);
  const semTcs = { type: 'doc', content: [p('locucao', 'NESTE SÁBADO, A BRASA DECIDE.'), p('locucao', '10.000 PESSOAS NA ARQUIBANCADA.')] };
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: VAZIO, titulo: 'Desafio da Brasa, sem TC', doc: semTcs, meta: {}, nArtes: 0 }) })).status, 201);
  const agora = new Date().toISOString();
  const meta = { claquete: 'CHAMADA_DESAFIO_DA_BRASA', titulo: 'Desafio da Brasa', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: agora.slice(0, 10), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: '', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const semeado = await como(LIA)(`/roteiros/${REVISAO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: REVISAO, meta, doc: DOC, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  assert.ok(semeado.ok, `o roteiro da revisão (${semeado.status})`);
  const semTcNaRevisao = await como(LIA)(`/roteiros/${REVISAO_SEM_TC}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: REVISAO_SEM_TC, meta, doc: semTcs, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  assert.ok(semTcNaRevisao.ok, `a revisão sem TC (${semTcNaRevisao.status})`);
  const navegador = await chromium.launch();
  try {
    for (const tema of ['light', 'dark']) {
      await noComputador(navegador, s.url, 1440, 900, tema);
      await noComputador(navegador, s.url, 1000, 768, tema);
      await noComputador(navegador, s.url, 1100, 800, tema);
      await lateralQueCabe(navegador, s.url, tema);
      await semTc(navegador, s.url, tema);
      await naTelaDoRoteiro(navegador, s.url, 1440, tema);
      await naTelaDoRoteiro(navegador, s.url, 1000, tema);
      await revisaoSemTc(navegador, s.url, tema);
      await noFimDaFolha(navegador, s.url, tema);
      await pelaFolhaQueSobe(navegador, s.url, '820x1180', { viewport: { width: 820, height: 1180 }, hasTouch: true }, tema);
      await pelaFolhaQueSobe(navegador, s.url, '390', { ...devices['iPhone 13'] }, tema);
    }
    console.log('ok: a Decupagem da escrita (#460): o cartão na lateral, o minimapa, o vazio, a tela do roteiro (com e sem TC), o fim da Folha e a folha que sobe');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
