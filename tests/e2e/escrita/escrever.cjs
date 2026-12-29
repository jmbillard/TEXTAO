// Ponta a ponta do escrever na folha (#190), rodado à parte do vitest: `PARTE=escrever npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso (a Marina é redatora pelo e-mail). Nomes, servidores e caminhos fictícios.
//
// No computador (claro): a Marina abre um Novo roteiro e escreve. O tipo adivinhado aparece na margem com "?"; o Tab
// confirma, o Tab de novo abre o menu do tipo (o número escolhe), o Shift+Tab volta. O "/" abre o menu com os doze
// comandos, que filtra pelo teclado (setas, Enter e Tab escolhem; Esc fecha); a locação sai como o cabeçalho do grupo,
// a locução em caixa alta. O timecode e o arquivo da rede viram fichas quando o cursor sai deles; a do arquivo mostra o
// nome, abre o caminho inteiro e copia.
// O Ctrl+U marca a arte no selecionado (no meio da frase) e, sem seleção, o trecho todo; a lista ao lado numera as
// artes sem repetir, e o clique nela abre o tipo da arte (opcional). O clique na margem abre o menu do tipo (com os
// números). O rodapé conta as palavras, as da locução e o tempo de leitura, com os atalhos à vista; o "?" abre o cartão
// dos atalhos, mas no texto é só um "?". Ao recarregar, os tipos e as artes voltam.
//
// No escuro, com o movimento reduzido, e no celular (a folha sem rolar para o lado).
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e o vídeo da escrita (computador, claro).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=escrever npm run e2e:escrita
const assert = require('node:assert/strict');
const { paresDaRodada } = require('../variantes.cjs');
const { mkdirSync, readdirSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');

const { artesAbertas, novoRoteiroNaEscrita, subirEscrita, LIA, MARINA } = require('./comum.cjs');
const { abrirOsAtalhos } = require('../tours-das-telas.cjs');
let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=escrever npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const CAMINHO = '\\\\srv-promo\\brutos\\DESAFIO_BRASA\\EP08\\CAM_A_014.mxf';

const TABELAS = {
  tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }],
  tblKeyRed: [],
  tblEdi: [{ id: 'recE1', fields: { editor: 'Caio Brandão' } }],
  tblKeyEdi: [],
};
async function entrar(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
/** Nenhum item com faixa colorida na borda esquerda (a "unha"). */
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
/** O rótulo da margem do trecho n (0 é o primeiro): o texto ("LOC?") e o tipo. */
const rotulo = async (p, n) => (await p.locator('.margem-dos-tipos .tipo-na-margem').nth(n).innerText()).replace(/\s+/g, '');
const tipos = (p) => p.locator('.texto-escrita > p').evaluateAll((ps) => ps.map((x) => `${x.dataset.tipo}${x.dataset.confirmado === 'true' ? '' : '?'}`));
// a arte que sai ainda fica um instante na lista, recolhendo (as Vagas)
const artesDaLista = (p) => p.locator('.artes-da-escrita .vaga-y:not(.saindo) .arte-linha .txt b').allInnerTexts();
/** A lista das artes chega a `esperado`: a lateral relê o texto com uma espera curta (#460), não a cada tecla. */
const listaDeArtes = async (p, esperado, mensagem) => {
  const ate = Date.now() + 2000;
  let lidas = await artesDaLista(p);
  while (JSON.stringify(lidas) !== JSON.stringify(esperado) && Date.now() < ate) {
    await p.waitForTimeout(50);
    lidas = await artesDaLista(p);
  }
  assert.deepEqual(lidas, esperado, mensagem);
};
const devagar = { delay: 10 };

async function aMarinaEscreve(navegador, url) {
  const video = CAPTURAS ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 1440, height: 900 } } } : {};
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { viewport: { width: 1440, height: 900 }, colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'], ...video });
  await p.waitForSelector('.roteiros-escritos');
  await p.click('.novo-roteiro');
  await novoRoteiroNaEscrita(p);
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  const id = /#\/roteiros\/([\w-]+)$/.exec(p.url())[1];

  // o palpite com "?" e o Tab: confirma, troca, volta
  await p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', devagar);
  await p.waitForFunction(() => document.querySelector('.tipo-na-margem')?.textContent.replace(/\s/g, '') === 'LOC?');
  assert.deepEqual(await tipos(p), ['locucao?']);
  await capturar(p, '01-palpite-claro');
  await p.keyboard.press('Tab');
  assert.deepEqual(await tipos(p), ['locucao'], 'o Tab confirma o palpite');
  assert.equal(await rotulo(p, 0), 'LOC');
  // P8 (teste de uso, 19/12): no tipo já escolhido, o Tab abre o menu do tipo, e o número escolhe
  await p.keyboard.press('Tab');
  await p.waitForSelector('.menu-do-tipo');
  assert.deepEqual(await tipos(p), ['locucao'], 'o Tab de novo só abre o menu do tipo');
  await p.keyboard.press('2');
  await p.waitForSelector('.menu-do-tipo', { state: 'detached' });
  assert.deepEqual(await tipos(p), ['arte'], 'o 2 do menu escolhe a arte');
  await listaDeArtes(p, ['NESTE SÁBADO, A BRASA DECIDE.'], 'o trecho de arte entra na lista');
  await p.keyboard.press('Shift+Tab');
  assert.deepEqual(await tipos(p), ['locucao'], 'o Shift+Tab volta');
  await listaDeArtes(p, [], 'deixou de ser arte, saiu da lista');
  // o palpite é refeito enquanto se digita: o trecho novo começa sem tipo e vira sonora pelo texto
  await p.keyboard.press('Enter');
  await p.keyboard.type('Dona Zélia, de Pelotas: Aqui ninguém leva carne crua ', devagar);
  assert.deepEqual(await tipos(p), ['locucao', 'sonora?']);

  // a ficha do timecode, quando o cursor sai dela
  await p.keyboard.type('00:12:41:08', devagar);
  assert.equal(await p.locator('.ficha-do-texto-timecode').count(), 0, 'enquanto se digita, ainda não é ficha');
  await p.keyboard.type('.');
  await p.waitForSelector('.ficha-do-texto-timecode');
  assert.equal(await p.locator('.ficha-do-texto-timecode').innerText(), '00:12:41:08');

  // o "/": os doze comandos, o filtro pelo teclado, as setas e o Esc
  await p.keyboard.press('Enter');
  await p.keyboard.type('/');
  await p.waitForSelector('.menu-da-barra');
  const comandos = await p.locator('.menu-da-barra [data-comando]').evaluateAll((bs) => bs.map((b) => b.dataset.comando));
  assert.deepEqual(comandos, ['locucao', 'arte', 'sonora', 'edicao', 'trilha', 'locutor', 'producao', 'locacao', 'comentario', 'timecode', 'arquivo', 'texto']);
  await p.keyboard.type('lo');
  // o menu filtra um quadro depois da tecla
  await p.waitForFunction((n) => document.querySelectorAll('.menu-da-barra [data-comando]').length === n, 3);
  assert.deepEqual(await p.locator('.menu-da-barra [data-comando]').evaluateAll((bs) => bs.map((b) => b.dataset.comando)), ['locucao', 'locutor', 'locacao']);
  await capturar(p, '02-barra-claro');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.menu-da-barra', { state: 'detached' });
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Backspace');
  // a locação: o "/loca" e o Enter; o "/" sai do texto
  await p.keyboard.type('/loca');
  // o menu filtra um quadro depois da tecla
  await p.waitForFunction((n) => document.querySelectorAll('.menu-da-barra [data-comando]').length === n, 1);
  assert.deepEqual(await p.locator('.menu-da-barra [data-comando]').evaluateAll((bs) => bs.map((b) => b.dataset.comando)), ['locacao']);
  await p.keyboard.press('Enter');
  await p.waitForSelector('.menu-da-barra', { state: 'detached' });
  await p.keyboard.type('Galpão da final', devagar);
  assert.deepEqual((await tipos(p)).slice(2), ['locacao']);
  const locacao = p.locator('.texto-escrita > p').nth(2);
  assert.equal(await locacao.evaluate((e) => e.textContent), 'Galpão da final', 'o "/loca" saiu do texto');
  assert.equal(await locacao.evaluate((e) => getComputedStyle(e).textTransform), 'uppercase');

  // a edição pelo Tab do menu, e o arquivo da rede (#460): a ficha mostra o caminho inteiro, com a pasta mais clara; o
  // clique põe o cursor nela (a ficha não troca de fonte), e o copiar mora nos Arquivos, ao lado
  await p.keyboard.press('Enter');
  await p.keyboard.type('/edi');
  await p.keyboard.press('Tab');
  await p.keyboard.type(`Abre no fogo; do bruto: ${CAMINHO} aos 1'20''`, { delay: 4 });
  await p.keyboard.press('Enter');
  assert.deepEqual((await tipos(p)).slice(3), ['edicao', 'texto?']);
  await p.waitForSelector('.ficha-do-texto-arquivo:not(.ficha-do-texto-pasta)');
  assert.equal((await p.locator('.ficha-do-texto-arquivo:not(.caminho-proposto)').evaluateAll((es) => es.map((e) => e.innerText).join(''))).trim(), CAMINHO, 'a ficha mostra o caminho inteiro');
  assert.ok((await p.locator('.ficha-do-texto-pasta').count()) > 0, 'a pasta, mais clara');
  assert.equal(await p.locator('.texto-escrita .ficha-do-texto-timecode').nth(1).innerText(), "1'20''");
  const fonte = () => p.locator('.ficha-do-texto-arquivo:not(.ficha-do-texto-pasta)').last().evaluate((e) => getComputedStyle(e).fontFamily);
  const fonteAntes = await fonte();
  await p.locator('.ficha-do-texto-arquivo:not(.ficha-do-texto-pasta)').last().click();
  await p.waitForSelector('.ficha-do-texto-arquivo.ficha-em-edicao');
  assert.equal(await fonte(), fonteAntes, 'o clique não troca a fonte da ficha');
  assert.equal(await p.locator('.balao-da-ficha').count(), 0, 'o clique no arquivo edita no lugar, sem o balão');
  // a lista pode já estar aberta: o roteiro nasce no workspace Decupagem, que abre os Arquivos se a troca para a
  // Escrita chega depois dele (na rodada inteira, com três partes juntas); fechada, abre pela seta
  await p.waitForSelector('.material-do-roteiro .material-item', { state: 'attached' });
  const fechada = p.locator('.material-do-roteiro .prod-grupo-chev[aria-expanded="false"]');
  if (await fechada.count()) await fechada.click();
  await p.waitForSelector('.material-do-roteiro .prod-grupo-chev[aria-expanded="true"]');
  await p.locator('.material-do-roteiro .material-item button[aria-label^="Copiar"], .material-do-roteiro .material-item button[title^="Copiar"]').first().click();
  await p.waitForFunction((c) => navigator.clipboard.readText().then((t) => t === c), CAMINHO, { timeout: 3000 });
  await semCheckVerde(p, 'o arquivo e os Arquivos');
  await capturar(p, '03-arquivo-claro');
  await p.locator('.material-do-roteiro .prod-grupo-chev').click();

  // o Ctrl+U no meio da frase: a arte na lista
  await p.click('.texto-escrita > p >> nth=-1');
  await p.keyboard.type('OITO CHURRASQUEIROS. UM SÓ TÍTULO.', devagar);
  await p.keyboard.press('Home');
  for (let i = 0; i < 'OITO CHURRASQUEIROS'.length; i++) await p.keyboard.press('Shift+ArrowRight');
  // a seleção chega ao editor um instante depois da tecla (o selectionchange)
  await p.waitForTimeout(150);
  await p.keyboard.press('Control+u');
  await p.waitForTimeout(100);
  assert.equal(await p.locator('.texto-escrita > p >> nth=-1').locator('u.arte').innerText(), 'OITO CHURRASQUEIROS');
  await listaDeArtes(p, ['OITO CHURRASQUEIROS']);
  // o "/arte": o trecho todo, com a marca da arte
  await p.keyboard.press('End');
  await p.waitForTimeout(100);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/arte');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Desafio da Brasa', devagar);
  await listaDeArtes(p, ['OITO CHURRASQUEIROS', 'Desafio da Brasa']);
  // sem repetir: a mesma arte em outra caixa e pontuação
  await p.keyboard.press('Enter');
  await p.keyboard.type('E A FINAL TEM ', devagar);
  await p.keyboard.type('Oito churrasqueiros!', devagar);
  for (let i = 0; i < 'Oito churrasqueiros!'.length; i++) await p.keyboard.press('Shift+ArrowLeft');
  await p.waitForTimeout(150);
  await p.keyboard.press('Control+u');
  await p.waitForTimeout(100);
  await listaDeArtes(p, ['OITO CHURRASQUEIROS', 'Desafio da Brasa'], 'a arte repetida conta uma vez');
  assert.match(await p.locator('.artes-da-escrita li').first().innerText(), /2 vezes/);
  // o Ctrl+U sem seleção: o trecho todo
  await p.keyboard.press('End');
  await p.waitForTimeout(100);
  await p.keyboard.press('Enter');
  await p.keyboard.type('AMANHÃ, DEPOIS DO FILME', devagar);
  await p.keyboard.press('Control+u');
  assert.equal((await tipos(p)).at(-1), 'arte');
  await listaDeArtes(p, ['OITO CHURRASQUEIROS', 'Desafio da Brasa', 'AMANHÃ, DEPOIS DO FILME']);
  assert.equal(await p.locator('.artes-da-escrita .vaga-y:not(.saindo) .b').allInnerTexts().then((ns) => ns.join(',')), '1,2,3', 'numeradas');

  // o tipo da arte, opcional: o clique na lista abre o balão da arte, o mesmo da revisão
  await p.locator('.artes-da-escrita .arte-linha').nth(1).click();
  await p.waitForSelector('.popover[aria-label="Editar marcação"]');
  await capturar(p, '04-artes-claro');
  await p.keyboard.press('Escape');

  // a margem: o clique abre o menu do tipo, e o número escolhe
  await p.locator('.tipo-na-margem').nth(1).click();
  await p.waitForSelector('.menu-do-tipo');
  await capturar(p, '05-menu-do-tipo-claro');
  await p.keyboard.press('7');
  await p.waitForSelector('.menu-do-tipo', { state: 'detached' });
  assert.equal((await tipos(p))[1], 'producao', 'o 7 é a produção');
  await p.locator('.tipo-na-margem').nth(1).click();
  await p.click('.menu-do-tipo .menu-item:has-text("Deixar o PROMeiro adivinhar")');
  assert.equal((await tipos(p))[1], 'sonora?', 'de volta ao palpite');

  // o rodapé (#460): o tempo num número só, as artes e o "?"; o "?" no texto é só um "?", fora dele abre o cartão. Os
  // atalhos mais usados do workspace voltam ao rodapé (Jean, 19/12)
  const rodape = await p.locator('.rodape-da-escrita').innerText();
  assert.match(rodape, /^\s*\d+(''|'\d*'')?[\s\S]*3\s+artes[\s\S]*\?\s+atalhos\s+\/\s+comandos\s+Tab\s+confirma o tipo\s+Ctrl\+U\s+marcar arte\s+Ctrl\+Alt\+M\s+comentar\s+Ctrl\+Enter\s+mandar\s*$/);
  assert.doesNotMatch(rodape, /palavras|de leitura/, 'os números de antes saíram do rodapé');
  const tecla = await p.locator('.rodape-da-escrita kbd').first().evaluate((k) => getComputedStyle(k).borderTopWidth);
  assert.equal(tecla, '1px', 'a tecla do rodapé se vê (com borda, como nas outras telas)');
  await p.click('.texto-escrita > p >> nth=0');
  await p.keyboard.press('End');
  await p.keyboard.type(' E AGORA?');
  assert.equal(await p.locator('.atalhos-cartao').count(), 0, 'no texto, o "?" é do texto');
  assert.match(await p.locator('.texto-escrita > p >> nth=0').innerText(), /E AGORA\?$/);
  await p.click('.folha-escrita-sobre');
  await p.keyboard.press('?');
  await p.waitForSelector('.atalhos-cartao');
  assert.match(await p.locator('.atalhos-cartao').innerText(), /Escrever[\s\S]*Tab[\s\S]*Shift\+Tab/i);
  await capturar(p, '06-atalhos-claro');
  await p.keyboard.press('Escape');

  await salvou(p);
  await semCheckVerde(p, 'a folha');
  await semUnha(p, 'a folha', '.folha-escrita *, .escrita-lado *, .menu *, .popover *, .estatisticas *');
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, '07-folha-claro');

  // ao recarregar, os tipos, as fichas e as artes voltam
  const antes = await tipos(p);
  await p.reload();
  await p.waitForSelector('.tipo-na-margem');
  assert.deepEqual(await tipos(p), antes);
  await listaDeArtes(p, ['OITO CHURRASQUEIROS', 'Desafio da Brasa', 'AMANHÃ, DEPOIS DO FILME']);
  assert.ok(await p.locator('.ficha-do-texto-arquivo').count());
  assert.deepEqual(erros, []);
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho) renameSync(caminho, join(CAPTURAS, 'escrever-computador-claro.webm'));
  return id;
}

