// Ponta a ponta dos blocos do Produtor da edição no Hoje (#275), rodado à parte do vitest:
// `PARTE=produtor-da-edicao npm run e2e:hoje` (a parte `produtor-da-edicao` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias. O Rui é Produtor da edição e também edita: hoje (o dia publicado no PROMeiro, a virada
// ligada) ele tem o Show; o Téo tem a Cozinha (que vai ao ar hoje) e o Jogo; a Viagem sobrou sem editor. A Cozinha, o
// Show e a Viagem estão com a arte atrasada. Amanhã, o rascunho do Montar tem o Rio Verão com o Téo e o Bola Rolando
// sem editor; a pauta do Teable de amanhã tem a Feira do Livro, que não tem Produção. A Bia (Produtora da edição) marcou
// a folga da Lia amanhã e as férias do Bruno.
// Confere, no navegador:
// 1. o Rui cai no Hoje: o Recado e a Minha pauta na primeira coluna (o Show) e Hoje na edição, Amanhã, as Ausências e os Próximos dias na
//    outra; em Hoje na edição, a Cozinha ("com Téo Barreto", "no ar hoje") e a Viagem ("sem editor") inteiras, o Show
//    como a linha curta "sua pauta" (o card não aparece inteiro duas vezes) e o "Sobrou · sem editor" com o Distribuir; a
//    cabeça sem a linha de resumo;
// 2. a linha curta "sua pauta" leva ao card na Minha pauta (a rolagem e o foco);
// 3. Amanhã: a pauta em rascunho (2 claquetes, 1 sem editor, 1 ausência) com o Montar, e as claquetes sem Produção (a
//    Feira) com o Ver; o Montar leva ao Montar a pauta de amanhã e o Distribuir, ao de hoje;
// 4. as Ausências que chegaram: a folga da Lia e as férias do Bruno, com quem marcou;
// 5. a busca na lupa do topo filtra os blocos;
// 6. o Editor (o Téo) não vê os blocos da coordenação da edição; o Edu, só com a Escala da edição (#380), vê as
//    Ausências (com o motivo), sem Hoje na edição nem Amanhã;
// 7. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, unha, barra sobre canto arredondado,
//    nada sai do bloco) e nada vaza, no Clássico claro e no celular (os 5 estilos, no claro e no escuro, rodam na volta do `e2e:temas` no modo visual, pelo `estilos.cjs`).
//
// Nomes, e-mails e claquetes fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=produtor-da-edicao npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o computador e o celular, claro e escuro, a busca e uma por estilo
// no computador claro. Com SO=antes, só as capturas da tela como ela está (para o antes e depois de outra versão do
// código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { temasDaRodada, variantes } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOArranjo, conferirOBotaoAoLado, pilhasDoArranjo } = require('./arranjo.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=produtor-da-edicao npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const RUI = 'rui.paiva@exemplo.com';
const BIA = 'bia.nunes@exemplo.com';
const TEO = 'teo.barreto@exemplo.com';
// a Escala da edição sem a pauta (#380): um papel só com ela
const EDU = 'edu.escala@exemplo.com';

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
const VIAGEM = `Viagem Sonora ${dm(hoje)} SP`;
const RIO = `Rio Verão ${dm(amanha)} SP`;
const BOLA = `Bola Rolando ${dm(amanha)} SP`;
const NOITE = `Noite de Prêmios ${dm(mais(hoje, 3))} SP`;
const FEIRA = `Feira do Livro ${dm(amanha)} SP`;
const RECADO = 'Reunião de pauta às 17h na ilha 2';

