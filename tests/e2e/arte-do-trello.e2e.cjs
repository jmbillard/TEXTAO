// Ponta a ponta do #340 (do Trello ao card) e da cópia das artes do #487, rodado à parte do vitest:
// `npm run e2e:arte-do-trello`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos e
// o aviso do Trello ligado (o webhook assinado, de mentira). Nomes, e-mails, cards e claquetes fictícios.
// #487 (ADR 0014): nada volta do card nem do Trello ao roteiro.
// - A Juliana renomeia no Trello o item "AO VIVO HOJE" do card do Show para "AO VIVO HOJE NA TV": o aviso chega, a arte
//   do card (a cópia) ganha o nome novo, o texto do roteiro fica como estava e nada marca "mudou" (o card aberto da
//   designer e do editor, no computador e no celular, no claro e no escuro; o Hoje da Dora).
// - A revisão do roteiro (o editor e a designer) e a escrita da Chefe mostram a dica "no card: X", só para ler, depois da
//   arte cujo nome no card é outro; nada riscado, nenhuma sugestão ao redator. Renomear na lista da revisão muda o card.
// - Renomear no card a arte que só está no card é igual às outras (sem o "só no card").
// - O roteiro muda a arte mexida: o card fica com o nome dele, a linha do tempo conta ("o roteiro mudou esta arte para
//   X") com o "usar a do roteiro", que leva o nome do roteiro ao card e ao Trello.
// - A versão nova pelo upload antigo (o herdarDe) fica com o card e, quando a revisão envia, o card do Trello falso ganha
//   o PDF e o comentário "V2 enviada por …", como o fluxo antigo.
// Nada de unha nem de ✓ verde, nada vaza.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:arte-do-trello
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { aprovadoNoBanco } = require('./aprovado.cjs');
const { checksVerdes } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:arte-do-trello');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const CARLA = 'carla.duarte@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA_DO_AVISO = '/api/trello/aviso';

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CARD = 'c0ffee000000000000000340';
const SHOW = `Show da Tarde ${diaMes(mais(hoje, 2))} SP`;
const ROT = 'rotshow340';
const NOVO = 'rotshow340v2';
const ESC = 'escshow364';

const EDITORES = { Carla: { id: 'recEdCarla', title: 'Carla Duarte' } };
const PAUTA = [{ id: 'recPtShow', fields: { claquete: SHOW, key: SHOW.toUpperCase(), editor: 'Carla Duarte', data: sp(hoje, '00:00'), expediente_inicio: sp(hoje, '06:00'), expediente_fim: sp(hoje, '15:00'), anotacao: null, alterado_em: sp(hoje, '05:00') } }];
const ARTE = [{ id: 'recArShow', fields: { card_ID: CARD, claquete: SHOW, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'AO VIVO HOJE | PAREDAO | VINHETA EXTRA', artes_quantidade: 3, praca: 'SP', filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } }];

const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x[0], marks: [{ type: 'arte', attrs: { id: x[1], subtipo: '', sugerido: false } }] })) });
const DOC = { type: 'doc', content: [P('LOC: HOJE TEM O SHOW, '), P(['AO VIVO HOJE', 'a1']), P('LOC: E NO FIM, O '), P(['PAREDAO', 'a2']), P('LOC: NÃO PERCA.')] };

