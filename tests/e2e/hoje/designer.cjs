// Ponta a ponta do Hoje, a tela inicial (#269), rodado à parte do vitest: `PARTE=designer npm run e2e:hoje` (a parte `designer` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias: a Lia (Designer), com um card dela (Cozinha de Vó) e dois que chegaram sem designer.
// Confere, no navegador:
// 1. a Lia abre o PROMeiro e cai no Hoje: o "Hoje" é o primeiro caminho do topo, marcado; os links antigos (a Fila em
//    #/designer, as Produções) continuam, e o logo leva de volta ao Hoje;
// 2. Meus cards e Chegou: o Produzir leva o card do Chegou para os Meus cards (a vaga fecha num e abre no outro), com a
//    caixinha do desfazer; o desfazer devolve;
// 3. marcar a arte pelo Hoje (fica marcada ao recarregar) e copiar a saída da arte;
// 4. o Entregue: com arte faltando, entrega sem aviso (#382: Entregue vale como pronto) e tira o card dos Meus cards; o
//    desfazer devolve;
// 5. o clique no card abre o card aberto universal das Produções;
// 6. a busca na lupa do topo, no lugar de todas;
// 7. as checagens do coerencia.cjs (nada de check verde, nem risco reto, nem letra à mão, nem barra sobre canto
//    arredondado) e nada vaza da página, no Clássico claro (os 5 estilos, no claro e no escuro, rodam na volta do
//    `e2e:temas` no modo visual, pelo `estilos.cjs`);
// 8. o celular: o topo só com os caminhos da designer, sem rolar de lado; os Avisos primeiro e os blocos um embaixo
//    do outro;
// 9. os Avisos (#270): a alteração pedida e a menção chegam (a menção ao vivo, abrindo a vaga), com quem, quando e o
//    card; o aviso fica mesmo com o card na tela e depois de a conversa ser vista; o clique leva ao card (a menção, com a
//    conversa aberta); o × tira com a caixinha do desfazer, o desfazer devolve, e o tirado continua fora ao recarregar;
//    sem avisos, o bloco fecha a vaga e, no celular, some.
// 10. a marca "mudou" (#271): o card que outra pessoa mudou depois da última vez que a Lia o abriu ganha a etiqueta
//    (a mesma do "novo"), que continua ao recarregar; abrir o card (pela claquete ou pelo aviso) a tira, e ela não volta
//    ao recarregar; as checagens de coerência com a marca, nos 5 estilos, no claro e no escuro, e no celular.
// 11. todo bloco recolhe (#333): a cabeça (o mouse) e a seta (Enter e espaço, com o aria-expanded) recolhem e abrem;
//    recolhido, fica a cabeça com a contagem; a escolha fica lembrada ao recarregar, por pessoa neste navegador; a
//    busca abre todos e mostra o que achou; as checagens de coerência com os blocos recolhidos, no computador e no
//    celular, no claro e no escuro.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=designer npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas do Hoje (densidade 2): o computador e o celular, claro e escuro, no Clássico, e
// uma por estilo no computador claro; e o topo do celular. As do "mudou" (#271) saem com o nome `mudou-…`.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { checksVerdes, letraAMao, lugarDaLupa, movimentoDaVaga, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, vagaSemSalto } = require('../coerencia.cjs');
const { variantes } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=designer npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const DORA = 'dora.lima@exemplo.com';

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const ARTE = [
  linha('recH1', { card_ID: card(1), claquete: `Show da Noite ${dm(1)} SP`, artes: 'HOJE | AMANHÃ', data_entrada: ha(1) }),
  linha('recH2', { card_ID: card(2), claquete: `Cozinha de Vó ${dm(0)} SP`, artes: 'HOJE | AMANHÃ | DOMINGO', status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', data_entrada: ha(2) }),
  linha('recH3', { card_ID: card(3), claquete: `Novela Sinfonia ${dm(1)} (AH)`, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(2) }),
  linha('recH4', { card_ID: card(4), claquete: `Rio Verão ${dm(3)} SP`, artes: 'VINHETA', data_entrada: ha(0.2) }),
];
const DESIGNERS = [
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, designer_ID: 'membroDora', status: 'ativo' } },
];
const SAIDA = '\\\\arte-ficticia\\PROMO\\OUTPUT\\COZINHA DE VO';
const ATRACOES = [
  { id: 'recAtr1', fields: { atracao: 'Show da Noite', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\SHOW DA NOITE' } },
  { id: 'recAtr2', fields: { atracao: 'Cozinha de Vó', categoria: 'Variedades', output_win: SAIDA } },
];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: ATRACOES, EDICAO_producao: [], redatores: [], KEY_redatores: [], editores: [], KEY_editores: [] };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const checklists = new Map();
  let nItem = 0;
  const itensDe = (id) => {
    if (!checklists.has(id)) checklists.set(id, String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name) => ({ id: `item${++nItem}`, name, state: 'incomplete' })));
    return checklists.get(id);
  };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCheck = /^\/1\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json([{ id: `lista-${doCheck[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCheck[1]) }]);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    const doCardSo = /^\/1\/cards\/([0-9a-f]{24})$/.exec(caminho);
    if (doCardSo && metodo === 'GET') return Response.json({ id: doCardSo[1], closed: false, checklists: [{ id: `lista-${doCardSo[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCardSo[1]) }] });
    const doItem = /^\/1\/cards\/([^/]+)\/checkItem\/([^/]+)$/.exec(caminho);
    if (doItem && metodo === 'PUT') {
      const item = itensDe(doItem[1]).find((i) => i.id === doItem[2]);
      if (item) item.state = new URL(u).searchParams.get('state') ?? item.state;
      return Response.json(item ?? {});
    }
    if (metodo === 'GET' && /^\/1\/boards\/quadroH/.test(caminho)) return Response.json(caminho.endsWith('quadroH') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroH' }, consultar: teable.consultar, buscar };
  const envCad = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_REDATORES: 'tblFalso_bseFalso_redatores', TEABLE_KEY_REDATORES: 'tblFalso_bseFalso_KEY_redatores', TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: criarCadastros(envCad, { buscar: teable }), env: { ...envCad, ...listas, TRELLO_QUADRO: 'quadroH', PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  for (const e of [CHEFE, LIA, DORA]) await fetch(`${s.api}/eu`, { headers: h(e) });
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(LIA) });
  for (const [email, nome] of [[LIA, 'Lia Moraes'], [DORA, 'Dora Lima']]) {
    const papel = await fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: h(CHEFE), body: JSON.stringify({ acao: 'papel', email, nome, papel: 'designer' }) });
    assert.equal(papel.status, 200);
  }
  // a carga das Produções depois das pessoas e dos papéis, como antes: começar do zero (#375: o recarregar só roda
  // com o PROMeiro vazio; a carga da subida veio antes deles)
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: h(CHEFE) })).status, 200, 'a carga das Produções');
  // o prazo da Cozinha de Vó: hoje, às 23h de São Paulo (o resumo conta "1 com prazo hoje")
  const cozinha = s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Cozinha de Vó%').id;
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  s.db.prepare('UPDATE producoes SET prazo_em = ? WHERE id = ?').run(new Date(`${hojeSP}T23:00:00-03:00`).toISOString(), cozinha);
  // a atração ligada no card (o vocabulário do Teable de mentira não tem as keys): é dela a pasta de saída
  for (const nome of ['Cozinha de Vó', 'Show da Noite']) s.db.prepare('UPDATE producoes SET atracao = ? WHERE claquete LIKE ?').run(nome, `${nome}%`);
  // dois roteiros na fila, esperando a revisão (o bloco da Fila)
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] };
  for (const [i, nome] of ['CHAMADA_FICTICIA', 'TEASER_FICTICIO'].entries()) {
    const id = `roteiro-hoje-${i}`;
    const quando = ha(0.3 + i * 0.1);
    const dia = new Date(agora + 2 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const meta = { claquete: `${nome}_${dm(2)}`, titulo: nome, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: dia, capitulo: null, edicao: '', praca: 'SP', redator: '', editor: '', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', revisar: ['redator'] };
    const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: h(CHEFE), body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: quando, atualizadoEm: quando, publico: true }, nArtes: 1 }) });
    assert.ok(r.ok, `o roteiro ${id} na fila: ${r.status}`);
  }
  return s;
}

