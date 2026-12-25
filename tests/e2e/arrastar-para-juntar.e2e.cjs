// Ponta a ponta do Juntar pelo arrasto (#608), rodado à parte do vitest: `npm run e2e:arrastar-para-juntar`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos: em
// SP, o Show e o "Domingo Final" na Entrada e o "Domingo" e a Cozinha na Produzindo; no RJ, o Rio na Produzindo. O Domingo e
// o Domingo Final diferem em tudo que se escolhe. Tudo fictício.
// - `noMouse`: levantar o card não move nenhum outro; indo em linha reta até o meio do card de baixo, ninguém sai do lugar;
//   parado ali, o sinal aparece fora do card de baixo e a coluna dele se tinge; solto antes dos 2 s, o card cai embaixo do
//   outro; na borda, a vaga abre e muda a ordem; o Esc e a outra praça não mudam nada; os 2 s abrem o Juntar. No Kanban e na
//   Lista;
// - `asEscolhas`: a tabela abre no padrão de cada parte; o clique e as setas escolhem; o inverter mantém o que foi mexido; as
//   artes se renomeiam e se apagam ali; o nome repetido é recusado antes de juntar; a entregue que sai conta no botão; o
//   Shift + Enter vale com o foco no campo, num texto e em lugar nenhum, e a tecla presa não; o × fecha como o Cancelar;
//   juntado, os três sistemas ficam como a tabela dizia, e o Desfazer devolve tudo;
// - `oCardMudou`: o card que muda com a janela aberta não se junta; a janela diz, relê e guarda as escolhas;
// - `semResposta`: o juntar cuja resposta se perde fecha a janela e mostra o Desfazer; o nome de cada opção diz a coluna;
// - `semOPrazo`: quem não muda o prazo do card que fica vê o do outro card desligado, com o motivo na dica;
// - `noCardAberto`: na janela aberta pelo card, o Esc no balão da pessoa fecha só o balão: a janela e o card ficam;
// - `noDedo`: no tablet, segurar levanta e parar 2 s junta; no celular, em pé e deitado, o arrasto só muda a coluna.
// Com SO=nome (ou vários, separados por vírgula), só elas.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:arrastar-para-juntar
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirCard, abrirTela, assentou } = require('./chegar.cjs');
const { areaDeToque, noMenuDoCard, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

const ANA = 'ana.souza@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const daqui = (n) => new Date(Date.parse(`${hoje}T12:00:00Z`) + n * 86_400_000).toISOString();
const [D, M] = [Number(daqui(3).slice(8, 10)), Number(daqui(3).slice(5, 7))];
const NOMES = { show: `Show da Noite ${D}/${M} SP`, final: `Domingo de Estrelas Final ${D}/${M} SP`, domingo: `Domingo de Estrelas ${D}/${M} SP`, cozinha: `Cozinha de Exemplo ${D}/${M} SP`, rio: `RIO Festa Fictícia ${D}/${M}` };
const N = { show: 1, final: 2, domingo: 3, cozinha: 4, rio: 5 };
const ENTRADA = 'promeiro:pracas/entrada';
const PRODUZINDO = 'promeiro:pracas/produzindo';
const arte = (qual, o) => ({ id: `recArr${N[qual]}`, fields: { card_ID: card(N[qual]), claquete: NOMES[qual], status: '["ENTRADA"]', entregue: false, arquivado: false, designers: '[]', praca: '["SP"]', filme: null, data_entrada: daqui(-N[qual]), ...o } });
const LINHAS = () => [
  arte('show', { artes: 'HOJE | AMANHÃ' }),
  arte('final', { artes: 'VINHETA FINAL | DOMINGO' }),
  arte('domingo', { artes: 'HOJE | AMANHÃ | DOMINGO', status: '["PRODUZINDO"]', designers: '["Ana Souza"]' }),
  arte('cozinha', { artes: 'HOJE', status: '["PRODUZINDO"]', designers: '["Ana Souza"]' }),
  arte('rio', { artes: 'HOJE', status: '["PRODUZINDO"]', designers: '["Beto Lima"]', praca: '["RJ"]' }),
];
const CARDS = () =>
  Object.fromEntries(LINHAS().map(({ fields: f }) => [f.card_ID, { nome: f.claquete, lista: f.praca.includes('RJ') ? 'entradaRJ' : 'entradaSP', membros: JSON.parse(f.designers).map((d) => (d === 'Ana Souza' ? 'membroAna' : 'membroBeto')), checklists: [{ itens: f.artes.split(' | ').map((nome) => ({ nome })) }] }]));

/** O servidor com os cinco cards. @returns { navegador, s, trello, id: { show, final… }, foto, voltar, descer } */
async function montar({ linhas = LINHAS(), cards = CARDS() } = {}) {
  const { chromium } = require('playwright');
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { trelloFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'trello-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const designers = [['Ana Souza', ANA, 'membroAna'], ['Beto Lima', 'beto.lima@exemplo.com', 'membroBeto'], ['Clara Reis', 'clara.reis@exemplo.com', 'membroClara']].map(([designer, email, designer_ID], i) => ({ id: `recDesArr${i}`, fields: { designer, email, designer_ID, status: 'ativo' } }));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: linhas, designers } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = trelloFalso(cards, { quadro: 'quadroE2e' });
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const doTrello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar: trello.buscar };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello: doTrello, env: { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas } });
  await s.app.pessoasProntas;
  await s.app.releituraPronta;
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Ana Souza', '', 'designer', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(ANA, daqui(0));
  // a Ana junta e também muda o prazo
  s.db.prepare("UPDATE papeis SET permissoes = json_insert(permissoes, '$[#]', 'prazo') WHERE id = 'designer'").run();
  const pedir = async (caminho, corpo, quem = ANA) => {
    const r = await fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': quem, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    assert.equal(r.status, 200, `${caminho}: ${await r.text()}`);
  };
  const id = Object.fromEntries(Object.keys(N).flatMap((k) => {
    const l = s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(N[k]));
    return l ? [[k, l.id]] : [];
  }));
  const prazo = (n, h) => `${daqui(n).slice(0, 10)}T${h}:00:00.000Z`;
  await pedir('/producoes/prazo', { producao: id.final, prazo: prazo(2, 13) }, CHEFE);
  await pedir('/producoes/prazo', { producao: id.domingo, prazo: prazo(1, 18) }, CHEFE);
  await pedir('/producoes/descricao', { producao: id.final, descricao: 'Chamada da final, 30 s. Usar a foto oficial do elenco.' });
  await pedir('/producoes/designer', { producao: id.final, designer: 'Clara Reis', entra: true });
  await pedir('/producoes/arte', { producao: id.final, arte: 'DOMINGO', acao: 'marcar' });
  await pedir('/producoes/arte', { producao: id.domingo, arte: 'HOJE', acao: 'marcar' });
  await pedir('/producoes/arte', { producao: id.domingo, arte: 'Trocar a cor do lettering', acao: 'incluir', alteracao: true });
  s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('rotDomingo', ?, 'Ana Souza', ?, ?, ?, ?)").run(ANA, JSON.stringify({ claquete: NOMES.domingo }), JSON.stringify({ type: 'doc', content: [] }), daqui(-2), daqui(-2));
  s.db.prepare("UPDATE producoes SET roteiro_id = 'rotDomingo' WHERE id = ?").run(id.domingo);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGM4c+bMfwAIGgN9G8SvnwAAAABJRU5ErkJggg==', 'base64');
  for (const [i, nome] of ['foto-do-elenco.png', 'logo-da-final.png'].entries())
    s.db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em, quem, tamanho, card) VALUES (?, 'card', ?, ?, 'image/png', ?, ?, 'Beto Lima', ?, ?)").run(`00000000-0000-4000-8000-00000000000${i + 1}`, id.final, nome, png, daqui(-1), png.length, card(N.final));
  const navegador = await chromium.launch();
  /** O que os dois Domingos têm no PROMeiro e no Trello: o que o desfazer devolve. */
  const foto = () => ({
    producoes: s.db.prepare("SELECT id, claquete, etapa, prazo_em, descricao, roteiro_id, designers, artes_novas, artes_apagadas, artes_renomeadas, artes_marcadas, designers_das_artes, apagada FROM producoes WHERE id IN (?, ?) ORDER BY id").all(id.final, id.domingo),
    anexos: s.db.prepare("SELECT id, chave FROM anexos WHERE tipo = 'card' ORDER BY id").all(),
    trello: ['final', 'domingo'].map((k) => ({ ...trello.cardDe(card(N[k])), membros: [...trello.cardDe(card(N[k])).membros].sort(), itens: trello.itensDe(card(N[k])) })),
    comentarios: trello.estado.comentarios.length,
  });
  /** As etapas e a ordem do começo, para uma conferência não depender da outra. */
  const voltar = async () => {
    for (const [k, etapa] of [['show', 'entrada'], ['final', 'entrada'], ['domingo', 'produzindo'], ['cozinha', 'produzindo'], ['rio', 'produzindo']]) s.db.prepare('UPDATE producoes SET etapa = ? WHERE id = ?').run(etapa, id[k]);
    s.db.prepare("DELETE FROM preferencias WHERE chave = 'producoes.ordemDosCards'").run();
  };
  return { navegador, s, trello, id, foto, voltar, pedir, descer: async () => (await navegador.close(), await s.descer()) };
}

