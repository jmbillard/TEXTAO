// Ponta a ponta do #340 (do Trello e do card ao roteiro) e das flags do #364, rodado à parte do vitest:
// `npm run e2e:arte-do-trello`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos e
// o aviso do Trello ligado (o webhook assinado, de mentira). Nomes, e-mails, cards e claquetes fictícios.
// - A Juliana renomeia no Trello o item "AO VIVO HOJE" do card do Show para "AO VIVO HOJE NA TV": o aviso chega, o texto
//   do roteiro ganha o nome novo na marca da arte, e a arte fica marcada "mudou no Trello" no card aberto (a designer e
//   o editor, no computador e no celular, no claro e no escuro) e no Hoje da Dora (a designer do card).
// - A Dora abre a revisão do roteiro: a etiqueta "mudou no Trello" depois da arte no texto e na lista das artes, com quem,
//   quando e o nome de antes na dica. A marca sai do card (quem abriu fica na linha do tempo).
// - A versão nova pelo upload antigo (o herdarDe) fica com o card e, quando a revisão envia, o card do Trello falso ganha
//   o PDF e o comentário "V2 enviada por …", como o fluxo antigo.
// - #364: o roteiro é a cópia da fila de um escrito da Chefe: a mudança do Trello chega ao escrito como sugestão (com
//   quem mudou), e ela aceita com um clique. A marca é a "mudou" do Hoje (a `EtiquetaMudou`, a mesma peça); a Carla (que
//   não é do card) abre a revisão e a marca fica; a Dora (a designer) abre e ela sai. Renomear na lista da revisão não
//   marca; renomear no card a arte que só está no card avisa "só no card: não está no roteiro".
// - #367: o renomear pela lista da revisão também chega ao escrito como sugestão (#371: "Mudou a arte na lista da
//   revisão"); #371: no texto da revisão, o nome de antes riscado ao lado do novo (do Trello e da lista da revisão).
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
  // a etiqueta da marca não passa da linha da arte
  const vaza = await p.evaluate(() =>
    [...document.querySelectorAll('.pa-arte.mudou')].filter((li) => {
      const r = li.getBoundingClientRect();
      const e = li.querySelector('.pa-arte-mudou')?.getBoundingClientRect();
      return e && (e.right > r.right + 1 || e.left < r.left - 1);
    }).length,
  );
  assert.equal(vaza, 0, `${onde}: a etiqueta não vaza`);
}