async function abrir(b, s, { hash = '#/', celular = false, modo = 'claro' } = {}) {
  const ctx = await b.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(s.url).origin }).catch(() => {});
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 15000 });
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));
async function capturar(p, nome, inteira = true) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await quieta(p);
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
}
const noBloco = (p, bloco) => p.locator(`.hoje-bloco[data-bloco="${bloco}"] .prod-card`);
const claquetes = (p, bloco) => noBloco(p, bloco).evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
/** O seletor do card do bloco, pelo começo da claquete (o `data-producao` dele). */
const doCard = async (p, bloco, inicio) => {
  const id = await p.locator(`.hoje-bloco[data-bloco="${bloco}"] .prod-card`).evaluateAll((cs, inicio) => cs.find((c) => c.querySelector('.prod-claquete')?.textContent?.trim().startsWith(inicio))?.dataset.producao, inicio);
  assert.ok(id, `${inicio} em ${bloco}`);
  return `.hoje-bloco[data-bloco="${bloco}"] .prod-card[data-producao="${id}"]`;
};
const vazaDeLado = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
async function coerente(p, onde) {
  await quieta(p);
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de check verde`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  assert.equal(await vazaDeLado(p), false, `${onde}: nada vaza para o lado`);
  const regras = [
    { onde: 'a mesa', filhos: '.hoje-mesa' },
    // o bloco recolhido (#333) guarda os itens dobrados dentro dele: só os blocos abertos
    { onde: 'o bloco', itens: '.prod-card', bloco: '.hoje-bloco:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
    { onde: 'as artes', itens: '.pa-arte.chip', bloco: '.prod-card.item' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

const comoDe = (s) => (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });

/** Os estilos do Hoje da Lia: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, completa) =>
  percorrerOsEstilos({
    completa,
    como: comoDe(s),
    email: LIA,
    abrir: async (modo) => {
      const o = await abrir(b, s, { modo });
      await noBloco(o.p, 'meus').first().waitFor();
      await o.p.waitForTimeout(300);
      return o;
    },
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje no ${estilo} ${tema}`);
      if (estilo === 'classico' && tema === 'escuro') await capturar(p, 'hoje-designer-computador-escuro');
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-designer-computador-claro-${estilo}`);
    },
  });

/** O mesmo com a marca "mudou" (#271) no card da Lia, que a Dora acaba de marcar. */
const estilosDaMarca = (b, s, completa) =>
  percorrerOsEstilos({
    completa,
    como: comoDe(s),
    email: LIA,
    abrir: async (modo) => {
      const o = await abrir(b, s, { modo });
      await o.p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').waitFor();
      return o;
    },
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje com a marca no ${estilo} ${tema}`);
      if (estilo === 'classico' && tema === 'escuro') await capturar(p, 'mudou-computador-escuro');
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `mudou-computador-claro-${estilo}`);
    },
  });