/** As Produções da Ana, sem subgrupo (a ordem livre). */
const QUADRO = { 'producoes.quadro': { subgrupo: null, subgrupos: {}, ordem: {}, semSeparar: [] } };
const abrirAsProducoes = (m, o = {}) => abrirTela(m.navegador, m.s, 'producoes', { pessoa: ANA, vocab: VOCAB, ...o, preferencias: { ...QUADRO, ...o.preferencias } });
const ok = (t) => console.log(`ok - ${t}`);
const doCard = (p, id) => p.locator(`.quadro-lugar[data-de="${id}"]:not(.saindo *) .prod-card`);
const caixaDe = async (l) => {
  const b = await l.boundingBox();
  assert.ok(b, 'o card está à vista');
  return b;
};
const meioDe = async (p, id) => {
  const b = await caixaDe(doCard(p, id));
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Os cards de uma coluna, de cima para baixo, pelo id. */
const ordemEm = (p, k) => p.evaluate((k) => [...document.querySelectorAll(`[data-alvo="${k}"] .quadro-lugar[data-de]`)].filter((l) => !l.closest('.saindo')).map((l) => l.dataset.de), k);
/** Onde cada card que não está no ar aparece na tela. */
const lugares = (p, menos) => p.evaluate((menos) => Object.fromEntries([...document.querySelectorAll('.quadro-lugar[data-de]')].filter((l) => l.dataset.de !== menos && !l.closest('.saindo')).map((l) => [l.dataset.de, [Math.round(l.getBoundingClientRect().left), Math.round(l.getBoundingClientRect().top)]])), menos);
const noAr = (p) => p.evaluate(() => /quadro-arrastando/.test(document.documentElement.className));

/** Pega o card pelo título e o levanta, sem sair do lugar dele. */
async function levantar(p, id) {
  const b = await caixaDe(doCard(p, id).locator('.prod-leve-titulo'));
  const de = { x: b.x + 12, y: b.y + b.height / 2 };
  await p.mouse.move(de.x, de.y);
  await p.mouse.down();
  await p.mouse.move(de.x + 5, de.y + 5, { steps: 3 });
  await p.waitForFunction(() => document.documentElement.classList.contains('quadro-arrastando'));
  return de;
}
const juntarAberto = (p) => p.locator('.janela-dialogo', { hasText: 'Juntar dois cards' });

async function noMouse(m) {
  for (const visualizacao of ['kanban', 'lista']) {
    await m.voltar();
    const { id } = m;
    const tela = await abrirAsProducoes(m, { preferencias: { 'producoes.visao': { visualizacao, agrupamento: 'praca' } } });
    const { p } = tela;
    const onde = visualizacao === 'kanban' ? 'no Kanban' : 'na Lista';
    // levantar: nenhum outro anda, e o lugar fica do tamanho do card
    const antes = await lugares(p, id.final);
    const tamanho = (await caixaDe(p.locator(`.quadro-lugar[data-de="${id.final}"]`))).height;
    await levantar(p, id.final);
    await p.waitForTimeout(500);
    assert.deepEqual(await lugares(p, id.final), antes, `${onde}: ao levantar, nenhum card anda`);
    assert.equal(Math.round((await caixaDe(p.locator(`.quadro-lugar[data-de="${id.final}"]`))).height), Math.round(tamanho), `${onde}: o lugar do tamanho do card`);

    // em linha reta até o meio do Domingo: ninguém anda no caminho nem parado ali
    const alvo = await meioDe(p, id.domingo);
    await p.mouse.move(alvo.x, alvo.y, { steps: 25 });
    assert.equal(await p.locator('.juntar-no-ar[data-visivel]').count(), 0, `${onde}: quem só passa não vê sinal`);
    await p.locator('.juntar-no-ar[data-visivel] .juntar-pilula:visible').waitFor({ timeout: 1500 });
    assert.deepEqual(await lugares(p, id.final), antes, `${onde}: indo até o meio, nenhum card anda`);
    const [etiqueta, debaixo] = [await caixaDe(p.locator('.juntar-etiqueta')), await caixaDe(doCard(p, id.domingo))];
    assert.ok(etiqueta.y >= debaixo.y + debaixo.height, `${onde}: a etiqueta embaixo do card de baixo`);
    assert.equal(await p.locator('.juntar-alvo:visible').count(), 1, `${onde}: o contorno no card de baixo`);
    assert.ok((await p.locator(`[data-alvo="${PRODUZINDO}"]`).getAttribute('data-cai-aqui')) !== null, `${onde}: a coluna do card de baixo se tinge`);
    // solto antes dos 2 s: cai embaixo do Domingo, sem juntar
    await p.mouse.up();
    await assentou(p);
    const depois = await ordemEm(p, PRODUZINDO);
    assert.equal(depois[depois.indexOf(id.domingo) + 1], id.final, `${onde}: solto no meio, cai embaixo do outro`);
    assert.equal(await p.locator('.janela-dialogo').count(), 0);
    ok(`${onde}: levantar e ir até o meio não movem ninguém; solto antes dos 2 s, cai embaixo do outro`);

    // a borda muda a ordem: a vaga abre embaixo da Cozinha depois de o ponteiro parar
    await levantar(p, id.final);
    const b = await caixaDe(doCard(p, id.cozinha));
    await p.mouse.move(b.x + b.width / 2, b.y + b.height - 5, { steps: 12 });
    await p.locator(`[data-alvo="${PRODUZINDO}"] .quadro-lugar[data-chegada]`).waitFor({ timeout: 1500 });
    await assentou(p);
    await p.mouse.up();
    await assentou(p);
    const ordem = await ordemEm(p, PRODUZINDO);
    assert.equal(ordem[ordem.indexOf(id.cozinha) + 1], id.final, `${onde}: na borda de baixo, cai depois do card`);
    ok(`${onde}: na borda, a vaga abre e muda a ordem`);

    // o Esc devolve; a outra praça só avisa
    const comeco = [await ordemEm(p, ENTRADA), await ordemEm(p, PRODUZINDO)];
    await levantar(p, id.show);
    const noMeio = await meioDe(p, id.domingo);
    await p.mouse.move(noMeio.x, noMeio.y, { steps: 10 });
    await p.locator('.juntar-no-ar[data-visivel]').waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await noAr(p), false);
    await p.waitForTimeout(2100);
    assert.equal(await p.locator('.janela-dialogo').count(), 0, `${onde}: depois do Esc, a conta não corre`);
    await p.mouse.up();
    await levantar(p, id.show);
    const noRio = await meioDe(p, id.rio);
    await p.mouse.move(noRio.x, noRio.y, { steps: 10 });
    await p.locator('.juntar-pilula[data-aviso]').waitFor({ timeout: 3500 });
    assert.equal(await p.locator('.juntar-alvo:visible').count(), 0, `${onde}: sem o contorno na outra praça`);
    await p.mouse.move(noRio.x, (await caixaDe(doCard(p, id.rio))).y + 4, { steps: 4 });
    await p.mouse.up();
    await assentou(p);
    assert.deepEqual([await ordemEm(p, ENTRADA), await ordemEm(p, PRODUZINDO)], comeco, `${onde}: o Esc e a outra praça não mudam nada`);
    assert.equal(await p.locator('.janela-dialogo').count(), 0);
    ok(`${onde}: o Esc devolve o card, e na outra praça vem só o aviso`);

    // os 2 s abrem o Juntar, e o card volta ao lugar
    await levantar(p, id.show);
    await p.mouse.move(noMeio.x, noMeio.y, { steps: 10 });
    await juntarAberto(p).locator('.juntar-tabela').waitFor({ timeout: 4000 });
    assert.equal(await noAr(p), false);
    // com o botão do mouse ainda apertado, nada se seleciona nem se fecha
    await p.mouse.move(noMeio.x + 60, noMeio.y + 60, { steps: 5 });
    await p.mouse.up();
    assert.equal(await p.evaluate(() => String(getSelection())), '', `${onde}: soltar o mouse não seleciona texto`);
    assert.equal(await juntarAberto(p).count(), 1);
    assert.deepEqual(await juntarAberto(p).locator('.juntar-claquete').first().textContent(), NOMES.show, `${onde}: o arrastado sai`);
    await p.keyboard.press('Escape');
    await juntarAberto(p).waitFor({ state: 'detached' });
    assert.deepEqual([await ordemEm(p, ENTRADA), await ordemEm(p, PRODUZINDO)], comeco);
    ok(`${onde}: 2 s no meio abrem o Juntar`);
    await tela.fechar();
  }
}

