// Ponta a ponta dos blocos do Editor no Hoje (#272), rodado à parte do vitest: `PARTE=editor npm run e2e:hoje` (a parte `editor` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable de mentira e
// pessoas fictícias. O Téo (Editor) tem, hoje, o dia publicado no PROMeiro (a virada ligada: a ilha AVID 3, das 14h às
// 22h, e o recado do dia) com a Cozinha (a arte pronta) e o Show; amanhã, o Rio Verão (da pauta do Teable). O Jogo
// Final não está na pauta, mas tem o nome do Téo no card (o editor do Roteiro ligado), como o Show.
// Confere, no navegador:
// 1. o Téo abre o PROMeiro e cai no Hoje, no arranjo em colunas: o Recado do dia, a Minha pauta (o turno e o AVID na cabeça; a Cozinha com
//    "Arte OK" e o copiar do output, de onde a edição pega as artes para importar, o Show com "Produzindo") e os Próximos dias (o Rio Verão, "na pauta amanhã");
//    sem o resumo na cabeça;
// 2. o nome dele gravado no card: o Jogo entra na Minha pauta e o Show (na pauta e com o nome dele) continua uma vez só;
// 3. o card sem pauta: a Rita, editora sem pauta hoje, vê só o card com o nome dela;
// 4. copiar o output leva a pasta de output da atração (de onde a edição pega as artes para importar);
// 5. o clique no item abre o card aberto universal, no ponto de vista do editor (o "Entregar" da edição);
// 6. a busca na lupa do topo filtra os blocos;
// 7. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, barra sobre canto arredondado, nada
//    sai do bloco) e nada vaza, no Clássico claro; o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, nenhuma estica,
//    os cartões de grupo, nada rola para o lado); os 5 estilos, no claro e
//    no escuro, rodam na volta do `e2e:temas` no modo visual (`estilos.cjs`).
//
// Nomes, e-mails e caminhos fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=editor npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): só com a pauta, com o card sem pauta e com os dois sem repetir,
// no computador e no celular, claro e escuro, e uma por estilo no computador claro. Com SO=antes, só as capturas da tela
// como ela está (para o antes e depois de outra versão do código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { itensDoMenuDoCard, letraAMao, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { temasDaRodada } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOArranjo, conferirOsAlinhos, pilhasDoArranjo } = require('./arranjo.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=editor npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const TEO = 'teo.barreto@exemplo.com';
const RITA = 'rita.campos@exemplo.com';

const { hoje, aoMeioDia } = require('../dia.cjs');
// o servidor do teste roda neste processo: de madrugada, o dia da pauta dele também é o de hoje
require('../meio-dia.cjs');
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dm = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const ha = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
const amanha = mais(hoje, 1);

const COZINHA = `Cozinha de Vó ${dm(hoje)} SP`;
const SHOW = `Show da Tarde ${dm(hoje)} SP`;
const JOGO = `Jogo Final ${dm(hoje)} SP`;
const RIO = `Rio Verão ${dm(amanha)} SP`;
const NOVELA = `Novela Sinfonia ${dm(hoje)} SP`;
const RECADO = 'Reunião de pauta às 17h na ilha 2';

