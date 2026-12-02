// Ponta a ponta do apagar no card aberto e da marca "fora do Trello" (#297), rodado à parte do vitest:
// `npm run e2e:apagar-do-card`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// a produção da arte e a pauta de hoje, fictícias.
// - A Dora (Designer do SP) abre o Show: o Apagar no fim do card (só o ícone, discreto); o clique troca o pé pela
//   confirmação, com "também no Trello" desligado. Apagar fecha o card, o Show sai da coluna e da contagem na hora, e a
//   caixinha do desfazer (60 s) o devolve igual. De novo, com o Trello ligado: nada sai do Trello até o prazo passar;
//   passado, o card sai do Trello e a cópia vai para o Registro das Duplicadas, e o Show não volta ao recarregar.
// - A Novela foi apagada direto no Trello: abrir o card mostra o mesmo botão do Trello, desativado (sem link, sem texto à
//   vista), com "Fora do Trello" só no title e no aria-label; não há etiqueta. O Apagar não oferece o Trello.
// - A Carla (Editor do SP) abre os mesmos cards pela edição: sem o Apagar (não mexe nos cards da arte).
// - Capturas da designer e do editor (o card com o Apagar e a confirmação, o card fora do Trello), no computador e no
//   celular, no claro e no escuro, e a designer e o editor lado a lado. Nada de unha nem de ✓ verde, nada vaza.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:apagar-do-card
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Com ANTES=1, só as capturas do card (para comparar com o código
// de antes, sem conferir nada).
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:apagar-do-card');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const CARLA = 'carla.duarte@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const ANTES = !!process.env.ANTES;
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const SHOW = `Show da Tarde ${diaMes(mais(hoje, 2))} SP`;
const NOVELA = `Novela Sinfonia ${diaMes(mais(hoje, 2))} SP`;

const EDITORES = { Carla: { id: 'recEdCarla', title: 'Carla Duarte' } };
const naPauta = (id, claquete) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor: EDITORES.Carla, data: sp(hoje, '00:00'), expediente_inicio: sp(hoje, '06:00'), expediente_fim: sp(hoje, '15:00'), anotacao: null, alterado_em: sp(hoje, '05:00') } });
const PAUTA = [naPauta('recPtShow', SHOW), naPauta('recPtNovela', NOVELA)];
const arte = (id, n, claquete) => ({ id, fields: { card_ID: card(n), claquete, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: null, artes: 'VINHETA | HOJE', praca: 'SP', filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } });
const ARTE = [arte('recArShow', 1, SHOW), arte('recArNovela', 2, NOVELA)];

