// Ponta a ponta do dividir da arte e do "tirar a pontuação" na revisão com a Produção, rodado à parte do vitest:
// `npm run e2e:dividir-arte`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos.
// Cada variante (o computador a 1440 e o celular a 390, no claro e no escuro) tem o seu roteiro, a sua Produção e o seu
// card, com três artes: "ABRE O ANO", "SABADO/ DOMINGO/ AMANHA/ HOJE" (a das datas) e "FESTA DA VIRADA" (a marca no
// texto leva o ponto do fim: "FESTA DA VIRADA.").
// 1. Dividir (no computador: o "Dividir em 4" do balão da marca; no celular, o mesmo pedido pela revisão do computador e a
//    lista conferida no celular): a arte das datas sai do card, do checklist do Trello falso e da lista, e as quatro
//    novas ficam no lugar dela, na mesma posição. O Ctrl+Z do texto desfaz: a arte das datas volta ao lugar dela.
// 2. A pontuação sobrando: o aviso da "FESTA DA VIRADA" traz o "tirar a pontuação"; um clique tira o ponto da marca (o
//    texto do roteiro fica igual) e o aviso some.
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Nomes, e-mails, cards e claquetes fictícios.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:dividir-arte
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');
const { mostrarOsCartoes } = require('./escrita/comum.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:dividir-arte');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
// SO_CAPTURAS=1: só as capturas, sem conferir (as de antes da correção, noutra versão)
const SO_CAPTURAS = !!process.env.SO_CAPTURAS;
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Carla Duarte'], pauta: [] };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();

const DATAS = 'SABADO/ DOMINGO/ AMANHA/ HOJE';
const PEDACOS = ['SABADO', 'DOMINGO', 'AMANHA', 'HOJE'];
const FESTA = 'FESTA DA VIRADA';
const ARTES = ['ABRE O ANO', DATAS, FESTA];
const DEPOIS = ['ABRE O ANO', ...PEDACOS, FESTA];
const VARIANTES = [
  { aparelho: 'computador', tema: 'claro' },
  { aparelho: 'computador', tema: 'escuro' },
  { aparelho: 'celular', tema: 'claro' },
  { aparelho: 'celular', tema: 'escuro' },
].map((v, i) => ({ ...v, nome: `${v.aparelho}-${v.tema}`, card: `c0ffee00000000000000d1a${i}`, rot: `rotdividir${i}`, claquete: `Virada Ficticia ${i + 1} ${diaMes(mais(hoje, 2))} SP` }));

