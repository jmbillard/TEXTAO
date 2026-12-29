// Ponta a ponta do Hoje do Administrador e do Convidado (#276), rodado à parte do vitest:
// `PARTE=administrador npm run e2e:hoje` (a parte `administrador` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias. A Chefe é a Administradora (a chave-mestra); a Lia, designer; a Vera, Produtora do
// design; a Bia chegou e espera o OK; o Caio tem o OK, sem função (o Convidado liberado). Dois cards vão ao ar hoje.
// Confere, no navegador:
// 1. a Chefe cai no Hoje com o bloco Pendências (#595, era o Precisa de você) antes de todos os blocos: a linha das
//    Duplicadas, contada como a rota das Pendências conta, com o "Ver →" que abre a tela na aba Duplicadas; quem espera
//    o OK (a Bia) e quem tem o OK sem função (o Caio), cada um com o "Ver →" que leva às Pessoas e papéis; e os blocos
//    das duas coordenações;
// 2. o seletor ao lado do logo é só dela: abre a lista "Ver o PROMeiro como" (Administrador e cada papel, com o que o Hoje
//    dele mostra); ver como Designer, Editor, Redator e Convidado troca o Hoje (os blocos daquele papel, o topo do
//    papel no celular), sem trocar o endereço nem o perfil; os pedidos levam o papel no cabeçalho e o servidor responde
//    como o papel visto (vendo como Convidado, a Configuração recusa); "Administrador" volta à visão de sempre;
// 3. fora do Hoje, o "ver como" continua (#404): as Produções abertas pelo topo vêm com o cabeçalho, o seletor continua
//    marcado com o papel e, ao recarregar, a escolha fica lembrada;
// 4. a Lia (designer) e a Vera (Produtora do design, que antes via as três áreas) não veem o seletor;
// 5. o Caio (Convidado liberado) vê o No ar hoje, só para ler (sem botão de etapa), e a Bia (sem OK), a tela de espera;
// 6. a busca na lupa do topo filtra o bloco Pendências;
// 7. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, unha, barra sobre canto arredondado,
//    nada sai do bloco) e nada vaza, no Clássico claro e no celular (os 5 estilos, no claro e no escuro, rodam na volta do `e2e:temas` no modo visual, pelo `estilos.cjs`);
// 8. num servidor à parte, com a cópia para o Teable: os cadastros recusados viram uma linha do bloco (com 1 e com 2, no
//    computador e no celular, claro e escuro), o "Ver →" abre o Sistema, e a linha some quando eles entram.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=administrador npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o Hoje da Administradora, o "ver como" de cada papel, o seletor
// aberto e o Convidado liberado, no computador e no celular, claro e escuro. Com SO=antes, só as capturas da tela como
// ela está (para o antes e depois de outra versão do código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, movimentoDaVaga, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, semCheckVerde, semUnha, semRolagemDeLado, vagaSemSalto } = require('../coerencia.cjs');
const { temasDaRodada } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOArranjo, conferirOBotaoAoLado, pilhasDoArranjo } = require('./arranjo.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=administrador npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const VERA = 'vera.antunes@exemplo.com';
const BIA = 'bia.campos@exemplo.com';
const CAIO = 'caio.prado@exemplo.com';

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const COZINHA = `Cozinha de Vó ${dm(0)} SP`;
const SHOW = `Show da Noite ${dm(0)} SP`;
const RIO = `Rio Verão ${dm(3)} SP`;
const NOVELA = `Novela Sinfonia ${dm(1)} SP`;
// #595: um caso de duplicada, dois cards já entregues da mesma claquete (fora dos blocos do trabalho)
const FEIRA = `Feira Fictícia ${dm(-6)} SP`;

const ARTE = [
  linha('recA1', { card_ID: card(1), claquete: COZINHA, artes: 'HOJE | AMANHÃ', status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', data_entrada: ha(2) }),
  linha('recA2', { card_ID: card(2), claquete: SHOW, artes: 'VINHETA', data_entrada: ha(1) }),
  linha('recA3', { card_ID: card(3), claquete: RIO, artes: 'VINHETA', data_entrada: ha(0.2) }),
  linha('recA4', { card_ID: card(4), claquete: NOVELA, artes: 'HOJE', status: '["PRODUZINDO"]', designers: '["Vera Antunes"]', data_entrada: ha(1) }),
  linha('recA5', { card_ID: card(5), claquete: FEIRA, praca: 'SP', artes: 'VINHETA', entregue: true, data_entrada: ha(9) }),
  linha('recA6', { card_ID: card(6), claquete: FEIRA, praca: 'SP', artes: 'VINHETA', entregue: true, data_entrada: ha(8) }),
];
const DESIGNERS = [
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
  { id: 'recDesVera', fields: { designer: 'Vera Antunes', email: VERA, designer_ID: 'membroVera', status: 'ativo' } },
  // a Chefe também é da arte (ligada pelo e-mail): o "ver como" Designer mostra o Hoje dela como designer
  { id: 'recDesChefe', fields: { designer: 'Chefe Fictícia', email: CHEFE, designer_ID: 'membroChefe', status: 'ativo' } },
];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: [], EDICAO_producao: [], redatores: [], KEY_redatores: [], editores: [], KEY_editores: [] };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello de mentira: o checklist das artes, o card e o resto respondido vazio
  const itensDe = (id) => String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name, i) => ({ id: `item${id}${i}`, name, state: 'incomplete' }));
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCheck = /^\/1\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json([{ id: `lista-${doCheck[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCheck[1]) }]);
    const doCardSo = /^\/1\/cards\/([0-9a-f]{24})$/.exec(caminho);
    if (doCardSo && metodo === 'GET') return Response.json({ id: doCardSo[1], closed: false, checklists: [{ id: `lista-${doCardSo[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCardSo[1]) }] });
    if (metodo === 'GET' && /^\/1\/boards\/quadroH/.test(caminho)) return Response.json(caminho.endsWith('quadroH') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroH' }, consultar: teable.consultar, buscar };
  const envCad = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_REDATORES: 'tblFalso_bseFalso_redatores', TEABLE_KEY_REDATORES: 'tblFalso_bseFalso_KEY_redatores', TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: criarCadastros(envCad, { buscar: teable }), env: { ...envCad, ...listas, TRELLO_QUADRO: 'quadroH', PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });
  for (const e of [CHEFE, LIA, VERA, BIA, CAIO]) await como(e)('/eu');
  for (const e of [CHEFE, LIA, VERA]) await como(e)('/eu/tour', { method: 'POST' });
  for (const [email, nome, papel] of [[LIA, 'Lia Moraes', 'designer'], [VERA, 'Vera Antunes', 'produtor']]) assert.equal((await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, nome, papel }) })).status, 200, `o papel de ${nome}`);
  // o Caio ganha o OK (Convidado liberado, sem função); a Bia continua esperando
  assert.equal((await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'ok', email: CAIO }) })).status, 200);
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  return { s, como };
}