/**
 * A lateral parada (#460): a claquete preta recolhida com o resumo, que abre e fica lembrada; a duração livre; o cartão
 * Tempo com o número do rodapé e a régua com as falas e as partes; a classificação só com o selo; sem o Locutor.
 */
async function aLateralParada(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await p.waitForSelector('.escrita-lado .claquete-da-escrita');
  const lado = await p.locator('.escrita-lado > .vaga-y > .vaga-dentro > *').evaluateAll((es) => es.map((e) => e.className));
  assert.match(lado[0], /claquete-da-escrita/, 'a claquete no topo da lateral');
  assert.match(lado[1], /cartao-do-tempo/, 'o Tempo logo depois');
  assert.match(lado[2], /material-do-roteiro/, '#460: os Arquivos depois do Tempo');
  assert.ok(lado.findIndex((c) => /artes-da-escrita/.test(c)) > 2, 'as Artes depois dos Arquivos');
  assert.match(await p.locator('.material-do-roteiro').innerText(), /Arquivos/);
  assert.equal(await p.locator('.material-do-roteiro .ponto-de-montagem-valor, .material-do-roteiro .ponto-de-montagem').count(), 0, 'sem o ponto de montagem fora da edição');
  const claquete = p.locator('.claquete-da-escrita');
  assert.equal(await claquete.getAttribute('data-recolhida'), 'true', 'a claquete começa recolhida');
  assert.equal(await p.locator('.claquete-campos').isVisible(), false);
  await p.click('.claquete-cabeca');
  await p.waitForFunction(() => !document.querySelector('.claquete-da-escrita')?.hasAttribute('data-recolhida'));
  const campos = await p.locator('.claquete-campos').innerText();
  // a classificação aparece também sem o selo, para poder escolher (a análise de UI, 19/12)
  assert.match(campos, /Atração[\s\S]*Redator[\s\S]*Praça[\s\S]*Duração[\s\S]*Classificação/i);
  assert.doesNotMatch(campos, /Locutor/i, 'sem o Locutor');

  // a duração livre: o número digitado vira opção ("usar 37''"), e o rodapé passa a medir contra ela
  await p.locator('.claquete-duracao').click();
  await p.waitForSelector('.escolha-no-balao-lista');
  await p.keyboard.type('37');
  await p.waitForFunction(() => /usar 37''/.test(document.querySelector('.escolha-no-balao-lista')?.textContent ?? ''));
  await p.keyboard.press('Enter');
  await p.waitForSelector('.escolha-no-balao-lista', { state: 'detached' });
  await p.waitForFunction(() => /de 37''/.test(document.querySelector('.rodape-da-escrita .tempo-em-numero')?.textContent ?? ''));

  // o cartão Tempo: o mesmo número do rodapé na cabeça; aberto, a régua com as falas, as marcas e as partes
  const doRodape = await p.locator('.rodape-da-escrita .tempo-em-numero').innerText();
  assert.equal(await p.locator('.cartao-do-tempo .cabeca-estado .tempo-em-numero').innerText(), doRodape, 'um número só');
  await p.click('.cartao-do-tempo .hoje-bloco-cabeca');
  await p.waitForSelector('.regua-fala', { state: 'visible' });
  assert.ok((await p.locator('.regua-fala').count()) >= 2, 'uma fala por trecho de locução e de sonora');
  assert.ok(await p.locator('.regua-fala.sonora').count(), 'a sonora na régua');
  assert.match(await p.locator('.regua-partes').innerText(), /locução \d+''[\s\S]*sonoras \d+''/);
  await semUnha(p, 'a lateral parada', '.escrita-lado *');
  await semCheckVerde(p, 'a lateral parada');
  if (CAPTURAS) {
    await p.click('.claquete-cabeca');
    await p.evaluate(() => scrollTo(0, 0));
    await capturar(p, '14-lateral-claro');
    await p.emulateMedia({ colorScheme: 'dark' });
    await capturar(p, '15-lateral-escuro');
    await p.setViewportSize({ width: 390, height: 844 });
    await capturar(p, '16-lateral-celular-escuro');
    await p.emulateMedia({ colorScheme: 'light' });
    await capturar(p, '17-lateral-celular-claro');
    await p.locator('.cartao-do-tempo').scrollIntoViewIfNeeded();
    await capturar(p, '18-tempo-celular-claro');
    await p.emulateMedia({ colorScheme: 'dark' });
    await capturar(p, '19-tempo-celular-escuro');
    await p.emulateMedia({ colorScheme: 'light' });
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click('.claquete-cabeca');
  }

  // aberta, a claquete fica aberta ao recarregar (lembrada no navegador)
  await p.reload();
  await p.waitForSelector('.claquete-da-escrita');
  assert.equal(await p.locator('.claquete-da-escrita').getAttribute('data-recolhida'), null, 'a escolha lembrada');
  assert.match(await p.locator('.rodape-da-escrita .tempo-em-numero').innerText(), /de 37''/, 'a duração guardada');
  // a 1024, a escrita na largura da barra do topo; com a barra colorida, o botão da ponta não encosta nela
  await p.setViewportSize({ width: 1024, height: 768 });
  const ponta = await p.evaluate(() => document.querySelector('.escrita-barra > :last-child').getBoundingClientRect().right - document.querySelector('.barra-topo .perfil').getBoundingClientRect().right);
  assert.ok(Math.abs(ponta) <= 0.5, `a 1024, a escrita acaba onde a barra do topo acaba (${ponta}px)`);
  const vao = await p.evaluate(() => {
    document.documentElement.setAttribute('data-estilo', 'gradientes');
    const v = document.querySelector('.escrita-barra > :last-child').getBoundingClientRect().top - document.querySelector('.barra-topo').getBoundingClientRect().bottom;
    document.documentElement.removeAttribute('data-estilo');
    return v;
  });
  assert.ok(vao >= 8, `no Gradientes, o botão solto da barra do topo (${vao}px)`);
  // no tablet, sem os atalhos de teclado (como o rodapé da revisão), e nada do rodapé passa da tela
  await p.setViewportSize({ width: 820, height: 1180 });
  const fim = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.rodape-da-escrita *')].map((e) => e.getBoundingClientRect().right)));
  assert.ok(fim <= 820, `o rodapé dentro da tela a 820 px (vai até ${fim})`);
  assert.ok(await p.locator('.rodape-da-escrita .atalhos-da-escrita').isHidden(), 'no tablet, sem os atalhos');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.click('.claquete-cabeca');
  await p.waitForSelector('.claquete-da-escrita[data-recolhida]');
  assert.match(await p.locator('.claquete-resumo').innerText(), /37''/, 'recolhida, o resumo com a duração');
  // recolhida, a seta para a direita, como as das listas
  await p.waitForFunction(() => getComputedStyle(document.querySelector('.claquete-da-escrita .claquete-cabeca > svg')).transform === 'matrix(0, -1, 1, 0, 0, 0)');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function noEscuroSemMovimento(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  await p.waitForSelector('.tipo-na-margem');
  const anims = await p.evaluate(() => [...document.querySelectorAll('.tipo-na-margem, .tipo-na-margem-nome, .texto-escrita .ficha-do-texto, .escrita-lado')].map((e) => getComputedStyle(e).animationName).filter((n) => n !== 'none'));
  assert.deepEqual(anims, [], 'com o movimento reduzido, nada anima');
  await p.click('.texto-escrita > p >> nth=-1');
  await p.keyboard.press('End');
  await p.waitForTimeout(100);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/');
  await p.waitForSelector('.menu-da-barra');
  await semCheckVerde(p, 'o menu no escuro');
  await semUnha(p, 'o menu no escuro', '.folha-escrita *, .escrita-lado *, .menu *, .popover *, .estatisticas *');
  await capturar(p, '08-barra-escuro');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Backspace');
  // #460: o arquivo se edita no lugar; o balão fica com o timecode
  await p.locator('.texto-escrita .ficha-do-texto-timecode').first().click();
  await p.waitForSelector('.balao-da-ficha');
  await capturar(p, '09-ficha-escuro');
  await p.keyboard.press('Escape');
  await p.evaluate(() => scrollTo(0, 0));
  await semCheckVerde(p, 'a folha no escuro');
  await capturar(p, '10-folha-escuro');
  await abrirOsAtalhos(p);
  await capturar(p, '11-atalhos-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function noCelular(navegador, url, id) {
  for (const [tema, sufixo] of paresDaRodada()) {
    const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { ...devices['iPhone 13'], colorScheme: tema });
    await p.waitForSelector('.folha-escrita .texto-escrita p');
    await semRolagemDeLado(p, `a folha no celular (${sufixo})`);
    await semCheckVerde(p, `a folha no celular (${sufixo})`);
    await capturar(p, `12-folha-celular-${sufixo}`);
    await p.locator('.artes-da-escrita').scrollIntoViewIfNeeded();
    await semRolagemDeLado(p, `as artes no celular (${sufixo})`);
    await capturar(p, `13-artes-celular-${sufixo}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

/** O texto de um PDF, sem os espaços (o espaçamento das letras parte as palavras). */
async function paginasDoPdf(pdf) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array(pdf), useSystemFonts: true }).promise;
  const paginas = [];
  for (let n = 1; n <= doc.numPages; n++) paginas.push((await (await doc.getPage(n)).getTextContent()).items);
  return paginas;
}

async function textoDoPdf(pdf) {
  return (await paginasDoPdf(pdf)).flat().map((i) => i.str).join('').replace(/\s/g, '');
}

/** No PDF, o título comprido sai inteiro e cada trecho tem o rótulo, no Texto e nas Colunas, no Clássico e no Retrô. */
async function noPdf(navegador, url, api) {
  const id = 'roteiroDoPdf';
  await fetch(`${api}/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': MARINA, 'content-type': 'application/json' }, body: JSON.stringify({ id, titulo: '' }) });
  const { ctx, p } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1440, height: 900 } });
  await p.locator('.texto-escrita').waitFor();
  await p.evaluate(() => document.querySelector('[data-dock-workspace="escrita"]')?.click());
  const titulo = 'Festa na Praça, a chamada do fim de semana inteiro, com os shows de sábado e de domingo à noite';
  await p.locator('.folha-escrita-titulo').fill(titulo);
  await p.locator('.texto-escrita').evaluate((e) => {
    const trecho = (tipo, text) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: text ? [{ type: 'text', text }] : [] });
    e.editor.commands.setContent({ type: 'doc', content: [trecho('locucao', 'neste sábado'), trecho('edicao', 'plano aberto'), trecho('trilha', 'sobe o som'), trecho('comentario', 'fundo claro'), trecho('arte', '')] });
  });
  for (const estilo of ['retro', 'classico']) {
    await p.request.put(`${api}/eu/preferencias`, { headers: { 'cf-access-authenticated-user-email': MARINA }, data: { 'tema.estilo': estilo } });
    await p.reload();
    await p.locator('.texto-escrita > p[data-tipo="comentario"]').waitFor();
    for (const visao of ['texto', 'colunas']) {
      await p.emulateMedia({ media: null });
      await p.locator(`[data-dock-ver="${visao}"]`).click();
      await p.waitForTimeout(800);
      // com margens, o papel fica mais estreito que a tela e o título pede mais linhas
      const texto = await textoDoPdf(await p.pdf({ format: 'A4', margin: { left: '10mm', right: '10mm' } }));
      const onde = `no PDF, ${estilo}, ${visao}`;
      assert.ok(texto.includes(titulo.replace(/\s/g, '')), `${onde}: o título inteiro (${texto.slice(0, 80)})`);
      for (const rotulo of ['LOC', 'EDIÇÃO', 'TRILHA', 'DESIGN']) assert.ok(texto.includes(rotulo), `${onde}: o rótulo ${rotulo}`);
      assert.ok(!texto.includes('quentranatela'), `${onde}: sem o exemplo do trecho vazio`);
    }
  }
  await p.request.put(`${api}/eu/preferencias`, { headers: { 'cf-access-authenticated-user-email': MARINA }, data: { 'tema.estilo': 'classico' } });

  // as margens, com a tela ainda na largura do computador (as medidas da grade ficam no estilo da folha)
  const letraDoTitulo = (seletor) => p.locator(seletor).evaluate((e) => { const c = getComputedStyle(e); return [c.fontFamily, c.fontSize, c.fontWeight, c.textTransform, c.opacity]; });
  const margens = async () => {
    const naTela = await letraDoTitulo('textarea.folha-escrita-titulo');
    await p.emulateMedia({ media: 'print' });
    assert.deepEqual(await letraDoTitulo('.titulo-no-papel'), naTela, 'no papel, o título com a letra da tela');
    const medida = await p.evaluate(() => {
      const caixa = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return [r.left + parseFloat(c.paddingLeft), r.right - parseFloat(c.paddingRight)]; };
      const trechos = [...document.querySelectorAll('.texto-escrita > p:not([data-tipo="locacao"])')].map(caixa);
      const folha = document.querySelector('.folha-escrita').getBoundingClientRect();
      const livre = document.querySelector('.escrita').getBoundingClientRect();
      return {
        titulo: caixa(document.querySelector('.titulo-no-papel'))[0] - folha.left,
        esquerda: Math.min(...trechos.map(([e]) => e)) - folha.left,
        direita: folha.right - Math.max(...trechos.map(([, d]) => d)),
        foraDoCentro: (folha.left - livre.left) - (livre.right - folha.right),
      };
    });
    await p.emulateMedia({ media: null });
    const refeitas = await p.evaluate(() => document.getAnimations().filter((a) => a.animationName && a.playState === 'running' && a.effect.target.closest('.folha-escrita')).map((a) => `${a.animationName} em ${a.effect.target.className}`));
    assert.deepEqual(refeitas, [], 'ao fechar a impressão, a folha não refaz a entrada');
    return medida;
  };
  await p.locator('[data-dock-ver="texto"]').click();
  await p.locator('.expandir-a-folha').click();
  await p.waitForTimeout(1300);
  const folha = await margens();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  await p.locator('[data-dock-ver="colunas"]').click();
  await p.waitForTimeout(800);
  await p.locator('.expandir-a-folha').click();
  await p.waitForTimeout(1300);
  await margens();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1300);
  for (const onde of ['Colunas', 'Decupagem']) {
    if (onde === 'Decupagem') { await p.locator('[data-dock-workspace="decupagem"]').click(); await p.waitForTimeout(1300); }
    const m = await margens();
    assert.deepEqual([m.titulo, m.esquerda, m.direita, m.foraDoCentro], [folha.esquerda, folha.esquerda, folha.direita, 0], `no papel, ${onde}: as margens da Folha e o título na primeira coluna`);
  }

  // nas Colunas, nenhum rótulo sozinho no pé da página
  await p.locator('[data-dock-workspace="escrita"]').click();
  await p.locator('.texto-escrita').evaluate((e) => {
    const tipos = ['locacao', 'locucao', 'arte', 'sonora', 'edicao', 'trilha', 'comentario'];
    e.editor.commands.setContent({ type: 'doc', content: Array.from({ length: 140 }, (_, i) => ({ type: 'paragraph', attrs: { tipo: tipos[(i * 3) % 7], confirmado: true }, content: [{ type: 'text', text: `T${i}: curto.` }] })) });
  });
  await p.locator('[data-dock-ver="colunas"]').click();
  await p.waitForTimeout(1300);
  const sozinhos = [];
  // cada margem de baixo quebra as páginas num ponto diferente
  for (const bottom of ['10mm', '16mm', '22mm', '28mm']) {
    for (const itens of await paginasDoPdf(await p.pdf({ format: 'A4', margin: { top: '10mm', bottom } }))) {
      for (const r of itens.filter((i) => /^(LOC|LOCAÇÃO|ARTE|SONORA|EDIÇÃO|TRILHA|DESIGN)$/.test(i.str.replace(/\s/g, '')))) {
        const [x, y] = [r.transform[4], r.transform[5]];
        if (!itens.some((i) => i.str.trim() && i.transform[5] < y - 2 && y - i.transform[5] < 30 && Math.abs(i.transform[4] - x) < 60)) sozinhos.push(`${r.str} (${bottom})`);
      }
    }
  }
  assert.deepEqual(sozinhos, [], 'no PDF das Colunas, o rótulo vai com o trecho dele');
  await ctx.close();

  // a revisão leva o título na primeira página
  const agora = new Date().toISOString();
  const meta = { claquete: 'CHAMADA_DO_PAPEL', titulo: 'O título que vai ao papel', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: '2026-12-30', capitulo: null, edicao: '', praca: 'SP', redator: '', editor: '', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'coluna_unica', status: 'em_edicao' };
  await fetch(`${api}/roteiros/revisaoDoPdf`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': MARINA, 'content-type': 'application/json' }, body: JSON.stringify({ roteiro: { id: 'revisaoDoPdf', meta, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Abre no fogo aceso' }] }] }, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  const rev = await entrar(navegador, url, '#/r/revisaoDoPdf', MARINA, { viewport: { width: 1440, height: 900 } });
  await rev.p.getByText('Abre no fogo aceso').first().waitFor();
  const texto = await textoDoPdf(await rev.p.pdf({ format: 'A4' }));
  assert.ok(texto.startsWith(meta.titulo.replace(/\s/g, '')), `no PDF da revisão, o título antes do texto (${texto.slice(0, 80)})`);
  await rev.p.emulateMedia({ media: 'print' });
  assert.equal(await rev.p.locator('.titulo-no-papel').evaluate((e) => getComputedStyle(e).opacity), '1', 'o título da revisão sai opaco');
  // a barra "← +1 para revisar →" e a dica aberta sob o mouse são da tela
  await rev.p.emulateMedia({ media: 'screen' });
  await rev.p.locator('.topo button[aria-label], .barra-topo button[aria-label]').first().hover();
  await rev.p.locator('.dica-balao').first().waitFor();
  await rev.p.emulateMedia({ media: 'print' });
  for (const fora of ['.nav-folha', '.dica-balao']) assert.equal(await rev.p.locator(fora).filter({ visible: true }).count(), 0, `no papel da revisão, sem ${fora}`);
  await rev.ctx.close();
}

