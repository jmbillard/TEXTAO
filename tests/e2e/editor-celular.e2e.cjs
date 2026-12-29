// Ponta a ponta do editor no celular (spec #42, ticket #43), rodado à parte do vitest: `npm run e2e:editor`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios), com o Trello e o Teable falsos: os
// pedidos ficam guardados aqui e nada sai para a rede. Abre um roteiro fictício em tamanho de iPhone e de Android e,
// tocando como a pessoa faria, confere a ordem da página (topo, ficha, "Para revisar", texto, lista, barra), a ficha e
// as pendências que abrem e recolhem, que digitar no texto não muda nada, o fogo que sobe, a bolinha que marca "já
// existe", o toque no nome que leva à arte no texto e a barra de baixo (a maior complexidade e a contagem). No texto
// (#44): uma seleção nativa, como a do dedo, mostra o botão "Arte" embaixo do trecho, e tocar nele marca o trecho
// ajustado (palavras inteiras) como arte, que entra na lista; tocar numa arte mostra "Arte N · Desmarcar", acende a
// linha dela, acompanha o trecho quando a página rola e desmarca; um toque fora fecha. No iPhone, envia pelo Enviar da
// barra e confere o que chegou ao Trello e à produção da arte: as artes do checklist (a marcada pelo dedo entra, a
// desmarcada sai) e a complexidade. O lote (#45): um arrasto sobre a lista rola a página sem começar o lote; segurar
// uma linha começa, os toques marcam e desmarcam (sem mexer no fogo da linha), a barra escura toma o lugar da de baixo,
// um fogo vale para as selecionadas, "Já existem" tira outra seleção do checklist, o ✕ sai e a última linha desmarcada
// também. Em nenhum momento a página rola para o lado.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:editor
const assert = require('node:assert/strict');
const { caberiaACaixinha } = require('./no-pe.cjs');
const { subir } = require('./tour.e2e.cjs');
const { claqueteParada } = require('./chegar.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:editor');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const VOCAB = {
  programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }],
  redatores: ['Redator Fictício'],
  editores: ['Bruno Teixeira', 'Carla Nunes', 'Diego Ramos'],
  pauta: [],
};
const ID = 'editorcelular1';
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** O Trello e o Teable falsos (IDs inventados, como em tests/trello.test.ts): cada pedido fica em `pedidos`. */
function trelloFalso() {
  const pedidos = [];
  let n = 0;
  const ok = (dados) => ({ ok: true, status: 200, json: async () => dados, text: async () => '', arrayBuffer: async () => new ArrayBuffer(4) });
  const buscar = async (endereco, init = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const corpo = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    pedidos.push({ metodo, url, corpo });
    if (url.host === 'teable.falso') return ok({ records: [{ id: 'rec1' }] });
    const rota = url.pathname.replace('/1', '');
    if (rota === '/cards' && metodo === 'POST') return ok({ id: `card${++n}`, shortUrl: `https://trello.com/c/FALSO${n}` });
    if (rota === '/checklists') return ok({ id: 'checklist1' });
    if (rota.endsWith('/attachments') && metodo === 'POST') return ok({ id: 'anexo1', url: 'https://trello.com/anexo.pdf' });
    return ok({});
  };
  const env = {
    TRELLO_KEY: 'k', TRELLO_TOKEN: 't', TRELLO_LISTA: 'listaG5', TRELLO_CAMPO_BOT: 'cBot',
    TRELLO_CAMPO_COMPLEXIDADE: 'cComplexidade', TRELLO_COMPLEXIDADE_OPCOES: 'opBaixa,opMedia,opAlta',
    TEABLE_URL: 'http://teable.falso', TEABLE_TOKEN: 'x', TEABLE_ARTE_PRODUCAO: 'tblProducao',
  };
  return { env, buscar, pedidos };
}

/** O roteiro fictício do rascunho: sete artes (uma delas sublinhada de novo no fim, com outra caixa e pontuação) e, no
    "Para revisar", a arte longa (o roteiro está sem editor, que a revisão não pede). */
const P = (...partes) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })),
});
const ARTES = ['LOGO DO CANTA BRASIL', 'DOZE VOZES, UMA FINAL', 'NOME DA JURADA / JURADA DO PROGRAMA', 'GRADE COM AS FOTOS DOS DOZE FINALISTAS E O NOME DE CADA UM EMBAIXO, ENTRANDO UM POR UM', 'AO VIVO', 'VOTE PELO APLICATIVO', 'SÁBADO, DEPOIS DO JORNAL'];
const DOC = {
  type: 'doc',
  content: [
    P('TÉC: abre na plateia lotada, as luzes do palco acendendo.'),
    P('LOC: NESTE SÁBADO, O PALCO É DE QUEM CANTA.'),
    P({ a: ARTES[0], id: 'c1' }),
    P('LOC: DOZE VOZES, UMA SÓ FINAL.'),
    P({ a: ARTES[1], id: 'c2' }),
    P('SONORA: jurada fictícia, "Quem chega aqui já ganhou alguma coisa."'),
    P({ a: ARTES[2], id: 'c3' }),
    P('LOC: OS FINALISTAS SOBEM AO PALCO COM A BANDA AO VIVO.'),
    P({ a: ARTES[3], id: 'c4' }),
    P('TÉC: corte seco para o ensaio, a banda afinando.'),
    P({ a: ARTES[4], id: 'c5' }),
    P('LOC: E VOCÊ DECIDE QUEM LEVA.'),
    P({ a: ARTES[5], id: 'c6' }),
    P('LOC: CANTA BRASIL. SÁBADO, DEPOIS DO JORNAL.'),
    P({ a: ARTES[6], id: 'c7' }),
    P('LOC: DOZE VOZES.'),
    // a mesma arte de c2, de novo: a lista e o checklist a levam uma vez só
    P({ a: 'Doze vozes, uma final!', id: 'c8' }),
  ],
};