async function abrir(b, s, { celular = false, modo = 'claro', email = CHEFE, hash = '#/', largura = celular ? 390 : 1440 } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}${hash}`);
  if (email !== BIA) {
    await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
    await p.locator('.hoje-grupo').first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(900);
  }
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
/** Os grupos de cada coluna do arranjo (o trabalho da pessoa, o que chega e o lado). */
const arranjo = (p) => p.locator('.hoje-arranjo').evaluate((m) => [...m.children].map((c) => [...c.querySelectorAll('.hoje-grupo')].map((e) => e.dataset.bloco)));
const claquetes = (p, bloco) => p.locator(`[data-bloco="${bloco}"] .prod-card`).evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
const pendencias = (p) => p.locator('.hoje-grupo[data-bloco="pendencias"] .vaga-y:not(.saindo) .hoje-resumo-item').evaluateAll((ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim()));

/** Escolhe um papel no seletor do "ver como" e espera o Hoje dele. */
async function verComo(p, nome) {
  await p.locator('.barra-topo .seletor-area').click();
  await p.locator('.areas-menu .area-item', { hasText: nome }).first().click();
  await p.locator('.areas-menu').waitFor({ state: 'detached' });
  await p.locator('.hoje-cabeca h1').waitFor();
  await p.waitForFunction(() => !document.querySelector('.hoje-grupo .vazio') || document.querySelector('.hoje-grupo .prod-card, .hoje-grupo .hoje-lista li:not(:has(.vazio))'), null, { timeout: 15000 });
  await p.waitForTimeout(700);
}

async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  await semRolagemDeLado(p, onde);
  // #638: a frase do bloco vazio não quebra em dois pedaços (no celular, ela desce para a largura inteira)
  const partidas = await p.evaluate(() =>
    [...document.querySelectorAll('.hoje-grupo[data-vazio] > .hoje-bloco-cabeca .hoje-bloco-sub')]
      .map((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return [e.textContent.trim(), new Set([...r.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top))).size];
      })
      .filter(([, linhas]) => linhas > 1),
  );
  assert.deepEqual(partidas, [], `${onde}: a frase do bloco vazio numa linha`);
  // R635-9: a frase que desce para baixo do título começa na coluna do nome, não na borda do ícone
  const fora = await p.evaluate(() =>
    [...document.querySelectorAll('.hoje-grupo[data-vazio] > .hoje-bloco-cabeca')]
      .map((c) => {
        const h = c.querySelector('h2');
        const sub = c.querySelector('.hoje-bloco-sub');
        if (!sub || sub.getBoundingClientRect().top < h.getBoundingClientRect().bottom - 1) return null;
        const comeco = (no) => {
          const r = document.createRange();
          r.selectNodeContents(no);
          return Math.round([...r.getClientRects()].find((x) => x.width)?.left ?? -1);
        };
        const nome = [...h.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
        return [sub.textContent.trim(), comeco(nome), comeco(sub)];
      })
      .filter((x) => x && Math.abs(x[1] - x[2]) > 1),
  );
  assert.deepEqual(fora, [], `${onde}: a frase do bloco vazio embaixo do título começa na coluna do nome`);
  await semUnha(p, onde, '.hoje-pagina *, .areas-menu *');
  const regras = [
    { onde: 'a mesa', filhos: '.hoje-arranjo' },
    { onde: 'as colunas', filhos: '.hoje-arranjo' },
    { onde: 'o bloco', itens: '.prod-card, .hoje-curta, .hoje-pessoa, .hoje-numero', bloco: '.hoje-grupo:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** As capturas de uma visão (o papel do "ver como", ou a de sempre) no computador e no celular, claro e escuro. */
async function capturasDe(b, s, nome, { email = CHEFE, papel = null } = {}) {
  for (const celular of [false, true])
    for (const modo of temasDaRodada()) {
      const { ctx, p, erros } = await abrir(b, s, { celular, modo, email });
      if (papel) await verComo(p, papel);
      if (!SO_ANTES) await coerente(p, `${nome} no ${celular ? 'celular' : 'computador'} ${modo}`);
      await capturar(p, `${nome}-${celular ? 'celular' : 'computador'}-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
}

