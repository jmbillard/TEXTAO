// Ponta a ponta da Minha escala no Hoje (#320; #323: 21 dias por semana; #328: até o domingo), rodado à parte do vitest: `PARTE=escala npm run e2e:hoje` (a parte `escala` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable de mentira e
// pessoas fictícias. Na escala da arte, a Nina (designer) trabalha de segunda a sexta na Manhã, está de folga amanhã e
// de plantão no próximo sábado; a Vera (Produtora do design) na Noite todos os dias, de férias daqui a 3 dias. Na escala
// da edição (os dias publicados, a virada ligada), o Téo (editor) está hoje na Tarde (AVID 3), não está amanhã e
// depois de amanhã faz o plantão das 10h às 19h; o Bruno está de DM depois de amanhã. A Lia é das duas equipes (um
// papel que herda do Designer e edita): a Manhã da arte de segunda a sexta, de folga amanhã e de plantão no sábado,
// supervisionando o fim de semana dele, e a manhã da edição hoje.
// Confere, no navegador:
// 1. a Nina (a vista do designer, #561) vê a Sua semana pela data do título: a data com o turno de hoje; ao clicar, a
//    tabela dos 21 dias (hoje-colunas), de ontem (hoje na segunda coluna), montada como a Agenda (o topo, a pastilha
//    do dia numa linha, as medidas, o fundo de cada coluna); só a linha dela, com a folga (a borda tracejada), o plantão
//    (a borda de destaque) e as férias; o divisor abre a equipe (a bolinha e o nome), com a mesma marcação; o filtro "só
//    folgas e plantões" esvazia os outros turnos e volta; embaixo, os próximos plantões, as próximas folgas e as férias;
//    14 dias por tela a 1440 px e 7 no tablet e no celular, as setas passam de 7 em 7, sem rolar de lado; clicar de novo fecha. Na mesa, a Lia vê a Minha escala na coluna da direita: os 21
//    dias, até o domingo da última semana (#328), agrupados por semana (de segunda a domingo, a divisória recolhível das
//    Produções; abertas as semanas dos 7 dias a partir de hoje, as outras recolhidas com a conta dos plantões; abrir e
//    recolher, a última inteira), hoje em destaque, a folga de amanhã, o plantão do sábado nos dias e nos próximos
//    plantões (os mesmos dias); a Vera, de uma equipe só, o bloco "da arte";
// 2. o Escala da equipe da Sua semana abre a escala da equipe por cima do Hoje (o painel do card aberto): a semana
//    pessoa × dia com a Nina primeiro, em destaque; as setas andam a semana e o "voltar para hoje" volta; a busca filtra
//    as pessoas; o Esc fecha;
// 3. o Téo vê a escala da edição: o turno com a ilha, a folga, o plantão do turno especial; na equipe, o Bruno "ausente";
// 4. a Lia vê as duas escalas no bloco e as duas equipes em abas (a não escolhida só com o ícone);
// 5. quem não tem escala (a Duda) não vê o bloco, e a data fica sem o turno e sem abrir;
// 5b. (#384) nos próximos plantões da Lia, os dias em que ela supervisiona o plantão (a etiqueta "supervisão");
// 6. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, unha, barra sobre canto arredondado,
//    nada sai do bloco) e nada vaza, com o painel aberto e fechado, no computador e no celular, no claro e no escuro e
//    no Clássico (os 5 estilos, no claro e no escuro, rodam na volta do `e2e:temas` no modo visual, pelo `estilos.cjs`).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=escala npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o designer e o editor, o bloco e a escala da equipe aberta, no
// computador e no celular, claro e escuro, e uma por estilo no computador claro. Com SO=antes, só as capturas do Hoje
// como ele está (para o antes e depois de outra versão do código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { temasDaRodada } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=escala npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const NINA = 'nina.prado@exemplo.com';
const VERA = 'vera.antunes@exemplo.com';
const DUDA = 'duda.farias@exemplo.com';
const TEO = 'teo.barreto@exemplo.com';
const BRUNO = 'bruno.regis@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const semana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const fimDeSemana = (iso) => [0, 6].includes(semana(iso));
// o próximo sábado depois de amanhã (o plantão da Nina)
const sabado = Array.from({ length: 8 }, (_, i) => mais(hoje, i + 2)).find((d) => semana(d) === 6);
// os dias da minha escala (#328): os 21 a partir de hoje e o resto da última semana, até o domingo
const ultimoDia = mais(mais(hoje, 20), (7 - semana(mais(hoje, 20))) % 7);
const DIAS = Math.round((Date.parse(`${ultimoDia}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000) + 1;
const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    EDICAO_producao: [],
    ARTE_producao: [],
    atracoes: [],
    editores: [
      { id: 'recEdTeo', fields: { editor: 'Téo Barreto', email: TEO } },
      { id: 'recEdBruno', fields: { editor: 'Bruno Regis', email: BRUNO } },
      { id: 'recEdLia', fields: { editor: 'Lia Moraes', email: LIA } },
    ],
    KEY_editores: [],
    designers: [
      { id: 'recDesNina', fields: { designer: 'Nina Prado', email: NINA, designer_ID: 'membroNina', status: 'ativo' } },
      { id: 'recDesVera', fields: { designer: 'Vera Antunes', email: VERA, designer_ID: 'membroVera', status: 'ativo' } },
      { id: 'recDesDuda', fields: { designer: 'Duda Farias', email: DUDA, designer_ID: 'membroDuda', status: 'ativo' } },
      { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
    ],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', atracoes: 'atracoes_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, PAUTA_NO_TEABLE: 'sim', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env: { ...env, PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });
  for (const e of [CHEFE, NINA, VERA, DUDA, TEO, BRUNO, LIA]) await como(e)('/eu');
  for (const e of [CHEFE, NINA, VERA, DUDA, TEO, BRUNO, LIA]) await como(e)('/eu/tour', { method: 'POST' });
  // a Lia: um papel das duas equipes (herda do Designer e edita)
  const novo = await como(CHEFE)('/configuracao/papeis', { method: 'POST', body: JSON.stringify({ acao: 'criar', nome: 'Designer e editora', base: 'designer', permissoes: ['editar'] }) });
  assert.equal(novo.status, 200, `o papel das duas equipes: ${await novo.clone().text()}`);
  const dasDuas = (await novo.json()).papel.id;
  for (const [email, nome, papel] of [[NINA, 'Nina Prado', 'designer'], [VERA, 'Vera Antunes', 'produtor'], [DUDA, 'Duda Farias', 'designer'], [TEO, 'Téo Barreto', 'editor'], [BRUNO, 'Bruno Regis', 'editor'], [LIA, 'Lia Moraes', dasDuas]]) {
    const r = await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, nome, papel }) });
    assert.equal(r.status, 200, `o papel de ${nome}`);
  }
  // a escala da arte
  const padrao = (email, turno, dias) => como(CHEFE)('/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email, turno, dias }) });
  const excecao = (corpo) => como(CHEFE)('/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify(corpo) });
  assert.equal((await padrao(NINA, 'manha', [1, 2, 3, 4, 5])).status, 200);
  assert.equal((await padrao(VERA, 'noite', [0, 1, 2, 3, 4, 5, 6])).status, 200);
  assert.equal((await padrao(LIA, 'manha', [1, 2, 3, 4, 5])).status, 200);
  // a Nina (a Sua semana, #561) e a Lia (a Minha escala da mesa): a folga de amanhã e o plantão do sábado
  for (const email of [NINA, LIA]) {
    assert.equal((await excecao({ email, tipo: 'folga', de: mais(hoje, 1) })).status, 201);
    assert.equal((await excecao({ email, tipo: 'plantao', de: sabado, turno: 'manha' })).status, 201);
  }
  assert.equal((await excecao({ email: VERA, tipo: 'ferias', de: mais(hoje, 3), ate: mais(hoje, 4) })).status, 201);
  // as férias da Nina na terceira semana (hoje-colunas: a lista Férias da Sua semana)
  assert.equal((await excecao({ email: NINA, tipo: 'ferias', de: mais(hoje, 15), ate: mais(hoje, 16) })).status, 201);
  // #384: a supervisão do plantão: a Vera e a Lia marcadas, o rodízio começando depois das 3 semanas, e a Lia trocada
  // à mão no fim de semana do sábado (supervisiona o sábado, de plantão, e o domingo)
  assert.equal((await como(CHEFE)('/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [VERA, LIA], inicio: mais(hoje, 60) }) })).status, 200);
  assert.equal((await como(CHEFE)('/escala-da-arte/supervisao/trocas', { method: 'POST', body: JSON.stringify({ dia: sabado, email: LIA }) })).status, 201);
  // a escala da edição: os dias publicados pela coordenação, gravados no Teable (a virada)
  const em = new Date().toISOString();
  s.db.prepare("INSERT INTO ilhas (id, tipo, numero, nome, por, em) VALUES ('ilha-avid-3', 'AVID', '3', '', ?, ?)").run(CHEFE, em);
  const pos = (id, turno, editor, ilha, horario) => ({ id, turno, editor, ilha, horario, demandas: [], avisos: [] });
  const dias = [
    [hoje, [pos('p1', 'tarde', 'Téo Barreto', 'ilha-avid-3', '14h às 22h'), pos('p2', 'manha', 'Bruno Regis', '', '6h às 15h'), pos('p3', 'manha', 'Lia Moraes', '', '6h às 15h')]],
    [mais(hoje, 1), [pos('p4', 'manha', 'Bruno Regis', '', '6h às 15h')]],
    [mais(hoje, 2), [pos('p5', 'manha', 'Téo Barreto', '', '10h às 19h')]],
  ];
  for (const [dia, posicoes] of dias) {
    const put = await como(CHEFE)(`/montar-pauta?dia=${dia}`, { method: 'PUT', body: JSON.stringify({ posicoes, recado: '' }) });
    assert.equal(put.status, 200, `o dia ${dia} montado: ${await put.clone().text()}`);
    assert.equal((await como(CHEFE)(`/montar-pauta/publicar?dia=${dia}`, { method: 'POST', body: '{}' })).status, 200, `o dia ${dia} publicado`);
    s.db.prepare('INSERT INTO pauta_no_teable_dias (dia, em, erro) VALUES (?, ?, NULL) ON CONFLICT (dia) DO UPDATE SET em = excluded.em, erro = NULL').run(dia, em);
  }
  assert.equal((await como(CHEFE)(`/montar-pauta/ausencias?dia=${mais(hoje, 2)}`, { method: 'POST', body: JSON.stringify({ editor: 'Bruno Regis', tipo: 'dm', de: mais(hoje, 2) }) })).status, 200, 'o DM do Bruno');
  return { s, como };
}

async function abrir(b, s, email, { celular = false, modo = 'claro', bloco = !SO_ANTES, largura = celular ? 390 : 1440 } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
  // a Minha escala da mesa ou, na linha de cabeças (#561), a data que abre a Sua semana
  if (bloco) await p.locator('.hoje-bloco[data-bloco="escala"] .hoje-escala-dia, .hoje-cabeca .data-da-sua-semana').first().waitFor({ timeout: 15000 });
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
/** Os dias da minha semana, como o bloco escreve: [dia, estado, texto]. */
const meusDias = (p, equipe) => p.locator(`.hoje-escala[data-equipe="${equipe}"] .hoje-escala-dia`).evaluateAll((ds) => ds.map((d) => [d.dataset.dia, d.dataset.estado, d.innerText.replace(/\s+/g, ' ').trim()]));
const plantoes = (p, equipe) => p.locator(`.hoje-escala[data-equipe="${equipe}"] .vaga-y:not(.saindo) .hoje-escala-plantao`).evaluateAll((ls) => ls.map((l) => l.dataset.dia));
const linhas = (p) => p.locator('.hoje-escala-aberta .cfg-arte-linha[data-pessoa]').evaluateAll((ls) => ls.map((l) => [l.dataset.pessoa, l.classList.contains('voce')]));
const celula = (p, pessoa, dia) => p.locator(`.hoje-escala-aberta .cfg-arte-linha[data-pessoa="${pessoa}"] .cfg-arte-celula[data-dia="${dia}"]`);
async function abrirAEquipe(p) {
  // na linha de cabeças (#561), pelo Escala da equipe da Sua semana, que abre pela data
  const data = p.locator('.hoje-cabeca .data-da-sua-semana');
  if (await data.count()) {
    if ((await data.getAttribute('aria-expanded')) !== 'true') await data.click();
    await p.locator('#hoje-sua-semana').getByRole('button', { name: 'Escala da equipe' }).click();
  } else await p.locator('.hoje-bloco[data-bloco="escala"] .hoje-escala-abrir').click();
  await p.locator('.hoje-escala-aberta .cfg-arte-linha[data-pessoa]').first().waitFor();
  await quieta(p);
}
async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.hoje-pagina *, .card-aberto *');
  // a grade da equipe cabe no painel, sem rolar de lado
  const larga = await p.evaluate(() => [...document.querySelectorAll('.hoje-escala-aberta .cfg-arte-grade')].some((g) => g.scrollWidth > g.clientWidth + 1));
  assert.equal(larga, false, `${onde}: a semana da equipe cabe no painel`);
  const regras = [
    { onde: 'a mesa', filhos: '.hoje-mesa' },
    { onde: 'o arranjo', filhos: '.hoje-arranjo' },
    { onde: 'o topo da Sua semana', filhos: '#hoje-sua-semana:not([data-dobrada]) .secao-trello-topo' },
    { onde: 'a célula da Sua semana', itens: '.cfg-arte-conteudo > *', bloco: '#hoje-sua-semana .cfg-arte-celula' },
    { onde: 'a cabeça', filhos: '.hoje-cabeca h1' },
    { onde: 'o bloco', itens: '.hoje-escala-dia, .hoje-escala-divisoria, .hoje-escala-plantao, .hoje-escala-abrir', bloco: '.hoje-bloco[data-bloco="escala"]' },
    { onde: 'o dia', filhos: '.hoje-escala-dia' },
    { onde: 'o turno', filhos: '.hoje-escala-turno', exceto: 'bolinha-estado' },
    { onde: 'a cabeça do painel', filhos: '.hoje-escala-aberta-cabeca' },
    { onde: 'a célula', itens: '.cfg-arte-conteudo > *', bloco: '.hoje-escala-aberta .cfg-arte-celula' },
    { onde: 'a linha', filhos: '.hoje-escala-aberta .cfg-arte-linha' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do lugar`);
}

/** As capturas de uma pessoa: o bloco e a escala da equipe aberta, no computador e no celular, claro e escuro. */
async function capturasDe(b, s, email, visao) {
  for (const celular of [false, true])
    for (const modo of temasDaRodada()) {
      const { ctx, p, erros } = await abrir(b, s, email, { celular, modo });
      const onde = `${visao} no ${celular ? 'celular' : 'computador'} ${modo}`;
      await capturar(p, `hoje-escala-${visao}-${celular ? 'celular' : 'computador'}-${modo}-bloco`);
      // na linha de cabeças (#561), a Sua semana aberta
      if (CAPTURAS && (await p.locator('.data-da-sua-semana').count())) {
        await p.locator('.data-da-sua-semana').click();
        await capturar(p, `hoje-escala-${visao}-${celular ? 'celular' : 'computador'}-${modo}-sua-semana`);
        await p.locator('.data-da-sua-semana').click();
        await p.waitForFunction(() => document.querySelector('#hoje-sua-semana')?.hasAttribute('data-dobrada'));
      }
      // a última semana aberta (#328: vai até o domingo), no claro; e recolhe de novo
      if (CAPTURAS && modo === 'claro' && (await p.locator('.hoje-bloco[data-bloco="escala"]').count())) {
        const ultima = p.locator('.hoje-bloco[data-bloco="escala"] .hoje-escala-grupo').last();
        await ultima.locator('.prod-dia-botao').click();
        await ultima.locator('.hoje-escala-dia').last().waitFor();
        await ultima.scrollIntoViewIfNeeded();
        await capturar(p, `hoje-escala-${visao}-${celular ? 'celular' : 'computador'}-${modo}-ultima-semana`);
        await ultima.locator('.prod-dia-botao').click();
        await ultima.locator('.hoje-escala-dia').first().waitFor({ state: 'detached' });
      }
      if (SO_ANTES) {
        await ctx.close();
        continue;
      }
      await coerente(p, onde);
      await abrirAEquipe(p);
      await capturar(p, `hoje-escala-${visao}-${celular ? 'celular' : 'computador'}-${modo}-equipe`, false);
      await coerente(p, `${onde}, com a escala da equipe aberta`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
}

/** Os estilos do Hoje de a Minha escala: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: NINA,
    abrir: (modo) => abrir(b, s, NINA, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje da Nina no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-escala-designer-computador-claro-${estilo}-bloco`);
      await abrirAEquipe(p);
      await coerente(p, `a escala da equipe no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-escala-designer-computador-claro-${estilo}-equipe`, false);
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
    /* ---------- 1. a Sua semana da Nina (#561) e a Minha escala de quem tem a mesa (a Lia) ---------- */
    if (!SO_ANTES) {
      const { ctx, p, erros } = await abrir(b, s, NINA);
      assert.equal(await p.locator('.hoje-bloco[data-bloco="escala"]').count(), 0, 'na linha de cabeças, sem o bloco Minha escala');
      const data = p.locator('.hoje-cabeca h1 .data-da-sua-semana');
      assert.match((await data.innerText()).replace(/\s+/g, ' '), fimDeSemana(hoje) ? /^\S+, \d{1,2} de \S+ · folga$/ : /^\S+, \d{1,2} de \S+ · 7h–16h$/, 'a data com o turno de hoje');
      assert.equal(await data.getAttribute('aria-expanded'), 'false');
      assert.equal(await p.locator('#hoje-sua-semana').getAttribute('data-dobrada'), 'true', 'a semana começa fechada');
      // abre a tabela dos 21 dias (hoje-colunas): de ontem, hoje na segunda coluna, o cabeçalho na pastilha da Agenda
      await data.click();
      await p.waitForFunction(() => !document.querySelector('#hoje-sua-semana')?.hasAttribute('data-dobrada'));
      await quieta(p);
      assert.equal(await data.getAttribute('aria-expanded'), 'true');
      const grade = p.locator('#hoje-sua-semana .cfg-arte-grade');
      // a 1440 px cabem 14 dias com a pastilha deitada; os 21, em três páginas de 7 em 7
      const quatorze = Array.from({ length: 14 }, (_, i) => mais(hoje, i - 1));
      const diasAVista = () => grade.locator('.cfg-arte-linha.cabeca [role="columnheader"][data-dia]').evaluateAll((cs) => cs.map((c) => c.dataset.dia));
      assert.deepEqual(await diasAVista(), quatorze, '14 dias a partir de ontem: hoje na segunda coluna');
      assert.equal(await grade.locator('.cfg-arte-dia.pastilha .sanfona-celula.cabeca.marcada').getAttribute('data-dia'), hoje, 'hoje na pastilha marcada, a da Agenda');
      assert.equal(await p.locator('#hoje-sua-semana .secao-trello-topo h2.titulo-da-agenda').innerText(), 'Escala', 'o topo da Agenda, com o ícone e o título');
      // as medidas da Agenda (a encolhida): o título de 24 px, a pastilha numa linha com 32 px, 8 px entre as colunas, o
      // fundo arredondado de cada dia (hoje tingido, com o fio)
      const medidas = await p.evaluate(() => {
        const r = document.querySelector('#hoje-sua-semana');
        const [a, b] = r.querySelectorAll('.cfg-arte-dia.pastilha .sanfona-celula');
        const fundos = [...r.querySelectorAll('.cfg-arte-fundo')];
        return {
          titulo: getComputedStyle(r.querySelector('h2.titulo-da-agenda')).fontSize,
          linha: getComputedStyle(a).flexDirection,
          altura: Math.round(a.getBoundingClientRect().height),
          vao: Math.round(b.getBoundingClientRect().left - a.getBoundingClientRect().right),
          fundos: fundos.length,
          raio: getComputedStyle(fundos[0]).borderRadius,
          hoje: r.querySelector('.cfg-arte-fundo.hoje') === fundos[1],
        };
      });
      assert.deepEqual(medidas, { titulo: '24px', linha: 'row', altura: 32, vao: 8, fundos: 14, raio: '12px', hoje: true }, 'as medidas da Agenda');
      const anteriores = p.getByRole('button', { name: 'Dias anteriores' });
      const proximos = p.getByRole('button', { name: 'Próximos dias' });
      assert.ok(await anteriores.isDisabled(), 'na primeira página, sem dias anteriores');
      // fechada a equipe, só a sua linha, separada pelo divisor
      const linhasAVista = () => grade.locator('.cfg-arte-linha[role="row"]:not(.cabeca):not(.cfg-arte-divisor)').evaluateAll((ls) => ls.filter((l) => !l.closest('.saindo')).map((l) => l.dataset.pessoa ?? 'você'));
      assert.deepEqual(await linhasAVista(), ['você'], 'só a sua linha');
      assert.equal(await grade.locator('.cfg-arte-divisor button').getAttribute('aria-expanded'), 'false');
      const minha = (dia) => grade.locator(`.cfg-arte-linha.voce .cfg-arte-celula[data-dia="${dia}"]`);
      assert.match(await minha(hoje).innerText(), fimDeSemana(hoje) ? /folga/ : /7–16/);
      assert.equal(await minha(mais(hoje, 1)).getAttribute('data-destaque'), 'folga', 'a folga de amanhã');
      assert.equal(await minha(sabado).getAttribute('data-destaque'), 'plantao', 'o plantão do sábado');
      // a página seguinte (de 7 em 7) chega ao fim dos 21 dias, com as férias; o "voltar para hoje" volta
      await proximos.click();
      await p.waitForFunction((d) => document.querySelector('#hoje-sua-semana .cfg-arte-linha.cabeca [data-dia]')?.dataset.dia === d, mais(hoje, 6));
      await quieta(p);
      assert.deepEqual(await diasAVista(), Array.from({ length: 14 }, (_, i) => mais(hoje, i + 6)), 'a página seguinte, até o fim dos 21 dias');
      assert.ok(await proximos.isDisabled(), 'a 1440 px, duas páginas');
      assert.equal(await minha(mais(hoje, 15)).getAttribute('data-estado'), 'ausente', 'as férias');
      await p.locator('#hoje-sua-semana').getByRole('button', { name: /voltar para hoje/i }).click();
      await p.waitForFunction((d) => document.querySelector('#hoje-sua-semana .cfg-arte-linha.cabeca [data-dia]')?.dataset.dia === d, mais(hoje, -1));
      await quieta(p);
      await coerente(p, 'o Hoje da Nina, com a tabela aberta');
      ok('a data abre a tabela dos 21 dias como a Agenda: de ontem, hoje na segunda coluna e na pastilha; 14 por tela a 1440 px, com as setas; só a sua linha, a folga, o plantão e as férias');
      // a folga com a borda tracejada e sem fundo; o plantão com a borda na cor de destaque sobre o fundo tingido
      const destaque = await p.evaluate(() => {
        const e = document.createElement('i');
        e.style.color = 'var(--ultra)';
        document.body.append(e);
        const cor = getComputedStyle(e).color;
        e.remove();
        return cor;
      });
      const estilo = (celula) => celula.locator(':scope > span').evaluate((e) => ({ borda: getComputedStyle(e).borderTopStyle, cor: getComputedStyle(e).borderTopColor, fundo: getComputedStyle(e).backgroundColor }));
      const amanha = await estilo(minha(mais(hoje, 1)));
      assert.deepEqual([amanha.borda, amanha.fundo], ['dashed', 'rgba(0, 0, 0, 0)'], 'a folga: a borda tracejada, sem fundo');
      const noSabado = await estilo(minha(sabado));
      assert.equal(noSabado.cor, destaque, 'o plantão: a borda na cor de destaque');
      assert.notEqual(noSabado.fundo, 'rgba(0, 0, 0, 0)', 'o plantão: o fundo tingido');
      ok('a folga com a borda tracejada e sem fundo; o plantão com a borda de destaque sobre o fundo tingido');
      // a equipe abre a vaga das linhas dela; cada linha com a bolinha e o nome na primeira coluna
      await grade.locator('.cfg-arte-divisor button').click();
      await quieta(p);
      assert.deepEqual(await linhasAVista(), ['você', 'Duda Farias', 'Lia Moraes', 'Vera Antunes'], 'a equipe embaixo do divisor');
      assert.equal(await grade.locator('[data-pessoa="Lia Moraes"] [role="rowheader"] .cu-bolinha').count(), 1, 'a bolinha na primeira coluna');
      assert.equal(await grade.locator(`[data-pessoa="Vera Antunes"] .cfg-arte-celula[data-dia="${mais(hoje, 3)}"]`).getAttribute('data-estado'), 'ausente', 'a Vera de férias');
      assert.equal(await grade.locator(`[data-pessoa="Lia Moraes"] .cfg-arte-celula[data-dia="${sabado}"]`).getAttribute('data-destaque'), 'plantao', 'a Lia de plantão no sábado');
      await coerente(p, 'o Hoje da Nina, com a equipe aberta');
      ok('a equipe abre embaixo do divisor, com a bolinha e o nome; a mesma marcação da folga e do plantão');
      // só folgas e plantões: a pílula da Agenda, com a conta; os outros turnos esvaziam, e a troca anima
      const pilula = p.locator('#hoje-sua-semana .secao-trello-conta .cfg-filtro');
      assert.match((await pilula.innerText()).replace(/\s+/g, ' '), /^só folgas e plantões \d+$/);
      const comum = grade.locator('.cfg-arte-celula[data-estado="trabalha"]:not([data-destaque]) .cfg-arte-conteudo').first();
      const folgaDeAmanha = minha(mais(hoje, 1)).locator('.cfg-arte-conteudo');
      const opacidade = (l) => l.evaluate((e) => getComputedStyle(e).opacity);
      assert.equal(await opacidade(comum), '1');
      // a transição da opacidade começa no clique (ouvida antes, para não depender de quanto o clique demora)
      await comum.evaluate((e) => {
        window.__animou = false;
        e.addEventListener('transitionrun', (ev) => ev.propertyName === 'opacity' && (window.__animou = true), { once: true });
      });
      await pilula.click();
      assert.equal(await pilula.getAttribute('aria-pressed'), 'true');
      assert.ok(await p.evaluate(() => window.__animou), 'a troca anima');
      await quieta(p);
      assert.deepEqual([await opacidade(comum), await opacidade(folgaDeAmanha)], ['0', '1'], 'ligado: só as folgas e os plantões à vista');
      await capturar(p, 'sua-semana-filtro-computador-claro');
      await pilula.click();
      await quieta(p);
      assert.equal(await opacidade(comum), '1', 'desligado, tudo de volta');
      ok('o filtro só folgas e plantões, ligado e desligado');
      // recolher a equipe fecha a vaga das linhas
      await grade.locator('.cfg-arte-divisor button').click();
      await quieta(p);
      assert.deepEqual(await linhasAVista(), ['você']);
      // embaixo: as listas dos 21 dias
      const lista = (rotulo) => p.locator(`#hoje-sua-semana section[aria-label="${rotulo}"] .vaga-y:not(.saindo) .hoje-escala-plantao`).evaluateAll((ls) => ls.map((l) => l.dataset.dia));
      assert.deepEqual(await lista('Próximos plantões'), [sabado], 'os próximos plantões');
      assert.ok((await lista('Próximas folgas'))[0] <= mais(hoje, 1), 'as próximas folgas, a de amanhã (ou a de hoje, no fim de semana) primeiro');
      assert.deepEqual(await lista('Férias'), [mais(hoje, 15)], 'as férias, num período');
      assert.match(await p.locator('#hoje-sua-semana section[aria-label="Férias"] .hoje-escala-plantao').innerText(), /^\S+ \d+ e \S+ \d+\/\d+$/);
      ok('embaixo, os próximos plantões, as próximas folgas e as férias, e o Escala da equipe no fim');
      await capturar(p, 'sua-semana-computador-claro');
      await data.click();
      await p.waitForFunction(() => document.querySelector('#hoje-sua-semana')?.hasAttribute('data-dobrada'));
      await quieta(p);
      assert.equal(await data.getAttribute('aria-expanded'), 'false');
      assert.equal(await p.locator('#hoje-sua-semana').evaluate((e) => Math.round(e.getBoundingClientRect().height)), 0, 'fechada, sem altura');
      ok('a data fecha a semana de novo');
      await coerente(p, 'o Hoje da Nina');

      /* ---------- 2. a escala da equipe por cima do Hoje ---------- */
      await abrirAEquipe(p);
      assert.equal(await p.getByRole('dialog', { name: 'Escala da equipe' }).count(), 1, 'o painel do card aberto');
      assert.equal(await p.locator('.hoje-escala-aberta .seletor-com-icones').count(), 0, 'uma equipe só: sem as abas');
      assert.deepEqual(await linhas(p), [['Nina Prado', true], ['Duda Farias', false], ['Lia Moraes', false], ['Vera Antunes', false]]);
      assert.equal(await p.locator('.hoje-escala-aberta .cfg-arte-linha.voce .voce-a-mao').count(), 1, 'você em destaque');
      assert.equal(await celula(p, 'Nina Prado', mais(hoje, 1)).getAttribute('data-estado'), 'livre');
      assert.match(await celula(p, 'Nina Prado', mais(hoje, 1)).innerText(), /folga/);
      const ferias = mais(hoje, 3);
      // as setas: a semana seguinte e o "voltar para hoje"
      const primeiroDia = () => p.locator('.hoje-escala-aberta .cfg-arte-dia').first().getAttribute('data-dia');
      const antes = await primeiroDia();
      assert.equal(antes, hoje, 'a escala da equipe abre de hoje em diante (#574)');
      if (ferias < mais(antes, 7)) assert.match(await celula(p, 'Vera Antunes', ferias).innerText(), /férias/);
      await p.getByRole('button', { name: 'Próxima semana' }).click();
      await p.waitForFunction((a) => document.querySelector('.hoje-escala-aberta .cfg-arte-dia')?.dataset.dia !== a, antes);
      await quieta(p);
      assert.equal(await primeiroDia(), mais(antes, 7));
      await p.locator('.hoje-escala-aberta .cfg-arte-linha[data-pessoa]').first().waitFor();
      await p.locator('.hoje-escala-aberta').getByRole('button', { name: /hoje/i }).first().click();
      await p.waitForFunction((a) => document.querySelector('.hoje-escala-aberta .cfg-arte-dia')?.dataset.dia === a, antes);
      ok('o Escala da equipe da Sua semana abre a escala da equipe por cima do Hoje: a Nina primeiro, em destaque; as setas andam a semana');
      // a busca (o mesmo texto da lupa do topo) filtra as pessoas
      await p.locator('.hoje-escala-busca input').fill('vera');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-escala-aberta .cfg-arte-linha[data-pessoa]').length === 1);
      assert.deepEqual(await linhas(p), [['Vera Antunes', false]]);
      await p.locator('.hoje-escala-busca input').fill('ninguém');
      await p.locator('.hoje-escala-aberta .nada-na-busca').waitFor();
      await p.locator('.hoje-escala-busca input').fill('');
      ok('a busca filtra as pessoas da escala');
      await coerente(p, 'a escala da equipe aberta');
      await p.locator('.card-aberto').focus();
      await p.keyboard.press('Escape');
      await p.locator('.hoje-escala-aberta').waitFor({ state: 'detached' });
      ok('o Esc fecha a escala da equipe e o Hoje volta');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    if (!SO_ANTES)
      for (const [largura, n] of [[390, 7], [1024, 7]])
        for (const modo of ['claro', 'escuro']) {
          // no celular e no tablet, 7 dias por tela (a pastilha deitada não cabe 14 a 1024 px): as setas da Agenda passam
          // de 7 em 7, e nada rola de lado
          const { ctx, p, erros } = await abrir(b, s, NINA, { celular: largura === 390, modo, largura });
          await p.locator('.data-da-sua-semana').click();
          await p.waitForFunction(() => !document.querySelector('#hoje-sua-semana')?.hasAttribute('data-dobrada'));
          await quieta(p);
          const dias = () => p.locator('#hoje-sua-semana .cfg-arte-linha.cabeca [role="columnheader"][data-dia]').evaluateAll((cs) => cs.map((c) => c.dataset.dia));
          assert.deepEqual(await dias(), Array.from({ length: n }, (_, i) => mais(hoje, i - 1)), `${largura} px: ${n} dias, de ontem`);
          const anteriores = p.getByRole('button', { name: 'Dias anteriores' });
          const proximos = p.getByRole('button', { name: 'Próximos dias' });
          assert.ok(await anteriores.isDisabled(), 'na primeira página, sem dias anteriores');
          await proximos.click();
          await p.waitForFunction((d) => document.querySelector('#hoje-sua-semana .cfg-arte-linha.cabeca [data-dia]')?.dataset.dia === d, mais(hoje, 6));
          await quieta(p);
          assert.deepEqual(await dias(), Array.from({ length: n }, (_, i) => mais(hoje, i + 6)), `${largura} px: a página seguinte`);
          await coerente(p, `a Sua semana na segunda página a ${largura} px no ${modo}`);
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), largura, `nada rola para o lado a ${largura} px`);
          await capturar(p, `sua-semana-${largura}-${modo}-pagina-2`);
          await p.locator('#hoje-sua-semana').getByRole('button', { name: /voltar para hoje/i }).click();
          await p.waitForFunction((d) => document.querySelector('#hoje-sua-semana .cfg-arte-linha.cabeca [data-dia]')?.dataset.dia === d, mais(hoje, -1));
          assert.deepEqual(erros, []);
          await ctx.close();
          ok(`a ${largura} px no ${modo}: ${n} dias por tela, as setas passam de 7 em 7 e o "voltar para hoje" volta; nada rola de lado`);
        }
    if (!SO_ANTES) {
      // com o movimento reduzido, a semana troca direto
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', extraHTTPHeaders: { 'cf-access-authenticated-user-email': NINA } });
      await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(NINA), url: s.url }]);
      const p = await ctx.newPage();
      await p.goto(`${s.url}#/`);
      await p.locator('.data-da-sua-semana').waitFor();
      await p.locator('.data-da-sua-semana').click();
      await p.waitForFunction(() => !document.querySelector('#hoje-sua-semana')?.hasAttribute('data-dobrada'));
      assert.equal(await p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('#hoje-sua-semana')).length), 0, 'nada anima');
      ok('com o movimento reduzido, a semana abre direto');
      await ctx.close();
    }
    if (!SO_ANTES) {
      // a Minha escala de 21 dias continua na mesa: a Lia (das duas equipes) a vê na coluna da direita
      const { ctx, p, erros } = await abrir(b, s, LIA);
      assert.deepEqual(await p.locator('.hoje-lateral .hoje-bloco').evaluateAll((bs) => bs.map((e) => e.dataset.bloco)), ['escala'], 'a Minha escala na coluna da direita (a Fila é o número na aba do topo)');
      assert.equal(await p.locator('.data-da-sua-semana').count(), 0, 'na mesa, a data sem abrir a semana');
      const dias = await meusDias(p, 'arte');
      // as semanas: de segunda a domingo, nos 21 dias até o domingo (#328); abertas as dos 7 dias a partir de hoje
      const semanas = await p.locator('.hoje-escala[data-equipe="arte"] .hoje-escala-grupo').evaluateAll((gs) => gs.map((g) => [g.dataset.semana, !!g.querySelector('.prod-dia[data-recolhido]'), g.querySelector('.prod-dia-botao span').textContent]));
      const segunda = (iso) => mais(iso, -((semana(iso) + 6) % 7));
      const esperadas = [...new Set(Array.from({ length: DIAS }, (_, i) => segunda(mais(hoje, i))))];
      assert.deepEqual(semanas.map((x) => x[0]), esperadas, 'as semanas de segunda a domingo nos 21 dias até o domingo');
      assert.deepEqual(semanas.map((x) => x[1]), esperadas.map((x) => x > mais(hoje, 6)), 'abertas as semanas dos 7 dias a partir de hoje');
      assert.equal(dias.length, Array.from({ length: DIAS }, (_, i) => mais(hoje, i)).filter((d) => segunda(d) <= mais(hoje, 6)).length, 'os dias das semanas abertas');
      assert.equal(dias[0][0], hoje);
      assert.equal(await p.locator('.hoje-escala[data-equipe="arte"] .hoje-escala-dia[data-hoje]').count(), 1, 'hoje em destaque');
      assert.match(dias[0][2], /hoje/);
      assert.match(dias[0][2], fimDeSemana(hoje) ? /folga/ : /Manhã 7h–16h/);
      assert.deepEqual(dias[1].slice(0, 2), [mais(hoje, 1), 'folga']);
      const doSabado = dias.find((d) => d[0] === sabado);
      if (doSabado) assert.match(doSabado[2], /Manhã 7h–16h plantão$/i);
      // o plantão nos mesmos 21 dias, mesmo no mês seguinte
      // #384: e os dias em que ela supervisiona o plantão (o domingo, só a supervisão), com a etiqueta
      assert.deepEqual(await plantoes(p, 'arte'), [sabado, mais(sabado, 1)]);
      const supervisiona = await p.locator('.hoje-escala[data-equipe="arte"] .hoje-escala-plantao[data-supervisiona]').evaluateAll((ls) => ls.map((l) => [l.dataset.dia, l.innerText.replace(/\s+/g, ' ').trim()]));
      assert.equal(supervisiona.length, 2, 'a supervisão no sábado e no domingo');
      assert.match(supervisiona[0][1], /Manhã · 7h–16h supervisão$/i);
      assert.match(supervisiona[1][1], /supervisão$/i);
      // a última semana, recolhida: abre (inteira, de segunda a domingo, #328) e recolhe de novo
      const ultima = p.locator('.hoje-escala[data-equipe="arte"] .hoje-escala-grupo').last();
      await ultima.locator('.prod-dia-botao').click();
      await ultima.locator(`.hoje-escala-dia[data-dia="${ultimoDia}"]`).waitFor();
      assert.equal(semana(ultimoDia), 0, 'a escala acaba num domingo');
      assert.equal(await ultima.locator('.hoje-escala-dia').count(), 7, 'a última semana inteira');
      assert.equal(await p.locator(`.hoje-escala[data-equipe="arte"] .hoje-escala-dia[data-dia="${mais(ultimoDia, 1)}"]`).count(), 0, 'nada depois do domingo');
      await coerente(p, 'o Hoje da Lia, com a última semana aberta');
      await capturar(p, 'hoje-escala-duas-equipes-computador-claro-semana-aberta');
      await ultima.locator('.prod-dia-botao').click();
      await ultima.locator('.prod-dia[data-recolhido]').waitFor();
      await ultima.locator('.hoje-escala-dia').first().waitFor({ state: 'detached' });
      ok('na mesa, a Lia vê a Minha escala: os 21 dias até o domingo, por semana (abrir e recolher), hoje em destaque, a folga de amanhã e o plantão do sábado');
      assert.deepEqual(erros, []);
      await ctx.close();
      const vera = await abrir(b, s, VERA);
      assert.match(await vera.p.locator('.hoje-bloco[data-bloco="escala"] .hoje-bloco-sub').innerText(), /da arte/);
      ok('a Vera (uma equipe só) vê o bloco "da arte"');
      assert.deepEqual(vera.erros, []);
      await vera.ctx.close();
    }

    /* ---------- 3. a escala da edição do Téo ---------- */
    if (!SO_ANTES) {
      const { ctx, p, erros } = await abrir(b, s, TEO);
      const dias = await meusDias(p, 'edicao');
      assert.match(dias[0][2], /Tarde 14h–22h · AVID 3/);
      assert.deepEqual(dias[1].slice(0, 2), [mais(hoje, 1), 'folga']);
      assert.match(dias[2][2], /10h–19h.*plantão$/i);
      assert.equal(dias[3][1], 'sem', 'o dia sem escala publicada');
      assert.ok((await plantoes(p, 'edicao')).includes(mais(hoje, 2)), 'o plantão do turno especial');
      assert.match(await p.locator('.hoje-bloco[data-bloco="escala"] .hoje-bloco-sub').innerText(), /da edição/);
      await abrirAEquipe(p);
      const editores = await linhas(p);
      assert.deepEqual(editores[0], ['Téo Barreto', true]);
      assert.ok(editores.some(([n]) => n === 'Bruno Regis'));
      if (mais(hoje, 2) < mais(await p.locator('.hoje-escala-aberta .cfg-arte-dia').first().getAttribute('data-dia'), 7)) {
        assert.equal(await celula(p, 'Bruno Regis', mais(hoje, 2)).getAttribute('data-estado'), 'ausente');
        assert.match(await celula(p, 'Bruno Regis', mais(hoje, 2)).innerText(), /^ausente$/, 'na equipe, só "ausente"');
      }
      ok('o Téo vê a escala da edição (o turno com a ilha, a folga, o plantão das 10h às 19h); na equipe, o Bruno "ausente"');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. a Lia, das duas equipes ---------- */
    if (!SO_ANTES) {
      const { ctx, p, erros } = await abrir(b, s, LIA);
      assert.deepEqual(await p.locator('.hoje-escala').evaluateAll((es) => es.map((e) => e.dataset.equipe)), ['arte', 'edicao']);
      await abrirAEquipe(p);
      const abas = p.locator('.hoje-escala-aberta .seletor-com-icones [role="radio"]');
      assert.deepEqual(await abas.evaluateAll((bs) => bs.map((x) => [x.dataset.equipe, x.getAttribute('aria-checked'), x.getAttribute('aria-label')])), [['arte', 'true', 'Designers'], ['edicao', 'false', 'Editores']]);
      const nomeVisivel = (equipe) => p.locator(`.hoje-escala-aberta [data-equipe="${equipe}"] .seletor-com-icones-nome`).evaluate((e) => e.getBoundingClientRect().width > 1 && getComputedStyle(e).opacity !== '0');
      assert.equal(await nomeVisivel('arte'), true, 'a escolhida com o nome');
      assert.equal(await nomeVisivel('edicao'), false, 'a não escolhida só com o ícone');
      await capturar(p, 'hoje-escala-duas-equipes-computador-claro-arte', false);
      await p.locator('.hoje-escala-aberta [data-equipe="edicao"]').click();
      await p.waitForFunction(() => document.querySelector('.hoje-escala-aberta')?.dataset.equipe === 'edicao');
      await p.locator('.hoje-escala-aberta .cfg-arte-linha[data-pessoa="Téo Barreto"]').waitFor();
      assert.deepEqual((await linhas(p))[0], ['Lia Moraes', true]);
      await coerente(p, 'a Lia com as duas equipes');
      await capturar(p, 'hoje-escala-duas-equipes-computador-claro-edicao', false);
      ok('a Lia vê as duas escalas no bloco e as duas equipes em abas (a não escolhida só com o ícone)');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 5. quem não tem escala não vê o bloco ---------- */
    if (!SO_ANTES) {
      const { ctx, p, erros } = await abrir(b, s, DUDA, { bloco: false });
      await p.locator('[data-bloco="meus"]').waitFor();
      assert.equal(await p.locator('.hoje-bloco[data-bloco="escala"]').count(), 0);
      assert.equal(await p.locator('.data-da-sua-semana, #hoje-sua-semana').count(), 0);
      assert.match(await p.locator('.hoje-cabeca h1 small').innerText(), /^\S+, \d{1,2} de \S+$/);
      ok('a Duda, sem escala, não vê o bloco, e a data aparece sem o turno e sem abrir');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 6. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) {
      await capturasDe(b, s, NINA, 'designer');
      await capturasDe(b, s, TEO, 'editor');
      if (SO_ANTES) return;
    } else
      for (const celular of [false, true])
        for (const email of [NINA, TEO]) {
          const { ctx, p, erros } = await abrir(b, s, email, { celular });
          await coerente(p, `o Hoje de ${email} no ${celular ? 'celular' : 'computador'}`);
          await abrirAEquipe(p);
          await coerente(p, `a escala da equipe de ${email} no ${celular ? 'celular' : 'computador'}`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
    await estilos(b, s, como, false);
    ok('o Clássico claro, no computador e no celular: as checagens de coerência e nada vaza');
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { montar, abrir, rodar };

if (require.main === module)
  rodar().then(
    () => {
      console.log('ok: a Minha escala no Hoje (#320)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