/** Grava o roteiro fictício como da Lia e marca o tour como visto (o convite não cobre o editor no computador). */
async function semearRoteiro(api, id = ID) {
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const claquete = `CHAMADA_CANTA_BRASIL_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = { claquete, titulo: 'Canta Brasil', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: '', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: ARTES.length }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: h });
  return { id, claquete };
}

/** O aparelho como o Playwright o descreve, sem a densidade de tela (as capturas ficam no tamanho de CSS). */
const aparelho = (nome) => {
  const { deviceScaleFactor, ...resto } = devices[nome];
  return resto;
};

/**
 * Abre o roteiro no editor, no aparelho (ou no tamanho) pedido, e espera o texto chegar da sala. O modo estrito do
 * React lê o roteiro duas vezes ao abrir; a vez de preencher a sala é da aba (#183), então a segunda leitura, a que
 * fica com a folha, preenche na hora. A espera longa é só a primeira compilação do Vite com a máquina carregada.
 */
async function abrirEditor(navegador, url, id, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/r/${id}`);
  const chegou = await p.waitForSelector('.texto u.arte[data-id="c7"]', { timeout: 45000 }).then(() => true, () => false);
  if (!chegou) throw new Error(`o texto de ${id} não chegou da sala`);
  // liberado: a lista de artes deixa de estar travada
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  return { ctx, p, erros };
}

/** A página não rola para o lado. */
async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/**
 * Seleciona no texto como o dedo faria: uma seleção nativa no parágrafo `i` do texto do roteiro, do caractere `de`
 * (inclusive) ao `ate` (exclusive), contados no texto do parágrafo.
 */
async function selecionarNoTexto(p, i, de, ate) {
  await p.evaluate(([i, de, ate]) => {
    const par = document.querySelectorAll('.texto p')[i];
    par.scrollIntoView({ block: 'center' });
    const ponto = (n) => {
      const andar = document.createTreeWalker(par, NodeFilter.SHOW_TEXT);
      for (let resto = n; andar.nextNode(); resto -= andar.currentNode.length) if (resto <= andar.currentNode.length) return [andar.currentNode, resto];
      throw new Error(`a posição ${n} passa do parágrafo ${i}`);
    };
    const r = document.createRange();
    r.setStart(...ponto(de));
    r.setEnd(...ponto(ate));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  }, [i, de, ate]);
}

/**
 * Rola a página com o dedo, `dy` px para baixo. O gesto de toque sintético dispara os eventos do dedo (que encosta,
 * arrasta e solta: não é um toque), mas o Chromium sem janela não move a página com ele; quem rola de fato é o gesto
 * seguinte, sem dedo. Juntos: o dedo que arrasta não fecha o balão, e a página rola.
 */
async function rolarComODedo(p, dy, { y, speed = 1200 } = {}) {
  const cdp = await p.context().newCDPSession(p);
  const { width, height } = p.viewportSize();
  const gesto = { x: Math.round(width / 2), y: Math.round(y ?? height * 0.6), yDistance: -dy, speed, preventFling: true };
  await cdp.send('Input.synthesizeScrollGesture', { ...gesto, gestureSourceType: 'touch' });
  await cdp.send('Input.synthesizeScrollGesture', gesto);
  await cdp.detach();
}

/** O aviso de versão divergente, que saiu de todas as telas (#406): a diferença entre o roteiro e a planilha é transformação. */
const AVISO_DAS_VERSOES = /o roteiro diz|a planilha diz|as versões à mão dizem|a planilha não diz a versão/;
/** O balão do celular ("Arte" ou "Arte N · Desmarcar") e a distância dele até a última linha do trecho. */
const BALAO = '.balao-celular';
const distanciaDoTrecho = (p, seletor) =>
  p.evaluate(([b, s]) => {
    const linhas = [...document.querySelector(s).getClientRects()];
    return document.querySelector(b).getBoundingClientRect().top - linhas[linhas.length - 1].bottom;
  }, [BALAO, seletor]);

/** O parágrafo da locução de abertura, onde o dedo marca a arte nova. */
const LOC_ABERTURA = 'LOC: NESTE SÁBADO, O PALCO É DE QUEM CANTA.';
const ARTE_DO_DEDO = 'NESTE SÁBADO';

/** O meio do alvo, trazido para o meio da tela (longe da barra fixa de baixo). */
async function meioDe(alvo) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const c = await alvo.boundingBox();
  return { x: Math.round(c.x + c.width / 2), y: Math.round(c.y + c.height / 2) };
}

/**
 * Um toque do dedo no meio do alvo, pelo ponto da tela (no lote, o que está por baixo do dedo é a linha inteira: o
 * fogo e a bolinha não recebem o toque, então o toque do Playwright, que confere o alvo, não serve).
 */
async function tocar(p, alvo) {
  const { x, y } = await meioDe(alvo);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(150);
}

/** Segura o dedo parado no meio do alvo por `ms` e solta (o toque longo). */
async function segurar(p, alvo, ms = 700) {
  const ponto = await meioDe(alvo);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto] });
  await p.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await p.waitForTimeout(150);
}

const linha = (p, texto) => p.locator('ol.artes li', { has: p.locator('.txt', { hasText: texto }) });
const topoDe = (p, sel) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);

