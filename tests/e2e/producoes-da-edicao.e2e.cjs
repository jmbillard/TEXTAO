// Ponta a ponta das Produções da edição (#236), rodado à parte do vitest: `npm run e2e:producoes-da-edicao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a pauta de ontem e de hoje e as Produções da arte das claquetes, todas fictícias.
// - A Carla (Editor, da praça SP): o menu da área de editor é "Produções · Roteiros, Pauta", sem o Montar, com a lupa
//   no lugar de todas; a tela é o quadro das Produções do design (a Dock, os conjuntos e o card leve), só com as
//   claquetes do SP, de todos os editores (o Show dela, a Novela do Bruno, a Cozinha de ontem, editada). "Produzir" leva o Show para Produzindo, "Entregar →" para Entregue
//   (o estado da edição no PROMeiro, que a Pauta lê), com a caixinha do desfazer; o "meus cards" deixa só os dela; a
//   lupa acha na pauta; o clique abre o card aberto universal no ponto de vista do editor (o "Desmarcar editada").
// - A Paula (Produtora da edição, da praça SP): vê todas as praças, com o selo em cada card e o filtro na Dock; as
//   preferências da edição não mexem nas da arte.
// - Os vencidos na frente na Produzindo; no celular, o topo do quadro igual ao do design; os botões da etapa na Lista.
// - Capturas no computador e no celular, no claro e no escuro; nada de unha nem de ✓ verde, sem rolar para o lado.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes-da-edicao
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { itensDoMenuDoCard, noMenuDoCard, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const { assentou } = require('./chegar.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes-da-edicao');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CARLA = 'carla.duarte@exemplo.com';
const PAULA = 'paula.prado@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const RENATA = 'renata.ribeiro@exemplo.com';
const SOLTO = 'solto.silva@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const ontem = mais(hoje, -1);
const SHOW = `Show da Tarde ${diaMes(hoje)} SP`;
const NOVELA = `Novela Sinfonia ${diaMes(hoje)} SP`;
const COZINHA = `Cozinha de Vó ${diaMes(ontem)} SP`;
const FESTA = `RIO Festa da Vila ${diaMes(hoje)}`;

const EDITORES = { Carla: { id: 'recEdCarla', title: 'Carla Duarte' }, Bruno: { id: 'recEdBruno', title: 'Bruno Regis' }, Rui: { id: 'recEdRui', title: 'Rui Moraes' } };
const naPauta = (id, claquete, editor, dia) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor: EDITORES[editor], data: sp(dia, '00:00'), expediente_inicio: sp(dia, '06:00'), expediente_fim: sp(dia, '15:00'), anotacao: null, alterado_em: sp(dia, '05:00') } });
const PAUTA = [naPauta('recPtShow', SHOW, 'Carla', hoje), naPauta('recPtNovela', NOVELA, 'Bruno', hoje), naPauta('recPtCozinha', COZINHA, 'Carla', ontem), naPauta('recPtFesta', FESTA, 'Rui', hoje)];
const arte = (id, claquete, extra = {}) => ({ id, fields: { card_ID: '', claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'VINHETA | HOJE', praca: null, filme: null, data_entrada: sp(mais(hoje, -2), '10:00'), ...extra } });
// a Novela (do Bruno) com a prioridade ALTA da arte: o filtro das prioridades (#285)
const ARTE = [arte('recArShow', SHOW), arte('recArNovela', NOVELA, { prioridade: 'ALTA', designers: '["Dora Lima","Nina Prates"]' }), arte('recArCozinha', COZINHA), arte('recArFesta', FESTA, { designers: '["Dora Lima","Nina Prates","Maria Fernanda Albuquerque"]' })];

async function entrar(navegador, url, email, { funcao = 'editor', ...opcoes } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/${funcao}/producoes`);
  await p.locator('.quadro-coluna').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(700);
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const caminhos = (p) => p.evaluate(() => [...document.querySelectorAll('.caminhos-do-topo > *')].map((e) => (e.tagName === 'A' ? e.classList[0] : '•')));
const COLUNA = (k) => `.quadro-coluna[data-alvo="promeiro:pracas/${k}"]`;
const coluna = (p, k) => p.locator(COLUNA(k));
const naColuna = (p, k) => p.evaluate((c) => [...document.querySelectorAll(`${c} .prod-claquete-texto`)].filter((e) => !e.closest('.saindo')).map((e) => e.textContent.trim()), COLUNA(k));
const chegou = (p, k, texto) => p.waitForFunction(([c, t]) => [...document.querySelectorAll(`${c} .prod-claquete-texto`)].some((e) => !e.closest('.saindo') && e.textContent.includes(t)), [COLUNA(k), texto]);
const cardDe = (p, texto) => p.locator('.vaga-y:not(.saindo) .prod-card.leve', { has: p.locator('.prod-claquete-texto', { hasText: texto }) }).first();
const botaoDaDock = (p, nome) => p.locator('[aria-label="Filtrar as produções"] .cfg-filtro', { hasText: nome }).or(p.locator(`[aria-label="Filtrar as produções"] .cfg-filtro[aria-label="${nome}"]`));
const pracasDaDock = (p) => p.locator('.dock-pracas .cfg-filtro');
/** A Entregue começa recolhida, como no design: o nome dela abre. */
const abrirAEntregue = async (p) => {
  if ((await coluna(p, 'entregue').getAttribute('data-recolhida')) !== null) await coluna(p, 'entregue').locator('.quadro-coluna-nome').click();
  await p.waitForTimeout(400);
};
const escolherOLayout = async (p, id) => {
  await p.locator(`.dock-visualizacao [data-visualizacao="${id}"]`).click();
  await p.waitForTimeout(500);
};
async function arrastarAte(p, card, destino) {
  const b = await card.locator('.prod-leve-titulo').boundingBox();
  await p.mouse.move(b.x + 10, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + 24, b.y + b.height / 2 + 6, { steps: 3 });
  const d = await destino.boundingBox();
  await p.mouse.move(d.x + d.width / 2, d.y + 90, { steps: 12 });
  await p.waitForTimeout(500);
  await p.mouse.up();
}
async function coerente(p, onde) {
  await semCheckVerde(p, `${onde}`);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.prod-pagina *, .card-aberto *');
}
const estadoNaPauta = async (api, claquete) => {
  const r = await (await fetch(`${api}/pauta/semana?inicio=${hoje}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
  const l = r.linhas.find((x) => x.texto === claquete);
  return l?.editada ? 'editada' : l?.editando ? 'editando' : 'entrada';
};

/** O estado da edição de uma claquete, pela API (o `{ dia, claquete, estado }` da Pauta). */
const mudar = (api, dia, claquete, estado) => fetch(`${api}/pauta/editada`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CARLA }, body: JSON.stringify({ dia, claquete, estado }) });

