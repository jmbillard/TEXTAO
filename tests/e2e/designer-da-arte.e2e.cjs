// Ponta a ponta do designer da arte (#541), rodado à parte do vitest: `npm run e2e:designer-da-arte`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a Produção
// (fictícia) "FESTA FICTICIA 6/12", sem card no Trello, com a designer Lia Moraes no card e as artes HOJE, SABADO e
// DOMINGO. A Paula Reis (designer, que atribui arte) abre o card e, no computador e no celular, no claro e no escuro:
// 1. põe o Rui Costa (fora do card) na HOJE pelo balão: a bolinha entra na arte e o Rui entra no card;
// 2. põe a Lia na HOJE também (a arte com várias pessoas) e quatro pessoas na DOMINGO (duas bolinhas e o "+2");
// 3. tira o Rui da HOJE: ele continua no card;
// 4. tira o Rui do card: a caixinha diz de quantas artes, e o Desfazer o devolve às artes;
// 5. a permissão: a Lia (redatora, mas designer do card) põe; o Edu (editor) não vê o botão, e o servidor o recusa.
// Com CAPTURAS=<pasta>, guarda as capturas.
//
// Nomes, e-mails e domínios fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:designer-da-arte
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirOQueEstaRecolhido } = require('./chegar.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:designer-da-arte');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const PAULA = 'paula.reis@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'FESTA FICTICIA 6/12';
const ARTES = ['HOJE', 'SABADO', 'DOMINGO'];
const ARTE = [{ id: 'recArteFesta', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Lia Moraes"]', artes: ARTES.join(' | '), praca: null, filme: null, data_entrada: sp(hoje, '08:10') } }];
const designer = (nome, email) => ({ id: `rec${nome.replace(/\W/g, '')}`, fields: { designer: nome, email, status: 'ativo' } });
const DESIGNERS = [designer('Paula Reis', PAULA), designer('Lia Moraes', LIA), designer('Rui Costa', 'rui.costa@exemplo.com'), designer('Gui Modelo', 'gui.modelo@exemplo.com')];
const como = (s, email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });

async function abrir(navegador, s, { tema, celular, email }) {
  const ctx = await navegador.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1 }),
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  return { ctx, p, erros };
}

const capturar = async (p, nome, alvo = null) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  if (alvo) {
    await alvo.scrollIntoViewIfNeeded();
    const b = await alvo.boundingBox();
    const v = p.viewportSize();
    const x = Math.max(0, b.x - 12);
    const y = Math.max(0, b.y - 12);
    await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), clip: { x, y, width: Math.min(v.width - x, b.width + 24), height: Math.min(v.height - y, b.height + 24) } });
  } else await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

async function abrirOCard(p) {
  const c = p.locator('.prod-card', { hasText: CLAQUETE }).first();
  await p.locator('.quadro-coluna').first().waitFor({ timeout: 30000 });
  await abrirOQueEstaRecolhido(p, c);
  await c.waitFor({ timeout: 30000 });
  await c.scrollIntoViewIfNeeded();
  await c.locator('.prod-claquete').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached', timeout: 20000 });
  await p.waitForTimeout(700);
  return painel;
}

const linha = (painel, arte) => painel.locator(`li.pa-arte[data-arte="${arte}"]`);
const bolinhasDe = async (painel, arte) => (await linha(painel, arte).locator('.pa-bolinhas .cu-bolinha').allInnerTexts()).map((t) => t.trim());
/** Espera a arte mostrar as bolinhas (as iniciais, e o "+N"), na ordem. */
async function esperarBolinhas(p, painel, arte, esperado, onde) {
  const ate = Date.now() + 8000;
  let agora = [];
  while (Date.now() < ate) {
    agora = await bolinhasDe(painel, arte);
    if (JSON.stringify(agora) === JSON.stringify(esperado)) return;
    await p.waitForTimeout(120);
  }
  assert.deepEqual(agora, esperado, `${onde}: as bolinhas de ${arte}`);
}
const nomesDoCard = async (painel) => (await painel.locator('.cu-cab-ficha .cu-pessoas .cu-pessoa').evaluateAll((l) => l.map((b) => b.getAttribute('data-dica'))));
async function esperarNoCard(p, painel, nome, esta, onde) {
  const ate = Date.now() + 8000;
  while (Date.now() < ate) {
    if ((await nomesDoCard(painel)).includes(nome) === esta) return;
    await p.waitForTimeout(120);
  }
  assert.fail(`${onde}: ${nome} ${esta ? 'devia estar' : 'não devia estar'} no card (${(await nomesDoCard(painel)).join(', ')})`);
}