async function entrar(navegador, url, email, hash, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  await p.locator('.prod-bloco').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(700);
  await abrirOSP(p);
  return { ctx, p, erros };
}
/** O SP pode começar recolhido (no máximo 3 praças abertas): abre. */
async function abrirOSP(p) {
  const recolhido = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
  if (await recolhido.count()) {
    await recolhido.click();
    await p.waitForTimeout(700);
  }
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const naColuna = (p, coluna) => p.evaluate((coluna) => [...document.querySelectorAll(`.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="${coluna}"] .vaga-y:not(.saindo) .prod-claquete-texto`)].map((e) => e.textContent.trim()), coluna);
const cardDe = (p, texto) => p.locator('.vaga-y:not(.saindo) .prod-card', { has: p.locator('.prod-claquete-texto', { hasText: texto }) }).first();
async function abrirCard(p, texto) {
  await cardDe(p, texto).click();
  const dialogo = p.getByRole('dialog');
  await dialogo.locator('.cu-colunas').waitFor();
  await p.waitForTimeout(500);
  return dialogo;
}
async function fecharCard(p) {
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
}
async function coerente(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de ✓ verde`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.prod-pagina *, .card-aberto *')].filter((e) => {
      const c = getComputedStyle(e);
      return (parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
    }).map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
  // o pé do card: nada passa da borda do painel
  const vaza = await p.evaluate(() => {
    const painel = document.querySelector('.card-aberto');
    if (!painel) return [];
    const r = painel.getBoundingClientRect();
    return [...painel.querySelectorAll('.cu-pe *')].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && (b.right > r.right + 1 || b.left < r.left - 1);
    }).map((e) => e.className);
  });
  assert.deepEqual(vaza, [], `${onde}: nada vaza do pé`);
}

/** As capturas: a designer e o editor, o mesmo card, no computador e no celular, no claro e no escuro. */
async function asCapturas(navegador, url) {
  for (const [onde, opcoes] of [['computador', {}], ['celular', devices['iPhone 13']]])
    for (const tema of ['light', 'dark']) {
      const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      for (const [quem, email, hash] of [['designer', DORA, '#/designer/producoes'], ['editor', CARLA, '#/editor/producoes']]) {
        if (ANTES && (quem === 'editor' || nome !== 'computador-claro')) continue;
        const { ctx, p, erros } = await entrar(navegador, url, email, hash, { ...opcoes, colorScheme: tema });
        const show = await abrirCard(p, 'Show da Tarde');
        if (!ANTES) {
          await coerente(p, `${quem} ${nome}, o card`);
          assert.equal(await show.locator('.cu-apagar').count(), quem === 'designer' ? 1 : 0, `${quem}: o Apagar só para quem mexe nos cards da praça`);
        }
        await capturar(p, `${quem}-${nome}-card`);
        if (quem === 'designer' && !ANTES) {
          await show.locator('.cu-apagar').click();
          const confirma = show.locator('.cu-apagar-confirma');
          await confirma.waitFor();
          assert.equal(await confirma.getByRole('switch', { name: /também no Trello/ }).getAttribute('aria-checked'), 'false', 'o Trello desligado de início');
          await coerente(p, `${quem} ${nome}, a confirmação`);
          await capturar(p, `${quem}-${nome}-confirmacao`);
          await confirma.getByRole('button', { name: 'Cancelar' }).click();
          await show.locator('.cu-apagar').waitFor();
        }
        await fecharCard(p);
        const novela = await abrirCard(p, 'Novela Sinfonia');
        if (!ANTES && quem === 'designer') {
          const trello = novela.locator('.cu-pe .botao-do-trello');
          await trello.waitFor();
          assert.equal(await trello.count(), 1, 'o mesmo botão do Trello');
          assert.equal(await trello.evaluate((b) => b.tagName), 'BUTTON', 'sem link para o Trello');
          assert.ok(await trello.isDisabled(), 'o botão desativado');
          assert.equal(await trello.getAttribute('title'), 'Fora do Trello', '"Fora do Trello" no title');
          assert.equal(await trello.getAttribute('aria-label'), 'Fora do Trello', '"Fora do Trello" no aria-label');
          assert.equal(await trello.locator('.botao-que-se-expande-texto').evaluate((e) => Number(getComputedStyle(e).opacity)), 0, 'sem texto à vista (nem no toque)');
          assert.equal(await novela.locator('.cu-pe .cu-conversa-novos').count(), 0, 'sem etiqueta');
          const paginas = navegador.contexts().flatMap((c) => c.pages()).length;
          await trello.click({ force: true });
          await p.waitForTimeout(300);
          assert.equal(navegador.contexts().flatMap((c) => c.pages()).length, paginas, 'clicar não abre nada');
          assert.equal(await p.locator('.card-aberto-camada').count(), 1, 'clicar não fecha o card');
          await coerente(p, `${quem} ${nome}, fora do Trello`);
        }
        await capturar(p, `${quem}-${nome}-fora-do-trello`);
        if (!ANTES && quem === 'designer') {
          await novela.locator('.cu-apagar').click();
          await novela.locator('.cu-apagar-confirma').waitFor();
          assert.equal(await novela.getByRole('switch').count(), 0, 'fora do Trello, o Apagar não oferece o Trello');
          await capturar(p, `${quem}-${nome}-fora-do-trello-confirmacao`);
          await novela.getByRole('button', { name: 'Cancelar' }).click();
        }
        await fecharCard(p);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    }
  console.log('ok: as capturas da designer e do editor, no computador e no celular, no claro e no escuro');
}

/** O apagar de verdade: só no PROMeiro com o desfazer, e com o Trello depois do prazo. */
async function oApagar(navegador, s, trello) {
  const { ctx, p, erros } = await entrar(navegador, s.url, DORA, '#/designer/producoes');
  const contagem = () => p.locator('.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="entrada"]').first().innerText();
  assert.deepEqual((await naColuna(p, 'entrada')).sort(), [NOVELA, SHOW].sort());
  const antes = await contagem();
  // só no PROMeiro: sai na hora, com a caixinha; o desfazer devolve igual
  let dialogo = await abrirCard(p, 'Show da Tarde');
  await dialogo.locator('.cu-apagar').click();
  await dialogo.locator('.cu-apagar-sim').click();
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
  await p.locator('.desfazer', { hasText: 'Apagou' }).waitFor();
  await p.waitForFunction((t) => ![...document.querySelectorAll('.prod-coluna .vaga-y:not(.saindo) .prod-claquete-texto')].some((e) => e.textContent.includes(t)), 'Show da Tarde');
  assert.deepEqual(await naColuna(p, 'entrada'), [NOVELA]);
  assert.notEqual(await contagem(), antes, 'a contagem acompanha');
  await capturar(p, 'designer-computador-claro-apagado');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForFunction((t) => [...document.querySelectorAll('.prod-coluna .vaga-y:not(.saindo) .prod-claquete-texto')].some((e) => e.textContent.includes(t)), 'Show da Tarde');
  await p.waitForTimeout(600);
  assert.equal(await contagem(), antes, 'o desfazer devolve igual');
  assert.deepEqual(trello.apagados, [], 'nada sai do Trello');

  // com o Trello: só depois do prazo, pelo Apagar das Duplicadas (a cópia no Registro)
  dialogo = await abrirCard(p, 'Show da Tarde');
  await dialogo.locator('.cu-apagar').click();
  await dialogo.getByRole('switch', { name: /também no Trello/ }).click();
  assert.equal(await dialogo.getByRole('switch').getAttribute('aria-checked'), 'true');
  await dialogo.locator('.cu-apagar-sim').click();
  await p.locator('.desfazer', { hasText: 'no Trello' }).waitFor();
  assert.deepEqual(trello.apagados, [], 'o Trello espera o desfazer');
  const id = s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(1)).id;
  assert.equal((await s.app.apagarNoTrelloAgora(id)).ok, true);
  assert.deepEqual(trello.apagados, [card(1)]);
  const registro = await (await fetch(`${s.api}/duplicadas/registro`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
  assert.equal(registro.registro[0].card, card(1));
  assert.equal(registro.registro[0].estado, 'feito');
  await p.locator('.desfazer').getByRole('button', { name: 'Fechar' }).click();
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  await p.waitForTimeout(700);
  await abrirOSP(p);
  assert.deepEqual(await naColuna(p, 'entrada'), [NOVELA], 'o apagado não volta');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: apagar só no PROMeiro (com o desfazer) e no Trello depois do prazo, com a cópia no Registro');
}

/** A designer e o editor lado a lado (o mesmo card, no computador claro). */
async function ladoALado(navegador) {
  if (!CAPTURAS || ANTES) return;
  const img = (n) => `data:image/png;base64,${readFileSync(join(CAPTURAS, `${n}.png`)).toString('base64')}`;
  const p = await navegador.newPage({ viewport: { width: 2900, height: 960 } });
  for (const [qual, a, b] of [
    ['card', 'designer-computador-claro-confirmacao', 'editor-computador-claro-card'],
    ['fora-do-trello', 'designer-computador-claro-fora-do-trello', 'editor-computador-claro-fora-do-trello'],
  ]) {
    await p.setContent(`<body style="margin:0;display:flex;gap:20px;padding:20px;background:#ddd;font:600 22px sans-serif"><figure style="margin:0"><figcaption>designer</figcaption><img src="${img(a)}" style="width:1430px"></figure><figure style="margin:0"><figcaption>editor</figcaption><img src="${img(b)}" style="width:1430px"></figure></body>`);
    await p.screenshot({ path: join(CAPTURAS, `lado-a-lado-${qual}-computador-claro.png`), fullPage: true });
  }
  await p.close();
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
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, designer_ID: 'membroDora', status: 'ativo' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: o Show no quadro; a Novela apagada direto no Trello (404); o DELETE do card fica anotado
  const estado = { apagados: [], noQuadro: new Set([card(1)]) };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCard = /^\/1\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(caminho);
    if (doCard && metodo === 'DELETE') {
      estado.apagados.push(doCard[1]);
      estado.noQuadro.delete(doCard[1]);
      return Response.json({});
    }
    if (doCard && metodo === 'GET') {
      if (!estado.noQuadro.has(doCard[1])) return new Response('The requested resource was not found.', { status: 404 });
      const listas = [{ id: `lista-${doCard[1]}`, name: 'ARTES PRODUZIDAS', checkItems: [] }];
      return Response.json(doCard[2] ? listas : { id: doCard[1], closed: false, checklists: listas });
    }
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(caminho) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros, env });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  // os papéis e a praça (#203): a Dora é Designer do SP; a Carla, Editora do SP
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[DORA, 'Dora Lima', 'designer'], [CARLA, 'Carla Duarte', 'editor']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const email of [CHEFE, DORA, CARLA]) await como(email)('/eu/tour', { method: 'POST' });

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    await asCapturas(navegador, s.url);
    if (!ANTES) {
      await ladoALado(navegador);
      await oApagar(navegador, s, estado);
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
