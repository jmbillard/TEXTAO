// Ponta a ponta dos cards de filme nas Produções (#239), rodado à parte do vitest: `npm run e2e:cards-de-filme`.
//
// Os cards de filme não entram na produção da arte do Teable: o PROMeiro lê a lista dos filmes no Trello de mentira e
// grava a Produção de cada card ativo. Aqui, dois cards da sessão Cinema Especial (fictícios): o criado pelo PROMeiro,
// com designer e PRODUZINDO, vai para a praça dele (SP), em Produzindo; o legado do FilmeBOT, sem designer, casado pelo
// nome com a exibição, vai para o bloco "Filmes · sem designer". O separador da sessão e o card com IGNORAR não
// aparecem. A Lia pega o card do filme pelo "Peguei": ela entra no card do Trello (o espelho), e o card vai para a
// praça. No computador, claro e escuro, e no celular; sem unha e sem rolar para o lado.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:cards-de-filme
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:cards-de-filme');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const DIA = 86_400_000;
const agora = Date.now();
const daqui = (n) => new Date(agora + n * DIA).toISOString();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
// o id do Trello começa pelos segundos de quando o card foi criado
const idDoCard = (n) => Math.floor((agora - 3 * DIA) / 1000).toString(16).padStart(8, '0') + String(n).padStart(16, '0');

const ESPACIAL = `CINEMA ESPECIAL ${dm(6)} - FILME ESPACIAL (2022) INÉDITO`;
const MAGO = `CINEMA ESPECIAL ${dm(10)} - DOUTOR MAGO NO MULTIVERSO (2022) INÉDITO`;
const artes = (n) => [{ name: 'ARTES', checkItems: ['TÍTULO', 'CARTÃO', 'HOJE', 'AMANHÃ', 'DOMINGO'].map((name, i) => ({ id: `item${n}-${i}`, name, state: 'incomplete' })) }];
const CARDS = [
  { id: idDoCard(1), name: 'CINEMA ESPECIAL', idList: 'listaFilmes', closed: false, due: null, dueComplete: false, labels: [], members: [], checklists: [], customFieldItems: [] },
  { id: idDoCard(2), name: ESPACIAL, idList: 'listaFilmes', closed: false, due: daqui(6), dueComplete: false, labels: [{ name: 'FILME' }, { name: 'PRODUZINDO' }], members: [{ id: 'membroCaio', fullName: 'Caio P.' }], checklists: artes(2), customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }] },
  { id: idDoCard(3), name: MAGO, idList: 'listaFilmes', closed: false, due: daqui(10), dueComplete: false, labels: [{ name: 'FILME' }], members: [], checklists: artes(3), customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }] },
  { id: idDoCard(4), name: `SUPERCINE ${dm(7)} - FILME QUALQUER`, idList: 'listaFilmes', closed: false, due: null, dueComplete: false, labels: [{ name: 'IGNORAR' }], members: [], checklists: [], customFieldItems: [] },
];
const reg = (id, fields) => ({ id, fields });
const REGISTROS = {
  ARTE_producao: [],
  exibicoes: [
    reg('recExibE2e1', { card_ID: idDoCard(2), exibicao: ESPACIAL, sessao: [{ id: 'recSessaoE2e', title: 'Cinema Especial' }], data_de_exibicao: daqui(6), filme: [{ id: 'recFilmeEspacialE2e', title: 'Filme Espacial (2022)' }] }),
    // o legado: a exibição sem o card
    reg('recExibE2e2', { card_ID: '', exibicao: '', sessao: [{ id: 'recSessaoE2e', title: 'Cinema Especial' }], data_de_exibicao: daqui(10), filme: [{ id: 'recFilmeMagoE2e', title: 'Doutor Mago no Multiverso (2022)' }] }),
  ],
  filmes: [],
  designers: [
    reg('recDesignerLiaE2e', { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' }),
    reg('recDesignerCaioE2e', { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' }),
  ],
};

const coluna = (p, praca, k) => p.locator(`.prod-bloco[data-praca="${praca}"] .prod-coluna[data-coluna="${k}"]`);
const claquetes = (p, praca, k) => coluna(p, praca, k).locator('.prod-claquete').evaluateAll((es) => es.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const cardDe = (p, texto) => p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: texto }) });
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
const semUnha = (p) =>
  p.locator('.prod-card').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && !/inset/.test(getComputedStyle(e).boxShadow)));

