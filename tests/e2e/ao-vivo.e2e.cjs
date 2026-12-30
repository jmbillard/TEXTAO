// Ponta a ponta do PROMeiro ao vivo (#344), rodado à parte do vitest: `npm run e2e:ao-vivo`.
//
// O aviso do Trello (o webhook, aqui de mentira: o POST assinado como o Trello assina) muda uma Produção, e as telas
// abertas em dois contextos do navegador (duas pessoas) se atualizam sozinhas em até 2 s, sem recarregar: as Produções
// (com o card aberto e a rolagem como estavam), o Hoje, a revisão e a Fila. Ao recarregar depois de uma mudança, o
// primeiro desenho já é o estado novo.
//
// Trello e Teable de mentira: nada sai para a rede. Ids, nomes e segredos inventados.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:ao-vivo
// Com CAPTURAS=pasta, grava as capturas e a sequência dos quadros da recarga.
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:ao-vivo');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const CAPTURAS = process.env.CAPTURAS || '';
const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const QUADRO = 'quadroAoVivo';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const card = (n) => `beef00${String(n).padStart(18, '0')}`;
const DIA = 86_400_000;
const dm = (n) =>
  new Date(Date.now() + n * DIA).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
  });

const ENV = {
  TRELLO_AVISO: '1',
  CADASTRO_ADMINS: CHEFE,
  TRELLO_KEY: 'chave-falsa',
  TRELLO_TOKEN: 'token-falso',
  TRELLO_QUADRO: QUADRO,
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_LISTA_ENTREGUES: 'lEntregues',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
};

/** O Trello de mentira: os webhooks, as ações do quadro (nenhuma) e a leitura dos cards (o checklist das artes). */
function trelloFalso() {
  const cards = new Map();
  const ok = (dados) => Response.json(dados);
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const rota = new URL(u).pathname.replace(/^\/1/, '');
    if (metodo === 'GET' && /^\/tokens\/[^/]+\/webhooks$/.test(rota)) return ok([]);
    if (metodo === 'POST' && rota === '/webhooks') return ok({ id: 'webhookFalso', active: true });
    if (metodo === 'GET' && rota.startsWith(`/boards/${QUADRO}`)) return ok([]);
    const doCard = /^\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(rota);
    if (metodo === 'GET' && doCard) {
      const c = cards.get(doCard[1]) ?? { checklists: [] };
      return ok(
        doCard[2]
          ? c.checklists
          : {
              id: doCard[1],
              closed: false,
              labels: [],
              idMembers: [],
              members: [],
              attachments: [],
              ...c,
            },
      );
    }
    if (metodo === 'GET' && /^\/cards\/[^/]+\/actions$/.test(rota)) return ok([]);
    // as escritas do espelho (o PROMeiro no card): aceitas e esquecidas
    if (metodo !== 'GET') return ok({});
    return new Response('não encontrado', { status: 404 });
  };
  return { env: ENV, buscar, consultar: async () => [], cards };
}

let n = 0;
/** Uma ação do Trello como o webhook manda (o `action`, com o quadro, a lista e o card). */
const acao = (type, data) => ({
  action: {
    id: `acaoAoVivo${++n}`,
    idMemberCreator: 'membroFalso',
    type,
    date: new Date(Date.now() + n).toISOString(),
    data: {
      board: { id: QUADRO, name: 'Quadro fictício' },
      list: { id: 'lEntradaSP', name: 'SP ENTRADA' },
      ...data,
    },
    memberCreator: {
      id: 'membroFalso',
      fullName: 'Pessoa Fictícia',
      username: 'ficticia',
    },
  },
  model: { id: QUADRO },
});
const doCard = (id, nome) => ({
  id,
  name: nome,
  idShort: 7,
  shortLink: id.slice(0, 8),
});

async function abrir(navegador, servidor, tela, email = LIA, { id, ...opcoes } = {}) {
  // quantas vezes cada tela leu o que mostra (a releitura ao vivo não vira uma rajada)
  const leituras = [];
  const t = await abrirTela(navegador, servidor, tela, {
    pessoa: email,
    id,
    vocab: VOCAB,
    contexto: { viewport: { width: 1600, height: 950 }, ...opcoes },
    async antes({ p }) {
      p.on('request', (r) => {
        const u = new URL(r.url());
        if (u.pathname.startsWith('/api/') && r.method() === 'GET') leituras.push(u.pathname);
      });
    },
  });
  return { ctx: t.ctx, p: t.p, erros: t.erros, leituras };
}