/** Para o Domingo Final sobre o Domingo e espera a tabela. */
async function abrirOJuntar(p, m) {
  await levantar(p, m.id.final);
  const alvo = await meioDe(p, m.id.domingo);
  await p.mouse.move(alvo.x, alvo.y, { steps: 10 });
  const janela = juntarAberto(p);
  await janela.locator('.juntar-tabela').waitFor({ timeout: 4000 });
  await p.mouse.up();
  await assentou(p);
  return janela;
}
const valor = (janela, parte, coluna) => janela.locator(`.juntar-linha[data-parte="${parte}"] [data-coluna="${coluna}"]`);
/** A coluna escolhida de cada parte. */
const escolhidas = (janela) => janela.locator('.juntar-linha').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.dataset.parte, l.querySelector('[aria-checked="true"]').dataset.coluna])));
const [DO_FICA, DO_SAI, JUNTOS] = ['do que fica', 'do que sai', 'os dois juntos'];
const artesDe = (l) => l.locator('.pa-arte').evaluateAll((as) => as.filter((a) => !a.closest('.saindo')).map((a) => `${a.dataset.arte}${a.classList.contains('marcada') ? ':entregue' : ''}`));

async function asEscolhas(m) {
  await m.voltar();
  const tela = await abrirAsProducoes(m);
  const { p } = tela;
  const antes = m.foto();
  let janela = await abrirOJuntar(p, m);
  assert.deepEqual(await janela.locator('.juntar-parte').allTextContents(), ['Nome / Claquete', 'Prazo', 'Descrição', 'Roteiro', 'Artes', 'Alterações', 'Anexos', 'Designers'], 'a mesma atração não vira escolha');
  assert.deepEqual(await escolhidas(janela), { nome: DO_FICA, prazo: DO_FICA, descricao: DO_SAI, roteiro: DO_FICA, artes: JUNTOS, alteracoes: JUNTOS, anexos: JUNTOS, designers: JUNTOS }, 'o padrão, com o campo vazio vindo do outro');
  assert.deepEqual(await artesDe(valor(janela, 'artes', JUNTOS)), ['HOJE:entregue', 'AMANHÃ', 'DOMINGO:entregue', 'VINHETA FINAL'], 'a entregue num dos dois fica entregue');
  assert.deepEqual(await artesDe(valor(janela, 'artes', DO_FICA)), ['HOJE:entregue', 'AMANHÃ', 'DOMINGO'], 'a coluna do card mostra como está nele');
  assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Cancelar', 'o foco no Cancelar');
  assert.equal((await janela.locator('.confirmacao-dica').textContent()).trim(), 'Shift + Enter junta.');
  for (const f of [semCheckVerde, semRolagemDeLado]) await f(p, 'o Juntar');
  await semUnha(p, 'o Juntar', '.janela-dialogo *');
  ok('a tabela abre só com o que difere, no padrão de cada parte');

  // as setas trocam a opção, e o Tab anda por linha
  await valor(janela, 'prazo', DO_FICA).focus();
  await p.keyboard.press('ArrowRight');
  assert.equal((await escolhidas(janela)).prazo, DO_SAI);
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.closest('.juntar-linha')?.dataset.parte), 'descricao', 'o Tab vai à linha seguinte');
  // só as artes do que sai: a HOJE, entregue, sai do card
  await valor(janela, 'artes', DO_SAI).click({ position: { x: 6, y: 4 } });
  const juntar = janela.locator('.confirmacao-acoes .primario');
  assert.equal(await juntar.textContent(), 'Juntar1 arte entregue sai do card');
  assert.equal(await valor(janela, 'artes', DO_FICA).locator('li', { has: p.locator('.juntar-arte-sai') }).getAttribute('data-arte'), 'HOJE');
  // o inverter troca os papéis e mantém a escolha: as artes continuam vindo do mesmo card
  await janela.getByRole('button', { name: 'inverter' }).click();
  await assentou(p);
  assert.equal(await janela.locator('.juntar-card').last().locator('.juntar-claquete').textContent(), NOMES.final);
  assert.deepEqual({ ...(await escolhidas(janela)), nome: 0 }, { nome: 0, prazo: DO_FICA, descricao: DO_FICA, roteiro: DO_SAI, artes: DO_FICA, alteracoes: JUNTOS, anexos: JUNTOS, designers: JUNTOS });
  await janela.getByRole('button', { name: 'inverter' }).click();
  await assentou(p);
  ok('as setas e o clique escolhem; a entregue que sai conta no botão; o inverter mantém as escolhas');

  // a lista dos dois juntos se edita: apagar, renomear, e o nome repetido recusado
  const juntos = valor(janela, 'artes', JUNTOS);
  await juntos.getByRole('button', { name: 'Apagar VINHETA FINAL' }).click();
  await juntos.getByRole('button', { name: /Mudar o texto da arte 2: AMANHÃ/ }).click();
  await p.keyboard.type('HOJE');
  await p.keyboard.press('Shift+Enter');
  await janela.getByRole('alert').waitFor();
  assert.match(await janela.getByRole('alert').textContent(), /Já há uma arte com o nome HOJE/);
  await p.waitForTimeout(300);
  assert.equal(await janela.count(), 1, 'o nome recusado não junta sem a pessoa ver');
  await juntos.getByRole('button', { name: /Mudar o texto da arte 2: AMANHÃ/ }).click();
  await p.keyboard.type('amanhã cedo');
  await p.keyboard.press('Enter');
  assert.equal(await janela.getByRole('alert').count(), 0);
  assert.deepEqual(await artesDe(juntos), ['HOJE:entregue', 'AMANHÃ CEDO', 'DOMINGO:entregue']);
  assert.equal((await escolhidas(janela)).artes, JUNTOS, 'mexer na lista a escolhe');
  ok('as artes se renomeiam e se apagam na lista dos dois juntos; o nome repetido é recusado');

  // a tecla presa, com o foco em lugar nenhum: nada; o Enter no Cancelar cancela; o × também, sem levar o foco inicial
  await janela.locator('h2').click();
  await p.evaluate(() => document.activeElement?.blur());
  await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, repeat: true, bubbles: true })));
  await p.waitForTimeout(200);
  assert.deepEqual(m.foto(), antes, 'a tecla presa não junta');
  await janela.getByRole('button', { name: 'Fechar' }).click();
  await janela.waitFor({ state: 'detached' });
  janela = await abrirOJuntar(p, m);
  await p.keyboard.press('Enter');
  await janela.waitFor({ state: 'detached' });
  assert.deepEqual(m.foto(), antes, 'fechar não muda nada');
  ok('a tecla presa não junta; o × e o Enter no Cancelar fecham');

  // o balão da pessoa por cima da janela, inteiro na tela; o Esc fecha só ele
  janela = await abrirOJuntar(p, m);
  await janela.locator('.juntar-rolo').evaluate((r) => r.scrollTo(0, r.scrollHeight));
  await valor(janela, 'designers', JUNTOS).getByRole('button', { name: /Clara/ }).click();
  const balao = p.locator('.cu-balao-pessoa');
  await balao.waitFor();
  const b = await caixaDe(balao);
  assert.ok(b.y >= 0 && b.y + b.height <= p.viewportSize().height, 'o balão cabe na tela');
  assert.ok(await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.cu-balao-pessoa'), { x: b.x + b.width / 2, y: b.y + 20 }), 'o balão por cima da janela');
  await p.keyboard.press('Escape');
  await balao.waitFor({ state: 'detached' });
  assert.equal(await janela.count(), 1, 'o Esc fechou só o balão');
  const [h2, fechar] = [await caixaDe(janela.locator('h2')), await caixaDe(janela.locator('.janela-fechar'))];
  assert.ok(Math.abs(h2.y + h2.height / 2 - fechar.y - fechar.height / 2) <= 1, 'o × no meio da linha do título, à vista com a tabela rolada');
  await janela.locator('.juntar-rolo').evaluate((r) => r.scrollTo(0, 0));

  // junta pelo Shift + Enter com o foco no campo do nome: o nome grava antes
  await valor(janela, 'nome', DO_SAI).click();
  await valor(janela, 'prazo', DO_SAI).click();
  await valor(janela, 'roteiro', DO_SAI).click();
  await valor(janela, 'artes', JUNTOS).getByRole('button', { name: 'Apagar AMANHÃ' }).click();
  await valor(janela, 'artes', JUNTOS).getByRole('button', { name: /Mudar o texto da arte 1: HOJE/ }).click();
  await p.keyboard.type('hoje à noite');
  await p.keyboard.press('Shift+Enter');
  const caixinha = p.locator('.desfazer', { hasText: 'Juntou' });
  await caixinha.waitFor();
  await janela.waitFor({ state: 'detached' });
  await p.waitForFunction((id) => ![...document.querySelectorAll(`.prod-card[data-producao="${id}"]`)].some((c) => !c.closest('.saindo')), m.id.final);
  const ficou = m.s.db.prepare('SELECT claquete, descricao, roteiro_id, designers FROM producoes WHERE id = ?').get(m.id.domingo);
  assert.deepEqual({ ...ficou }, { claquete: NOMES.final, descricao: 'Chamada da final, 30 s. Usar a foto oficial do elenco.', roteiro_id: null, designers: '["Ana Souza","Clara Reis"]' });
  const noTrello = m.trello.cardDe(card(N.domingo));
  assert.deepEqual([noTrello.nome, noTrello.membros], [NOMES.final, ['membroAna', 'membroClara']]);
  assert.deepEqual(m.trello.itensDe(card(N.domingo)), ['HOJE À NOITE:complete', 'DOMINGO:complete', 'ALTERAÇÃO: Trocar a cor do lettering:incomplete', 'VINHETA FINAL:incomplete']);
  assert.equal(m.trello.cardDe(card(N.final)).arquivado, true);
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await caixinha.waitFor({ state: 'detached' });
  await doCard(p, m.id.final).waitFor();
  assert.deepEqual(m.foto(), antes, 'o Desfazer devolve tudo');
  ok('o Shift + Enter no campo grava o nome e junta; o Desfazer devolve tudo');

  // num texto (o clique tira o foco dos botões), o Shift + Enter também junta
  janela = await abrirOJuntar(p, m);
  await janela.locator('.juntar-papel').first().click();
  await p.keyboard.press('Shift+Enter');
  await caixinha.waitFor();
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await caixinha.waitFor({ state: 'detached' });
  await doCard(p, m.id.final).waitFor();
  assert.deepEqual(m.foto(), antes);
  ok('depois do clique num texto, o Shift + Enter junta');
  await tela.fechar();
}