const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x[0], marks: [{ type: 'arte', attrs: { id: x[1], subtipo: '', grupo: null, obs: '', sugerido: false } }] })) });
const DOC = { type: 'doc', content: [P('LOC: ', ['ABRE O ANO', 'd1'], ' COM A GENTE.'), P('LOC: NA TELA, ', [DATAS, 'd2']), P('LOC: E A ', [`${FESTA}.`, 'd3'], ' NA SUA CASA.')] };

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const ARTE = VARIANTES.map((v, i) => ({ id: `recArVirada${i}`, fields: { card_ID: v.card, claquete: v.claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: ARTES.join(' | '), artes_quantidade: ARTES.length, praca: 'SP', filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } }));
  const registros = { EDICAO_producao: [], ARTE_producao: ARTE, designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, designer_ID: 'membroDora', status: 'ativo' } }] };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: o checklist de cada card (lido e mudado de verdade: incluir, renomear, apagar e a posição)
  let proximo = 1;
  const checklists = new Map(VARIANTES.map((v) => [v.card, ARTES.map((name) => ({ id: `item${proximo++}`, name, state: 'incomplete', pos: proximo * 1000 }))]));
  const doCard = (c) => VARIANTES.find((v) => c.includes(v.card))?.card ?? null;
  const ordenados = (itens) => [...itens].sort((a, b) => a.pos - b.pos);
  const buscar = async (u, init = {}) => {
    if (new URL(u).origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(u, init);
    const url = new URL(u);
    const metodo = init.method ?? 'GET';
    const c = url.pathname.replace(/^\/1/, '');
    const card = doCard(c);
    const itens = card ? checklists.get(card) : [];
    const lista = [{ id: `lista-${card}`, name: 'ARTES PRODUZIDAS', checkItems: ordenados(itens) }];
    if (metodo === 'GET' && /^\/cards\/[^/]+\/checklists$/.test(c)) return Response.json(lista);
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: card, closed: false, idBoard: 'quadroE2e', checklists: lista, attachments: [] });
    const daLista = /^\/checklists\/lista-([^/]+)\/checkItems(?:\/([^/]+))?$/.exec(c);
    if (daLista && metodo === 'POST') {
      const todos = checklists.get(daLista[1]);
      const pos = url.searchParams.get('pos');
      const ultimo = Math.max(0, ...todos.map((i) => i.pos));
      const i = { id: `item${proximo++}`, name: url.searchParams.get('name') ?? '', state: 'incomplete', pos: pos === 'top' ? Math.min(...todos.map((x) => x.pos)) - 1 : Number(pos) || ultimo + 1000 };
      todos.push(i);
      return Response.json(i);
    }
    if (daLista && metodo === 'DELETE') {
      const todos = checklists.get(daLista[1]);
      checklists.set(daLista[1], todos.filter((i) => i.id !== daLista[2]));
      return Response.json({});
    }
    const doItem = /^\/cards\/([^/]+)\/checkItem\/([^/]+)$/.exec(c);
    if (doItem && metodo === 'PUT') {
      const item = checklists.get(card)?.find((i) => i.id === doItem[2]);
      if (item && url.searchParams.has('name')) item.name = url.searchParams.get('name');
      if (item && url.searchParams.has('pos')) item.pos = Number(url.searchParams.get('pos'));
      if (item && url.searchParams.has('state')) item.state = url.searchParams.get('state');
      return Response.json(item ?? {});
    }
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(c) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...TEABLE_FALSO, TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao', ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas, TRELLO_QUADRO: 'quadroE2e' };
  const cadastros = criarCadastros(env, { buscar: teable });
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros, env });
  let falhou = false;
  let navegador = null;
  try {
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  const chefe = como(CHEFE);
  const em = new Date().toISOString();
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, 'Dora Lima', '', 'designer', 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(DORA, em);
  for (const email of [CHEFE, DORA]) await como(email)('/eu/tour', { method: 'POST' });
  for (const v of VARIANTES) {
    const meta = { claquete: v.claquete, titulo: 'Virada Ficticia', programa: '', dataExibicao: mais(hoje, 2), praca: 'SP', redator: 'Bia Nunes', editor: 'Carla Duarte', status: 'rascunho' };
    assert.equal((await chefe(`/roteiros/${v.rot}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: v.rot, meta, doc: DOC, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true }, nArtes: 3 }) })).status, 200, `o roteiro ${v.rot}`);
    s.db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(v.rot, v.card, `https://trello.com/c/${v.card}`, em, CHEFE);
  }
  // o roteiro ainda sem card (a revisão antes do Trello: a lista da revisão, a que marca)
  const SEM_CARD = { rot: 'rotdividirsemcard', nome: 'sem card' };
  {
    const meta = { claquete: `Virada Ficticia 9 ${diaMes(mais(hoje, 2))} SP`, titulo: 'Virada Ficticia', programa: '', dataExibicao: mais(hoje, 2), praca: 'SP', redator: 'Bia Nunes', editor: 'Carla Duarte', status: 'rascunho' };
    assert.equal((await chefe(`/roteiros/${SEM_CARD.rot}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: SEM_CARD.rot, meta, doc: DOC, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true }, nArtes: 3 }) })).status, 200, 'o roteiro sem card');
  }
  // o envio foi arrumado no banco depois da carga da subida: começar do zero, para a carga ligar a Produção ao Roteiro
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await chefe('/producoes/recarregar', { method: 'POST' })).status, 200, 'a carga das Produções');
  const producaoDe = (v) => s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(v.card).id;
  const { artesQueValem } = await import(join(RAIZ, 'servidor', 'producoes.mjs'));
  const artesDe = async (v) => artesQueValem(s.db.prepare('SELECT * FROM producoes WHERE card_id = ?').get(v.card));
  const noTrello = (v) => ordenados(checklists.get(v.card)).map((i) => i.name);
  const marcaNoTexto = async (v, id) => {
    const r = await (await chefe(`/roteiros/${v.rot}`)).json();
    const textos = JSON.stringify(r.doc.content.flatMap((p) => p.content ?? []).filter((n) => n.marks?.some((m) => m.type === 'arte' && m.attrs.id === id)).map((n) => n.text));
    return { marca: JSON.parse(textos).join(''), texto: r.doc.content.map((p) => (p.content ?? []).map((n) => n.text).join('')).join('\n') };
  };
  for (const v of VARIANTES) assert.deepEqual(await artesDe(v), ARTES, `${v.nome}: as artes do card no começo`);

  navegador = await chromium.launch();
    for (const v of VARIANTES) {
      const tela = await abrirTela(navegador, s, 'revisao', { pessoa: DORA, id: v.rot, tema: v.tema, aparelho: v.aparelho, vocab: VOCAB });
      const { p } = tela;
      const pedido = p.locator('.artes-da-revisao [data-parte="pedido"] >> visible=true').first();
      // a 1440 px, as artes ficam atrás do botão "Claquete e cartões" (a Decupagem ao lado da folha)
      if (v.aparelho === 'computador') await mostrarOsCartoes(p);
      await pedido.locator(`li.pa-arte[data-arte="${DATAS}"]`).waitFor({ timeout: 30000 });
      await p.waitForTimeout(800);
      const pasta = CAPTURAS ? join(CAPTURAS, v.nome) : '';
      if (pasta) mkdirSync(pasta, { recursive: true });
      const capturar = async (nome) => {
        if (!pasta) return;
        await p.waitForTimeout(500);
        await pedido.scrollIntoViewIfNeeded();
        await pedido.screenshot({ path: join(pasta, `${nome}.png`) });
      };
      await capturar('1-antes');
      const nomesNaLista = () => pedido.locator('li.pa-arte').evaluateAll((l) => l.map((x) => x.getAttribute('data-arte')));
      const listaFica = async (esperada, oQue) => {
        if (SO_CAPTURAS) return void (await p.waitForTimeout(8000));
        await p
          .waitForFunction(({ sel, esperada }) => JSON.stringify([...document.querySelectorAll(sel)].filter((li) => li.offsetParent).map((li) => li.getAttribute('data-arte'))) === JSON.stringify(esperada), { sel: '.artes-da-revisao [data-parte="pedido"] li.pa-arte', esperada }, { timeout: 30000 })
          .catch(async () => assert.fail(`${v.nome}: ${oQue}: a lista ficou ${JSON.stringify(await nomesNaLista())}`));
      };
      if (!SO_CAPTURAS) assert.deepEqual(await nomesNaLista(), ARTES, `${v.nome}: a lista no começo`);

      // 1. dividir: no computador pelo balão da marca; no celular (sem o balão), pela revisão aberta no computador
      const dividir = async (pagina) => {
        await pagina.locator('.texto u.arte[data-id="d2"]').first().click();
        await pagina.getByRole('button', { name: /^Dividir em 4$/ }).click();
      };
      if (v.aparelho === 'computador') await dividir(p);
      else {
        const outra = await abrirTela(navegador, s, 'revisao', { pessoa: DORA, id: v.rot, vocab: VOCAB });
        await dividir(outra.p);
        await outra.p.locator('.texto u.arte[data-id="d2"]').waitFor({ state: 'detached', timeout: 5000 });
        await outra.p.waitForTimeout(1500);
        await outra.fechar();
      }
      await listaFica(DEPOIS, 'depois de dividir');
      await capturar('2-dividida');
      if (SO_CAPTURAS) {
        console.log(`${v.nome}: o card ficou ${JSON.stringify(await artesDe(v))}; o Trello, ${JSON.stringify(noTrello(v))}`);
        await capturar('3-aviso');
        await tela.fechar();
        continue;
      }
      assert.deepEqual(await artesDe(v), DEPOIS, `${v.nome}: o card depois de dividir`);
      assert.deepEqual(noTrello(v), DEPOIS, `${v.nome}: o checklist do Trello depois de dividir`);

      // o desfazer do texto (Ctrl+Z, no computador): a de origem volta, no lugar dela, no card e no Trello
      if (v.aparelho === 'computador') {
        await p.locator('.texto p', { hasText: 'COM A GENTE' }).click();
        await p.keyboard.press('Control+z');
        await listaFica(ARTES, 'depois do desfazer');
        assert.deepEqual(await artesDe(v), ARTES, `${v.nome}: o card depois do desfazer`);
        assert.deepEqual(noTrello(v), ARTES, `${v.nome}: o checklist do Trello depois do desfazer`);
        await p.keyboard.press('Control+Shift+z');
        await listaFica(DEPOIS, 'depois do refazer');
      }

      // 2. a pontuação sobrando: o aviso traz o "tirar a pontuação"; o clique encolhe a marca e o aviso some
      const festa = pedido.locator(`li.pa-arte[data-arte="${FESTA}"]`);
      const tirar = festa.getByRole('button', { name: `Tirar a pontuação sobrando de "${FESTA}."` });
      await tirar.waitFor({ timeout: 10000 });
      assert.match(await festa.locator('.aviso-na-arte').innerText(), /pontuação sobrando/, `${v.nome}: o aviso`);
      await capturar('3-aviso');
      const antes = await marcaNoTexto(v, 'd3');
      await tirar.click();
      await festa.locator('.aviso-na-arte').waitFor({ state: 'detached', timeout: 10000 });
      await p.locator('.texto .dica-no-card').waitFor({ state: 'detached', timeout: 10000 });
      await p.waitForFunction(() => !document.querySelector('.texto u.arte[style*="wavy"]'), null, { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(1500);
      const depois = await marcaNoTexto(v, 'd3');
      assert.equal(depois.marca, FESTA, `${v.nome}: a marca sem o ponto`);
      assert.equal(depois.texto, antes.texto, `${v.nome}: o texto do roteiro não muda`);
      assert.deepEqual(await artesDe(v), DEPOIS, `${v.nome}: o card fica igual`);
      await capturar('4-sem-aviso');
      await semCheckVerde(p, v.nome);
      await semUnha(p, v.nome);
      await semRolagemDeLado(p, v.nome);
      await tela.fechar();
      console.log(`ok (${v.nome}): o dividir no card e no Trello, no lugar da de origem${v.aparelho === 'computador' ? ', o desfazer' : ''}, e o "tirar a pontuação"`);
    }
    // a lista da revisão sem a Produção: o mesmo aviso, com a mesma correção, na linha de baixo do item
    if (!SO_CAPTURAS) {
      const tela = await abrirTela(navegador, s, 'revisao', { pessoa: DORA, id: SEM_CARD.rot, vocab: VOCAB });
      const { p } = tela;
      await mostrarOsCartoes(p);
      const tirar = p.getByRole('button', { name: `Tirar a pontuação sobrando de "${FESTA}."` }).first();
      await tirar.waitFor({ timeout: 30000 });
      if (CAPTURAS) await p.locator('.artes.so-lista >> visible=true').first().screenshot({ path: join(CAPTURAS, 'lista-da-revisao-sem-card-aviso.png') });
      await tirar.click();
      await p.locator('.artes.so-lista .aviso-na-arte').waitFor({ state: 'detached', timeout: 10000 });
      await p.waitForTimeout(1500);
      assert.equal((await marcaNoTexto(SEM_CARD, 'd3')).marca, FESTA, 'sem card: a marca sem o ponto');
      if (CAPTURAS) await p.locator('.artes.so-lista >> visible=true').first().screenshot({ path: join(CAPTURAS, 'lista-da-revisao-sem-card-depois.png') });
      await semUnha(p, 'sem card');
      await tela.fechar();
      console.log('ok (sem card): o "tirar a pontuação" na lista da revisão');
    }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador?.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