const EDITORES = { teo: { id: 'recEdTeo', title: 'Téo Barreto' } };
const naPauta = (id, claquete, editor, dia) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '06:00'), expediente_fim: sp(dia, '15:00'), anotacao: null, alterado_em: sp(dia, '05:00') } });
const arte = (id, claquete, extra = {}) => ({ id, fields: { card_ID: '', claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'VINHETA | HOJE', praca: null, filme: null, data_entrada: ha(2), ...extra } });
const ARTE = [arte('recArCozinha', COZINHA), arte('recArShow', SHOW), arte('recArJogo', JOGO), arte('recArViagem', VIAGEM, { status: '[]', designers: null }), arte('recArRio', RIO), arte('recArBola', BOLA), arte('recArNoite', NOITE)];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    // amanhã, a pauta do Teable tem a Feira, que não casa com uma Produção; hoje vem do dia publicado no PROMeiro
    EDICAO_producao: [naPauta('recPtFeira', FEIRA, EDITORES.teo, amanha)],
    ARTE_producao: ARTE,
    atracoes: [],
    editores: [
      { id: 'recEdTeo', fields: { editor: 'Téo Barreto', email: TEO } },
      { id: 'recEdRui', fields: { editor: 'Rui Paiva', email: RUI } },
      { id: 'recEdLia', fields: { editor: 'Lia Moraes', email: 'lia.moraes@exemplo.com' } },
      { id: 'recEdBruno', fields: { editor: 'Bruno Regis', email: 'bruno.regis@exemplo.com' } },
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
  for (const [email, nome, papel] of [[RUI, 'Rui Paiva', 'produtor-edicao'], [BIA, 'Bia Nunes', 'produtor-edicao'], [TEO, 'Téo Barreto', 'editor']])
    s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(email, nome, papel, em);
  // o papel só com a Escala da edição (#380), criado pela Configuração
  const papel = await como(CHEFE)('/configuracao/papeis', { method: 'POST', body: JSON.stringify({ acao: 'criar', nome: 'Só escala', permissoes: ['ver', 'escala-edicao'] }) });
  assert.equal(papel.status, 200, `o papel só escala: ${await papel.text()}`);
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Escala', '', 'so-escala', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, em);
  for (const email of [CHEFE, RUI, BIA, TEO, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  // as artes atrasadas: a Cozinha (anteontem), o Show (ontem) e a Viagem (hoje cedo); o Jogo no prazo
  const prazo = (claquete, instante) => s.db.prepare('UPDATE producoes SET prazo_em = ? WHERE claquete = ?').run(instante, claquete);
  prazo(COZINHA, ha(2));
  prazo(SHOW, ha(1));
  prazo(VIAGEM, ha(0.2));
  prazo(JOGO, new Date(Date.now() + 86_400_000).toISOString());
  // o dia de hoje publicado (a virada): o Rui com o Show, o Téo com a Cozinha e o Jogo, a Viagem sem editor
  s.db.prepare("INSERT INTO ilhas (id, tipo, numero, nome, por, em) VALUES ('ilha-avid-1', 'AVID', '1', '', ?, ?)").run(CHEFE, em);
  const deHoje = [
    { id: 'pos-rui', turno: 'manha', editor: 'Rui Paiva', ilha: 'ilha-avid-1', horario: '9h às 18h', demandas: [{ id: 'd-show', texto: SHOW }] },
    { id: 'pos-teo', turno: 'tarde', editor: 'Téo Barreto', ilha: '', horario: '14h às 22h', demandas: [{ id: 'd-cozinha', texto: COZINHA }, { id: 'd-jogo', texto: JOGO }] },
    { id: 'pos-vaga', turno: 'tarde', editor: '', ilha: '', horario: '14h às 22h', demandas: [{ id: 'd-viagem', texto: VIAGEM }] },
  ];
  const put = await como(CHEFE)(`/montar-pauta?dia=${hoje}`, { method: 'PUT', body: JSON.stringify({ posicoes: deHoje, recado: RECADO }) });
  assert.equal(put.status, 200, `o dia montado: ${await put.text()}`);
  assert.equal((await como(CHEFE)(`/montar-pauta/publicar?dia=${hoje}`, { method: 'POST', body: '{}' })).status, 200, 'o dia publicado');
  s.db.prepare('INSERT INTO pauta_no_teable_dias (dia, em, erro) VALUES (?, ?, NULL) ON CONFLICT (dia) DO UPDATE SET em = excluded.em, erro = NULL').run(hoje, em);
  // amanhã, em rascunho: o Téo com o Rio e a vaga com o Bola; nos próximos dias, a Noite com o Rui
  const deAmanha = [
    { id: 'pos-teo-2', turno: 'tarde', editor: 'Téo Barreto', ilha: '', horario: '14h às 22h', demandas: [{ id: 'd-rio', texto: RIO }] },
    { id: 'pos-vaga-2', turno: 'manha', editor: '', ilha: '', horario: '6h às 15h', demandas: [{ id: 'd-bola', texto: BOLA }] },
  ];
  assert.equal((await como(CHEFE)(`/montar-pauta?dia=${amanha}`, { method: 'PUT', body: JSON.stringify({ posicoes: deAmanha }) })).status, 200, 'o rascunho de amanhã');
  // as ausências que chegaram, marcadas pela Bia
  for (const a of [{ editor: 'Lia Moraes', tipo: 'folga', de: amanha, observacao: 'consulta médica' }, { editor: 'Bruno Regis', tipo: 'ferias', de: mais(hoje, 2), ate: mais(hoje, 12) }])
    assert.equal((await como(BIA)(`/montar-pauta/ausencias?dia=${amanha}`, { method: 'POST', body: JSON.stringify(a) })).status, 200, `a ausência de ${a.editor}`);
  return { s, como };
}

async function abrir(b, s, { celular = false, modo = 'claro', email = RUI, largura = celular ? 390 : 1440 } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  // o dia da pauta vira às 6h: de madrugada, o que o teste publicou para hoje ainda não é o dia que o Hoje mostra
  await aoMeioDia(ctx);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
  if (email === EDU) await p.locator('.hoje-grupo[data-bloco="ausencias"] .hoje-ausencia').first().waitFor({ timeout: 15000 });
  else await p.locator('.hoje-grupo[data-bloco="pauta"] .prod-card').first().waitFor({ timeout: 15000 });
  if (!SO_ANTES && email !== TEO && email !== EDU) await p.locator('.hoje-grupo[data-bloco="edicao"] .prod-card').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(900);
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));
async function capturar(p, nome, inteira = true) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await quieta(p);
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
}
const vivos = (p, bloco, sel) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .vaga-y:not(.saindo) ${sel}`);
const claquetes = (p, bloco) => vivos(p, bloco, '.prod-card:not(.hoje-resumo-item)').evaluateAll((cs) => cs.map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
const item = (p, bloco, inicio) => vivos(p, bloco, '.prod-card').filter({ has: p.locator('.prod-claquete', { hasText: inicio }) }).first();
const texto = (l) => l.evaluateAll((ls) => ls.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.hoje-pagina *');
  const regras = [
    { onde: 'a mesa', filhos: '.hoje-arranjo' },
    { onde: 'o bloco', itens: '.prod-card, .hoje-curta, .hoje-ausencia', bloco: '.hoje-grupo:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
    { onde: 'a linha curta', filhos: '.hoje-curta', exceto: 'bolinha-estado' },
    { onde: 'a ausência', filhos: '.hoje-ausencia' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** As capturas do Rui no computador e no celular, claro e escuro. */
async function capturasDe(b, s, nome) {
  for (const celular of [false, true])
    for (const modo of temasDaRodada()) {
      const { ctx, p, erros } = await abrir(b, s, { celular, modo });
      if (!SO_ANTES) await coerente(p, `${nome} no ${celular ? 'celular' : 'computador'} ${modo}`);
      await capturar(p, `${nome}-${celular ? 'celular' : 'computador'}-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
}