/** Quanto a máquina leva agora, na própria página, para uma ida ao servidor e dois quadros. */
const ritmoDaPagina = (p) =>
  p.evaluate(async () => {
    const t0 = performance.now();
    await (await fetch('/api/eu')).text();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return performance.now() - t0;
  });

/** Espera `cond` (no navegador) virar verdade e devolve em quantos ms; falha depois de `prazo`. Sem `prazo`, são os 2 s
    do #344 mais 4 vezes o ritmo da página, que só pesa com a máquina cheia; o relógio começa antes de medir o ritmo. */
async function emAte(p, cond, arg, prazo) {
  const t0 = Date.now();
  const ritmo = prazo ? 0 : await ritmoDaPagina(p);
  const limite = prazo ?? Math.round(2000 + 4 * ritmo);
  try {
    await p.waitForFunction(cond, arg, { timeout: Math.max(1, limite - (Date.now() - t0)), polling: 50 });
  } catch (e) {
    // SO_MEDIR=1 (a medida do antes, numa versão sem o #344): anota que não chegou e segue
    if (process.env.SO_MEDIR) return Infinity;
    throw new Error(`não chegou em ${limite} ms (o ritmo da página: ${Math.round(ritmo)} ms). ${e.message}`);
  }
  return Date.now() - t0;
}
const captura = async (p, nome) => CAPTURAS && p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });

async function principal() {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  // a Lia é designer (fictícia), com o id do membro no Trello de mentira
  const DESIGNERS = [
    {
      id: 'recDesignerAoVivo',
      fields: {
        designer: 'Lia Moraes',
        email: LIA,
        designer_ID: 'membroLia',
        status: 'ativo',
      },
    },
  ];
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  // a produção da arte (vazia: as Produções nascem pelo aviso) e a tabela designers
  const teable = teableFalso({ ARTE_producao: 'arte_ao_vivo', designers: 'designers_ao_vivo' }, { registros: { ARTE_producao: [], designers: DESIGNERS } });
  const PG = {
    TEABLE_PG_URL: 'postgres://falso',
    TEABLE_PG_ESQUEMA: 'bseFalso',
  };
  const falso = trelloFalso();
  falso.consultar = teable.consultar;
  falso.env = {
    ...ENV,
    ...PG,
    ...comTabelas({ ARTE_producao: 'arte_ao_vivo' }),
  };
  const s = await subir({
    trello: falso,
    teable,
    pg: teable.abrirPg,
    agendar: () => ({ unref() {} }),
    env: { ...ENV, ...TEABLE_FALSO, ...PG },
  });
  await s.app.pessoasProntas;
  const base = s.api.replace(/\/api$/, '');
  const avisar = async (corpo) => {
    const texto = JSON.stringify(corpo);
    const r = await fetch(base + ROTA, {
      method: 'POST',
      body: texto,
      headers: {
        'content-type': 'application/json',
        'x-trello-webhook': createHmac('sha1', SEGREDO)
          .update(texto + PROMEIRO + ROTA)
          .digest('base64'),
      },
    });
    assert.equal(r.status, 200, 'o aviso assinado é aceito');
  };
  const SHOW = `Show Fictício ${dm(2)} SP`;
  const ID = card(1);
  const itens = [
    { id: 'itemHoje', name: 'HOJE', state: 'incomplete' },
    { id: 'itemAmanha', name: 'AMANHÃ', state: 'incomplete' },
  ];
  falso.cards.set(ID, {
    checklists: [{ id: 'listaAoVivo', name: 'ARTES PRODUZIDAS', checkItems: itens }],
  });
  await avisar(acao('createCard', { card: doCard(ID, SHOW) }));
  await s.app.avisosEmDia();
  await s.app.avisosEmDia();
  // mais cards na tela (a rolagem tem para onde ir)
  for (let i = 2; i <= 14; i++)
    await avisar(
      acao('createCard', {
        card: doCard(card(i), `Chamada Fictícia ${i} ${dm(3)} SP`),
      }),
    );
  await s.app.avisosEmDia();
  const producao = (
    await (
      await fetch(`${s.api}/producoes?card=${ID}`, {
        headers: { 'cf-access-authenticated-user-email': CHEFE },
      })
    ).json()
  ).producoes[0];
  assert.ok(producao?.id, 'a Produção do card nasceu pelo aviso');
  // o Roteiro (fictício) do card: a revisão mostra a Produção dele
  const ROTEIRO = 'roteiro-ao-vivo';
  const agora = new Date().toISOString();
  const meta = {
    claquete: SHOW,
    titulo: SHOW,
    dataExibicao: new Date(Date.now() + 2 * DIA).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }),
    programa: 'Programa Fictício',
    praca: 'SP',
    redator: 'Redator Fictício',
    editor: 'Editor Fictício',
    status: 'rascunho',
    duracaoAlvoSeg: 30,
    duracaoModo: 'fechar',
    layout: 'padrao',
  };
  const doc = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'LOC: ' },
          {
            type: 'text',
            text: 'HOJE',
            marks: [
              {
                type: 'arte',
                attrs: { id: 'a0', subtipo: '', sugerido: false },
              },
            ],
          },
        ],
      },
    ],
  };
  const put = await fetch(`${s.api}/roteiros/${ROTEIRO}`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      'cf-access-authenticated-user-email': CHEFE,
    },
    body: JSON.stringify({
      roteiro: {
        id: ROTEIRO,
        meta,
        doc,
        revisao: 1,
        criadoEm: agora,
        atualizadoEm: agora,
        publico: true,
      },
      nArtes: 1,
    }),
  });
  assert.ok(put.ok, `o roteiro fictício: ${put.status}`);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(ROTEIRO, producao.id);
  await s.app.mudancas?.olhar();

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // A: a Lia nas Produções, com o card aberto, a página rolada e a Descrição sendo escrita
    const a = await abrir(navegador, s, 'producoes');
    const cardDaTela = a.p.locator(`.prod-card[data-producao="${producao.id}"]`);
    await cardDaTela.waitFor();
    // B: a chefe na revisão do roteiro do card; C: a Lia no Hoje; D: a chefe na Fila
    const b = await abrir(navegador, s, 'revisao-do-editor', CHEFE, { id: ROTEIRO });
    const c = await abrir(navegador, s, 'hoje', LIA);
    const d = await abrir(navegador, s, 'fila', CHEFE);
    await b.p.locator('li.pa-arte[data-arte="HOJE"]').first().waitFor({ timeout: 15000 });
    await d.p.getByText(SHOW).first().waitFor({ timeout: 15000 });
    await c.p.waitForTimeout(1500);
    await cardDaTela.click();
    const dialogo = a.p.locator('[role="dialog"]');
    await dialogo.locator('li.pa-arte[data-arte="HOJE"]').waitFor();
    await a.p.evaluate(() => window.scrollTo(0, 120));
    for (const [x, n] of [
      [a, 'a-producoes-card'],
      [b, 'b-revisao'],
      [c, 'c-hoje'],
      [d, 'd-fila'],
    ])
      await captura(x.p, `antes-${n}`);
    const rolagemAntes = await a.p.evaluate(() => [window.scrollY, document.querySelector('[role="dialog"]')?.scrollTop ?? 0]);

    // 1. o membro entra no card no Trello: a Lia vira designer, a Produção vai para Produzindo
    await avisar(
      acao('addMemberToCard', {
        card: doCard(ID, SHOW),
        idMember: 'membroLia',
        member: { id: 'membroLia', name: 'Lia Moraes' },
      }),
    );
    const tempos = {};
    tempos.producoes = await emAte(
      a.p,
      (id) =>
        document.querySelector(`[data-coluna="produzindo"] .prod-card[data-producao="${id}"], .prod-card[data-producao="${id}"][data-coluna="produzindo"]`) ||
        [...document.querySelectorAll('[data-coluna="produzindo"]')].some((e) => e.querySelector(`[data-producao="${id}"]`)),
      producao.id,
    );
    tempos.cardAberto = await emAte(a.p, () => /produzindo/i.test(document.querySelector('[role="dialog"] .cu-cabeca')?.textContent ?? ''));
    tempos.hoje = await emAte(
      c.p,
      (nome) =>
        [...document.querySelectorAll('.hoje-grupo, section, [data-bloco]')].some((b) => /Meus cards|Demandas/.test(b.textContent) && b.textContent.includes(nome)),
      SHOW,
    );
    // no Hoje, a lista das artes do card só existe depois de aberta
    await c.p.locator('.prod-card', { hasText: SHOW }).locator('[aria-label^="Mostrar as artes"], [data-dica^="Mostrar as artes"]').first().click();
    // 2. a arte marcada no checklist do Trello (o Trello de mentira também a guarda: a leitura do card concorda)
    itens[0].state = 'complete';
    // a Lia escreve na Descrição do card aberto enquanto o aviso chega
    await dialogo.getByRole('button', { name: 'Adicionar descrição' }).click();
    const descricao = dialogo.getByRole('textbox', { name: 'Descrição' });
    await descricao.waitFor();
    await descricao.pressSequentially('Rascunho da Lia', { delay: 20 });
    await avisar(
      acao('updateCheckItemStateOnCard', {
        card: doCard(ID, SHOW),
        checklist: { id: 'listaAoVivo', name: 'ARTES PRODUZIDAS' },
        checkItem: { id: 'itemHoje', name: 'HOJE', state: 'complete' },
      }),
    );
    await descricao.pressSequentially(' sem parar', { delay: 20 });
    const marcada = (sel) => !!document.querySelector(sel);
    const sel = 'li.pa-arte.marcada[data-arte="HOJE"]';
    tempos.arteNoCard = await emAte(a.p, (s) => !!document.querySelector(`[role="dialog"] ${s}`), sel);
    tempos.arteNaRevisao = await emAte(b.p, marcada, sel);
    tempos.arteNoHoje = await emAte(c.p, marcada, sel);
    // 2b (#499). Vários itens novos no checklist, adicionados direto no Trello um atrás do outro: o card aberto, sem
    // recarregar, mostra todos na lista de artes
    const novos = ['LETTERING', 'TÍTULO', 'CHAMADA'];
    for (const [i, nome] of novos.entries()) itens.push({ id: `itemNovo${i}`, name: nome, state: 'incomplete' });
    for (const [i, nome] of novos.entries())
      await avisar(
        acao('createCheckItem', {
          card: doCard(ID, SHOW),
          checklist: { id: 'listaAoVivo', name: 'ARTES PRODUZIDAS' },
          checkItem: { id: `itemNovo${i}`, name: nome, state: 'incomplete' },
        }),
      );
    for (const nome of novos) tempos[`arteNova${nome}`] = await emAte(a.p, (s) => !!document.querySelector(`[role="dialog"] ${s}`), `li.pa-arte[data-arte="${nome}"]`);
    // 3. a Fila: o roteiro mudado por fora das rotas da fila (a manutenção, o Padeiro) também chega
    const NOVO = `Show Fictício Renomeado ${dm(2)} SP`;
    s.db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?').run(JSON.stringify({ ...meta, claquete: NOVO, titulo: NOVO }), ROTEIRO);
    tempos.fila = await emAte(d.p, (nome) => document.body.textContent.includes(nome), NOVO);
    console.log(
      `${process.env.SO_MEDIR ? 'medida' : 'ok'}: ao vivo, sem recarregar: ${Object.entries(tempos)
        .map(([n, ms]) => `${n} ${ms === Infinity ? 'não chegou' : `${ms} ms`}`)
        .join(', ')}`,
    );
    if (process.env.SO_MEDIR)
      for (const [x, n] of [
        [a, 'a-producoes-card'],
        [b, 'b-revisao'],
        [c, 'c-hoje'],
        [d, 'd-fila'],
      ])
        await captura(x.p, `depois-${n}`);

    // nada se perdeu: o card aberto continua (SO_MEDIR: a medida do antes segue só para a rede e a recarga)
    if (!process.env.SO_MEDIR) {
      assert.equal(await dialogo.count(), 1, 'o card aberto continua aberto');
      assert.match(await descricao.textContent(), /Rascunho da Lia sem parar/, 'o que a Lia escrevia continua no campo');
      assert.equal(await descricao.evaluate((e) => e === document.activeElement || e.contains(document.activeElement)), true, 'o foco continua na Descrição');
      assert.deepEqual(
        await a.p.evaluate(() => [window.scrollY, document.querySelector('[role="dialog"]')?.scrollTop ?? 0]),
        rolagemAntes,
        'a rolagem não mexeu',
      );
      for (const [x, n] of [
        [a, 'a-producoes-card'],
        [b, 'b-revisao'],
        [c, 'c-hoje'],
        [d, 'd-fila'],
      ])
        await captura(x.p, `depois-${n}`);
      console.log('ok: o card aberto continua aberto, com a rolagem, o foco e o texto da Descrição');

      // a releitura ao vivo não vira rajada: a primeira leitura e uma por mudança (o membro, a arte, a Descrição da
      // Lia, o roteiro, e cada item novo do checklist, que desde o #499 vai direto às artes, um aviso de cada vez), com
      // folga para a leitura do card que chega logo depois do aviso
      const porPraca = a.leituras.filter((x) => x === '/api/producoes/por-praca').length;
      assert.ok(porPraca <= 10, `as Produções leram ${porPraca} vezes`);
    }

    // 3b (#352). Com o aviso ligado, o andamento da Agenda (a Fila) e da revisão vem das Produções, ao vivo, com a
    // produção da arte no Teable parada: o roteiro vai para o card (o envio), e cada mudança do card no Trello chega
    // à Agenda e ao topo da revisão em até 2 s
    teable.estado.fora = true;
    s.db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em) VALUES (?, 'enviado', ?, ?)").run(ROTEIRO, ID, new Date().toISOString());
    // o card com Produção é o compacto das Produções (#455, c8bdf9f): a etapa vai na bolinha `.card-semana-sinal`; o sem Produção, no `.card-semana-etapa`
    const naAgenda = `:is(.card-semana, .card-semana-producao)[data-card="${ROTEIRO}"]`;
    const tem = ([sel, etapa]) => !!document.querySelector(`${sel} :is(.card-semana-etapa, .card-semana-sinal).${etapa}`);
    const agendaAoVivo = {};
    agendaAoVivo.envio = await emAte(d.p, tem, [naAgenda, 'produzindo'], 4000);
    await captura(d.p, 'antes-d-agenda');
    const cardDoTrello = falso.cards.get(ID);
    cardDoTrello.labels = [{ id: 'etqAprovacao', name: 'EM APROVAÇÃO', color: 'blue' }];
    await avisar(acao('addLabelToCard', { card: doCard(ID, SHOW), label: { id: 'etqAprovacao', name: 'EM APROVAÇÃO', color: 'blue' } }));
    agendaAoVivo.etiqueta = await emAte(d.p, tem, [naAgenda, 'aprovacao']);
    await captura(d.p, 'depois-d-agenda-aprovacao');
    cardDoTrello.labels = [];
    await avisar(acao('removeLabelFromCard', { card: doCard(ID, SHOW), label: { id: 'etqAprovacao', name: 'EM APROVAÇÃO', color: 'blue' } }));
    agendaAoVivo.semEtiqueta = await emAte(d.p, tem, [naAgenda, 'produzindo']);
    const RENOMEADO = `Show Fictício No Card ${dm(2)} SP`;
    await avisar(acao('updateCard', { card: doCard(ID, RENOMEADO), old: { name: SHOW } }));
    agendaAoVivo.nomeNaAgenda = await emAte(d.p, ([sel, nome]) => document.querySelector(sel)?.textContent.includes(nome), [naAgenda, RENOMEADO]);
    agendaAoVivo.nomeNaRevisao = await emAte(b.p, (nome) => document.body.textContent.includes(nome), RENOMEADO);
    await captura(d.p, 'depois-d-agenda-nome');
    await captura(b.p, 'depois-b-revisao-nome');
    console.log(
      `${process.env.SO_MEDIR ? 'medida' : 'ok'}: com o Teable parado, a Agenda e a revisão acompanham o card: ${Object.entries(agendaAoVivo)
        .map(([n, ms]) => `${n} ${ms === Infinity ? 'não chegou' : `${ms} ms`}`)
        .join(', ')}`,
    );
    teable.estado.fora = false;

    // 4. a rede cai e volta (o notebook que dormiu, o Wi-Fi trocado): o aviso que chegou nesse meio não se perde
    await a.p.keyboard.press('Escape');
    await a.p.keyboard.press('Escape');
    await a.ctx.setOffline(true);
    await avisar(
      acao('removeMemberFromCard', {
        card: doCard(ID, SHOW),
        idMember: 'membroLia',
        member: { id: 'membroLia', name: 'Lia Moraes' },
      }),
    );
    await a.p.waitForTimeout(1500);
    await a.ctx.setOffline(false);
    const voltou = await emAte(
      a.p,
      (id) => [...document.querySelectorAll('[data-coluna="entrada"]')].some((e) => e.querySelector(`[data-producao="${id}"]`)),
      producao.id,
      8000,
    );
    console.log(`${process.env.SO_MEDIR ? 'medida' : 'ok'}: a rede voltou e a tela se acertou em ${voltou === Infinity ? 'nunca (8 s)' : `${voltou} ms`}`);

    // 4b. o card chega à Entregue recolhida, que só monta os cards quando abre: a conta do topo sobe sem recarregar
    // com o card fechado: aberto, ele monta a coluna do card
    await a.p.locator('section.card-aberto').getByRole('button', { name: 'Fechar a Produção' }).click();
    await a.p.locator('section.card-aberto').waitFor({ state: 'detached' });
    const naRecolhida = () => {
      const col = document.querySelector('.quadro-coluna[data-coluna="entregue"][data-recolhida]:not(.saindo *)');
      return col ? Number(col.querySelector('.quadro-coluna-n').textContent) : 0;
    };
    const antesNaEntregue = await a.p.evaluate(naRecolhida);
    await avisar(
      acao('updateCard', {
        card: { ...doCard(ID, SHOW), idList: 'lSaidaSP' },
        listBefore: { id: 'lEntradaSP', name: 'SP ENTRADA' },
        listAfter: { id: 'lSaidaSP', name: 'SP SAÍDA' },
        old: { idList: 'lEntradaSP' },
      }),
    );
    await s.app.avisosEmDia();
    const chegouRecolhida = await emAte(
      a.p,
      ([id, n]) => {
        const col = document.querySelector('.quadro-coluna[data-coluna="entregue"][data-recolhida]:not(.saindo *)');
        return Number(col?.querySelector('.quadro-coluna-n').textContent) === n && ![...document.querySelectorAll(`.prod-card[data-producao="${id}"]`)].some((e) => !e.closest('.saindo, [data-coluna="entregue"]'));
      },
      [producao.id, antesNaEntregue + 1],
      4000,
    );
    console.log(`${process.env.SO_MEDIR ? 'medida' : 'ok'}: o card chegou à Entregue recolhida em ${chegouRecolhida === Infinity ? 'nunca' : `${chegouRecolhida} ms`}`);

    // 5. recarregar depois de uma mudança: o primeiro desenho já é o estado novo (nem um quadro do antigo)
    await a.p.addInitScript((id) => {
      window.__quadros = [];
      const olhar = () => {
        const el = document.querySelector(`.prod-card[data-producao="${id}"]`);
        if (el) window.__quadros.push(el.closest('[data-coluna]')?.getAttribute('data-coluna') ?? '?');
        if (window.__quadros.length < 120) requestAnimationFrame(olhar);
      };
      requestAnimationFrame(olhar);
    }, producao.id);
    const cdp = CAPTURAS ? await a.ctx.newCDPSession(a.p) : null;
    const quadros = [];
    if (cdp) {
      cdp.on('Page.screencastFrame', (f) => {
        quadros.push(f.data);
        void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      });
      await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 60,
        maxWidth: 800,
        everyNthFrame: 1,
      });
    }
    // aberta, a Entregue mostra o card, ainda sem recarregar; a escolha de abrir fica guardada
    const nomeDaEntregue = a.p.locator('.quadro-coluna[data-recolhida] .quadro-coluna-nome', { hasText: 'Entregue' });
    const guardou = a.p.waitForResponse((r) => r.request().method() !== 'GET' && r.url().includes('preferencia'));
    await nomeDaEntregue.click();
    await guardou;
    await a.p.locator(`.quadro-coluna[data-coluna="entregue"] .prod-card[data-producao="${producao.id}"]`).waitFor();
    await a.p.waitForTimeout(1000);
    const t0 = Date.now();
    await a.p.reload();
    await cardDaTela.waitFor({ state: 'attached' });
    const primeiroCard = Date.now() - t0;
    await a.p.waitForTimeout(1200);
    if (cdp) await cdp.send('Page.stopScreencast');
    const vistos = await a.p.evaluate(() => window.__quadros);
    assert.ok(vistos.length > 10, 'quadros gravados');
    assert.deepEqual([...new Set(vistos)], ['entregue'], `desde o primeiro quadro com o card, ele está no Entregue: ${vistos.slice(0, 8).join(', ')}`);
    if (CAPTURAS)
      quadros.forEach((q, i) => require('node:fs').writeFileSync(join(CAPTURAS, `recarga-${String(i).padStart(3, '0')}.jpg`), Buffer.from(q, 'base64')));
    console.log(`ok: na recarga, o card aparece já no Entregue em ${primeiroCard} ms, em todos os ${vistos.length} quadros (nenhum com o estado antigo)`);
    assert.deepEqual([...a.erros, ...b.erros, ...c.erros, ...d.erros], []);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}

if (require.main === module) principal();