async function aEditora(navegador, url, api) {
  const { ctx, p, erros } = await entrar(navegador, url, CARLA);
  // o menu da área de editor (#236, #238, #269): o Hoje, Produções, Roteiros e Pauta, sem a bolinha (#335) (sem a permissão "pauta", sem o Montar)
  assert.deepEqual(await caminhos(p), ['topo-hoje', 'topo-producoes', 'topo-roteiros', 'topo-pauta']);
  assert.equal(await p.locator('.caminhos-do-topo a[aria-current="page"]').getAttribute('href'), '#/editor/producoes');
  // o quadro do design, sem nada da tela de antes: a Dock, o conjunto das praças nas três etapas e o card leve
  assert.equal(await p.locator('.dock-das-producoes').count(), 1);
  assert.equal(await p.locator('.prod-bloco, .prod-coluna, .prod-visoes').count(), 0, 'sem os blocos por praça');
  assert.deepEqual(await p.locator('.quadro-coluna').evaluateAll((cs) => cs.map((c) => c.dataset.alvo)), ['promeiro:pracas/entrada', 'promeiro:pracas/produzindo', 'promeiro:pracas/entregue']);
  assert.equal(await p.locator('.prod-card:not(.leve)').count(), 0, 'só o card leve');
  // quem vê uma praça só: sem o filtro das praças na Dock, sem o selo no card e sem o ícone da praça nas colunas
  assert.equal(await pracasDaDock(p).count(), 0, 'uma praça só não tem o que filtrar');
  assert.equal(await p.locator('.prod-card .prod-leve-sigla').count(), 0, 'uma praça só, sem o selo');
  assert.equal(await p.locator('.quadro-coluna-origem').count(), 0, 'uma praça só, sem o ícone da praça na coluna');
  // só a praça dela, com as claquetes de todos os editores do SP
  assert.deepEqual((await naColuna(p, 'entrada')).sort(), [NOVELA, SHOW].sort());
  await abrirAEntregue(p);
  assert.deepEqual(await naColuna(p, 'entregue'), [COZINHA]);
  // o menu da coluna, sem o "Separar em etapas" (as três etapas ficam sempre à vista)
  await coluna(p, 'entrada').locator('.quadro-coluna-canto button').last().click();
  assert.equal(await p.getByText('Separar em etapas automaticamente').count(), 0);
  await p.keyboard.press('Escape');
  await coerente(p, 'a editora');
  // #299: o card dela (o Show, a claquete dela na pauta) sem o "você", com o nome na cor de destaque; o do Bruno, sem
  assert.equal(await p.locator('.prod-card .voce-a-mao').count(), 0, 'o card não leva o "você"');
  // #402 (a C3 na visão da edição): a bolinha do card é a do editor da claquete (a dela, "você" na dica); o editor não se repete embaixo do redator; o designer, se houver, pequeno e só de referência; sem o "+"
  assert.deepEqual(await cardDe(p, SHOW).locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label'))), ['Carla Duarte (você)']);
  // #408: só a bolinha, sem o nome escrito ao lado (o nome fica no title)
  assert.equal(await p.locator('.quadro-grade .prod-nomes').count(), 0, 'o card sem os nomes escritos');
  assert.equal(await cardDe(p, SHOW).locator('.prod-bolinhas .cu-bolinha').first().getAttribute('data-dica'), 'Carla Duarte (você)');
  assert.equal(await p.locator('.quadro-grade .prod-editor').count(), 0, 'o editor é a bolinha, sem a linha do editor');
  assert.equal(await p.locator('.quadro-grade .prod-pegar').count(), 0, 'na visão da edição, sem o "+"');
  const designersDaEdicao = await p.locator('.quadro-grade .prod-card').evaluateAll((cs) => cs.map((c) => ({ bolinhas: [...c.querySelectorAll('.prod-bolinhas .cu-bolinha')].map((b) => b.getAttribute('aria-label')), designers: c.querySelector('.prod-designers.discreto')?.getAttribute('aria-label') ?? null })));
  assert.ok(designersDaEdicao.some((d) => d.designers) && designersDaEdicao.every((d) => !d.designers || !d.bolinhas.some((b) => d.designers.includes(b))), `o designer pequeno, de referência, fora das bolinhas (${JSON.stringify(designersDaEdicao)})`);
  assert.equal(await cardDe(p, NOVELA).locator('.prod-nome-seu').count(), 0, 'o card do Bruno sem a cor');
  // #408: sem o nome escrito no card, o "seu" fica na dica da bolinha ("(você)"), conferida acima
  await capturar(p, '01-editora-computador-claro');

  // Produzir: Produzindo, com a caixinha do desfazer, e a Pauta diz "editando"
  await cardDe(p, SHOW).getByRole('button', { name: 'Produzir' }).click();
  await p.locator('.desfazer', { hasText: 'Produzindo' }).waitFor();
  await chegou(p, 'produzindo', 'Show da Tarde');
  assert.equal(await estadoNaPauta(api, SHOW), 'editando');
  await capturar(p, '02-editora-produzir');
  // Entregar →: a edição entregue (o mesmo do "Entregar" do card aberto)
  await cardDe(p, SHOW).getByRole('button', { name: 'Entregar', exact: true }).click();
  await chegou(p, 'entregue', 'Show da Tarde');
  await p.waitForTimeout(400);
  assert.equal(await estadoNaPauta(api, SHOW), 'editada');
  // o desfazer volta para Produzindo
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await chegou(p, 'produzindo', 'Show da Tarde');
  await p.waitForTimeout(400);
  assert.equal(await estadoNaPauta(api, SHOW), 'editando');
  // no teclado, ← devolve para a Entrada e → traz de volta, com o foco no card
  await cardDe(p, SHOW).focus();
  await p.keyboard.press('ArrowLeft');
  await chegou(p, 'entrada', 'Show da Tarde');
  await p.waitForFunction(() => document.activeElement?.matches('.prod-card.leve[data-etapa="entrada"]'));
  await p.waitForTimeout(500);
  await p.keyboard.press('ArrowRight');
  await chegou(p, 'produzindo', 'Show da Tarde');
  await p.waitForTimeout(500);
  assert.equal(await estadoNaPauta(api, SHOW), 'editando');
  // o arrasto: a Novela, do Bruno, vai da Entrada para a Produzindo, e o Desfazer devolve
  await arrastarAte(p, cardDe(p, NOVELA), coluna(p, 'produzindo'));
  await chegou(p, 'produzindo', 'Novela Sinfonia');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await chegou(p, 'entrada', 'Novela Sinfonia');
  await p.waitForTimeout(400);
  assert.equal(await estadoNaPauta(api, NOVELA), 'entrada');

  // meus cards: só as claquetes dela (o Show e a Cozinha), sem a Novela do Bruno
  const meus = botaoDaDock(p, 'meus cards');
  assert.match(await meus.innerText(), /2/);
  await meus.click();
  await p.waitForTimeout(600);
  assert.deepEqual(await naColuna(p, 'entrada'), []);
  await capturar(p, '03-editora-meus-cards');
  await meus.click();
  await p.waitForTimeout(600);

  // a lupa acha nas claquetes da pauta
  await p.keyboard.press('/');
  await p.keyboard.type('novela');
  // #350: na visualização escolhida, só as claquetes que batem
  await p.locator('.prod-na-busca').waitFor();
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await p.waitForFunction(() => [...document.querySelectorAll('.quadro-grade .prod-claquete-texto')].every((e) => e.closest('.saindo') || e.textContent.trim().startsWith('Novela Sinfonia')));
  // #402: o editor é a bolinha do card (o nome inteiro na dica)
  assert.equal(await cardDe(p, 'Novela Sinfonia').first().locator('.prod-bolinhas .cu-bolinha').getAttribute('aria-label'), 'Bruno Regis');
  await capturar(p, '04-editora-busca');
  await p.keyboard.press('Escape');
  await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
  await cardDe(p, 'Cozinha de Vó').waitFor();

  // o card aberto universal, no ponto de vista do editor: a Cozinha, editada, com o "Desmarcar editada"
  // #402: a bolinha da editora no card da lista tem a cor do card aberto (a do e-mail do cadastro, não a do nome)
  const corNaLista = await cardDe(p, 'Cozinha de Vó').locator('.prod-bolinhas .cu-bolinha').evaluate((b) => getComputedStyle(b).backgroundColor);
  await cardDe(p, 'Cozinha de Vó').click();
  const card = p.getByRole('dialog');
  await card.locator('.cu-corpo-do-card').waitFor();
  await card.getByRole('button', { name: 'Desmarcar editada' }).waitFor();
  const corNoCard = await card.locator('.cu-bolinha', { hasText: 'CD' }).first().evaluate((b) => getComputedStyle(b).backgroundColor);
  assert.equal(corNaLista, corNoCard, 'a bolinha da editora na lista com a cor do card aberto');
  assert.ok(!(await itensDoMenuDoCard(card)).some((i) => /Trello/.test(i.nome)), 'o editor não vê o Trello');
  await coerente(p, 'o card aberto da editora');
  await capturar(p, '05-editora-card-aberto');
  // #349: o balão da conversa inteiro, dentro da área que rola (não sai cortado em cima)
  const [balaoDaConversa, area] = await Promise.all([card.locator('.cu-conversa').boundingBox(), p.locator('.card-aberto-rolar').boundingBox()]);
  assert.ok(balaoDaConversa.y >= area.y + 2, `o balão da conversa inteiro (${JSON.stringify([balaoDaConversa, area])})`);
  // #459: o card do editor não tem a seção Edição: o "Abrir na Pauta" fica no menu "…", e leva à Pauta, já no
  // dia da claquete, na mesma aba
  assert.equal(await card.locator('.cu-secao[data-secao="edicao"]').count(), 0, 'sem a seção Edição no card do editor');
  const naPauta = (await itensDoMenuDoCard(card)).find((i) => i.nome === 'Abrir na Pauta');
  assert.ok(naPauta, 'o "Abrir na Pauta" no menu do card');
  assert.equal(naPauta.href, `#/pauta/dia/${ontem}`);
  assert.notEqual(naPauta.alvo, '_blank', 'a Pauta na mesma aba');
  await noMenuDoCard(card, 'Abrir na Pauta');
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
  await p.locator(`:is(.sanfona-dia.aberto, .sanfona-so-o-dia)[data-dia="${ontem}"]`).waitFor({ timeout: 15000 });
  assert.equal(await p.evaluate(() => location.hash), `#/pauta/dia/${ontem}`, 'a Pauta no dia da claquete');
  await capturar(p, '05b-editora-pauta-no-dia');
  await p.goto(`${url}#/editor/producoes`);
  await p.locator('.quadro-coluna').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(500);

  // o Pedido avulso (#211): o "+ pedido" da Entrada também na edição; para quem edita, a Alteração vem escolhida, e a
  // sugestão acha as Produções da praça pelo nome da claquete
  await coluna(p, 'entrada').getByRole('button', { name: '+ pedido' }).click();
  const pedido = p.getByRole('dialog');
  await pedido.locator('.pedido-avulso').waitFor();
  assert.equal(await pedido.locator('.pedido-classificacao [data-classificacao="alteracao"]').getAttribute('aria-checked'), 'true');
  await pedido.getByRole('textbox', { name: 'A claquete do pedido' }).fill('novela');
  await pedido.locator('.escolha-producao-item', { hasText: 'Novela Sinfonia' }).waitFor();
  await coerente(p, 'o pedido da editora');
  await capturar(p, '06-editora-pedido');
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a editora vê a praça dela, pega, entrega, desfaz, filtra, busca, abre o card e pede arte');
}

/** O filtro das prioridades na edição (#285): a mesma pílula "prioridades N" da Agenda da fila e das Produções do
    design. Liga e desliga, só a de prioridade fica (de estalo), não fica lembrado e, com "meus cards" (a Carla não tem
    prioridade), vai a zero e continua ligado, com o aviso dos filtros que escondem tudo (#317) e o desligar. */
async function asPrioridades(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, CARLA);
  const prio = botaoDaDock(p, 'prioridades');
  await prio.waitFor();
  assert.equal((await prio.locator('b').textContent()).trim(), '1');
  assert.equal(await prio.getAttribute('aria-pressed'), 'false');
  const lembrou = [];
  p.on('request', (r) => r.method() === 'PUT' && new URL(r.url()).pathname === '/api/eu/preferencias' && lembrou.push(r.postData()));
  await prio.click();
  await p.waitForTimeout(300);
  assert.equal(await prio.getAttribute('aria-pressed'), 'true');
  const todos = await p.evaluate(() => [...document.querySelectorAll('.quadro-grade .prod-claquete-texto')].filter((e) => !e.closest('.saindo')).map((e) => e.textContent.trim()));
  assert.deepEqual(todos, [NOVELA], `ligado, só a de prioridade (${todos})`);
  await capturar(p, '07-editora-prioridades');
  // com "meus cards", nenhuma prioridade da Carla à vista: o número vai a zero e o filtro continua ligado (#317), com o
  // aviso no lugar das praças: "nenhuma prioridade sua" e o "desligar os filtros", que desliga os dois
  const meus = botaoDaDock(p, 'meus cards');
  await meus.click();
  await p.waitForFunction(() => [...document.querySelectorAll('[aria-label="Filtrar as produções"] .cfg-filtro')].find((b) => /prioridades/.test(b.textContent))?.querySelector('b')?.textContent === '0');
  assert.equal(await prio.getAttribute('aria-pressed'), 'true', 'continua ligado, com o aviso');
  const aviso = p.locator('.nada-no-filtro');
  await aviso.waitFor();
  assert.match(await aviso.innerText(), /^nenhuma prioridade sua\s*·?\s*desligar os filtros$/);
  await p.locator('.prod-card').first().waitFor({ state: 'detached' });
  await coerente(p, 'o aviso dos filtros');
  await capturar(p, '08-editora-aviso-dos-filtros');
  await aviso.getByRole('button', { name: 'desligar os filtros' }).click();
  await aviso.waitFor({ state: 'detached' });
  assert.equal(await prio.getAttribute('aria-pressed'), 'false', 'o toque desliga as prioridades');
  assert.equal(await meus.getAttribute('aria-pressed'), 'false', 'e o "meus cards"');
  await cardDe(p, 'Novela Sinfonia').waitFor();
  assert.ok(lembrou.every((d) => !/prioridade/.test(d ?? '')), 'o filtro das prioridades não fica lembrado');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: #285, o filtro das prioridades na edição: liga, só a de prioridade; #317: sem prioridade à vista, o aviso com o desligar');
}

