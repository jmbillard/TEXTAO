// Ponta a ponta das Áreas de trabalho (#100), rodado à parte do vitest: `npm run e2e:areas`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros de verdade
// (as rotas /api/cadastros) sobre um Teable falso: as tabelas de redatores e editores, com o campo e-mail, e as de
// keys. Quem já entrou no PROMeiro é a tabela usuarios do SQLite (cada um passa pelo /api/eu). Nomes e e-mails
// fictícios.
//
// Ligar pessoa e cadastro pelo e-mail (#106): desde o #220, o e-mail dos cadastros fica só no Teable (o PROMeiro só
// lê). A Marina já está ligada pelo e-mail no Teable falso; a tela dos Cadastros que ligava saiu.
//
// As áreas (#101), cada uma com o endereço próprio (o seletor ao lado do logo virou o "ver como" do Administrador,
// #276, e ninguém mais o vê): o Caio (Redator, no cadastro de redatores pelo e-mail) abre a Fila e o Redator, e o Davi
// (Editor, no de editores) o Editor, cada um com os "meus roteiros" dele por dia (#326: o Redator não se mistura com o
// Editor, cada pessoa tem um papel só); recarregada a raiz, o PROMeiro abre no Hoje (#269). A Joana, sem
// cadastro, não vê o seletor. A administradora sem cadastro vê o aviso de "meus roteiros" vazio. No celular (escuro),
// a Mariana (redatora, ligada pelo "É") abre a Designer pelo endereço, sem o seletor.
//
// O ciclo do roteiro (#102): o Chef do Caio foi para o Trello e está com a Tânia (o envio e a Produção arrumados no
// SQLite, como o envio e a releitura da produção da arte deixam); a lista mostra "Produzindo", os passos com a data e
// "com Tânia Arruda", e a Novela, "Em revisão". A Produção entregue: ao ganhar o foco, a lista se lê de novo e o Chef
// passa a "Entregue". No celular (escuro), o ciclo cabe na ficha.
//
// As três exibições (#103): o Caio escolhe no topo de "meus roteiros" por dia, quadro (uma coluna por estado do ciclo,
// com os três da aprovação do roteiro, #425) ou por estado (a faixa com quantos em cada estado, um toque mostra só um,
// e a lista agrupada). A escolha fica guardada por pessoa e por área (o Redator em quadro, o Editor por estado) e volta
// depois de recarregar e em outro navegador (o Caio no Redator em quadro, o Davi no Editor por estado). No tablet, o quadro rola dentro dele; no celular (escuro), as colunas
// empilham, por estado cabe na tela e a escolha volta depois de recarregar.
//
// O roteiro aberto (#104): no Redator, o Caio abre o Chef pela lista (o quadro): o endereço é o do roteiro, o texto
// aparece só para leitura (não aceita digitar) e o ciclo em pé mostra os passos com a data; "próximo" vai à Novela e
// "anterior" volta, sem passar pela lista, e o endereço recarregado abre o mesmo roteiro. No Editor, o roteiro com
// artes mostra cada uma com o estado (entregue, produzindo, já existe) e a origem ("do roteiro", "do designer"), e
// quantas já foram entregues. No celular (escuro), o lado sobe para antes do texto e nada rola para o lado.
//
// O administrador (#105): a administradora sem cadastro vê no Redator e no Editor os roteiros de todos ("Roteiros", "de
// todos os redatores"), cada um com o redator e a edição, e o filtro "de quem" (de todos, com quantos, e cada pessoa,
// pelo nome do cadastro); escolher a Marina mostra só os dela, também na navegação do roteiro aberto, e o filtro
// continua ao voltar. Os caminhos do topo levam à Pauta em todas as áreas; o menu do perfil mostra as áreas e, fora
// delas, a Configuração. Quem não é administrador vê só os seus, sem o filtro, e a rota recusa "de todos". No
// celular (escuro), o filtro e o perfil cabem na tela.
//
// Os caminhos do topo (#156), sem o "De todo mundo" e sem o traço que o separava: na Designer, "Produções · Filmes ·
// Pauta", sem nada entre eles (#335: sem a bolinha separadora); a bolinha do ícone dos Filmes fica laranja só quando há filme esperando revisão na
// aba Filmes (a lista das prévias, de mentira aqui) e volta a ser neutra quando não há. No computador e no celular,
// claro e escuro; no celular, só os ícones, sem rolar para o lado.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:areas
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { ehPedidoAoTrello, sobreposicoes, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:areas');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const OUTRA = 'joana.prado@exemplo.com';
const MARIANA = 'mariana.telles@exemplo.com';
const BRUNO = 'bruno.regis@exemplo.com';
const CAIO = 'caio.brandao@exemplo.com';
const DAVI = 'davi.moura@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

/* ---------- o Teable falso: redatores e editores, com o e-mail ---------- */
const ENV_CADASTROS = {
  TEABLE_URL: 'http://teable-falso',
  TEABLE_TOKEN: 'falso',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
};
const TABELAS = {
  tblRed: [
    { id: 'recR1', fields: { redator: 'Beatriz Lins', email: 'beatriz.lins@exemplo.com' } },
    // #220: a ligação pelo e-mail fica no Teable (antes, o "É" dos Cadastros)
    { id: 'recR2', fields: { redator: 'Marina Teles', email: MARIANA } },
    { id: 'recR3', fields: { redator: 'Otávio Reis' } },
    { id: 'recR4', fields: { redator: 'Renata Álvares' } },
    { id: 'recR5', fields: { redator: 'Caio Brandão', email: CAIO } },
  ],
  tblKeyRed: [
    { id: 'recKR1', fields: { key: 'BLINS', redator: [{ id: 'recR1' }] } },
    { id: 'recKR2', fields: { key: 'MTELES', redator: [{ id: 'recR2' }] } },
    { id: 'recKR3', fields: { key: 'OREIS', redator: [{ id: 'recR3' }] } },
  ],
  tblEdi: [
    { id: 'recE1', fields: { editor: 'Bruno Regis' } },
    { id: 'recE2', fields: { editor: 'Davi Moura', email: DAVI } },
  ],
  tblKeyEdi: [],
};
const pedidosAoTeable = [];
const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  if (u.host !== 'teable-falso') throw new Error(`o teste não sai para a rede: ${url}`);
  pedidosAoTeable.push(`${metodo} ${u.pathname}`);
  const [, tabela, , registro] = /\/api\/table\/(\w+)\/(record|field)(?:\/(\w+))?/.exec(u.pathname);
  if (metodo === 'GET') return ok({ records: TABELAS[tabela].map((r) => ({ id: r.id, fields: r.fields })) });
  if (metodo === 'PATCH') {
    const r = TABELAS[tabela].find((x) => x.id === registro);
    Object.assign(r.fields, JSON.parse(init.body).record.fields);
    return ok(r);
  }
  throw new Error(`pedido inesperado ao Teable: ${metodo} ${u.pathname}`);
}

/* ---------- o navegador ---------- */
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/* ---------- as áreas de trabalho (#101) ---------- */