async function entrar(navegador, url, email, hash, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  if (process.env.DEPURAR) p.on('console', (m) => m.type() === 'error' && console.log('[navegador]', m.text().slice(0, 600)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
async function nasProducoes(navegador, url, email, hash, opcoes) {
  const e = await entrar(navegador, url, email, hash, opcoes);
  await e.p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
  await e.p.waitForTimeout(700);
  const recolhido = e.p.locator('.prod-bloco.recolhido[data-praca="SP"]');
  if (await recolhido.count()) {
    await recolhido.click();
    await e.p.waitForTimeout(700);
  }
  return e;
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
async function abrirCard(p, texto) {
  await p.locator('.vaga-y:not(.saindo) .prod-card', { has: p.locator('.prod-claquete-texto', { hasText: texto }) }).first().click();
  const dialogo = p.getByRole('dialog');
  await dialogo.locator('.cu-corpo-do-card').waitFor();
  await p.waitForTimeout(500);
  return dialogo;
}
async function coerente(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de ✓ verde`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('body *')].filter((e) => {
      const c = getComputedStyle(e);
      return (parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
    }).map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
  // #487: nada da marca "mudou" na arte nem do riscado no texto; a dica "no card" não passa da caixa do texto
  assert.equal(await p.locator('.pa-arte-mudou, .arte-antes-no-texto, .troca-riscada').count(), 0, `${onde}: sem marca "mudou" nem riscado`);
  const vaza = await p.evaluate(() =>
    [...document.querySelectorAll('.dica-no-card')].filter((d) => {
      const caixa = d.closest('.texto, .texto-escrita')?.getBoundingClientRect();
      const r = d.getBoundingClientRect();
      return caixa && (r.right > caixa.right + 1 || r.left < caixa.left - 1);
    }).length,
  );
  assert.equal(vaza, 0, `${onde}: a dica não vaza`);
}

/** A marca "mudou" do card do Hoje (#271): a mesma peça (as classes) e o mesmo desenho (a tinta cheia, não o vermelho). */
async function mesmaDoHoje(marca, onde) {
  const c = await marca.evaluate((e) => ({ classes: [...e.classList], fonte: getComputedStyle(e).fontSize, fundo: getComputedStyle(e).backgroundColor, tinta: getComputedStyle(document.body).getPropertyValue('--tinta') }));
  assert.ok(c.classes.includes('cu-conversa-novos') && c.classes.includes('prod-mudou'), `${onde}: a EtiquetaMudou (${c.classes.join(' ')})`);
  assert.equal(c.fonte, '11px', `${onde}: o tamanho da marca do Hoje`);
  assert.ok(!/^rgb\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}\)$/.test(c.fundo), `${onde}: não é a etiqueta vermelha (${c.fundo})`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    EDICAO_producao: PAUTA,
    ARTE_producao: ARTE,
    editores: [{ id: 'recEdCarla', fields: { editor: 'Carla Duarte', email: CARLA } }],
    KEY_editores: [],
    // #418: a Juliana está no cadastro com o id do membro do Trello; o Trello manda outro nome ("Juliana Ficticia")
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, designer_ID: 'membroDora', status: 'ativo' } }, { id: 'recDesJu', fields: { designer: 'Juliana Moraes', email: 'juliana.moraes@exemplo.com', designer_ID: 'membroJu', status: 'ativo' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: o checklist do card do Show, e o que o PROMeiro escreve (o nome do item, o anexo, o comentário)
  const itens = [
    { id: 'item1', name: 'AO VIVO HOJE', state: 'incomplete' },
    { id: 'item2', name: 'PAREDAO', state: 'incomplete' },
    // #364: a arte que só está no card (não está no texto do roteiro)
    { id: 'item3', name: 'VINHETA EXTRA', state: 'incomplete' },
  ];
  const escritas = [];
  const buscar = async (u, init = {}) => {
    if (new URL(u).origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(u, init);
    const url = new URL(u);
    const metodo = init.method ?? 'GET';
    const c = url.pathname.replace(/^\/1/, '');
    const lista = [{ id: 'lista1', name: 'ARTES PRODUZIDAS', checkItems: itens }];
    if (metodo !== 'GET') {
      const form = init.body instanceof FormData ? init.body : null;
      escritas.push({ metodo, caminho: c, texto: url.searchParams.get('text') ?? '', nome: url.searchParams.get('name') ?? form?.get('name') ?? '' });
    }
    if (metodo === 'GET' && /^\/cards\/[^/]+\/checklists$/.test(c)) return Response.json(lista);
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: CARD, closed: false, idBoard: 'quadroE2e', checklists: lista, attachments: [] });
    const it = /^\/cards\/[^/]+\/checkItem\/([^/]+)$/.exec(c);
    if (it && metodo === 'PUT') {
      const i = itens.find((x) => x.id === it[1]);
      if (i && url.searchParams.get('name')) i.name = url.searchParams.get('name');
      return Response.json(i ?? {});
    }
    if (metodo === 'POST' && /\/attachments$/.test(c)) return Response.json({ id: 'anexo1' });
    if (metodo === 'POST' && /\/actions\/comments$/.test(c)) return Response.json({ id: 'comentario1' });
    if (metodo === 'POST' && /^\/webhooks/.test(c)) return Response.json({ id: 'webhook1' });
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(c) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const aviso = { TRELLO_AVISO: '1', TRELLO_SEGREDO: SEGREDO, PROMEIRO_URL: `${PROMEIRO}/` };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas, ...aviso }, consultar: teable.consultar, buscar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas, ...aviso, TRELLO_QUADRO: 'quadroE2e' };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros, env });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  const chefe = como(CHEFE);
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[DORA, 'Dora Lima', 'designer'], [CARLA, 'Carla Duarte', 'editor']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const email of [CHEFE, DORA, CARLA]) await como(email)('/eu/tour', { method: 'POST' });
  // o roteiro do Show, já no Trello (o card), e a Produção ligada a ele
  const meta = { claquete: SHOW, titulo: 'Show da Tarde', programa: '', dataExibicao: mais(hoje, 2), praca: 'SP', status: 'rascunho' };
  // #364: o roteiro do Show é a cópia da fila do escrito da Chefe (o Enviar do escrito, #194)
  assert.equal((await chefe('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ESC, titulo: 'Show da Tarde' }) })).status, 201, 'o escrito');
  const escrito = await (await chefe(`/roteiros/${ESC}`)).json();
  assert.equal((await chefe(`/roteiros/${ESC}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...escrito, doc: DOC }, nArtes: 2 }) })).status, 200);
  // #426: só o aprovado vai para a fila pelo Enviar
  aprovadoNoBanco(s.db, ESC);
  assert.equal((await chefe(`/roteiros-escritos/${ESC}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta, doc: DOC }, copia: ROT }) })).status, 201, 'o Enviar do escrito');
  s.db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(ROT, CARD, `https://trello.com/c/${CARD}`, em, CHEFE);
  // o envio foi arrumado no banco depois da carga da subida: começar do zero (#375: o recarregar só roda com o
  // PROMeiro vazio), para a carga ligar a Produção ao Roteiro pelo envio
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await chefe('/producoes/recarregar', { method: 'POST' })).status, 200, 'a carga das Produções');
  const producao = s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(CARD).id;
  const aberta = async () => (await chefe(`/producoes/aberta?producao=${producao}`)).json();
  await aberta();

  // a Juliana renomeia o item no Trello: o aviso chega
  itens[0].name = 'AO VIVO HOJE NA TV';
  const texto = JSON.stringify({
    action: {
      id: 'acao340e2e',
      type: 'updateCheckItem',
      date: new Date(Date.now() - 60_000).toISOString(),
      memberCreator: { id: 'membroJu', fullName: 'Juliana Ficticia', username: 'juficticia' },
      data: { board: { id: 'quadroE2e' }, card: { id: CARD }, checkItem: { id: 'item1', name: 'AO VIVO HOJE NA TV' }, old: { name: 'AO VIVO HOJE' } },
    },
  });
  const r = await fetch(`${s.api.replace(/\/api$/, '')}${ROTA_DO_AVISO}`, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + PROMEIRO + ROTA_DO_AVISO).digest('base64') } });
  assert.equal(r.status, 200, 'o aviso do Trello');
  await s.app.avisosEmDia();
  await s.app.avisosEmDia();
  // #487: nada volta ao roteiro: o texto fica como estava; a arte do card (a cópia) leva o nome novo, sem marca "mudou"
  const textoDo = async (id) => (await (await chefe(`/roteiros/${id}`)).json()).doc;
  const artesDoTexto = (doc) => {
    const nomes = [];
    JSON.stringify(doc, (k, v) => {
      if (v && v.type === 'text' && (v.marks ?? []).some((m) => m.type === 'arte')) nomes.push(v.text);
      return v;
    });
    return nomes;
  };
  assert.deepEqual(artesDoTexto(await textoDo(ROT)), ['AO VIVO HOJE', 'PAREDAO'], '#487: o texto do roteiro não muda');
  const daArte = (await aberta()).artesDoCard.find((a) => a.nome === 'AO VIVO HOJE NA TV');
  assert.ok(daArte, 'a arte do card com o nome do Trello');
  assert.equal(daArte.mudou, undefined, '#487: sem a marca "mudou" na arte');
  assert.equal(daArte.origem, 'AO VIVO HOJE', 'a origem no roteiro fica guardada');
  console.log('ok: o item renomeado no Trello muda só a cópia do card (o texto fica)');

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // o card aberto: a designer e o editor, no computador e no celular, no claro e no escuro, com a arte renomeada no card
    for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        for (const [quem, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']]) {
          const { ctx, p, erros } = await nasProducoes(navegador, s.url, email, hash, { ...opcoes, colorScheme: tema });
          const card = await abrirCard(p, 'Show da Tarde');
          // o editor começa com as Artes recolhidas: o resumo é só a conta (#459: sem os nomes das artes)
          const recolhida = card.locator('.cu-secao.fechada[data-secao="artes"]');
          if (await recolhida.count()) {
            assert.match(await recolhida.locator('.cu-resumo').innerText(), /^\d+( de \d+)? artes?$/, `${quem} ${nome}: a conta no resumo das Artes`);
            await capturar(p, `card-${quem}-${nome}-recolhida`);
            await recolhida.locator('.cu-rotulo button').click();
            await p.waitForTimeout(500);
          }
          const arte = card.locator('.pa-arte[data-arte="AO VIVO HOJE NA TV"] >> visible=true').first();
          await arte.waitFor();
          await arte.scrollIntoViewIfNeeded();
          await coerente(p, `${quem} ${nome}, o card`);
          await capturar(p, `card-${quem}-${nome}`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
      }
    console.log('ok: o card com a arte renomeada, sem marca, para a designer e o editor');

    // o Hoje da Dora (a designer do card): a pílula com o nome do card, sem a marca na arte
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, DORA, '#/', { colorScheme: 'light' });
      const chip = p.locator('.hoje-artes .pa-arte[data-arte="AO VIVO HOJE NA TV"]').first();
      await chip.waitFor({ timeout: 15000 });
      // a marca "mudou" do card do Hoje (#271) fica; é a mesma peça de sempre
      const doCard = p.locator('.hoje-bloco .prod-card .prod-identidade .prod-mudou');
      if (await doCard.count()) {
        assert.equal(await doCard.first().getAttribute('class'), 'cu-conversa-novos prod-pedido-novo prod-mudou');
        await mesmaDoHoje(doCard.first(), 'o Hoje');
      }
      await coerente(p, 'o Hoje da Dora');
      await capturar(p, 'hoje-designer-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: o Hoje de quem é do card, com o nome do card');

    // a Carla (o editor, que não é do card) abre a revisão: a dica, e nada riscado
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, CARLA, `#/r/${ROT}`, { colorScheme: 'light' });
      const dica = p.locator('.texto .dica-no-card').first();
      await dica.waitFor({ timeout: 15000 });
      assert.equal(await dica.innerText(), 'no card: AO VIVO HOJE NA TV');
      assert.equal(await dica.getAttribute('contenteditable'), 'false', 'só para ler');
      assert.equal(await p.locator('.texto del, .texto .prod-mudou, .texto .arte-mudou-no-texto').count(), 0, '#487: nada riscado nem marca "mudou" no texto');
      assert.deepEqual(await p.locator('.texto u.arte').evaluateAll((us) => us.map((u) => u.textContent)), ['AO VIVO HOJE', 'PAREDAO'], 'as marcas com o nome do roteiro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: a revisão do editor, com a dica "no card"');
    // a Dora abre a revisão: a dica; renomear na lista da revisão muda o card e não o texto
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, DORA, `#/r/${ROT}`, { colorScheme: 'light' });
      await p.locator('.texto .dica-no-card').first().waitFor({ timeout: 15000 });
      assert.equal(await p.locator('.pa-arte-mudou').count(), 0, '#487: sem marca "mudou" na lista das artes');
      const paredao = p.locator('.pa-arte[data-arte="PAREDAO"] button.txt >> visible=true').first();
      await paredao.click();
      await p.keyboard.press('ControlOrMeta+A');
      await p.keyboard.type('PAREDAO AO VIVO');
      await p.keyboard.press('Enter');
      await p.locator('.pa-arte[data-arte="PAREDAO AO VIVO"] >> visible=true').first().waitFor();
      await p.waitForFunction(() => [...document.querySelectorAll('.texto .dica-no-card')].some((d) => d.textContent === 'no card: PAREDAO AO VIVO'), null, { timeout: 8000 });
      assert.deepEqual(await p.locator('.texto .dica-no-card').evaluateAll((ds) => ds.map((d) => d.textContent)), ['no card: AO VIVO HOJE NA TV', 'no card: PAREDAO AO VIVO']);
      assert.equal(await p.locator('.texto del').count(), 0, '#487: nada riscado');
      assert.deepEqual(artesDoTexto(await textoDo(ROT)), ['AO VIVO HOJE', 'PAREDAO'], '#487: a lista da revisão não reescreve o texto');
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `a revisão ${tema}`);
        await capturar(p, `revisao-designer-computador-${tema === 'dark' ? 'escuro' : 'claro'}-dica-no-card`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    if (CAPTURAS) {
      const { ctx, p } = await entrar(navegador, s.url, DORA, `#/r/${ROT}`, { ...devices['iPhone 13'], colorScheme: 'light' });
      const dica = p.locator('.texto .dica-no-card').first();
      await dica.waitFor({ timeout: 15000 });
      await dica.scrollIntoViewIfNeeded();
      await coerente(p, 'a revisão no celular');
      await capturar(p, 'revisao-designer-celular-claro-dica-no-card');
      await ctx.close();
    }
    assert.ok((await aberta()).artesDoCard.every((a) => !a.mudou), '#487: nenhuma arte com marca');
    console.log('ok: renomear na lista da revisão muda o card, com a dica no texto');

    // #487: renomear no card a arte que só está no card: a caixinha de sempre, sem o "só no card"
    {
      const { ctx, p, erros } = await nasProducoes(navegador, s.url, DORA, '#/designer/producoes', { colorScheme: 'light' });
      const card = await abrirCard(p, 'Show da Tarde');
      await card.locator('.pa-arte[data-arte="VINHETA EXTRA"] button.txt').click();
      await p.keyboard.press('ControlOrMeta+A');
      await p.keyboard.type('VINHETA DO SHOW');
      await p.keyboard.press('Enter');
      const caixinha = p.locator('.desfazer');
      await caixinha.filter({ hasText: 'VINHETA DO SHOW' }).waitFor({ timeout: 10000 });
      assert.match(await caixinha.innerText(), /VINHETA EXTRA\s*virou\s*VINHETA DO SHOW/);
      assert.doesNotMatch(await caixinha.innerText(), /só no card/);
      await coerente(p, 'o card com a caixinha');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: a arte que só está no card renomeia como as outras');

    // #487: o escrito da Chefe não recebe sugestão do card nem do Trello; a dica "no card" aparece na escrita
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, CHEFE, `#/roteiros/${ESC}`, { colorScheme: 'light' });
      await p.locator('.texto-escrita .dica-no-card').first().waitFor({ timeout: 20000 });
      assert.deepEqual(await p.locator('.texto-escrita .dica-no-card').evaluateAll((ds) => ds.map((d) => d.textContent)), ['no card: AO VIVO HOJE NA TV', 'no card: PAREDAO AO VIVO']);
      assert.equal(await p.locator('.balao-sugestao').count(), 0, '#487: sem sugestão ao redator');
      assert.deepEqual(await p.locator('.texto-escrita u.arte').evaluateAll((us) => us.map((u) => u.textContent)), ['AO VIVO HOJE', 'PAREDAO'], 'o escrito com os nomes dele');
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `o escrito com a dica ${tema}`);
        await capturar(p, `escrito-redator-computador-${tema === 'dark' ? 'escuro' : 'claro'}-dica-no-card`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: o escrito sem sugestão, com a dica "no card"');

    // #487: o roteiro muda a arte mexida (AO VIVO HOJE → AO VIVO AGORA): o card fica com o nome dele, a linha do tempo
    // conta e oferece o "usar a do roteiro"
    {
      const agora = await (await chefe(`/roteiros/${ROT}`)).json();
      const doc = JSON.parse(JSON.stringify(agora.doc).replace('"AO VIVO HOJE"', '"AO VIVO AGORA"'));
      assert.equal((await chefe(`/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...agora, doc }, nArtes: 2 }) })).status, 200, 'o roteiro muda a arte');
      const a = await aberta();
      assert.equal(a.artesDoCard[0].nome, 'AO VIVO HOJE NA TV', 'a mexida fica com o nome do card');
      assert.ok(a.eventos.some((e) => e.tipo === 'arte-mantida' && e.antes === 'AO VIVO AGORA' && e.depois === 'AO VIVO HOJE NA TV'), 'a linha do tempo conta');
      for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]]) {
        const { ctx, p, erros } = await nasProducoes(navegador, s.url, DORA, '#/designer/producoes', { ...opcoes, colorScheme: 'light' });
        const card = await abrirCard(p, 'Show da Tarde');
        await card.locator('.cu-pe-tempo h3 button').click();
        const item = p.locator('.cu-tempo-item', { hasText: 'o roteiro mudou esta arte para AO VIVO AGORA' }).first();
        await item.waitFor({ timeout: 10000 });
        await item.scrollIntoViewIfNeeded();
        const usar = item.locator('button.usar-a-do-roteiro');
        assert.equal(await usar.innerText(), 'usar a do roteiro');
        await coerente(p, `o card com o "usar a do roteiro" (${onde})`);
        await capturar(p, `card-designer-${onde}-claro-usar-a-do-roteiro`);
        if (onde === 'celular') {
          await usar.click();
          await card.locator('.pa-arte[data-arte="AO VIVO AGORA"]').first().waitFor({ timeout: 10000 });
          await p.waitForFunction(() => !document.querySelector('button.usar-a-do-roteiro'), null, { timeout: 8000 });
        }
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      assert.equal(itens[0].name, 'AO VIVO AGORA', 'o Trello segue a cópia do card');
      assert.deepEqual(artesDoTexto(await textoDo(ROT)), ['AO VIVO AGORA', 'PAREDAO'], 'o texto não muda');
    }
    console.log('ok: o roteiro muda a arte mexida: a linha do tempo e o "usar a do roteiro"');

    // a versão nova pelo upload antigo fica com o card; a revisão envia: o PDF e o comentário no Trello falso
    assert.equal((await chefe(`/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta: { ...meta, versao: 2 }, doc: DOC, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true }, nArtes: 2 }) })).status, 200);
    assert.deepEqual(await (await chefe(`/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) })).json(), { herdado: true });
    const envio = await (await chefe(`/roteiros/${NOVO}/trello`, { method: 'POST', body: '{}' })).json();
    assert.equal(envio.estado, 'enviado');
    const anexo = escritas.find((e) => e.metodo === 'POST' && /\/attachments$/.test(e.caminho));
    const comentario = escritas.find((e) => e.metodo === 'POST' && /\/actions\/comments$/.test(e.caminho));
    assert.ok(anexo, 'o PDF anexado ao card');
    assert.match(comentario?.texto ?? '', /enviada por /, 'o comentário de quem enviou');
    if (CAPTURAS) {
      const p = await navegador.newPage({ viewport: { width: 900, height: 420 }, deviceScaleFactor: 2 });
      const linhas = escritas.filter((e) => !/^\/webhooks/.test(e.caminho)).map((e) => `<tr><td>${e.metodo}</td><td>${e.caminho}</td><td>${e.nome || e.texto}</td></tr>`).join('');
      await p.setContent(`<body style="font:15px sans-serif;padding:24px;background:#fafafa"><h2 style="margin:0 0 12px">O Trello falso: o que o PROMeiro escreveu no card</h2><table cellpadding="6" style="border-collapse:collapse;background:#fff">${linhas}</table></body>`);
      await p.screenshot({ path: join(CAPTURAS, 'trello-falso-pdf-e-comentario.png'), fullPage: true });
      await p.close();
    }
    console.log(`ok: a versão nova no card que já existe: o PDF (${anexo.nome}) e o comentário ("${comentario.texto}")`);
    // #369, #487: o reenvio do escrito sai com os nomes do escrito (nada voltou do card)
    {
        const escritoAgora = await (await chefe(`/roteiros/${ESC}`)).json();
        // #426: só o aprovado vai para a fila pelo Enviar
        aprovadoNoBanco(s.db, ESC);
        assert.equal((await chefe(`/roteiros-escritos/${ESC}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta, doc: escritoAgora.doc }, copia: 'rotshow369v2', liberada: false }) })).status, 201, 'o reenvio');
        const reenviado = await (await chefe('/roteiros/rotshow369v2')).json();
        const nomes = [];
        JSON.stringify(reenviado.doc, (k, v) => {
          if (v && v.type === 'text' && (v.marks ?? []).some((m) => m.type === 'arte')) nomes.push(v.text);
          return v;
        });
        assert.deepEqual(nomes, ['AO VIVO HOJE', 'PAREDAO'], '#487: o reenvio com os nomes do escrito (nada voltou do card)');
    }
    console.log('ok: o reenvio do escrito sai com os nomes do escrito');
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