async function aProdutora(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, PAULA);
  assert.deepEqual(await caminhos(p), ['topo-hoje', 'topo-producoes', 'topo-roteiros', 'topo-pauta']);
  // todas as praças na Dock e o selo em cada card
  const nomes = await pracasDaDock(p).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  assert.ok(nomes.length > 1 && nomes.some((n) => /\(SP\)/.test(n)) && nomes.some((n) => /\(RJ\)/.test(n)), `as praças na Dock (${nomes})`);
  assert.ok((await naColuna(p, 'entrada')).includes(FESTA));
  const comSelo = await p.locator('.quadro-grade .prod-card').evaluateAll((cs) => cs.every((c) => !!c.querySelector('.prod-leve-sigla')));
  assert.ok(comSelo, 'o selo da praça em cada card');
  await coerente(p, 'a produtora');
  await capturar(p, '06-produtora-computador-claro');
  // desligar o SP deixa só a claquete do Rio, e a escolha fica guardada na chave da edição, sem mexer na da arte
  const sp = p.locator('.dock-pracas .cfg-filtro[aria-label*="(SP)"]');
  await sp.click();
  await p.waitForFunction((t) => { const c = [...document.querySelectorAll('.quadro-grade .prod-claquete-texto')].filter((e) => !e.closest('.saindo')); return c.length === 1 && c[0].textContent.trim() === t; }, FESTA);
  await escolherOLayout(p, 'lista');
  assert.equal(await p.locator('.quadro-caixa[data-linhas]').count(), 1);
  await capturar(p, '06-produtora-lista');
  await p.reload();
  await p.locator('.quadro-caixa[data-linhas] .quadro-coluna').first().waitFor({ timeout: 15000 });
  assert.equal(await sp.getAttribute('aria-pressed'), 'false', 'a praça desligada fica lembrada');
  const guardadas = await p.evaluate(async () => (await (await fetch('/api/eu')).json()).preferencias);
  assert.deepEqual(guardadas['producoes.edicao.pracasDesligadas'], ['SP']);
  assert.equal(guardadas['producoes.edicao.visao'].visualizacao, 'lista');
  assert.ok(!('producoes.pracasDesligadas' in guardadas) && !('producoes.visao' in guardadas), 'as da arte não mudam');
  // na Lista, os botões da etapa também ficam no card
  await sp.click();
  await cardDe(p, NOVELA).getByRole('button', { name: 'Produzir' }).waitFor();
  await escolherOLayout(p, 'kanban');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a Produtora da edição vê todas as praças, filtra na Dock e tem as escolhas dela, separadas das da arte');
}

/** Os vencidos na frente na Produzindo da edição: a Cozinha, de ontem, antes das de hoje. */
async function osVencidosNaFrente(navegador, url, api) {
  const { ctx, p, erros } = await entrar(navegador, url, CARLA);
  await mudar(api, ontem, COZINHA, 'editando');
  await mudar(api, hoje, SHOW, 'editando');
  await p.reload();
  await chegou(p, 'produzindo', 'Cozinha de Vó');
  await chegou(p, 'produzindo', 'Show da Tarde');
  assert.equal((await naColuna(p, 'produzindo'))[0], COZINHA, 'o vencido é o primeiro da Produzindo');
  assert.match(await coluna(p, 'produzindo').locator('.prod-dia-nome').first().innerText(), /ontem/i);
  await mudar(api, ontem, COZINHA, 'editada');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: na Produzindo da edição, os vencidos ficam na frente');
}

/** No celular, o topo da edição mede o mesmo que o do design: a Dock encosta na barra do topo, e o primeiro dia fica à
    mesma distância do nome da coluna. Os botões da etapa ficam no card também na Lista, com 44 px. */
async function oCelularIgualAoDoDesign(navegador, url) {
  const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const medidas = {};
  for (const [funcao, email] of [['editor', PAULA], ['designer', DORA]]) {
    const { ctx, p } = await entrar(navegador, url, email, { ...celular, funcao });
    await assentou(p);
    medidas[funcao] = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const faixa = getComputedStyle(document.querySelector('.dock-faixa-caixa'));
      // a primeira coluna com card (no design, a Entrada pode estar vazia)
      const naColuna = (s) => r(`.quadro-coluna:has(.prod-dia) ${s}`);
      const [topo, dia, card] = [naColuna('.quadro-coluna-topo'), naColuna('.prod-dia'), naColuna('.prod-card')];
      return {
        dockDepoisDoTopo: Math.round(r('.dock-faixa-caixa').top - r('.barra-topo').bottom),
        larguraDaDock: Math.round(r('.dock-faixa-caixa').width),
        cantosDeCima: [faixa.borderTopLeftRadius, faixa.borderTopRightRadius],
        doNomeAoDia: Math.round(dia.top - topo.bottom),
        alturaDoTopo: Math.round(topo.height),
        doDiaAoCard: Math.round(card.top - dia.bottom),
      };
    });
    await capturar(p, `13-topo-no-celular-${funcao}`);
    await ctx.close();
  }
  console.log('    ', JSON.stringify(medidas));
  assert.deepEqual(medidas.editor, medidas.designer, 'o topo no celular igual ao do design');
  assert.deepEqual(medidas.editor.cantosDeCima, ['14px', '14px'], 'a Dock parada, com os quatro cantos redondos');
  const { ctx, p } = await entrar(navegador, url, PAULA, celular);
  await escolherOLayout(p, 'lista');
  const produzir = cardDe(p, NOVELA).getByRole('button', { name: 'Produzir' });
  await produzir.waitFor();
  assert.ok((await produzir.boundingBox()).height >= 43.9, 'o Produzir da Lista no tamanho do dedo');
  await coerente(p, 'a Lista no celular');
  await capturar(p, '14-produtora-celular-lista');
  await escolherOLayout(p, 'kanban');
  await ctx.close();
  console.log('ok: no celular, o topo igual ao do design e os botões da etapa também na Lista');
}

/** O dedo pelo CDP: segura o card em `onde` ('barra' ou 'titulo') e diz se ele levantou. */
async function levantaComODedo(p, card, onde) {
  // no meio da tela: perto da borda, a página rola sozinha com o card no ar e ele cai em outra etapa
  await card.evaluate((c) => c.scrollIntoView({ block: 'center' }));
  // o título em duas linhas: o dedo na primeira (o meio da caixa cai no vão entre elas, que não é o título)
  const b = await card.locator(onde === 'barra' ? '.barra-das-artes-trilho' : '.prod-claquete-texto').evaluate((e) => e.getClientRects()[0].toJSON());
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  const cdp = await p.context().newCDPSession(p);
  const toque = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await toque('touchStart', [{ x, y }]);
  await p.waitForTimeout(650);
  await toque('touchMove', [{ x: x + 6, y: y + 14 }]);
  await p.waitForTimeout(80);
  const levantou = (await p.locator('.quadro-fantasma[data-toque]').count()) > 0;
  // volta ao ponto de onde saiu: a etapa não muda
  await toque('touchMove', [{ x, y }]);
  await toque('touchEnd', []);
  await cdp.detach();
  await p.waitForTimeout(700);
  return levantou;
}

/** No dedo, do celular ao tablet: os botões da etapa com 44 px, na mesma linha de quem está no card, no quadro e na
    Lista (com o editor e os designers escritos); o card levanta como no design. */