const EDITORES = { teo: { id: 'recEdTeo', title: 'Téo Barreto' }, bruno: { id: 'recEdBruno', title: 'Bruno Regis' } };
const naPauta = (id, claquete, editor, dia) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '06:00'), expediente_fim: sp(dia, '15:00'), anotacao: null, alterado_em: sp(dia, '05:00') } });
const arte = (id, claquete, extra = {}) => ({ id, fields: { card_ID: '', claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'VINHETA | HOJE', praca: null, filme: null, data_entrada: ha(2), ...extra } });
const ARTE = [arte('recArCozinha', COZINHA, { status: '["ENTREGUE"]', entregue: true }), arte('recArShow', SHOW), arte('recArJogo', JOGO, { designers: '["Lia Moraes"]' }), arte('recArRio', RIO, { status: '[]', designers: null }), arte('recArNovela', NOVELA)];
const SAIDA = '\\\\arte-ficticia\\PROMO\\OUTPUT\\COZINHA DE VO';
const ATRACOES = [{ id: 'recAtr1', fields: { atracao: 'Cozinha de Vó', categoria: 'Variedades', output_win: SAIDA } }];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    // amanhã vem da pauta do Teable; hoje, do dia publicado no PROMeiro (a virada ligada)
    EDICAO_producao: [naPauta('recPtRio', RIO, EDITORES.teo, amanha)],
    ARTE_producao: ARTE,
    atracoes: ATRACOES,
    editores: [
      { id: 'recEdTeo', fields: { editor: 'Téo Barreto', email: TEO } },
      { id: 'recEdBruno', fields: { editor: 'Bruno Regis', email: 'bruno.regis@exemplo.com' } },
      { id: 'recEdRita', fields: { editor: 'Rita Campos', email: RITA } },
    ],
    KEY_editores: [],
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', atracoes: 'atracoes_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, PAUTA_NO_TEABLE: 'sim', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  const em = new Date().toISOString();
  for (const [email, nome] of [[TEO, 'Téo Barreto'], [RITA, 'Rita Campos']]) s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', 'editor', 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(email, nome, em);
  for (const email of [CHEFE, TEO, RITA]) await como(email)('/eu/tour', { method: 'POST' });
  // a atração da Cozinha, ligada no card (o vocabulário do Teable de mentira não tem as keys): o output sai dela
  s.db.prepare('UPDATE producoes SET atracao = ? WHERE claquete = ?').run('Cozinha de Vó', COZINHA);
  // o dia de hoje publicado pela coordenação, gravado no Teable (a virada): a ilha AVID 3, o turno e o recado
  s.db.prepare("INSERT INTO ilhas (id, tipo, numero, nome, por, em) VALUES ('ilha-avid-3', 'AVID', '3', '', ?, ?)").run(CHEFE, em);
  const posicoes = [
    { id: 'pos-teo', turno: 'tarde', editor: 'Téo Barreto', ilha: 'ilha-avid-3', horario: '14h às 22h', demandas: [{ id: 'd-cozinha', texto: COZINHA }, { id: 'd-show', texto: SHOW }] },
    { id: 'pos-bruno', turno: 'manha', editor: 'Bruno Regis', ilha: '', horario: '6h às 15h', demandas: [{ id: 'd-novela', texto: NOVELA }] },
  ];
  const put = await como(CHEFE)(`/montar-pauta?dia=${hoje}`, { method: 'PUT', body: JSON.stringify({ posicoes, recado: RECADO }) });
  assert.equal(put.status, 200, `o dia montado: ${await put.text()}`);
  assert.equal((await como(CHEFE)(`/montar-pauta/publicar?dia=${hoje}`, { method: 'POST', body: '{}' })).status, 200, 'o dia publicado');
  s.db.prepare('INSERT INTO pauta_no_teable_dias (dia, em, erro) VALUES (?, ?, NULL) ON CONFLICT (dia) DO UPDATE SET em = excluded.em, erro = NULL').run(hoje, em);
  return { s, como };
}

/** O nome do editor gravado no card: o Roteiro ligado, com o editor na meta. */
function gravarOEditor(db, editor, claquetes) {
  const agora = new Date().toISOString();
  const id = `rot-${editor.split(' ')[0].normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}`;
  db.prepare("INSERT INTO roteiros (id, meta, doc, revisao, criado_em, atualizado_em, dono_email, dono_nome, publico) VALUES (?, ?, '{}', 1, ?, ?, 'redacao@exemplo.com', 'Redação', 1) ON CONFLICT (id) DO NOTHING").run(id, JSON.stringify({ editor }), agora, agora);
  for (const c of claquetes) db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(id, c);
}

