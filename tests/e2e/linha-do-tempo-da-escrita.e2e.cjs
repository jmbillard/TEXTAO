// Ponta a ponta da linha do tempo desde a primeira letra (#427, spec #421), rodado à parte do vitest:
// `npm run e2e:linha-do-tempo-da-escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres), SEM nenhum conector: nem o
// Trello, nem o Teable, nem o Teams; qualquer pedido para fora falha no servidor. A história inteira de uma peça:
// - a Marina (redatora) começa o roteiro do Show da Tarde: criado vazio, ele não tem versão nenhuma; a primeira letra
//   digitada na folha grava a primeira ("começou o texto");
// - ela manda para aprovar; a Lia (a chefe, que aprova) deixa um comentário no texto e reprova, com o motivo;
// - a Marina corrige na folha (a correção fica guardada na hora, "corrigiu o texto") e manda de novo; a Lia aprova na
//   faixa, e a Produção nasce na Entrada;
// - o Rafael (designer) põe em produção e entrega; a Elis (editora) marca a claquete como editada na Pauta;
// - o card aberto, nas Produções, mostra a linha inteira, da primeira letra à editada, com o grupo novo antes da
//   Entrada, "Escrita e aprovação"; a revisão do roteiro na fila mostra o mesmo grupo;
// - nada vaza, sem unha, sem check verde, sem rolagem de lado; no computador e no celular, no escuro e no claro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:linha-do-tempo-da-escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, rolagemNosCantos, escolherNoBalao } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:linha-do-tempo-da-escrita');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const RAFAEL = 'rafael.dias@exemplo.com';
const ELIS = 'elis.furtado@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [{ nome: 'Show da Tarde', chaves: ['SHOW DA TARDE'] }], redatores: [], editores: [], pauta: [] };
const ID = 'show-da-tarde-427';
const MOTIVO = 'Falta dizer o horário.';

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;