/** Os roteiros guardados no PROMeiro (quem sobe é a arte): o redator e o editor vêm no roteiro, pelo nome. */
// o "hoje" do app é o de Brasília (#437, e385a94): a data do teste também, senão, entre 0h e 3h UTC, o "Amanhã" vira o dia da semana
const iso = (dias) => {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()).split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d + dias));
  return dia.toISOString().slice(0, 10);
};
const ROTEIROS = [
  { id: 'areas-chef', meta: { claquete: 'CHEF_FUTURO SP', programa: 'Chef do Futuro', praca: 'SP', dataExibicao: iso(1), redator: 'Caio Brandão', editor: 'Bruno Regis' } },
  { id: 'areas-fest', meta: { claquete: 'FESTIVAL_VER REDE', programa: 'Festival de Verão', praca: 'G5', dataExibicao: iso(3), redator: 'Marina Teles', editor: 'Davi Moura' } },
  { id: 'areas-nov', meta: { claquete: 'NOVELA7_CAP SP', programa: 'Sete Mares', praca: 'SP', dataExibicao: iso(3), redator: 'Caio Brandao', editor: 'Bruno Regis' } },
];
async function semearRoteiros(api) {
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] };
  for (const r of ROTEIROS) {
    const meta = { titulo: '', tipoPrograma: 'outro', capitulo: null, edicao: '', locutor: '', selo: '', duracaoAlvoSeg: null, ...r.meta };
    const resp = await fetch(`${api}/roteiros/${r.id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': OUTRA }, body: JSON.stringify({ roteiro: { meta, doc }, nArtes: 2 }) });
    assert.equal(resp.status, 200, `semear ${r.id}`);
  }
}

async function entrar(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  const aoTrello = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && aoTrello.push(r.url()));
  await p.goto(`${url}${hash}`);
  await p.waitForSelector('.barra-topo .bib-marca');
  return { ctx, p, erros, aoTrello };
}
const hashDe = (p) => new URL(p.url()).hash;
const claquetes = (p) => p.locator('.meus-roteiros .ficha-claquete b').allInnerTexts();
/** As áreas pelo endereço de cada uma (#276: o seletor ao lado do logo virou o "ver como" do Administrador). */
async function escolherArea(p, nome) {
  const hash = `#/${nome.toLowerCase()}`;
  await p.evaluate((h) => (location.hash = h), hash);
  await p.waitForFunction((h) => location.hash === h, hash);
  await p.locator(nome === 'Designer' ? '.biblioteca.fila' : '.meus-roteiros').waitFor();
}

async function trocarDeArea(navegador, url) {
  const { ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/designer', CAIO, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  // na Fila (#/designer): a área Designer (a raiz é o Hoje, #269, com a barra da área do trabalho da pessoa)
  await p.locator('.biblioteca.fila').waitFor();
  assert.ok(await p.locator('.topo-pauta').isVisible(), 'a Pauta continua no topo');
  // #276: o seletor ao lado do logo é só do Administrador (o "ver como"); o Caio troca de área pelo endereço
  assert.equal(await p.locator('.seletor-area').count(), 0, 'o Caio não vê o seletor');
  await escolherArea(p, 'Redator');
  assert.equal(hashDe(p), '#/redator');
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  // os roteiros em que o Caio é o redator (o nome sem acento também é ele), por dia
  assert.deepEqual(await claquetes(p), ['CHEF_FUTURO SP', 'NOVELA7_CAP SP']);
  assert.deepEqual((await p.locator('.meus-roteiros .dia-topo h3').allInnerTexts()).map((t) => t.split('\n')[0].trim()).slice(0, 1), ['Amanhã']);
  assert.match(await p.locator('.meus-roteiros .fila-conta').innerText(), /como redator: Caio Brandão/);
  await capturar(p, '05-meus-roteiros-do-redator-claro');
  // de volta à Designer: o endereço dela e a fila
  await escolherArea(p, 'Designer');
  assert.equal(hashDe(p), '#/designer');
  await p.locator('.biblioteca.fila').waitFor();
  await escolherArea(p, 'Redator');
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  // o Editor é do Davi (#326: o Redator não se mistura com o Editor): os roteiros em que ele é o editor
  const davi = await entrar(navegador, url, '#/designer', DAVI, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await davi.p.locator('.biblioteca.fila').waitFor();
  await escolherArea(davi.p, 'Editor');
  await davi.p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal(hashDe(davi.p), '#/editor');
  assert.deepEqual(await claquetes(davi.p), ['FESTIVAL_VER REDE']);
  assert.deepEqual(davi.erros, [], 'o Editor do Davi: erros na página');
  await davi.ctx.close();
  console.log('ok: o Redator e o Editor, cada um com o endereço e os roteiros dele (sem o seletor, só do Administrador)');

  // recarregar na raiz (#269): o PROMeiro abre no Hoje, a tela inicial de todos (o "abrir na última área" saiu)
  await p.goto(url);
  await p.locator('.pagina.hoje .hoje-cabeca h1').waitFor();
  assert.equal(await p.locator('.hoje-arranjo').count(), 1, 'a mesa do Hoje (ou a linha de cabeças do designer, #561)');
  assert.equal(hashDe(p), '');
  assert.equal(await p.locator('.caminhos-do-topo a[aria-current="page"]').getAttribute('aria-label'), 'Hoje');
  console.log('ok: a raiz abre no Hoje, também depois de usar outra área');
  await semRolagemDeLado(p, 'áreas no computador');
  assert.deepEqual(erros, [], 'áreas: erros na página');
  assert.deepEqual(aoTrello, [], 'nada é lido do Trello');
  await ctx.close();
}

/* ---------- o ciclo do roteiro (#102) ---------- */

/** O envio ao Trello e a Produção do card, como o envio e a releitura da produção da arte deixam no SQLite. */
const enviar = (db, id, card, em) => db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, em) VALUES (?, 'enviado', ?, ?)").run(id, card, em);
// a claquete da Produção é a do roteiro, como na vida real: com a 'X' solta, o topo da revisão mostrava o 'X' (o nome de hoje na Produção vence)
const producao = (db, id, card, { etapa, designers = [], entregaEm = null, claquete }) =>
  db
    .prepare(
      `INSERT INTO producoes (id, claquete, etapa, designers, card_id, entrada_em, entrega_em, arquivada, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT (id) DO UPDATE SET etapa = excluded.etapa, designers = excluded.designers, entrega_em = excluded.entrega_em`,
    )
    .run(id, claquete, etapa, JSON.stringify(designers), card, new Date().toISOString(), entregaEm, new Date().toISOString(), new Date().toISOString());
const fichaDe = (p, claquete) => p.locator('.meus-roteiros .ficha', { has: p.locator('.ficha-claquete b', { hasText: claquete }) });
const estadoDe = async (p, claquete) => (await fichaDe(p, claquete).locator('.estado-nome').innerText()).trim();

async function cicloNaLista(navegador, url, db) {
  // o Chef foi para o Trello e a Tânia pegou; a Novela ainda está na revisão
  enviar(db, 'areas-chef', 'cardareaschef', new Date().toISOString());
  producao(db, 'prod-areas-chef', 'cardareaschef', { etapa: 'produzindo', designers: ['Tânia Arruda'], claquete: 'CHEF_FUTURO SP' });
  const { ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/redator', CAIO, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal(await estadoDe(p, 'CHEF_FUTURO SP'), 'Produzindo');
  assert.equal(await estadoDe(p, 'NOVELA7_CAP SP'), 'Em revisão');
  const passosDoChef = (await fichaDe(p, 'CHEF_FUTURO SP').locator('.passos-ciclo').innerText()).trim();
  // #436: este servidor não tem o Trello configurado (o envio foi arrumado no banco): o passo diz "na produção"
  assert.match(passosDoChef, /^chegou \d+\/\d+, \d+h(\d\d)?\nna produção \d+\/\d+, \d+h(\d\d)?$/);
  assert.equal((await fichaDe(p, 'CHEF_FUTURO SP').locator('.com-quem').innerText()).trim(), 'com Tânia Arruda', 'quem da arte está com o roteiro');
  assert.match((await fichaDe(p, 'NOVELA7_CAP SP').locator('.passos-ciclo').innerText()).trim(), /^chegou \d+\/\d+, \d+h(\d\d)?$/);
  assert.equal(await fichaDe(p, 'NOVELA7_CAP SP').locator('.com-quem').count(), 0, 'na revisão, ninguém da arte');
  await capturar(p, '08-ciclo-na-lista-claro');
  console.log('ok: cada roteiro mostra o estado do ciclo, os passos com data e quem da arte está com ele');

  // a Produção foi entregue: a lista se lê de novo sozinha (aqui, ao ganhar o foco, como na agenda)
  producao(db, 'prod-areas-chef', 'cardareaschef', { etapa: 'entregue', designers: ['Tânia Arruda'], entregaEm: new Date().toISOString(), claquete: 'CHEF_FUTURO SP' });
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await fichaDe(p, 'CHEF_FUTURO SP').locator('.estado-nome', { hasText: 'Entregue' }).waitFor();
  assert.match((await fichaDe(p, 'CHEF_FUTURO SP').locator('.passos-ciclo').innerText()).trim(), /\nentregue \d+\/\d+, \d+h(\d\d)?$/);
  console.log('ok: a lista se atualiza sozinha quando o estado muda (Produzindo → Entregue)');
  await semRolagemDeLado(p, 'ciclo no computador');
  assert.deepEqual(erros, [], 'ciclo: erros na página');
  assert.deepEqual(aoTrello, [], 'o ciclo não lê o Trello');
  await ctx.close();

  // no celular (escuro), o ciclo cabe na ficha
  const cel = await entrar(navegador, url, '#/redator', CAIO, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await fichaDe(cel.p, 'CHEF_FUTURO SP').locator('.estado-nome', { hasText: 'Entregue' }).waitFor();
  await semRolagemDeLado(cel.p, 'ciclo no celular');
  await capturar(cel.p, '09-ciclo-no-celular-escuro');
  assert.deepEqual(cel.erros, [], 'ciclo no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: no celular, o ciclo cabe na ficha');
}

/* ---------- as três exibições (#103) ---------- */

const exibicaoAtual = async (p) => (await p.locator('.exibir button[aria-checked="true"]').getAttribute('data-exibir'));
async function exibir(p, id) {
  await p.locator(`.exibir button[data-exibir="${id}"]`).click();
  await p.locator(`.meus-roteiros.exibe-${id}`).waitFor();
}
/** A troca não diz "lembrado" (#231): a escolha fica guardada em silêncio (o tempo do pedido ao servidor). */
async function semLembrado(p) {
  assert.equal(await p.locator('.exibir-lembrado').count(), 0, 'sem o "lembrado"');
  // no celular, a exibição mora na linha do título e a `.lista-meus-topo` pode nem existir (64af1b8d, #626): a área toda
  assert.ok(!(await p.locator('.meus-roteiros').innerText()).toLowerCase().includes('lembrado'), 'sem o "lembrado"');
  await p.waitForTimeout(400);
}
const coluna = (p, nome) => p.locator('.coluna-meus', { has: p.locator('h4', { hasText: nome }) });
const cartoesDa = async (p, nome) => (await coluna(p, nome).locator('.cartao-meu b').allInnerTexts()).map((t) => t.trim());
const exibicoesGuardadas = async (url, email = CAIO) => {
  const d = await (await fetch(`${url.replace(/\/$/, '')}/api/eu`, { headers: { 'cf-access-authenticated-user-email': email } })).json();
  return { redator: d.preferencias['exibicao.redator'], editor: d.preferencias['exibicao.editor'] };
};

async function tresExibicoes(navegador, url) {
  // o Caio, redator: o Chef já foi entregue (o ciclo acima) e a Novela está na revisão
  const { ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/redator', CAIO, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal(await exibicaoAtual(p), 'dia', 'sem escolha, a lista é por dia');
  const vaoDoFio = () => p.evaluate(() => Math.round(document.querySelector('.dias, .quadro-rolar, .faixa-ciclo').getBoundingClientRect().top - document.querySelector('.lista-meus-topo').getBoundingClientRect().bottom));
  const vaos = { dia: await vaoDoFio() };
  // os passos pulados não encurtam a trilha
  const trilhas = await p.locator('.ficha .trilha-ciclo').evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().width)));
  assert.equal(new Set(trilhas).size, 1, `as trilhas na mesma largura (${trilhas})`);
  // a regra do ícone (#231): a não escolhida só com o ícone, o nome no title e no aria-label
  assert.deepEqual((await p.locator('.exibir button').allInnerTexts()).map((t) => t.trim()), ['por dia', '', '']);
  assert.deepEqual(await p.locator('.exibir button').evaluateAll((bs) => bs.map((b) => [b.getAttribute('aria-label'), b.getAttribute('data-dica')])), [['por dia', 'por dia'], ['quadro', 'quadro'], ['por estado', 'por estado']]);
  // #226: é a peça dos seletores com ícone (o SeletorComIcones, no segmento), sem o "exibir" escrito ao lado
  assert.equal(await p.locator('.exibir.seletor-com-icones[role="radiogroup"][aria-label="Exibir"]').count(), 1, 'a exibição é o SeletorComIcones');
  assert.ok(!(await p.locator('.lista-meus-topo').innerText()).toLowerCase().includes('exibir'), 'sem o texto "exibir"');

  // quadro: uma coluna por estado do ciclo; no Redator, o Escrevendo (#189) primeiro e os passos da aprovação, "em
  // breve", numa coluna apagada antes da revisão
  await p.locator('.exibir button[data-exibir="quadro"]').click();
  // a troca de exibição anda na transição da página (#231), sem pulo seco
  assert.ok(await p.evaluate(() => document.getAnimations().some((a) => String(a.effect?.pseudoElement ?? '').startsWith('::view-transition'))), 'a troca de exibição anima');
  await p.locator('.meus-roteiros.exibe-quadro').waitFor();
  assert.deepEqual((await p.locator('.coluna-meus h4').allInnerTexts()).map((t) => t.split('\n')[0].trim().toLowerCase()), ['escrevendo', 'em aprovação', 'para corrigir', 'aprovado', 'em revisão', 'produzindo', 'entregue', 'exibido']);
  assert.deepEqual(await cartoesDa(p, 'Em revisão'), ['NOVELA7_CAP SP']);
  assert.deepEqual(await cartoesDa(p, 'Entregue'), ['CHEF_FUTURO SP']);
  assert.deepEqual(await cartoesDa(p, 'Produzindo'), []);
  assert.match(await coluna(p, 'Entregue').locator('.cartao-meu').innerText(), /2 artes\s+edição: Bruno Regis/);
  assert.match(await coluna(p, 'Entregue').locator('.com-quem').innerText(), /com Tânia Arruda/);
  assert.deepEqual(await cartoesDa(p, 'Escrevendo'), []);
  assert.deepEqual(await cartoesDa(p, 'Em aprovação'), []);
  await semLembrado(p);
  assert.equal((await exibicoesGuardadas(url)).redator, 'quadro', 'o servidor guardou o quadro do Redator');
  await semRolagemDeLado(p, 'quadro no computador');
  vaos.quadro = await vaoDoFio();
  const bordas = await p.evaluate(() => [
    document.querySelector('.barra-topo .bib-marca').getBoundingClientRect().left - document.querySelector('.coluna-meus').getBoundingClientRect().left,
    document.querySelector('.barra-topo .perfil').getBoundingClientRect().right - document.querySelector('.lista-meus-topo').getBoundingClientRect().right,
  ]);
  assert.ok(bordas.every((d) => Math.abs(d) <= 0.5), `o quadro na coluna da barra do topo (${bordas})`);
  await capturar(p, '10-exibir-em-quadro-claro');
  console.log('ok: o quadro tem uma coluna por estado do ciclo, e a escolha fica guardada');

  // por estado: a faixa com quantos em cada estado e a lista agrupada; um toque num estado mostra só ele
  await exibir(p, 'estado');
  const faixa = async () => Object.fromEntries(await p.locator('button.seg-ciclo').evaluateAll((bs) => bs.map((b) => [b.dataset.estado, b.querySelector('b').textContent])));
  assert.deepEqual(await faixa(), { escrevendo: '0', aprovacao: '0', corrigir: '0', aprovado: '0', revisao: '1', produzindo: '0', entregue: '1', exibido: '0' });
  assert.deepEqual(await p.locator('.grupo-estado').evaluateAll((g) => g.map((x) => x.dataset.estado)), ['revisao', 'entregue']);
  assert.deepEqual((await p.locator('.grupo-estado[data-estado="entregue"] .linha-meu b').allInnerTexts()).map((t) => t.trim()), ['CHEF_FUTURO SP']);
  assert.match(await p.locator('.grupo-estado[data-estado="revisao"] .linha-meu-dia').innerText(), /^\p{L}{3}, \d\d\/\d\d$/u);
  await p.locator('button.seg-ciclo[data-estado="entregue"]').click();
  assert.deepEqual(await p.locator('.grupo-estado').evaluateAll((g) => g.map((x) => x.dataset.estado)), ['entregue']);
  const comecos = await p.evaluate(() => ['.fila-titulo', '.grupo-estado .dia-topo h3', '.linha-meu b'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)));
  assert.equal(new Set(comecos).size, 1, `o título, o grupo e a linha começam juntos (${comecos})`);
  await capturar(p, '11-exibir-por-estado-claro');
  vaos.estado = await vaoDoFio();
  assert.equal(new Set(Object.values(vaos)).size, 1, `o mesmo vão entre o fio e a lista nas três exibições (${JSON.stringify(vaos)})`);
  await p.locator('button.seg-ciclo[data-estado="entregue"]').click();
  assert.equal(await p.locator('.grupo-estado').count(), 2, 'o segundo toque mostra todos de novo');
  console.log('ok: por estado, a faixa conta cada estado, a lista vem agrupada e um toque mostra só um estado');

  // a exibição é por pessoa e por área: o quadro no Redator do Caio; o Editor do Davi continua por dia, e ele escolhe
  // por estado lá (#326: cada pessoa, um papel)
  await exibir(p, 'quadro');
  await semLembrado(p);
  const davi = await entrar(navegador, url, '#/editor', DAVI, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await davi.p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal(await exibicaoAtual(davi.p), 'dia', 'o Editor tem a sua exibição');
  await exibir(davi.p, 'estado');
  await semLembrado(davi.p);
  assert.deepEqual(await exibicoesGuardadas(url), { redator: 'quadro', editor: undefined });
  assert.deepEqual(await exibicoesGuardadas(url, DAVI), { redator: undefined, editor: 'estado' });

  // recarregada, cada área volta na sua exibição; em outro navegador (outro aparelho), também
  await p.reload();
  await p.locator('.meus-roteiros.exibe-quadro .cartao-meu').first().waitFor();
  assert.equal(await exibicaoAtual(p), 'quadro');
  await davi.p.reload();
  await davi.p.locator('.meus-roteiros.exibe-estado .linha-meu').first().waitFor();
  assert.equal(await exibicaoAtual(davi.p), 'estado');
  assert.deepEqual(davi.erros, [], 'exibições do Davi: erros na página');
  await davi.ctx.close();
  const outro = await entrar(navegador, url, '#/redator', CAIO, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await outro.p.locator('.meus-roteiros.exibe-quadro .cartao-meu').first().waitFor();
  await outro.ctx.close();
  console.log('ok: a exibição fica lembrada por pessoa e por área, depois de recarregar e em outro navegador');
  assert.deepEqual(erros, [], 'exibições: erros na página');
  assert.deepEqual(aoTrello, [], 'as exibições não leem o Trello');
  await ctx.close();

  // no tablet, o quadro rola para o lado dentro dele, e a página não
  const tab = await entrar(navegador, url, '#/redator', CAIO, { ...devices['iPad Mini'], colorScheme: 'dark' });
  await tab.p.locator('.meus-roteiros.exibe-quadro .cartao-meu').first().waitFor();
  await semRolagemDeLado(tab.p, 'quadro no tablet');
  assert.deepEqual(tab.erros, [], 'tablet: erros na página');
  await tab.ctx.close();

  // no celular (escuro): o quadro vira colunas empilhadas; por estado cabe na tela, e a escolha volta depois de recarregar
  const cel = await entrar(navegador, url, '#/redator', CAIO, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.meus-roteiros.exibe-quadro .cartao-meu').first().waitFor();
  await semRolagemDeLado(cel.p, 'quadro no celular');
  const [revisao, entregue] = await Promise.all(['Em revisão', 'Entregue'].map((n) => coluna(cel.p, n).boundingBox()));
  assert.ok(entregue.y > revisao.y + revisao.height - 1, 'no celular, as colunas do quadro ficam umas embaixo das outras');
  assert.deepEqual((await cel.p.locator('.exibir button').allInnerTexts()).map((t) => t.trim()), ['', 'quadro', ''], 'no celular, só o nome da escolhida');
  await exibir(cel.p, 'estado');
  await semLembrado(cel.p);
  await semRolagemDeLado(cel.p, 'por estado no celular');
  await capturar(cel.p, '12-exibir-por-estado-no-celular-escuro');
  await cel.p.reload();
  await cel.p.locator('.meus-roteiros.exibe-estado .linha-meu').first().waitFor();
  assert.equal(await exibicaoAtual(cel.p), 'estado');
  await exibir(cel.p, 'dia');
  await semLembrado(cel.p);
  await semRolagemDeLado(cel.p, 'por dia no celular');
  assert.deepEqual(cel.erros, [], 'exibições no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: no tablet e no celular, as três exibições cabem na tela e a escolha fica lembrada');
}

/* ---------- o roteiro aberto (#104, #248: a mesma tela da revisão) ---------- */

/** Um parágrafo com uma arte marcada na revisão. */
const comArte = (texto, subtipo, id) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo, obs: '' } }] }] });