/** O balão da arte: abre e marca (ou desmarca) a pessoa. O balão aberto de outra arte fecha antes. */
async function alternarNaArte(p, painel, arte, nome) {
  const balao = p.locator('.pa-balao-da-arte:not([inert])');
  const botao = linha(painel, arte).locator('button.pa-bolinhas-da-arte');
  if ((await balao.count()) && (await botao.getAttribute('aria-expanded')) !== 'true') {
    await p.keyboard.press('Escape');
    await balao.waitFor({ state: 'detached', timeout: 3000 });
  }
  if (!(await balao.count())) {
    await linha(painel, arte).locator('button.pa-bolinhas-da-arte').click();
    await balao.waitFor({ timeout: 3000 });
  }
  await balao.locator(`button[data-valor="${nome}"]`).click();
}

/** A Produção como no começo: só a Lia no card, nenhuma arte com gente. */
function recomecar(s) {
  s.db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[\"Lia Moraes\"]', designers_das_artes = '{}' WHERE claquete = ?").run(CLAQUETE);
}

async function rodada(navegador, s, { tema, celular }) {
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
  recomecar(s);
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email: PAULA });
  const painel = await abrirOCard(p);
  const secao = painel.locator('.cu-secao[data-secao="artes"]');

  // a arte sem ninguém: só o ícone das pessoas
  const mais = linha(painel, 'HOJE').locator('button.pa-bolinhas-da-arte');
  assert.equal(await mais.getAttribute('aria-label'), 'Pôr designer nesta arte', `${onde}: o ícone das pessoas na arte sem ninguém`);
  assert.deepEqual(await bolinhasDe(painel, 'HOJE'), [], `${onde}: sem bolinha`);
  await capturar(p, `01-card-${nome}`);

  // o "+" dos designers do topo: o mesmo balão, com a bolinha de cada pessoa e a Lia (do card) no fundo tingido
  await painel.getByRole('button', { name: 'Atribuir um designer' }).click();
  const baloDoMais = p.locator('.cu-balao-designer');
  await baloDoMais.waitFor({ timeout: 3000 });
  assert.equal(await baloDoMais.locator('.cfg-marcar').count(), 0, `${onde}: o "+" sem caixa de marcar`);
  await baloDoMais.locator('button[data-valor="Lia Moraes"][aria-pressed="true"].escolhida').waitFor({ timeout: 3000 });
  assert.equal(await baloDoMais.locator('button[data-valor="Rui Costa"]').getAttribute('aria-pressed'), 'false', `${onde}: o Rui fora do card`);
  assert.equal(await baloDoMais.locator('li button .cfg-pessoa .cu-bolinha').count(), 4, `${onde}: uma bolinha por designer`);
  await capturar(p, `03-balao-do-mais-${nome}`);
  await p.keyboard.press('Escape');
  await baloDoMais.waitFor({ state: 'detached', timeout: 3000 });

  // 1. o balão, e o Rui (fora do card) entra na arte e no card
  await mais.click();
  const balao = p.locator('.pa-balao-da-arte');
  await balao.waitFor({ timeout: 3000 });
  const opcoes = (await balao.locator('button[data-valor]').evaluateAll((l) => l.map((b) => b.getAttribute('data-valor'))));
  assert.equal(opcoes[0], 'Lia Moraes', `${onde}: os do card primeiro (${opcoes.join(', ')})`);
  assert.match(await balao.locator('button[data-valor="Rui Costa"]').innerText(), /entra no card/, `${onde}: a nota "entra no card"`);
  assert.match(await balao.locator('button[data-valor="Paula Reis"]').innerText(), /você/, `${onde}: a nota "você"`);
  // #541 (10/12): a bolinha da pessoa no lugar da caixa de marcar; o escolhido no fundo tingido, e o toque põe e tira
  assert.equal(await balao.locator('.cfg-marcar').count(), 0, `${onde}: sem caixa de marcar`);
  assert.equal(await balao.locator('li button .cfg-pessoa .cu-bolinha').count(), opcoes.length, `${onde}: uma bolinha por pessoa`);
  assert.equal(await balao.locator('button[data-valor="Rui Costa"]').getAttribute('aria-pressed'), 'false', `${onde}: o Rui não está na arte`);
  await capturar(p, `02-balao-${nome}`);
  await alternarNaArte(p, painel, 'HOJE', 'Rui Costa');
  await balao.locator('button[data-valor="Rui Costa"][aria-pressed="true"].escolhida').waitFor({ timeout: 3000 });
  assert.notEqual(await balao.locator('button[data-valor="Rui Costa"]').evaluate((b) => getComputedStyle(b).backgroundColor), await balao.locator('button[data-valor="Gui Modelo"]').evaluate((b) => getComputedStyle(b).backgroundColor), `${onde}: o escolhido tem o fundo tingido`);
  assert.equal(await balao.locator('button[data-valor="Rui Costa"]').evaluate((b) => getComputedStyle(b).borderLeftWidth), '0px', `${onde}: sem faixa na borda`);
  await esperarBolinhas(p, painel, 'HOJE', ['RC'], onde);
  await esperarNoCard(p, painel, 'Rui Costa', true, onde);

  // 2. a arte com várias pessoas
  await alternarNaArte(p, painel, 'HOJE', 'Lia Moraes');
  await esperarBolinhas(p, painel, 'HOJE', ['RC', 'LM'], onde);
  await capturar(p, `03-varias-com-balao-${nome}`);
  await p.keyboard.press('Escape');
  await balao.waitFor({ state: 'detached', timeout: 3000 });
  for (const quem of ['Lia Moraes', 'Rui Costa', 'Gui Modelo', 'Paula Reis']) await alternarNaArte(p, painel, 'DOMINGO', quem);
  await esperarBolinhas(p, painel, 'DOMINGO', ['LM', 'RC', '+2'], onde);
  await p.keyboard.press('Escape');
  await capturar(p, `04-varias-${nome}`, secao);

  // 3. tirar o Rui da HOJE: ele continua no card (ainda tem a DOMINGO); tirar a última também não o tira
  await alternarNaArte(p, painel, 'HOJE', 'Rui Costa');
  await esperarBolinhas(p, painel, 'HOJE', ['LM'], onde);
  await alternarNaArte(p, painel, 'DOMINGO', 'Rui Costa');
  await esperarBolinhas(p, painel, 'DOMINGO', ['LM', 'GM', 'PR'], onde);
  await p.keyboard.press('Escape');
  await esperarNoCard(p, painel, 'Rui Costa', true, `${onde}, sem arte`);
  await capturar(p, `05-tirou-da-arte-${nome}`);

  // 4. tirar a Lia do card: sai das artes, e o Desfazer a devolve
  await painel.locator('.cu-cab-ficha .cu-pessoa[data-dica="Lia Moraes"]').click();
  await p.getByRole('button', { name: 'Tirar Lia Moraes' }).click();
  const caixinha = p.locator('.desfazer', { hasText: 'Tirou' });
  await caixinha.waitFor({ timeout: 5000 });
  assert.match(await caixinha.innerText(), /Tirou Lia Moraes do card e de 2 artes/, `${onde}: a caixinha`);
  await esperarBolinhas(p, painel, 'HOJE', [], onde);
  await esperarBolinhas(p, painel, 'DOMINGO', ['GM', 'PR'], onde);
  await capturar(p, `06-tirou-do-card-${nome}`);
  await caixinha.locator('.desfazer-botao').click();
  await esperarNoCard(p, painel, 'Lia Moraes', true, `${onde}, o desfazer`);
  await esperarBolinhas(p, painel, 'HOJE', ['LM'], `${onde}, o desfazer`);
  await esperarBolinhas(p, painel, 'DOMINGO', ['GM', 'PR', 'LM'], `${onde}, o desfazer`);
  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  console.log(`ok (${onde}): pôr, várias pessoas, tirar da arte, tirar do card e o desfazer`);

  // 5. a permissão: a Lia é designer do card (sem atribuir arte) e põe; o Edu só vê
  {
    const { ctx: c2, p: p2, erros: e2 } = await abrir(navegador, s, { tema, celular, email: LIA });
    const painel2 = await abrirOCard(p2);
    await alternarNaArte(p2, painel2, 'SABADO', 'Lia Moraes');
    await esperarBolinhas(p2, painel2, 'SABADO', ['LM'], `${onde}, a Lia`);
    await p2.keyboard.press('Escape');
    assert.deepEqual(e2, [], `${onde}: sem erros na página (Lia)`);
    await c2.close();
  }
  {
    const { ctx: c3, p: p3, erros: e3 } = await abrir(navegador, s, { tema, celular, email: EDU });
    const painel3 = await abrirOCard(p3);
    assert.equal(await painel3.locator('button.pa-bolinhas-da-arte').count(), 0, `${onde}: o editor não põe nem tira`);
    await esperarBolinhas(p3, painel3, 'SABADO', ['LM'], `${onde}, o editor vê as bolinhas`);
    await capturar(p3, `07-so-olha-${nome}`);
    const r = await como(s, EDU)('/producoes/designer-da-arte', { method: 'POST', body: JSON.stringify({ producao: s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id, arte: 'SABADO', designer: 'Lia Moraes', entra: false }) });
    assert.equal(r.status, 403, `${onde}: o servidor recusa o editor`);
    assert.deepEqual(e3, [], `${onde}: sem erros na página (Edu)`);
    await c3.close();
  }
  console.log(`ok (${onde}): o designer do card põe; o editor vê as bolinhas, sem o botão, e o servidor recusa`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const cadastros = criarCadastros(env, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  await s.app.releituraPronta;
  for (const email of [CHEFE, PAULA, LIA, EDU]) await como(s, email)('/eu/tour', { method: 'POST' });
  const papel = s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel");
  papel.run(EDU, 'Edu Lopes', 'editor', new Date().toISOString());
  // a Lia é a designer do card, com o papel de redatora: sem a permissão de atribuir arte
  papel.run(LIA, 'Lia Moraes', 'redator', new Date().toISOString());
  papel.run(PAULA, 'Paula Reis', 'designer', new Date().toISOString());
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const celular of [false, true]) for (const tema of temasDaRodada()) await rodada(navegador, s, { tema, celular });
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
