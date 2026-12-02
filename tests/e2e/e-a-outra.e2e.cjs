// Ponta a ponta do "é a outra" (#387), rodado à parte do vitest: `npm run e2e:e-a-outra`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a Produção
// (fictícia) do "BBB FICTICIO 2/12", com as artes do card ligadas ao roteiro na fila. O texto tem a arte com o endereço
// espalhado ("VEJA EM EXEMPLO.COM/BBB AMANHÃ/HOJE") e também uma arte "HOJE" só dela; o card tem o item "HOJE". A
// pergunta "qual arte é esta?" (#377) oferece também "é a outra": a pergunta sai sem renomear nada, com o desfazer, que
// a traz de volta. Confere, no computador e no celular, no claro e no escuro:
// 1. na lista da revisão (a designer do card);
// 2. no card aberto, nas duas visões: a designer responde; o editor só vê a pergunta.
// Com CAPTURAS=<pasta>, guarda as capturas. Com SO_CAPTURAS=1, não confere nada (as capturas de antes, noutra versão).
//
// Nomes, e-mails, domínios e ids fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:e-a-outra
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:e-a-outra');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_CAPTURAS = !!process.env.SO_CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'BBB FICTICIO 2/12';
const INTEIRO = 'VEJA EM EXEMPLO.COM/BBB HOJE';
const ARTES_DO_CARD = ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'];
const ARTE = [{ id: 'recArteBBB', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Lia Moraes"]', artes: ARTES_DO_CARD.join(' | '), praca: null, filme: null, data_entrada: sp(hoje, '08:10') } }];
const DESIGNERS = [{ id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } }];
const marca = (t, id, grupo = null) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo, obs: '', sugerido: false } }] });
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, marca('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'b1', 'g1'), { type: 'text', text: '/' }, marca('HOJE', 'b2', 'g1')] },
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: E ' }, marca('HOJE', 'b3'), { type: 'text', text: ' TEM PAREDÃO.' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: É O ' }, marca('PAREDAO', 'b4'), { type: 'text', text: '.' }] },
  ],
};
const DUVIDA = [{ texto: INTEIRO, antes: '', opcoes: ['HOJE'], daVersao: true, quem: null, quando: new Date().toISOString() }];
const como = (s, email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });

/** O roteiro na fila, ligado à Produção, e a pergunta do "HOJE" de novo (a rodada de antes a respondeu). */
async function roteiroNovo(s, id) {
  const meta = { claquete: CLAQUETE, titulo: 'BBB', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await como(s, LIA)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: sp(hoje, '08:00'), atualizadoEm: new Date().toISOString() }, nArtes: 4 }) });
  assert.ok(r.ok, `o roteiro: ${r.status}`);
  s.db.prepare("UPDATE producoes SET roteiro_id = ?, artes_mudadas = '[]', artes_em_duvida = ? WHERE claquete = ?").run(id, JSON.stringify(DUVIDA), CLAQUETE);
}

async function abrir(navegador, s, { tema, celular, email, hash }) {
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
  await p.goto(`${s.url}${hash}`);
  return { ctx, p, erros };
}

const capturar = async (p, nome, alvo = null) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  if (alvo) {
    await alvo.scrollIntoViewIfNeeded();
    const b = await alvo.boundingBox();
    const v = p.viewportSize();
    const x = Math.max(0, b.x - 12);
    const y = Math.max(0, b.y - 12);
    await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), clip: { x, y, width: Math.min(v.width - x, b.width + 24), height: Math.min(v.height - y, b.height + 24) } });
  } else await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** A pergunta na lista (a da revisão ou a do card): abre o balão, confere as escolhas, responde "é a outra" e desfaz. */