/** Os estilos do Hoje de Administrador: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: CHEFE,
    abrir: (modo) => abrir(b, s, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje da Administradora no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-administrador-computador-claro-${estilo}`);
    },
  });

/**
 * A linha dos cadastros que o Teable recusou, com 1 e com 2, até sumir. Num servidor à parte, com o cadastro do
 * PROMeiro copiando para o Teable (o de cima lê e grava direto no Teable de mentira, sem a fila).
 */
async function recusados(b) {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const registros = { atracoes: [], KEY_atracoes: [], redatores: [], KEY_redatores: [] };
  const nomes = { atracoes: 'atracoes_e2e', KEY_atracoes: 'katr_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e' };
  const teable = teableFalso(nomes, { registros, unicos: { KEY_atracoes: ['key'], redatores: ['redator'] } });
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_ESQUEMA: 'bseFalso' } });
  try {
    await s.app.pessoasProntas;
    const chefe = async (caminho, corpo) => {
      const r = await fetch(`${s.api}${caminho}`, { headers: h(CHEFE), ...(corpo ? { method: 'POST', body: JSON.stringify(corpo) } : {}) });
      assert.equal(r.status, 200, `${caminho}: ${await r.clone().text()}`);
      return r.json();
    };
    await chefe('/eu');
    await chefe('/eu/tour', {});
    // a carga inicial do cadastro, antes de o Teable ganhar o que o PROMeiro não tem
    await chefe('/cadastros');

    const conferir = async (n, texto) => {
      for (const celular of [false, true])
        for (const modo of ['claro', 'escuro']) {
          const { ctx, p, erros } = await abrir(b, s, { celular, modo });
          const linha = p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="recusados"]');
          await linha.waitFor({ timeout: 15000 });
          assert.equal((await linha.innerText()).replace(/\s+/g, ' ').trim(), texto);
          await coerente(p, `${n} recusados no ${celular ? 'celular' : 'computador'} ${modo}`);
          if (CAPTURAS) await p.locator('.hoje-grupo[data-bloco="pendencias"]').screenshot({ path: join(CAPTURAS, `recusados-${n}-${celular ? 390 : 1440}-${modo}.png`) });
          assert.deepEqual(erros, []);
          await ctx.close();
        }
    };

    registros.KEY_atracoes.push({ id: 'recKeyDeOutra', fields: { key: 'SHOW', atracoes: [] } });
    await chefe('/cadastros/atracoes', { nome: 'Show Inventado de Nome Bem Comprido', keys: ['SHOW'], categoria: 'SHOWS' });
    await conferir(1, 'Recusados pelo Teable 1 cadastro a key SHOW, da atração Show Inventado de Nome Bem Comprido Ver →');
    // o redator que só o Teable tem; a key dele espera por ele e não entra na conta
    registros.redatores.push({ id: 'recRedDeLa', fields: { redator: 'Rui Campos' } });
    await chefe('/cadastros/redatores', { nome: 'Rui Campos' });
    await conferir(2, 'Recusados pelo Teable 2 cadastros a key SHOW, da atração Show Inventado de Nome Bem Comprido, o redator Rui Campos Ver →');

    const { ctx, p, erros } = await abrir(b, s);
    await p.locator('[data-resumo="recusados"]').getByRole('button', { name: 'Ver o Sistema na Configuração' }).click();
    await p.waitForFunction(() => location.hash === '#/configuracao/sistema');
    await p.locator('[data-copia-recusada]').first().waitFor();
    registros.KEY_atracoes.splice(registros.KEY_atracoes.findIndex((l) => l.id === 'recKeyDeOutra'), 1);
    registros.redatores.splice(registros.redatores.findIndex((l) => l.id === 'recRedDeLa'), 1);
    await s.app.reenviarOsCadastros();
    await p.goto(`${s.url}#/`);
    await p.reload();
    await p.locator('.hoje-grupo').first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(900);
    assert.equal(await p.locator('[data-resumo="recusados"]').count(), 0, 'sem recusados, sem a linha');
    assert.deepEqual(erros, []);
    await ctx.close();
    ok('os cadastros que o Teable recusou: a linha com 1 e com 2 (quem só espera fica de fora), o "Ver →" para o Sistema, e some quando eles entram');
  } finally {
    await s.descer();
  }
}