async function noCelular(navegador, url, nome, { id, enviar, pedidos }) {
  const { ctx, p, erros } = await abrirEditor(navegador, url, id, aparelho(nome));
  await semRolagemDeLado(p, `${nome}, ao abrir`);

  // a ordem da página: o topo, a ficha, as informações (#240), "Para revisar", o texto, a lista e a barra fixa no lugar
  // das estatísticas
  const ordem = await Promise.all(['.topo', '.claquete', '.info-da-revisao', '.pendencias-celular', '.folha', 'ol.artes'].map((s) => topoDe(p, s)));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem, `${nome}: a ordem da página é topo, ficha, informações, pendências, texto e lista`);
  assert.equal(await p.locator('.estatisticas').count(), 0, `${nome}: o rodapé de estatísticas sai no celular`);
  // a arte repetida no texto entra uma vez só na lista, e a conta é das artes únicas
  assert.equal(await p.locator('ol.artes li').count(), ARTES.length, `${nome}: a lista só tem artes únicas`);
  assert.equal(await p.locator('.texto u.arte').count(), ARTES.length + 1, `${nome}: no texto, a repetida continua sublinhada`);
  const barra = p.locator('.barra-enviar');
  assert.ok(await barra.isVisible(), `${nome}: a barra de baixo aparece`);
  assert.equal(await p.locator('.topo .acao-principal').count(), 0, `${nome}: o Enviar sai do topo`);

  // a claquete (#460, a cara da escrita): recolhida, só a cabeça com "praça · atração · exibição"; um toque abre, cada
  // campo uma linha de toque, na ordem do computador (claquete, exibição, atração, praça e redator); a cabeça recolhe
  const claquete = p.locator('.claquete');
  const cabeca = claquete.locator('.claquete-cabeca');
  // os campos estão à vista quando a dobra deles tem altura (recolhida, ela fica no DOM com altura zero)
  const camposAVista = () => claquete.locator('.claquete-campos').evaluate((el) => el.closest('.artes-dobra').getBoundingClientRect().height > 100);
  assert.equal(await cabeca.getAttribute('aria-expanded'), 'false', `${nome}: a claquete começa recolhida`);
  assert.equal(await camposAVista(), false, `${nome}: recolhida, só a cabeça`);
  assert.match(await claquete.locator('.claquete-resumo-na-cabeca').innerText(), /^RJ · Programa Fictício · \S+, \d+\/\d+$/, `${nome}: o resumo praça · atração · exibição`);
  assert.equal(await p.locator('.info-da-revisao .ir-redator').count(), 0, `${nome}: o redator não fica nas informações`);
  // o redator do roteiro, a bolinha com o primeiro nome; o nome inteiro na dica e no balão
  assert.equal(await p.locator('.claquete .ir-redator .cu-pessoa[data-dica="Redator Fictício"]').count(), 1, `${nome}: o redator do roteiro`);
  await cabeca.tap();
  await claqueteParada(p, { aberta: true });
  assert.ok(await camposAVista(), `${nome}: a claquete abre`);
  const rotulos = await claquete.locator('.claquete-campos > .campo-c').evaluateAll((l) => l.map((c) => ({ rotulo: c.querySelector('small').textContent.trim(), topo: c.getBoundingClientRect().top })).sort((a, b) => a.topo - b.topo).map((c) => c.rotulo));
  assert.deepEqual(rotulos, ['Claquete', 'Exibição', 'Atração', 'Praça', 'Redator'], `${nome}: os campos na ordem do computador`);
  for (const alt of await claquete.locator('.claquete-campos > .campo-c').evaluateAll((l) => l.map((c) => c.getBoundingClientRect().height))) assert.ok(alt >= 44, `${nome}: cada campo uma linha de toque (${alt}px)`);
  // a linha inteira é o alvo: no ponto do rótulo, à esquerda, quem responde é o controle da linha
  const alvos = await claquete.locator('.claquete-campos > .campo-c').evaluateAll((l) =>
    l.map((c) => {
      const r = c.querySelector('small').getBoundingClientRect();
      const alvo = document.elementFromPoint(r.left + 2, r.top + r.height / 2)?.closest('button, input, label');
      return { rotulo: c.querySelector('small').textContent.trim(), responde: !!alvo && c.contains(alvo) };
    }),
  );
  assert.deepEqual(alvos.filter((a) => !a.responde).map((a) => a.rotulo), [], `${nome}: toda linha da claquete responde no rótulo`);
  await claquete.locator('textarea[aria-label="Claquete"]').fill(await claquete.locator('textarea[aria-label="Claquete"]').inputValue());
  await cabeca.tap();
  await claqueteParada(p, { aberta: false });
  assert.equal(await camposAVista(), false, `${nome}: a cabeça recolhe a claquete`);

  // "Para revisar": recolhido com as pendências numa linha; aberto, cada uma com a ação. Sem o "Sem editor": o editor é
  // da Pauta, não de quem revisa (decisão do usuário)
  assert.match(await p.locator('.pendencias-celular .pend-linha').innerText(), /Arte longa/);
  assert.equal(await p.locator('.pendencias-celular', { hasText: 'Sem editor' }).count(), 0, `${nome}: o "Para revisar" não pede o editor`);
  await p.locator('.pend-topo').tap();
  await p.waitForTimeout(400);
  assert.equal(await p.locator('.pendencias-celular li', { hasText: 'Arte longa' }).getByRole('button', { name: 'Ver' }).count(), 1, `${nome}: a arte longa com o "Ver"`);
  await p.locator('.pend-topo').tap();
  await p.waitForTimeout(400);

  // o texto é só de leitura: tocar e digitar não muda nada (nem salva)
  const antes = await p.locator('.texto').innerText();
  assert.equal(await p.locator('.texto').getAttribute('contenteditable'), 'false', `${nome}: o texto não é editável no celular`);
  await p.locator('.texto p').nth(1).tap();
  await p.keyboard.type('XYZ');
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.texto').innerText(), antes, `${nome}: digitar no texto não muda nada`);
  // as dicas de teclado ficam escondidas
  assert.equal(await p.locator('.folha-fim .dicas').isVisible(), false);

  // marcar arte com o dedo: a seleção corta as palavras ("STE SÁB"); o botão "Arte" aparece embaixo do trecho, sem
  // sombra, e marca o trecho ajustado ("NESTE SÁBADO"), que entra na lista. O texto continua o mesmo
  await selecionarNoTexto(p, 1, LOC_ABERTURA.indexOf('STE'), LOC_ABERTURA.indexOf('ADO,'));
  const botaoArte = p.locator(BALAO).getByRole('button', { name: 'Arte', exact: true });
  await botaoArte.waitFor({ state: 'visible', timeout: 3000 });
  await p.waitForTimeout(300); // o balão abre com uma animação curta de escala
  const caixaArte = await botaoArte.boundingBox();
  const fimDaSelecao = await p.evaluate(() => getSelection().getRangeAt(0).getBoundingClientRect().bottom);
  assert.ok(caixaArte.y >= fimDaSelecao, `${nome}: o botão "Arte" fica embaixo da seleção`);
  assert.ok(caixaArte.height >= 44, `${nome}: o botão "Arte" tem 44px`);
  assert.equal(await p.locator(BALAO).evaluate((el) => getComputedStyle(el).boxShadow), 'none', `${nome}: o botão "Arte" não tem sombra`);
  await semRolagemDeLado(p, `${nome}, com o botão "Arte"`);
  await botaoArte.tap();
  await p.waitForFunction((t) => [...document.querySelectorAll('.texto u.arte')].some((u) => u.textContent === t), ARTE_DO_DEDO, { timeout: 3000 });
  assert.equal(await p.locator(BALAO).count(), 0, `${nome}: o botão some depois de marcar`);
  assert.equal(await p.locator('ol.artes li').first().locator('.txt').innerText(), ARTE_DO_DEDO, `${nome}: a arte nova entra na lista, em primeiro`);
  assert.equal(await p.locator('.texto').innerText(), antes, `${nome}: marcar a arte não muda o texto`);

  // seleção só de espaço e pontuação: nada
  await selecionarNoTexto(p, 1, LOC_ABERTURA.indexOf(', O'), LOC_ABERTURA.indexOf(', O') + 2);
  await p.waitForTimeout(400);
  assert.equal(await p.locator(BALAO).count(), 0, `${nome}: a seleção sem palavra não oferece "Arte"`);
  await p.evaluate(() => getSelection().removeAllRanges());

  // desmarcar pelo texto: tocar numa arte mostra "Arte N · Desmarcar" embaixo dela e acende a linha dela na lista
  const vote = '.texto u.arte[data-id="c6"]';
  await p.locator(vote).scrollIntoViewIfNeeded();
  await p.locator(vote).tap();
  const balao = p.locator(BALAO);
  await balao.waitFor({ state: 'visible', timeout: 3000 });
  assert.match(await balao.innerText(), /^Arte 7\s+Desmarcar$/, `${nome}: o balão diz o número da arte`);
  assert.ok(await linha(p, ARTES[5]).evaluate((li) => li.classList.contains('realcada')), `${nome}: a linha da arte acende na lista`);
  // o balão entra com a animação `abrir` (escala e deslocamento): mede depois que ela termina
  await balao.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const antesDeRolar = await distanciaDoTrecho(p, vote);
  assert.ok(antesDeRolar >= 0 && antesDeRolar < 30, `${nome}: o balão fica logo embaixo da arte (${antesDeRolar}px)`);
  // rolar a página com o dedo não fecha o balão, e ele acompanha a arte
  const topoAntes = await balao.evaluate((el) => el.getBoundingClientRect().top);
  await rolarComODedo(p, 120);
  await p.waitForTimeout(300);
  const topoDepois = await balao.evaluate((el) => el.getBoundingClientRect().top);
  assert.ok(topoAntes - topoDepois > 60, `${nome}: a página rolou (${topoAntes} → ${topoDepois})`);
  assert.ok(await balao.isVisible(), `${nome}: rolar não fecha o balão`);
  assert.ok(Math.abs((await distanciaDoTrecho(p, vote)) - antesDeRolar) < 1, `${nome}: o balão acompanha a arte quando a página rola`);
  await balao.getByRole('button', { name: /Desmarcar/ }).tap();
  await p.waitForFunction((s) => !document.querySelector(s), vote, { timeout: 3000 });
  // a linha sai da lista com a vaga fechando
  await linha(p, ARTES[5]).waitFor({ state: 'detached', timeout: 3000 });
  assert.equal(await p.locator('.texto').innerText(), antes, `${nome}: desmarcar não muda o texto`);

  // um toque fora fecha o balão
  await p.locator('.texto u.arte[data-id="c5"]').tap();
  await balao.waitFor({ state: 'visible', timeout: 3000 });
  await p.locator('.texto p').nth(9).tap();
  await balao.waitFor({ state: 'detached', timeout: 3000 });

  // a lista: o ✕ sempre visível, o fogo que sobe, a bolinha que marca "já existe"
  await p.locator('ol.artes').scrollIntoViewIfNeeded();
  const tirar = linha(p, ARTES[0]).locator('.tirar-arte');
  assert.equal(await tirar.evaluate((el) => getComputedStyle(el).opacity), '1', `${nome}: o ✕ fica sempre visível`);
  for (const alvo of [linha(p, ARTES[0]).locator('.b'), linha(p, ARTES[0]).locator('.cx'), tirar]) {
    const r = await alvo.evaluate((el) => {
      // o alvo de toque: o próprio botão ou a área ampliada (::after) da bolinha
      const c = el.getBoundingClientRect();
      const d = getComputedStyle(el, '::after');
      return d.content !== 'none' && d.position === 'absolute' ? { w: c.width - parseFloat(d.left) - parseFloat(d.right), h: c.height - parseFloat(d.top) - parseFloat(d.bottom) } : { w: c.width, h: c.height };
    });
    assert.ok(r.w >= 44 && r.h >= 44, `${nome}: alvo de toque com menos de 44px (${r.w}×${r.h})`);
  }
  await linha(p, ARTES[2]).locator('.cx').tap();
  await linha(p, ARTES[3]).locator('.cx').tap();
  await linha(p, ARTES[3]).locator('.cx').tap();
  await p.waitForTimeout(200);
  assert.equal(await linha(p, ARTES[2]).locator('.cx').getAttribute('aria-label'), 'Complexidade MÉDIA');
  assert.equal(await linha(p, ARTES[3]).locator('.cx').getAttribute('aria-label'), 'Complexidade ALTA');
  await linha(p, ARTES[4]).locator('.b').tap();
  await p.waitForTimeout(200);
  assert.equal(await linha(p, ARTES[4]).locator('.b').getAttribute('data-marca'), 'existe', `${nome}: a bolinha marca "já existe"`);
  // a barra acompanha: a maior complexidade e as artes a produzir
  await p.waitForFunction(() => /ALTA/.test(document.querySelector('.barra-enviar .cx-card').textContent), null, { timeout: 3000 });
  assert.match(await barra.locator('.conta').innerText(), /^6\s+artes$/);

  // o lote (#45). Um arrasto sobre a lista rola a página e não começa o lote
  const LOTE = '.barra-lote.no-celular';
  const contaDoLote = () => p.locator(`${LOTE} .conta`).innerText();
  const selecionadas = () => p.locator('ol.artes li.selecionada .txt').allInnerTexts();
  await linha(p, ARTES[0]).scrollIntoViewIfNeeded();
  const yDaLinha = await linha(p, ARTES[0]).evaluate((li) => li.getBoundingClientRect().top + 24);
  const rolagemAntes = await p.evaluate(() => scrollY);
  // devagar (mais que o meio segundo de segurar), como quem rola lendo a lista
  await rolarComODedo(p, 160, { y: yDaLinha, speed: 160 });
  await p.waitForTimeout(700);
  assert.ok((await p.evaluate(() => scrollY)) > rolagemAntes + 60, `${nome}: o arrasto sobre a lista rola a página`);
  assert.equal(await p.locator(LOTE).count(), 0, `${nome}: o arrasto não começa o lote`);
  assert.deepEqual(await selecionadas(), [], `${nome}: o arrasto não seleciona`);
  // segurar uma linha começa o lote: a barra escura no lugar da de baixo
  await segurar(p, linha(p, ARTES[0]));
  await p.locator(LOTE).waitFor({ state: 'visible', timeout: 3000 });
  assert.equal(await p.locator('.barra-enviar').count(), 0, `${nome}: a barra do lote toma o lugar da barra de baixo`);
  assert.match(await contaDoLote(), /^1\s+selecionada$/);
  await caberiaACaixinha(p, LOTE, `${nome}: o lote`);
  // os toques marcam: um no fogo da linha seleciona a linha e não mexe no fogo
  await tocar(p, linha(p, ARTES[1]).locator('.cx'));
  await tocar(p, linha(p, ARTE_DO_DEDO));
  assert.match(await contaDoLote(), /^3\s+selecionadas$/, `${nome}: segurar uma e tocar em outras duas`);
  assert.deepEqual(await selecionadas(), [ARTE_DO_DEDO, ARTES[0], ARTES[1]]);
  assert.equal(await linha(p, ARTES[1]).locator('.cx').getAttribute('aria-label'), 'Complexidade BAIXA', `${nome}: no lote, tocar no fogo não muda o fogo`);
  assert.equal(await linha(p, ARTES[0]).locator('.b').getAttribute('data-marca'), 'produzir', `${nome}: no lote, a bolinha não muda`);
  const caixaDoLote = await p.locator(LOTE).boundingBox();
  assert.ok(caixaDoLote.y + caixaDoLote.height <= p.viewportSize().height + 1, `${nome}: a barra do lote fica embaixo, à vista`);
  for (const b of await p.locator(`${LOTE} button`).all()) assert.ok((await b.boundingBox()).height >= 44, `${nome}: os botões do lote têm 44px`);
  await semRolagemDeLado(p, `${nome}, no lote`);
  // um fogo vale para as três, e o lote continua
  await p.locator(LOTE).getByRole('button', { name: 'Complexidade ALTA nas selecionadas' }).tap();
  await p.waitForTimeout(200);
  for (const t of [ARTE_DO_DEDO, ARTES[0], ARTES[1]]) assert.equal(await linha(p, t).locator('.cx').getAttribute('aria-label'), 'Complexidade ALTA', `${nome}: o fogo do lote em "${t}"`);
  assert.match(await contaDoLote(), /^3\s+selecionadas$/, `${nome}: o lote continua depois do fogo`);
  // outra seleção: desmarca duas, marca a grade, e "Já existem" tira as duas do checklist e sai do lote
  await tocar(p, linha(p, ARTES[0]));
  await tocar(p, linha(p, ARTES[1]));
  await tocar(p, linha(p, ARTES[3]));
  assert.deepEqual(await selecionadas(), [ARTE_DO_DEDO, ARTES[3]]);
  await p.locator(LOTE).getByRole('button', { name: 'Já existem' }).tap();
  await p.locator(LOTE).waitFor({ state: 'detached', timeout: 3000 });
  for (const t of [ARTE_DO_DEDO, ARTES[3]]) assert.equal(await linha(p, t).locator('.b').getAttribute('data-marca'), 'existe', `${nome}: "Já existem" em "${t}"`);
  assert.ok(await p.locator('.barra-enviar').isVisible(), `${nome}: a barra de baixo volta`);
  // o ✕ sai do lote sem mexer em nada
  await segurar(p, linha(p, ARTES[2]));
  await p.locator(LOTE).waitFor({ state: 'visible', timeout: 3000 });
  await p.locator(LOTE).getByRole('button', { name: 'Limpar a seleção' }).tap();
  await p.locator(LOTE).waitFor({ state: 'detached', timeout: 3000 });
  assert.deepEqual(await selecionadas(), [], `${nome}: o ✕ limpa a seleção`);
  assert.equal(await linha(p, ARTES[2]).locator('.cx').getAttribute('aria-label'), 'Complexidade MÉDIA');
  // desmarcar a última linha sai sozinho
  await segurar(p, linha(p, ARTES[6]));
  await p.locator(LOTE).waitFor({ state: 'visible', timeout: 3000 });
  await tocar(p, linha(p, ARTES[6]));
  await p.locator(LOTE).waitFor({ state: 'detached', timeout: 3000 });
  assert.deepEqual(await selecionadas(), [], `${nome}: sem linha marcada, o lote sai sozinho`);
  // fora do lote, o fogo volta a responder ao toque
  await linha(p, ARTES[6]).locator('.cx').tap();
  await p.waitForTimeout(200);
  assert.equal(await linha(p, ARTES[6]).locator('.cx').getAttribute('aria-label'), 'Complexidade MÉDIA', `${nome}: fora do lote, o fogo sobe`);
  // a barra: as quatro a produzir, com a ALTA do lote
  assert.match(await barra.locator('.conta').innerText(), /^4\s+artes$/);
  assert.match(await barra.locator('.cx-card').innerText(), /ALTA/);

  // tocar no nome leva até a arte no texto, com o destaque
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await linha(p, ARTES[1]).locator('.txt').tap();
  await p.waitForTimeout(900);
  const u = await p.evaluate(() => {
    const r = document.querySelector('.texto u.arte[data-id="c2"]').getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, h: innerHeight, realce: [...document.querySelectorAll('style')].some((s) => s.textContent.includes('[data-id="c2"]')) };
  });
  assert.ok(u.top >= 0 && u.bottom <= u.h, `${nome}: tocar no nome leva até a arte no texto`);
  assert.ok(u.realce, `${nome}: a arte ganha o destaque`);
  await semRolagemDeLado(p, `${nome}, depois de mexer na lista`);

  if (enviar) {
    await barra.getByRole('button', { name: /Enviar/ }).tap();
    // B-S1: o Enviar abre o resumo no alto da tela; o envio sai pelo botão dele
    const resumo = p.locator('.resumo-do-mandar');
    await resumo.waitFor({ timeout: 5000 });
    await resumo.locator('.resumo-do-mandar-mandar').tap();
    // o envio termina com o registro na produção da arte (depois, o editor pode seguir para o próximo da fila)
    const registrou = () => pedidos.some((x) => x.url.pathname === '/api/table/tblProducao/record');
    for (let t = Date.now(); !registrou() && Date.now() - t < 30000; ) await p.waitForTimeout(250);
    const checklist = pedidos.filter((x) => x.url.pathname === '/1/checklists/checklist1/checkItems').map((x) => x.url.searchParams.get('name'));
    // a desmarcada no texto sai; as que já existem (pela bolinha e pelo lote: entre elas a marcada pelo dedo) ficam de
    // fora; a repetida no texto vai uma vez só
    const aProduzir = [ARTES[0], ARTES[1], ARTES[2], ARTES[6]];
    assert.deepEqual(checklist, aProduzir, 'o checklist leva as artes a produzir, sem as que já existem');
    // a ALTA veio do lote (a grade, que era ALTA, saiu com "Já existem")
    const campo = pedidos.find((x) => x.metodo === 'PUT' && x.url.pathname.endsWith('/customField/cComplexidade/item'))?.corpo;
    assert.deepEqual(campo, { idValue: 'opAlta' }, 'o card vai com a maior complexidade');
    const registro = pedidos.find((x) => x.url.pathname === '/api/table/tblProducao/record')?.corpo?.records?.[0]?.fields;
    assert.ok(registro, 'a produção da arte recebe o registro');
    assert.equal(registro.complexidade, 3, 'a produção da arte leva a maior complexidade');
    assert.equal(registro.artes_quantidade, 4);
    assert.equal(registro.artes, aProduzir.join(' | '));
    await semRolagemDeLado(p, `${nome}, depois de enviar`);
  }
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
}

