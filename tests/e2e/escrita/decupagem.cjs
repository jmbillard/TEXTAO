// A Decupagem ao lado da folha (a C do protótipo do editor, #460, F8): `PARTE=decupagem npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede) e abre um roteiro fictício com
// TCs de fala e de imagem. No computador (1440 e 1000), a folha e a lista ficam lado a lado: o divisor arrasta entre 30%
// e 70% sem passar dos mínimos (a folha 440 px, a lista 300 px), anda pelas setas e a posição volta depois de recarregar;
// o clique num TC leva ao trecho; o "Pôr aqui" põe o TC depois do cursor; a claquete e os cartões ficam atrás do botão;
// os balões de comentário abrem por cima da folha. O minimapa fica à esquerda da folha a partir de 1360 px e sai entre
// 1000 e 1359. No tablet em pé (820) e no celular (390), a lista abre na folha que sobe pelo "···". O roteiro sem TC
// mostra o vazio; a tela do roteiro (a revisão) também põe a Decupagem ao lado. No claro e no escuro, sem unha, sem
// ✓ verde, sem rolagem de lado e sem barra de rolagem sobre canto arredondado.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { rolagemNosCantos, semCheckVerde, semRolagemDeLado, semUnha } = require('../coerencia.cjs');
const { LIA, MARINA, subirEscrita } = require('./comum.cjs');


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
const ID = 'decupagem-ao-lado-1';
const VAZIO = 'decupagem-vazia-1';
const REVISAO = 'decupagem-revisao-1';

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
    // o "aos 1'20''" do texto é um TC: entra na lista como foi escrito, na ordem do tempo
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
/** As larguras da folha, da lista e das duas juntas, sem o vão. */
const larguras = (pg) =>
  pg.evaluate(() => {
    const folha = document.querySelector('.folha-escrita').getBoundingClientRect();
    const lado = document.querySelector('.escrita-lado').getBoundingClientRect();
    const util = lado.right - folha.left - (lado.left - folha.right);
    return { folha: Math.round(folha.width), lista: Math.round(lado.width), util: Math.round(util), ladoDireita: Math.round(lado.right), folhaDireita: Math.round(folha.right) };
  });