/** Os estilos do Hoje de Produtor da edição: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: RUI,
    abrir: (modo) => abrir(b, s, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje do Produtor da edição no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-produtor-da-edicao-computador-claro-${estilo}`);
    },
  });

async function rodar({ soOsEstilos = false } = {}) {
  const { s, como } = await montar();
  const b = await chromium.launch();
  try {
    if (soOsEstilos) {
      await estilos(b, s, como, true);
      return;
    }
    if (SO_ANTES) {
      await capturasDe(b, s, 'hoje-produtor-da-edicao');
      console.log('ok: as capturas de antes em', CAPTURAS);
      return;
    }
    /* ---------- 1. os blocos e Hoje na edição ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      assert.deepEqual(await pilhasDoArranjo(p), { demandas: ['recado', 'pauta', 'ausencias'], chegou: ['edicao', 'amanha', 'proximos'], lado: [] });
      assert.match(await p.locator('.pauta-recado').innerText(), /Reunião de pauta/);
      assert.deepEqual(await claquetes(p, 'pauta'), [SHOW]);
      assert.deepEqual(await claquetes(p, 'edicao'), [COZINHA, VIAGEM]);
      assert.deepEqual(await texto(vivos(p, 'edicao', '.hoje-curta')), [`${SHOW} sua pauta atrasada`]);
      assert.match((await item(p, 'edicao', 'Cozinha').innerText()).replace(/\s+/g, ' '), /com Téo Barreto.*no ar hoje/);
      assert.match(await item(p, 'edicao', 'Viagem').innerText(), /sem editor/);
      assert.equal(await item(p, 'edicao', 'Cozinha').locator('.prod-mudar').count(), 0, 'o card da edição sem os botões da etapa');
      const sobrou = vivos(p, 'edicao', '[data-resumo="sobrou"]');
      // #645: a Viagem, atrasada, já diz "sem editor" na linha dela: entra na conta, sem o nome de novo
      assert.match((await sobrou.innerText()).replace(/\s+/g, ' '), /^Sobrou · sem editor 1 hoje Distribuir →$/);
      assert.equal(await p.locator('.hoje-grupo[data-bloco="edicao"] .prod-conta').innerText(), '3', 'o número conta as claquetes');
      assert.equal(await sobrou.getByRole('button', { name: /Distribuir/ }).count(), 1);
      // nenhum card inteiro duas vezes
      const todos = await p.locator('.hoje-arranjo .vaga-y:not(.saindo) .prod-card[data-producao]').evaluateAll((cs) => cs.map((c) => c.dataset.producao));
      assert.equal(new Set(todos).size, todos.length, 'nenhum card repetido');
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem a linha de resumo na cabeça');
      ok('o Recado, a Minha pauta e as Ausências na primeira coluna; Hoje na edição, Amanhã e os Próximos dias na segunda; sem o resumo na cabeça');
      ok('Hoje na edição: as artes atrasadas com o editor e o "no ar hoje", o Show como a linha curta "sua pauta", o que sobrou com o Distribuir');
      await coerente(p, 'o Hoje do Produtor da edição');
      await capturar(p, 'hoje-produtor-da-edicao-computador-claro-inteira');

      /* ---------- 2. a linha curta leva ao card na Minha pauta ---------- */
      await vivos(p, 'edicao', '.hoje-curta').click();
      await p.waitForFunction(() => document.activeElement?.closest('.hoje-grupo')?.dataset.bloco === 'pauta');
      assert.match(await p.evaluate(() => document.activeElement.querySelector('.prod-claquete').textContent), /Show da Tarde/);
      ok('a linha curta "sua pauta" leva ao card na Minha pauta');

      /* ---------- 3. Amanhã, com o Montar ---------- */
      const daPauta = vivos(p, 'amanha', '[data-resumo="pauta-amanha"]');
      assert.match((await daPauta.innerText()).replace(/\s+/g, ' '), /A pauta de amanhã rascunho 2 claquetes 1 sem editor 1 ausência/);
      const semProducao = vivos(p, 'amanha', '[data-resumo="sem-producao"]');
      assert.match((await semProducao.innerText()).replace(/\s+/g, ' '), /Claquetes sem Produção 1 amanhã Feira do Livro/);
      ok('Amanhã: a pauta em rascunho (as claquetes, as sem editor, quem está ausente) e as claquetes sem Produção');
      await daPauta.getByRole('button', { name: 'Montar a pauta de amanhã' }).click();
      await p.waitForFunction((dia) => location.hash === `#/pauta/montar/${dia}`, amanha);
      await p.locator('.montar-pauta').waitFor();
      await p.goBack();
      await vivos(p, 'edicao', '[data-resumo="sobrou"]').waitFor();
      await vivos(p, 'edicao', '[data-resumo="sobrou"]').getByRole('button', { name: /Distribuir/ }).click();
      await p.waitForFunction((dia) => location.hash === `#/pauta/montar/${dia}`, hoje);
      await p.locator('.montar-pauta').waitFor();
      await p.goBack();
      await vivos(p, 'ausencias', '.hoje-ausencia').first().waitFor();
      ok('o Montar leva ao Montar a pauta de amanhã; o Distribuir, ao de hoje');

      /* ---------- 4. as Ausências que chegaram ---------- */
      const ausencias = await texto(vivos(p, 'ausencias', '.hoje-ausencia'));
      assert.equal(ausencias.length, 2);
      assert.match(ausencias.find((a) => a.includes('Lia')), /^LM Lia Moraes folga · amanhã “consulta médica” marcada por Bia Nunes/);
      assert.match(ausencias.find((a) => a.includes('Bruno')), /^BR Bruno Regis férias · .+ a .+ marcada por Bia Nunes/);
      ok('as Ausências que chegaram: quem, o tipo, o período, a observação e quem marcou');

      /* ---------- 5. a busca na lupa do topo ---------- */
      await p.keyboard.press('/');
      await p.keyboard.type('feira');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="edicao"] .vaga-y:not(.saindo) .prod-card').length === 0);
      await quieta(p);
      assert.equal(await vivos(p, 'amanha', '[data-resumo="pauta-amanha"]').count(), 0);
      assert.equal(await vivos(p, 'amanha', '[data-resumo="sem-producao"]').count(), 1);
      assert.equal(await vivos(p, 'ausencias', '.hoje-ausencia').count(), 0);
      await capturar(p, 'hoje-produtor-da-edicao-busca-computador-claro');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="ausencias"] .vaga-y:not(.saindo) .hoje-ausencia').length === 2);
      ok('a busca na lupa do topo filtra Hoje na edição, Amanhã e as Ausências');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 6. o Editor não vê os blocos da coordenação da edição ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { email: TEO });
      assert.equal(await p.locator('.hoje-grupo[data-bloco="edicao"], .hoje-grupo[data-bloco="amanha"], .hoje-grupo[data-bloco="ausencias"]').count(), 0);
      assert.deepEqual((await claquetes(p, 'pauta')).sort(), [COZINHA, JOGO].sort());
      ok('o Editor continua só com o Recado do dia, a Minha pauta e os Próximos dias');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 6b. só com a Escala da edição (#380): as Ausências, sem Hoje na edição nem Amanhã ---------- */
    for (const { aparelho, tema: modo } of variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], sempre: { aparelhos: ['computador', 'celular'] } })) {
      const celular = aparelho === 'celular';
      const { ctx, p, erros } = await abrir(b, s, { email: EDU, celular, modo });
      assert.deepEqual(await p.locator('.hoje-grupo').evaluateAll((bs) => bs.map((e) => e.dataset.bloco).filter((x) => x !== 'avisos')), ['ausencias']);
      const ausencias = await texto(vivos(p, 'ausencias', '.hoje-ausencia'));
      assert.equal(ausencias.length, 2);
      assert.match(ausencias.find((a) => a.includes('Lia')), /^LM Lia Moraes folga · amanhã “consulta médica” marcada por Bia Nunes/);
      await coerente(p, `o Hoje da Escala da edição no ${aparelho} ${modo}`);
      await capturar(p, `hoje-escala-da-edicao-${aparelho}-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    ok('só com a Escala da edição: as Ausências que chegaram (com o motivo), sem Hoje na edição nem Amanhã (#380)');

    /* ---------- 7. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) await capturasDe(b, s, 'hoje-produtor-da-edicao');
    else
      for (const largura of [1440, 1024, 820, 390]) {
        const { ctx, p, erros } = await abrir(b, s, { celular: largura === 390, largura });
        await conferirOArranjo(p, `o Hoje do Produtor da edição a ${largura} px`);
        if (largura === 390) assert.ok(await conferirOBotaoAoLado(p, 'o Hoje do Produtor da edição a 390 px'), 'há item com o botão');
        await coerente(p, `o Hoje do Produtor da edição a ${largura} px`);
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
      console.log('ok: os blocos do Produtor da edição no Hoje (#275)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