/**
 * As versões lidas do roteiro e o apelido da claquete (#120, #240): um roteiro com "HOJE, 22H30" e "AMANHÃ" nas artes (e
 * o "SÁBADO, DEPOIS DO JORNAL" do roteiro fictício, só o dia, a conferir) e a claquete "(A)", para o sábado que vem. O
 * "(A)" do nome vale enquanto a planilha não diz; com a linha na planilha, vale ela (a linha da pauta com "(A)", no vocabulário); o
 * roteiro dizer outra coisa é transformação, e nenhum aviso aparece (#406); o topo, o código sem o "?" no fim (#240).
 * Antes da planilha, vale o do nome. O apelido se dá clicando no título do topo, como no card aberto (a original,
 * ao passar o mouse), e o campo vazio volta ao original. Marcar "NESTE SÁBADO" com o dedo não traz aviso: a planilha
 * continua valendo. A claquete da ficha (a que vai ao Trello) continua a original.
 */
async function versoesEApelido(navegador, url, api) {
  const id = `${ID}v`;
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const sabado = new Date();
  do sabado.setDate(sabado.getDate() + 1);
  while (sabado.getDay() !== 6);
  const claquete = `CHAMADA_CANTA_BRASIL_${String(sabado.getDate()).padStart(2, '0')}/${String(sabado.getMonth() + 1).padStart(2, '0')} (A)`;
  // só o dia: nos próximos 7 dias (contando hoje) é "neste"; num sábado, o sábado que vem já é o "próximo"
  const [letra, sab] = new Date().getDay() === 6 ? ['P', 'próximo sáb'] : ['N', 'neste sáb'];
  const meta = { claquete, titulo: 'Canta Brasil', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(sabado), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const doc = { ...DOC, content: [...DOC.content, P('LOC: A GRANDE FINAL.'), P({ a: 'HOJE, 22H30', id: 'v1' }), P({ a: 'AMANHÃ, A REPRISE', id: 'v2' })] };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: ARTES.length + 2 }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);

  // sem a linha na planilha, vale o "(A)" do nome, antes das versões do roteiro, sem aviso
  const dataDaClaquete = claquete.slice('CHAMADA_CANTA_BRASIL_'.length, -' (A)'.length);
  VOCAB.pauta = [];
  const antes = await abrirEditor(navegador, url, id, aparelho('Galaxy S24'));
  const topoAntes = await antes.p.locator('.topo .trilha').innerText();
  assert.ok(topoAntes.replace(/\s+/g, ' ').trim().endsWith('(A)'), `sem a planilha, o topo com o código do nome: ${topoAntes}`);
  assert.ok(!AVISO_DAS_VERSOES.test(await antes.p.locator('body').innerText()), 'sem a planilha, nenhum aviso: o nome não discute com o roteiro');
  await antes.ctx.close();

  // a planilha da edição escreve a claquete com "(A)": é ela que vale
  VOCAB.pauta = [{ chave: `CHAMADA CANTA BRASIL ${dataDaClaquete.replace('/', ' ')}`, editor: 'Bruno Teixeira', claquete: `CHAMADA CANTA BRASIL ${dataDaClaquete} (A)` }];
  const { ctx, p, erros } = await abrirEditor(navegador, url, id, aparelho('Galaxy S24'));
  assert.equal(await p.locator('.claquete-cabeca').getAttribute('aria-expanded'), 'false', 'no celular, a claquete começa recolhida');
  await p.locator('.claquete-cabeca').tap();
  await claqueteParada(p, { aberta: true });
  // a linha do apelido saiu da claquete (#240): o apelido fica no título
  assert.equal(await p.locator('.claquete .apelido-claquete').count(), 0, 'sem a linha do apelido na claquete');
  // as versões que a claquete sabe (#152, #334): as da planilha valem; o roteiro dizer outra coisa é transformação, não
  // divergência, e nenhum aviso aparece (#406)
  assert.ok(!AVISO_DAS_VERSOES.test(await p.locator('body').innerText()), 'o roteiro diz outra versão, e nenhum aviso aparece');
  const topo = () => p.locator('.topo .trilha').innerText().then((t) => t.replace(/\s+/g, ' ').trim());
  assert.ok((await topo()).endsWith('(A)'), 'o topo com o código da planilha no fim do nome, sem o "?"');
  assert.equal(await p.locator('.codigo-versoes').count(), 0, 'nenhuma etiqueta separada');
  await semRolagemDeLado(p, 'Galaxy S24, com as versões da planilha');

  // as versões à mão guardadas pela rota, na ordem de exibição (#280: escrito "AHN", sai "NAH")
  const deu = await fetch(`${api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: id, versoes: `AH${letra}` }) });
  assert.ok(deu.ok, 'as versões à mão pela rota');
  assert.deepEqual((await (await fetch(`${api}/apelidos`, { headers: h })).json()).map((a) => a.versoes), [`${letra}AH`], 'as versões à mão guardadas na ordem de exibição');
  // #442: a pauta manda; com o código na planilha, o topo continua com o dela
  await p.reload();
  await p.waitForFunction(() => document.querySelector('.topo .trilha')?.innerText?.trim().endsWith('(A)'), null, { timeout: 5000 });
  assert.ok(!(await topo()).includes(`(${letra}AH)`), 'com a planilha, as versões à mão não vão ao topo');
  // sem a linha na planilha, as versões à mão valem: o topo mostra o código delas; a claquete da ficha continua a original
  const daPlanilha = VOCAB.pauta;
  VOCAB.pauta = [];
  await p.reload();
  await p.waitForFunction((c) => document.querySelector('.topo .trilha')?.textContent?.includes(c), `(${letra}AH)`, { timeout: 5000 });
  assert.equal(await p.locator('.claquete textarea[aria-label="Claquete"]').inputValue(), claquete, 'a claquete da ficha continua a original');
  assert.equal(((await topo()).match(/\(/g) ?? []).length, 1, 'o código não aparece duas vezes');

  // dar um apelido clicando no título, como no card aberto (#240): o código continua no fim, uma vez só
  await p.locator('.topo .cu-titulo').tap();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('CANTA BRASIL, A FINAL (AH)');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.topo .trilha')?.textContent?.includes('A FINAL'), null, { timeout: 5000 });
  assert.equal(await topo(), `CANTA BRASIL, A FINAL (${letra}AH)`, 'o topo: o apelido sem o código dele e o das versões à mão');
  assert.match((await p.locator('.topo .cu-titulo').getAttribute('data-dica')) ?? '', new RegExp(`^Claquete: ${claquete.replace(/[()/]/g, '\\$&')}`), 'a original aparece ao passar o mouse');
  const guardados = await (await fetch(`${api}/apelidos`, { headers: h })).json();
  // a original é a do primeiro roteiro da claquete (#154): quando o sábado é daqui a 4 dias, o roteiro fictício principal
  // tem a mesma chave (sem o "(A)") e vem antes; os dois são a mesma claquete
  assert.deepEqual(guardados.map((a) => [a.original.replace(/ \(A\)$/, ''), a.apelido, a.versoes]), [[claquete.replace(/ \(A\)$/, ''), 'CANTA BRASIL, A FINAL (AH)', `${letra}AH`]], 'o servidor guarda o apelido, as versões à mão e a original');

  // o campo vazio volta ao original
  await p.locator('.topo .cu-titulo').tap();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !document.querySelector('.topo .trilha')?.textContent?.includes('A FINAL'), null, { timeout: 5000 });
  assert.deepEqual((await (await fetch(`${api}/apelidos`, { headers: h })).json()).filter((a) => a.apelido), [], 'o vazio tira o apelido do servidor (as versões à mão ficam)');

  // as versões à mão voltam ao inicial (pela rota), com a linha de volta na planilha: o código dela vale de novo
  VOCAB.pauta = daPlanilha;
  assert.ok((await fetch(`${api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: id, versoes: '' }) })).ok, 'as versões voltam ao inicial');
  await p.reload();
  await p.waitForFunction(() => document.querySelector('.topo .trilha')?.innerText?.trim().endsWith('(A)'), null, { timeout: 5000 });

  // marcar "NESTE SÁBADO" com o dedo: o roteiro muda as versões dele, e a da planilha continua valendo, sem aviso (#406)
  if (letra === 'N') {
    await p.waitForFunction(() => document.querySelectorAll('.texto p').length > 1, null, { timeout: 5000 });
    await selecionarNoTexto(p, 1, LOC_ABERTURA.indexOf('NESTE'), LOC_ABERTURA.indexOf(','));
    await p.locator(BALAO).getByRole('button', { name: 'Arte', exact: true }).tap();
    await p.waitForTimeout(600);
    assert.ok((await topo()).endsWith('(A)'), 'a versão da planilha continua no topo');
    assert.ok(!AVISO_DAS_VERSOES.test(await p.locator('body').innerText()), 'a arte nova não traz o aviso');
  }
  assert.deepEqual(erros, [], 'Galaxy S24, versões e apelido: erros na página');
  await ctx.close();
  VOCAB.pauta = [];
}