async function responder(p, lista, onde, nome, prefixo) {
  const item = lista.locator('.cu-fora-item', { hasText: INTEIRO });
  await item.waitFor({ timeout: 30000 });
  await capturar(p, `${prefixo}-pergunta-${nome}`, lista);
  await item.locator('button.escolha-no-balao').click();
  const balao = p.locator('.escolha-no-balao-lista');
  await balao.waitFor({ timeout: 3000 });
  await capturar(p, `${prefixo}-balao-${nome}`);
  if (SO_CAPTURAS) return;
  const escolhas = (await balao.locator('[role="option"], button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  assert.ok(escolhas.some((t) => /^HOJE/.test(t)), `${onde}: a arte do card entre as escolhas (${escolhas.join(' | ')})`);
  assert.equal(escolhas.filter((t) => /é a outra/.test(t)).length, 1, `${onde}: o "é a outra" (${escolhas.join(' | ')})`);
  assert.ok(/é a outra/.test(escolhas[escolhas.length - 1]), `${onde}: o "é a outra" por último`);
  await balao.getByText('é a outra').click();
  await item.waitFor({ state: 'detached', timeout: 5000 });
  const caixinha = p.locator('.desfazer', { hasText: 'é a outra' });
  await caixinha.waitFor({ timeout: 3000 });
  await capturar(p, `${prefixo}-dispensada-${nome}`);
  // nada mudou de nome: o item "HOJE" segue no card
  await lista.locator('li.pa-arte[data-arte="HOJE"]').first().waitFor({ state: 'attached', timeout: 3000 });
  // a releitura não pergunta de novo
  await p.waitForTimeout(1200);
  assert.equal(await lista.locator('.cu-fora-item', { hasText: INTEIRO }).count(), 0, `${onde}: a pergunta não volta sozinha`);
  // o desfazer a traz de volta
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await item.first().waitFor({ timeout: 8000 });
  await p.waitForTimeout(1500);
  assert.equal(await item.count(), 1, `${onde}: a pergunta de volta, uma vez só`);
}

/** 1: a lista da revisão. */
async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `revisão, ${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `roteiro-outra-${nome}`;
  await roteiroNovo(s, id);
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email: LIA, hash: `#/r/${id}` });
  await p.waitForSelector('.texto u.arte[data-id="b3"]', { timeout: 45000 });
  const artes = p.locator('.artes-da-revisao');
  await artes.locator('li.pa-arte').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(600);
  await responder(p, artes, onde, nome, '01-revisao');
  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  if (!SO_CAPTURAS) console.log(`ok (${onde}): "é a outra" dispensa a pergunta e o desfazer a traz de volta`);
}

/** Abre o card de uma claquete nas Produções. */
async function abrirOCard(p, claquete) {
  const c = p.locator('.prod-card', { hasText: claquete }).first();
  await c.waitFor({ timeout: 30000 });
  await c.scrollIntoViewIfNeeded();
  await c.locator('.prod-claquete').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached', timeout: 20000 });
  await p.waitForTimeout(700);
  return painel;
}

/** 2: o card aberto, nas duas visões (designer e editor). */
async function noCard(navegador, s, { tema, celular }) {
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  await roteiroNovo(s, `roteiro-outra-card-${nome}`);
  for (const [visao, email] of [['designer', LIA], ['editor', EDU]]) {
    const onde = `card (${visao}), ${celular ? 'celular' : 'computador'}, ${tema}`;
    const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email, hash: '#/designer/producoes' });
    const painel = await abrirOCard(p, CLAQUETE);
    const secao = painel.locator('.cu-secao[data-secao="artes"]');
    // o editor vê as Artes recolhidas ao lado: abre para a captura
    if (!(await secao.locator('.pa-arte').first().isVisible())) {
      await secao.locator('.cu-secao-cab, .cu-secao-titulo, button').first().click();
      await p.waitForTimeout(600);
    }
    if (visao === 'designer') await responder(p, secao, onde, nome, `02-card-${visao}`);
    else {
      // o editor só vê a pergunta, sem as escolhas
      const item = secao.locator('.cu-fora-item', { hasText: INTEIRO });
      await item.waitFor({ timeout: 30000 });
      await capturar(p, `03-card-${visao}-pergunta-${nome}`, secao);
      await capturar(p, `03-card-${visao}-${nome}`);
      if (!SO_CAPTURAS) assert.equal(await item.locator('button').count(), 0, `${onde}: só para ler`);
    }
    if (visao === 'designer') await capturar(p, `02-card-${visao}-${nome}`);
    assert.deepEqual(erros, [], `${onde}: sem erros na página`);
    await ctx.close();
    if (!SO_CAPTURAS) console.log(`ok (${onde}): ${visao === 'editor' ? 'a pergunta só para ler' : '"é a outra" e o desfazer'}`);
  }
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
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(s, email)('/eu/tour', { method: 'POST' });
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const celular of [false, true])
      for (const tema of ['claro', 'escuro']) {
        await naRevisao(navegador, s, { tema, celular });
        await noCard(navegador, s, { tema, celular });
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