async function roteiroAberto(navegador, url, db) {
  // #248: a tela é a da revisão, com as permissões de quem olha. O Caio é o Redator (#326: só Redator) e abre pela lista;
  // quem só lê é a edição (o Davi, abaixo)
  let { ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/redator', CAIO, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  // a lista do Redator está por dia (a última escolha das exibições, acima): um toque na ficha abre o roteiro
  await fichaDe(p, 'CHEF_FUTURO SP').click();
  const texto = p.locator('article.folha .texto');
  await texto.waitFor();
  assert.equal(hashDe(p), '#/redator/r/areas-chef', 'o roteiro aberto tem endereço próprio');
  // #248: a tela da revisão, com a claquete no título e na claquete preta à direita
  assert.match((await p.locator('.topo .trilha').innerText()).trim(), /^CHEF_FUTURO SP/);
  await p.waitForFunction(() => document.querySelector('article.folha .texto')?.textContent?.trim() === 'LOC: HOJE', null, { timeout: 15000 });
  const [lado, folha] = await Promise.all([p.locator('aside.lado').boundingBox(), p.locator('article.folha').boundingBox()]);
  assert.ok(lado.x >= folha.x + folha.width, 'a lateral à direita da folha');
  await p.locator('aside.lado .claquete').waitFor();
  await p.locator('aside.lado .info-da-revisao').waitFor();
  await capturar(p, '13-roteiro-aberto-redator-claro');
  // o endereço recarregado abre o mesmo roteiro; o voltar volta à lista
  await p.reload();
  await p.locator('.topo .trilha', { hasText: 'CHEF_FUTURO SP' }).waitFor();
  await p.locator('.topo .aberto-voltar').click();
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal(hashDe(p), '#/redator');
  assert.deepEqual(erros, [], 'roteiro aberto no Redator: erros na página');
  await ctx.close();
  // a edição só lê (#248: quem edita chamadas e não atribui arte), aberto de onde for: o Davi, pelo endereço
  ({ ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/editor', DAVI, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }));
  await p.evaluate(() => (location.hash = '#/editor/r/areas-chef'));
  const textoDoDavi = p.locator('article.folha .texto');
  await textoDoDavi.waitFor();
  await p.locator('.topo .so-leitura').waitFor();
  await p.waitForFunction(() => document.querySelector('article.folha .texto')?.textContent?.trim() === 'LOC: HOJE', null, { timeout: 15000 });
  assert.equal(await textoDoDavi.getAttribute('contenteditable'), 'false', 'o texto é só para leitura');
  await textoDoDavi.click();
  await p.keyboard.type('XYZ');
  assert.equal((await textoDoDavi.innerText()).trim(), 'LOC: HOJE', 'digitar não muda o texto');
  console.log('ok: o roteiro aberto tem endereço e é a tela da revisão, com a lateral à direita; a edição só lê');

  // no Editor: um roteiro com artes, enviado e com a Produção em Produzindo; o designer pôs uma arte direto na produção
  const doc = { type: 'doc', content: [comArte('NESTA QUARTA', 'rodape', 'a1'), comArte('12 COZINHEIROS', 'cartao', 'a2'), comArte('CHEF DO FUTURO', 'lettering', 'a3')] };
  const meta = { titulo: '', tipoPrograma: 'outro', capitulo: null, edicao: '', locutor: '', selo: '', duracaoAlvoSeg: null, claquete: 'CHEF_FUTURO 2 SP', programa: 'Chef do Futuro', praca: 'SP', dataExibicao: iso(2), redator: 'Beatriz Lins', editor: 'Davi Moura', jaExiste: ['CHEF DO FUTURO'] };
  const resp = await fetch(`${url.replace(/\/$/, '')}/api/roteiros/areas-artes`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': OUTRA }, body: JSON.stringify({ roteiro: { meta, doc }, nArtes: 2 }) });
  assert.equal(resp.status, 200);
  enviar(db, 'areas-artes', 'cardareasartes', new Date().toISOString());
  producao(db, 'prod-areas-artes', 'cardareasartes', { etapa: 'produzindo', designers: ['Tânia Arruda'], claquete: 'CHEF_FUTURO 2 SP' });
  db.prepare("UPDATE producoes SET artes = ?, artes_marcadas = ? WHERE id = 'prod-areas-artes'").run(JSON.stringify(['NESTA QUARTA', '12 COZINHEIROS', 'SELO AO VIVO']), JSON.stringify(['NESTA QUARTA']));
  // o Editor é do Davi (#326): a lista dele está por estado (a escolha das exibições, acima)
  await p.goto(`${url}#/editor`);
  await p.reload();
  await p.locator('.meus-roteiros .linha-meu', { hasText: 'CHEF_FUTURO 2 SP' }).click();
  // #248: as Artes num bloco só, Do pedido + Alterações, a pronta riscada e o contador de todas
  const bloco = p.locator('aside.lado .artes-da-revisao');
  await bloco.waitFor({ timeout: 15000 });
  assert.equal(hashDe(p), '#/editor/r/areas-artes');
  const pedido = bloco.locator('[data-parte="pedido"] .pa-arte');
  assert.deepEqual((await pedido.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim().replace(/^\d+ /, '')), ['NESTA QUARTA', '12 COZINHEIROS', 'SELO AO VIVO']);
  assert.deepEqual(await pedido.evaluateAll((l) => l.map((e) => e.classList.contains('marcada'))), [true, false, false], 'a pronta riscada');
  assert.equal((await bloco.locator('.ar-conta').innerText()).trim(), '1 de 3', 'o contador de todas');
  await semRolagemDeLado(p, 'roteiro aberto no computador');
  await capturar(p, '14-roteiro-aberto-editor-claro');
  console.log('ok: no Editor, as Artes do pedido com a pronta riscada e "1 de 3"');
  assert.deepEqual(erros, [], 'roteiro aberto: erros na página');
  assert.deepEqual(aoTrello, [], 'o roteiro aberto não lê o Trello');
  await ctx.close();

  // no celular (escuro): a claquete e as pessoas antes do texto, as Artes depois; nada rola para o lado
  const cel = await entrar(navegador, url, '#/editor', DAVI, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.evaluate(() => (location.hash = '#/editor/r/areas-artes'));
  await cel.p.locator('article.folha .texto').waitFor();
  await cel.p.locator('.depois-do-texto .artes-da-revisao').waitFor({ timeout: 15000 });
  const [antes, folhaC, depois] = await Promise.all([cel.p.locator('.antes-do-texto').boundingBox(), cel.p.locator('article.folha').boundingBox(), cel.p.locator('.depois-do-texto').boundingBox()]);
  assert.ok(antes.y < folhaC.y && folhaC.y < depois.y, 'no celular, a claquete antes do texto e as Artes depois');
  await semRolagemDeLado(cel.p, 'roteiro aberto no celular');
  await capturar(cel.p, '15-roteiro-aberto-no-celular-escuro');
  assert.deepEqual(cel.erros, [], 'roteiro aberto no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: no celular, o roteiro aberto cabe na tela');
}

async function umaAreaSo(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, '', OUTRA, { viewport: { width: 1440, height: 900 } });
  // a raiz é o Hoje (#269): a cabeça "Hoje" (a mesa pode estar vazia, sem bloco para o papel e sem aviso)
  await p.locator('.pagina.hoje .hoje-cabeca h1').waitFor();
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.seletor-area').count(), 0, 'quem não é Administrador não vê o seletor (#276)');
  assert.equal(hashDe(p), '');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: quem tem uma área só (a Designer) não vê o seletor');
}

/* ---------- o administrador, o menu do perfil e "De todo mundo" (#105) ---------- */

const itensDoMenuDeQuem = async (p) => (await p.locator('.de-quem-menu .menu-item').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
async function escolherDeQuem(p, nome) {
  await p.locator('.de-quem').click();
  await p.locator('.de-quem-menu .menu-item', { hasText: nome }).click();
  await p.locator('.de-quem-menu').waitFor({ state: 'detached' });
  await p.locator('.meus-roteiros[aria-busy="false"]').waitFor();
}

async function administradora(navegador, url) {
  // a administradora sem cadastro: as três áreas, e no Redator os roteiros de todos
  const { ctx, p, erros, aoTrello } = await entrar(navegador, url, '#/redator', LIA, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  // em "Roteiros" (#231), Meus é só dela (nenhum) e sem o "de quem"; os de todos ficam na aba Todos. Sem roteiro seu,
  // ela entra direto na Todos (#583)
  await p.locator('.abas-roteiros .aba-todos[aria-selected="true"]').waitFor();
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  // #226: a aba fechada mostra só o ícone e o número, com o nome no title e no aria-label
  const abaMeus = p.locator('.abas-roteiros .aba-meus');
  assert.equal(await abaMeus.getAttribute('data-dica'), 'Meus');
  assert.match(await abaMeus.getAttribute('aria-label'), /^Meus 0$/);
  await abaMeus.click();
  await p.locator('.meus-roteiros[aria-busy="false"]').waitFor();
  assert.equal(await p.locator('.de-quem').count(), 0, 'Meus sem o "de quem"');
  assert.equal(await p.locator('.meus-roteiros .ficha').count(), 0, 'Meus: nenhum roteiro dela');
  await p.locator('.abas-roteiros .aba-todos').click();
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.equal((await p.locator('.meus-roteiros h1').innerText()).trim(), 'Roteiros');
  assert.match(await p.locator('.meus-roteiros .fila-conta').innerText(), /de todos os redatores/);
  assert.equal(await p.locator('.aviso-meus').count(), 0, 'sem o aviso do e-mail não ligado');
  const todos = await claquetes(p);
  for (const c of ['CHEF_FUTURO SP', 'FESTIVAL_VER REDE', 'NOVELA7_CAP SP']) assert.ok(todos.includes(c), `de todos: ${c} em ${todos.join(', ')}`);
  // de todos, cada roteiro diz também quem é o redator
  assert.match(await fichaDe(p, 'FESTIVAL_VER REDE').locator('.ficha-de').innerText(), /^redator: Marina Teles · edição: Davi Moura$/);
  // o filtro "de quem": de todos, com quantos, e cada redator (o nome do cadastro, também para "Caio Brandao")
  assert.match(await p.locator('.de-quem').innerText(), /de\s+todos/);
  await p.locator('.de-quem').click();
  const itens = await itensDoMenuDeQuem(p);
  // a escolhida leva o ✓ no lugar da conta; a soma dos redatores é a de todos
  assert.equal(itens[0], 'De todos');
  assert.equal(await p.locator('.de-quem-menu .menu-item').first().getAttribute('aria-checked'), 'true');
  assert.equal(itens.slice(1).reduce((n, t) => n + Number(t.split(' ').pop()), 0), todos.length);
  assert.ok(itens.includes('Marina Teles 1'), `de quem: ${itens.join(' | ')}`);
  assert.ok(itens.some((t) => /^Caio Brandão \d+$/.test(t)) && !itens.some((t) => t.startsWith('Caio Brandao')), `o Caio uma vez só: ${itens.join(' | ')}`);
  await semRolagemDeLado(p, 'filtro de quem aberto');
  await capturar(p, '16-de-quem-aberto-claro');
  await p.keyboard.press('Escape');
  await escolherDeQuem(p, 'Marina Teles');
  assert.deepEqual(await claquetes(p), ['FESTIVAL_VER REDE']);
  assert.match(await p.locator('.meus-roteiros .fila-conta').innerText(), /redator: Marina Teles/);
  assert.match(await p.locator('.de-quem').innerText(), /de\s+Marina Teles/);
  // na lista de uma pessoa, a ficha volta a mostrar só a edição
  assert.equal((await fichaDe(p, 'FESTIVAL_VER REDE').locator('.ficha-de').innerText()).trim(), 'edição: Davi Moura');
  // o roteiro aberto (#248: a tela da revisão) e o voltar à lista filtrada
  await fichaDe(p, 'FESTIVAL_VER REDE').click();
  await p.locator('.topo .trilha', { hasText: 'FESTIVAL_VER REDE' }).waitFor();
  await p.locator('.topo .aberto-voltar').click();
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.match(await p.locator('.de-quem').innerText(), /de\s+Marina Teles/, 'o filtro continua ao voltar');
  await escolherDeQuem(p, 'De todos');
  assert.deepEqual((await claquetes(p)).length, todos.length);
  // no Editor também, pelo campo do editor
  await escolherArea(p, 'Editor');
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.match(await p.locator('.meus-roteiros .fila-conta').innerText(), /de todos os editores/);
  await escolherDeQuem(p, 'Bruno Regis');
  for (const c of await claquetes(p)) assert.ok(c !== 'FESTIVAL_VER REDE', 'o Festival é do Davi, não do Bruno');
  console.log('ok: a administradora vê os roteiros de todos no Redator e no Editor, com o filtro "de quem"');

  // os caminhos do topo, em todas as áreas: levam à Pauta; o "De todo mundo" saiu (#156)
  const grupo = p.locator('.barra-topo nav.caminhos-do-topo');
  assert.equal((await grupo.getAttribute('aria-label')), 'Caminhos');
  assert.ok(await grupo.locator('.topo-pauta').isVisible(), 'a Pauta nos caminhos, no Editor');
  assert.equal(await p.locator('.barra-topo', { hasText: /de todo mundo/i }).count(), 0, 'sem o "De todo mundo"');
  await escolherArea(p, 'Designer');
  await p.locator('.biblioteca.fila').waitFor();
  assert.ok(await p.locator('.barra-topo nav.caminhos-do-topo .topo-pauta').isVisible(), 'a Pauta nos caminhos, na Designer');
  await capturar(p, '17-caminhos-do-topo-claro');

  // o menu do perfil: as áreas, administrador e os caminhos, sem o título "Fora das áreas" e sem descrição: a
  // Configuração, sem as Preferências ao lado (as Duplicadas saíram do menu, #604: são uma aba das Pendências)
  await p.locator('.perfil-botao').click();
  assert.deepEqual(await p.locator('.perfil-areas span').allInnerTexts(), ['Designer', 'Redator', 'Editor', 'Administrador']);
  assert.equal(await p.locator('.perfil-painel', { hasText: /fora das áreas/i }).count(), 0, 'sem o "Fora das áreas"');
  const links = (await p.locator('.perfil-painel .perfil-link').allInnerTexts()).map((t) => t.trim());
  assert.deepEqual(links.filter((l) => !/^(Tour desta tela|Atalhos)/.test(l)), ['Configuração', 'Vitrine'], `os caminhos: ${links.join(' | ')}`);
  // nem na navegação
  assert.equal(await p.locator('.barra-topo > a', { hasText: /Duplicadas|Configuração/ }).count(), 0);
  await capturar(p, '18-menu-do-perfil-claro');
  await p.goto(`${url}#/redator`);
  await p.locator('.barra-topo nav.caminhos-do-topo .topo-pauta').click();
  await p.locator('.pagina.pauta').waitFor();
  assert.equal(hashDe(p), '#/pauta');
  assert.deepEqual(erros, [], 'administradora: erros na página');
  assert.deepEqual(aoTrello, [], 'nada é lido do Trello');
  await ctx.close();
  console.log('ok: a Configuração no menu do perfil, sem as Preferências ao lado; os caminhos do topo levam à Pauta');
}

async function soOsSeus(navegador, url) {
  // quem não é administrador vê só os seus, sem o filtro; no perfil, a Configuração (só as Atrações, #220)
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', CAIO, { viewport: { width: 1440, height: 900 } });
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  // o Redator é "Roteiros" (#189)
  assert.equal((await p.locator('.meus-roteiros h1').innerText()).trim(), 'Roteiros');
  assert.equal(await p.locator('.de-quem').count(), 0, 'sem o filtro "de quem"');
  assert.ok(await p.locator('.barra-topo nav.caminhos-do-topo .topo-pauta').isVisible());
  await p.locator('.perfil-botao').click();
  assert.deepEqual(await p.locator('.perfil-areas span').allInnerTexts(), ['Designer', 'Redator']);
  assert.equal(await p.locator('.perfil-painel .perfil-link', { hasText: 'Configuração' }).count(), 1);
  // a rota recusa "de todos" para quem não é administrador
  const r = await p.evaluate(async () => (await fetch('/api/meus-roteiros?area=redator&de=todos')).status);
  assert.equal(r, 403);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: quem não é administrador vê só os seus roteiros, sem o filtro, e a rota recusa "de todos"');
}

async function administradoraNoCelular(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', LIA, { ...devices['iPhone 13'], colorScheme: 'dark' });
  // em "Roteiros" (#231), o "de quem" mora na aba Todos
  await p.locator('.abas-roteiros .aba-todos').click();
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  await p.locator('.de-quem').click();
  await p.locator('.de-quem-menu').waitFor();
  await semRolagemDeLado(p, 'filtro de quem no celular');
  await capturar(p, '19-de-quem-no-celular-escuro');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.barra-topo .topo-pauta .caminho-nome').isVisible(), false, 'no celular, só o ícone da Pauta');
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel .perfil-link', { hasText: 'Configuração' }).waitFor();
  await semRolagemDeLado(p, 'perfil no celular');
  await capturar(p, '20-perfil-no-celular-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: no celular, o filtro "de quem" e o menu do perfil cabem na tela');
}

async function areasNoCelular(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARIANA, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await p.locator('.meus-roteiros .ficha').first().waitFor();
  assert.deepEqual(await claquetes(p), ['FESTIVAL_VER REDE'], 'a Mariana, ligada pelo "É", é a redatora Marina Teles');
  await semRolagemDeLado(p, 'áreas no celular');
  await capturar(p, '06-meus-roteiros-no-celular-escuro');
  // #276: o seletor é só do Administrador; a redatora não o vê
  assert.equal(await p.locator('.seletor-area').count(), 0, 'redatora: sem o seletor');
  await escolherArea(p, 'Designer');
  assert.equal(hashDe(p), '#/designer');
  assert.deepEqual(erros, [], 'celular: erros na página');
  await ctx.close();
  console.log('ok: no celular, "meus roteiros" cabe na tela, sem o seletor (só do Administrador)');
}

/* ---------- os caminhos do topo (#156) ---------- */

/** O topo da Designer com a aba Filmes ligada e a lista das prévias de mentira (`pendente`: uma ainda não toda enviada). */
async function comFilmes(navegador, url, opcoes, estado) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  // a aba Filmes ligada (o servidor do teste não tem a leitura): o resto do /api/eu é o de verdade
  await ctx.route((u) => u.pathname === '/api/eu', async (r) => r.fulfill({ json: { ...(await (await r.fetch()).json()), filmes: true } }));
  await ctx.route((u) => u.pathname === '/api/filmes/previas', (r) =>
    r.fulfill({ json: [{ id: 'previaficticia1', nome: 'previa_ficticia.pdf', por: 'Lia', criada: new Date().toISOString(), paginas: 4, diasParaApagar: estado.pendente ? null : 30, pessoas: [] }] }),
  );
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/designer`);
  // (no celular, os Filmes só ficam à vista com o aviso, #269)
  await p.locator('.barra-topo nav.caminhos-do-topo .topo-filmes').waitFor({ state: 'attached' });
  return { ctx, p, erros };
}

/* ---------- a faixa dos estados e o topo das áreas (#238) ---------- */

/** A faixa dos estados (por estado) sem nada por cima de nada: os estados entre si e dentro da faixa, os rótulos inteiros. */
const naFaixa = (p) =>
  sobreposicoes(p, [
    { onde: 'faixa e lista', filhos: '.meus-roteiros' },
    { onde: 'estados', bloco: '.faixa-ciclo', itens: ':scope > .seg-ciclo' },
    { onde: 'número e rótulo', bloco: '.seg-ciclo', itens: ':scope > *' },
    { onde: 'rótulos', inteiros: '.seg-ciclo > span, .seg-ciclo > b' },
  ]);

/** No Redator e no Editor, em todos os tamanhos e nos dois temas: a faixa sem sobreposição e sem corte; os caminhos
    "Roteiros, Pauta" (sem a bolinha separadora, #335) e a lupa no topo. A exibição volta à de antes no fim. */
async function faixaDosEstados(navegador, url) {
  // cada área com a pessoa dela (#326): o Redator do Caio, o Editor do Davi
  const QUEM = { redator: CAIO, editor: DAVI };
  const antes = { redator: (await exibicoesGuardadas(url, CAIO)).redator, editor: (await exibicoesGuardadas(url, DAVI)).editor };
  const tamanhos = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['estreito', { viewport: { width: 1024, height: 768 } }],
    ['tablet', { ...devices['iPad Mini'] }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  for (const area of ['redator', 'editor'])
    for (const [onde, opcoes] of tamanhos)
      for (const tema of esquemasDaRodada()) {
        const sufixo = `${area}, ${onde}, ${tema === 'light' ? 'claro' : 'escuro'}`;
        const { ctx, p, erros } = await entrar(navegador, url, `#/${area}`, QUEM[area], { ...opcoes, colorScheme: tema });
        await p.locator('.meus-roteiros .exibir').waitFor();
        if ((await exibicaoAtual(p)) !== 'estado') await exibir(p, 'estado');
        await p.locator('.faixa-ciclo .seg-ciclo').first().waitFor();
        await p.locator('.meus-roteiros .linha-meu').first().waitFor();
        await p.waitForTimeout(150);
        assert.deepEqual(await naFaixa(p), [], `${sufixo}: a faixa dos estados sem sobreposição e sem corte`);
        // #425: os três da aprovação são estados de verdade no Redator (sem o "em breve"); no Editor, o roteiro chega depois deles
        assert.equal(await p.locator('.seg-ciclo[data-estado="corrigir"]').count(), area === 'redator' ? 1 : 0, `${sufixo}: o Para corrigir só no Redator`);
        // os caminhos: as telas de todo mundo por último, sem a bolinha (#335); no Redator, "Hoje, Roteiros, Pauta"; no
        // Editor (#236), as Produções da edição antes: "Hoje, Produções, Roteiros, Pauta"
        const caminhos = await p.evaluate(() => [...document.querySelectorAll('.caminhos-do-topo > *')].map((e) => (e.tagName === 'A' ? e.classList[0] : '•')));
        const esperados = area === 'redator' ? ['topo-hoje', 'topo-roteiros', 'topo-pauta'] : ['topo-hoje', 'topo-producoes', 'topo-roteiros', 'topo-pauta'];
        assert.deepEqual(caminhos.slice(0, esperados.length), esperados, `${sufixo}: os caminhos (${caminhos.join(' ')})`);
        // a lupa no topo, em toda área
        assert.ok(await p.locator('.barra-topo .lupa-do-topo .busca.lupa').isVisible(), `${sufixo}: a lupa no topo`);
        if (tema === 'light' || onde !== 'estreito') await capturar(p, `24-faixa-${area}-${onde}-${tema === 'light' ? 'claro' : 'escuro'}`);
        assert.deepEqual(erros, [], `${sufixo}: erros na página`);
        await ctx.close();
      }
  // a exibição de cada área volta à de antes
  for (const area of ['redator', 'editor']) {
    if (!antes[area] || antes[area] === 'estado') continue;
    const { ctx, p } = await entrar(navegador, url, `#/${area}`, QUEM[area], { viewport: { width: 1440, height: 900 } });
    await p.locator('.meus-roteiros .exibir').waitFor();
    await exibir(p, antes[area]);
    await p.waitForTimeout(400);
    await ctx.close();
  }
  console.log('ok: no Redator e no Editor, a faixa dos estados sem sobreposição e sem corte (computador, tablet e celular, claro e escuro), "· Roteiros, Pauta" e a lupa no topo');
}

async function caminhosDoTopo(navegador, url) {
  for (const [onde, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', { ...devices['iPhone 13'] }]])
    for (const tema of esquemasDaRodada()) {
      const estado = { pendente: true };
      const { ctx, p, erros } = await comFilmes(navegador, url, { ...opcoes, colorScheme: tema }, estado);
      const nav = p.locator('.barra-topo nav.caminhos-do-topo');
      // o nome sem o número da Fila (hoje-colunas: a Conta logo depois de "Fila")
      const nomes = await nav.locator('a').evaluateAll((as) =>
        as.map((a) => {
          const nome = a.querySelector('.caminho-nome').cloneNode(true);
          nome.querySelectorAll('.caminho-conta').forEach((c) => c.remove());
          return nome.textContent;
        }),
      );
      // os Roteiros (#238), com as telas de todo mundo, logo antes da Pauta
      // #266: o rótulo curto ("Pauta"); o nome inteiro segue no aria-label
      assert.deepEqual(nomes.slice(0, 7), ['Hoje', 'Fila', 'Produções', 'Filmes', 'Campanhas', 'Roteiros', 'Pauta'], `${onde}: Hoje · Fila · Produções · Filmes · Campanhas · Roteiros · Pauta (#238, #266, #269)`);
      // #168: todos os caminhos, o da fila aberto e marcado; as telas de todo mundo (#238) por último, sem a bolinha
      // separadora (#335: só os caminhos, nada entre eles)
      // (no celular, os caminhos que a designer não usa levam o fora-do-celular, #269: a ordem é a mesma)
      const filhos = await nav.evaluate((n) => [...n.children].map((e) => (e.tagName === 'A' ? [e.classList[0], e.classList.contains('aberto') ? 'aberto' : ''].filter(Boolean).join(' ') : `• ${e.classList[0]}`)));
      assert.deepEqual(filhos.slice(0, 8), ['topo-hoje', 'topo-agenda aberto', 'topo-producoes', 'topo-filmes', 'topo-campanhas', 'topo-roteiros', 'topo-pauta'], `${onde}: os Roteiros e a Pauta por último, sem a bolinha`);
      assert.equal(await nav.locator(':scope > :not(a)').count(), 0, `${onde}: nada entre os caminhos (#335)`);
      assert.equal(await nav.locator('[aria-current="page"]').evaluate((a) => a.classList[0]), 'topo-agenda', `${onde}: o caminho da fila é o atual`);
      assert.equal(await p.locator('.barra-topo', { hasText: /de todo mundo/i }).count(), 0, `${onde}: sem o "De todo mundo"`);
      assert.equal(await nav.evaluate((n) => getComputedStyle(n).borderLeftWidth), '0px', `${onde}: sem a linha vertical`);
      // nada de unha: nenhum caminho com faixa na borda esquerda
      for (const a of await nav.locator('a').all()) {
        const borda = await a.evaluate((e) => { const c = getComputedStyle(e); return [c.borderLeftWidth, c.boxShadow]; });
        assert.deepEqual(borda, ['0px', 'none'], `${onde}: sem unha`);
      }
      // #305: no computador a 1440 px, os nomes cabem: todos à vista (o aberto com a cor e o rabisco); no celular, só os ícones
      const largura = (sel) => nav.locator(sel).evaluate((e) => e.getBoundingClientRect().width);
      if (onde === 'computador') {
        await p.waitForTimeout(700);
        assert.equal(await nav.getAttribute('data-nomes'), 'todos', `${onde}: cabem todos os nomes (#305)`);
        assert.ok((await largura('.topo-agenda')) > 60, `${onde}: o aberto com o nome ("Fila", #210)`);
        assert.ok(await nav.locator('.topo-agenda .caminho-nome').isVisible(), 'o nome do aberto');
        assert.ok((await nav.locator('.topo-producoes .caminho-nome').evaluate((e) => e.getBoundingClientRect().width)) > 40, `${onde}: o fechado também com o nome (#305)`);
      } else {
        assert.equal(await nav.locator('.topo-producoes .caminho-nome').isVisible(), false, `${onde}: só o ícone`);
        assert.equal(await nav.locator('.topo-agenda .caminho-nome').isVisible(), false, 'no celular, só o ícone, mesmo no aberto');
        assert.deepEqual(await nav.locator('.topo-agenda').evaluate((e) => [e.offsetWidth, e.offsetHeight]), [36, 44], 'no celular, 36 por 44 (#266): os ícones juntos, sem uma área de toque cobrir a do vizinho');
      }
      const bolinha = nav.locator('.topo-filmes .caminho-icone .caminho-aviso');
      const cor = () => bolinha.evaluate((e) => getComputedStyle(e).backgroundColor);
      const laranja = await p.evaluate(() => {
        const e = document.createElement('i');
        e.style.color = 'var(--ultra)';
        document.body.append(e);
        const c = getComputedStyle(e).color;
        e.remove();
        return c;
      });
      // a cor troca com uma transição curta: espera ela terminar
      await bolinha.waitFor();
      assert.equal(await cor(), laranja, `${onde}, ${tema}: com filme para revisar, a bolinha laranja no ícone dos Filmes`);
      assert.equal(await nav.locator('.topo-filmes').getAttribute('aria-label'), 'Filmes, com filme para revisar');
      if (onde === 'celular') {
        assert.equal(await nav.locator('.topo-filmes .caminho-nome').isVisible(), false, 'no celular, só o ícone');
        await semRolagemDeLado(p, 'caminhos no celular');
      }
      await capturar(p, `21-caminhos-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-revisar`);
      // a prévia toda enviada: na próxima pergunta (a página recarrega), a bolinha volta a ser neutra
      estado.pendente = false;
      await p.reload();
      // sem o aviso, no celular, os Filmes ficam no computador (#269: só os caminhos que a designer usa)
      await nav.locator('.topo-filmes').waitFor({ state: onde === 'celular' ? 'hidden' : 'visible' });
      await p.waitForTimeout(400);
      assert.equal(await nav.locator('.caminho-aviso').count(), 0, `${onde}, ${tema}: sem filme para revisar, sem o aviso`);
      assert.equal(await nav.locator('.topo-filmes').getAttribute('aria-label'), 'Filmes');
      // a dica com o nome: no foco (pelo teclado) e, no computador, no hover; no aberto, não (o nome já está ali)
      const dica = (sel) => nav.locator(sel).evaluate((e) => { const c = getComputedStyle(e, '::after'); return { texto: c.content, opacidade: c.opacity, mostra: c.display !== 'none' }; });
      await p.keyboard.press('Shift');
      await nav.locator('.topo-producoes').focus();
      await p.waitForTimeout(350);
      // #305: no computador, com o nome à vista, sem a dica (só com aviso); no celular, só o ícone, a dica no foco
      if (onde === 'computador') assert.equal((await dica('.topo-producoes')).mostra, false, `${onde}: sem a dica, o nome já está ali`);
      else assert.deepEqual(await dica('.topo-producoes'), { texto: '"Produções"', opacidade: '1', mostra: true }, `${onde}: a dica no foco`);
      assert.equal(await nav.locator('.topo-producoes').getAttribute('aria-label'), 'Produções');
      await capturar(p, `23-caminhos-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-dica`);
      await nav.locator('.topo-producoes').blur();
      if (onde === 'computador') {
        await nav.locator('.topo-pauta').hover();
        await p.waitForTimeout(650);
        assert.equal((await dica('.topo-pauta')).mostra, false, 'no hover, sem a dica: o nome à vista (#305)');
        assert.equal(await nav.locator('.topo-pauta').getAttribute('aria-label'), 'Pauta');
        // no aberto, sem a dica; com o número da Fila (hoje-colunas), a dica é a frase da fila
        if (await nav.locator('.topo-agenda .caminho-conta').count()) assert.match((await dica('.topo-agenda')).texto, /para revisar/, 'a Fila com o número: a frase na dica');
        else assert.equal((await dica('.topo-agenda')).mostra, false, 'no aberto, sem a dica');
        await p.mouse.move(0, 400);
      }
      await capturar(p, `22-caminhos-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-neutra`);
      // Filmes leva à aba Filmes (no celular, sem o aviso, ele fica no computador)
      if (onde === 'computador') {
        await nav.locator('.topo-filmes').click();
        await p.waitForFunction(() => location.hash === '#/filmes');
      }
      assert.deepEqual(erros, [], `${onde}, ${tema}: erros na página`);
      await ctx.close();
    }
  // sem movimento (#168): a largura troca de uma vez, e o nome só esmaece
  const { ctx, p } = await comFilmes(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, { pendente: false });
  await p.locator('.barra-topo .topo-agenda.aberto').waitFor();
  await p.waitForTimeout(300);
  const transicao = await p.locator('.barra-topo .topo-agenda .caminho-nome').evaluate((e) => { const c = getComputedStyle(e); return [c.transitionProperty, c.transitionDuration]; });
  assert.deepEqual(transicao, ['opacity', '0.3s'], 'sem movimento, o nome só esmaece');
  await ctx.close();
  console.log('ok: o topo da Designer é "Fila · Produções · Filmes · Pauta", todos os nomes no computador largo, porque cabem (#305), e só os ícones de 44 px no celular, a bolinha só antes da Pauta, o aviso no ícone dos Filmes e a dica no foco do celular');
}

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
  // quem já entrou no PROMeiro (o nome sai do e-mail); a Renata só entra no celular
  for (const email of [LIA, OUTRA, MARIANA, BRUNO, DAVI]) await fetch(`${s.api}/eu`, { headers: { 'cf-access-authenticated-user-email': email } });
  // o tour da revisão já visto: o convite não cobre a fila das áreas
  for (const email of [LIA, OUTRA, MARIANA, CAIO, DAVI]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
  // #203: o papel vem do PROMeiro. Cada pessoa, um papel (#326: o Redator não se mistura com o Editor): o Caio é
  // Redator e o Davi, Editor; a Mariana, ligada pelo "É" no meio do teste, ganha o de Redator logo depois
  const comoLia = (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  for (const [email, papel] of [[CAIO, 'redator'], [DAVI, 'editor']]) assert.equal((await comoLia('/configuracao/pessoas', { acao: 'papel', email, papel })).status, 200, `${email}: ${papel}`);
  await semearRoteiros(s.api);
  const navegador = await chromium.launch();
  try {
    await comoLia('/configuracao/pessoas', { acao: 'papel', email: MARIANA, papel: 'redator' });
    await trocarDeArea(navegador, s.url);
    await cicloNaLista(navegador, s.url, s.db);
    await tresExibicoes(navegador, s.url);
    await roteiroAberto(navegador, s.url, s.db);
    await umaAreaSo(navegador, s.url);
    await administradora(navegador, s.url);
    await soOsSeus(navegador, s.url);
    await administradoraNoCelular(navegador, s.url);
    await areasNoCelular(navegador, s.url);
    await caminhosDoTopo(navegador, s.url);
    await faixaDosEstados(navegador, s.url);
    assert.ok(pedidosAoTeable.every((x) => /^(GET|PATCH) /.test(x)), 'no Teable, só leitura e o e-mail');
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
