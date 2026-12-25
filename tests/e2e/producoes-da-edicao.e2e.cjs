// Ponta a ponta das Produções da edição (#236), rodado à parte do vitest: `npm run e2e:producoes-da-edicao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a pauta de ontem e de hoje e as Produções da arte das claquetes, todas fictícias.
// - A Carla (Editor, da praça SP): o menu da área de editor é "Produções · Roteiros, Pauta", sem o Montar, com a lupa
//   no lugar de todas; a tela tem só o bloco SP, com as claquetes de todos os editores do SP (o Show dela, a Novela do
//   Bruno, a Cozinha de ontem, editada) e nada da RJ. "Produzir" leva o Show para Produzindo, "Entregar →" para Entregue
//   (o estado da edição no PROMeiro, que a Pauta lê), com a caixinha do desfazer; o "meus cards" deixa só os dela; a
//   lupa acha na pauta; o clique abre o card aberto universal no ponto de vista do editor (o "Desmarcar editada").
// - A Paula (Produtora da edição, da praça SP): vê todas as praças, e o Montar no menu.
// - Capturas no computador e no celular, no claro e no escuro; nada de unha nem de ✓ verde, sem rolar para o lado.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes-da-edicao
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { folgaDaLetra, itensDoMenuDoCard, noMenuDoCard, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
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
const ARTE = [arte('recArShow', SHOW), arte('recArNovela', NOVELA, { prioridade: 'ALTA' }), arte('recArCozinha', COZINHA), arte('recArFesta', FESTA)];

async function entrar(navegador, url, email, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/editor/producoes`);
  await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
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
const pracas = (p) => p.evaluate(() => [...document.querySelectorAll('.prod-bloco')].map((b) => b.dataset.praca));
const naColuna = (p, praca, coluna) => p.evaluate(([praca, coluna]) => [...document.querySelectorAll(`.prod-bloco[data-praca="${praca}"] .prod-coluna[data-coluna="${coluna}"] .vaga-y:not(.saindo) .prod-claquete-texto`)].map((e) => e.textContent.trim()), [praca, coluna]);
const cardDe = (p, texto) => p.locator('.vaga-y:not(.saindo) .prod-card', { has: p.locator('.prod-claquete-texto', { hasText: texto }) }).first();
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

async function aEditora(navegador, url, api) {
  const { ctx, p, erros } = await entrar(navegador, url, CARLA);
  // o menu da área de editor (#236, #238, #269): o Hoje, Produções, Roteiros e Pauta, sem a bolinha (#335) (sem a permissão "pauta", sem o Montar)
  assert.deepEqual(await caminhos(p), ['topo-hoje', 'topo-producoes', 'topo-roteiros', 'topo-pauta']);
  assert.equal(await p.locator('.caminhos-do-topo a[aria-current="page"]').getAttribute('href'), '#/editor/producoes');
  // só a praça dela, com as claquetes de todos os editores do SP
  assert.deepEqual(await pracas(p), ['SP']);
  assert.deepEqual(await naColuna(p, 'SP', 'entrada'), [SHOW, NOVELA].map((c) => c.replace(/ SP$/, ' SP')).sort());
  assert.deepEqual(await naColuna(p, 'SP', 'entregue'), [COZINHA]);
  // as visões (#239): a Lista e o Kanban; os agrupamentos por praça e por atração (sem o por designer)
  assert.deepEqual(await p.locator('.prod-visualizacao [data-visualizacao]').evaluateAll((l) => l.map((e) => e.dataset.visualizacao)), ['lista', 'kanban']);
  assert.deepEqual(await p.locator('.prod-agrupamento [data-agrupamento]').evaluateAll((l) => l.map((e) => e.dataset.agrupamento)), ['praca', 'atracao']);
  await coerente(p, 'a editora');
  // #299: o card dela (o Show, a claquete dela na pauta) sem o "você", com o nome na cor de destaque; o do Bruno, sem
  assert.equal(await p.locator('.prod-card .voce-a-mao').count(), 0, 'o card não leva o "você"');
  // #402 (a C3 na visão da edição): a bolinha do card é a do editor da claquete (a dela, "você" na dica); o editor não se repete embaixo do redator; o designer, se houver, pequeno e só de referência; sem o "+"
  assert.deepEqual(await cardDe(p, SHOW).locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label'))), ['Carla Duarte (você)']);
  // #408: só a bolinha, sem o nome escrito ao lado (o nome fica no title)
  assert.equal(await p.locator('.prod-blocos .prod-nomes').count(), 0, 'o card sem os nomes escritos');
  assert.equal(await cardDe(p, SHOW).locator('.prod-bolinhas .cu-bolinha').first().getAttribute('data-dica'), 'Carla Duarte (você)');
  assert.equal(await p.locator('.prod-blocos .prod-editor').count(), 0, 'o editor é a bolinha, sem a linha do editor');
  assert.equal(await p.locator('.prod-blocos .prod-pegar').count(), 0, 'na visão da edição, sem o "+"');
  const designersDaEdicao = await p.locator('.prod-blocos .prod-card').evaluateAll((cs) => cs.map((c) => ({ bolinhas: [...c.querySelectorAll('.prod-bolinhas .cu-bolinha')].map((b) => b.getAttribute('aria-label')), designers: c.querySelector('.prod-designers.discreto')?.getAttribute('aria-label') ?? null })));
  assert.ok(designersDaEdicao.some((d) => d.designers) && designersDaEdicao.every((d) => !d.designers || !d.bolinhas.some((b) => d.designers.includes(b))), `o designer pequeno, de referência, fora das bolinhas (${JSON.stringify(designersDaEdicao)})`);
  assert.equal(await cardDe(p, NOVELA).locator('.prod-nome-seu').count(), 0, 'o card do Bruno sem a cor');
  // #408: sem o nome escrito no card, o "seu" fica na dica da bolinha ("(você)"), conferida acima
  await capturar(p, '01-editora-computador-claro');

  // Produzir: Produzindo, com a caixinha do desfazer, e a Pauta diz "editando"
  await cardDe(p, SHOW).getByRole('button', { name: 'Produzir' }).click();
  await p.locator('.desfazer', { hasText: 'Produzindo' }).waitFor();
  await p.waitForFunction((t) => [...document.querySelectorAll('.prod-coluna[data-coluna="produzindo"] .prod-claquete-texto')].some((e) => e.textContent.includes(t)), 'Show da Tarde');
  assert.equal(await estadoNaPauta(api, SHOW), 'editando');
  await capturar(p, '02-editora-produzir');
  // Entregar →: a edição entregue (o mesmo do "Entregar" do card aberto)
  await cardDe(p, SHOW).getByRole('button', { name: 'Entregar', exact: true }).click();
  await p.waitForFunction((t) => [...document.querySelectorAll('.prod-coluna[data-coluna="entregue"] .prod-claquete-texto')].some((e) => e.textContent.includes(t)), 'Show da Tarde');
  await p.waitForTimeout(400);
  assert.equal(await estadoNaPauta(api, SHOW), 'editada');
  // o desfazer volta para Produzindo
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForFunction((t) => [...document.querySelectorAll('.prod-coluna[data-coluna="produzindo"] .vaga-y:not(.saindo) .prod-claquete-texto')].some((e) => e.textContent.includes(t)), 'Show da Tarde');
  await p.waitForTimeout(400);
  assert.equal(await estadoNaPauta(api, SHOW), 'editando');

  // meus cards: só as claquetes dela (o Show e a Cozinha), sem a Novela do Bruno
  const meus = p.locator('.prod-filtros button', { hasText: 'meus cards' });
  assert.match(await meus.innerText(), /2/);
  await meus.click();
  await p.waitForTimeout(600);
  assert.deepEqual(await naColuna(p, 'SP', 'entrada'), []);
  await capturar(p, '03-editora-meus-cards');
  await meus.click();
  await p.waitForTimeout(600);

  // a lupa acha nas claquetes da pauta
  await p.keyboard.press('/');
  await p.keyboard.type('novela');
  // #350: na visualização escolhida, só as claquetes que batem
  await p.locator('.prod-na-busca').waitFor();
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .vaga-y:not(.saindo) .prod-claquete-texto')].every((e) => e.textContent.trim().startsWith('Novela Sinfonia')));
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
  // #459: o card do editor não tem a seção Edição: o "Abrir na Pauta" fica no menu "…", e leva à Pauta da edição, já no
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
  await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(500);

  // o Pedido avulso (#211): o "+ pedido" da Entrada também na edição; para quem edita, a Alteração vem escolhida, e a
  // sugestão acha as Produções da praça pelo nome da claquete
  await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="entrada"]').getByRole('button', { name: '+ pedido' }).click();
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
  const prio = p.locator('.prod-filtros .cfg-filtro', { hasText: 'prioridades' });
  await prio.waitFor();
  assert.equal((await prio.locator('b').textContent()).trim(), '1');
  assert.equal(await prio.getAttribute('aria-pressed'), 'false');
  const lembrou = [];
  p.on('request', (r) => r.method() === 'PUT' && new URL(r.url()).pathname === '/api/eu/preferencias' && lembrou.push(r.postData()));
  await prio.click();
  await p.waitForTimeout(300);
  assert.equal(await prio.getAttribute('aria-pressed'), 'true');
  const todos = await p.evaluate(() => [...document.querySelectorAll('.prod-bloco .vaga-y:not(.saindo) .prod-claquete-texto')].map((e) => e.textContent.trim()));
  assert.deepEqual(todos, [NOVELA], `ligado, só a de prioridade (${todos})`);
  await capturar(p, '07-editora-prioridades');
  // com "meus cards", nenhuma prioridade da Carla à vista: o número vai a zero e o filtro continua ligado (#317), com o
  // aviso no lugar das praças: "nenhuma prioridade sua" e o "desligar os filtros", que desliga os dois
  const meus = p.locator('.prod-filtros button', { hasText: 'meus cards' });
  await meus.click();
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-filtros .cfg-filtro')].find((b) => /prioridades/.test(b.textContent))?.querySelector('b')?.textContent === '0');
  assert.equal(await prio.getAttribute('aria-pressed'), 'true', 'continua ligado, com o aviso');
  const aviso = p.locator('.nada-no-filtro');
  await aviso.waitFor();
  assert.match(await aviso.innerText(), /^nenhuma prioridade sua\s*·?\s*desligar os filtros$/);
  assert.equal(await p.locator('.prod-card').count(), 0);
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
  // (#284: as sem claquete, a G5 e o IN, na pilha das recolhidas, à esquerda; as outras abertas)
  assert.deepEqual(await pracas(p), ['G5', 'IN', 'RJ', 'SP']);
  assert.deepEqual(await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['G5', 'IN']);
  assert.deepEqual(await naColuna(p, 'RJ', 'entrada'), [FESTA]);
  await coerente(p, 'a produtora');
  await capturar(p, '06-produtora-computador-claro');
  // na Lista, o nome do grupo fica no meio do topo dele, medido na letra
  await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
  const { emCima, embaixo } = await folgaDaLetra(p, '.prod-grupo-nome > span', '.prod-grupo-topo');
  console.log(`     o nome do grupo da Lista: ${emCima} px em cima da letra e ${embaixo} embaixo`);
  assert.ok(Math.abs(emCima - embaixo) <= 1, `o nome do grupo no meio do topo dele: ${emCima} px em cima e ${embaixo} embaixo`);
  await capturar(p, '06-produtora-lista');
  await p.locator('.prod-visualizacao [data-visualizacao="kanban"]').click();
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a Produtora da edição vê todas as praças e o Montar');
}

/** A auditoria de UI de 22/12/2026 (#629). A-F4: a sombra de cada praça (a --sombra-folha alcança 44 px embaixo e 32 de
    lado) termina no desfoque, sem o corte da área que rola, também na pilha das recolhidas. A-S3: com largura sobrando,
    a coluna vazia da praça aberta abre (o "nada aqui"); sem largura, fica a tira. */
async function aSombraEALargura(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, PAULA);
  await p.waitForTimeout(400);
  const cortes = await p.evaluate(() =>
    [...document.querySelectorAll('.prod-bloco')].map((b) => {
      const area = b.closest('.prod-pilha, .prod-blocos');
      const r = b.getBoundingClientRect();
      const c = area.getBoundingClientRect();
      // a folga até o corte; do lado, o corte na borda da janela não conta (a sombra sai da tela); embaixo, conta (#629)
      const folga = (lado, ate, naBorda) => (naBorda ? Infinity : Math.round(lado === 'baixo' ? ate - r.bottom : lado === 'esquerda' ? r.left - ate : ate - r.right));
      return { praca: b.dataset.praca, pilha: area.classList.contains('prod-pilha'), baixo: folga('baixo', c.bottom, false), esquerda: folga('esquerda', c.left, c.left <= 0.5), direita: folga('direita', c.right, c.right >= innerWidth - 0.5) };
    }),
  );
  for (const c of cortes) {
    assert.ok(c.baixo >= 44, `A-F4: a sombra de ${c.praca} cabe embaixo (${JSON.stringify(c)})`);
    if (c.pilha) assert.ok(c.esquerda >= 24 && c.direita >= 32, `A-F4: a sombra de ${c.praca} cabe dos lados na pilha (${JSON.stringify(c)})`);
  }
  console.log('ok: A-F4, a sombra das praças sem o corte da área, também na pilha');

  // A-S3: o RJ só tem a Festa, na Entrada. A 1440 px, com o SP inteiro ao lado, o RJ aberto não cabe: a Produzindo e a
  // Entregue dele ficam na tira; a 1920 px, cabe, e elas abrem com o "nada aqui", sem o painel até o pé (#267)
  const fina = (k) => p.evaluate((k) => document.querySelector(`.prod-bloco[data-praca="RJ"] .prod-coluna[data-coluna="${k}"]`).classList.contains('fina'), k);
  assert.equal(await fina('produzindo'), true, 'A-S3: a 1440 px, a tira para o que não cabe');
  await p.setViewportSize({ width: 1920, height: 900 });
  await p.waitForFunction(() => !document.querySelector('.prod-bloco[data-praca="RJ"] .prod-coluna[data-coluna="produzindo"]').classList.contains('fina'));
  assert.equal(await fina('entregue'), false, 'A-S3: a 1920 px, as vazias do RJ abertas');
  const produzindo = p.locator('.prod-bloco[data-praca="RJ"] .prod-coluna[data-coluna="produzindo"]');
  await produzindo.locator('.prod-nada').waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await produzindo.evaluate((c) => getComputedStyle(c).backgroundColor), 'rgba(0, 0, 0, 0)', 'A-S3: a vazia aberta sem o painel até o pé');
  // #638: a vazia aberta não fica mais larga que a coluna com cards (a Entrada da Festa), e sem o botão do tamanho
  await assentou(p);
  const larguras = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.prod-bloco[data-praca="RJ"] .prod-coluna')].map((c) => [c.dataset.coluna, Math.round(c.getBoundingClientRect().width)])));
  assert.ok(larguras.produzindo <= larguras.entrada && larguras.entregue <= larguras.entrada, `#638: as vazias abertas até a largura da Entrada (${JSON.stringify(larguras)})`);
  assert.equal(await produzindo.locator('.prod-tamanho').count(), 0, '#638: a vazia aberta sem o botão do tamanho');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForFunction(() => document.querySelector('.prod-bloco[data-praca="RJ"] .prod-coluna[data-coluna="produzindo"]').classList.contains('fina'));
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: A-S3, com largura sobrando a coluna vazia abre; sem largura, fica a tira');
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
          await p.locator('.prod-filtros button', { hasText: 'meus cards' }).click();
          await p.locator('.prod-filtros button', { hasText: 'prioridades' }).click();
          await p.locator('.nada-no-filtro').waitFor();
          await coerente(p, `${quem} ${nome}, o aviso dos filtros`);
          await capturar(p, `12-${quem}-${nome}-aviso-dos-filtros`);
          await p.locator('.nada-no-filtro').getByRole('button').click();
          await p.locator('.nada-no-filtro').waitFor({ state: 'detached' });
        }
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
  const DORA = 'dora.lima@exemplo.com';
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
        await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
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

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    EDICAO_producao: PAUTA,
    ARTE_producao: ARTE,
    editores: [{ id: 'recEdCarla', fields: { editor: 'Carla Duarte', email: CARLA } }, { id: 'recEdPaula', fields: { editor: 'Paula Prado', email: PAULA } }],
    KEY_editores: [],
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } }],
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
  for (const email of [CHEFE, CARLA, PAULA]) await como(email)('/eu/tour', { method: 'POST' });
  // a Cozinha de ontem, editada pela Carla (o "Entregar" do #233)
  assert.equal((await como(CARLA)('/pauta/editada', { method: 'POST', body: JSON.stringify({ dia: ontem, claquete: COZINHA, estado: 'editada' }) })).status, 200);

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // SO=fotos302 tira só as capturas do #302, em FOTOS_302
    if (process.env.SO === 'fotos302') await asFotosDo302(navegador, s.url, s.db, s.api);
    else {
      await aEditora(navegador, s.url, s.api);
      await asPrioridades(navegador, s.url);
      await aProdutora(navegador, s.url);
      await aSombraEALargura(navegador, s.url);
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