/** #364: a marca da arte é a "mudou" do Hoje: a mesma peça (as classes) e o mesmo desenho (a tinta cheia, não o vermelho). */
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
  const roteiro = await (await chefe(`/roteiros/${ROT}`)).json();
  assert.equal(roteiro.doc.content[1].content[0].text, 'AO VIVO HOJE NA TV', 'o texto do roteiro ganhou o nome do Trello');
  const daArte = (await aberta()).artesDoCard.find((a) => a.nome === 'AO VIVO HOJE NA TV');
  assert.equal(daArte?.mudou?.quem, 'Juliana Moraes', 'a marca, com quem mudou (#418: o nome do cadastro, pelo id do membro)');
  console.log('ok: o item renomeado no Trello reescreveu o roteiro e deixou a marca');

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // o card aberto: a designer e o editor, no computador e no celular, no claro e no escuro
    for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        for (const [quem, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']]) {
          const { ctx, p, erros } = await nasProducoes(navegador, s.url, email, hash, { ...opcoes, colorScheme: tema });
          const card = await abrirCard(p, 'Show da Tarde');
          const marca = card.locator('.pa-arte.mudou .pa-arte-mudou >> visible=true');
          // o editor começa com as Artes recolhidas: o resumo já mostra a marca; aberta, a arte
          const recolhida = card.locator('.cu-secao.fechada[data-secao="artes"]');
          if (await recolhida.count()) {
            assert.equal(await recolhida.locator('.cu-resumo .pa-arte-mudou').innerText(), 'mudou', `${quem} ${nome}: a marca no resumo das Artes`);
            await capturar(p, `card-${quem}-${nome}-recolhida`);
            await recolhida.locator('.cu-rotulo button').click();
            await p.waitForTimeout(500);
          }
          await marca.first().waitFor();
          assert.equal(await marca.first().innerText(), 'mudou', `${quem} ${nome}: a marca no card`);
          await mesmaDoHoje(marca.first(), `${quem} ${nome}`);
          assert.match(await marca.first().getAttribute('title'), /^Juliana Moraes mudou no Trello em .* · antes: AO VIVO HOJE$/, 'quem, quando e o nome de antes na dica');
          await card.locator('.pa-arte.mudou').first().scrollIntoViewIfNeeded();
          await coerente(p, `${quem} ${nome}, o card`);
          await capturar(p, `card-${quem}-${nome}`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
      }
    console.log('ok: a marca "mudou" (a do Hoje) no card, para a designer e o editor');

    // o Hoje da Dora (a designer do card): a marca na arte dos Meus cards
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, DORA, '#/', { colorScheme: 'light' });
      const chip = p.locator('.hoje-artes .pa-arte.mudou .pa-arte-mudou').first();
      await chip.waitFor({ timeout: 15000 });
      assert.equal(await chip.innerText(), 'mudou');
      // a do card do Hoje e a da arte: a mesma peça
      const doCard = p.locator('.hoje-bloco .prod-card .prod-identidade .prod-mudou');
      if (await doCard.count()) assert.equal(await doCard.first().getAttribute('class'), 'cu-conversa-novos prod-pedido-novo prod-mudou');
      await mesmaDoHoje(chip, 'o Hoje');
      // #418: a dica da marca no Hoje diz o nome do cadastro
      assert.match(await chip.getAttribute('title'), /^Juliana Moraes mudou no Trello em /, 'o Hoje: o nome do cadastro');
      if (CAPTURAS) {
        // a dica (o title) não sai na captura: um balão só para ela, tirado logo depois
        await chip.evaluate((e) => {
          const r = e.getBoundingClientRect();
          const d = Object.assign(document.createElement('div'), { id: 'dica-e2e', textContent: e.title });
          Object.assign(d.style, { position: 'fixed', left: `${r.left}px`, top: `${r.bottom + 6}px`, padding: '4px 8px', font: '12px system-ui', background: '#fffbe6', color: '#222', border: '1px solid #999', borderRadius: '4px', zIndex: 99999, maxWidth: '420px' });
          document.body.append(d);
        });
        await chip.scrollIntoViewIfNeeded();
        await capturar(p, 'hoje-418-dica-com-o-nome-do-cadastro');
        await p.evaluate(() => document.getElementById('dica-e2e')?.remove());
      }
      await coerente(p, 'o Hoje da Dora');
      await capturar(p, 'hoje-designer-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: a marca no Hoje de quem é do card');

    // #364: a Carla (que não é do card) abre a revisão: vê a marca, mas ela fica no card
    {
      const { ctx, p } = await entrar(navegador, s.url, CARLA, `#/r/${ROT}`, { colorScheme: 'light' });
      // #391: no texto, a troca é o riscado (com de onde e quem no title), sem a marca "mudou" no meio da frase
      await p.locator('.texto del.arte-antes-no-texto[data-de-onde="trello"]').first().waitFor({ timeout: 15000 });
      await p.waitForTimeout(800);
      await ctx.close();
      assert.ok((await aberta()).artesDoCard.some((a) => a.mudou), 'quem não é do card vê a marca, e ela fica');
    }
    console.log('ok: quem não é do card vê a marca, e ela fica');
    // a Dora abre a revisão: a etiqueta depois da arte no texto e na lista das artes; a marca sai do card
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, DORA, `#/r/${ROT}`, { colorScheme: 'light' });
      // #371: o nome de antes riscado logo antes do novo (a mesma peça do riscado das sugestões), fora do texto; #391: a
      // marca "mudou" no meio do texto virou o title do riscado
      const riscado = p.locator('.texto del.troca-riscada.arte-antes-no-texto').first();
      await riscado.waitFor({ timeout: 15000 });
      assert.match(await riscado.getAttribute('title'), /^Juliana Moraes mudou no Trello em .* · antes: AO VIVO HOJE$/);
      assert.equal(await p.locator('.texto .arte-mudou-no-texto, .texto .prod-mudou').count(), 0, '#391: sem a marca "mudou" no meio do texto');
      assert.equal(await riscado.innerText(), 'AO VIVO HOJE', 'o nome de antes riscado');
      assert.equal(await riscado.evaluate((d) => d.nextElementSibling?.matches('u.arte') && d.nextElementSibling.textContent), 'AO VIVO HOJE NA TV', 'o novo ao lado');
      assert.match(await riscado.evaluate((d) => getComputedStyle(d).textDecorationLine), /line-through/);
      const naLista = p.locator('.pa-arte.mudou .pa-arte-mudou >> visible=true').first();
      await naLista.waitFor();
      assert.equal(await naLista.innerText(), 'mudou', 'a etiqueta na lista das artes da revisão');
      await mesmaDoHoje(naLista, 'a lista da revisão');
      await p.waitForTimeout(800);
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `a revisão ${tema}`);
        await capturar(p, `revisao-designer-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
      }
      // #364: renomear na lista da própria revisão não deixa a marca "mudou no card"
      const paredao = p.locator('.pa-arte[data-arte="PAREDAO"] button.txt >> visible=true').first();
      await paredao.click();
      await p.keyboard.press('ControlOrMeta+A');
      await p.keyboard.type('PAREDAO AO VIVO');
      await p.keyboard.press('Enter');
      await p.locator('.pa-arte[data-arte="PAREDAO AO VIVO"] >> visible=true').first().waitFor();
      await p.waitForTimeout(800);
      assert.equal((await aberta()).artesDoCard.find((a) => a.nome === 'PAREDAO AO VIVO')?.mudou, undefined, 'a lista da revisão não marca');
      // #371: no texto da revisão, o riscado também (só ele: quem renomeou está aqui)
      await p.waitForFunction(() => [...document.querySelectorAll('.texto del.troca-riscada')].some((d) => d.textContent === 'PAREDAO' && d.nextElementSibling?.textContent === 'PAREDAO AO VIVO'), null, { timeout: 8000 });
      assert.equal(await p.locator('.texto del.arte-antes-no-texto[data-de-onde="trello"]').count(), 1, 'o riscado do Trello continua');
      assert.match(await p.locator('.texto del.arte-antes-no-texto[data-de-onde="revisao"]').first().getAttribute('title'), /mudou na lista da revisão/);
      await capturar(p, 'revisao-riscado-da-lista-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: renomear na lista da revisão reescreve sem deixar a marca');
    // quem abre depois já não vê a marca: alguém viu
    {
      const { ctx, p } = await entrar(navegador, s.url, CARLA, `#/r/${ROT}`, { colorScheme: 'light' });
      await p.locator('.texto').first().waitFor({ timeout: 15000 });
      await p.waitForTimeout(1500);
      assert.equal(await p.locator('.texto del.arte-antes-no-texto[data-de-onde="trello"]').count(), 0, 'a marca saiu depois que a Dora abriu');
      await ctx.close();
    }
    const depois = await aberta();
    assert.ok(depois.artesDoCard.every((a) => !a.mudou), 'abrir o roteiro tirou a marca do card');
    assert.ok(depois.eventos.some((e) => e.tipo === 'arte-vista' && e.quem === 'Dora Lima'), 'quem viu, na linha do tempo');
    console.log('ok: a marca na revisão; abrir o roteiro tira a marca do card, com quem viu');

    // #364: a Dora renomeia no card a arte que só está no card: a caixinha avisa
    {
      const { ctx, p, erros } = await nasProducoes(navegador, s.url, DORA, '#/designer/producoes', { colorScheme: 'light' });
      const card = await abrirCard(p, 'Show da Tarde');
      await card.locator('.pa-arte[data-arte="VINHETA EXTRA"] button.txt').click();
      await p.keyboard.press('ControlOrMeta+A');
      await p.keyboard.type('VINHETA DO SHOW');
      await p.keyboard.press('Enter');
      const caixinha = p.locator('.desfazer');
      await caixinha.filter({ hasText: 'só no card: não está no roteiro' }).waitFor({ timeout: 10000 });
      assert.match(await caixinha.innerText(), /VINHETA EXTRA\s*virou\s*VINHETA DO SHOW\s*·\s*só no card: não está no roteiro/);
      await coerente(p, 'o card com a caixinha do só no card');
      await capturar(p, 'card-designer-computador-claro-so-no-card');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: a arte que só está no card avisa na caixinha');

    // #364: a mudança do Trello chegou ao escrito da Chefe como sugestão; ela aceita com um clique. #367: o renomear pela
    // lista da revisão (a Dora, PAREDAO → PAREDAO AO VIVO) também chegou; #371: "Mudou a arte na lista da revisão"
    {
      const { ctx, p, erros } = await entrar(navegador, s.url, CHEFE, `#/roteiros/${ESC}`, { colorScheme: 'light' });
      const balao = p.locator('.balao-sugestao[aria-label="Sugestão de Juliana Moraes"]');
      const daLista = p.locator('.balao-sugestao[aria-label="Sugestão de Dora Lima"]');
      await balao.waitFor({ timeout: 20000 });
      await daLista.waitFor({ timeout: 20000 });
      assert.match(await balao.locator('.sugestao-troca').innerText(), /Mudou a arte no Trello:\s*AO VIVO HOJE\s*→\s*AO VIVO HOJE NA TV/);
      assert.match(await daLista.locator('.sugestao-troca').innerText(), /Mudou a arte na lista da revisão:\s*PAREDAO\s*→\s*PAREDAO AO VIVO/);
      for (const tema of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: tema });
        await coerente(p, `o escrito com as sugestões do Trello e da lista ${tema}`);
        await capturar(p, `escrito-redator-computador-${tema === 'dark' ? 'escuro' : 'claro'}-sugestao`);
      }
      await p.emulateMedia({ colorScheme: 'light' });
      await balao.locator('.sugestao-aceitar').click();
      await p.waitForFunction(() => document.querySelectorAll('.texto-escrita .sugestao-trecho').length === 1);
      assert.match(await p.locator('.texto-escrita').innerText(), /AO VIVO HOJE NA TV/);
      await daLista.locator('.sugestao-aceitar').click();
      await p.waitForFunction(() => !document.querySelector('.texto-escrita .sugestao-trecho'));
      assert.match(await p.locator('.texto-escrita').innerText(), /PAREDAO AO VIVO/);
      // #369: a marca da arte cobre o nome sugerido inteiro
      const marcadas = async () => p.locator('.texto-escrita u.arte').evaluateAll((us) => us.map((u) => u.textContent));
      assert.deepEqual(await marcadas(), ['AO VIVO HOJE NA TV', 'PAREDAO AO VIVO'], 'as artes do escrito, inteiras');
      await capturar(p, 'escrito-redator-computador-claro-aceita');
      // o escrito guarda; o reenvio sai com os nomes inteiros
      const guardado = async () => {
        const r = await (await chefe(`/roteiros/${ESC}`)).json();
        return JSON.stringify(r.doc);
      };
      for (let i = 0; i < 40 && !(await guardado()).includes('PAREDAO AO VIVO'); i++) await p.waitForTimeout(250);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('ok: as sugestões do Trello e da lista no escrito, aceitas com um clique');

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
    // #369: o reenvio do escrito, depois de aceitar as sugestões, sai com os nomes inteiros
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
        assert.deepEqual(nomes, ['AO VIVO HOJE NA TV', 'PAREDAO AO VIVO'], 'o reenvio com os nomes inteiros');
    }
    console.log('ok: o reenvio do escrito sai com os nomes aceitos inteiros');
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