async function oCardMudou(m) {
  await m.voltar();
  const tela = await abrirAsProducoes(m);
  const { p } = tela;
  const janela = await abrirOJuntar(p, m);
  await valor(janela, 'prazo', DO_SAI).click();
  await m.pedir('/producoes/descricao', { producao: m.id.domingo, descricao: 'Escrita com a janela aberta.' });
  await janela.locator('.confirmacao-acoes .primario').click();
  await janela.getByRole('alert').waitFor();
  assert.match(await janela.getByRole('alert').textContent(), /mudou enquanto a janela estava aberta/);
  assert.match(await valor(janela, 'descricao', DO_FICA).textContent(), /Escrita com a janela aberta/, 'a tabela relida');
  assert.equal((await escolhidas(janela)).prazo, DO_SAI, 'as escolhas continuam');
  assert.equal(m.s.db.prepare('SELECT apagada FROM producoes WHERE id = ?').get(m.id.final).apagada, null);
  await janela.getByRole('button', { name: 'Cancelar' }).click();
  await m.pedir('/producoes/descricao', { producao: m.id.domingo, descricao: '' });
  ok('o card que mudou com a janela aberta não se junta: a janela diz, relê e guarda as escolhas');
  await tela.fechar();
}

/** O rodapé como o das outras janelas: o principal por último, na vertical da borda direita da tabela, e a dica à esquerda. */
async function oRodape(janela, onde, { comDica = true } = {}) {
  const [cancelar, juntar] = await Promise.all((await janela.locator('.confirmacao-acoes button').all()).map(caixaDe));
  assert.equal(await janela.locator('.confirmacao-acoes button').first().getAttribute('class'), 'botao-texto', `${onde}: o Cancelar é só texto`);
  const [tabela, x, papel] = [await caixaDe(janela.locator('.juntar-tabela')), await caixaDe(janela.locator('.janela-fechar svg')), await caixaDe(janela)];
  const direita = (c) => c.x + c.width;
  assert.ok(cancelar.x < juntar.x && Math.abs(cancelar.y + cancelar.height / 2 - juntar.y - juntar.height / 2) <= 1, `${onde}: o Cancelar antes do principal, na mesma linha`);
  assert.ok(Math.abs(direita(juntar) - direita(tabela)) <= 1 && Math.abs(direita(juntar) - direita(x)) <= 1, `${onde}: o principal na vertical da tabela e do ×`);
  assert.ok(Math.abs(papel.y + papel.height - juntar.y - juntar.height - 20) <= 1, `${onde}: 20 px embaixo dos botões, como no DialogoRecriar`);
  const dica = janela.locator('.confirmacao-dica');
  assert.equal(await dica.isVisible(), comDica, `${onde}: a dica das teclas`);
  if (comDica) assert.ok(Math.abs((await caixaDe(dica)).x - tabela.x) <= 1, `${onde}: a dica à esquerda`);
}