async function oDedo(navegador, url, api) {
  await mudar(api, hoje, SHOW, 'editando');
  for (const [width, height] of [[360, 740], [390, 844], [820, 1180]]) {
    const { ctx, p, erros } = await entrar(navegador, url, PAULA, { viewport: { width, height }, isMobile: true, hasTouch: true });
    for (const layout of ['lista', 'kanban']) {
      await escolherOLayout(p, layout);
      const card = cardDe(p, SHOW);
      await card.scrollIntoViewIfNeeded();
      const m = await card.evaluate((c) => {
        const r = (e) => e.getBoundingClientRect();
        const meio = (e) => Math.round((r(e).top + r(e).bottom) / 2);
        const [volta, entrega] = ['.voltar', '.entregar'].map((s) => c.querySelector(`.prod-mudar${s}`));
        return {
          alvos: [volta, entrega].map((e) => [r(e).width, r(e).height]),
          meios: [c.querySelector('.cu-bolinha'), volta, entrega].map(meio),
          daBolinha: Math.round(r(volta).left - r(c.querySelector('.cu-bolinha')).right),
          vaza: r(entrega).right > r(c).right,
        };
      });
      const onde = `${width} px, ${layout}`;
      assert.ok(m.alvos.flat().every((n) => n >= 43.9), `${onde}: os botões com 44 px (${JSON.stringify(m.alvos)})`);
      assert.ok(Math.max(...m.meios) - Math.min(...m.meios) <= 2, `${onde}: a bolinha e os botões na mesma linha (${m.meios})`);
      assert.ok(m.daBolinha >= 10 && !m.vaza, `${onde}: longe da bolinha e dentro do card (${JSON.stringify(m)})`);
      if (layout === 'lista' && width < 600) {
        assert.equal(await card.locator('.prod-leve-editor').innerText(), 'Carla Duarte');
        assert.match(await card.locator('.prod-designers').innerText(), /Dora Lima/);
      }
      await semRolagemDeLado(p, onde);
      await capturar(p, `15-dedo-${width}-${layout}`);
    }
    assert.deepEqual(erros, []);
    await ctx.close();
    const levanta = {};
    for (const [funcao, email] of [['editor', PAULA], ['designer', DORA]]) {
      const outro = await entrar(navegador, url, email, { viewport: { width, height }, isMobile: true, hasTouch: true, funcao });
      const card = cardDe(outro.p, SHOW);
      levanta[funcao] = { barra: await levantaComODedo(outro.p, card, 'barra'), titulo: await levantaComODedo(outro.p, card, 'titulo') };
      await outro.ctx.close();
    }
    console.log('    ', width, 'o card levanta com o dedo:', JSON.stringify(levanta));
    assert.deepEqual(levanta.editor, levanta.designer, `${width} px: levanta como no design`);
    assert.ok(levanta.editor.barra, `${width} px: segurar o card levanta`);
  }
  await mudar(api, hoje, SHOW, 'entrada');
  console.log('ok: no dedo, a 360, 390 e 820, os botões da etapa em 44 px na linha de quem está no card, e o card levanta como no design');
}

/** O ponteiro pelo CDP: o dedo, a caneta ou o mouse. */
async function ponteiroPeloCdp(p, tipo) {
  const cdp = await p.context().newCDPSession(p);
  let onde = { x: 0, y: 0 };
  const mandar = (acao) =>
    tipo === 'dedo'
      ? cdp.send('Input.dispatchTouchEvent', { type: { desce: 'touchStart', anda: 'touchMove', sobe: 'touchEnd' }[acao], touchPoints: acao === 'sobe' ? [] : [onde] })
      : cdp.send('Input.dispatchMouseEvent', { type: { desce: 'mousePressed', anda: 'mouseMoved', sobe: 'mouseReleased' }[acao], ...onde, button: 'left', buttons: acao === 'sobe' ? 0 : 1, clickCount: 1, pointerType: tipo === 'caneta' ? 'pen' : 'mouse' });
  const andar = async (x, y, passos = 1) => {
    const de = onde;
    for (let i = 1; i <= passos; i++) {
      onde = { x: de.x + ((x - de.x) * i) / passos, y: de.y + ((y - de.y) * i) / passos };
      await mandar('anda');
      await p.waitForTimeout(16);
    }
  };
  return {
    /** Levanta o card no ponto; o dedo segura, o mouse e a caneta andam o que falta para o card subir. */
    levantar: async (x, y) => {
      onde = { x, y };
      await mandar('desce');
      if (tipo === 'dedo') await p.waitForTimeout(600);
      else await andar(x + 7, y).then(() => andar(x, y));
      if (await p.locator('.quadro-fantasma').waitFor({ timeout: 3000 }).then(() => true, () => false)) return;
      // a tela ainda se arrumava embaixo do ponteiro: de novo
      await mandar('sobe');
      await p.waitForTimeout(500);
      onde = { x, y };
      await mandar('desce');
      if (tipo === 'dedo') await p.waitForTimeout(600);
      else await andar(x + 7, y).then(() => andar(x, y));
      await p.locator('.quadro-fantasma').waitFor({ timeout: 5000 });
    },
    andar,
    soltar: async () => {
      await mandar('sobe');
      await cdp.detach();
      await p.waitForTimeout(700);
    },
  };
}

/** Só muda de etapa o card que a pessoa levou: solto onde subiu, com a borda da tela perto ou com a coluna mudando de
    tamanho embaixo do ponteiro parado, nada muda; levado até a borda, a tela rola e ele muda. */