async function rodar({ soOsEstilos = false } = {}) {
  const { s, como } = await montar();
  const b = await chromium.launch();
  try {
    if (soOsEstilos) {
      await estilos(b, s, como, true);
      return;
    }
    if (SO_ANTES) {
      await capturasDe(b, s, 'hoje-administrador');
      await capturasDe(b, s, 'hoje-convidado-liberado', { email: CAIO });
      for (const celular of [false, true]) {
        const { ctx, p } = await abrir(b, s, { celular });
        await p.locator('.barra-topo .seletor-area').click();
        await p.locator('.areas-menu').waitFor();
        await capturar(p, `seletor-aberto-${celular ? 'celular' : 'computador'}-claro`, false);
        await ctx.close();
      }
      console.log('ok: as capturas de antes em', CAPTURAS);
      return;
    }

    /* ---------- 1. o Hoje da Administradora: o bloco Pendências e as coordenações ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      await p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="duplicadas"]').waitFor({ timeout: 15000 });
      const blocos = await arranjo(p);
      assert.equal(blocos[0][0], 'pendencias', 'o bloco Pendências antes de todos os blocos');
      assert.match(await p.locator('#hoje-grupo-pendencias').innerText(), /^Pendências/, 'o bloco se chama Pendências');
      for (const b of ['panorama', 'equipe', 'semdesigner', 'edicao', 'amanha']) assert.ok(blocos.flat().includes(b), `o bloco ${b} das coordenações`);
      // #630 (A-S1): a Chefe não é editora: a Minha pauta e os Próximos dias não aparecem (as Demandas sim: ela é designer)
      // (o bloco que sai fecha a vaga dele quando a leitura chega)
      await p.waitForFunction(() => !document.querySelector('.hoje-arranjo .saindo'));
      const naTela = (await arranjo(p)).flat();
      for (const b of ['pauta', 'proximos', 'recado']) assert.ok(!naTela.includes(b), `sem o bloco ${b} de quem edita`);
      assert.ok(naTela.includes('meus'), 'as Demandas da designer');
      // e o bloco do papel dela sem nada vira uma linha só, recolhida, com a frase do vazio
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-grupo[data-vazio] > .artes-dobra')].every((d) => d.getBoundingClientRect().height < 1), null, { timeout: 5000 });
      const vazios = await p.locator('.hoje-grupo[data-vazio]').evaluateAll((gs) => gs.map((g) => [g.dataset.bloco, g.querySelector('.hoje-bloco-sub')?.textContent.trim(), !!g.querySelector('.prod-conta, .prod-grupo-chev'), Math.round(g.querySelector(':scope > .artes-dobra').getBoundingClientRect().height)]));
      assert.ok(vazios.length > 0, 'algum bloco sem nada');
      for (const [id, frase, conta, altura] of vazios) assert.ok(frase && !conta && altura === 0, `${id} numa linha só: ${frase}, sem a Conta e a seta, o corpo dobrado (${altura} px)`);
      ok('a Administradora não vê os blocos de quem edita, e o bloco sem nada é uma linha só');
      // as linhas das Produções e das Duplicadas contam como a rota das Pendências conta (#597: as seis Produções daqui
      // não têm atração, a tabela de atrações está vazia)
      const daRota = await p.evaluate(() => fetch('/api/pendencias').then((r) => r.json()));
      assert.equal(daRota.itens.producoes.length, ARTE.length);
      assert.equal(daRota.itens.duplicadas.length, 1);
      // (a Chefe, designer ativa sem produção nos 60 dias, é a novidade nas Pessoas, a mesma do pontinho do perfil)
      assert.deepEqual(await pendencias(p), [`Produções ${daRota.itens.producoes.length} ${COZINHA} ${FEIRA} e mais ${daRota.itens.producoes.length - 2} Ver →`, `Duplicadas ${daRota.itens.duplicadas.length} caso ${FEIRA} Ver →`, 'Esperando o seu OK 1 pessoa Bia Campos Ver →', 'Com OK, sem função 1 pessoa Caio Prado Ver →', 'Novidades nas Pessoas 1 Ver →']);
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem a linha de resumo na cabeça');
      ok('a Administradora vê o bloco Pendências antes de todos (as Produções e as Duplicadas como a rota conta, quem espera o OK e quem tem o OK sem função) e as coordenações');
      await coerente(p, 'o Hoje da Administradora');
      await capturar(p, 'hoje-administrador-computador-claro-inteira');

      // a busca na lupa do topo filtra o bloco Pendências
      await p.keyboard.press('/');
      await p.keyboard.type('caio');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="pendencias"] .vaga-y:not(.saindo) .hoje-resumo-item').length === 1);
      assert.deepEqual(await pendencias(p), ['Com OK, sem função 1 pessoa Caio Prado Ver →']);
      // #638: o bloco que era uma linha só continua uma linha só na busca, com o "nada com …" e sem o 0; o bloco sem achado
      // também vira uma linha
      const eramLinha = vazios.map(([id]) => id);
      for (const id of eramLinha) {
        const g = p.locator(`.hoje-grupo[data-bloco="${id}"]`);
        assert.equal(await g.getAttribute('data-vazio'), 'true', `${id}: uma linha só na busca`);
        assert.match(await g.locator('.hoje-bloco-sub').innerText(), /nada com “caio”/, `${id}: o "nada com" da busca`);
        assert.equal(await g.locator('.prod-conta').count(), 0, `${id}: sem o 0 na busca`);
      }
      // R635-8: o bloco com conteúdo e sem achado (A equipe hoje, o Amanhã) também vira uma linha só, sem a contagem
      // sem filtro; o Pendências, com o achado, segue aberto
      const comConteudo = ['equipe', 'amanha'].filter((id) => !eramLinha.includes(id));
      assert.ok(comConteudo.length, 'algum bloco com conteúdo e sem o Caio');
      for (const id of comConteudo) {
        const g = p.locator(`.hoje-grupo[data-bloco="${id}"]`);
        await p.waitForFunction((i) => document.querySelector(`.hoje-grupo[data-bloco="${i}"]`)?.hasAttribute('data-vazio'), id, { timeout: 5000 }).catch(() => {});
        assert.equal(await g.getAttribute('data-vazio'), 'true', `${id}: com conteúdo e sem achado, uma linha só na busca`);
        assert.match(await g.locator('.hoje-bloco-sub').innerText(), /nada com “caio”/, `${id}: o "nada com" da busca`);
        assert.equal(await g.locator('.prod-conta').count(), 0, `${id}: sem a contagem sem filtro na busca`);
      }
      assert.equal(await p.locator('.hoje-grupo[data-bloco="pendencias"]').getAttribute('data-vazio'), null, 'o Pendências, com o achado, segue aberto');
      ok('na busca, o bloco sem achado é uma linha só, sem o 0 (também o que tinha conteúdo)');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="pendencias"] .vaga-y:not(.saindo) .hoje-resumo-item').length === 5);
      for (const id of comConteudo) assert.equal(await p.locator(`.hoje-grupo[data-bloco="${id}"]`).getAttribute('data-vazio'), null, `${id}: sem a busca, aberto de novo`);
      ok('a busca na lupa do topo filtra o bloco Pendências');

      // o "Ver →" das Duplicadas abre a tela Pendências na aba delas
      await p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="duplicadas"]').getByRole('button', { name: 'Abrir a aba Duplicadas das Pendências' }).click();
      await p.waitForFunction(() => location.hash === '#/pendencias/duplicadas');
      await p.locator(`.pd-linha .pd-linha-nome`, { hasText: FEIRA }).waitFor();
      assert.equal(await p.locator('.pd-abas [aria-selected="true"]').innerText().then((t) => t.replace(/\s+/g, ' ').trim()), 'Duplicadas 1');
      ok('o "Ver →" das Duplicadas abre as Pendências na aba Duplicadas');
      await p.goBack();
      await p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="esperando"]').waitFor();

      // o "Ver →" leva às Pessoas e papéis
      await p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="esperando"]').getByRole('button', { name: /Ver as pessoas esperando/ }).click();
      await p.waitForFunction(() => location.hash === '#/configuracao/pessoas');
      await p.locator('.cfg-precisa').waitFor();
      ok('o "Ver →" leva às Pessoas e papéis da Configuração');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 1b. o carregamento (#636): o bloco de quem edita não aparece para sumir; as Demandas chegam abrindo a vaga ---------- */
    {
      // o /api/inicio espera até o teste soltar: antes da leitura, vale só o papel da sessão (a Chefe não é editora
      // nem só designer); com a leitura, as Demandas (ela tem o nome de designer) abrem a vaga com o intervalo junto
      let soltar;
      const solta = new Promise((ok) => (soltar = ok));
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE } });
      await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(CHEFE), url: s.url }]);
      await ctx.route((u) => u.pathname === '/api/inicio', async (r) => {
        await solta;
        await r.continue();
      });
      const p = await ctx.newPage();
      await p.goto(`${s.url}#/`);
      await p.locator('.hoje-grupo[data-bloco="escrevendo"]').waitFor({ timeout: 15000 });
      await quieta(p);
      const carregando = (await arranjo(p)).flat();
      for (const id of ['pauta', 'proximos', 'recado', 'meus']) assert.ok(!carregando.includes(id), `carregando, sem o bloco ${id}: ${carregando.join(', ')}`);
      // o intervalo da pilha fecha e abre junto com a vaga (o --vaga-gap das Vagas)
      const gaps = await p.locator('.hoje-arranjo > .hoje-pilha-demandas').evaluate((el) => [getComputedStyle(el).rowGap, getComputedStyle(el).getPropertyValue('--vaga-gap').trim()]);
      assert.equal(gaps[1], gaps[0], `o --vaga-gap da pilha é o intervalo dela (${gaps.join(' e ')})`);
      const medida = await movimentoDaVaga(p, { item: '.hoje-grupo[data-bloco="meus"]', vizinho: '.hoje-grupo[data-bloco="escrevendo"]', acao: () => soltar(), ms: 1200 });
      assert.deepEqual(vagaSemSalto(medida), [], 'as Demandas abrem a vaga e o Escrevendo desce aos poucos');
      await quieta(p);
      const lido = (await arranjo(p)).flat();
      assert.deepEqual(carregando.filter((id) => !lido.includes(id)), [], 'nenhum bloco do carregamento sumiu com a leitura');
      for (const id of ['pauta', 'proximos', 'recado']) assert.ok(!lido.includes(id), `lido, sem o bloco ${id}`);
      ok('carregando, só os blocos do papel; com a leitura, nada some e as Demandas abrem a vaga com o intervalo junto (os vizinhos deslizam)');
      await ctx.close();
    }

    /* ---------- 2. o "ver como" de cada papel ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s);
      const cabecalhos = [];
      p.on('request', (r) => {
        const u = new URL(r.url());
        if (u.pathname.startsWith('/api/')) cabecalhos.push([u.pathname, r.headers()['x-ver-como'] ?? null]);
      });
      // o seletor: a Administradora e cada papel, só com o ícone e o nome (#326: sem a linha do que o Hoje mostra nem a
      // nota do pé)
      await p.locator('.barra-topo .seletor-area').click();
      const itens = await p.locator('.areas-menu .area-item').evaluateAll((is) => is.map((i) => [i.textContent.trim(), !!i.querySelector('.area-bolha svg'), i.getAttribute('aria-checked')]));
      assert.deepEqual(itens.map((i) => i[0]), ['Administrador', 'Designer', 'Editor', 'Redator', 'Produtor do design', 'Produtor da edição', 'Coordenador de promo', 'Diretor de promo', 'Coordenador de design', 'Convidado']);
      assert.ok(itens.every((i) => i[1]), 'cada papel com o ícone');
      assert.deepEqual(itens.map((i) => i[2]), ['true', 'false', 'false', 'false', 'false', 'false', 'false', 'false', 'false', 'false']);
      assert.equal(await p.locator('.areas-menu small, .areas-menu p').count(), 0, 'sem texto explicativo');
      await coerente(p, 'o seletor aberto');
      await capturar(p, 'seletor-aberto-computador-claro', false);
      await p.keyboard.press('Escape');
      await p.locator('.areas-menu').waitFor({ state: 'detached' });
      ok('o seletor ao lado do logo: "Ver o PROMeiro como", a Administradora e cada papel, só com o ícone e o nome');

      // Designer
      await verComo(p, 'Designer');
      await p.locator('.hoje-grupo[data-bloco="chegou"]').waitFor();
      assert.deepEqual(await arranjo(p), [['meus'], ['chegou'], []]);
      assert.ok(['', '#/'].includes(new URL(p.url()).hash), 'o endereço continua o do Hoje');
      assert.equal((await p.locator('.seletor-area-nome').innerText()).trim(), 'designer');
      assert.deepEqual((await claquetes(p, 'chegou')).sort(), [SHOW, RIO].sort());
      assert.ok(cabecalhos.some(([c, v]) => c === '/api/inicio' && v === 'designer'), 'a leitura do Hoje leva o papel visto');
      ok('ver como Designer: Demandas e Chegou em colunas, sem a Fila no corpo nem o bloco Pendências; o pedido leva o papel');
      await coerente(p, 'ver como Designer');
      await capturar(p, 'ver-como-designer-computador-claro');

      // Editor
      await verComo(p, 'Editor');
      await p.locator('.hoje-grupo[data-bloco="pauta"]').waitFor();
      // (o Recado do dia só aparece com recado)
      assert.deepEqual(await arranjo(p), [['pauta'], ['proximos'], []]);
      ok('ver como Editor: o Recado do dia, a Minha pauta e os Próximos dias');
      await coerente(p, 'ver como Editor');

      // Redator
      await verComo(p, 'Redator');
      await p.locator('.hoje-grupo[data-bloco="escrevendo"]').waitFor();
      assert.deepEqual(await arranjo(p), [['escrevendo', 'voltou'], ['ciclo'], []]);
      ok('ver como Redator: Escrevendo, Voltou para você e O resto do ciclo');
      await coerente(p, 'ver como Redator');

      // Convidado: o No ar hoje, e o servidor responde como o Convidado
      await verComo(p, 'Convidado');
      await p.locator('.hoje-grupo[data-bloco="noar"] .prod-card').first().waitFor();
      assert.deepEqual(await arranjo(p), [['noar'], [], []]);
      assert.deepEqual((await claquetes(p, 'noar')).sort(), [COZINHA, SHOW].sort());
      assert.equal(await p.locator('.hoje-grupo[data-bloco="noar"] .prod-acoes button').count(), 0, 'só para ler: nenhum botão de etapa');
      const recusa = await p.evaluate(() => fetch('/api/configuracao/papeis', { headers: { 'x-ver-como': 'convidado' } }).then((r) => r.status));
      assert.equal(recusa, 403, 'vendo como Convidado, a Configuração recusa');
      ok('ver como Convidado: só o No ar hoje, sem botão; o servidor responde como o Convidado');
      await coerente(p, 'ver como Convidado');

      // de volta à visão de sempre
      await verComo(p, 'Administrador');
      await p.locator('.hoje-grupo[data-bloco="pendencias"] .hoje-resumo-item').first().waitFor();
      assert.equal((await p.locator('.seletor-area-nome').innerText()).trim(), 'administrador');
      ok('"Administrador" volta à visão de sempre, com o bloco Pendências');

      /* ---------- 3. fora do Hoje, o "ver como" continua (#404) ---------- */
      await verComo(p, 'Designer');
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 1, 'o seletor marcado com o papel visto');
      cabecalhos.length = 0;
      await p.locator('.barra-topo .topo-producoes').click();
      await p.locator('.prod-pagina').waitFor();
      await p.waitForTimeout(600);
      const naTela = cabecalhos.filter(([c]) => c.startsWith('/api/producoes'));
      assert.ok(naTela.length > 0 && naTela.every(([, v]) => v === 'designer'), 'as Produções com o cabeçalho do "ver como"');
      assert.equal((await p.locator('.seletor-area-nome').innerText()).trim(), 'designer');
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 1, 'fora do Hoje, o seletor continua marcado');
      // ao recarregar, a escolha fica lembrada
      await p.reload();
      await p.locator('.prod-pagina').waitFor({ timeout: 15000 });
      assert.equal((await p.locator('.seletor-area-nome').innerText()).trim(), 'designer');
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 1);
      await p.locator('.barra-topo .topo-hoje').click();
      await p.locator('.hoje-grupo[data-bloco="chegou"]').waitFor();
      ok('fora do Hoje, os pedidos levam o "ver como" e o seletor continua marcado; ao recarregar, a escolha fica lembrada');
      await verComo(p, 'Administrador');
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 0, '"Administrador" desmarca o seletor');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 2b. o "ver como" no celular: o topo só com os caminhos do papel ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { celular: true });
      await p.locator('.barra-topo .seletor-area').click();
      await p.locator('.areas-menu').waitFor();
      await coerente(p, 'o seletor aberto no celular');
      await capturar(p, 'seletor-aberto-celular-claro', false);
      await p.locator('.areas-menu .area-item', { hasText: 'Redator' }).click();
      await p.locator('.hoje-grupo[data-bloco="escrevendo"]').waitFor();
      const visiveis = await p.locator('.caminhos-do-topo > a').evaluateAll((as) => as.filter((a) => getComputedStyle(a).display !== 'none').map((a) => a.getAttribute('aria-label')));
      assert.deepEqual(visiveis, ['Hoje', 'Roteiros', 'Pauta'], 'no celular, só os caminhos do Redator');
      ok('no celular, o "ver como" Redator deixa no topo só os caminhos do Redator');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. nenhum outro papel vê o seletor ---------- */
    for (const [email, quem] of [[LIA, 'a designer'], [VERA, 'a Produtora do design'], [CAIO, 'o Convidado liberado']]) {
      const { ctx, p, erros } = await abrir(b, s, { email });
      assert.equal(await p.locator('.seletor-area').count(), 0, `${quem} não vê o seletor`);
      const r = await p.evaluate(() => fetch('/api/inicio', { headers: { 'x-ver-como': 'designer' } }).then((r) => r.status));
      assert.equal(r, 403, `${quem}: o servidor recusa o "ver como"`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    ok('a designer, a Produtora do design e o Convidado não veem o seletor, e o servidor recusa o "ver como" deles');

    /* ---------- 5. o Convidado: o liberado no No ar hoje, o sem OK na espera ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { email: CAIO });
      await p.locator('.hoje-grupo[data-bloco="noar"] .prod-card').first().waitFor();
      assert.deepEqual(await arranjo(p), [['noar'], [], []]);
      assert.deepEqual((await claquetes(p, 'noar')).sort(), [COZINHA, SHOW].sort());
      assert.equal(await p.locator('.hoje-grupo[data-bloco="noar"] .prod-acoes button').count(), 0);
      ok('o Convidado liberado vê o No ar hoje, só para ler');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrir(b, s, { email: BIA });
      await p.locator('.espera-palco').waitFor({ timeout: 15000 });
      assert.equal(await p.locator('.hoje-arranjo').count(), 0);
      await capturar(p, 'convidado-sem-ok-computador-claro', false);
      ok('o Convidado sem o OK continua na tela de espera');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 7. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) {
      await capturasDe(b, s, 'hoje-administrador');
      for (const papel of ['Designer', 'Editor', 'Redator', 'Convidado']) await capturasDe(b, s, `ver-como-${papel.toLowerCase()}`, { papel });
      await capturasDe(b, s, 'hoje-convidado-liberado', { email: CAIO });
    } else
      for (const largura of [1440, 1024, 390]) {
        const { ctx, p, erros } = await abrir(b, s, { celular: largura === 390, largura });
        await conferirOArranjo(p, `o Hoje da Administradora a ${largura} px`);
        if (largura === 390) assert.ok(await conferirOBotaoAoLado(p, 'o Hoje da Administradora a 390 px'), 'há item com o botão');
        await coerente(p, `o Hoje da Administradora a ${largura} px`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    await estilos(b, s, como, false);
    ok('o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, os cartões de grupo) e o Clássico claro: as checagens de coerência e nada vaza');

    await recusados(b);
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { rodar };

if (require.main === module)
  rodar().then(
    () => {
      console.log('ok: o Hoje do Administrador e do Convidado (#276)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