/**
 * O ydoc parado esvaziado (#205): o roteiro de fora já enviado e parado há mais de 30 dias perde o estado da sala na
 * limpeza; a reabertura preenche a sala de novo a partir do texto guardado (as artes todas voltam, a lista destrava) e,
 * ao fechar, a sala guarda o estado de novo.
 */
async function reabrirEsvaziado(navegador, s, id) {
  const temYdoc = () => !!s.db.prepare('SELECT ydoc IS NOT NULL AS tem FROM roteiros WHERE id = ?').get(id)?.tem;
  const esperar = async (cond, oque) => {
    for (let i = 0; i < 100 && !cond(); i++) await new Promise((ok) => setTimeout(ok, 100));
    assert.ok(cond(), oque);
  };
  await esperar(temYdoc, 'a sala do roteiro enviado guardou o estado');
  const doc = s.db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id).doc;
  assert.equal(s.db.prepare('SELECT estado FROM envios WHERE roteiro_id = ?').get(id)?.estado, 'enviado');
  // parado há 40 dias: a limpeza esvazia o ydoc, e o texto fica
  s.db.prepare('UPDATE roteiros SET atualizado_em = ? WHERE id = ?').run(new Date(Date.now() - 40 * 86_400_000).toISOString(), id);
  // a sala ainda aberta (o WebSocket da aba fechada leva um instante para cair) fica como está: espera ela fechar
  let esvaziados = 0;
  await esperar(() => (esvaziados += s.app.limpar().ydocs) > 0, 'a limpeza esvaziou o ydoc');
  assert.equal(temYdoc(), false);
  assert.equal(s.db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id).doc, doc, 'o texto do roteiro não muda');
  // reabrir: o texto volta da sala preenchida pelo doc
  const { ctx, p, erros } = await abrirEditor(navegador, s.url, id, aparelho('iPhone 13'));
  const ids = [...new Set([...doc.matchAll(/"id":"(c\d+)"/g)].map((m) => m[1]))];
  assert.ok(ids.length >= ARTES.length, 'o texto guardado tem as artes');
  for (const a of ids) assert.ok((await p.locator(`.texto u.arte[data-id="${a}"]`).count()) > 0, `a arte ${a} voltou`);
  await semRolagemDeLado(p, 'iPhone 13, reaberto depois da limpeza');
  assert.deepEqual(erros, [], 'reaberto depois da limpeza: erros na página');
  await ctx.close();
  await esperar(temYdoc, 'fechada a sala, o estado é guardado de novo');
  assert.equal(s.db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id).doc, doc, 'a reabertura não muda o texto');
  console.log('ok: o roteiro enviado com o ydoc esvaziado reabre com o texto todo e guarda a sala de novo');
}

