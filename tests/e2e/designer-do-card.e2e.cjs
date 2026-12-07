// Ponta a ponta do designer do card (#395), rodado à parte do vitest: `npm run e2e:designer-do-card`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a Produção
// (fictícia) do "BBB FICTICIO 2/12", com a designer Lia Moraes no card e o roteiro ligado na fila. A Lia tem o papel
// de redatora: não tem a permissão de atribuir arte, mas é a designer do card, e o designer do card mexe em tudo o que é
// do card. O texto tem "PAREDAO FINAL", e o card pergunta "qual arte é esta?" (a dúvida do #347, entre PAREDAO e
// HOJE). Confere, no computador e no celular, no claro e no escuro:
// 1. na lista da revisão (a designer do card): a pergunta com as escolhas;
// 2. no card aberto, nas duas visões: a designer responde, inclui e apaga arte, sobe o fogo; o editor só vê;
// 3. no card entregue, o "N no texto · M a produzir" fica no title do rótulo "Artes" (#395).
// Com CAPTURAS=<pasta>, guarda as capturas. Com SO_CAPTURAS=1, não confere nada (as capturas de antes, noutra versão).
//
// Nomes, e-mails, domínios e ids fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:designer-do-card
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:designer-do-card');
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
const NOVA = 'PAREDAO FINAL';
const ARTES_DO_CARD = ['HOJE', 'PAREDAO', 'VINHETA'];
const ARTE = [{ id: 'recArteBBB', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Lia Moraes"]', artes: ARTES_DO_CARD.join(' | '), praca: null, filme: null, data_entrada: sp(hoje, '08:10') } }];
const DESIGNERS = [{ id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } }];
const marca = (t, id) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: null, obs: '', sugerido: false } }] });
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, marca('HOJE', 'b1'), { type: 'text', text: ' TEM PROVA.' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: É O ' }, marca(NOVA, 'b2'), { type: 'text', text: '.' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, marca('VINHETA', 'b3')] },
  ],
};
const DUVIDA = [{ texto: NOVA, antes: 'PAREDAO VELHO', opcoes: ['PAREDAO', 'HOJE'], quem: null, quando: new Date().toISOString() }];
const como = (s, email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });

/** O roteiro na fila, ligado à Produção, com as artes do card e a pergunta de novo (a rodada de antes a respondeu). */
async function roteiroNovo(s, id) {
  const meta = { claquete: CLAQUETE, titulo: 'BBB', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await como(s, CHEFE)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: sp(hoje, '08:00'), atualizadoEm: new Date().toISOString() }, nArtes: 3 }) });
  assert.ok(r.ok, `o roteiro: ${r.status}`);
  s.db.prepare("UPDATE producoes SET roteiro_id = ?, etapa = 'produzindo', artes = ?, artes_renomeadas = '{}', artes_novas = '[]', artes_apagadas = '[]', artes_mudadas = '[]', fora_do_texto = '[]', texto_visto = NULL, artes_em_duvida = ? WHERE claquete = ?").run(id, JSON.stringify(ARTES_DO_CARD), JSON.stringify(DUVIDA), CLAQUETE);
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

