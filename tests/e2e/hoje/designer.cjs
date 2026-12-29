// Ponta a ponta do Hoje, a tela inicial (#269), rodado à parte do vitest: `PARTE=designer npm run e2e:hoje` (a parte `designer` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias: a Lia (Designer), com um card dela (Cozinha de Vó) e dois que chegaram sem designer.
// Confere, no navegador:
// 1. a Lia abre o PROMeiro e cai no Hoje: o "Hoje" é o primeiro caminho do topo, marcado; os links antigos (a Fila em
//    #/designer, as Produções) continuam, e o logo leva de volta ao Hoje;
//    as colunas da designer (hoje-colunas): Demandas | Chegou | Avisos, os títulos com a contagem no texto, sem o
//    resumo da cabeça e sem a Fila no corpo; a Fila é o número na aba do topo, com a frase na dica, e o clique leva a
//    ela; sem escala, a data sem o turno e sem abrir;
// 2. Demandas e Chegou: o Produzir leva o card do Chegou às Demandas (a vaga fecha num e abre no outro), com a caixinha
//    do desfazer; o desfazer devolve;
// 3. marcar a arte pelo card aberto do Hoje (fica marcada ao recarregar, e a conta do card das Demandas acompanha) e
//    copiar o output no card aberto;
// 4. o Entregue, no card aberto (o card das Demandas não tem os botões da etapa): com arte faltando, entrega sem aviso
//    (#382: Entregue vale como pronto) e tira o card das Demandas; o desfazer devolve;
// 4b. a cabeça do card aberto acompanha o Entregar, o Sair do card, o Reabrir e os desfazer, sem reabrir o card aberto
//    (#562); o pé tem o Entregar e o Sair do card no card em produção, e só o Reabrir no entregue; sozinha, a Lia que
//    sai leva o card à Entrada; o card reaberto volta às Demandas com ela (#567);
// 5. o clique no card abre o card aberto universal das Produções;
// 6. a busca na lupa do topo, no lugar de todas;
// 7. as checagens do coerencia.cjs (nada de check verde, nem risco reto, nem letra à mão, nem barra sobre canto
//    arredondado) e nada vaza da página, no Clássico claro (os 5 estilos, no claro e no escuro, rodam na volta do
//    `e2e:temas` no modo visual, pelo `estilos.cjs`);
// 8. o celular: o topo só com os caminhos da designer, sem rolar de lado; uma coluna só, na ordem Demandas, Chegou e
//    Avisos, e nada rola para o lado a 390 px;
// 9. os Avisos (#270): a alteração pedida e a menção chegam (a menção ao vivo, abrindo a vaga), com quem, quando e o
//    card; o aviso fica mesmo com o card na tela e depois de a conversa ser vista; o clique leva ao card (a menção, com a
//    conversa aberta); o × tira com a caixinha do desfazer, o desfazer devolve, e o tirado continua fora ao recarregar;
//    sem avisos, o grupo fecha a vaga (no tablet, o Chegou sobe sem pular) e, no celular, some. O aviso curto: o
//    primeiro nome, o que fez, quando e em qual card, e a frase numa linha só, cortada; os três títulos na mesma linha
//    no computador.
// 10. a marca "mudou" (#271): o card que outra pessoa mudou depois da última vez que a Lia o abriu ganha a etiqueta
//    (a mesma do "novo"), que continua ao recarregar; abrir o card (pela claquete ou pelo aviso) a tira, e ela não volta
//    ao recarregar; as checagens de coerência com a marca, nos 5 estilos, no claro e no escuro, e no celular.
// 11. as Demandas, o Chegou e os Avisos recolhem (#333): a cabeça
//    (o mouse) e a seta (Enter e espaço, com o aria-expanded) recolhem e abrem;
//    recolhido, fica a cabeça com a contagem; a escolha fica lembrada ao recarregar, por pessoa neste navegador; a
//    busca abre todos e mostra o que achou; as checagens de coerência com os blocos recolhidos, no computador e no
//    celular, no claro e no escuro.
// 12. as colunas (hoje-colunas): três a 1440 px (Demandas | Chegou | Avisos), duas a 1024 px (Demandas | Avisos em
//    cima do Chegou) e uma a 390 px, cada uma com a altura do que tem (nenhuma estica), as Demandas empilhadas; o
//    Chegou e os Avisos no cartão de grupo (a cabeça dentro, a seta do Chegou na ponta direita, os itens em linhas com o fio e a borda esquerda do título igual à do primeiro item); e o número da
//    Fila na aba some com a fila vazia.
// 13. os Avisos como lugar único (#572): a V2 do roteiro que fica com o card da Lia chega aos Avisos ("passou o
//    roteiro para a V2", sem "V1"), entrando pela vaga; o card leve com alteração aberta tem a etiqueta, e o sem
//    alteração, nenhuma; o card em que a Lia entrou e nunca abriu ganha a marca "mudou", e abrir pelo aviso a tira.
//    Capturas `572-…`: o Hoje com os Avisos e o card leve com alteração aberta, claro e escuro, computador e celular.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=designer npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas do Hoje (densidade 2): o computador e o celular, claro e escuro, no Clássico, e
// uma por estilo no computador claro; e o topo do celular. As do "mudou" (#271) saem com o nome `mudou-…`.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, movimentoDaVaga, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, vagaSemSalto, semCheckVerde, segurarOPrazoDoDesfazer, desfazerNaCaixinha } = require('../coerencia.cjs');
const { variantes } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOsAlinhos } = require('./arranjo.cjs');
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
  // a atração ligada no card (o vocabulário do Teable de mentira não tem as keys): é dela o output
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