async function soQuemLevaMuda(navegador, url, api) {
  await mudar(api, hoje, SHOW, 'editando');
  const falhas = [];
  let casos = 0;
  const TELAS = [
    ['390', 'dedo', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ['820', 'dedo', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
    ['1440', 'mouse', {}],
    ['1440', 'caneta', {}],
  ];
  const funcoes = [['editor', PAULA], ['designer', DORA]].filter(([f]) => !process.env.FUNCAO || f === process.env.FUNCAO);
  for (const [largura, tipo, contexto] of TELAS)
    for (const [funcao, email] of funcoes)
      for (const layout of ['kanban', 'lista']) {
        const { ctx, p, erros } = await entrar(navegador, url, email, { ...contexto, funcao });
        const escritas = [];
        p.on('request', (r) => r.method() !== 'GET' && /producoes|pauta|preferencias/.test(r.url()) && escritas.push(new URL(r.url()).pathname));
        await escolherOLayout(p, layout);
        const naPilha = layout === 'lista' || largura === '390';
        // folga em volta, para o card chegar às quatro bordas
        if (naPilha) await p.addStyleTag({ content: 'body { padding-block: 1300px !important; }' });
        const card = cardDe(p, SHOW);
        const etapa = () => card.getAttribute('data-etapa', { timeout: 5000 });
        const original = p.viewportSize();
        /** Põe o ponto de pegar do card a 12 px da borda; null quando o card não chega lá. */
        const naBorda = async (borda) => {
          await p.setViewportSize(original);
          await p.evaluate(() => document.querySelector('.quadro-grade').scrollTo(0, 0));
          await card.evaluate((c) => c.scrollIntoView({ block: 'center' }));
          await p.waitForTimeout(250);
          const ponto = () => card.evaluate((c, borda) => { const b = c.querySelector('.barra-das-artes-trilho, .prod-leve-conta').getBoundingClientRect(); return { x: borda === 'esquerda' ? b.left + 8 : borda === 'direita' ? b.right - 8 : b.left + b.width / 2, y: b.top + b.height / 2 }; }, borda);
          let a = await ponto();
          if (borda === 'baixo' || borda === 'cima') {
            if (naPilha) await p.evaluate((dy) => scrollBy({ top: dy, behavior: 'instant' }), borda === 'baixo' ? a.y - original.height + 12 : a.y - 12);
            else if (borda === 'baixo') await p.setViewportSize({ width: original.width, height: Math.round(a.y + 12) });
            else return null;
          } else if (borda !== 'nenhuma') {
            if (naPilha) return null;
            // estreita, para o quadro rolar de lado
            await p.setViewportSize({ width: 640, height: original.height });
            await p.waitForTimeout(400);
            a = await ponto();
            await p.evaluate(([x, borda]) => { const q = document.querySelector('.quadro-grade'); const r = q.getBoundingClientRect(); q.scrollLeft += borda === 'direita' ? x - r.right + 12 : x - r.left - 12; }, [a.x, borda]);
          }
          await p.waitForTimeout(300);
          a = await ponto();
          const perto = { baixo: (await p.evaluate(() => innerHeight)) - a.y < 40, cima: a.y < 40, nenhuma: true };
          const lados = await p.evaluate(() => { const r = document.querySelector('.quadro-grade').getBoundingClientRect(); return [r.left, r.right]; });
          perto.esquerda = a.x - lados[0] < 48;
          perto.direita = lados[1] - a.x < 48;
          const pega = await card.evaluate((c, a) => c.contains(document.elementFromPoint(a.x, a.y)), a);
          return perto[borda] && pega ? a : null;
        };
        const antes = await etapa();
        for (const [caso, borda] of [['parado', 'baixo'], ['parado', 'cima'], ['parado', 'esquerda'], ['parado', 'direita'], ['tremor', 'baixo'], ['a tela muda', 'nenhuma']]) {
          const onde = `${largura} ${tipo} ${funcao} ${layout}: ${caso}, ${borda}`;
          const a = await naBorda(borda);
          if (!a) continue;
          casos++;
          escritas.length = 0;
          const d = await ponteiroPeloCdp(p, tipo);
          await d.levantar(a.x, a.y);
          // ao levantar, o lugar do card fica do tamanho dele: nenhuma coluna anda embaixo do ponteiro
          const daMesma = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-alvo]')?.dataset.alvo, [a.x, a.y]);
          if (!daMesma?.endsWith('/produzindo')) falhas.push(`${onde}: ao levantar, ficou embaixo do ponteiro ${daMesma}`);
          if (caso === 'tremor') await d.andar(a.x + 6, a.y + 8).then(() => d.andar(a.x + 3, a.y + 5));
          if (caso === 'a tela muda') {
            // a coluna de cima encolhe (ou a do lado some) e outra chega embaixo do ponteiro
            await p.evaluate(([x, y]) => {
              const daqui = document.elementFromPoint(x, y).closest('[data-alvo]');
              const colunas = [...document.querySelectorAll('.quadro-coluna[data-alvo]')];
              const achada = colunas.find((c) => c !== daqui && c.dataset.alvo.endsWith('/entregue'));
              if (!achada) return;
              const outra = achada.getBoundingClientRect();
              const q = document.querySelector('.quadro-grade');
              q.style.position = 'relative';
              q.style.left = `${x - outra.left - Math.min(60, outra.width / 2)}px`;
              q.style.top = `${y - outra.top - outra.height / 2}px`;
            }, [a.x, a.y]);
            assert.match(await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[data-alvo]')?.dataset.alvo ?? '', [a.x, a.y]), /entregue$/, `${onde}: a Entregue embaixo do ponteiro`);
            await d.andar(a.x + 5, a.y + 14).then(() => d.andar(a.x + 4, a.y + 12));
          }
          await p.waitForTimeout(700);
          await d.soltar();
          await p.evaluate(() => document.querySelector('.quadro-grade').removeAttribute('style'));
          const [depois, foi] = [await etapa().catch(() => 'sumiu'), escritas.filter((c) => !/preferencias/.test(c) || caso === 'parado')];
          if (depois !== antes || foi.length) {
            falhas.push(`${onde}: ${antes} → ${depois} ${foi}`);
            // desfaz, para o próximo caso partir da Produzindo
            await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click({ timeout: 5000 }).catch(() => {});
            await p.waitForTimeout(500);
            break;
          }
        }
        if (await etapa().catch(() => '') === antes) {
          // o arrasto de verdade, com a rolagem ajudando: a Entregue começa fora da tela
          await naBorda('nenhuma');
          // alta, para a Entregue seguir embaixo do ponteiro enquanto a tela rola
          await p.addStyleTag({ content: '.quadro-coluna[data-alvo$="/entregue"] { min-height: 1200px; } body { padding-bottom: 0 !important; }' });
          const baixa = naPilha ? { width: original.width, height: 420 } : { width: Math.min(original.width, 900), height: original.height };
          await p.setViewportSize(baixa);
          await p.waitForTimeout(400);
          await card.evaluate((c) => c.scrollIntoView({ block: 'center', inline: 'start' }));
          await p.waitForTimeout(300);
          const b = await card.locator('.barra-das-artes-trilho, .prod-leve-conta').first().boundingBox();
          const d = await ponteiroPeloCdp(p, tipo);
          await d.levantar(b.x + b.width / 2, b.y + b.height / 2);
          const grade = await p.locator('.quadro-grade').boundingBox();
          const destino = naPilha ? [b.x + b.width / 2, baixa.height - 34] : [Math.min(baixa.width, grade.x + grade.width) - 16, b.y + b.height / 2];
          await d.andar(...destino, 14);
          const chegou = await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-sobre]')?.dataset.alvo?.endsWith('/entregue'), null, { timeout: 6000 }).catch(() => null);
          await d.soltar();
          casos++;
          await p.setViewportSize(original);
          await abrirAEntregue(p);
          const depois = await etapa().catch(() => 'sumiu');
          if (!chegou || depois !== 'entregue') falhas.push(`${largura} ${tipo} ${funcao} ${layout}: levado até a borda, não chegou à Entregue (${depois})`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click({ timeout: 5000 }).catch(() => {});
          await p.waitForTimeout(500);
        }
        assert.deepEqual(erros, []);
        // o layout fica guardado: os outros casos partem do Kanban
        await escolherOLayout(p, 'kanban');
        await ctx.close();
        await mudar(api, hoje, SHOW, 'editando');
      }
  console.log('    ', casos, 'casos;', falhas.length ? `falhas:\n${falhas.join('\n')}` : 'nenhuma falha');
  assert.deepEqual(falhas, []);
  await mudar(api, hoje, SHOW, 'entrada');
  console.log('ok: solto sem a pessoa levar, o card não muda de etapa; levado até a borda, a tela rola e ele muda');
}

/** As claquetes a mais do `oLugarQueAPessoaLevou`: a Produzindo com fila, para a ordem e a rolagem. */
const PROSAS = ['A', 'B', 'C', 'D'].map((l) => `Prosa ${l} ${diaMes(hoje)} SP`);

/** Abre as Produções com a Produzindo em fila, em cada tela, papel e layout, e roda os casos ali. */
async function emCadaFila(navegador, url, api, casosDaTela, { recolhida = false } = {}) {
  const falhas = [];
  let casos = 0;
  const TELAS = [
    ['390', 'dedo', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ['820', 'dedo', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
    ['1440', 'mouse', {}],
  ];
  const funcoes = [['editor', PAULA], ['designer', DORA]].filter(([f]) => !process.env.FUNCAO || f === process.env.FUNCAO);
  for (const [largura, tipo, contexto] of TELAS)
    for (const [funcao, email] of funcoes)
      for (const layout of ['kanban', 'lista']) {
        for (const c of [SHOW, ...PROSAS]) await mudar(api, hoje, c, 'editando');
        // sem subgrupo, a ordem na coluna é livre
        const chave = funcao === 'editor' ? 'producoes.edicao' : 'producoes';
        const semSubgrupo = { [`${chave}.quadro`]: { subgrupo: null, subgrupos: {}, ordem: {}, semSeparar: [] }, [`${chave}.ordemDosCards`]: {} };
        assert.equal((await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify(semSubgrupo) })).status, 200);
        const { ctx, p, erros } = await entrar(navegador, url, email, { ...contexto, funcao });
        await escolherOLayout(p, layout);
        if (!recolhida) await abrirAEntregue(p);
        /** Outra pessoa muda a etapa do card, e a tela lê de novo (como ao voltar para a janela). */
        const outraPessoa = async (nomes, etapa) => {
          for (const nome of nomes) {
            const claquete = [SHOW, ...PROSAS].find((c) => nome.startsWith(c.split(diaMes(hoje))[0]));
            if (funcao === 'editor') await mudar(api, hoje, claquete, etapa === 'entrada' ? 'entrada' : 'editando');
            else await fetch(`${api}/producoes/etapa`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': DORA }, body: JSON.stringify({ producao: await cardDe(p, nome).getAttribute('data-producao'), etapa, arrasto: true }) });
          }
          const foi = etapa === 'entrada';
          await p.evaluate(() => dispatchEvent(new Event('focus')));
          await p.waitForFunction(([c, nomes, foi]) => { const la = [...document.querySelectorAll(`${c} .prod-claquete-texto`)].filter((e) => !e.closest('.saindo')).map((e) => e.textContent.trim()); return nomes.every((n) => la.includes(n) !== foi); }, [COLUNA('produzindo'), nomes, foi], { timeout: 15000 });
        };
        const original = p.viewportSize();
        const naPilha = layout === 'lista' || largura === '390';
        const escritas = [];
        p.on('request', (r) => r.method() !== 'GET' && /producoes|pauta|preferencias/.test(r.url()) && escritas.push(new URL(r.url()).pathname));
        const fila = () => naColuna(p, 'produzindo');
        const rolagem = () => p.evaluate(() => Math.round(scrollY + document.querySelector('.quadro-grade').scrollTop));
        const ponto = (nome) => cardDe(p, nome).evaluate((c) => { const b = c.querySelector('.barra-das-artes-trilho, .prod-leve-conta').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        /** A borda de baixo que rola: a da janela ou a do quadro, a que vier antes. */
        const oPe = () => p.evaluate(() => Math.min(innerHeight, Math.floor(document.querySelector('.quadro-grade').getBoundingClientRect().bottom)));
        /** Põe o card no meio da tela ou, com a `folga`, a tantos px do pé (ou, na pilha, do topo). */
        const por = async (nome, folga, borda = 'baixo') => {
          await p.setViewportSize(original);
          await cardDe(p, nome).evaluate((c) => c.scrollIntoView({ block: 'center' }));
          await p.waitForTimeout(300);
          const a = await ponto(nome);
          if (!folga) return a;
          if (naPilha) await p.evaluate((dy) => scrollBy({ top: dy, behavior: 'instant' }), borda === 'cima' ? a.y - folga : a.y - original.height + folga);
          // o quadro acompanha a altura da janela só depois de o conteúdo deixar de caber
          else for (let i = 0; i < 8; i++) {
            const sobra = (await oPe()) - (await ponto(nome)).y - folga;
            if (Math.abs(sobra) < 1.5) break;
            await p.setViewportSize({ width: original.width, height: Math.round(p.viewportSize().height - sobra) });
            await p.waitForTimeout(200);
          }
          await p.waitForTimeout(350);
          return ponto(nome);
        };
        if (naPilha) await p.addStyleTag({ content: 'body { padding-block: 1300px !important; }' });
        const onde = `${largura} ${tipo} ${funcao} ${layout}`;
        const caso = (certo, texto) => {
          casos++;
          if (!certo) falhas.push(`${onde}: ${texto}`);
        };
        const conferir = async (oQue, antes, nota = '') => {
          const depois = await fila();
          const igual = JSON.stringify(depois) === JSON.stringify(antes) && !escritas.length;
          caso(igual, `${oQue}: ${antes} → ${depois} ${escritas} ${nota}`);
          if (igual) return;
          // desfaz, para o próximo caso partir da mesma fila
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click({ timeout: 3000 }).catch(() => {});
          await p.waitForTimeout(500);
        };
        await casosDaTela({ p, tipo, funcao, layout, naPilha, onde, original, escritas, fila, ponto, oPe, por, rolagem, caso, conferir, outraPessoa });
        assert.deepEqual(erros, []);
        await p.setViewportSize(original);
        await escolherOLayout(p, 'kanban');
        await ctx.close();
      }
  console.log('    ', casos, 'casos;', falhas.length ? `falhas:\n${falhas.join('\n')}` : 'nenhuma falha');
  assert.deepEqual(falhas, []);
}

/** O lugar em que o card cai é o que a pessoa levou, na coluna e na ordem: quem foi e voltou, mesmo perto da borda, não
    muda nada; o vizinho que outra pessoa tira não muda a ordem; e quem já nasceu perto da borda consegue empurrar. */
async function oLugarQueAPessoaLevou(navegador, url, api) {
  await emCadaFila(navegador, url, api, async ({ p, tipo, funcao, layout, onde, original, escritas, fila, ponto, oPe, por, rolagem, caso, conferir, outraPessoa }) => {
    const pes = [];

    // foi e voltou, a 16 px do pé, com o último da Produzindo (embaixo dele, a Entregue)
    let antes = await fila();
    let a = await por(antes.at(-1), 16);
    pes.push((await oPe()) - a.y);
    escritas.length = 0;
    let d = await ponteiroPeloCdp(p, tipo);
    await d.levantar(a.x, a.y);
    await d.andar(a.x, a.y - 40, 5);
    await p.waitForTimeout(200);
    await d.andar(a.x, a.y, 5);
    await p.waitForTimeout(500);
    await d.soltar();
    await conferir('subiu 40 px, voltou e esperou', antes);

    // a 14 px do pé, empurrar até a borda rola a tela; de volta ao ponto, soltar não muda nada
    antes = await fila();
    a = await por(antes[1], 14);
    const pe = await oPe();
    pes.push(pe - a.y);
    escritas.length = 0;
    d = await ponteiroPeloCdp(p, tipo);
    await d.levantar(a.x, a.y);
    const parada = await rolagem();
    await d.andar(a.x, pe - 2, 4);
    await p.waitForTimeout(900);
    const rolou = (await rolagem()) - parada;
    caso(rolou > 0, `a ${Math.round(pe - a.y)} px do pé, empurrar não rola`);
    await d.andar(a.x, a.y, 3);
    await d.soltar();
    await conferir('empurrou, a tela rolou e voltou ao ponto', antes, `rolou ${rolou}`);
    assert.ok(pes.every((x) => x > 8 && x < 20), `${onde}: o card perto do pé (${pes})`);

    // 15 px de lado, e outra pessoa tira os dois de cima
    antes = await fila();
    const prosaC = antes.findIndex((nome) => nome.startsWith('Prosa C'));
    a = await por(antes[prosaC]);
    escritas.length = 0;
    d = await ponteiroPeloCdp(p, tipo);
    await d.levantar(a.x, a.y);
    await d.andar(a.x + 15, a.y, 3);
    const deCima = antes.slice(prosaC - 2, prosaC);
    await outraPessoa(deCima, 'entrada');
    await p.waitForTimeout(600);
    await d.soltar();
    await conferir('outra pessoa tirou os dois de cima', antes.filter((nome) => !deCima.includes(nome)));
    await outraPessoa(deCima, 'produzindo');

    if (tipo === 'mouse' && funcao === 'editor' && layout === 'kanban') {
      // a roda, girada com o card no ar, tira a proteção: solto sem andar, ele cai onde a coluna parou
      await p.setViewportSize({ width: original.width, height: 480 });
      antes = await fila();
      await p.evaluate(() => document.querySelector('.quadro-grade').scrollTo(0, 0));
      await p.waitForTimeout(500);
      a = await ponto(antes[0]);
      await p.mouse.move(a.x, a.y);
      await p.mouse.down();
      await p.mouse.move(a.x + 8, a.y, { steps: 2 });
      await p.mouse.move(a.x, a.y, { steps: 2 });
      await p.mouse.wheel(0, 260);
      await p.waitForTimeout(700);
      await p.mouse.up();
      await p.waitForTimeout(700);
      caso(JSON.stringify(await fila()) !== JSON.stringify(antes), 'a roda rolou a coluna, e o card não foi junto');
    }
  });
  console.log('ok: o card cai no lugar que a pessoa levou, na coluna e na ordem, e perto da borda dá para empurrar a tela');
}

/** O escorregão perto da borda: o ponteiro anda uns pixels sem chegar nela, a tela não rola e o card fica onde está. */
async function oEscorregao(navegador, url, api) {
  await emCadaFila(navegador, url, api, async ({ p, tipo, layout, naPilha, onde, original, escritas, fila, oPe, por, rolagem, caso, conferir }) => {
    const antes = await fila();
    /** Põe o card a `folga` px do lado do quadro; só o Kanban numa janela estreita rola de lado. */
    const noLado = async (nome, folga, borda) => {
      await p.setViewportSize({ width: 640, height: original.height });
      await p.waitForTimeout(400);
      return cardDe(p, nome).evaluate(async (card, [folga, borda]) => {
        const q = document.querySelector('.quadro-grade');
        const ponto = () => {
          const b = card.querySelector('.barra-das-artes-trilho, .prod-leve-conta').getBoundingClientRect();
          return { x: borda === 'direita' ? b.right - 8 : b.left + 8, y: b.top + b.height / 2 };
        };
        const r = q.getBoundingClientRect();
        q.scrollLeft += borda === 'direita' ? ponto().x - r.right + folga : ponto().x - r.left - folga;
        await new Promise((ok) => setTimeout(ok, 300));
        const a = ponto();
        return { ...a, sobra: borda === 'direita' ? r.right - a.x : a.x - r.left };
      }, [folga, borda]);
    };
    const bordas = [['baixo', [150, 300, 500]], ...(naPilha ? [['cima', [300]]] : tipo === 'mouse' ? [['esquerda', [300]], ['direita', [300]]] : [])];
    for (const [borda, esperas] of bordas)
      for (const [folga, andou] of [[22, 12], [30, 16]])
        for (const ms of esperas) {
          const deLado = borda === 'esquerda' || borda === 'direita';
          // na pilha, embaixo do último está a Entregue; em cima do primeiro, a Entrada
          const nome = borda === 'cima' ? antes[0] : naPilha ? antes.at(-1) : antes[1];
          const a = deLado ? await noLado(nome, folga, borda) : await por(nome, folga, borda);
          const sobra = deLado ? a.sobra : borda === 'cima' ? a.y : (await oPe()) - a.y;
          // na primeira coluna, o quadro já está no começo
          if (deLado && sobra - folga > 3) continue;
          assert.ok(Math.abs(sobra - folga) < 3, `${onde}: a ${sobra} px da borda de ${borda}, e não a ${folga}`);
          // embaixo da barra do topo, não há card para pegar
          const pega = await cardDe(p, nome).evaluate((c, { x, y }) => c.contains(document.elementFromPoint(x, y)), a);
          assert.ok(pega || borda === 'cima', `${onde}: o card à vista a ${folga} px da borda de ${borda}`);
          if (!pega) continue;
          const deLadoAntes = await p.evaluate(() => document.querySelector('.quadro-grade').scrollLeft);
          escritas.length = 0;
          const d = await ponteiroPeloCdp(p, tipo);
          await d.levantar(a.x, a.y);
          const parada = await rolagem();
          const sinal = borda === 'cima' || borda === 'esquerda' ? -1 : 1;
          await d.andar(a.x + (deLado ? sinal * andou : 4), a.y + (deLado ? 2 : sinal * andou), 4);
          await p.waitForTimeout(ms);
          const rolou = (await rolagem()) - parada || (await p.evaluate(() => document.querySelector('.quadro-grade').scrollLeft)) - deLadoAntes;
          await d.soltar();
          caso(!rolou, `escorregou ${andou} px a ${folga} da borda de ${borda}, e em ${ms} ms a tela rolou ${rolou}`);
          await conferir(`escorregou ${andou} px a ${folga} da borda de ${borda}, ${ms} ms`, antes);
        }
  });
  console.log('ok: um escorregão perto da borda não rola a tela nem muda o card, no pé, no topo e dos lados');
}

/** A Entregue recolhida, na Lista e no Kanban: o card levado até ela vai para ela, rápido ou parado ali. A coluna acesa no
    instante de soltar é sempre onde o card cai. */
async function aEntregueRecolhida(navegador, url, api) {
  await emCadaFila(navegador, url, api, async ({ p, tipo, original, fila, ponto, escritas, caso, outraPessoa }) => {
    const entregue = COLUNA('entregue');
    const recolher = async () => {
      if ((await coluna(p, 'entregue').getAttribute('data-recolhida')) === null) await coluna(p, 'entregue').locator('.quadro-coluna-nome').click();
      await p.waitForTimeout(500);
    };
    const acesa = () => p.evaluate(() => document.querySelector('.quadro-coluna[data-sobre]')?.dataset.alvo?.split('/').pop() ?? '');
    const alvoEm = (altura) => p.evaluate(([c, altura]) => { const b = document.querySelector(c).getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height * altura; return { x, y, aVista: !!document.elementFromPoint(x, y)?.closest(c) }; }, [entregue, altura]);
    const levar = async (nome, de, [passos, parado], altura) => {
      await recolher();
      await coluna(p, 'produzindo').evaluate((c) => c.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(400);
      const a = await ponto(nome);
      const alvo = await alvoEm(altura);
      const comoFoi = `${nome}, da ${de} à Entregue recolhida (${altura} da altura), ${passos} passos e ${parado} ms parado`;
      assert.ok(alvo.aVista, `${comoFoi}: a Entregue fora da tela`);
      escritas.length = 0;
      const d = await ponteiroPeloCdp(p, tipo);
      await d.levantar(a.x, a.y);
      await d.andar(alvo.x, alvo.y, passos);
      if (de === 'entrada') {
        // a vaga que abre na Produzindo desce a Entregue: a mão corrige para onde ela foi
        await p.waitForTimeout(400);
        const { x, y } = await alvoEm(altura);
        await d.andar(x, y, 4);
      }
      if (parado) await p.waitForTimeout(parado);
      const aoSoltar = await acesa();
      await d.soltar();
      const foi = escritas.some((c) => /editada|etapa/.test(c));
      if (parado) caso(await naColuna(p, aoSoltar || de).then((l) => l.includes(nome) || (aoSoltar === 'entregue' && foi)), `${comoFoi}: acesa "${aoSoltar}", e o card não caiu nela`);
      await abrirAEntregue(p);
      const chegou = (await naColuna(p, 'entregue')).includes(nome);
      caso(foi && chegou, `${comoFoi}: não foi (acesa ao soltar: "${aoSoltar}")`);
      if (!foi) return;
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click({ timeout: 5000 });
      await p.waitForFunction(([c, n]) => ![...document.querySelectorAll(`${c} .prod-claquete-texto`)].some((e) => !e.closest('.saindo') && e.textContent.trim() === n), [entregue, nome], { timeout: 10000 });
    };
    // alta, para a Entrada, a Produzindo e a Entregue caberem juntas
    await p.setViewportSize({ width: original.width, height: 1700 });
    const antes = await fila();
    for (const ritmo of [[4, 0], [15, 0], [15, 600]]) for (const altura of [0.5, 0.85]) await levar(antes.at(-1), 'produzindo', ritmo, altura);
    await levar(antes[0], 'produzindo', [15, 600], 0.5);
    // da Entrada, passando por cima da Produzindo
    const daEntrada = antes.find((nome) => nome.startsWith('Prosa A'));
    await outraPessoa([daEntrada], 'entrada');
    for (const ritmo of [[6, 0], [20, 600]]) await levar(daEntrada, 'entrada', ritmo, 0.5);
    await outraPessoa([daEntrada], 'produzindo');
  }, { recolhida: true });
  console.log('ok: na Entregue recolhida, o card levado até ela cai nela, rápido ou parado, e a coluna acesa é onde ele cai');
}

/** O vizinho some com o card no ar: outra pessoa tira um card, e o card levado cai onde a vaga mostra. */
async function oVizinhoQueSome(navegador, url, api) {
  await emCadaFila(navegador, url, api, async ({ p, tipo, fila, por, escritas, caso, conferir, outraPessoa }) => {
    const antes = await fila();
    const em = (letra) => antes.findIndex((nome) => nome.startsWith(`Prosa ${letra}`));

    // a poucos px de onde subiu, um de cima sai: a vaga é a de casa, e soltar não muda nada
    for (const [letra, dx, dy] of [['D', 14, 4], ['D', 14, 0], ['C', 14, 4], ['C', 11, -9]]) {
      const [sai] = antes;
      const a = await por(antes[em(letra)]);
      escritas.length = 0;
      const d = await ponteiroPeloCdp(p, tipo);
      await d.levantar(a.x, a.y);
      await d.andar(a.x + dx, a.y + dy, 3);
      await p.waitForTimeout(400);
      await outraPessoa([sai], 'entrada');
      await p.waitForTimeout(600);
      const emCasa = await p.locator(`${COLUNA('produzindo')} .quadro-lugar[data-casa]`).count();
      await d.soltar();
      caso(emCasa === 1, `Prosa ${letra} a ${dx},${dy} px: a vaga não é a de casa`);
      await conferir(`Prosa ${letra} a ${dx},${dy} px, saiu um de cima`, antes.filter((nome) => nome !== sai));
      await outraPessoa([sai], 'produzindo');
      if (JSON.stringify(await fila()) !== JSON.stringify(antes)) return;
    }

    // levado para antes da B, e a B sai: cai antes da seguinte
    const [B, D] = [antes[em('B')], antes[em('D')]];
    await por(antes[em('C')]);
    const [b, x] = [await cardDe(p, B).boundingBox(), await cardDe(p, D).locator('.barra-das-artes-trilho, .prod-leve-conta').first().boundingBox()];
    const d = await ponteiroPeloCdp(p, tipo);
    await d.levantar(x.x + x.width / 2, x.y + x.height / 2);
    await d.andar(x.x + x.width / 2, b.y + b.height * 0.12, 12);
    await p.waitForTimeout(500);
    await outraPessoa([B], 'entrada');
    await p.waitForTimeout(400);
    await d.soltar();
    const semOsDois = antes.filter((nome) => nome !== B && nome !== D);
    const esperada = [...semOsDois];
    esperada.splice(antes.slice(0, em('B')).filter((nome) => nome !== D).length, 0, D);
    const depois = await fila();
    caso(JSON.stringify(depois) === JSON.stringify(esperada), `levado para antes da B, que saiu: ${esperada} e não ${depois}`);
    await outraPessoa([B], 'produzindo');
  });
  console.log('ok: o vizinho que outra pessoa tira com o card no ar não muda o lugar que a pessoa levou');
}

/** O card da pessoa se destaca do comum e do prioritário (#171), igual na edição e nas Produções da arte. */
async function oSeuCard(navegador, url) {
  const visto = {};
  for (const colorScheme of ['light', 'dark']) {
    for (const [funcao, email] of [['editor', CARLA], ['designer', DORA]]) {
      const { ctx, p } = await entrar(navegador, url, email, { funcao, colorScheme });
      visto[funcao] = await cardDe(p, SHOW).evaluate((card) => {
        const como = (...classes) => {
          card.className = ['prod-card', 'leve', ...classes].join(' ');
          card.getAnimations().forEach((a) => a.finish());
          const { backgroundColor, boxShadow } = getComputedStyle(card);
          return { fundo: backgroundColor, sombra: boxShadow };
        };
        const eraSeu = card.classList.contains('seu');
        return { eraSeu, seu: como('seu'), comum: como(), alta: como('alta'), seuEAlta: como('alta', 'seu') };
      });
      await ctx.close();
      const { eraSeu, seu, comum, alta, seuEAlta } = visto[funcao];
      const onde = `${funcao}, ${colorScheme}`;
      assert.ok(eraSeu, `${onde}: o Show é da pessoa`);
      assert.notEqual(seu.fundo, comum.fundo, `${onde}: o seu card se destaca do comum`);
      assert.notEqual(seu.fundo, alta.fundo, `${onde}: o fundo do seu não é o da prioridade`);
      // o prioritário seu: o fundo da prioridade com o fio do seu
      assert.equal(seuEAlta.fundo, alta.fundo, `${onde}: a prioridade fica à vista no seu`);
      assert.equal(alta.sombra, comum.sombra, `${onde}: o prioritário de outra pessoa sem o fio`);
      assert.notEqual(seuEAlta.sombra, alta.sombra, `${onde}: o prioritário seu tem o fio`);
      assert.equal(seuEAlta.sombra, seu.sombra, `${onde}: o mesmo fio nos dois`);
    }
    assert.deepEqual(visto.editor, visto.designer, `${colorScheme}: o seu card como no design`);
  }
  console.log('ok: o seu card se destaca do comum e do prioritário nas duas telas, no claro e no escuro');
}

/** O pé do card no computador: cada designer inteiro numa linha, com 3 o "+2"; o Entregar escrito e a volta só na seta,
    na linha de quem está no card, na ordem do Tab e com o nome inteiro para o leitor de tela. */
async function oPeDoCard(navegador, url, api) {
  await mudar(api, hoje, SHOW, 'editando');
  const { ctx, p } = await entrar(navegador, url, PAULA);
  const nomes = (claquete) => cardDe(p, claquete).locator('.prod-designers-nomes > span').evaluateAll((es) => es.map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))]));
  assert.deepEqual(await nomes(NOVELA), [['Dora Lima,', 1], ['Nina Prates', 1]]);
  assert.deepEqual(await nomes(FESTA), [['Dora Lima +2', 1]]);
  assert.equal(await cardDe(p, FESTA).locator('.prod-designers-nomes [data-dica]').getAttribute('data-dica'), 'Nina Prates, Maria Fernanda Albuquerque');
  const show = cardDe(p, SHOW);
  const pe = await show.evaluate((c) => {
    const r = (e) => e.getBoundingClientRect();
    const [volta, entrega] = ['.voltar', '.entregar'].map((s) => c.querySelector(`.prod-mudar${s}`));
    const escrito = (b) => Math.round(r(b.querySelector('.botao-que-se-expande-texto')).width);
    return { tops: [c.querySelector('.cu-bolinha'), volta, entrega].map((e) => Math.round((r(e).top + r(e).bottom) / 2)), volta: escrito(volta), entrega: escrito(entrega), antes: r(volta).left < r(entrega).left, coluna: Math.round(r(c.closest('.quadro-coluna')).width) };
  });
  assert.ok(Math.max(...pe.tops) - Math.min(...pe.tops) <= 2, `na mesma linha (${JSON.stringify(pe)})`);
  assert.ok(pe.entrega > 40 && pe.volta === 0 && pe.antes, `"Entregar →" escrito, a volta só na seta, à esquerda (${JSON.stringify(pe)})`);
  assert.equal(pe.coluna, 300, 'a coluna na largura de sempre');
  await show.getByRole('button', { name: 'Voltar para a Entrada', exact: true }).focus();
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Entregar', 'o Tab segue a ordem da tela');
  await ctx.close();
  await mudar(api, hoje, SHOW, 'entrada');
  console.log('ok: os designers inteiros, o "Entregar →" escrito na linha e a volta antes dele no Tab');
}

/** As praças de quem edita: o "+ pedido" abre na única ligada; o card no ar não leva o selo de quem vê uma só; sem
    nenhuma no cadastro, a tela diz o que falta. */
async function asPracasDeCadaUm(navegador, url) {
  const renata = await entrar(navegador, url, RENATA);
  for (const b of await pracasDaDock(renata.p).all()) if (!/\(RJ\)/.test(await b.getAttribute('aria-label'))) await b.click();
  await renata.p.waitForTimeout(500);
  await renata.p.getByRole('button', { name: '+ pedido' }).click();
  await renata.p.waitForFunction(() => /RJ/.test(document.querySelector('.pedido-pracas-lugar')?.textContent ?? ''));
  await renata.ctx.close();

  const carla = await entrar(navegador, url, CARLA);
  const b = await cardDe(carla.p, NOVELA).locator('.prod-leve-titulo').boundingBox();
  await carla.p.mouse.move(b.x + 10, b.y + b.height / 2);
  await carla.p.mouse.down();
  await carla.p.mouse.move(b.x + 40, b.y + 40, { steps: 5 });
  await carla.p.locator('.quadro-fantasma .prod-card').waitFor();
  assert.equal(await carla.p.locator('.quadro-fantasma .prod-leve-sigla').count(), 0, 'uma praça só: o card no ar sem o selo');
  await carla.p.keyboard.press('Escape');
  await carla.p.mouse.up();
  await carla.ctx.close();

  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': SOLTO } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(SOLTO), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  await p.goto(`${url}#/editor/producoes`);
  await p.locator('.prod-sem-praca', { hasText: 'Você ainda não tem praça no cadastro, por isso nenhuma claquete aparece. Peça a um administrador para pôr a sua em Configuração · Pessoas.' }).waitFor({ timeout: 15000 });
  assert.equal(await p.locator('.quadro-coluna, .dock-das-producoes').count(), 0, 'sem o quadro vazio');
  await capturar(p, '16-editor-sem-praca');
  await ctx.close();
  console.log('ok: o "+ pedido" na praça ligada, o card no ar sem o selo de uma praça só e o aviso de quem não tem praça');
}

/** Depois do botão da etapa, o foco vai ao card seguinte da coluna; sem outro card, ao nome dela. */
async function oFocoDepoisDoBotao(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, CARLA);
  const comFoco = () => p.evaluate(() => { const e = document.activeElement; return e.closest('.saindo') ? 'saindo' : e.matches('.prod-card') ? e.querySelector('.prod-claquete-texto').textContent.trim() : e.className; });
  const [primeiro, segundo] = await naColuna(p, 'entrada');
  for (const [claquete, depois] of [[primeiro, segundo], [segundo, 'quadro-coluna-nome']]) {
    await cardDe(p, claquete).getByRole('button', { name: 'Produzir' }).focus();
    await p.keyboard.press('Enter');
    await chegou(p, 'produzindo', claquete);
    await p.waitForTimeout(900);
    assert.equal(await comFoco(), depois, `depois do Produzir de ${claquete}`);
  }
  // sem nenhum card na coluna, a altura dela é a da recolhida ao lado
  if ((await coluna(p, 'entregue').getAttribute('data-recolhida')) === null) await coluna(p, 'entregue').locator('.quadro-coluna-nome').click();
  await assentou(p);
  const alturas = await p.evaluate(() => ['entrada', 'entregue'].map((k) => Math.round(document.querySelector(`.quadro-coluna[data-coluna="${k}"]`).getBoundingClientRect().height)));
  assert.equal(alturas[0], alturas[1], 'a coluna vazia e a recolhida com a mesma altura');
  await ctx.close();
  console.log('ok: o foco passa ao card seguinte; a coluna vazia tem a altura da recolhida');
}

async function asCapturas(navegador, url) {
  for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
    for (const tema of esquemasDaRodada()) {
      if (onde === 'computador' && tema === 'light') continue;
      const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      for (const [quem, email] of [['editora', CARLA], ['produtora', PAULA]]) {
        const { ctx, p, erros } = await entrar(navegador, url, email, { ...opcoes, colorScheme: tema });
        // o rascunho do Pedido avulso da editora (#289) reabre ao voltar à tela: fecha para ver os cards
        if (await p.locator('.card-aberto-camada').count()) {
          await p.keyboard.press('Escape');
          await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
        }
        await coerente(p, `${quem} ${nome}`);
        await capturar(p, `10-${quem}-${nome}`);
        // #317: o aviso dos filtros que escondem tudo (a editora: "meus cards" e "prioridades", sem prioridade dela)
        if (quem === 'editora') {
          await botaoDaDock(p, 'meus cards').click();
          await botaoDaDock(p, 'prioridades').click();
          await p.locator('.nada-no-filtro').waitFor();
          await coerente(p, `${quem} ${nome}, o aviso dos filtros`);
          await capturar(p, `12-${quem}-${nome}-aviso-dos-filtros`);
          await p.locator('.nada-no-filtro').getByRole('button').click();
          await p.locator('.nada-no-filtro').waitFor({ state: 'detached' });
        }
        await abrirAEntregue(p);
        await cardDe(p, 'Cozinha de Vó').click();
        await p.getByRole('dialog').locator('.cu-corpo-do-card').waitFor();
        await coerente(p, `${quem} ${nome}, o card aberto`);
        // #349: os botões com ícone da linha do estado (o das etiquetas da edição) não cobrem o título
        const cobre = await p.evaluate(() => { const t = document.querySelector('.card-aberto .cu-titulo-linha').getBoundingClientRect(); return [...document.querySelectorAll('.card-aberto .cu-sobre .cu-botao-icone')].filter((b) => b.getBoundingClientRect().bottom > t.top + 1).length; });
        assert.equal(cobre, 0, `${quem} ${nome}: os botões da linha do estado não cobrem o título`);
        await capturar(p, `11-${quem}-${nome}-card`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    }
  console.log('ok: no computador e no celular, no claro e no escuro');
}

/** As capturas do #302 (os botões das etapas no infinitivo), em FOTOS_302: o mesmo card (o Show) pela Dora, designer
    (Entrada: o "Produzir"), e pela Carla, editora (o "Entregar" da edição), lado a lado; o card resumido nas Produções
    com o "Entregar" à vista (no hover) e o Hoje; no computador e no celular, claro e escuro. */
async function asFotosDo302(navegador, url, db, api) {
  const PASTA = process.env.FOTOS_302;
  mkdirSync(PASTA, { recursive: true });
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, 'Dora Lima', '', 'designer', 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(DORA, new Date().toISOString());
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': DORA } });
  // o Show chegou (na Entrada, sem designer): o "Produzir"; a Novela é da Dora, em produção: o "Entregar"
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete = ?").run(SHOW);
  // na edição, a Novela está sendo editada: o "Entregar" no card resumido
  await fetch(`${api}/pauta/editada`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CARLA }, body: JSON.stringify({ dia: hoje, claquete: NOVELA, estado: 'editando' }) });
  for (const [funcao, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']])
    for (const [tela, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', devices['iPhone 13']]])
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, deviceScaleFactor: 2, ...opcoes, colorScheme: tema });
        await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
        await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
        const p = await ctx.newPage();
        await p.goto(`${url}${hash}`);
        await p.locator('.quadro-coluna').first().waitFor({ timeout: 15000 });
        await p.waitForTimeout(900);
        if (await p.locator('.card-aberto-camada').count()) {
          await p.keyboard.press('Escape');
          await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
        }
        // o resumido: no computador, o mouse sobre o "Entregar" da Novela (o nome se abre ao lado da seta)
        const entregar = cardDe(p, 'Novela Sinfonia').locator('.prod-mudar.entregar');
        if (!celular && (await entregar.count())) {
          await entregar.hover();
          await p.waitForTimeout(500);
        }
        await p.screenshot({ path: join(PASTA, `resumido-${nome}.png`) });
        const show = cardDe(p, 'Show da Tarde').locator('.prod-claquete');
        await (celular ? show.tap() : show.click());
        const card = p.getByRole('dialog');
        await card.locator('.cu-corpo-do-card').waitFor();
        await p.waitForTimeout(1200);
        await p.mouse.move(2, 2);
        await p.screenshot({ path: join(PASTA, `aberto-${nome}.png`) });
        console.log(nome, 'pé:', JSON.stringify(await card.locator('.cu-pe button').evaluateAll((l) => l.map((b) => [b.textContent.trim(), b.dataset.dica, b.getAttribute('aria-label')]))));
        await p.keyboard.press('Escape');
        await p.goto(`${url}#/`);
        await p.locator('.hoje-grupo').first().waitFor({ timeout: 15000 }).catch(() => {});
        await p.waitForTimeout(900);
        await p.screenshot({ path: join(PASTA, `hoje-${nome}.png`), fullPage: true });
        await ctx.close();
      }
  console.log('ok: as capturas do #302 em', PASTA);
}

/** O servidor de teste, com as claquetes a mais (`outras`) na pauta da Carla e na arte. */
async function servidor(outras = []) {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    EDICAO_producao: [...PAUTA, ...outras.map((c, i) => naPauta(`recPtMais${i}`, c, 'Carla', hoje))],
    ARTE_producao: [...ARTE, ...outras.map((c, i) => arte(`recArMais${i}`, c))],
    editores: [{ id: 'recEdCarla', fields: { editor: 'Carla Duarte', email: CARLA } }, { id: 'recEdPaula', fields: { editor: 'Paula Prado', email: PAULA } }],
    KEY_editores: [],
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, status: 'ativo' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  // os papéis e a praça (#203): a Carla é Editora do SP; a Paula, Produtora da edição do SP
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[CARLA, 'Carla Duarte', 'editor'], [PAULA, 'Paula Prado', 'produtor-edicao']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const [email, nome, pracas] of [[RENATA, 'Renata Ribeiro', '["SP","RJ"]'], [SOLTO, 'Solto Silva', '[]']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', 'editor', 'teste', ?, ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, em, pracas);
  for (const email of [CHEFE, CARLA, PAULA, DORA, RENATA, SOLTO]) await como(email)('/eu/tour', { method: 'POST' });
  // a Cozinha de ontem, editada pela Carla (o "Entregar" do #233)
  assert.equal((await como(CARLA)('/pauta/editada', { method: 'POST', body: JSON.stringify({ dia: ontem, claquete: COZINHA, estado: 'editada' }) })).status, 200);
  return s;
}

async function principal() {
  const s = await servidor();
  const navegador = await chromium.launch();
  let falhou = false;
  const COM_FILA = { lugar: oLugarQueAPessoaLevou, escorregao: oEscorregao, recolhida: aEntregueRecolhida, vizinho: oVizinhoQueSome };
  const comFila = async (quais) => {
    const outro = await servidor(PROSAS);
    try {
      for (const qual of quais) await COM_FILA[qual](navegador, outro.url, outro.api);
    } finally {
      await outro.descer();
    }
  };
  try {
    // SO=fotos302 tira só as capturas do #302, em FOTOS_302; SO=dedo, só o toque; SO=levar, só o soltar sem levar; SO=lugar, escorregao, recolhida ou vizinho, só esse
    if (process.env.SO === 'fotos302') await asFotosDo302(navegador, s.url, s.db, s.api);
    else if (process.env.SO === 'dedo') await oDedo(navegador, s.url, s.api);
    else if (process.env.SO === 'levar') await soQuemLevaMuda(navegador, s.url, s.api);
    else if (COM_FILA[process.env.SO]) await comFila([process.env.SO]);
    else {
      await aEditora(navegador, s.url, s.api);
      await asPrioridades(navegador, s.url);
      await aProdutora(navegador, s.url);
      await osVencidosNaFrente(navegador, s.url, s.api);
      await oCelularIgualAoDoDesign(navegador, s.url);
      await oDedo(navegador, s.url, s.api);
      await soQuemLevaMuda(navegador, s.url, s.api);
      await comFila(Object.keys(COM_FILA));
      await oSeuCard(navegador, s.url);
      await oPeDoCard(navegador, s.url, s.api);
      await asPracasDeCadaUm(navegador, s.url);
      await oFocoDepoisDoBotao(navegador, s.url);
      for (const c of [SHOW, NOVELA]) await mudar(s.api, hoje, c, 'entrada');
      await asCapturas(navegador, s.url);
    }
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