async function semResposta(m) {
  await m.voltar();
  const antes = m.foto();
  const tela = await abrirAsProducoes(m);
  const { p } = tela;
  const janela = await abrirOJuntar(p, m);
  const noQuadro = (await doCard(p, m.id.domingo).locator('.barra-das-artes-conta').first().textContent()).trim();
  assert.equal(await janela.locator('.juntar-card').last().locator('.juntar-sobre').innerText().then((t) => t.trim()), `${noQuadro} artes entregues`, 'o topo conta como o card do quadro');
  // o leitor de tela ouve a coluna e o estado de cada arte
  assert.equal(await valor(janela, 'artes', DO_FICA).getAttribute('aria-label'), 'do que fica: HOJE, entregue; AMANHÃ, por fazer; DOMINGO, por fazer');
  assert.match(await valor(janela, 'prazo', DO_SAI).getAttribute('aria-label'), /^do que sai: .* às 10h$/);
  // o servidor junta, e a rede cai antes de a resposta chegar
  await p.route('**/api/producoes/juntar', async (r) => (await r.fetch(), await r.abort()));
  await janela.locator('.confirmacao-acoes .primario').click();
  const caixinha = p.locator('.desfazer', { hasText: 'Juntou' });
  await caixinha.waitFor();
  await janela.waitFor({ state: 'detached' });
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await caixinha.waitFor({ state: 'detached' });
  await doCard(p, m.id.final).waitFor();
  assert.deepEqual(m.foto(), antes);
  ok('a resposta que se perde: a janela fecha com os cards juntados, e a caixinha desfaz');
  await tela.fechar({ conferir: false });
}