async function abrir(b, s, { hash = '#/', celular = false, modo = 'claro', largura = 1440, segurarOPrazo = false } = {}) {
  const ctx = await b.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: largura, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(s.url).origin }).catch(() => {});
  if (segurarOPrazo) await segurarOPrazoDoDesfazer(ctx);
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
const noBloco = (p, bloco) => p.locator(`[data-bloco="${bloco}"] .prod-card`);
const claquetes = (p, bloco) => noBloco(p, bloco).evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
/** O seletor do card do bloco, pelo começo da claquete (o `data-producao` dele). */
const doCard = async (p, bloco, inicio) => {
  const id = await p.locator(`[data-bloco="${bloco}"] .prod-card`).evaluateAll((cs, inicio) => cs.find((c) => c.querySelector('.prod-claquete')?.textContent?.trim().startsWith(inicio))?.dataset.producao, inicio);
  assert.ok(id, `${inicio} em ${bloco}`);
  return `[data-bloco="${bloco}"] .prod-card[data-producao="${id}"]`;
};
const vazaDeLado = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  assert.equal(await vazaDeLado(p), false, `${onde}: nada vaza para o lado`);
  const regras = [
    { onde: 'o arranjo', filhos: '.hoje-arranjo' },
    { onde: 'a pilha', filhos: '.hoje-pilha' },
    // o grupo recolhido (#333) guarda os itens dobrados dentro dele: só os grupos abertos
    { onde: 'o cartão', itens: '.prod-card', bloco: '.hoje-grupo:not([data-recolhido]) .hoje-grupo-corpo.em-linhas' },
    { onde: 'a grade', itens: '.prod-card.leve', bloco: '.hoje-grupo:not([data-recolhido]) .grade-de-cards' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
    { onde: 'o aviso', filhos: '.aviso-curto' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** Os títulos dos grupos das colunas (hoje-colunas), na ordem do DOM: o título e a `Conta` ao lado ("Chegou 2"). */
const titulos = (p) => p.locator('.hoje-grupo').evaluateAll((gs) => gs.filter((g) => !g.closest('.saindo')).map((g) => `${g.querySelector(':scope > .hoje-bloco-cabeca h2').textContent.trim()} ${g.querySelector(':scope > .hoje-bloco-cabeca > .prod-conta')?.textContent ?? '(sem a Conta)'}`));
/** Abre o card das Demandas pela claquete (o card leve abre no clique fora dos botões). */
async function abrirDasDemandas(p, inicio = 'Cozinha de Vó') {
  await p.locator(`${await doCard(p, 'meus', inicio)} :is(.prod-leve-atracao, .prod-claquete-texto)`).first().click();
  await p.locator('[role="dialog"] .cu-cabeca').waitFor();
  return p.locator('[role="dialog"]');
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
      await o.p.locator('[data-bloco="meus"] .prod-mudou').waitFor();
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
  await abrirDasDemandas(p);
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
    /* ---------- 0. de 3 para 2 colunas, as colunas deslizam (#638) ---------- */
    // a coluna dos Avisos espera a leitura deles; sem aviso nenhum, ela sai e o Chegou desliza até o lugar novo, em
    // `--medio`. Com o movimento reduzido, troca direto.
    for (const reduzido of [false, true]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: reduzido ? 'reduce' : 'no-preference', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
      let soltar;
      const avisosSoltos = new Promise((r) => (soltar = r));
      await ctx.route((u) => u.pathname === '/api/inicio/avisos', async (x) => (await avisosSoltos, x.continue()));
      const p = await ctx.newPage();
      await p.goto(s.url);
      await noBloco(p, 'chegou').first().waitFor();
      const colunas = () => p.evaluate(() => [...document.querySelectorAll('.hoje-arranjo > .hoje-pilha')].filter((e) => getComputedStyle(e).display !== 'none').length);
      assert.equal(await colunas(), 3, 'a coluna dos Avisos espera a leitura');
      await p.evaluate(() => {
        window.__deslizes = [];
        const original = Element.prototype.animate;
        Element.prototype.animate = function (...a) {
          if (this.classList?.contains('hoje-pilha')) window.__deslizes.push([this.className, JSON.stringify(a[0]), a[1]?.duration]);
          return original.apply(this, a);
        };
      });
      soltar();
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-arranjo > .hoje-pilha')].filter((e) => getComputedStyle(e).display !== 'none').length === 2);
      // o deslize sai do observador das colunas, numa microtarefa: no quadro seguinte ele já aconteceu
      await p.evaluate(() => new Promise(requestAnimationFrame));
      const deslizes = await p.evaluate(() => window.__deslizes);
      if (reduzido) assert.deepEqual(deslizes, [], 'com o movimento reduzido, as colunas trocam direto');
      else {
        const chegou = deslizes.find(([c]) => c.includes('hoje-pilha-chegou'));
        assert.ok(chegou && /translate\(/.test(chegou[1]), `o Chegou desliza até o lugar novo: ${JSON.stringify(deslizes)}`);
        const medio = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--medio').trim());
        assert.equal(`${chegou[2]}ms`, medio.endsWith('ms') ? medio : `${parseFloat(medio) * 1000}ms`, 'na duração do --medio');
      }
      await ctx.close();
    }
    ok('de 3 para 2 colunas, as colunas deslizam (com o movimento reduzido, trocam direto)');
    // numa coluna só, o bloco que cresce empurra os de baixo sem deslize: o número de colunas não mudou
    {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
      const p = await ctx.newPage();
      await p.goto(s.url);
      await noBloco(p, 'meus').first().waitFor();
      await noBloco(p, 'chegou').first().waitFor();
      await quieta(p);
      const { desceu, deslizes } = await p.evaluate(async () => {
        const feitos = [];
        const original = Element.prototype.animate;
        Element.prototype.animate = function (...a) {
          if (this.classList.contains('hoje-pilha')) feitos.push(this.className);
          return original.apply(this, a);
        };
        const chegou = document.querySelector('.hoje-pilha-chegou');
        const antes = chegou.offsetTop;
        const bloco = document.createElement('div');
        bloco.style.height = '200px';
        document.querySelector('.hoje-pilha-demandas').append(bloco);
        // o observador das colunas roda numa microtarefa: no quadro seguinte ele já decidiu
        await new Promise(requestAnimationFrame);
        return { desceu: chegou.offsetTop - antes, deslizes: feitos };
      });
      assert.ok(desceu >= 200, `o bloco de baixo desceu com o que cresceu: ${desceu}`);
      assert.deepEqual(deslizes, [], 'o bloco que cresce numa coluna não desliza os de baixo');
      await ctx.close();
    }
    ok('numa coluna só, o bloco que cresce empurra os de baixo sem deslize');

    /* ---------- 1. a entrada, o topo e os links antigos ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await p.locator('.hoje-arranjo').waitFor();
      await noBloco(p, 'meus').first().waitFor();
      assert.equal(await p.locator('.caminhos-do-topo > a').first().getAttribute('aria-label'), 'Hoje', 'o Hoje é o primeiro caminho');
      assert.equal(await p.locator('.caminhos-do-topo > a[aria-current="page"]').getAttribute('aria-label'), 'Hoje', 'marcado no Hoje');
      assert.match(await p.locator('.hoje-cabeca h1').innerText(), /^Hoje/);
      ok('a designer abre o PROMeiro e cai no Hoje, com o "Hoje" primeiro no topo e marcado');
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      assert.equal(await p.locator('.hoje-arranjo').count(), 0);
      await p.goto(`${s.url}#/designer/producoes`);
      await p.locator('.prod-pagina').waitFor();
      ok('os links antigos continuam: a Fila (#/designer) e as Produções');
      await p.locator('.barra-topo .marca-hoje').click();
      await p.locator('.hoje-arranjo').waitFor();
      assert.equal(new URL(p.url()).hash, '#/');
      ok('o logo leva ao Hoje');
      // o arranjo aparece antes da leitura: os cards dos dois blocos dizem que ela chegou
      await noBloco(p, 'meus').first().waitFor();
      await noBloco(p, 'chegou').first().waitFor();
      assert.deepEqual(await claquetes(p, 'meus'), [`Cozinha de Vó ${dm(0)} SP`]);
      assert.deepEqual((await claquetes(p, 'chegou')).sort(), [`Rio Verão ${dm(3)} SP`, `Show da Noite ${dm(1)} SP`].sort());
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem o resumo da cabeça (#561)');
      assert.equal(await p.locator('[data-bloco="avisos"]').count(), 0, 'sem avisos, nada dos Avisos (#270)');
      assert.equal(await p.locator('.prod-mudou').count(), 0, 'o card que a Lia nunca abriu não tem a marca "mudou" (#271)');
      ok('Demandas com o card da Lia e Chegou com os dois sem designer, sem o resumo da cabeça');
      // hoje-colunas: as Demandas e o Chegou, cada um na sua coluna; a Fila fora do corpo; as Demandas no card leve, com a praça
      assert.deepEqual(await titulos(p), ['Demandas 1', 'Chegou 2']);
      assert.equal(await p.locator('[data-bloco="fila"]').count(), 0, 'a Fila não mora no corpo do Hoje');
      const colunas = await p.evaluate(() => Object.fromEntries(['meus', 'chegou'].map((id) => [id, [...document.querySelector(`[data-bloco="${id}"]`).closest('.hoje-pilha').classList].find((c) => c !== 'hoje-pilha')])));
      assert.deepEqual(colunas, { meus: 'hoje-pilha-demandas', chegou: 'hoje-pilha-chegou' });
      assert.equal(await p.locator('[data-bloco="meus"] .grade-de-cards .prod-card.leve .prod-leve-sigla').innerText(), 'SP', 'o card leve com a praça');
      assert.equal(await p.locator('[data-bloco="meus"] .prod-mudar').count(), 0, 'nas Demandas, sem os botões da etapa');
      assert.equal(await p.locator('[data-bloco="chegou"].cartao-do-grupo .hoje-grupo-corpo.em-linhas .prod-card.item').count(), 2, 'o Chegou no cartão de grupo');
      ok('as colunas: as Demandas no card leve e o Chegou no cartão de grupo, a contagem no título');
      // #630 (A-S6): a falta da atração só no card aberto e nos caminhos, não na linha
      assert.equal(await p.locator('[data-bloco="chegou"]').getByText('sem atração').count(), 0, 'sem o "sem atração" nas linhas do Chegou');
      // #630 (A-S4): o Produzir da linha é o botão de contorno; o preto fica para a ação do card aberto
      const produzir = await p.locator('[data-bloco="chegou"] .prod-mudar.produzir').evaluateAll((bs) => {
        const t = document.createElement('i');
        t.style.background = 'var(--tinta)';
        document.body.append(t);
        const preto = getComputedStyle(t).backgroundColor;
        t.remove();
        return bs.map((b) => getComputedStyle(b).backgroundColor === preto);
      });
      assert.deepEqual(produzir, [false, false], 'o Produzir de cada linha sem o fundo preto');
      ok('as linhas do Chegou sem o "sem atração" e com o Produzir de contorno');
      // a Fila no topo: o número logo depois de "Fila" (os nomes à vista a 1440 px), a frase na dica e no aria-label
      const aba = p.locator('.caminhos-do-topo > a.topo-agenda');
      await aba.locator('.caminho-conta.no-nome').waitFor();
      const fila = await aba.evaluate((a) => {
        const nome = a.querySelector('.caminho-conta.no-nome');
        const icone = a.querySelector('.caminho-conta.no-icone');
        const texto = a.querySelector('.caminho-texto').getBoundingClientRect();
        return {
          nomes: a.closest('nav').dataset.nomes,
          numero: nome.textContent,
          depoisDoNome: nome.getBoundingClientRect().left >= texto.left && nome.getBoundingClientRect().right <= texto.right + 1,
          noIcone: getComputedStyle(icone).opacity,
          rotulo: [a.getAttribute('aria-label'), a.getAttribute('aria-description')],
          dica: a.dataset.nomeDoCaminho,
          dicaNaTela: getComputedStyle(a, '::after').display,
        };
      });
      assert.equal(fila.nomes, 'todos', 'a 1440 px, os nomes à vista');
      assert.equal(fila.numero, '2');
      assert.ok(fila.depoisDoNome, 'o número logo depois de "Fila"');
      assert.equal(fila.noIcone, '0', 'com o nome à vista, o número do canto do ícone fica escondido');
      assert.equal(fila.rotulo[0], 'Fila');
      assert.match(fila.rotulo[1], /^2 roteiros para revisar · o mais antigo chegou /, 'a frase no aria-description');
      assert.match(fila.dica, /^2 roteiros para revisar · o mais antigo chegou /);
      assert.notEqual(fila.dicaNaTela, 'none', 'a frase aparece na dica do caminho, mesmo com os nomes à vista');
      await aba.hover();
      await p.waitForFunction(() => getComputedStyle(document.querySelector('.caminhos-do-topo > a.topo-agenda'), '::after').opacity === '1');
      ok('a Fila no topo: o número logo depois de "Fila", com a frase na dica e no aria-description');
      // sem escala, a data sem o turno e sem abrir
      assert.equal(await p.locator('.data-da-sua-semana').count(), 0);
      assert.equal(await p.locator('#hoje-sua-semana').count(), 0);
      assert.match(await p.locator('.hoje-cabeca h1 small').innerText(), /^\S+, \d{1,2} de \S+$/);
      ok('sem escala, a data aparece sem o turno e sem abrir a semana');
      await coerente(p, 'o Hoje');
      ok('as checagens do coerencia.cjs no Hoje');
      await aba.click();
      await p.locator('.caminhos-do-topo > a[aria-current="page"].topo-agenda').waitFor();
      ok('o clique na aba leva à Fila');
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
      const avisos = '[data-bloco="avisos"]';
      await p.locator(`${avisos} .aviso-curto[data-tipo="alteracao"]`).waitFor();
      await quieta(p);
      const medida = await movimentoDaVaga(p, {
        item: `${avisos} .aviso-curto[data-tipo="mencao"]`,
        vizinho: `${avisos} .aviso-curto[data-tipo="alteracao"]`,
        acao: async () => assert.equal((await fetch(`${s.api}/producoes/${cozinhaId}/conversa`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ texto: '@Lia o bloco 2 entra antes do intervalo?' }) })).status, 201),
        ms: 2500,
      });
      assert.deepEqual(vagaSemSalto(medida), [], 'a menção chega ao vivo, abrindo a vaga');
      const textos = await p.locator(`${avisos} .aviso-curto`).evaluateAll((as) => as.map((a) => a.innerText.replace(/\s+/g, ' ').trim()));
      assert.equal(textos.length, 2);
      assert.match(textos[0], /^DL Dora citou você · \d{1,2}h\d{0,2} em Cozinha de Vó \S+ SP “@Lia o bloco 2 entra antes do intervalo\?”$/);
      assert.match(textos[1], /^DL Dora pediu uma alteração · \d{1,2}h\d{0,2} em Cozinha de Vó \S+ SP “trocar 21h por 22h na arte HOJE”$/);
      assert.deepEqual(await titulos(p), ['Demandas 1', 'Chegou 2', 'Avisos 2']);
      // o ícone dos Avisos é o balão da conversa do card (o da mensagem nova), não a sirene da prioridade
      assert.match(await p.locator(`${avisos} > .hoje-bloco-cabeca h2 svg path`).getAttribute('d'), /^M20\.5 11\.25a8 8 0 0 1-11\.6 7\.1/, 'os Avisos com o ícone da conversa');
      ok('a alteração pedida e a menção (ao vivo, abrindo a vaga) chegam como aviso, com quem, quando e o card');
      // #561: a frase numa linha só, cortada no fim
      const frase = await p.locator(`${avisos} .aviso-curto[data-tipo="mencao"] .aviso-curto-frase`).evaluate((e) => ({ linhas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), corta: getComputedStyle(e).textOverflow, quebra: getComputedStyle(e).whiteSpace }));
      assert.deepEqual(frase, { linhas: 1, corta: 'ellipsis', quebra: 'nowrap' });
      ok('o aviso curto: a frase numa linha só, cortada');
      // os três títulos na mesma letra, na mesma altura e na mesma linha; o mesmo recuo
      const cabecas = await p.evaluate(() =>
        ['meus', 'chegou', 'avisos'].map((id) => {
          const g = document.querySelector(`[data-bloco="${id}"]`);
          const cab = g.querySelector(':scope > .hoje-bloco-cabeca');
          const h2 = g.querySelector(':scope > .hoje-bloco-cabeca h2');
          const r = cab.getBoundingClientRect();
          // o recuo: a setinha antes do título, ou o título (sem setinha ou com ela na ponta)
          const primeiro = g.querySelector(':scope > .hoje-bloco-cabeca[data-seta="antes"] .prod-grupo-chev svg') ?? h2;
          const x = primeiro.getBoundingClientRect().left + (primeiro === h2 ? parseFloat(getComputedStyle(h2).paddingLeft) : 0);
          const f = getComputedStyle(h2);
          return { id, topo: Math.round(r.top), altura: Math.round(r.height), recuo: Math.round(x - g.getBoundingClientRect().left), letra: `${f.fontWeight} ${f.fontSize} ${f.fontFamily}` };
        }),
      );
      assert.ok(cabecas.every((c) => Math.abs(c.altura - cabecas[0].altura) <= 1), `as cabeças na mesma altura: ${JSON.stringify(cabecas)}`);
      assert.ok(cabecas.every((c) => Math.abs(c.topo - cabecas[0].topo) <= 1), `os três na mesma linha: ${JSON.stringify(cabecas)}`);
      assert.equal(new Set(cabecas.map((c) => c.letra)).size, 1, `a mesma letra: ${JSON.stringify(cabecas)}`);
      assert.ok(cabecas.every((c) => c.letra.includes(' 24px ')), `os três títulos em 24 px no computador: ${JSON.stringify(cabecas)}`);
      assert.ok(cabecas.every((c) => Math.abs(c.recuo - cabecas[0].recuo) <= 1), `o mesmo recuo: ${JSON.stringify(cabecas)}`);
      const intervalos = await p.evaluate(() => {
        const r = (id) => document.querySelector(`[data-bloco="${id}"]`).getBoundingClientRect();
        return { primeiro: Math.round(r('chegou').left - r('meus').right), segundo: Math.round(r('avisos').left - r('chegou').right) };
      });
      assert.ok(Math.abs(intervalos.primeiro - intervalos.segundo) <= 1, `o mesmo intervalo entre as colunas: ${JSON.stringify(intervalos)}`);
      ok('os três títulos na mesma letra (24 px), na mesma altura e na mesma linha, o mesmo recuo e o mesmo intervalo');
      await coerente(p, 'o Hoje com avisos');
      await capturar(p, 'hoje-designer-computador-claro');
      const vista = p.viewportSize();
      for (const largura of [vista.width, 390, 560, 660]) {
        await p.setViewportSize({ width: largura, height: vista.height });
        await quieta(p);
        await conferirOsAlinhos(p, `o Hoje com avisos a ${largura} px`);
      }
      await p.setViewportSize(vista);
      await quieta(p);
      for (const modo of CAPTURAS ? ['claro', 'escuro'] : ['claro']) {
        const tablet = await abrir(b, s, { celular: true, modo });
        await tablet.p.setViewportSize({ width: 820, height: 900 });
        await tablet.p.locator('.aviso-curto').first().waitFor();
        await quieta(tablet.p);
        await conferirOsAlinhos(tablet.p, `o Hoje com avisos no tablet de toque a 820 px, ${modo}`);
        await capturar(tablet.p, `hoje-designer-tablet-toque-${modo}`);
        await tablet.ctx.close();
      }
      // o clique na menção leva ao card, com a conversa aberta; o aviso fica (o card está na tela e a conversa foi vista)
      await p.locator(`${avisos} .aviso-curto[data-tipo="mencao"] .aviso-curto-abre`).click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      assert.match(await p.locator('[role="dialog"]').innerText(), /Cozinha de Vó/);
      await p.locator('.conversa-do-card').waitFor();
      ok('o clique na menção leva ao card, com a conversa aberta');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.reload();
      await p.locator(`${avisos} .aviso-curto`).nth(1).waitFor();
      assert.equal(await p.locator(`${avisos} .aviso-curto`).count(), 2);
      assert.equal(await noBloco(p, 'meus').count(), 1, 'o card dos avisos está na tela, nas Demandas');
      ok('o aviso fica mesmo com o card na tela e a conversa vista');
      await p.locator(`${avisos} .aviso-curto[data-tipo="alteracao"] .aviso-curto-abre`).click();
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
      const { ctx, p, erros } = await abrir(b, s, { segurarOPrazo: true });
      await noBloco(p, 'chegou').first().waitFor();
      const show = await doCard(p, 'chegou', 'Show da Noite');
      const showId = await p.locator(show).getAttribute('data-producao');
      const naDemanda = `[data-bloco="meus"] .vaga-y:not(.saindo) .prod-card[data-producao="${showId}"]`;
      const medida = await movimentoDaVaga(p, { item: show, vizinho: '[data-bloco="chegou"] .vaga-y:last-child', acao: () => p.locator(show).getByRole('button', { name: 'Produzir' }).click() });
      assert.deepEqual(vagaSemSalto(medida), [], 'a vaga do Chegou fecha aos poucos');
      await p.locator(naDemanda).waitFor();
      assert.match(await p.locator('.desfazer').innerText(), /Produzindo Show da Noite/);
      assert.deepEqual(await titulos(p), ['Demandas 2', 'Chegou 1', 'Avisos 2']);
      ok('o Produzir leva o card do Chegou às Demandas (a vaga fecha num e abre no outro), com a caixinha do desfazer');
      await desfazerNaCaixinha(p);
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Show da Noite')));
      await p.waitForTimeout(400);
      assert.deepEqual(await claquetes(p, 'meus'), [`Cozinha de Vó ${dm(0)} SP`]);
      ok('o desfazer devolve o card ao Chegou');
      // #561: as Demandas abrem a vaga do card que chega
      await quieta(p);
      const abre = await movimentoDaVaga(p, { item: naDemanda, acao: () => p.locator(show).getByRole('button', { name: 'Produzir' }).click() });
      assert.deepEqual(vagaSemSalto(abre), [], 'as Demandas abrem a vaga do card que chega');
      ok('as Demandas abrem a vaga do card que chega do Chegou');
      await desfazerNaCaixinha(p);
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Show da Noite')));
      await p.waitForTimeout(600);
      // pelo teclado, o foco não volta ao começo da página: vai ao card vizinho no Chegou
      const outro = await p.locator('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-card', { hasNot: p.locator('.prod-claquete', { hasText: 'Show da Noite' }) }).first().getAttribute('data-producao');
      await p.locator(show).getByRole('button', { name: 'Produzir' }).focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction((id) => document.activeElement?.closest('[data-bloco="chegou"] [data-producao]')?.getAttribute('data-producao') === id, outro, { timeout: 5000 });
      ok('o Produzir pelo teclado leva o foco ao card vizinho');
      await desfazerNaCaixinha(p);
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Show da Noite')));
      await p.waitForTimeout(600);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3. marcar a arte e copiar a saída, no card aberto ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      const conta = () => p.locator(`[data-bloco="meus"] .prod-card .barra-das-artes-conta`).first().innerText();
      assert.match(await conta(), /^0 de 4$/, 'as artes e a alteração pedida pela Dora (#270), nenhuma feita');
      const dialogo = await abrirDasDemandas(p);
      assert.deepEqual(await dialogo.locator('li.pa-arte').evaluateAll((as) => as.map((a) => a.dataset.arte)), ['HOJE', 'AMANHÃ', 'DOMINGO', 'ALTERAÇÃO: trocar 21h por 22h na arte HOJE'], 'as artes e a alteração pedida pela Dora (#270)');
      await dialogo.locator('li.pa-arte[data-arte="HOJE"] [aria-pressed]').first().click();
      await dialogo.locator('li.pa-arte.marcada[data-arte="HOJE"]').waitFor();
      // a conta do card das Demandas, atrás do card aberto, acompanha
      await p.waitForFunction(() => /^1 de /.test(document.querySelector('[data-bloco="meus"] .prod-card .barra-das-artes-conta')?.textContent ?? ''));
      ok('marcar a arte no card aberto do Hoje: a conta do card das Demandas acompanha');
      await dialogo.getByRole('button', { name: /^Copiar o caminho do output/ }).first().click();
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), SAIDA);
      ok('copiar o output, no card aberto, copia o caminho do output');
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
      await p.waitForTimeout(600);
      await p.reload();
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForFunction(() => /^1 de /.test(document.querySelector('[data-bloco="meus"] .prod-card .barra-das-artes-conta')?.textContent ?? ''));
      const deNovo = await abrirDasDemandas(p);
      await deNovo.locator('li.pa-arte.marcada[data-arte="HOJE"]').waitFor();
      ok('a arte continua marcada ao recarregar');
      await p.keyboard.press('Escape');
      await deNovo.waitFor({ state: 'detached' });
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3b. as Artes do card no Hoje (#481): a recusa volta atrás e o card das Demandas acompanha o card aberto ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      const dialogo = await abrirDasDemandas(p);
      const arte = (nome) => dialogo.locator(`li.pa-arte[data-arte="${nome}"]`);
      const marcada = (nome) => arte(nome).evaluate((e) => e.classList.contains('marcada'));
      await arte('AMANHÃ').waitFor();
      // a recusa: a arte volta a desmarcada, com o aviso pronto
      await p.route('**/api/producoes/arte', (r) => r.fulfill({ status: 409, json: { erro: 'o Trello caiu.' } }));
      await arte('AMANHÃ').locator('[aria-pressed]').first().click();
      await p.getByText('Não marcou a arte: o Trello caiu.').first().waitFor();
      assert.equal(await marcada('AMANHÃ'), false, 'a recusa volta a arte ao que era');
      await p.unroute('**/api/producoes/arte');
      ok('a recusa do marcar no card aberto do Hoje volta a arte ao que era, com o aviso "Não marcou a arte: …"');
      // o que se marca no card aberto aparece no card das Demandas, atrás dele, na hora
      await arte('AMANHÃ').locator('[aria-pressed]').first().click();
      await dialogo.locator('li.pa-arte.marcada[data-arte="AMANHÃ"]').waitFor();
      await p.waitForFunction(() => /^2 de /.test(document.querySelector('[data-bloco="meus"] .prod-card .barra-das-artes-conta')?.textContent ?? ''));
      await capturar(p, 'hoje-481-card-aberto-designer-computador-claro', false);
      if (CAPTURAS) {
        const cel = await abrir(b, s, { celular: true });
        await noBloco(cel.p, 'meus').first().waitFor();
        const dCel = await abrirDasDemandas(cel.p);
        await dCel.locator('li.pa-arte.marcada[data-arte="AMANHÃ"]').waitFor();
        await capturar(cel.p, 'hoje-481-card-aberto-designer-celular-claro', false);
        await cel.ctx.close();
      }
      ok('o card aberto do Hoje divide as artes com o card das Demandas: o marcado aparece na conta dele');
      // volta como estava, para as partes de baixo
      await arte('AMANHÃ').locator('[aria-pressed]').first().click();
      await p.waitForFunction(() => /^1 de /.test(document.querySelector('[data-bloco="meus"] .prod-card .barra-das-artes-conta')?.textContent ?? ''));
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
      await p.waitForTimeout(600);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. o Entregue, no card aberto, sem aviso de arte faltando (#382), e o desfazer ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { segurarOPrazo: true });
      await noBloco(p, 'meus').first().waitFor();
      const cozinha = await doCard(p, 'meus', 'Cozinha de Vó');
      assert.equal(await p.locator(cozinha).locator('.prod-mudar').count(), 0, 'no card das Demandas, sem os botões da etapa: entrega-se no card aberto');
      const dialogo = await abrirDasDemandas(p);
      // #382: com arte faltando, entrega sem aviso: Entregue vale como pronto
      const faltando = await dialogo.locator('li.pa-arte:not(.marcada):not(.alteracao)').count();
      const alteracoes = await dialogo.locator('li.pa-arte.alteracao:not(.marcada)').count();
      assert.ok(faltando > 0, 'com arte faltando');
      const medida = await movimentoDaVaga(p, { item: cozinha, acao: () => dialogo.locator('.prod-mudar.entregar').click(), ms: 1200 });
      assert.deepEqual(vagaSemSalto(medida), [], 'a vaga das Demandas fecha aos poucos');
      assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
      await p.locator('.desfazer').waitFor();
      assert.ok(await p.evaluate(() => window.__prazosSegurados), 'o prazo da caixinha segurado (se o PRAZO_DO_DESFAZER mudar, mude aqui)');
      // #566: sem perguntar, a caixinha diz quantas ficaram sem marcar
      assert.match(await p.locator('.desfazer').innerText(), new RegExp(`foi entregue com ${faltando} ${faltando === 1 ? 'arte' : 'artes'}${alteracoes ? ` e ${alteracoes} ${alteracoes === 1 ? 'alteração' : 'alterações'}` : ''} sem marcar`));
      assert.deepEqual(await claquetes(p, 'meus'), []);
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
      await capturar(p, 'hoje-382-entregue-sem-aviso');
      ok('o Entregar no card aberto, com arte faltando, entrega sem aviso (#382) e tira o card das Demandas, com a caixinha do desfazer');
      // #638: a caixinha ainda desliza quando o diálogo fecha; o clique espera ela parar
      await quieta(p);
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Cozinha de Vó')));
      ok('o desfazer devolve o card às Demandas');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4b. a cabeça do card aberto acompanha o Entregar, o Sair do card e o Reabrir (#562, #567) ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { segurarOPrazo: true });
      await noBloco(p, 'meus').first().waitFor();
      const dialogo = await abrirDasDemandas(p);
      const etapaNaCabeca = () => dialogo.locator('.cu-cabeca .cu-sobre').getAttribute('data-etapa');
      const naCabeca = () => dialogo.locator('.cu-cabeca .cu-sobre').innerText();
      const esperarNaCabeca = (etapa) => p.waitForFunction((e) => document.querySelector('[role="dialog"] .cu-cabeca .cu-sobre')?.getAttribute('data-etapa') === e, etapa);
      assert.equal(await etapaNaCabeca(), 'produzindo');
      // #567: no card em produção, o Entregar e o Sair do card (o botão de texto), sem o Reabrir
      assert.deepEqual(await dialogo.locator('.pa-acoes button').evaluateAll((bs) => bs.map((b) => b.textContent.trim())), ['Sair do card', 'Entregar']);
      assert.equal(await dialogo.locator('.pa-sair-do-card.botao-texto').count(), 1, 'o Sair do card é o botão de texto');
      ok('o card em produção mostra o Sair do card e o Entregar (#567)');
      await dialogo.locator('.prod-mudar.entregar').click();
      await p.locator('.desfazer').waitFor();
      // o card entregue sai das Demandas: a cabeça mostra o card que o servidor devolveu, sem reabrir
      await esperarNaCabeca('entregue');
      assert.equal(await etapaNaCabeca(), 'entregue');
      assert.doesNotMatch(await naCabeca(), /Produzindo|Em aprovação/);
      assert.equal(await dialogo.locator('.prod-mudar.entregar').count(), 0, 'sem o botão Entregar');
      // #567: no entregue, só o Reabrir
      assert.deepEqual(await dialogo.locator('.pa-acoes button').evaluateAll((bs) => bs.map((b) => b.textContent.trim())), ['Reabrir']);
      await capturar(p, 'hoje-562-entregue-no-card-aberto');
      ok('depois do Entregar no Hoje, a cabeça do card aberto mostra o card entregue, sem Produzindo, Em aprovação nem o Entregar');
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await esperarNaCabeca('produzindo');
      await dialogo.locator('.prod-mudar.entregar').waitFor();
      ok('o Desfazer do Entregar devolve a cabeça do card aberto a Produzindo, sem reabrir');
      // a Lia é a única designer: o Sair do card a tira e leva o card à Entrada (a regra da etapa)
      await dialogo.locator('.pa-sair-do-card').click();
      await esperarNaCabeca('entrada');
      await p.locator('.desfazer', { hasText: 'Você saiu de Cozinha de Vó' }).waitFor();
      assert.equal(await etapaNaCabeca(), 'entrada');
      assert.doesNotMatch(await naCabeca(), /Produzindo/);
      ok('depois do Sair do card no Hoje, a cabeça do card aberto mostra o card na Entrada (#567)');
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await esperarNaCabeca('produzindo');
      await dialogo.locator('.pa-sair-do-card').waitFor();
      ok('o Desfazer do Sair do card põe a Lia de volta, em Produzindo');
      // o Reabrir: o card entregue volta à Entrada com a Lia, e reaparece nas Demandas dela
      await dialogo.locator('.prod-mudar.entregar').click();
      await esperarNaCabeca('entregue');
      await p.waitForFunction(() => ![...document.querySelectorAll('[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Cozinha de Vó')));
      await dialogo.locator('.prod-mudar.reabrir').click();
      await esperarNaCabeca('entrada');
      await p.locator('.desfazer', { hasText: 'Você reabriu Cozinha de Vó' }).waitFor();
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Cozinha de Vó')));
      ok('o Reabrir volta o card à Entrada com a Lia, e ele reaparece nas Demandas dela (#567)');
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await esperarNaCabeca('entregue');
      await dialogo.locator('.prod-mudar.reabrir').click();
      await esperarNaCabeca('entrada');
      ok('o Desfazer do Reabrir devolve o card à Entregue');
      // na Entrada, com a Lia: o Produzir o leva de volta a Produzindo, como as próximas partes esperam
      await dialogo.locator('.prod-mudar.produzir').click();
      await esperarNaCabeca('produzindo');
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
      await p.waitForFunction(() => [...document.querySelectorAll('[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Cozinha de Vó')));
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 5. o card aberto e 6. a busca ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      const dialogo = await abrirDasDemandas(p);
      assert.match(await dialogo.innerText(), /Cozinha de Vó/);
      ok('o clique no card abre o card aberto universal das Produções');
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.keyboard.press('/');
      await p.keyboard.type('rio');
      await p.waitForFunction(() => document.querySelectorAll('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-card').length === 1);
      await p.waitForTimeout(400);
      assert.deepEqual(await claquetes(p, 'chegou'), [`Rio Verão ${dm(3)} SP`]);
      // (o vazio das Demandas entra pela vaga, no tempo dele: sob carga, os 400 ms de cima às vezes não bastavam)
      await p.locator('[data-bloco="meus"]', { hasText: 'nada com “rio”' }).waitFor({ timeout: 10_000 });
      assert.match(await p.locator('[data-bloco="meus"]').innerText(), /nada com “rio”/);
      ok('a busca na lupa do topo filtra os grupos');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 7. os 5 estilos, no claro e no escuro ---------- */
    await estilos(b, s, false);
    ok('o Clássico claro: as checagens de coerência e nada vaza');

    /* ---------- 8. o celular ---------- */
    // a etiqueta da campanha no item não rouba o toque da claquete; no meio dela, o toque é dela
    {
      const comoLia = (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: h(LIA), body: JSON.stringify(corpo) }).then((r) => r.json());
      const { campanha } = await comoLia('/campanhas', { nome: 'Fim de Ano' });
      // no Chegou, o card é o item com a etiqueta
      const producoes = [s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Rio Verão%').id];
      await comoLia(`/campanhas/${campanha.id}/producoes`, { producoes, liga: true });
      // com a atração ao lado da claquete, a etiqueta desce para baixo dela
      s.db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?').run('Cozinha de Vó', producoes[0]);
      const { ctx, p, erros } = await abrir(b, s, { celular: true });
      const item = p.locator('.prod-card.item', { has: p.locator('.campanha-abrir') }).first();
      await item.scrollIntoViewIfNeeded();
      await capturar(p, 'hoje-designer-celular-campanha', false);
      // o clique só é anotado, nada abre
      await p.evaluate(() => window.addEventListener('click', (e) => (e.preventDefault(), e.stopImmediatePropagation(), (window.tocado = e.target.closest('.campanha') ? 'campanha' : 'card')), true));
      const tocar = async (x, y) => (await p.touchscreen.tap(x, y), p.evaluate(() => window.tocado));
      const nome = await item.locator('.prod-claquete').boundingBox();
      const pilula = await item.locator('.campanha').boundingBox();
      assert.ok(pilula.y >= nome.y + nome.height - 1, 'a etiqueta fica embaixo da claquete');
      for (const fx of [0.1, 0.4, 0.7])
        for (const fy of [0.2, 0.6, 0.95]) assert.equal(await tocar(nome.x + nome.width * fx, nome.y + nome.height * fy), 'card', `o toque em ${fx}x${fy} do nome da claquete`);
      assert.equal(await tocar(pilula.x + pilula.width / 2, pilula.y + pilula.height / 2), 'campanha', 'o toque na etiqueta');
      // com duas campanhas, a pílula e o "+N" no mesmo centro
      const { campanha: outra } = await comoLia('/campanhas', { nome: 'Verão' });
      await comoLia(`/campanhas/${outra.id}/producoes`, { producoes, liga: true });
      await p.reload();
      const fileira = item.locator('.campanhas.compacta');
      await fileira.locator('.campanha-mais').waitFor();
      await fileira.scrollIntoViewIfNeeded();
      await capturar(p, 'hoje-designer-celular-duas-campanhas', false);
      const desalinho = await fileira.evaluate((e) => {
        const centro = (s) => e.querySelector(s).getBoundingClientRect().top + e.querySelector(s).getBoundingClientRect().height / 2;
        return Math.abs(centro('.campanha') - centro('.campanha-mais'));
      });
      assert.ok(desalinho < 0.6, `a pílula e o "+N" no mesmo centro (${desalinho})`);
      await comoLia(`/campanhas/${outra.id}/producoes`, { producoes, liga: false });
      assert.deepEqual(erros, []);
      await ctx.close();
      await comoLia(`/campanhas/${campanha.id}/producoes`, { producoes, liga: false });
      s.db.prepare('UPDATE producoes SET atracao = NULL WHERE id = ?').run(producoes[0]);
      ok('no celular, o toque no nome da claquete é do card, e o na etiqueta, da campanha');
    }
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
      const ordem = await p.locator('.hoje-grupo').evaluateAll((bs) => bs.map((b) => [b.dataset.bloco, Math.round(b.getBoundingClientRect().top)]));
      assert.deepEqual(ordem.map(([b]) => b), ['meus', 'chegou', 'avisos']);
      assert.ok(ordem.every(([, y], i) => i === 0 || y > ordem[i - 1][1]), 'um embaixo do outro');
      // #561: nada rola para o lado a 390 px
      assert.deepEqual(await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), [390, 390], 'nada rola para o lado a 390 px');
      await coerente(p, `o Hoje no celular ${modo}`);
      ok(`no celular (${modo}), o topo enxuto sem rolar de lado e uma coluna só: Demandas, Chegou e Avisos, nada rola para o lado a 390 px`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 9b. o × dos Avisos, com o desfazer, lembrado ao recarregar (no tablet, com o Chegou embaixo) ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { largura: 1024, segurarOPrazo: true });
      const avisos = '[data-bloco="avisos"]';
      const alteracao = `${avisos} .aviso-curto[data-tipo="alteracao"]`;
      await p.locator(alteracao).waitFor();
      await quieta(p);
      const medida = await movimentoDaVaga(p, { item: alteracao, acao: () => p.locator(`${alteracao} .hoje-aviso-tirar`).click() });
      assert.deepEqual(vagaSemSalto(medida), [], 'o × fecha a vaga do aviso');
      assert.match(await p.locator('.desfazer').innerText(), /Você tirou o aviso de Dora Lima/);
      await desfazerNaCaixinha(p);
      await p.locator(`${alteracao}`).waitFor();
      ok('o × tira o aviso (a vaga fecha), com a caixinha do desfazer; o desfazer devolve');
      await p.locator(`${alteracao} .hoje-aviso-tirar`).click();
      await p.locator('.desfazer').waitFor();
      await p.locator('.desfazer .desfazer-fechar').click();
      await p.waitForTimeout(400);
      await p.reload();
      await p.locator(`${avisos} .aviso-curto[data-tipo="mencao"]`).waitFor();
      assert.equal(await p.locator(alteracao).count(), 0, 'o aviso tirado continua fora ao recarregar');
      ok('a escolha fica lembrada: o aviso tirado não volta ao recarregar');
      // o último aviso: o bloco inteiro fecha a vaga, e o Chegou sobe sem pular
      await quieta(p);
      const ultimo = await movimentoDaVaga(p, { item: avisos, vizinho: '[data-bloco="chegou"]', acao: () => p.locator(`${avisos} .hoje-aviso-tirar`).click(), ms: 900 });
      assert.deepEqual(vagaSemSalto(ultimo), [], 'o grupo dos Avisos fecha a vaga e o Chegou sobe aos poucos');
      await p.locator(avisos).waitFor({ state: 'detached' });
      ok('no tablet, sem avisos, o grupo fecha a vaga e o Chegou sobe');
      await p.locator('.desfazer .desfazer-fechar').click();
      await p.waitForTimeout(400);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrir(b, s, { celular: true });
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(600);
      const ordem = await p.locator('.hoje-grupo').evaluateAll((bs) => bs.map((b) => b.dataset.bloco));
      assert.deepEqual(ordem, ['meus', 'chegou']);
      ok('no celular, sem avisos, o grupo some');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 10. a marca "mudou" (#271) ---------- */
    {
      const mudou = (p) => p.locator('[data-bloco] .prod-card').evaluateAll((cs) => cs.filter((c) => c.querySelector('.vaga-x:not(.saindo) .prod-mudou')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
      const doraMuda = async (corpo) => assert.equal((await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: cozinhaId, ...corpo }) })).status, 200);
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(400);
      assert.deepEqual(await mudou(p), [], 'a Lia já abriu a Cozinha de Vó depois das mudanças da Dora: sem a marca');
      // a Dora marca uma arte no card da Lia: ao ler de novo, a marca aparece só nele
      await p.waitForTimeout(20);
      await doraMuda({ arte: 'AMANHÃ', acao: 'marcar' });
      await p.reload();
      await p.locator('[data-bloco="meus"] .prod-mudou').waitFor();
      assert.deepEqual(await mudou(p), [`Cozinha de Vó ${dm(0)} SP`]);
      assert.equal(await p.locator('[data-bloco="meus"] .prod-mudou').innerText(), 'mudou');
      assert.equal(await p.locator('[data-bloco="meus"] .prod-mudou').getAttribute('class'), 'cu-conversa-novos prod-pedido-novo prod-mudou', 'a etiqueta dos novos, a mesma do "novo"');
      ok('o card que a Dora mudou depois da última abertura ganha a marca "mudou" (a etiqueta dos novos)');
      await coerente(p, 'o Hoje com a marca');
      await capturar(p, 'mudou-computador-claro');
      await p.reload();
      await p.locator('[data-bloco="meus"] .prod-mudou').waitFor();
      ok('a marca continua ao recarregar');
      // abrir pela claquete tira a marca; fechar e recarregar não a traz de volta
      await abrirDasDemandas(p);
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.waitForFunction(() => !document.querySelector('[data-bloco] .vaga-x:not(.saindo) .prod-mudou'));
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
      await p.locator('[data-bloco="meus"] .prod-mudou').waitFor();
      await p.locator('[data-bloco="avisos"] .aviso-curto[data-tipo="alteracao"] .aviso-curto-abre').click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.waitForTimeout(600);
      assert.deepEqual(await mudou(p), [], 'abrir pelo aviso tira a marca');
      await p.reload();
      await p.locator('[data-bloco="avisos"] .aviso-curto').first().waitFor();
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
        await p.locator('[data-bloco="meus"] .prod-mudou').waitFor();
        await coerente(p, `o Hoje com a marca no celular ${modo}`);
        await capturar(p, `mudou-celular-${modo}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      ok('a marca no Clássico claro e no celular: as checagens de coerência e nada vaza');
    }
    /* ---------- 11. as Demandas, o Chegou e os Avisos recolhem (#333) ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      await p.locator('[data-bloco="avisos"]').waitFor();
      const ids = await p.locator('.hoje-grupo').evaluateAll((bs) => bs.map((b) => b.dataset.bloco));
      assert.deepEqual(ids, ['meus', 'chegou', 'avisos'], 'os grupos da Lia');
      const setas = await p.locator('.hoje-grupo').evaluateAll((bs) => bs.map((b) => [b.dataset.bloco, b.querySelector(':scope > .hoje-bloco-cabeca > .prod-grupo-chev')?.getAttribute('aria-expanded') ?? null]));
      assert.deepEqual(setas, [['meus', 'true'], ['chegou', 'true'], ['avisos', 'true']], 'os três grupos com a seta, abertos de início');
      const recolhido = (id) => p.locator(`[data-bloco="${id}"]`).evaluate((b) => b.hasAttribute('data-recolhido'));
      const seta = (id) => p.locator(`[data-bloco="${id}"] .prod-grupo-chev`);
      // o mouse: o clique na cabeça
      await p.locator('[data-bloco="meus"] .hoje-bloco-cabeca h2').click();
      await p.waitForFunction(() => document.querySelector('[data-bloco="meus"]')?.hasAttribute('data-recolhido'));
      assert.equal(await seta('meus').getAttribute('aria-expanded'), 'false');
      assert.equal((await titulos(p))[0], 'Demandas 1', 'recolhido, a cabeça com a Conta');
      ok('o clique na cabeça recolhe as Demandas, que ficam com a contagem');
      // o teclado: a seta com Enter e espaço
      await seta('chegou').focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await p.keyboard.press('Space');
      await p.waitForFunction(() => !document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      assert.equal(await seta('chegou').getAttribute('aria-expanded'), 'false');
      await seta('avisos').focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.querySelector('[data-bloco="avisos"]')?.hasAttribute('data-recolhido'));
      assert.equal(await seta('avisos').getAttribute('aria-expanded'), 'false');
      assert.equal((await titulos(p))[2], 'Avisos 1', 'recolhidos, os Avisos ficam com a contagem');
      ok('pelo teclado, a seta recolhe e abre (Enter e espaço), com o aria-expanded, também nos Avisos');
      await coerente(p, 'o Hoje com os grupos recolhidos');
      // lembrado ao recarregar, por pessoa
      await p.reload();
      await p.locator('[data-bloco="avisos"]').waitFor();
      await p.waitForTimeout(400);
      for (const id of ['meus', 'chegou', 'avisos']) assert.equal(await recolhido(id), true, `${id} lembrado recolhido`);
      assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('promeiro.hoje.recolhidos:lia.moraes@exemplo.com'))), { meus: true, chegou: true, avisos: true });
      ok('a escolha fica lembrada ao recarregar, por pessoa neste navegador');
      // a busca abre todos e mostra o que achou (#638: o grupo sem achado é uma linha só, com o "nada com …")
      await p.keyboard.press('/');
      await p.keyboard.type('Cozinha');
      await p.waitForFunction(() => !document.querySelector('[data-bloco][data-recolhido]:not([data-vazio])'));
      assert.ok(await p.locator('[data-bloco]:not([data-vazio])').count(), 'algum grupo com o achado, aberto');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelector('[data-bloco="meus"]')?.hasAttribute('data-recolhido'));
      ok('a busca abre todos os grupos com achado (o sem achado é uma linha só); sem ela, voltam a recolher');
      await capturar(p, 'recolhidos-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
      for (const [celular, modo] of [[false, 'escuro'], [true, 'claro'], [true, 'escuro']]) {
        const lugar = celular ? 'celular' : 'computador';
        const o = await abrir(b, s, { celular, modo });
        await noBloco(o.p, 'chegou').first().waitFor({ state: 'attached' });
        await o.p.evaluate(() => localStorage.setItem('promeiro.hoje.recolhidos:lia.moraes@exemplo.com', JSON.stringify({ meus: true, avisos: true })));
        await o.p.reload();
        await o.p.locator('[data-bloco="meus"][data-recolhido]').waitFor();
        // o recolhido vem do navegador, antes dos cards: a conferência espera o Chegou chegar
        await noBloco(o.p, 'chegou').first().waitFor();
        await coerente(o.p, `o Hoje com grupos recolhidos no ${lugar} ${modo}`);
        await capturar(o.p, `recolhidos-${lugar}-${modo}`);
        assert.deepEqual(o.erros, []);
        await o.ctx.close();
      }
      ok('as checagens de coerência com os grupos recolhidos, no computador e no celular, no claro e no escuro');
    }
    /* ---------- 12. as colunas: 3 a 1440 px, 2 a 1024 px, 1 a 390 px; e o número da Fila some com a fila vazia ---------- */
    {
      // o Show da Noite nas Demandas também, para as Demandas empilharem dois cards
      const show = s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Show da Noite%').id;
      assert.equal((await fetch(`${s.api}/producoes/etapa`, { method: 'POST', headers: h(LIA), body: JSON.stringify({ producao: show, etapa: 'produzindo' }) })).status, 200, 'a Lia pega o Show da Noite');
      const medir = (p) =>
        p.evaluate(() => {
          const r = (id) => document.querySelector(`[data-bloco="${id}"]`).getBoundingClientRect();
          const pilha = (id) => document.querySelector(`[data-bloco="${id}"]`).closest('.hoje-pilha').getBoundingClientRect();
          const cards = [...document.querySelectorAll('[data-bloco="meus"] .vaga-y:not(.saindo) .prod-card')].map((c) => c.getBoundingClientRect());
          return {
            pos: Object.fromEntries(['meus', 'chegou', 'avisos'].map((id) => [id, { x: Math.round(r(id).left), y: Math.round(r(id).top), fim: Math.round(r(id).bottom) }])),
            // nenhuma coluna estica: a pilha termina onde termina o que tem dentro (no tablet, os Avisos levam o
            // intervalo até o Chegou na margem de baixo)
            esticada: ['meus', 'chegou', 'avisos'].filter((id) => {
              const margem = parseFloat(getComputedStyle(document.querySelector(`[data-bloco="${id}"]`)).marginBottom) || 0;
              return Math.abs(pilha(id).bottom - r(id).bottom - margem) > 1;
            }),
            empilhados: cards.every((c, i) => i === 0 || (Math.abs(c.left - cards[0].left) <= 1 && c.top > cards[i - 1].top)),
            largura: [innerWidth, document.documentElement.scrollWidth],
            // os títulos da Agenda (o ícone e a serifa), as cabeças na mesma altura
            cabecas: ['meus', 'chegou', 'avisos'].map((id) => {
              const c = document.querySelector(`[data-bloco="${id}"] > .hoje-bloco-cabeca`);
              const t = c.matches('h2') ? c : c.querySelector('h2');
              return [Math.round(c.getBoundingClientRect().height), t.classList.contains('titulo-da-agenda'), !!t.querySelector('svg')];
            }),
            // o cartão de grupo do Chegou e dos Avisos: a cabeça dentro, a seta na ponta, os itens em linhas com o fio
            // e a borda esquerda do título (o ícone) igual à do primeiro item (a bolinha)
            cartoes: Object.fromEntries(
              ['meus', 'chegou', 'avisos'].map((id) => {
                const g = document.querySelector(`[data-bloco="${id}"]`);
                const cg = g.getBoundingClientRect();
                const cabeca = g.querySelector(':scope > .hoje-bloco-cabeca');
                const titulo = cabeca.querySelector('h2');
                const seta = cabeca.querySelector('.prod-grupo-chev');
                const itens = [...g.querySelectorAll('.hoje-grupo-corpo.em-linhas > .hoje-lista > .vaga-y:not(.saindo) :is(.prod-card.item, .aviso-curto)')];
                // as Demandas: os cards inteiros, o primeiro começa na mesma linha vertical do título
                const primeiro = id === 'meus' ? g.querySelector('.hoje-grupo-corpo.em-cards .prod-card.leve') : itens[0].querySelector(':scope > :is(.bolinha-estado, .cu-bolinha)');
                const letra = getComputedStyle(titulo).fontSize;
                const corpo = getComputedStyle(g.querySelector('.hoje-grupo-corpo'));
                return [
                  id,
                  {
                    cartao: g.classList.contains('cartao-do-grupo') && getComputedStyle(g).borderTopLeftRadius === '14px' && getComputedStyle(g).borderTopStyle === 'solid',
                    semCaixaDentro: corpo.borderTopStyle === 'none' && corpo.backgroundColor === 'rgba(0, 0, 0, 0)',
                    titulo: Math.round(titulo.getBoundingClientRect().left * 10) / 10,
                    item: Math.round(primeiro.getBoundingClientRect().left * 10) / 10,
                    letra,
                    fio: id === 'meus' || itens.slice(1).every((i) => getComputedStyle(i.closest('li')).boxShadow.includes('-1px')),
                    seta: seta && { depoisDoTitulo: seta.getBoundingClientRect().left > titulo.getBoundingClientRect().right, ultima: cabeca.lastElementChild === seta, ateABorda: Math.round(cg.right - seta.getBoundingClientRect().right) },
                  },
                ];
              }),
            ),
          };
        });
      const alinhamentos = [];
      for (const [largura, celular] of [[1440, false], [1024, false], [390, true]]) {
        for (const modo of ['claro', 'escuro']) {
          const { ctx, p, erros } = await abrir(b, s, { largura, celular, modo });
          await p.locator('[data-bloco="avisos"]').waitFor();
          await quieta(p);
          const m = await medir(p);
          const { meus, chegou, avisos } = m.pos;
          if (largura === 1440) {
            assert.ok(meus.y === chegou.y && chegou.y === avisos.y && meus.x < chegou.x && chegou.x < avisos.x, `três colunas a 1440 px: ${JSON.stringify(m.pos)}`);
          } else if (largura === 1024) {
            assert.ok(meus.y === avisos.y && meus.x < avisos.x && chegou.x === avisos.x && chegou.y > avisos.fim, `duas colunas a 1024 px, os Avisos em cima do Chegou: ${JSON.stringify(m.pos)}`);
          } else {
            assert.ok(meus.x === chegou.x && chegou.x === avisos.x && meus.fim < chegou.y && chegou.fim < avisos.y, `uma coluna a 390 px: ${JSON.stringify(m.pos)}`);
          }
          assert.deepEqual(m.esticada, [], `${largura} px: nenhuma coluna estica`);
          assert.ok(m.cabecas.every(([a, titulo, icone]) => a === m.cabecas[0][0] && titulo && icone), `${largura} px: os três títulos da Agenda, com o ícone, na mesma altura: ${JSON.stringify(m.cabecas)}`);
          assert.ok(m.empilhados, `${largura} px: as Demandas empilhadas`);
          for (const [id, c] of Object.entries(m.cartoes)) {
            assert.ok(c.cartao && c.semCaixaDentro, `${largura} px: ${id} no cartão de grupo, sem caixa dentro: ${JSON.stringify(c)}`);
            assert.ok(Math.abs(c.titulo - c.item) <= 0.5, `${largura} px: o título de ${id} e o primeiro item na mesma linha vertical: ${JSON.stringify(c)}`);
            assert.ok(c.fio, `${largura} px: os itens de ${id} em linhas com o fio`);
          }
          for (const [id, c] of Object.entries(m.cartoes)) {
            assert.ok(c.seta && c.seta.depoisDoTitulo && c.seta.ultima && c.seta.ateABorda <= 18, `${largura} px: a seta de ${id} na ponta direita: ${JSON.stringify(c.seta)}`);
            // o título do modelo: 24 px no computador e no tablet, 22 px no celular, igual nos três
            assert.equal(c.letra, celular ? '22px' : '24px', `${largura} px: o título de ${id} no tamanho do modelo`);
          }
          alinhamentos.push(`${largura} px ${modo}: Demandas ${m.cartoes.meus.titulo}/${m.cartoes.meus.item}, Chegou ${m.cartoes.chegou.titulo}/${m.cartoes.chegou.item}, Avisos ${m.cartoes.avisos.titulo}/${m.cartoes.avisos.item}`);
          assert.equal(m.largura[1], m.largura[0], `${largura} px: nada rola para o lado`);
          await coerente(p, `as colunas a ${largura} px no ${modo}`);
          await capturar(p, `colunas-${largura}-${modo}`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
      }
      ok('três colunas a 1440 px, duas a 1024 px (os Avisos em cima do Chegou) e uma a 390 px; nenhuma estica, as Demandas empilhadas, nada rola de lado');
      ok(`os três grupos no cartão de grupo, a seta de cada um na ponta, o título de 24/22 px, o título e o primeiro item na mesma linha vertical (título/item, em px): ${alinhamentos.join('; ')}`);
      // só os ícones (a 1024 px os nomes não cabem): o número no canto do ícone da Fila
      {
        const { ctx, p } = await abrir(b, s, { largura: 1024 });
        await p.locator('.caminhos-do-topo > a.topo-agenda .caminho-conta').first().waitFor();
        await quieta(p);
        const canto = await p.evaluate(() => {
          const a = document.querySelector('.caminhos-do-topo > a.topo-agenda');
          const icone = a.querySelector('.caminho-icone').getBoundingClientRect();
          const conta = a.querySelector('.caminho-conta.no-icone');
          const r = conta.getBoundingClientRect();
          return { nomes: a.closest('nav').dataset.nomes, visivel: getComputedStyle(conta).opacity, noCanto: r.left > icone.left + icone.width / 2 && r.top < icone.top + icone.height / 2 };
        });
        if (canto.nomes !== 'todos') {
          assert.deepEqual([canto.visivel, canto.noCanto], ['1', true], `só os ícones: o número no canto do ícone: ${JSON.stringify(canto)}`);
          ok('só com os ícones, o número da Fila no canto do ícone');
        }
        await ctx.close();
        const cel = await abrir(b, s, { celular: true });
        await cel.p.locator('.caminhos-do-topo > a.topo-agenda .caminho-conta.no-icone').waitFor();
        assert.equal(await cel.p.locator('.caminhos-do-topo > a.topo-agenda .caminho-conta.no-icone').evaluate((c) => getComputedStyle(c).opacity), '1', 'no celular, o número no canto do ícone');
        await capturar(cel.p, 'topo-celular-fila', false);
        await cel.ctx.close();
        ok('no celular, o número da Fila no canto do ícone');
      }
      // a fila vazia: o número some
      s.db.prepare('DELETE FROM roteiros').run();
      const { ctx, p, erros } = await abrir(b, s);
      await noBloco(p, 'meus').first().waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.caminhos-do-topo .caminho-conta').count(), 0, 'com a fila vazia, o número some');
      assert.equal(await p.locator('.caminhos-do-topo > a[aria-description]').count(), 0, 'sem a frase da Fila');
      await capturar(p, 'fila-vazia-computador-claro', false);
      assert.deepEqual(erros, []);
      await ctx.close();
      ok('com a fila vazia, o número some da aba');
    }
    /* ---------- 13. os Avisos como lugar único, a marca "mudou" desde a entrada e a alteração aberta (#572) ---------- */
    {
      // o Show da Noite: a Lia entrou nele no passo 12 (pelo Produzir) e nunca o abriu
      const show = s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Show da Noite%').id;
      const { ctx, p, erros } = await abrir(b, s);
      await p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"]`).waitFor();
      await p.waitForTimeout(400);
      const marcasDe = (p, inicio) => p.locator('[data-bloco="meus"] .prod-card').evaluateAll((cs, inicio) => {
        const c = cs.find((x) => x.querySelector('.prod-claquete')?.textContent?.trim().startsWith(inicio));
        return [...(c?.querySelectorAll('.prod-leve-marcas .vaga-x:not(.saindo) .vaga-dentro > *') ?? [])].map((m) => m.textContent.trim());
      }, inicio);
      assert.deepEqual(await marcasDe(p, 'Show da Noite'), [], 'o card sem alteração aberta e sem mudança: nenhuma etiqueta');
      assert.ok((await marcasDe(p, 'Cozinha de Vó')).some((m) => /^(\d+ alterações|alteração)$/.test(m)), 'o card com alteração aberta tem a etiqueta');
      ok('o card leve com alteração aberta tem a etiqueta, e o sem alteração, nenhuma');
      // a Dora marca uma arte do Show da Noite: a marca "mudou" aparece sem a Lia ter aberto o card
      await new Promise((ok) => setTimeout(ok, 20));
      assert.equal((await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: show, arte: 'HOJE', acao: 'marcar' }) })).status, 200);
      // a V2 do roteiro do Show da Noite fica com o card (o roteiro ligado e a versão nova gravada)
      const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] };
      const meta = { claquete: `Show da Noite ${dm(1)} SP`, titulo: 'Show da Noite', programa: 'Show da Noite', praca: 'SP', revisar: ['redator'] };
      const gravar = (m, revisao) => fetch(`${s.api}/roteiros/roteiro-show`, { method: 'PUT', headers: h(CHEFE), body: JSON.stringify({ roteiro: { id: 'roteiro-show', meta: m, doc, revisao, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), publico: true }, nArtes: 1 }) });
      assert.ok((await gravar(meta, 1)).ok, 'o roteiro do Show da Noite');
      s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('roteiro-show', show);
      const antes = await p.locator('[data-bloco="avisos"] .aviso-curto').count();
      assert.ok((await gravar({ ...meta, versao: 2 }, 2)).ok, 'a V2 do roteiro');
      // a vaga do aviso novo abre aos poucos (os Avisos releem quando a aba volta a ficar à vista)
      const versao = '[data-bloco="avisos"] .vaga-y:not(.saindo) .aviso-curto[data-tipo="versao"]';
      const medida = await movimentoDaVaga(p, { item: versao, acao: () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))), ms: 1500 });
      assert.deepEqual(vagaSemSalto(medida), [], 'o aviso da V2 entra pela vaga');
      assert.equal(await p.locator('[data-bloco="avisos"] .vaga-y:not(.saindo) .aviso-curto').count(), antes + 1);
      const texto = (await p.locator(versao).innerText()).replace(/\s+/g, ' ');
      assert.match(texto, /passou o roteiro para a V2/);
      assert.match(texto, /em Show da Noite/);
      assert.doesNotMatch(texto, /V1|\bA\b/, 'nem "V1" nem "A"');
      ok('a V2 do roteiro chega aos Avisos ("passou o roteiro para a V2"), entrando pela vaga, sem "V1"');
      await p.reload();
      await p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"] .prod-mudou`).waitFor();
      ok('o card em que a Lia entrou e nunca abriu ganha a marca "mudou"');
      await coerente(p, 'o Hoje com a V2 nos Avisos');
      await capturar(p, '572-hoje-designer-computador-claro');
      // abrir pelo aviso da V2 leva ao card e tira a marca
      await p.locator(`${versao} .aviso-curto-abre`).click();
      await p.locator('[role="dialog"] .cu-cabeca').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('[role="dialog"]').waitFor({ state: 'detached' });
      await p.waitForFunction((id) => !document.querySelector(`[data-bloco="meus"] .prod-card[data-producao="${id}"] .vaga-x:not(.saindo) .prod-mudou`), show);
      await p.reload();
      await p.locator(versao).waitFor();
      await p.waitForTimeout(600);
      assert.equal(await p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"] .prod-mudou`).count(), 0, 'e ela não volta ao recarregar');
      ok('abrir pelo aviso da V2 leva ao card e tira a marca; o aviso fica até o ×');
      assert.deepEqual(erros, []);
      await ctx.close();
      // a marca de novo, para as capturas com o "mudou" e a alteração aberta juntas
      await new Promise((ok) => setTimeout(ok, 20));
      assert.equal((await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: h(DORA), body: JSON.stringify({ producao: show, arte: 'trocar a cor do selo', acao: 'incluir', alteracao: true }) })).status, 200);
      for (const { tema: modo, aparelho } of variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'] })) {
        const o = await abrir(b, s, { modo, celular: aparelho === 'celular' });
        await o.p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"] .prod-leve-alteracao`).waitFor();
        await o.p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"] .prod-mudou`).waitFor();
        await coerente(o.p, `o Hoje com a V2 e a alteração aberta no ${aparelho} ${modo}`);
        await capturar(o.p, `572-hoje-designer-${aparelho}-${modo}`);
        // o card leve de perto, com o "mudou" e a alteração aberta
        if (CAPTURAS && aparelho === 'computador') await o.p.locator(`[data-bloco="meus"] .prod-card[data-producao="${show}"]`).screenshot({ path: join(CAPTURAS, `572-card-leve-${modo}.png`) });
        assert.deepEqual(o.erros, []);
        await o.ctx.close();
      }
      ok('o "mudou" e a alteração aberta juntos no card leve, no claro e no escuro, no computador e no celular: as checagens de coerência');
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