async function abrir(navegador, url, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/designer/producoes`);
  return { ctx, p, erros };
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', exibicoes: 'exibicoes_e2e', filmes: 'filmes_e2e', designers: 'designers_e2e' }, { registros: REGISTROS });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello de mentira: a lista dos filmes e os cards pelo id; as escritas mudam os cards e ficam anotadas
  const escritas = [];
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const url = new URL(u);
    const caminho = url.pathname.replace(/^\/1/, '');
    const doId = (id) => CARDS.find((c) => c.id === id);
    if (metodo === 'GET' && caminho === '/lists/listaFilmes/cards') return Response.json(structuredClone(CARDS.filter((c) => c.idList === 'listaFilmes' && !c.closed)));
    if (metodo === 'GET' && caminho === '/batch') return Response.json(url.searchParams.get('urls').split(',').map((x) => ({ 200: structuredClone(doId(/\/cards\/([0-9a-f]{24})/.exec(x)?.[1])) })));
    const doCheck = /^\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json(doId(doCheck[1])?.checklists ?? []);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(caminho)) return Response.json(structuredClone(doId(caminho.slice(7)) ?? {}));
    if (metodo === 'GET') throw new Error(`o teste não sai para a rede: ${u}`);
    escritas.push(`${metodo} ${caminho}`);
    const membro = /^\/cards\/([^/]+)\/idMembers$/.exec(caminho);
    if (membro && metodo === 'POST') doId(membro[1]).members.push({ id: url.searchParams.get('value'), fullName: '' });
    return Response.json({});
  };
  const env = { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e', exibicoes: 'exibicoes_e2e', filmes: 'filmes_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_LISTA_FILMES: 'listaFilmes', TRELLO_CAMPO_PRACA: 'campoPraca', TRELLO_PRACAS: 'SP=opcaoSP,RJ=opcaoRJ', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello: { env, consultar: teable.consultar, buscar }, cadastros: (e) => criarCadastros(e, { buscar: teable }), env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_PRACAS: env.TRELLO_PRACAS, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' } });
  await s.app.pessoasProntas;
  await s.app.cardsDeFilmeProntos;
  const lidos = await s.app.lerOsCardsDeFilme();
  assert.ok(lidos, 'os cards de filme foram lidos');
  await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false } }) });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const tema of ['light', 'dark']) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
      // #282: os cards de filme no bloco dos Filmes (a praça sem opção no Trello), com ou sem designer
      await p.locator('.prod-bloco[data-praca="FILMES"]').waitFor();
      const filmes = p.locator('.prod-bloco.recolhido[data-praca="FILMES"]');
      if (await filmes.count()) await filmes.click();
      await p.locator('.prod-bloco[data-praca="FILMES"]:not(.recolhido)').waitFor();
      await cardDe(p, 'FILME ESPACIAL').waitFor();
      // o card de filme com designer em produção: nos Filmes, em Produzindo, uma vez só (não na praça do campo)
      assert.deepEqual(await claquetes(p, 'FILMES', 'produzindo'), [ESPACIAL]);
      assert.deepEqual(await claquetes(p, 'SP', 'produzindo'), []);
      assert.equal(await cardDe(p, 'FILME ESPACIAL').count(), 1);
      assert.match(await cardDe(p, 'FILME ESPACIAL').innerText(), /Caio Prates/);
      // o legado sem designer: também nos Filmes, na Entrada
      assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), [MAGO]);
      // o separador e o IGNORAR não aparecem
      assert.equal(await cardDe(p, 'SUPERCINE').count(), 0);
      assert.equal(await p.locator('.prod-claquete').evaluateAll((es) => es.filter((e) => e.textContent.trim() === 'CINEMA ESPECIAL').length), 0);
      assert.ok(await semUnha(p), 'nada de unha');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sem rolar para o lado');
      await capturar(p, `01-cards-de-filme-${nome}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    // a Lia pega o filme sem designer: entra no card do Trello, e o card fica nos Filmes (#282: o Peguei não o leva
    // para a praça), em Produzindo
    {
      const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light' });
      await p.locator('.prod-bloco[data-praca="FILMES"]').waitFor();
      const filmes = p.locator('.prod-bloco.recolhido[data-praca="FILMES"]');
      if (await filmes.count()) await filmes.click();
      await cardDe(p, 'FILME ESPACIAL').waitFor();
      await cardDe(p, 'DOUTOR MAGO').getByRole('button', { name: /Peguei/ }).click();
      await coluna(p, 'FILMES', 'produzindo').locator('.prod-claquete', { hasText: 'DOUTOR MAGO' }).waitFor();
      assert.ok(escritas.includes(`POST /cards/${idDoCard(3)}/idMembers`), 'a Lia entrou no card do Trello');
      // a próxima leitura do Trello não desfaz
      await s.app.lerOsCardsDeFilme();
      await p.reload();
      await p.locator('.prod-bloco[data-praca="FILMES"]').waitFor();
      if (await filmes.count()) await filmes.click();
      await coluna(p, 'FILMES', 'produzindo').locator('.prod-claquete', { hasText: 'DOUTOR MAGO' }).waitFor();
      assert.match(await cardDe(p, 'DOUTOR MAGO').innerText(), /Lia Moraes/);
      await capturar(p, '02-cards-de-filme-pegou');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    // no celular
    {
      const { ctx, p, erros } = await abrir(navegador, s.url, { ...devices['iPhone 13'], colorScheme: 'dark' });
      await cardDe(p, 'FILME ESPACIAL').waitFor();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no celular, sem rolar para o lado');
      await capturar(p, '03-cards-de-filme-celular');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: #239, #282: os cards de filme do Trello nas Produções (todos no bloco dos Filmes, com ou sem designer, o separador e o IGNORAR de fora, o "Peguei" espelhado no card), claro e escuro, no computador e no celular');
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