async function semOPrazo(m) {
  await m.voltar();
  const permissoes = (com) => m.s.db.prepare(`UPDATE papeis SET permissoes = ${com ? "json_insert(permissoes, '$[#]', 'prazo')" : "(SELECT json_group_array(value) FROM json_each(permissoes) WHERE value <> 'prazo')"} WHERE id = 'designer'`).run();
  permissoes(false);
  const tela = await abrirAsProducoes(m);
  const { p } = tela;
  const janela = await abrirOJuntar(p, m);
  const doSai = valor(janela, 'prazo', DO_SAI);
  assert.equal(await doSai.getAttribute('aria-disabled'), 'true');
  await doSai.hover({ force: true });
  await p.locator('.dica-lugar', { hasText: 'permissão do prazo' }).waitFor();
  if (process.env.CAPTURA) await p.screenshot({ path: process.env.CAPTURA });
  await doSai.click({ force: true });
  await valor(janela, 'prazo', DO_FICA).press('ArrowRight');
  assert.equal((await escolhidas(janela)).prazo, DO_FICA, 'o prazo do card que fica continua');
  await valor(janela, 'nome', DO_SAI).click();
  assert.equal((await escolhidas(janela)).nome, DO_SAI, 'as outras partes se escolhem');
  permissoes(true);
  ok('sem a permissão do prazo, o do outro card fica desligado, com o motivo na dica');
  await tela.fechar();
}