const pedir = (api, email) => (caminho, init = {}) => fetch(`${api}${caminho}`, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
const mandar = (quem, acao, extra = {}) => quem(`/roteiros-escritos/${ID}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao, ...extra }) });

async function abrir(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const capturar = async (alvo, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await (alvo.page ? alvo.page() : alvo).waitForTimeout(500);
  await alvo.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const unhas = (p, seletor) =>
  p.evaluate((s) =>
    [...document.querySelectorAll(s)]
      .filter((e) => {
        const c = getComputedStyle(e);
        return (parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      })
      .map((e) => e.className),
  seletor);
/** O que sai da caixa: o texto mais largo que o grupo da linha do tempo (o motivo comprido quebra dentro dela). */
const vazando = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.lt-grupo .lt-item')]
      .filter((i) => {
        const g = i.closest('.lt-grupo').getBoundingClientRect();
        const r = i.getBoundingClientRect();
        return r.right > g.right + 1 || r.left < g.left - 1 || [...i.querySelectorAll('.cu-tempo-texto')].some((t) => t.scrollWidth > t.clientWidth + 1);
      })
      .map((i) => i.dataset.card),
  );
async function regrasDeUI(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: sem check verde`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
  assert.deepEqual(await unhas(p, '.lt, .lt *'), [], `${onde}: sem unha`);
  assert.deepEqual(await vazando(p), [], `${onde}: nada vaza da linha do tempo`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
}

/** As versões guardadas do escrito, como a rota lista (a mais nova primeiro). */
const versoesDe = async (api) => (await (await pedir(api, MARINA)(`/roteiros/${ID}/versoes`)).json()).map((v) => v.motivo);
const esperarVersoes = async (api, esperado, onde) => {
  for (let i = 0; i < 60; i++) {
    if (JSON.stringify(await versoesDe(api)) === JSON.stringify(esperado)) return;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  assert.deepEqual(await versoesDe(api), esperado, onde);
};

/** A Marina escreve, a Lia reprova, a Marina corrige e a Lia aprova na faixa. Devolve a cópia da fila. */
async function escreverEAprovar(navegador, url, api) {
  const marina = pedir(api, MARINA);
  const lia = pedir(api, LIA);
  assert.equal((await marina('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: `Show da Tarde ${diaMes(mais(hoje, 1))}` }) })).status, 201);
  assert.deepEqual(await versoesDe(api), [], 'criado vazio, o roteiro não tem versão nenhuma');

  const { ctx, p, erros } = await abrir(navegador, url, `#/roteiros/${ID}`, MARINA);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  assert.deepEqual(await versoesDe(api), [], 'aberto e ainda sem letra, continua sem versão');
  // a primeira letra
  await p.keyboard.type('N');
  await esperarVersoes(api, ['começou'], 'a primeira letra gravou a primeira versão');
  await p.keyboard.type('ESTA TARDE, AO VIVO.', { delay: 8 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('O SHOW DA PRAÇA', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.waitForSelector('.artes-da-escrita .arte-da-escrita');
  // #433: a praça na folha, obrigatória para mandar para aprovar
  await escolherNoBalao(p.locator('.folha-escrita-praca'), 'RJ');
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
  await p.waitForTimeout(1200);
  assert.equal((await mandar(marina, 'mandar')).status, 200, 'a Marina mandou para aprovar');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  // a Lia comenta no trecho e reprova, com o motivo
  assert.ok((await lia(`/roteiros/${ID}/comentarios`, { method: 'POST', body: JSON.stringify({ texto: 'Que horas começa?', ancora: { trecho: 'AO VIVO', antes: 'NESTA TARDE, ', depois: '.', pos: 0 } }) })).status < 300, 'a Lia comentou no trecho');
  assert.equal((await mandar(lia, 'reprovar', { motivo: MOTIVO })).status, 200, 'a Lia reprovou');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="para-corrigir"]', { timeout: 10000 });
  // a Marina corrige na folha: a correção fica guardada na hora, sem esperar os 5 minutos
  await p.locator('.texto-escrita').click();
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.press('Enter');
  await p.keyboard.type('HOJE, 15H', { delay: 8 });
  await p.keyboard.press('ControlOrMeta+u');
  await esperarVersoes(api, ['corrigiu', 'começou'], 'a correção virou uma versão');
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
  await p.waitForTimeout(1200);
  assert.equal((await mandar(marina, 'mandar')).status, 200, 'a Marina mandou de novo');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  assert.deepEqual(erros, []);
  await ctx.close();

  // a Lia aprova na faixa da página
  const daLia = await abrir(navegador, url, `#/roteiros/${ID}`, LIA);
  await daLia.p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  await daLia.p.click('.escrita-aprovar');
  await daLia.p.waitForSelector('.escrita-aprovacao[data-aprovacao="aprovado"]', { timeout: 10000 });
  await daLia.p.waitForSelector('.avisos .aviso');
  assert.deepEqual(daLia.erros, []);
  await daLia.ctx.close();
  const fila = (await (await lia('/roteiros')).json()).find((x) => x.escritoDe === ID);
  assert.ok(fila, 'a cópia do aprovado na fila');
  return fila;
}

/** O Rafael produz e entrega; a Elis marca a claquete como editada na Pauta de hoje. Devolve a Produção. */
async function produzirEEditar(api, claquete) {
  const lia = pedir(api, LIA);
  const blocos = (await (await lia('/producoes/por-praca')).json()).blocos;
  const card = blocos.flatMap((b) => b.colunas.entrada).find((c) => c.claquete === claquete);
  assert.ok(card, 'a Produção nasceu na Entrada');
  for (const etapa of ['produzindo', 'entregue']) {
    const r = await pedir(api, RAFAEL)('/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: card.id, etapa }) });
    assert.equal(r.status, 200, `o Rafael levou para ${etapa}: ${r.status === 200 ? '' : await r.text()}`);
  }
  // a Pauta de hoje, publicada, com a claquete no bloco da Elis
  const posicoes = [{ id: 'pos-elis', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h53', demandas: [{ id: 'd-show', texto: claquete }] }];
  assert.equal((await lia(`/montar-pauta?dia=${hoje}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status, 200, 'o rascunho de hoje');
  assert.equal((await lia(`/montar-pauta/publicar?dia=${hoje}`, { method: 'POST' })).status, 200, 'publicar hoje');
  const r = await pedir(api, ELIS)('/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: card.id, dia: hoje, claquete, estado: 'editada' }) });
  assert.equal(r.status, 200, `a Elis marcou como editada: ${r.status === 200 ? '' : await r.text()}`);
  return card.id;
}

/** As frases de um grupo, da mais nova à mais velha (a ação, sem quem fez). */
const acoesDoGrupo = (raiz, grupo) => raiz.locator(`.lt-grupo[data-grupo="${grupo}"] .lt-item .cu-tempo-texto`).evaluateAll((es) => es.filter((e) => !e.closest('.saindo')).map((e) => e.textContent.trim()));
/** Abre todos os grupos da linha do tempo (só o mais novo começa aberto). */
async function abrirOsGrupos(raiz) {
  const fechados = raiz.locator('.lt-cab[aria-expanded="false"]');
  for (let n = await fechados.count(); n > 0; n = await fechados.count()) await fechados.first().click();
  await raiz.page().waitForTimeout(500);
}

const ESCRITA = ['aprovou o roteiro', 'reenviou para aprovação', 'corrigiu o texto', `reprovou o roteiro, com 1 comentário: ${MOTIVO}`, 'mandou para aprovação', 'começou o texto'];

async function noCard(navegador, url, claquete, { nome, largura, altura, tema }) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/designer/producoes', LIA, { viewport: { width: largura, height: altura }, colorScheme: tema });
  const card = p.locator('.prod-card', { hasText: claquete }).first();
  await card.waitFor({ timeout: 30000 });
  await card.scrollIntoViewIfNeeded();
  await card.locator('.prod-claquete').first().click();
  const painel = p.getByRole('dialog');
  // #441: a linha do tempo no pé do card; aberta, a caixa dela
  const botao = painel.getByRole('button', { name: 'Linha do tempo', exact: true });
  await botao.waitFor({ timeout: 20000 });
  if ((await botao.getAttribute('aria-expanded')) !== 'true') await botao.click();
  const tempo = painel.locator('.cu-gaveta.aberta .cu-tempo-caixa');
  await tempo.locator('.lt-grupo').first().waitFor();
  // os grupos, na ordem do fluxo de trás para a frente: o novo, "Escrita e aprovação", vem antes da Entrada (o último)
  assert.deepEqual(await tempo.locator('.lt-cab b').allTextContents(), ['Entregue', 'Produzindo', 'Entrada', 'Escrita e aprovação'], `${nome}: os grupos`);
  await abrirOsGrupos(tempo);
  assert.deepEqual(await acoesDoGrupo(tempo, 'escrita'), ESCRITA, `${nome}: a escrita e a aprovação, da primeira letra ao aprovou`);
  assert.deepEqual(await acoesDoGrupo(tempo, 'entrada'), ['entrou na Entrada'], `${nome}: a Entrada`);
  assert.deepEqual(await acoesDoGrupo(tempo, 'produzindo'), ['pegou', 'em produção'], `${nome}: produzindo`);
  const entregue = await acoesDoGrupo(tempo, 'entregue');
  assert.match(entregue[0], /^marcou como editada/, `${nome}: a editada fecha a linha`);
  assert.equal(entregue.at(-1), 'entregou', `${nome}: entregue`);
  // quem fez cada passo, na faixa de quem mexeu e em cada linha
  const nomes = await tempo.locator('.lt-grupo[data-grupo="escrita"] .lt-item .lt-nome').evaluateAll((es) => es.map((e) => e.getAttribute('data-dica')));
  assert.deepEqual(nomes, ['Lia Moraes', 'Marina Teles', 'Marina Teles', 'Lia Moraes', 'Marina Teles', 'Marina Teles'], `${nome}: quem fez`);
  // o grupo novo com a bolinha de estado (a da aprovação), sem etiqueta nova
  assert.equal(await tempo.locator('.lt-grupo[data-grupo="escrita"] .lt-cab .bolinha-estado.aprovacao').count(), 1, `${nome}: a bolinha do grupo`);
  await regrasDeUI(p, nome);
  await tempo.scrollIntoViewIfNeeded();
  await capturar(painel, `card-${nome}`);
  await capturar(tempo, `linha-${nome}`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function naRevisao(navegador, url, fila, { nome, largura, altura, tema }) {
  const { ctx, p, erros } = await abrir(navegador, url, `#/r/${fila.id}`, LIA, { viewport: { width: largura, height: altura }, colorScheme: tema });
  const info = p.locator('.info-da-revisao');
  await info.waitFor({ timeout: 45000 });
  if (await info.locator('.cu-secao.fechada').count()) await info.locator('.cu-secao.fechada .cu-rotulo button').first().click();
  await info.locator('.lt-grupo[data-grupo="escrita"]').waitFor({ timeout: 20000 });
  await abrirOsGrupos(info);
  assert.deepEqual(await acoesDoGrupo(info, 'escrita'), ESCRITA, `${nome}: a escrita e a aprovação na revisão`);
  assert.equal((await info.locator('.lt-cab b').allTextContents()).at(-1), 'Escrita e aprovação', `${nome}: o grupo novo é o mais antigo`);
  await regrasDeUI(p, nome);
  await info.locator('.lt-grupo[data-grupo="escrita"] .lt-item').last().scrollIntoViewIfNeeded();
  await capturar(info, `revisao-${nome}`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: LIA } });
  // as pessoas, no cadastro do PROMeiro (sem o Teable): a redatora, o designer e a editora
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[MARINA, 'Marina Teles', 'redator'], [RAFAEL, 'Rafael Dias', 'designer'], [ELIS, 'Elis Furtado', 'editor']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\",\"RJ\",\"G5\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, nome = excluded.nome, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const email of [LIA, MARINA, RAFAEL, ELIS]) await pedir(s.api, email)('/eu');
  await pedir(s.api, LIA)('/eu/tour', { method: 'POST' });
  // o Rafael no cadastro de designers do PROMeiro, com o e-mail do login (o "Pegar" pede)
  assert.ok((await pedir(s.api, LIA)('/cadastros/designers', { method: 'POST', body: JSON.stringify({ nome: 'Rafael Dias', email: RAFAEL }) })).status < 300, 'o Rafael no cadastro de designers');
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const fila = await escreverEAprovar(navegador, s.url, s.api);
    const claquete = fila.meta.claquete;
    console.log(`ok: criado vazio sem versão; a primeira letra gravou; reprovado, corrigido e aprovado: ${claquete}`);
    await produzirEEditar(s.api, claquete);
    console.log('ok: produzida, entregue e editada, sem conectores');
    // nas capturas, a tela alta mostra a linha inteira de uma vez (o card rola por dentro)
    const ALTO = CAPTURAS ? 2600 : 844;
    const telas = [
      { nome: 'computador-escuro', largura: 1440, altura: 1400, tema: 'dark' },
      { nome: 'celular-escuro', largura: 390, altura: ALTO, tema: 'dark' },
      ...(CAPTURAS ? [{ nome: 'computador-claro', largura: 1440, altura: 1400, tema: 'light' }, { nome: 'celular-claro', largura: 390, altura: ALTO, tema: 'light' }] : []),
    ];
    for (const t of telas) await noCard(navegador, s.url, claquete, t);
    console.log('ok: o card aberto mostra a linha inteira, da primeira letra à editada, com "Escrita e aprovação" antes da Entrada');
    await naRevisao(navegador, s.url, fila, { nome: 'computador-escuro', largura: 1440, altura: CAPTURAS ? 2100 : 1000, tema: 'dark' });
    console.log('ok: a revisão mostra o mesmo grupo');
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