/** Arrasta o divisor até o x pedido. */
async function arrastar(pg, x) {
  const d = await pg.locator('.divisor-da-decupagem').boundingBox();
  await pg.mouse.move(d.x + d.width / 2, d.y + d.height / 2);
  await pg.mouse.down();
  await pg.mouse.move(x, d.y + d.height / 2, { steps: 8 });
  await pg.mouse.up();
  await pg.waitForTimeout(100);
}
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
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  await pg.waitForSelector('.decupagem-ao-lado .decupagem-tc');
  // a claquete e os cartões começam à vista; o botão os esconde
  if (await pg.locator('.escrita-lado.com-cartoes').count()) await pg.locator('.decupagem-cartoes').click();
  await pg.waitForTimeout(600);
  assert.equal(await pg.locator('.decupagem-ao-lado .decupagem-tc').count(), TCS, `${sufixo}: um item por TC, sem repetir`);
  assert.equal(await pg.locator('.decupagem-ao-lado .decupagem-tc-tempo').first().innerText(), '00:02', `${sufixo}: na ordem do material`);
  assert.match(await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:03:00:00"]').innerText(), /03:00\s*Aqui ninguém leva carne crua para casa\.\s*Dona Zélia\s*trecho 4 de 17/, `${sufixo}: o TC, a fala, quem fala e o trecho`);
  assert.equal(await pg.locator('.decupagem-ao-lado .decupagem-tc-tempo').nth(1).innerText(), `1'20''`, `${sufixo}: o "aos 1'20''" depois do 00:02, escrito como no texto`);
  assert.match(await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:01:20:00"]').innerText(), /Brasa no ponto\s*trecho 17 de 17/, `${sufixo}: o "aos 1'20''" com a imagem e o trecho`);
  assert.match(await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:02:59:00"]').innerText(), /2×/, `${sufixo}: o TC que se repete mostra as vezes`);
  assert.match(await pg.locator('.decupagem-ao-lado').innerText(), /no roteiro/, `${sufixo}: a cabeça diz quantos estão no roteiro`);
  assert.equal(await pg.locator('.escrita-item-decupagem').count(), 0, `${sufixo}: ao lado, o "···" não tem a decupagem`);
  // a claquete e os cartões atrás do botão: a coluna é só a Decupagem
  assert.equal(await pg.locator('.escrita-lado > section:not(.decupagem-ao-lado)').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).length), 0, `${sufixo}: os cartões atrás do botão`);
  // a folha sem a margem dos balões
  assert.equal(await pg.locator('.folha-escrita').evaluate((e) => getComputedStyle(e).getPropertyValue('--coluna-dos-comentarios').trim()), '0px', `${sufixo}: sem a margem dos balões`);
  const mapa = await minimapa(pg);
  if (largura >= 1360) {
    assert.ok(mapa.aVista, `${sufixo}: o minimapa à esquerda da folha`);
    const m = await pg.locator('.minimapa-roteiro').boundingBox();
    const f = await pg.locator('.folha-escrita').boundingBox();
    assert.ok(m.x >= 0 && m.x + m.width <= f.x, `${sufixo}: o minimapa fora da folha, à esquerda (${m.x}+${m.width} ≤ ${f.x})`);
  } else {
    assert.ok(!mapa.aVista, `${sufixo}: entre 1000 e 1359, sem o minimapa`);
    assert.equal(mapa.recuo, 32, `${sufixo}: sem o minimapa, o recuo volta ao de sempre`);
  }
  const l0 = await larguras(pg);
  assert.ok(l0.ladoDireita <= largura, `${sufixo}: a lista dentro da tela (${l0.ladoDireita})`);
  assert.ok(l0.folha >= 440 && l0.lista >= 300, `${sufixo}: os mínimos de partida (${JSON.stringify(l0)})`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);

  // o divisor: todo à esquerda, 30% (ou o mínimo da folha); todo à direita, 70% (ou o mínimo da lista)
  await arrastar(pg, 0);
  const esq = await larguras(pg);
  const minFolha = Math.max(440, Math.round(esq.util * 0.3));
  assert.ok(Math.abs(esq.folha - minFolha) <= 3, `${sufixo}: à esquerda, a folha em ${minFolha} (${JSON.stringify(esq)})`);
  assert.ok(esq.lista >= 300, `${sufixo}: a lista nunca abaixo de 300`);
  await pg.waitForTimeout(150);
  assert.ok(await pg.locator('.folha-escrita-titulo').evaluate((t) => t.scrollHeight <= t.clientHeight + 1), `${sufixo}: na folha estreita, o título inteiro (quebra, não corta)`);
  await capturar(pg, `decupagem-${sufixo}-divisor-30`);
  await arrastar(pg, largura);
  const dir = await larguras(pg);
  assert.ok(dir.lista >= 300 && dir.folha >= 440, `${sufixo}: à direita, os mínimos (${JSON.stringify(dir)})`);
  assert.ok(dir.folha <= Math.round(dir.util * 0.7) + 3, `${sufixo}: a folha até 70% (${JSON.stringify(dir)})`);
  assert.ok(dir.folha > esq.folha, `${sufixo}: o divisor andou`);
  assert.ok(dir.ladoDireita <= largura, `${sufixo}: nada vaza à direita`);
  await capturar(pg, `decupagem-${sufixo}-divisor-70`);
  // o teclado: a seta para a esquerda tira 5%
  await pg.locator('.divisor-da-decupagem').focus();
  const antes = Number(await pg.locator('.divisor-da-decupagem').getAttribute('aria-valuenow'));
  await pg.keyboard.press('ArrowLeft');
  assert.equal(Number(await pg.locator('.divisor-da-decupagem').getAttribute('aria-valuenow')), antes - 5, `${sufixo}: a seta move o divisor`);
  await pg.waitForTimeout(600);
  const guardada = await larguras(pg);
  // a posição fica neste navegador
  await pg.reload();
  await liberada(pg);
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  await pg.waitForTimeout(400);
  const depois = await larguras(pg);
  assert.ok(Math.abs(depois.folha - guardada.folha) <= 2, `${sufixo}: depois de recarregar, o divisor no mesmo lugar (${guardada.folha} → ${depois.folha})`);
  await pg.evaluate(() => localStorage.removeItem('promeiro:decupagem.divisor'));

  // o clique no TC leva ao trecho e o realça
  await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:08:05:00"] .decupagem-tc-ir').click();
  await pg.waitForSelector('.folha-escrita-corpo > .linha-realcada', { state: 'attached' });
  await pg.waitForTimeout(700);
  const alvo = await pg.locator('.texto-escrita > p', { hasText: 'Público cantando' }).boundingBox();
  assert.ok(alvo.y > 0 && alvo.y + alvo.height < altura, `${sufixo}: o trecho à vista depois do clique`);

  // o "Pôr aqui": o TC num trecho novo, depois do trecho do cursor
  const trechos = await pg.locator('.texto-escrita > p').count();
  await selecionar(pg, 'OITO CHURRASQUEIROS');
  await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:07:12:00"]').hover();
  await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:07:12:00"] .decupagem-por-aqui').click();
  await pg.waitForFunction((n) => document.querySelectorAll('.texto-escrita > p').length === n + 1, trechos);
  const depoisDoCursor = await pg.locator('.texto-escrita > p').evaluateAll((ps) => ps.map((p) => p.textContent));
  const i = depoisDoCursor.findIndex((t) => t.startsWith('OITO CHURRASQUEIROS'));
  assert.equal(depoisDoCursor[i + 1], '07:12 Troféu em cima da mesa', `${sufixo}: o "Pôr aqui" põe o TC depois do trecho do cursor`);
  await pg.waitForTimeout(400);
  assert.match(await pg.locator('.decupagem-ao-lado .decupagem-tc[data-tc="00:07:12:00"]').innerText(), /2×/, `${sufixo}: a lista conta o TC de novo`);
  await pg.keyboard.press('Control+KeyZ');
  await pg.waitForFunction((n) => document.querySelectorAll('.texto-escrita > p').length === n, trechos);

  // o botão mostra e esconde a claquete e os cartões
  await pg.locator('.decupagem-cartoes').click();
  await pg.waitForSelector('.escrita-lado.com-cartoes');
  await pg.waitForTimeout(400);
  assert.ok(
    await pg.locator('.escrita-lado > section:not(.decupagem-ao-lado)').evaluateAll((els) => els.some((e) => e.getBoundingClientRect().height > 0)),
    `${sufixo}: os cartões à vista`,
  );
  assert.equal((await pg.locator('.decupagem-cartoes').innerText()).trim(), 'Esconder a claquete e os cartões');
  await coerente(pg, `${sufixo}, com os cartões`);
  await capturar(pg, `decupagem-${sufixo}-cartoes`);
  await pg.locator('.decupagem-cartoes').click();

  // o balão de comentário abre por cima da folha, dentro dela
  await selecionar(pg, 'UM SÓ TÍTULO');
  await pg.keyboard.press('Control+Alt+KeyM');
  await pg.waitForSelector('.balao-comentario.escrevendo textarea');
  await pg.waitForTimeout(400);
  const b = await pg.locator('.balao-comentario').boundingBox();
  const f = await pg.locator('.folha-escrita').boundingBox();
  const lado = await pg.locator('.escrita-lado .decupagem-ao-lado').boundingBox();
  assert.ok(b.x >= f.x - 1 && b.x + b.width <= f.x + f.width + 1, `${sufixo}: o balão dentro da folha (${b.x}..${b.x + b.width} em ${f.x}..${f.x + f.width})`);
  assert.ok(b.x + b.width <= lado.x, `${sufixo}: o balão não cobre a lista`);
  await capturar(pg, `decupagem-${sufixo}-comentario`);
  await pg.keyboard.press('Escape');
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

async function selecionar(pg, trecho) {
  await pg.evaluate((t) => {
    const andar = document.createTreeWalker(document.querySelector('.texto-escrita'), NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const i = n.data.indexOf(t);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      return;
    }
  }, trecho);
  await pg.waitForTimeout(150);
}

/** No tablet em pé e no celular: nada ao lado; a lista na folha que sobe pelo "···". */
async function pelaFolhaQueSobe(navegador, url, nome, opcoes, tema) {
  const sufixo = `${nome}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
  await pg.waitForTimeout(400);
  assert.equal(await pg.locator('.pagina-escrita.com-decupagem').count(), 0, `${sufixo}: nada ao lado`);
  assert.equal(await pg.locator('.divisor-da-decupagem').count(), 0, `${sufixo}: sem o divisor`);
  await pg.locator('#escrita-mais').click();
  await pg.locator('.escrita-item-decupagem').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe.aberta');
  await pg.waitForTimeout(500);
  assert.equal(await pg.locator('.folha-da-decupagem .decupagem-tc').count(), TCS, `${sufixo}: a lista inteira na folha que sobe`);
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
  await pg.waitForSelector('.decupagem-ao-lado .decupagem-vazia');
  assert.equal(await pg.locator('.decupagem-ao-lado .decupagem-tc').count(), 0, `${sufixo}: nenhum TC`);
  assert.match(await pg.locator('.decupagem-ao-lado .decupagem-vazia').innerText(), /Os TCs do texto aparecem aqui/, `${sufixo}: o texto do vazio`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A tela do roteiro (a revisão): a Decupagem ao lado do texto, com o divisor; a 1000 px, sem o minimapa. */
async function naTelaDoRoteiro(navegador, url, largura, tema) {
  const sufixo = `roteiro-${largura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: largura, height: 900 }, colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/r/${REVISAO}`);
  await pg.waitForSelector('.area.com-decupagem .decupagem-ao-lado .decupagem-tc', { timeout: 45000 });
  await pg.waitForTimeout(600);
  assert.equal(await pg.locator('.area .decupagem-ao-lado .decupagem-tc').count(), TCS, `${sufixo}: os TCs do texto`);
  assert.equal(await pg.locator('.area .divisor-da-decupagem').count(), 1, `${sufixo}: o divisor`);
  assert.equal(await pg.locator('.roteiro-item-decupagem').count(), 0, `${sufixo}: ao lado, o "···" não tem a decupagem`);
  const texto = await pg.locator('.area .folha').first().boundingBox();
  const lado = await pg.locator('.area .decupagem-ao-lado').boundingBox();
  assert.ok(texto.width >= 440 && lado.width >= 300 && texto.x + texto.width <= lado.x, `${sufixo}: o texto e a lista lado a lado (${JSON.stringify({ texto, lado })})`);
  assert.ok(lado.x + lado.width <= largura, `${sufixo}: nada vaza à direita`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);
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
  const navegador = await chromium.launch();
  try {
    for (const tema of ['light', 'dark']) {
      await noComputador(navegador, s.url, 1440, 900, tema);
      await noComputador(navegador, s.url, 1000, 768, tema);
      await semTc(navegador, s.url, tema);
      await naTelaDoRoteiro(navegador, s.url, 1440, tema);
      await naTelaDoRoteiro(navegador, s.url, 1000, tema);
      await pelaFolhaQueSobe(navegador, s.url, '820x1180', { viewport: { width: 820, height: 1180 }, hasTouch: true }, tema);
      await pelaFolhaQueSobe(navegador, s.url, '390', { ...devices['iPhone 13'] }, tema);
    }
    console.log('ok: a Decupagem ao lado da folha (#460, F8): o divisor, o Pôr aqui, os cartões, o minimapa, o vazio, a tela do roteiro e a folha que sobe');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