async function abrir(b, s, email, { celular = false, modo = 'claro', largura = celular ? 390 : 1440 } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(s.url).origin }).catch(() => {});
  // o dia da pauta vira às 6h: de madrugada, o que o teste publicou para hoje ainda não é o dia que o Hoje mostra
  await aoMeioDia(ctx);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
  if (!SO_ANTES) await p.locator('.hoje-grupo[data-bloco="pauta"]').waitFor({ timeout: 15000 });
  await p.waitForTimeout(900);
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await quieta(p);
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
}
const claquetes = (p, bloco) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .prod-card`).evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
const item = (p, bloco, inicio) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .vaga-y:not(.saindo) .prod-card`, { has: p.locator('.prod-claquete', { hasText: inicio }) }).first();
async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.hoje-pagina *');
  await conferirOsAlinhos(p, onde);
  const regras = [
    { onde: 'a mesa', filhos: '.hoje-arranjo' },
    { onde: 'o bloco', itens: '.prod-card', bloco: '.hoje-grupo:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** As capturas de uma pessoa no computador e no celular, claro e escuro. */
async function capturasDe(b, s, email, nome) {
  for (const celular of [false, true])
    for (const modo of temasDaRodada()) {
      const { ctx, p, erros } = await abrir(b, s, email, { celular, modo });
      if (!SO_ANTES) await coerente(p, `${nome} no ${celular ? 'celular' : 'computador'} ${modo}`);
      await capturar(p, `${nome}-${celular ? 'celular' : 'computador'}-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
}

/** Os estilos do Hoje do Téo: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: TEO,
    abrir: (modo) => abrir(b, s, TEO, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje do editor no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-editor-os-dois-computador-claro-${estilo}`);
    },
  });

async function rodar({ soOsEstilos = false } = {}) {
  const { s, como } = await montar();
  const b = await chromium.launch();
  try {
    if (soOsEstilos) {
      gravarOEditor(s.db, 'Téo Barreto', [SHOW, JOGO]);
      gravarOEditor(s.db, 'Rita Campos', [NOVELA]);
      await estilos(b, s, como, true);
      return;
    }
    if (SO_ANTES) {
      gravarOEditor(s.db, 'Téo Barreto', [SHOW, JOGO]);
      gravarOEditor(s.db, 'Rita Campos', [NOVELA]);
      await capturasDe(b, s, TEO, 'hoje-editor-os-dois');
      await capturasDe(b, s, RITA, 'hoje-editor-card-sem-pauta');
      console.log('ok: as capturas de antes em', CAPTURAS);
      return;
    }
    /* ---------- 1. só a pauta ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, TEO);
      assert.equal(await p.locator('.caminhos-do-topo > a[aria-current="page"]').getAttribute('aria-label'), 'Hoje');
      // o arranjo em colunas (hoje-colunas): o Recado e a Minha pauta na primeira, os Próximos dias na segunda
      assert.deepEqual(await pilhasDoArranjo(p), { demandas: ['recado', 'pauta'], chegou: ['proximos'], lado: [] });
      assert.match(await p.locator('.pauta-recado').innerText(), new RegExp(`RECADO DO DIA · HOJE\\s+${RECADO}\\s+da coordenação`, 'i'));
      const cabeca = p.locator('.hoje-grupo[data-bloco="pauta"] .hoje-bloco-cabeca');
      assert.match(await cabeca.innerText(), /Minha pauta\s+14h–22h · AVID 3\s+2/);
      assert.deepEqual(await claquetes(p, 'pauta'), [COZINHA, SHOW]);
      assert.deepEqual(await claquetes(p, 'proximos'), [RIO]);
      assert.match(await item(p, 'pauta', 'Cozinha').innerText(), /Arte OK/);
      assert.match(await item(p, 'pauta', 'Show').innerText(), /Produzindo/);
      assert.equal(await item(p, 'pauta', 'Cozinha').locator('.prod-atracao').count(), 0, 'a atração que a claquete já diz não se repete');
      assert.match(await item(p, 'proximos', 'Rio').innerText(), /Entrada.*na pauta amanhã/s);
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem o resumo da cabeça (hoje-colunas)');
      ok('o Recado do dia, a Minha pauta (o turno, o AVID, "Arte OK" e "Produzindo") e os Próximos dias, sem o resumo');
      // a arte pronta com o copiar do output; a que não está pronta, sem
      assert.equal(await item(p, 'pauta', 'Show').getByRole('button', { name: 'Copiar o output' }).count(), 0);
      await item(p, 'pauta', 'Cozinha').getByRole('button', { name: 'Copiar o output' }).click();
      const copiado = await p.evaluate(() => navigator.clipboard.readText());
      assert.equal(copiado, SAIDA, `o output: ${copiado}`);
      ok(`a arte pronta com o copiar do output (${copiado})`);
      await coerente(p, 'só a pauta');
      await capturar(p, 'hoje-editor-com-pauta-computador-claro');
      // o copiar no sistema de quem vê: o ajuste gravado em /Volumes sai como caminho de rede no Windows, e o do cadastro
      // sai em /Volumes no Mac
      const noSistema = async (sistema, ajuste) => {
        s.db.prepare('UPDATE producoes SET caminhos_a_mao = ? WHERE claquete = ?').run(ajuste, COZINHA);
        await p.goto(`${s.url}?sistema=${sistema}#/`);
        await item(p, 'pauta', 'Cozinha').getByRole('button', { name: 'Copiar o output' }).click();
        return p.evaluate(() => navigator.clipboard.readText());
      };
      assert.equal(await noSistema('win', JSON.stringify({ saida: '/Volumes/PROMO/À MÃO' })), '\\\\arte-ficticia\\PROMO\\À MÃO');
      assert.equal(await noSistema('mac', null), '/Volumes/PROMO/OUTPUT/COZINHA DE VO');
      ok('o copiar do output no sistema de quem vê, no Windows e no Mac');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    if (CAPTURAS) await capturasDe(b, s, TEO, 'hoje-editor-com-pauta');

    /* ---------- 2. o nome dele gravado no card: a união sem repetir ---------- */
    gravarOEditor(s.db, 'Téo Barreto', [SHOW, JOGO]);
    {
      const { ctx, p, erros } = await abrir(b, s, TEO);
      assert.deepEqual(await claquetes(p, 'pauta'), [COZINHA, SHOW, JOGO]);
      assert.equal((await claquetes(p, 'pauta')).filter((c) => c === SHOW).length, 1, 'o Show, na pauta e com o nome dele, uma vez só');
      assert.deepEqual(await claquetes(p, 'proximos'), [RIO]);
      ok('o Jogo (só com o nome dele no card) entra na Minha pauta, e o Show continua uma vez só');
      // a lupa do topo filtra os blocos
      await p.keyboard.press('/');
      await p.keyboard.type('jogo');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="pauta"] .vaga-y:not(.saindo) .prod-card').length === 1);
      await quieta(p);
      assert.deepEqual(await claquetes(p, 'pauta'), [JOGO]);
      assert.deepEqual(await claquetes(p, 'proximos'), [], 'nada nos próximos dias com o termo');
      await capturar(p, 'hoje-editor-busca-computador-claro');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="pauta"] .vaga-y:not(.saindo) .prod-card').length === 3);
      ok('a busca na lupa do topo filtra os blocos do Editor');
      // o clique abre o card aberto universal, no ponto de vista do editor (o "Entregar" da edição)
      await item(p, 'pauta', 'Show').locator('.prod-claquete').click();
      const card = p.getByRole('dialog');
      await card.locator('.cu-corpo-do-card').waitFor();
      await card.locator('.cu-entregar-edicao').waitFor();
      assert.ok(!(await itensDoMenuDoCard(card)).some((i) => /Trello/.test(i.nome)), 'o editor não vê o Trello');
      await coerente(p, 'o card aberto do editor');
      await capturar(p, 'hoje-editor-card-aberto-computador-claro');
      if (CAPTURAS) {
        const cel = await abrir(b, s, TEO, { celular: true });
        await item(cel.p, 'pauta', 'Show').locator('.prod-claquete').click();
        await cel.p.getByRole('dialog').locator('.cu-corpo-do-card').waitFor();
        await capturar(cel.p, 'hoje-editor-card-aberto-celular-claro');
        await cel.ctx.close();
      }
      await p.keyboard.press('Escape');
      await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
      ok('o clique no item abre o card aberto universal, com o "Entregar" da edição');
      // entregue no card, a claquete diz "editada" na Minha pauta, como na Pauta
      assert.equal(await item(p, 'pauta', 'Cozinha').locator('.pauta-reaparicao').count(), 0);
      await item(p, 'pauta', 'Cozinha').locator('.prod-claquete').click();
      await card.locator('.cu-entregar-edicao').first().click();
      await card.locator('.cu-entregar-edicao[aria-pressed="true"]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
      await item(p, 'pauta', 'Cozinha').locator('.pauta-reaparicao', { hasText: 'editada' }).waitFor();
      assert.equal(await item(p, 'pauta', 'Show').locator('.pauta-reaparicao').count(), 0, 'só a entregue');
      ok('a claquete entregue diz "editada" na Minha pauta, como na Pauta');
      await capturar(p, 'hoje-editor-editada-computador-claro');
      await coerente(p, 'os dois sem repetir');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3. o card sem pauta: a Rita não está na pauta, mas tem o nome no card ---------- */
    gravarOEditor(s.db, 'Rita Campos', [NOVELA]);
    {
      const { ctx, p, erros } = await abrir(b, s, RITA);
      assert.deepEqual(await claquetes(p, 'pauta'), [NOVELA]);
      assert.deepEqual(await claquetes(p, 'proximos'), []);
      assert.equal((await p.locator('.hoje-grupo[data-bloco="pauta"] .hoje-bloco-cabeca').innerText()).includes('AVID'), false, 'sem posição hoje, sem turno nem ilha');
      assert.match(await p.locator('.hoje-grupo[data-bloco="proximos"]').innerText(), /nada nos próximos dias/);
      ok('a Rita, sem pauta hoje, vê o card com o nome dela na Minha pauta');
      await coerente(p, 'o card sem pauta');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) {
      await capturasDe(b, s, TEO, 'hoje-editor-os-dois');
      await capturasDe(b, s, RITA, 'hoje-editor-card-sem-pauta');
    } else
      for (const largura of [1440, 1024, 660, 560, 390]) {
        const { ctx, p, erros } = await abrir(b, s, TEO, { celular: largura === 390, largura });
        await conferirOArranjo(p, `o Hoje do editor a ${largura} px`);
        await coerente(p, `o Hoje do editor a ${largura} px`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    // o tablet de toque: o copiar embaixo da seta da cabeça, e o título de duas linhas na altura dos outros
    for (const modo of CAPTURAS ? ['claro', 'escuro'] : ['claro']) {
      const { ctx, p, erros } = await abrir(b, s, TEO, { celular: true, largura: 820, modo });
      await coerente(p, `o Hoje do editor no tablet de toque a 820 px, ${modo}`);
      await capturar(p, `hoje-editor-tablet-toque-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    await estilos(b, s, como, false);
    ok('o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, os cartões de grupo) e o Clássico claro: as checagens de coerência e nada vaza');
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { rodar };

if (require.main === module)
  rodar().then(
    () => {
      console.log('ok: os blocos do Editor no Hoje (#272)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