/** A Lia abre o card da Cozinha e fecha: a "última vez que ela o abriu", a partir da qual o que a Dora muda ganha a marca. */
async function abrirACozinha(b, s) {
  const { ctx, p } = await abrir(b, s);
  await noBloco(p, 'meus').first().waitFor();
  await p.locator('.hoje-bloco[data-bloco="meus"] .prod-card .prod-atracao').first().click();
  await p.locator('[role="dialog"] .cu-cabeca').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
  await p.waitForTimeout(600);
  await ctx.close();
}

/** A Dora marca uma arte da Cozinha: o card da Lia ganha a marca "mudou". */
async function marcarParaALia(s) {
  const cozinhaId = s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Cozinha de Vó%').id;
  await new Promise((ok) => setTimeout(ok, 20));
  assert.equal((await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: cozinhaId, arte: 'DOMINGO', acao: 'marcar' }) })).status, 200);
}

async function rodar({ soOsEstilos = false } = {}) {
  const s = await montar();
  const b = await chromium.launch();
  try {
    if (soOsEstilos) {
      await estilos(b, s, true);
      await abrirACozinha(b, s);
      await marcarParaALia(s);
      await estilosDaMarca(b, s, true);
      return;
    }
    /* ---------- 1. a entrada, o topo e os links antigos ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await p.locator('.hoje-mesa').waitFor();
      await noBloco(p, 'meus').first().waitFor();
      assert.equal(await p.locator('.caminhos-do-topo > a').first().getAttribute('aria-label'), 'Hoje', 'o Hoje é o primeiro caminho');
      assert.equal(await p.locator('.caminhos-do-topo > a[aria-current="page"]').getAttribute('aria-label'), 'Hoje', 'marcado no Hoje');
      assert.match(await p.locator('.hoje-cabeca h1').innerText(), /^Hoje/);
      ok('a designer abre o PROMeiro e cai no Hoje, com o "Hoje" primeiro no topo e marcado');
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      assert.equal(await p.locator('.hoje-mesa').count(), 0);
      await p.goto(`${s.url}#/designer/producoes`);
      await p.locator('.prod-pagina').waitFor();
      ok('os links antigos continuam: a Fila (#/designer) e as Produções');
      await p.locator('.barra-topo .marca-hoje').click();
      await p.locator('.hoje-mesa').waitFor();
      assert.equal(new URL(p.url()).hash, '#/');
      ok('o logo leva ao Hoje');
      assert.deepEqual(await claquetes(p, 'meus'), [`Cozinha de Vó ${dm(0)} SP`]);
      assert.deepEqual((await claquetes(p, 'chegou')).sort(), [`Rio Verão ${dm(3)} SP`, `Show da Noite ${dm(1)} SP`].sort());
      assert.match(await p.locator('.hoje-resumo').innerText(), /1 card seu.*1 com prazo hoje/s);
      assert.match(await p.locator('.hoje-bloco[data-bloco="fila"]').innerText(), /2 roteiros para revisar · o mais antigo chegou /);
      assert.equal(await p.locator('.hoje-avisos').evaluate((e) => getComputedStyle(e).display), 'none', 'sem avisos, a coluna não ocupa lugar (#270)');
      assert.equal(await p.locator('.prod-mudou').count(), 0, 'o card que a Lia nunca abriu não tem a marca "mudou" (#271)');
      ok('Meus cards com o card da Lia, Chegou com os dois sem designer, o resumo e a Fila');
      assert.deepEqual(await lugarDaLupa(p).then((l) => (l.ok ? [] : [l.motivo])), [], 'a lupa no lugar de todas');
      await coerente(p, 'o Hoje');
      ok('as checagens do coerencia.cjs no Hoje');
      await p.locator('.hoje-bloco[data-bloco="fila"]').getByRole('button', { name: 'Revisar' }).click();
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      ok('o Revisar da Fila leva à Fila');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 9a. os Avisos chegam (#270) ---------- */
    const cozinhaId = s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Cozinha de Vó%').id;
    {
      // a Dora pede uma alteração no card da Lia (antes de a Lia abrir) e, com o Hoje aberto, cita a Lia na conversa
      const alt = await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: cozinhaId, arte: 'trocar 21h por 22h na arte HOJE', acao: 'incluir', alteracao: true }) });
      assert.equal(alt.status, 200);
      const { ctx, p, erros } = await abrir(b, s);
      const avisos = '.hoje-bloco[data-bloco="avisos"]';
      await p.locator(`${avisos} .hoje-aviso[data-tipo="alteracao"]`).waitFor();
      await quieta(p);
      const medida = await movimentoDaVaga(p, {
        item: `${avisos} .hoje-aviso[data-tipo="mencao"]`,
        vizinho: `${avisos} .hoje-aviso[data-tipo="alteracao"]`,
        acao: async () => assert.equal((await fetch(`${s.api}/producoes/${cozinhaId}/conversa`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ texto: '@Lia o bloco 2 entra antes do intervalo?' }) })).status, 201),
        ms: 2500,
      });
      assert.deepEqual(vagaSemSalto(medida), [], 'a menção chega ao vivo, abrindo a vaga');
      const textos = await p.locator(`${avisos} .hoje-aviso`).evaluateAll((as) => as.map((a) => a.innerText.replace(/\s+/g, ' ').trim()));
      assert.equal(textos.length, 2);
      assert.match(textos[0], /^DL Dora Lima citou você · \d{1,2}h\d{0,2} “@Lia o bloco 2 entra antes do intervalo\?” Cozinha de Vó/);
      assert.match(textos[1], /^DL Dora Lima pediu uma alteração · \d{1,2}h\d{0,2} “TROCAR 21H POR 22H NA ARTE HOJE” Cozinha de Vó/);
      assert.match(await p.locator(`${avisos} .prod-conta`).innerText(), /2/);
      ok('a alteração pedida e a menção (ao vivo, abrindo a vaga) chegam como aviso, com quem, quando e o card');
      await coerente(p, 'o Hoje com avisos');
      await capturar(p, 'hoje-designer-computador-claro');
      // o clique na menção leva ao card, com a conversa aberta; o aviso fica (o card está na tela e a conversa foi vista)
      await p.locator(`${avisos} .hoje-aviso[data-tipo="mencao"] .hoje-aviso-abre`).click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      assert.match(await p.locator('[role="dialog"]').innerText(), /Cozinha de Vó/);
      await p.locator('.conversa-do-card').waitFor();
      ok('o clique na menção leva ao card, com a conversa aberta');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.reload();
      await p.locator(`${avisos} .hoje-aviso`).nth(1).waitFor();
      assert.equal(await p.locator(`${avisos} .hoje-aviso`).count(), 2);
      assert.equal(await noBloco(p, 'meus').count(), 1, 'o card dos avisos está na tela, nos Meus cards');
      ok('o aviso fica mesmo com o card na tela e a conversa vista');
      await p.locator(`${avisos} .hoje-aviso[data-tipo="alteracao"] .hoje-aviso-abre`).click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      assert.match(await p.locator('[role="dialog"]').innerText(), /Cozinha de Vó/);
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      ok('o clique na alteração leva ao card');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 2. o Produzir no Chegou, com as Vagas e o desfazer ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'chegou').first().waitFor();
      const show = await doCard(p, 'chegou', 'Show da Noite');
      const medida = await movimentoDaVaga(p, { item: show, vizinho: '.hoje-bloco[data-bloco="chegou"] .vaga-y:last-child', acao: () => p.locator(show).getByRole('button', { name: 'Produzir' }).click() });
      assert.deepEqual(vagaSemSalto(medida), [], 'a vaga do Chegou fecha aos poucos');
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-bloco[data-bloco="meus"] .prod-claquete')].some((e) => e.textContent.includes('Show da Noite')));
      assert.match(await p.locator('.desfazer').innerText(), /Produzindo Show da Noite/);
      ok('o Produzir leva o card do Chegou aos Meus cards (a vaga fecha num e abre no outro), com a caixinha do desfazer');
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-bloco[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Show da Noite')));
      await p.waitForTimeout(400);
      assert.deepEqual(await claquetes(p, 'meus'), [`Cozinha de Vó ${dm(0)} SP`]);
      ok('o desfazer devolve o card ao Chegou');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3. marcar a arte e copiar a saída ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      const cozinha = p.locator('.hoje-bloco[data-bloco="meus"] .prod-card').first();
      await cozinha.locator('.pa-arte.chip').first().waitFor();
      assert.deepEqual(await cozinha.locator('.pa-arte.chip').evaluateAll((as) => as.map((a) => a.dataset.arte)), ['HOJE', 'AMANHÃ', 'DOMINGO', 'ALTERAÇÃO: TROCAR 21H POR 22H NA ARTE HOJE'], 'as artes e a alteração pedida pela Dora (#270)');
      await cozinha.locator('.pa-arte.chip[data-arte="HOJE"] .arte-linha').click();
      await p.waitForFunction(() => document.querySelector('.hoje-bloco[data-bloco="meus"] .pa-arte.chip[data-arte="HOJE"]')?.classList.contains('marcada'));
      // a marca vale no servidor: ao recarregar, a arte continua marcada (e o card aberto não abriu)
      assert.equal(await p.locator('[role="dialog"]').count(), 0, 'marcar a arte não abre o card');
      await p.waitForTimeout(600);
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="meus"] .pa-arte.chip[data-arte="HOJE"].marcada').waitFor();
      ok('marcar a arte pelo Hoje (riscada, e continua marcada ao recarregar)');
      await p.locator('.hoje-bloco[data-bloco="meus"] .copiar-caminho-icone').click();
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), SAIDA);
      ok('copiar a saída da arte copia o caminho da pasta de saída');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3b. as Artes do card no Hoje (#481): a recusa volta atrás e o card aberto divide a lista ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      const chip = (arte) => `.hoje-bloco[data-bloco="meus"] .pa-arte.chip[data-arte="${arte}"]`;
      const marcada = (sel) => p.evaluate((x) => !!document.querySelector(x)?.classList.contains('marcada'), sel);
      await p.locator(chip('AMANHÃ')).waitFor();
      // a recusa: a arte volta a desmarcada, com o aviso pronto
      await p.route('**/api/producoes/arte', (r) => r.fulfill({ status: 409, json: { erro: 'o Trello caiu.' } }));
      await p.locator(`${chip('AMANHÃ')} .arte-linha`).click();
      await p.locator('.prod-recusa', { hasText: 'Não marcou a arte: o Trello caiu.' }).waitFor();
      assert.equal(await marcada(chip('AMANHÃ')), false, 'a recusa volta a arte ao que era');
      await p.unroute('**/api/producoes/arte');
      ok('a recusa do marcar pelo Hoje volta a arte ao que era, com o aviso "Não marcou a arte: …"');
      // o que se marca no Hoje está no card aberto; o que se marca no card aberto aparece no Hoje, atrás dele, na hora
      await p.locator(`${chip('AMANHÃ')} .arte-linha`).click();
      await p.waitForFunction((x) => document.querySelector(x)?.classList.contains('marcada'), chip('AMANHÃ'));
      await p.locator('.hoje-bloco[data-bloco="meus"] .prod-card').first().locator('.prod-atracao').click();
      const dialogo = p.locator('[role="dialog"]');
      await dialogo.locator('li.pa-arte.marcada[data-arte="AMANHÃ"]').waitFor();
      await capturar(p, 'hoje-481-card-aberto-designer-computador-claro', false);
      if (CAPTURAS) {
        const cel = await abrir(b, s, { celular: true });
        await cel.p.locator(chip('AMANHÃ')).first().waitFor();
        await cel.p.locator('.hoje-bloco[data-bloco="meus"] .prod-card').first().locator('.prod-atracao').click();
        await cel.p.locator('[role="dialog"] li.pa-arte.marcada[data-arte="AMANHÃ"]').waitFor();
        await capturar(cel.p, 'hoje-481-card-aberto-designer-celular-claro', false);
        await cel.ctx.close();
      }
      await dialogo.locator('li.pa-arte[data-arte="DOMINGO"] [aria-pressed]').first().click();
      await p.waitForFunction((x) => document.querySelector(x)?.classList.contains('marcada'), chip('DOMINGO'));
      ok('o card aberto do Hoje divide as artes com o item: o marcado de um aparece no outro');
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
      // volta como estava, para as partes de baixo
      for (const arte of ['AMANHÃ', 'DOMINGO']) {
        await p.locator(`${chip(arte)} .arte-linha`).click();
        await p.waitForFunction((x) => !document.querySelector(x)?.classList.contains('marcada'), chip(arte));
      }
      await p.waitForTimeout(600);
      await p.reload();
      await p.locator(chip('DOMINGO')).waitFor();
      assert.equal(await marcada(chip('AMANHÃ')) || (await marcada(chip('DOMINGO'))), false, 'desmarcadas no servidor');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. o Entregue, sem aviso de arte faltando (#382), e o desfazer ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      const cozinha = await doCard(p, 'meus', 'Cozinha de Vó');
      assert.equal(await p.locator(cozinha).locator('.prod-mudar.voltar').count(), 0, 'no Hoje, o card seu só se entrega');
      // #382: com arte faltando, entrega sem aviso: Entregue vale como pronto
      assert.ok((await p.locator(cozinha).locator('.hoje-artes .pa-arte:not(.marcada)').count()) > 0, 'com arte faltando');
      const medida = await movimentoDaVaga(p, { item: cozinha, acao: () => p.locator(cozinha).locator('.prod-mudar.entregar').click(), ms: 1200 });
      assert.deepEqual(vagaSemSalto(medida), [], 'a vaga dos Meus cards fecha aos poucos');
      assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
      await p.locator('.desfazer').waitFor();
      assert.match(await p.locator('.desfazer').innerText(), /foi entregue/);
      assert.deepEqual(await claquetes(p, 'meus'), []);
      await capturar(p, 'hoje-382-entregue-sem-aviso');
      ok('o Entregar com arte faltando entrega sem aviso (#382) e tira o card dos Meus cards, com a caixinha do desfazer');
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-bloco[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Cozinha de Vó')));
      ok('o desfazer devolve o card aos Meus cards');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 5. o card aberto e 6. a busca ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      const cozinha = p.locator('.hoje-bloco[data-bloco="meus"] .prod-card').first();
      await cozinha.waitFor();
      await cozinha.locator('.prod-atracao').click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      assert.match(await p.locator('[role="dialog"]').innerText(), /Cozinha de Vó/);
      ok('o clique no card abre o card aberto universal das Produções');
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.keyboard.press('/');
      await p.keyboard.type('rio');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-bloco[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-card').length === 1);
      await p.waitForTimeout(400);
      assert.deepEqual(await claquetes(p, 'chegou'), [`Rio Verão ${dm(3)} SP`]);
      // (o vazio dos Meus cards entra pela vaga, no tempo dele: sob carga, os 400 ms de cima às vezes não bastavam)
      await p.locator('.hoje-bloco[data-bloco="meus"]', { hasText: 'nada com “rio”' }).waitFor({ timeout: 10_000 });
      assert.match(await p.locator('.hoje-bloco[data-bloco="meus"]').innerText(), /nada com “rio”/);
      ok('a busca na lupa do topo filtra os blocos');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 7. os 5 estilos, no claro e no escuro ---------- */
    await estilos(b, s, false);
    ok('o Clássico claro: as checagens de coerência e nada vaza');

    /* ---------- 8. o celular ---------- */
    for (const { tema: modo } of variantes({ temas: ['claro', 'escuro'], aparelhos: ['celular'] })) {
      const { ctx, p, erros } = await abrir(b, s, { celular: true, modo });
      await noBloco(p, 'meus').first().waitFor();
      await capturar(p, `hoje-designer-celular-${modo}`);
      if (CAPTURAS && modo === 'claro') {
        mkdirSync(CAPTURAS, { recursive: true });
        await p.locator('.barra-topo').screenshot({ path: join(CAPTURAS, 'topo-celular-designer.png') });
      }
      const caminhos = await p.locator('.caminhos-do-topo > a').evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().width > 0).map((a) => a.getAttribute('aria-label')));
      assert.deepEqual(caminhos, ['Hoje', 'Fila', 'Produções'], 'no celular, só os caminhos da designer');
      const topo = await p.evaluate(() => {
        const nav = document.querySelector('.barra-topo .caminhos-do-topo');
        const perfil = document.querySelector('.barra-topo .perfil').getBoundingClientRect();
        return { rola: nav.scrollWidth > nav.clientWidth + 1, perfil: perfil.right <= innerWidth };
      });
      assert.deepEqual(topo, { rola: false, perfil: true }, 'o topo cabe sem rolar de lado');
      const ordem = await p.locator('.hoje-bloco').evaluateAll((bs) => bs.map((b) => [b.dataset.bloco, Math.round(b.getBoundingClientRect().top)]));
      assert.deepEqual(ordem.map(([b]) => b), ['avisos', 'meus', 'chegou', 'fila']);
      assert.ok(ordem.every(([, y], i) => i === 0 || y > ordem[i - 1][1]), 'um embaixo do outro');
      await coerente(p, `o Hoje no celular ${modo}`);
      ok(`no celular (${modo}), o topo enxuto sem rolar de lado, os Avisos primeiro e os blocos um embaixo do outro`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 9b. o × dos Avisos, com o desfazer, lembrado ao recarregar ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      const avisos = '.hoje-bloco[data-bloco="avisos"]';
      const alteracao = `${avisos} .hoje-aviso[data-tipo="alteracao"]`;
      await p.locator(alteracao).waitFor();
      await quieta(p);
      const medida = await movimentoDaVaga(p, { item: alteracao, acao: () => p.locator(`${alteracao} .hoje-aviso-tirar`).click() });
      assert.deepEqual(vagaSemSalto(medida), [], 'o × fecha a vaga do aviso');
      assert.match(await p.locator('.desfazer').innerText(), /Você tirou o aviso de Dora Lima/);
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await p.locator(`${alteracao}`).waitFor();
      ok('o × tira o aviso (a vaga fecha), com a caixinha do desfazer; o desfazer devolve');
      await p.locator(`${alteracao} .hoje-aviso-tirar`).click();
      await p.locator('.desfazer').waitFor();
      await p.locator('.desfazer .desfazer-fechar').click();
      await p.waitForTimeout(400);
      await p.reload();
      await p.locator(`${avisos} .hoje-aviso[data-tipo="mencao"]`).waitFor();
      assert.equal(await p.locator(alteracao).count(), 0, 'o aviso tirado continua fora ao recarregar');
      ok('a escolha fica lembrada: o aviso tirado não volta ao recarregar');
      // o último aviso: o bloco inteiro fecha a vaga, e a Fila sobe sem pular
      await quieta(p);
      const ultimo = await movimentoDaVaga(p, { item: avisos, vizinho: '.hoje-bloco[data-bloco="fila"]', acao: () => p.locator(`${avisos} .hoje-aviso-tirar`).click(), ms: 900 });
      assert.deepEqual(vagaSemSalto(ultimo), [], 'o bloco dos Avisos fecha a vaga e a Fila sobe aos poucos');
      assert.equal(await p.locator('.hoje-avisos').evaluate((e) => getComputedStyle(e).display), 'none', 'sem avisos, a coluna não ocupa lugar');
      ok('sem avisos, o bloco fecha a vaga e a coluna não ocupa lugar');
      await p.locator('.desfazer .desfazer-fechar').click();
      await p.waitForTimeout(400);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrir(b, s, { celular: true });
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(600);
      const ordem = await p.locator('.hoje-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.bloco));
      assert.deepEqual(ordem, ['meus', 'chegou', 'fila']);
      assert.equal(await p.locator('.hoje-avisos').evaluate((e) => getComputedStyle(e).display), 'none');
      ok('no celular, sem avisos, a coluna some e os blocos vêm primeiro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 10. a marca "mudou" (#271) ---------- */
    {
      const mudou = (p) => p.locator('.hoje-bloco .prod-card').evaluateAll((cs) => cs.filter((c) => c.querySelector('.vaga-x:not(.saindo) .prod-mudou')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
      const doraMuda = async (corpo) => assert.equal((await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: cozinhaId, ...corpo }) })).status, 200);
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(400);
      assert.deepEqual(await mudou(p), [], 'a Lia já abriu a Cozinha de Vó depois das mudanças da Dora: sem a marca');
      // a Dora marca uma arte no card da Lia: ao ler de novo, a marca aparece só nele
      await p.waitForTimeout(20);
      await doraMuda({ arte: 'AMANHÃ', acao: 'marcar' });
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').waitFor();
      assert.deepEqual(await mudou(p), [`Cozinha de Vó ${dm(0)} SP`]);
      assert.equal(await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').innerText(), 'mudou');
      assert.equal(await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').getAttribute('class'), 'cu-conversa-novos prod-pedido-novo prod-mudou', 'a etiqueta dos novos, a mesma do "novo"');
      ok('o card que a Dora mudou depois da última abertura ganha a marca "mudou" (a etiqueta dos novos)');
      await coerente(p, 'o Hoje com a marca');
      await capturar(p, 'mudou-computador-claro');
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').waitFor();
      ok('a marca continua ao recarregar');
      // abrir pela claquete tira a marca; fechar e recarregar não a traz de volta
      await p.locator('.hoje-bloco[data-bloco="meus"] .prod-card .prod-atracao').first().click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.waitForFunction(() => !document.querySelector('.hoje-bloco .vaga-x:not(.saindo) .prod-mudou'));
      await p.waitForTimeout(600);
      assert.deepEqual(await mudou(p), [], 'abrir o card tira a marca');
      await p.reload();
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(600);
      assert.deepEqual(await mudou(p), [], 'e ela não volta ao recarregar');
      ok('abrir o card pela claquete tira a marca, e ela não volta ao recarregar');
      // a Dora pede uma alteração: o aviso e a marca; abrir pelo aviso também tira a marca
      await p.waitForTimeout(20);
      await doraMuda({ arte: 'trocar o selo', acao: 'incluir', alteracao: true });
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').waitFor();
      await p.locator('.hoje-bloco[data-bloco="avisos"] .hoje-aviso[data-tipo="alteracao"] .hoje-aviso-abre').click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.waitForTimeout(600);
      assert.deepEqual(await mudou(p), [], 'abrir pelo aviso tira a marca');
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="avisos"] .hoje-aviso').first().waitFor();
      await p.waitForTimeout(600);
      assert.deepEqual(await mudou(p), [], 'e ela não volta ao recarregar');
      ok('abrir o card pelo aviso tira a marca, e ela não volta ao recarregar');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      // a marca de novo, para as checagens de coerência no Clássico claro e no celular
      await marcarParaALia(s);
      await estilosDaMarca(b, s, false);
      for (const { tema: modo } of variantes({ temas: ['claro', 'escuro'], aparelhos: ['celular'] })) {
        const { ctx, p, erros } = await abrir(b, s, { celular: true, modo });
        await p.locator('.hoje-bloco[data-bloco="meus"] .prod-mudou').waitFor();
        await coerente(p, `o Hoje com a marca no celular ${modo}`);
        await capturar(p, `mudou-celular-${modo}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      ok('a marca no Clássico claro e no celular: as checagens de coerência e nada vaza');
    }
    /* ---------- 11. todo bloco recolhe (#333) ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      await p.locator('.hoje-bloco[data-bloco="avisos"]').waitFor();
      const ids = await p.locator('.hoje-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.bloco));
      assert.ok(['meus', 'chegou', 'avisos', 'fila'].every((id) => ids.includes(id)), `os blocos da Lia: ${ids}`);
      const setas = await p.locator('.hoje-bloco').evaluateAll((bs) => bs.map((b) => [b.dataset.bloco, b.querySelector(':scope > .hoje-bloco-cabeca > .prod-grupo-chev')?.getAttribute('aria-expanded') ?? null]));
      assert.deepEqual(setas, ids.map((id) => [id, 'true']), 'todo bloco com a seta, aberto de início');
      const recolhido = (id) => p.locator(`.hoje-bloco[data-bloco="${id}"]`).evaluate((b) => b.hasAttribute('data-recolhido'));
      const seta = (id) => p.locator(`.hoje-bloco[data-bloco="${id}"] .prod-grupo-chev`);
      // o mouse: o clique na cabeça
      await p.locator('.hoje-bloco[data-bloco="meus"] .hoje-bloco-cabeca h2').click();
      await p.waitForFunction(() => document.querySelector('.hoje-bloco[data-bloco="meus"]')?.hasAttribute('data-recolhido'));
      assert.equal(await seta('meus').getAttribute('aria-expanded'), 'false');
      assert.match(await p.locator('.hoje-bloco[data-bloco="meus"] .hoje-bloco-cabeca').innerText(), /Meus cards\s+1/, 'recolhido, a cabeça com a contagem');
      ok('o clique na cabeça recolhe os Meus cards, que ficam com a contagem');
      // o teclado: a seta com Enter e espaço
      await seta('chegou').focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.querySelector('.hoje-bloco[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await p.keyboard.press('Space');
      await p.waitForFunction(() => !document.querySelector('.hoje-bloco[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.querySelector('.hoje-bloco[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      assert.equal(await seta('chegou').getAttribute('aria-expanded'), 'false');
      ok('pelo teclado, a seta recolhe e abre (Enter e espaço), com o aria-expanded');
      // a coluna da direita também: os Avisos e a Fila
      for (const id of ['avisos', 'fila']) {
        await seta(id).click();
        await p.waitForFunction((id) => document.querySelector(`.hoje-bloco[data-bloco="${id}"]`)?.hasAttribute('data-recolhido'), id);
      }
      assert.match(await p.locator('.hoje-bloco[data-bloco="avisos"] .hoje-bloco-cabeca').innerText(), /Avisos\s+\d+/);
      ok('os Avisos e a Fila recolhem também');
      await coerente(p, 'o Hoje com os blocos recolhidos');
      // lembrado ao recarregar, por pessoa
      await p.reload();
      await p.locator('.hoje-bloco[data-bloco="avisos"]').waitFor();
      await p.waitForTimeout(400);
      for (const id of ['meus', 'chegou', 'avisos', 'fila']) assert.equal(await recolhido(id), true, `${id} lembrado recolhido`);
      assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('promeiro.hoje.recolhidos:lia.moraes@exemplo.com'))), { meus: true, chegou: true, avisos: true, fila: true });
      ok('a escolha fica lembrada ao recarregar, por pessoa neste navegador');
      // a busca abre todos e mostra o que achou
      await p.keyboard.press('/');
      await p.keyboard.type('Cozinha');
      await p.waitForFunction(() => !document.querySelector('.hoje-bloco[data-recolhido]'));
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelector('.hoje-bloco[data-bloco="meus"]')?.hasAttribute('data-recolhido'));
      ok('a busca abre todos os blocos; sem ela, voltam a recolher');
      await capturar(p, 'recolhidos-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
      for (const [celular, modo] of [[false, 'escuro'], [true, 'claro'], [true, 'escuro']]) {
        const lugar = celular ? 'celular' : 'computador';
        const o = await abrir(b, s, { celular, modo });
        await noBloco(o.p, 'chegou').first().waitFor({ state: 'attached' });
        await o.p.evaluate(() => localStorage.setItem('promeiro.hoje.recolhidos:lia.moraes@exemplo.com', JSON.stringify({ meus: true, avisos: true })));
        await o.p.reload();
        await o.p.locator('.hoje-bloco[data-bloco="meus"][data-recolhido]').waitFor();
        await coerente(o.p, `o Hoje com blocos recolhidos no ${lugar} ${modo}`);
        await capturar(o.p, `recolhidos-${lugar}-${modo}`);
        assert.deepEqual(o.erros, []);
        await o.ctx.close();
      }
      ok('as checagens de coerência com os blocos recolhidos, no computador e no celular, no claro e no escuro');
    }
    console.log('\nTudo certo no Hoje.');
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { montar, abrir, rodar };
if (require.main === module)
  rodar().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