/** O título do topo da revisão numa linha só quando cabe (o "Encontro 30/11 (AH)" quebrava com espaço sobrando): no
    computador, a 1024 e a 1440, com o apelido curto e com a claquete comprida. */
async function oTituloNumaLinha(navegador, url, api) {
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const comApelido = await semearRoteiro(api, `${ID}t1`);
  const deu = await fetch(`${api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: comApelido.id, apelido: 'Encontro 30/11 (AH)' }) });
  assert.equal(deu.status, 200, 'o apelido do título');
  for (const largura of [1024, 1440]) {
    const { ctx, p } = await abrirEditor(navegador, url, comApelido.id, { viewport: { width: largura, height: 800 } });
    const titulo = p.locator('.topo .trilha strong');
    await titulo.waitFor();
    const linhas = await titulo.evaluate((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size;
    });
    assert.equal(linhas, 1, `a ${largura}px: o título do topo numa linha só (${await titulo.textContent()})`);
    if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/titulo-do-topo-${largura}.png`, clip: { x: 0, y: 0, width: largura, height: 110 } });
    await ctx.close();
  }
  // de volta ao original (a mesma claquete dos outros passos)
  await fetch(`${api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: comApelido.id, apelido: '' }) });
  console.log('ok: o título do topo da revisão numa linha só, a 1024 e a 1440');
}

async function principal() {
  const falso = trelloFalso();
  const s = await subir({ trello: falso });
  const navegador = await chromium.launch();
  try {
    // um roteiro para cada aparelho: os dois começam do mesmo jeito
    await oTituloNumaLinha(navegador, s.url, s.api);
    if (process.env.SO === 'titulo') return;
    await semearRoteiro(s.api, `${ID}a`);
    await noCelular(navegador, s.url, 'Galaxy S24', { id: `${ID}a`, enviar: false, pedidos: falso.pedidos });
    await versoesEApelido(navegador, s.url, s.api);
    // o roteiro que vai ao Trello tem um apelido (#120): o card e a produção da arte levam a claquete original
    const enviado = await semearRoteiro(s.api, `${ID}b`);
    const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
    const deu = await fetch(`${s.api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: enviado.id, apelido: 'APELIDO SÓ DO PROMEIRO' }) });
    assert.equal(deu.status, 200, 'o roteiro que vai ao Trello ganha um apelido');
    await noCelular(navegador, s.url, 'iPhone 13', { id: `${ID}b`, enviar: true, pedidos: falso.pedidos });
    const card = falso.pedidos.find((x) => x.metodo === 'POST' && x.url.pathname === '/1/cards');
    assert.ok(card && !JSON.stringify(card).includes('APELIDO'), 'o card do Trello vai com a claquete original, sem o apelido');
    assert.match(card.corpo.name, /CANTA/i);
    const registro = falso.pedidos.find((x) => x.url.pathname === '/api/table/tblProducao/record');
    assert.ok(!JSON.stringify(registro).includes('APELIDO'), 'a produção da arte vai com a claquete original, sem o apelido');
    await reabrirEsvaziado(navegador, s, enviado.id);
    console.log('ok: o editor no celular (Galaxy S24 e iPhone 13), as versões lidas e o apelido, com o envio ao Trello falso');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

if (require.main === module)
  principal().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );

module.exports = { trelloFalso, semearRoteiro, abrirEditor, aparelho, selecionarNoTexto, rolarComODedo, segurar, tocar, linha, ARTES, ID, LOC_ABERTURA, ARTE_DO_DEDO };