/** Imprimir: no papel só a folha, sem a grade da tela (a Dock e a lateral), que deixava o texto com uma letra de largura. */
async function noPapel(navegador, url, id) {
  const { ctx, p } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1440, height: 900 } });
  await p.locator('.texto-escrita > p').first().waitFor();
  await p.emulateMedia({ media: 'print' });
  assert.equal(await p.locator('.escrita').evaluate((e) => getComputedStyle(e).display), 'block', 'no papel, sem a grade da tela');
  for (const fora of ['.escrita-barra', '.escrita .dock', '.escrita-lado']) assert.equal(await p.locator(fora).filter({ visible: true }).count(), 0, `no papel, sem ${fora}`);
  // no workspace Decupagem, a faixa "Abrir o vídeo" não vai ao papel
  await p.emulateMedia({ media: 'screen' });
  await p.evaluate(() => document.querySelector('[data-dock-workspace="decupagem"]').click());
  await p.locator('.decup-faixa').waitFor();
  await p.emulateMedia({ media: 'print' });
  assert.equal(await p.locator('.decup[data-faixa]').filter({ visible: true }).count(), 0, 'no papel, sem a faixa "Abrir o vídeo"');
  await p.emulateMedia({ media: 'screen' });
  await p.evaluate(() => document.querySelector('[data-dock-workspace="escrita"]').click());
  await p.emulateMedia({ media: 'print' });
  // o rótulo do tipo vai em cima de cada trecho, sem estreitar o texto
  const [rotulo, larguras] = await p.locator('.texto-escrita > p[data-tipo="arte"]').first().evaluate((e) => [getComputedStyle(e, '::before').content, [e.getBoundingClientRect().width, e.parentElement.getBoundingClientRect().width]]);
  assert.match(rotulo, /^"ARTE"/, 'no papel, o rótulo ARTE no trecho');
  assert.ok(larguras[1] - larguras[0] <= 8, `o trecho na largura toda, sem coluna para o rótulo (${larguras})`);
  await ctx.close();
  // no escuro, o papel sai com as cores do claro, e a escolha volta depois
  const escuro = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await escuro.p.locator('.texto-escrita > p').first().waitFor();
  const tinta = () => escuro.p.evaluate(() => getComputedStyle(document.body).color);
  const naTela = await tinta();
  await escuro.p.emulateMedia({ media: 'print' });
  await escuro.p.evaluate(() => dispatchEvent(new Event('beforeprint')));
  assert.equal(await tinta(), 'rgb(26, 25, 22)', 'no papel, a tinta do claro');
  await escuro.p.evaluate(() => dispatchEvent(new Event('afterprint')));
  await escuro.p.emulateMedia({ media: 'screen' });
  assert.equal(await tinta(), naTela, 'depois, o escuro volta');
  await escuro.ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    for (const email of [LIA, MARINA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    await artesAbertas(s.api, [LIA, MARINA]);
    const id = await aMarinaEscreve(navegador, s.url);
    console.log('✔ o palpite com "?", o Tab, o "/" que filtra, a locação, as fichas (copiar), o Ctrl+U, a lista das artes, o rodapé e o "?"');
    await noPapel(navegador, s.url, id);
    console.log('✔ no papel, só a folha');
    await noPdf(navegador, s.url, s.api);
    console.log('✔ no PDF, o título inteiro e os rótulos');
    await aLateralParada(navegador, s.url, id);
    console.log('✔ a lateral parada: a claquete que recolhe, a duração livre, o Tempo e a régua');
    await noEscuroSemMovimento(navegador, s.url, id);
    console.log('✔ no escuro, com o movimento reduzido');
    await noCelular(navegador, s.url, id);
    console.log('✔ no celular, claro e escuro, sem rolar para o lado');
    if (CAPTURAS) for (const f of readdirSync(join(CAPTURAS, 'video'), { withFileTypes: true }).filter((f) => f.isFile())) console.log(`vídeo: ${f.name}`);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
