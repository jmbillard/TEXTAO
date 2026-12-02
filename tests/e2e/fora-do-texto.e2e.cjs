// Ponta a ponta do #372 (o "+ arte" para a arte fora do texto: um QR Code, a proposta da arte), rodado à parte do
// vitest: `npm run e2e:fora-do-texto`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos.
// Nomes, e-mails, cards e claquetes fictícios.
// - A Dora (designer do card) inclui "QR CODE EXEMPLO.COM" pelo "+ arte" da lista da revisão (a mesma peça do card): a
//   arte entra nas artes do pedido, no checklist do card do Trello falso e na coluna das artes do Teable falso, com a
//   etiqueta "fora do texto" na lista da revisão e no card aberto (a designer e o editor, no computador e no celular, no
//   claro e no escuro). Não é alteração (a lista das Alterações fica vazia).
// - Marcada no texto, a etiqueta sai.
// - Na revisão sem Produção, a arte incluída fica guardada no roteiro, com a etiqueta, e vai junto no envio que cria o
//   card (o pedido do Enviar leva a arte).
// Nada de unha, nada de ✓ verde, nada vaza, e a etiqueta não é o vermelho de erro.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:fora-do-texto
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:fora-do-texto');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const CARLA = 'carla.duarte@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Carla Duarte'], pauta: [] };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CARD = 'c0ffee000000000000000372';
const SHOW = `Show da Tarde ${diaMes(mais(hoje, 2))} SP`;
const SEM_CARD = `Show da Noite ${diaMes(mais(hoje, 3))} SP`;
const ROT = 'rotshow372';
const ROT_SEM = 'rotnoite372';
const QR = 'QR CODE EXEMPLO.COM';
const PROPOSTA = 'PROPOSTA DA ARTE';
// #391: o caso do "0 artes": as três artes do texto no acervo da atração (vieram riscadas e ficaram fora do checklist)
const CARD_ACERVO = 'c0ffee000000000000000391';
const ACERVO = `Sessao Ficticia ${diaMes(mais(hoje, 2))} SP`;
const ROT_ACERVO = 'rotsessao391';
const DO_ACERVO = ['HOJE', 'DEPOIS DO JORNAL', 'SESSAO FICTICIA'];
// #401: de onde veio a arte do acervo (o balão): a claquete e, na primeira, quando foi entregue
const ORIGEM = 'Sessao Ficticia 1/12 SP';
const ENTREGUE = '2026-12-01T18:00:00.000Z';