async function noCardAberto(m) {
  await m.voltar();
  const tela = await abrirAsProducoes(m);
  const { p } = tela;
  const painel = await abrirCard(tela, { claquete: 'Estrelas Final' });
  await noMenuDoCard(painel, 'Juntar a outro card');
  const escolha = p.locator('.entre-dialogo');
  await escolha.getByRole('searchbox').fill('Domingo de Estrelas');
  await escolha.getByRole('radio').first().click();
  const janela = juntarAberto(p);
  await janela.locator('.juntar-tabela').waitFor();
  await assentou(p);
  await oRodape(janela, 'no computador');
  await p.setViewportSize({ width: 390, height: 844 });
  await assentou(p);
  await oRodape(janela, 'estreita', { comDica: false });
  await valor(janela, 'artes', DO_SAI).click({ position: { x: 6, y: 4 } });
  await oRodape(janela, 'estreita, com o aviso no botão', { comDica: false });
  await valor(janela, 'artes', JUNTOS).click({ position: { x: 6, y: 4 } });
  await p.setViewportSize({ width: 1440, height: 900 });
  await janela.locator('.juntar-rolo').evaluate((r) => r.scrollTo(0, r.scrollHeight));
  await valor(janela, 'designers', JUNTOS).getByRole('button', { name: /Clara/ }).click();
  await p.locator('.cu-balao-pessoa').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.cu-balao-pessoa').waitFor({ state: 'detached' });
  await assentou(p);
  assert.equal(await janela.count(), 1, 'a janela continua aberta');
  assert.equal(await painel.count(), 1, 'e o card também');
  await p.keyboard.press('Escape');
  await janela.waitFor({ state: 'detached' });
  assert.equal(await painel.count(), 1, 'o Esc na janela fecha só a janela');
  ok('no card aberto, o Esc fecha uma coisa por vez: o balão, depois a janela');
  await tela.fechar();
}