/** A pergunta na lista (a da revisão ou a do card): abre o balão, confere as escolhas e responde PAREDAO. */
async function responder(p, lista, onde, nome, prefixo, { responde = true } = {}) {
  const item = lista.locator('.cu-fora-item', { hasText: NOVA });
  await item.waitFor({ timeout: 30000 });
  await capturar(p, `${prefixo}-pergunta-${nome}`, lista);
  if (SO_CAPTURAS && !(await item.locator('button.escolha-no-balao').count())) return;
  await item.locator('button.escolha-no-balao').click();
  const balao = p.locator('.escolha-no-balao-lista');
  await balao.waitFor({ timeout: 3000 });
  await capturar(p, `${prefixo}-balao-${nome}`);
  if (SO_CAPTURAS) return;
  const escolhas = (await balao.locator('[role="option"], button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  assert.deepEqual(escolhas.filter((t) => /^(PAREDAO|HOJE)/.test(t)).map((t) => t.split(/\s/)[0]), ['PAREDAO', 'HOJE'], `${onde}: as escolhas (${escolhas.join(' | ')})`);
  assert.equal(escolhas.filter((t) => /é a outra/.test(t)).length, 0, `${onde}: sem o "é a outra"`);
  if (!responde) return void (await p.keyboard.press('Escape'));
  await balao.getByText('PAREDAO', { exact: true }).click();
  await item.waitFor({ state: 'detached', timeout: 8000 });
  await lista.locator(`li.pa-arte[data-arte="${NOVA}"]`).first().waitFor({ state: 'attached', timeout: 8000 });
}

/** 1: a lista da revisão (a designer do card, sem a permissão de atribuir arte). */
async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `revisão, ${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `roteiro-dc-${nome}`;
  await roteiroNovo(s, id);
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email: LIA, hash: `#/r/${id}` });
  await p.waitForSelector('.texto u.arte[data-id="b2"]', { timeout: 45000 });
  const artes = p.locator('.artes-da-revisao');
  await artes.locator('li.pa-arte').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(600);
  await responder(p, artes, onde, nome, '01-revisao-designer', { responde: false });
  if (!SO_CAPTURAS) assert.ok((await artes.locator('.pa-nova-arte').count()) >= 1, `${onde}: o "+ arte" para a designer do card`);
  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  if (!SO_CAPTURAS) console.log(`ok (${onde}): a designer do card vê a pergunta com as escolhas e o "+ arte"`);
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
  for (const [visao, email] of [['designer', LIA], ['editor', EDU]]) {
    // a pergunta de novo para cada visão (a designer a responde)
    await roteiroNovo(s, `roteiro-dc-card-${visao}-${nome}`);
    const onde = `card (${visao}), ${celular ? 'celular' : 'computador'}, ${tema}`;
    const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email, hash: '#/designer/producoes' });
    const painel = await abrirOCard(p, CLAQUETE);
    const secao = painel.locator('.cu-secao[data-secao="artes"]');
    // o editor vê as Artes recolhidas ao lado: abre para a captura
    if (!(await secao.locator('.pa-arte').first().isVisible())) {
      await secao.locator('.cu-rotulo button').first().click();
      await p.waitForTimeout(600);
    }
    if (visao === 'designer') {
      await capturar(p, `02-card-${visao}-${nome}`);
      if (!SO_CAPTURAS) {
        assert.ok((await secao.locator('.pa-nova-arte').count()) >= 1, `${onde}: o "+ arte"`);
        assert.ok((await secao.locator('button.tirar-arte').count()) >= 1, `${onde}: o apagar da arte`);
      }
      await responder(p, secao, onde, nome, `02-card-${visao}`);
      if (!SO_CAPTURAS) {
        // incluir e apagar uma arte, sem a permissão de atribuir arte
        await secao.locator('.pa-nova-arte').first().click();
        const campo = secao.locator('.pa-nova-arte-campo input, input.pa-nova-arte-campo').first();
        await campo.fill('SELO');
        await campo.press('Enter');
        await secao.locator('li.pa-arte[data-arte="SELO"]').waitFor({ timeout: 8000 });
        // #501: no toque, o lápis fica no lugar da lixeira, e a lixeira vai para dentro da edição
        const selo = secao.locator('li.pa-arte[data-arte="SELO"]');
        if (await selo.locator('.lapis-da-arte').count()) await selo.locator('.lapis-da-arte').click();
        await selo.locator('button.tirar-arte[aria-label^="Apagar"]').click();
        await secao.locator('li.pa-arte[data-arte="SELO"]').waitFor({ state: 'detached', timeout: 8000 });
        assert.equal(await p.locator('.pa-falha, [role="alert"]').filter({ hasText: /permissão|atribui/ }).count(), 0, `${onde}: nenhuma recusa`);
      }
      await capturar(p, `02-card-${visao}-respondida-${nome}`, secao);
    } else {
      // o editor só vê a pergunta, sem as escolhas, e nada de incluir ou apagar
      const item = secao.locator('.cu-fora-item', { hasText: NOVA });
      await item.waitFor({ timeout: 30000 });
      await capturar(p, `03-card-${visao}-pergunta-${nome}`, secao);
      await capturar(p, `03-card-${visao}-${nome}`);
      if (!SO_CAPTURAS) {
        assert.equal(await item.locator('button').count(), 0, `${onde}: só para ler`);
        // #459: as Alterações ficam dentro do Design, e o "+ alteração" delas continua do editor
        assert.equal(await secao.evaluate((e) => [...e.querySelectorAll('.pa-nova-arte, button.tirar-arte')].filter((b) => !b.closest('.cu-sub-alteracoes')).length), 0, `${onde}: sem incluir nem apagar`);
      }
    }
    assert.deepEqual(erros, [], `${onde}: sem erros na página`);
    await ctx.close();
    if (!SO_CAPTURAS) console.log(`ok (${onde}): ${visao === 'editor' ? 'só para ler' : 'responde, inclui e apaga'}`);
  }
}

/** 3: o card entregue: o title do texto no rótulo "Artes". */
async function entregue(navegador, s, { tema, celular }) {
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  await roteiroNovo(s, `roteiro-dc-entregue-${nome}`);
  s.db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ?, artes_em_duvida = '[]' WHERE claquete = ?").run(new Date().toISOString(), CLAQUETE);
  const onde = `card entregue, ${celular ? 'celular' : 'computador'}, ${tema}`;
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email: LIA, hash: '#/designer/producoes' });
  const painel = await abrirOCard(p, CLAQUETE);
  const rotulo = painel.locator('#cu-rotulo-artes');
  await capturar(p, `04-entregue-designer-${nome}`, painel.locator('.cu-secao[data-secao="artes"]'));
  if (!SO_CAPTURAS) {
    assert.match((await rotulo.getAttribute('data-dica')) ?? '', /^\d+ no texto · /, `${onde}: o title no rótulo`);
    assert.equal(await painel.locator('.cu-secao[data-secao="artes"] .cu-contas').count(), 0, `${onde}: sem o contador`);
  }
  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  if (!SO_CAPTURAS) console.log(`ok (${onde}): o "N no texto" no title do rótulo Artes`);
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
  for (const email of [CHEFE, LIA, EDU]) await como(s, email)('/eu/tour', { method: 'POST' });
  const papel = s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel");
  papel.run(EDU, 'Edu Lopes', 'editor', new Date().toISOString());
  // a Lia é a designer do card, com o papel de redatora: sem a permissão de atribuir arte
  papel.run(LIA, 'Lia Moraes', 'redator', new Date().toISOString());
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const celular of [false, true])
      for (const tema of ['claro', 'escuro']) {
        await naRevisao(navegador, s, { tema, celular });
        await noCard(navegador, s, { tema, celular });
        await entregue(navegador, s, { tema, celular });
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