// a Carla edita o Show hoje (a visão do editor mostra as Produções da pauta dela)
const PAUTA = [
  { id: 'recPtShow', fields: { claquete: SHOW, key: SHOW.toUpperCase(), editor: 'Carla Duarte', data: sp(hoje, '00:00'), expediente_inicio: sp(hoje, '06:00'), expediente_fim: sp(hoje, '15:00'), anotacao: null, alterado_em: sp(hoje, '05:00') } },
  { id: 'recPtAcervo', fields: { claquete: ACERVO, key: ACERVO.toUpperCase(), editor: 'Carla Duarte', data: sp(hoje, '00:00'), expediente_inicio: sp(hoje, '06:00'), expediente_fim: sp(hoje, '15:00'), anotacao: null, alterado_em: sp(hoje, '05:00') } },
];
const ARTE = [
  { id: 'recArShow', fields: { card_ID: CARD, claquete: SHOW, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'AO VIVO HOJE | PAREDAO', artes_quantidade: 2, praca: 'SP', filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } },
  { id: 'recArAcervo', fields: { card_ID: CARD_ACERVO, claquete: ACERVO, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: '', artes_quantidade: 0, praca: 'SP', filme: null, data_entrada: sp(mais(hoje, -1), '11:00') } },
];
const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x[0], marks: [{ type: 'arte', attrs: { id: x[1], subtipo: '', sugerido: false } }] })) });
const DOC = { type: 'doc', content: [P('LOC: HOJE TEM O SHOW, '), P(['AO VIVO HOJE', 'a1']), P('LOC: E NO FIM, O '), P(['PAREDAO', 'a2']), P('LOC: APONTE O CELULAR PARA O QR CODE.')] };
const DOC_ACERVO = { type: 'doc', content: [P('LOC: É '), P([DO_ACERVO[0], 'b1']), P('LOC: '), P([DO_ACERVO[1], 'b2']), P('LOC: NA '), P([DO_ACERVO[2], 'b3'])] };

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
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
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
  // a etiqueta não passa da linha da arte
  const vaza = await p.evaluate(() =>
    [...document.querySelectorAll('.prod-fora-do-texto')].filter((e) => {
      const li = e.closest('li');
      if (!li || !e.getClientRects().length) return false;
      const r = li.getBoundingClientRect();
      const b = e.getBoundingClientRect();
      return b.right > r.right + 1 || b.left < r.left - 1;
    }).length,
  );
  assert.equal(vaza, 0, `${onde}: a etiqueta não vaza`);
}
/** A etiqueta "fora do texto": a mesma peça da "mudou" (as classes), no fundo tingido, nem a tinta cheia nem o vermelho. */
async function etiquetaDoCatalogo(e, onde) {
  assert.equal(await e.innerText(), 'fora do texto', `${onde}: o texto da etiqueta`);
  const c = await e.evaluate((x) => ({ classes: [...x.classList], fonte: getComputedStyle(x).fontSize, fundo: getComputedStyle(x).backgroundColor, cor: getComputedStyle(x).color }));
  assert.ok(c.classes.includes('cu-conversa-novos') && c.classes.includes('prod-fora-do-texto'), `${onde}: a família da EtiquetaMudou (${c.classes.join(' ')})`);
  assert.equal(c.fonte, '11px', `${onde}: o tamanho das etiquetas da arte`);
  for (const cor of [c.fundo, c.cor]) {
    const [r, g, b] = (cor.match(/[\d.]+/g) ?? []).map(Number);
    assert.ok(!(r > 150 && g < 90 && b < 90), `${onde}: não é o vermelho de erro (${cor})`);
  }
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
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, designer_ID: 'membroDora', status: 'ativo' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: o checklist do card do Show (lido e mudado de verdade)
  const itens = [
    { id: 'item1', name: 'AO VIVO HOJE', state: 'incomplete' },
    { id: 'item2', name: 'PAREDAO', state: 'incomplete' },
  ];
  const buscar = async (u, init = {}) => {
    if (new URL(u).origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(u, init);
    const url = new URL(u);
    const metodo = init.method ?? 'GET';
    const c = url.pathname.replace(/^\/1/, '');
    // #391: o card do acervo nasceu sem item (as três já existem)
    const doAcervo = c.includes(CARD_ACERVO);
    const lista = [{ id: 'lista1', name: 'ARTES PRODUZIDAS', checkItems: doAcervo ? [] : itens }];
    if (metodo === 'GET' && /^\/cards\/[^/]+\/checklists$/.test(c)) return Response.json(lista);
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: doAcervo ? CARD_ACERVO : CARD, closed: false, idBoard: 'quadroE2e', checklists: lista, attachments: [] });
    const novo = /^\/checklists\/([^/]+)\/checkItems$/.exec(c);
    if (novo && metodo === 'POST') {
      const i = { id: `item${itens.length + 1}`, name: url.searchParams.get('name') ?? '', state: 'incomplete' };
      itens.push(i);
      return Response.json(i);
    }
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(c) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...TEABLE_FALSO, TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao', ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas, TRELLO_QUADRO: 'quadroE2e' };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros, env });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  const chefe = como(CHEFE);
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[DORA, 'Dora Lima', 'designer'], [CARLA, 'Carla Duarte', 'editor']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const email of [CHEFE, DORA, CARLA]) await como(email)('/eu/tour', { method: 'POST' });
  // o roteiro do Show, já no Trello (o card), e a Produção ligada a ele; o da Noite, ainda sem card
  const meta = { claquete: SHOW, titulo: 'Show da Tarde', programa: '', dataExibicao: mais(hoje, 2), praca: 'SP', redator: 'Bia Nunes', editor: 'Carla Duarte', status: 'rascunho' };
  for (const [id, m] of [[ROT, meta], [ROT_SEM, { ...meta, claquete: SEM_CARD, titulo: 'Show da Noite', dataExibicao: mais(hoje, 3) }]])
    assert.equal((await chefe(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta: m, doc: DOC, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true }, nArtes: 2 }) })).status, 200, `o roteiro ${id}`);
  // #391: o roteiro da Sessão, com as três artes no acervo da atração (vieram riscadas), já no Trello
  const metaAcervo = { ...meta, claquete: ACERVO, titulo: 'Sessao Ficticia', jaExistem: DO_ACERVO.map((arte, i) => ({ arte, chave: arte, tipo: '', claquete: ORIGEM, ...(i ? {} : { entregue: ENTREGUE }) })) };
  assert.equal((await chefe(`/roteiros/${ROT_ACERVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ROT_ACERVO, meta: metaAcervo, doc: DOC_ACERVO, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true }, nArtes: 0 }) })).status, 200, 'o roteiro da Sessão');
  for (const [r, c] of [[ROT, CARD], [ROT_ACERVO, CARD_ACERVO]])
    s.db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(r, c, `https://trello.com/c/${c}`, em, CHEFE);
  // o envio foi arrumado no banco depois da carga da subida: começar do zero (#375: o recarregar só roda com o
  // PROMeiro vazio), para a carga ligar a Produção ao Roteiro pelo envio
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await chefe('/producoes/recarregar', { method: 'POST' })).status, 200, 'a carga das Produções');
  const producao = s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(CARD).id;
  const aberta = async () => (await chefe(`/producoes/aberta?producao=${producao}`)).json();
  await aberta();

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // a revisão com a Produção: a Dora inclui pelo "+ arte" da lista
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, DORA, `#/r/${ROT}`, { colorScheme: 'light' });
      const pedido = p.locator('.artes-da-revisao [data-parte="pedido"] >> visible=true').first();
      await pedido.locator('li.pa-arte[data-arte="PAREDAO"]').waitFor({ timeout: 30000 });
      await p.waitForTimeout(600);
      await pedido.locator('li.pa-arte[data-arte="PAREDAO"]').scrollIntoViewIfNeeded();
      await capturar(p, 'revisao-designer-computador-claro-antes');
      await pedido.locator('button.pa-nova-arte').click();
      await pedido.locator('.pa-nova-arte-campo input').fill(QR.toLowerCase());
      await p.keyboard.press('Enter');
      await p.keyboard.press('Escape');
      const nova = pedido.locator(`li.pa-arte[data-arte="${QR}"]`);
      await nova.waitFor({ timeout: 8000 });
      const etiqueta = nova.locator('.prod-fora-do-texto');
      await etiqueta.waitFor({ timeout: 8000 });
      await etiquetaDoCatalogo(etiqueta, 'a lista da revisão');
      // as do texto não levam a etiqueta; não é alteração
      assert.equal(await pedido.locator('li.pa-arte[data-arte="PAREDAO"] .prod-fora-do-texto').count(), 0, 'a do texto, sem etiqueta');
      assert.equal(await p.locator('.artes-da-revisao [data-parte="alteracoes"] li.pa-arte >> visible=true').count(), 0, 'não é alteração');
      await nova.scrollIntoViewIfNeeded();
      await p.mouse.move(5, 5);
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `a revisão ${tema}`);
        await capturar(p, `revisao-designer-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // o card, o checklist do Trello falso e o Teable falso
    for (let i = 0; i < 25 && !itens.some((x) => x.name === QR); i++) await new Promise((ok) => setTimeout(ok, 200));
    assert.deepEqual(itens.map((x) => x.name), ['AO VIVO HOJE', 'PAREDAO', QR], 'o checklist do Trello falso');
    assert.equal(ARTE[0].fields.artes, `AO VIVO HOJE | PAREDAO | ${QR}`, 'a coluna das artes do Teable falso');
    const a = await aberta();
    assert.deepEqual(a.artesDoCard.map((x) => [x.nome, !!x.soNoCard]), [['AO VIVO HOJE', false], ['PAREDAO', false], [QR, true]], 'o card');
    assert.ok(a.eventos.some((e) => e.tipo === 'arte-incluida' && e.depois === QR), 'a linha do tempo');
    console.log('ok: incluída pela revisão, vai ao card, ao checklist do Trello falso e ao Teable falso, com "fora do texto"');

    // o card aberto: a designer e o editor, no computador e no celular, no claro e no escuro
    for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        for (const [quem, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']]) {
          const { ctx, p, erros } = await entrar(navegador, s.url, email, hash, { ...opcoes, colorScheme: tema });
          await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
          await p.waitForTimeout(700);
          const recolhido = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await recolhido.count()) {
            await recolhido.click();
            await p.waitForTimeout(700);
          }
          await p.locator('.vaga-y:not(.saindo) .prod-card', { has: p.locator('.prod-claquete-texto', { hasText: 'Show da Tarde' }) }).first().click();
          const card = p.getByRole('dialog');
          await card.locator('.cu-colunas').waitFor();
          await p.waitForTimeout(500);
          const recolhida = card.locator('.cu-secao.fechada[data-secao="artes"]');
          if (await recolhida.count()) {
            await recolhida.locator('.cu-rotulo button').click();
            await p.waitForTimeout(500);
          }
          const etiqueta = card.locator(`.cu-secao[data-secao="artes"] li.pa-arte[data-arte="${QR}"] .prod-fora-do-texto`);
          await etiqueta.waitFor({ timeout: 10000 });
          await etiquetaDoCatalogo(etiqueta, `${quem} ${nome}`);
          await etiqueta.scrollIntoViewIfNeeded();
          await coerente(p, `${quem} ${nome}, o card`);
          await capturar(p, `card-${quem}-${nome}`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
      }
    console.log('ok: a etiqueta "fora do texto" no card, para a designer e o editor');


    // #391: as três artes do texto no acervo da atração: a revisão e o card dizem o que ficou fora do card, com os nomes
    {
      const resumo = 'nenhuma a produzir · 3 já existem';
      const confereOForaDoCard = async (onde, raiz) => {
        const pedido = raiz.locator('[data-parte="pedido"], .cu-secao[data-secao="artes"]').first();
        await pedido.locator('.vazio-a-mao', { hasText: resumo }).waitFor({ timeout: 15000 });
        assert.doesNotMatch(await pedido.innerText(), /sem a lista de artes|\d+ no texto/, `${onde}: nem "sem a lista de artes" nem "N no texto" à vista`);
        const grupo = pedido.locator('.cu-fora-do-card .cu-fora-grupo[data-grupo="acervo"]');
        // #401: só a contagem e de onde, sem o "já existem" do resumo repetido
        assert.equal((await grupo.locator('.cu-fora-rotulo').innerText()).trim(), '3 do acervo', `${onde}: a contagem e de onde vêm`);
        assert.doesNotMatch(await grupo.innerText(), /já existem/, `${onde}: sem o título repetido`);
        assert.deepEqual((await grupo.locator('li').allInnerTexts()).map((t) => t.trim()), DO_ACERVO, `${onde}: os nomes`);
        assert.equal(await grupo.locator('li .riscado-mao').count(), 3, `${onde}: riscadas, como a arte que já existe`);
      };
      // #401: o nome abre o balão de onde veio: a claquete e quando (ao passar o mouse; no celular, ao tocar)
      const confereOBalao = async (onde, p, raiz, tocar) => {
        const nome = raiz.locator('.cu-fora-grupo[data-grupo="acervo"] .balao-ao-passar-botao', { hasText: DO_ACERVO[0] }).first();
        await nome.scrollIntoViewIfNeeded();
        if (tocar) await nome.tap();
        else await nome.hover();
        const balao = p.locator('.balao-ao-passar.cu-balao-origem');
        await balao.waitFor({ timeout: 5000 });
        assert.deepEqual((await balao.locator('span').allInnerTexts()).map((t) => t.trim()), [ORIGEM, 'entregue em 01/12/2026'], `${onde}: o balão diz a claquete e quando`);
        const b = await balao.boundingBox();
        const vp = p.viewportSize();
        assert.ok(b && b.x >= 0 && b.x + b.width <= vp.width + 1, `${onde}: o balão cabe na tela`);
        return nome;
      };
      // sair com o mouse fecha; o segundo toque também
      const fechaOBalao = async (p, nome, tocar) => {
        if (tocar) await nome.tap();
        else await p.mouse.move(5, 5);
        await p.locator('.balao-ao-passar.cu-balao-origem').waitFor({ state: 'detached', timeout: 3000 });
      };
      const lida = await (await chefe(`/producoes/aberta?producao=${s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(CARD_ACERVO).id}`)).json();
      assert.deepEqual(lida.roteiro.artesDoTexto, { noTexto: 3, aProduzir: 0, jaExistem: DO_ACERVO.map((texto, i) => ({ texto, deOnde: 'acervo', origem: { claquete: ORIGEM, ...(i ? {} : { entregue: ENTREGUE }) } })), naoProduzir: [] }, 'o servidor diz o que ficou fora do card');
      {
        const { ctx, p, erros } = await entrar(navegador, s.url, DORA, `#/r/${ROT_ACERVO}`, { colorScheme: 'light' });
        const lateral = p.locator('.artes-da-revisao >> visible=true').first();
        await lateral.waitFor({ timeout: 30000 });
        await confereOForaDoCard('a revisão', lateral);
        await lateral.scrollIntoViewIfNeeded();
        await p.mouse.move(5, 5);
        for (const tema of ['light', 'dark']) {
          await p.emulateMedia({ colorScheme: tema });
          await coerente(p, `a revisão do acervo ${tema}`);
          await capturar(p, `391-revisao-designer-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
          const nomeComBalao = await confereOBalao(`a revisão ${tema}`, p, lateral, false);
          await capturar(p, `401-balao-revisao-designer-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
          await fechaOBalao(p, nomeComBalao, false);
        }
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
        for (const tema of ['light', 'dark']) {
          const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
          for (const [quem, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']]) {
            const { ctx, p, erros } = await entrar(navegador, s.url, email, hash, { ...opcoes, colorScheme: tema });
            await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
            await p.waitForTimeout(700);
            const recolhido = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
            if (await recolhido.count()) {
              await recolhido.click();
              await p.waitForTimeout(700);
            }
            await p.locator('.vaga-y:not(.saindo) .prod-card', { has: p.locator('.prod-claquete-texto', { hasText: 'Sessao Ficticia' }) }).first().click();
            const card = p.getByRole('dialog');
            await card.locator('.cu-colunas').waitFor();
            await p.waitForTimeout(500);
            const recolhida = card.locator('.cu-secao.fechada[data-secao="artes"]');
            if (await recolhida.count()) {
              await recolhida.locator('.cu-rotulo button').click();
              await p.waitForTimeout(500);
            }
            await confereOForaDoCard(`${quem} ${nome}`, card);
            await card.locator('.cu-fora-do-card').scrollIntoViewIfNeeded();
            await coerente(p, `${quem} ${nome}, o card do acervo`);
            await capturar(p, `391-card-${quem}-${nome}`);
            const nomeComBalao = await confereOBalao(`${quem} ${nome}`, p, card, onde === 'celular');
            await capturar(p, `401-balao-card-${quem}-${nome}`);
            await fechaOBalao(p, nomeComBalao, onde === 'celular');
            assert.deepEqual(erros, []);
            await ctx.close();
          }
        }
    }
    console.log('ok (#391): a revisão e o card dizem "nenhuma a produzir · 3 já existem", com os nomes do acervo');

    // marcada no texto, a etiqueta sai
    {
      const r = await (await chefe(`/roteiros/${ROT}`)).json();
      const doc = { ...r.doc, content: [...r.doc.content, P('LOC: E O ', [QR, 'a3'])] };
      assert.equal((await chefe(`/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc }, nArtes: 3 }) })).status, 200);
      let depois = null;
      for (let i = 0; i < 25; i++) {
        depois = await aberta();
        if (!depois.artesDoCard.find((x) => x.nome === QR)?.soNoCard) break;
        await new Promise((ok) => setTimeout(ok, 200));
      }
      assert.deepEqual(depois.artesDoCard.map((x) => [x.nome, !!x.soNoCard]), [['AO VIVO HOJE', false], ['PAREDAO', false], [QR, false]], 'marcada no texto, sem a etiqueta');
      assert.deepEqual(itens.map((x) => x.name), ['AO VIVO HOJE', 'PAREDAO', QR], 'e não entra de novo no checklist');
    }
    console.log('ok: marcada no texto, a etiqueta sai');

    // a revisão sem Produção: a arte fica guardada e vai junto no envio que cria o card
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, CHEFE, `#/r/${ROT_SEM}`, { colorScheme: 'light' });
      await p.locator('.texto u.arte[data-id="a2"]').waitFor({ timeout: 30000 });
      await p.waitForTimeout(800);
      await capturar(p, 'revisao-sem-producao-computador-claro-antes');
      const botao = p.locator('button.pa-nova-arte >> visible=true').first();
      await botao.click();
      await p.locator('.pa-nova-arte-campo input >> visible=true').first().fill(PROPOSTA);
      await p.keyboard.press('Enter');
      await p.keyboard.press('Escape');
      const li = p.locator(`ol.artes li.fora-do-texto[data-fora="${PROPOSTA}"] >> visible=true`).first();
      await li.waitFor({ timeout: 5000 });
      assert.equal(await li.locator('.num').innerText(), '3', 'numerada depois das do texto');
      await etiquetaDoCatalogo(li.locator('.prod-fora-do-texto'), 'a lista da revisão sem Produção');
      // guardada no roteiro
      let guardada = [];
      for (let i = 0; i < 40 && !guardada.includes(PROPOSTA); i++) {
        await p.waitForTimeout(250);
        guardada = (await (await chefe(`/roteiros/${ROT_SEM}`)).json()).meta.artesForaDoTexto ?? [];
      }
      assert.deepEqual(guardada, [PROPOSTA], 'guardada no roteiro');
      await li.scrollIntoViewIfNeeded();
      await p.mouse.move(5, 5);
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `a revisão sem Produção ${tema}`);
        await capturar(p, `revisao-sem-producao-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
      }
      await p.emulateMedia({ colorScheme: 'light' });
      // o Enviar: o pedido que cria o card leva a arte (o Trello de verdade não é chamado: a resposta é de mentira)
      let corpo = null;
      await p.route(`**/api/roteiros/${ROT_SEM}/trello`, async (r) => {
        if (r.request().method() !== 'POST') return r.continue();
        corpo = JSON.parse(r.request().postData() ?? '{}');
        await r.fulfill({ json: { estado: 'erro', erro: 'só o e2e' } });
      });
      await p.locator('.acao-principal button.botao.primario >> visible=true').first().click();
      for (let i = 0; i < 40 && !corpo; i++) await p.waitForTimeout(200);
      assert.ok(corpo, 'o Enviar pediu o card');
      assert.deepEqual(corpo.artes.map((x) => [x.texto, !!x.existe]), [['AO VIVO HOJE', false], ['PAREDAO', false], [PROPOSTA, false]], 'a arte vai junto no envio');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: na revisão sem Produção, a arte fica guardada e vai junto no envio');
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