/** Um dedo que segura, anda e fica. */
async function dedo(p, de, ate, { segurar = 550 } = {}) {
  const cdp = await p.context().newCDPSession(p);
  const toque = (type, pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos });
  await toque('touchStart', [de]);
  await p.waitForTimeout(segurar);
  for (let i = 1; i <= 12; i++) {
    await toque('touchMove', [{ x: de.x + ((ate.x - de.x) * i) / 12, y: de.y + ((ate.y - de.y) * i) / 12 }]);
    await p.waitForTimeout(16);
  }
  return { soltar: async () => (await toque('touchEnd', []), await cdp.detach()) };
}
const noCard = async (p, id) => {
  const l = doCard(p, id);
  await l.scrollIntoViewIfNeeded();
  const b = await caixaDe(l);
  return { x: b.x + b.width - 30, y: b.y + b.height / 2 };
};

async function noDedo(m) {
  await m.voltar();
  let tela = await abrirAsProducoes(m, { aparelho: 'tablet' });
  let { p } = tela;
  let d = await dedo(p, await noCard(p, m.id.final), await meioDe(p, m.id.domingo));
  await p.locator('.juntar-no-ar[data-visivel][data-toque]').waitFor({ timeout: 1500 });
  const [etiqueta, debaixo] = [await caixaDe(p.locator('.juntar-no-ar')), await caixaDe(doCard(p, m.id.domingo))];
  assert.ok(etiqueta.y + etiqueta.height <= debaixo.y, 'no dedo, a etiqueta em cima do card de baixo');
  await juntarAberto(p).locator('.juntar-tabela').waitFor({ timeout: 4000 });
  await d.soltar();
  await juntarAberto(p).locator('.juntar-tabela').waitFor();
  assert.equal(await p.locator('.dica-lugar').count(), 0, 'a dica que o segurar abriu no card não fica por cima da janela');
  assert.deepEqual(await juntarAberto(p).locator('.juntar-valor .txt b').evaluateAll((l) => l.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)), [], 'o nome da arte quebra, sem corte');
  await p.waitForTimeout(300);
  assert.equal(await juntarAberto(p).count(), 1, 'soltar o dedo não fecha');
  await oRodape(juntarAberto(p), 'no tablet');
  const fechar = await areaDeToque(juntarAberto(p).locator('.janela-fechar'));
  assert.ok(fechar.w >= 44 && fechar.h >= 44, `o × com 44 px de toque: ${JSON.stringify(fechar)}`);
  await juntarAberto(p).locator('.janela-fechar').tap();
  await juntarAberto(p).waitFor({ state: 'detached' });
  await tela.fechar();
  ok('no tablet: o dedo parado 2 s sobre outro card abre o Juntar');

  for (const aparelho of ['celular', 'deitado']) {
    await m.voltar();
    tela = await abrirAsProducoes(m, { aparelho });
    p = tela.p;
    await doCard(p, m.id.domingo).scrollIntoViewIfNeeded();
    d = await dedo(p, await noCard(p, m.id.domingo), await meioDe(p, m.id.cozinha));
    assert.equal(await noAr(p), true);
    await p.waitForTimeout(2400);
    assert.deepEqual([await p.locator('.juntar-no-ar').count(), await p.locator('.janela-dialogo').count()], [0, 0], `${aparelho}: sem sinal e sem janela`);
    await d.soltar();
    await assentou(p);
    assert.deepEqual((await ordemEm(p, PRODUZINDO)).length, 3);
    await tela.fechar();
  }
  ok('no celular, em pé e deitado: o arrasto não junta nem dá sinal');
}

const TODAS = { noMouse, asEscolhas, oCardMudou, semResposta, semOPrazo, noCardAberto, noDedo };
async function principal() {
  const pedidas = (process.env.SO || Object.keys(TODAS).join(',')).split(',');
  const m = await montar();
  let falhou = false;
  try {
    for (const nome of pedidas) await TODAS[nome](m);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await m.descer();
  }
  process.exit(falhou ? 1 : 0);
}
if (require.main === module) void principal();
module.exports = { montar, abrirAsProducoes, abrirOJuntar, levantar, meioDe, doCard, caixaDe, valor, dedo, noCard, juntarAberto, card, LINHAS, CARDS, NOMES, N, ANA, CHEFE, VOCAB, DO_FICA, DO_SAI, JUNTOS };
