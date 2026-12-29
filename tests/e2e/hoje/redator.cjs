// Ponta a ponta dos blocos do Redator no Hoje (#273), rodado à parte do vitest: `PARTE=redator npm run e2e:hoje` (a parte `redator` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable de mentira e
// pessoas fictícias. A Lúcia (Redatora) está escrevendo a Noite de Prêmios; o Clube do Riso, já enviado, voltou para ela
// (o Téo comentou no roteiro e pediu uma alteração no card); a Viagem Sonora está em revisão e a Cozinha Aberta, com a
// arte entregue.
// Confere, no navegador:
// 1. a Lúcia abre o PROMeiro e cai no Hoje: Escrevendo (a Noite, com o Continuar, e o Novo roteiro) e Voltou para você
//    (o Clube, com o comentário e a alteração) na primeira coluna do arranjo, O resto do ciclo na segunda, recolhido;
//    sem o resumo na cabeça;
// 2. O resto do ciclo abre e fecha pela cabeça (a Viagem "Em revisão" e a Cozinha "Entregue");
// 3. o Continuar abre a folha de escrita do roteiro, e o voltar dela ("Hoje") volta ao Hoje;
// 4. o Novo roteiro começa um roteiro e abre a folha, que também volta ao Hoje;
// 5. o clique no que voltou abre o escrito; ver os comentários tira o comentário do Voltou para você;
// 6. a busca na lupa do topo filtra os blocos (e abre o ciclo recolhido com o que achou);
// 7. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, barra sobre canto arredondado, nada
//    sai do bloco) e nada vaza, no Clássico claro; o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, nenhuma estica,
//    os cartões de grupo, nada rola para o lado) (os 5 estilos, no claro e no escuro, rodam na volta do `e2e:temas` no modo visual, pelo `estilos.cjs`);
// 8. a busca apagada (#639): com 15 roteiros, o bloco cresce da altura velha à nova e o de baixo desliza; com o
//    movimento reduzido, direto, e a busca sem achado troca as linhas pela frase na mesma hora. A busca trocada ou a
//    linha nova no meio da animação seguem de onde o bloco está até a altura certa, e a primeira leitura entra direto.
//
// Nomes, e-mails e claquetes fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=redator npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o Hoje da redatora (com o ciclo recolhido e aberto), no computador
// e no celular, claro e escuro, e uma por estilo no computador claro. Com SO=antes, só as capturas da tela como ela está
// (para o antes e depois de outra versão do código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { temasDaRodada } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOArranjo, conferirOBotaoAoLado, pilhasDoArranjo } = require('./arranjo.cjs');
const { novoRoteiroNaEscrita } = require('../escrita/comum.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=redator npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const LUCIA = 'lucia.mendes@exemplo.com';
const TEO = 'teo.barreto@exemplo.com';

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dm = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const ha = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

const CLUBE = `Clube do Riso ${dm(mais(hoje, 2))} SP`;
const VIAGEM = `Viagem Sonora ${dm(mais(hoje, 3))} RJ`;
const COZINHA = `Cozinha Aberta ${dm(mais(hoje, 1))} SP`;
const COMENTARIO = 'A locução do bloco 2 mudou?';
const ALTERACAO = 'trocar quarta por amanhã';

const arte = (id, claquete, extra = {}) => ({ id, fields: { card_ID: '', claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'VINHETA | HOJE', praca: null, filme: null, data_entrada: ha(1), ...extra } });
const ARTE = [arte('recArClube', CLUBE), arte('recArCozinha', COZINHA, { status: '["ENTREGUE"]', entregue: true })];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

/** Um envio do Roteiro escrito: o escrito passa a enviado e a cópia do envio entra na fila, da Lúcia. */
function enviado(db, escrito, fila, meta) {
  const em = new Date().toISOString();
  db.prepare("UPDATE roteiros SET escrito = 'enviado' WHERE id = ?").run(escrito);
  db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em, escrito_de) VALUES (?, ?, 'Lúcia Mendes', 1, ?, '{\"type\":\"doc\",\"content\":[]}', ?, ?, ?)").run(fila, LUCIA, JSON.stringify({ redator: 'Lúcia Mendes', praca: 'SP', ...meta }), em, em, escrito);
}

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = {
    ARTE_producao: ARTE,
    atracoes: [],
    editores: [{ id: 'recEdTeo', fields: { editor: 'Téo Barreto', email: TEO } }],
    KEY_editores: [],
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } }],
  };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', atracoes: 'atracoes_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' }, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  const em = new Date().toISOString();
  for (const [email, nome, papel] of [[LUCIA, 'Lúcia Mendes', 'redator'], [TEO, 'Téo Barreto', 'editor']]) s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, ?, '', ?, 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, nome = excluded.nome, pracas = excluded.pracas").run(email, nome, papel, em);
  for (const email of [CHEFE, LUCIA, TEO]) await como(email)('/eu/tour', { method: 'POST' });
  // os Roteiros que a Lúcia começou no PROMeiro
  for (const [id, titulo] of [['esc-premios', 'Noite de Prêmios'], ['esc-clube', 'Clube do Riso'], ['esc-viagem', 'Viagem Sonora'], ['esc-cozinha', 'Cozinha Aberta']]) {
    const r = await como(LUCIA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo }) });
    assert.equal(r.status, 201, `o roteiro ${titulo}: ${await r.text()}`);
  }
  // três já enviados: o Clube e a Cozinha com a Produção ligada, a Viagem ainda na revisão
  enviado(s.db, 'esc-clube', 'fila-clube', { claquete: CLUBE, titulo: 'Clube do Riso', programa: 'Clube do Riso', dataExibicao: mais(hoje, 2) });
  enviado(s.db, 'esc-viagem', 'fila-viagem', { claquete: VIAGEM, titulo: 'Viagem Sonora', programa: 'Viagem Sonora', praca: 'RJ', dataExibicao: mais(hoje, 3) });
  enviado(s.db, 'esc-cozinha', 'fila-cozinha', { claquete: COZINHA, titulo: 'Cozinha Aberta', programa: 'Cozinha Aberta', dataExibicao: mais(hoje, 1) });
  s.db.prepare("UPDATE producoes SET roteiro_id = 'fila-clube' WHERE claquete = ?").run(CLUBE);
  s.db.prepare("UPDATE producoes SET roteiro_id = 'fila-cozinha' WHERE claquete = ?").run(COZINHA);
  return { s, como };
}

/** O Téo comenta no Clube e pede uma alteração no card dele: o Clube volta para a Lúcia. */
async function voltarOClube(s, como) {
  const r = await como(TEO)('/roteiros/esc-clube/comentarios', { method: 'POST', body: JSON.stringify({ texto: COMENTARIO, ancora: { trecho: 'BLOCO 2', antes: '', depois: '', pos: 0 } }) });
  assert.equal(r.status, 201, `o comentário: ${await r.text()}`);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLUBE).id;
  const a = await como(TEO)('/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, arte: ALTERACAO, acao: 'incluir', alteracao: true }) });
  assert.equal(a.status, 200, `a alteração: ${await a.text()}`);
}

async function abrir(b, s, email, { celular = false, modo = 'claro', largura = celular ? 390 : 1440 } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
  if (!SO_ANTES) await p.locator('.hoje-grupo[data-bloco="escrevendo"] .hoje-roteiro').first().waitFor({ timeout: 15000 });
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
const nomes = (p, bloco) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .vaga-y:not(.saindo) .hoje-roteiro`).evaluateAll((cs) => cs.map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
const item = (p, bloco, inicio) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .vaga-y:not(.saindo) .hoje-roteiro`, { has: p.locator('.prod-claquete', { hasText: inicio }) }).first();
const recolhido = (p) => p.locator('.hoje-grupo[data-bloco="ciclo"]').evaluate((b) => b.hasAttribute('data-recolhido'));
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
    // o bloco recolhido (O resto do ciclo) guarda os itens dobrados dentro dele: só os blocos abertos
    { onde: 'o bloco', itens: '.prod-card', bloco: '.hoje-grupo:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** Fica de olho no Hoje e, no primeiro commit em que `quando` vale (antes de qualquer quadro), mede em `window.__medida`.
    As animações do Escrevendo são paradas e postas no começo, no meio, a 1 ms do fim (`chegada`) e no fim, e o bloco
    medido em cada ponto: a medida não depende do relógio nem da carga da máquina (#639). Com `segurar`, as animações
    ficam paradas no meio, para a mudança seguinte chegar durante elas. `linhas`: quantas o `chegou` espera. */
const medirNoCommit = (p, quando, { segurar = false, linhas = 0 } = {}) =>
  p.evaluate(({ quando, segurar, linhas }) => {
    window.__medida = null;
    const bloco = (id) => document.querySelector(`.hoje-grupo[data-bloco="${id}"]`);
    const medir = () => ({ altura: bloco('escrevendo').getBoundingClientRect().height, voltou: bloco('voltou').getBoundingClientRect().top });
    const vale = {
      voltaram: () => bloco('escrevendo').querySelector('.hoje-roteiro'),
      // as linhas da lista somem (as que fecham a vaga sem movimento já não aparecem)
      sumiram: () => ![...bloco('escrevendo').querySelectorAll('.hoje-roteiro')].some((e) => e.offsetParent),
      chegou: () => bloco('escrevendo').querySelectorAll('.hoje-roteiro').length === linhas,
    }[quando];
    const olho = new MutationObserver(() => {
      if (!vale()) return;
      olho.disconnect();
      const animacoes = document.getAnimations().filter((a) => bloco('escrevendo').contains(a.effect.target));
      const duracao = Math.max(0, ...animacoes.map((a) => a.effect.getComputedTiming().endTime));
      for (const a of animacoes) a.pause();
      const em = (tempo) => {
        for (const a of animacoes) a.currentTime = tempo;
        return medir();
      };
      const pontos = [0, 0.5, 1].map((f) => em(f * duracao));
      const chegada = em(duracao - 1);
      if (segurar) em(duracao / 2);
      else for (const a of animacoes) a.play();
      window.__medida = { pontos, chegada, nada: !!bloco('escrevendo').querySelector('.nada-na-busca') };
    });
    olho.observe(document.querySelector('.hoje'), { subtree: true, childList: true, attributes: true });
  }, { quando, segurar, linhas });

const medida = async (p) => (await p.waitForFunction(() => window.__medida)).jsonValue();

/** As capturas da Lúcia no computador e no celular, claro e escuro: o ciclo recolhido e aberto. */
async function capturasDe(b, s, nome) {
  for (const celular of [false, true])
    for (const modo of temasDaRodada()) {
      const { ctx, p, erros } = await abrir(b, s, LUCIA, { celular, modo });
      const lugar = `${celular ? 'celular' : 'computador'}-${modo}`;
      if (!SO_ANTES) await coerente(p, `${nome} no ${lugar}`);
      await capturar(p, `${nome}-${lugar}`);
      if (!SO_ANTES) {
        await p.locator('.hoje-grupo[data-bloco="ciclo"] .hoje-bloco-cabeca').click();
        await p.waitForFunction(() => !document.querySelector('.hoje-grupo[data-bloco="ciclo"]')?.hasAttribute('data-recolhido'));
        await coerente(p, `${nome} com o ciclo aberto no ${lugar}`);
        await capturar(p, `${nome}-ciclo-aberto-${lugar}`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
}

/** Os estilos do Hoje de redator: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: LUCIA,
    abrir: (modo) => abrir(b, s, LUCIA, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await p.locator('.hoje-grupo[data-bloco="ciclo"] .hoje-bloco-cabeca').click();
      await p.waitForFunction(() => !document.querySelector('.hoje-grupo[data-bloco="ciclo"]')?.hasAttribute('data-recolhido'));
      await coerente(p, `o Hoje do redator no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-redator-computador-claro-${estilo}`);
    },
  });

async function rodar({ soOsEstilos = false } = {}) {
  const { s, como } = await montar();
  await voltarOClube(s, como);
  const b = await chromium.launch();
  try {
    if (soOsEstilos) {
      await estilos(b, s, como, true);
      return;
    }
    if (SO_ANTES) {
      await capturasDe(b, s, 'hoje-redator');
      console.log('ok: as capturas de antes em', CAPTURAS);
      return;
    }
    /* ---------- 1. os três blocos ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, LUCIA);
      assert.equal(await p.locator('.caminhos-do-topo > a[aria-current="page"]').getAttribute('aria-label'), 'Hoje');
      // o arranjo em colunas (hoje-colunas): Escrevendo e Voltou para você na primeira, O resto do ciclo na segunda
      assert.deepEqual(await pilhasDoArranjo(p), { demandas: ['escrevendo', 'voltou'], chegou: ['ciclo'], lado: [] });
      assert.deepEqual(await nomes(p, 'escrevendo'), ['Noite de Prêmios']);
      const noite = item(p, 'escrevendo', 'Noite');
      assert.match(await noite.innerText(), /Escrevendo\s+mexido/);
      await noite.getByRole('button', { name: 'Continuar' }).waitFor();
      await p.locator('.hoje-grupo[data-bloco="escrevendo"]').getByRole('button', { name: 'Novo roteiro' }).waitFor();
      // #638: o Continuar não é o botão preto (o principal, do Novo roteiro): tem o contorno, como o Produzir das linhas
      const fundo = (l) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
      const continuar = noite.getByRole('button', { name: 'Continuar' });
      assert.equal(await continuar.evaluate((e) => e.classList.contains('primario')), false, 'o Continuar sem o primario');
      assert.notEqual(await fundo(continuar), await fundo(p.locator('.hoje-grupo[data-bloco="escrevendo"]').getByRole('button', { name: 'Novo roteiro' })), 'o Continuar sem o fundo do principal');
      ok('o Continuar do Escrevendo com o contorno, sem o fundo do principal');
      assert.deepEqual(await nomes(p, 'voltou'), [CLUBE]);
      const clube = await item(p, 'voltou', 'Clube').innerText();
      assert.match(clube, /Produzindo/);
      assert.match(clube, /T[ée]o Barreto comentou/);
      assert.ok(clube.includes(`“${COMENTARIO}”`), 'o comentário do editor');
      assert.match(clube, /T[ée]o Barreto pediu uma alteração/);
      assert.ok(clube.includes(`“${ALTERACAO}”`), 'a alteração pedida');
      ok('Escrevendo (a Noite com o Continuar e o Novo roteiro) e Voltou para você (o Clube, com o comentário e a alteração)');
      // O resto do ciclo começa recolhido, com a conta
      assert.equal(await recolhido(p), true, 'O resto do ciclo começa recolhido');
      assert.equal(await p.locator('.hoje-grupo[data-bloco="ciclo"] .prod-grupo-chev').getAttribute('aria-expanded'), 'false');
      assert.match(await p.locator('.hoje-grupo[data-bloco="ciclo"] .hoje-bloco-cabeca').innerText(), /O resto do ciclo\s+2/);
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem o resumo da cabeça (hoje-colunas)');
      await coerente(p, 'os três blocos');
      await capturar(p, 'hoje-redator-computador-claro-conferido');
      /* ---------- 2. o ciclo abre e fecha ---------- */
      await p.locator('.hoje-grupo[data-bloco="ciclo"] .hoje-bloco-cabeca').click();
      await p.waitForFunction(() => !document.querySelector('.hoje-grupo[data-bloco="ciclo"]')?.hasAttribute('data-recolhido'));
      assert.deepEqual(await nomes(p, 'ciclo'), [VIAGEM, COZINHA]);
      assert.match(await item(p, 'ciclo', 'Viagem').innerText(), /Em revisão/);
      assert.match(await item(p, 'ciclo', 'Cozinha').innerText(), /Entregue/);
      await p.locator('.hoje-grupo[data-bloco="ciclo"] .prod-grupo-chev').click();
      await p.waitForFunction(() => document.querySelector('.hoje-grupo[data-bloco="ciclo"]')?.hasAttribute('data-recolhido'));
      ok('O resto do ciclo começa recolhido e abre e fecha pela cabeça (a Viagem em revisão, a Cozinha entregue)');
      /* ---------- 6. a busca ---------- */
      await p.keyboard.press('/');
      await p.keyboard.type('viagem');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="escrevendo"] .vaga-y:not(.saindo) .hoje-roteiro').length === 0);
      await quieta(p);
      assert.equal(await recolhido(p), false, 'com a busca, o ciclo mostra o que achou');
      assert.deepEqual(await nomes(p, 'ciclo'), [VIAGEM]);
      assert.deepEqual(await nomes(p, 'voltou'), []);
      await capturar(p, 'hoje-redator-busca-computador-claro');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="escrevendo"] .vaga-y:not(.saindo) .hoje-roteiro').length === 1);
      assert.equal(await recolhido(p), true, 'sem a busca, o ciclo volta a recolher');
      ok('a busca na lupa do topo filtra os blocos do Redator (e mostra o ciclo com o que achou)');
      /* ---------- 3. o Continuar ---------- */
      await noite.getByRole('button', { name: 'Continuar' }).click();
      await p.waitForFunction(() => location.hash === '#/roteiros/esc-premios');
      const voltar = p.locator('.escrita-voltar');
      await voltar.waitFor();
      assert.match(await voltar.innerText(), /Hoje/);
      await voltar.click();
      await p.locator('.hoje-grupo[data-bloco="escrevendo"] .hoje-roteiro').first().waitFor();
      ok('o Continuar abre a folha de escrita, e o voltar dela ("Hoje") volta ao Hoje');
      /* ---------- 4. o Novo roteiro ---------- */
      await p.locator('.hoje-grupo[data-bloco="escrevendo"]').getByRole('button', { name: 'Novo roteiro' }).click();
      await novoRoteiroNaEscrita(p);
      await p.waitForFunction(() => /^#\/roteiros\/[^/]+$/.test(location.hash) && location.hash !== '#/roteiros/esc-premios');
      await p.locator('.escrita-voltar').waitFor();
      assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM roteiros WHERE dono_email = ? AND escrito = 'sendo-escrito'").get(LUCIA).n, 2, 'o roteiro novo nasceu sendo escrito');
      // a folha que veio da etapa volta à Claquete (1670813b, 19/12), e a etapa volta ao Hoje
      assert.equal((await p.locator('.escrita-voltar').innerText()).trim(), 'Claquete');
      await p.locator('.escrita-voltar').click();
      await p.locator('.etapa-voltar').click();
      await p.locator('.hoje-grupo[data-bloco="escrevendo"] .hoje-roteiro').first().waitFor();
      ok('o Novo roteiro começa um roteiro e abre a folha, que volta à Claquete e dela ao Hoje');
      /* ---------- 5. o que voltou abre o escrito ---------- */
      await item(p, 'voltou', 'Clube').locator('.prod-claquete').click();
      await p.waitForFunction(() => location.hash === '#/roteiros/esc-clube');
      await p.locator('.escrita-voltar').waitFor();
      // ver os comentários tira o comentário (a alteração continua até ser feita)
      assert.equal((await como(LUCIA)('/roteiros/esc-clube/comentarios/visto', { method: 'POST' })).status, 200);
      await p.locator('.escrita-voltar').click();
      await p.locator('.hoje-grupo[data-bloco="voltou"] .hoje-roteiro').first().waitFor();
      await p.waitForTimeout(600);
      const depois = await item(p, 'voltou', 'Clube').innerText();
      assert.doesNotMatch(depois, /comentou/);
      assert.match(depois, /pediu uma alteração/);
      ok('o clique no que voltou abre o escrito; o comentário visto sai, a alteração fica');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // o comentário de volta, para as capturas
    await como(TEO)('/roteiros/esc-clube/comentarios', { method: 'POST', body: JSON.stringify({ texto: COMENTARIO, ancora: { trecho: 'BLOCO 2', antes: '', depois: '', pos: 0 } }) });
    // o roteiro novo em branco (sem título e sem texto) não entra nas listas
    s.db.prepare("DELETE FROM roteiros WHERE dono_email = ? AND escrito = 'sendo-escrito' AND id <> 'esc-premios'").run(LUCIA);

    /* ---------- 7. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) await capturasDe(b, s, 'hoje-redator');
    else
      for (const largura of [1440, 1024, 390]) {
        const { ctx, p, erros } = await abrir(b, s, LUCIA, { celular: largura === 390, largura });
        await conferirOArranjo(p, `o Hoje do redator a ${largura} px`);
        if (largura === 390) assert.ok(await conferirOBotaoAoLado(p, 'o Hoje do redator'), 'há item com o botão');
        await coerente(p, `o Hoje do redator a ${largura} px`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    await estilos(b, s, como, false);
    /* ---------- 8. a busca apagada (#639) ---------- */
    {
      // sem movimento, a busca sem achado troca as linhas pela frase no mesmo commit, sem o bloco vazio no meio
      const { ctx, p, erros } = await abrir(b, s, LUCIA);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.keyboard.press('/');
      await medirNoCommit(p, 'sumiram');
      await p.keyboard.type('zzz');
      assert.ok((await medida(p)).nada, 'com o movimento reduzido, a frase da busca entra no lugar das linhas na mesma hora');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // com 15 roteiros no Escrevendo (mais que as vagas animam de uma vez), o bloco volta a crescer numa animação
    for (let i = 1; i <= 14; i++) assert.equal((await como(LUCIA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: `esc-muitos-${i}`, titulo: `Chamada fictícia ${i}` }) })).status, 201);
    for (const reduzido of [false, true]) {
      const { ctx, p, erros } = await abrir(b, s, LUCIA);
      if (reduzido) await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.keyboard.press('/');
      await p.keyboard.type('zzz');
      await p.waitForFunction(() => !document.querySelector('.hoje-grupo[data-bloco="escrevendo"] .hoje-roteiro'));
      await quieta(p);
      const antes = await p.evaluate(() => ({ altura: document.querySelector('.hoje-grupo[data-bloco="escrevendo"]').getBoundingClientRect().height, voltou: document.querySelector('.hoje-grupo[data-bloco="voltou"]').getBoundingClientRect().top }));
      await medirNoCommit(p, 'voltaram');
      await p.keyboard.press('Control+A');
      await p.keyboard.press('Backspace');
      const { pontos } = await medida(p);
      for (const [onde, k] of [['a altura do Escrevendo', 'altura'], ['o topo do Voltou para você', 'voltou']]) {
        const [comeco, meio, fim] = pontos.map((q) => q[k]);
        assert.ok(fim - antes[k] > 500, `${onde}: muda bastante ao apagar a busca (de ${antes[k]} a ${fim})`);
        if (reduzido) assert.equal(comeco, fim, `${onde}: com o movimento reduzido, a troca é direta`);
        else {
          assert.ok(Math.abs(comeco - antes[k]) <= 2, `${onde}: começa de onde estava (${comeco}, antes ${antes[k]})`);
          assert.ok(meio > comeco + 5 && meio < fim - 5, `${onde}: no meio do caminho, entre as duas (${comeco}, ${meio}, ${fim})`);
        }
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // a mudança que chega no meio da animação: o bloco sai de onde está e chega à altura natural, sem salto no fim
    {
      const { ctx, p, erros } = await abrir(b, s, LUCIA);
      const seguiu = async (caso, [, parado]) => {
        const { pontos, chegada } = await medida(p);
        const [comeco, , fim] = pontos;
        for (const [onde, k] of [['a altura do Escrevendo', 'altura'], ['o topo do Voltou para você', 'voltou']]) {
          assert.ok(Math.abs(comeco[k] - parado[k]) <= 2, `${caso}: ${onde} segue de onde estava (${comeco[k]}, parado em ${parado[k]})`);
          assert.ok(Math.abs(chegada[k] - fim[k]) <= 2, `${caso}: ${onde} chega sem salto (${chegada[k]} a 1 ms do fim, ${fim[k]} no fim)`);
        }
      };
      await p.keyboard.press('/');
      await medirNoCommit(p, 'sumiram', { segurar: true });
      await p.keyboard.type('zzz');
      const sumindo = (await medida(p)).pontos;
      await medirNoCommit(p, 'voltaram', { segurar: true });
      await p.keyboard.press('Control+A');
      await p.keyboard.press('Backspace');
      await seguiu('a busca trocada no meio', sumindo);
      const voltando = (await medida(p)).pontos;
      // uma linha só, que sem a animação em curso abriria apenas a vaga dela
      await medirNoCommit(p, 'chegou', { linhas: 16 });
      assert.equal((await como(LUCIA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'esc-no-meio', titulo: 'Chamada que chegou no meio' }) })).status, 201);
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await seguiu('a linha nova no meio', voltando);
      await quieta(p);
      assert.equal(await p.locator('.hoje-grupo[data-bloco="escrevendo"] .hoje-grupo-corpo').evaluate((e) => e.style.height), '', 'no fim, o corpo não fica com a altura presa');
      // a primeira leitura, com as 16 linhas de uma vez, entra direto
      await p.addInitScript(() => {
        new MutationObserver((_, olho) => {
          const corpo = document.querySelector('.hoje-grupo[data-bloco="escrevendo"] .hoje-grupo-corpo');
          if (!corpo?.querySelector('.hoje-roteiro')) return;
          olho.disconnect();
          window.__primeira = { linhas: corpo.querySelectorAll('.hoje-roteiro').length, animacoes: corpo.getAnimations().length };
        }).observe(document, { subtree: true, childList: true });
        // #651: as alturas em que o Novo roteiro esteve à vista, quadro a quadro
        window.__novo = new Set();
        const olhar = () => {
          const botao = document.querySelector('.hoje .novo-roteiro');
          if (botao && getComputedStyle(botao).visibility === 'visible') window.__novo.add(Math.round(botao.getBoundingClientRect().top + scrollY));
          requestAnimationFrame(olhar);
        };
        requestAnimationFrame(olhar);
      });
      await p.reload();
      assert.deepEqual(await (await p.waitForFunction(() => window.__primeira)).jsonValue(), { linhas: 16, animacoes: 0 }, 'o primeiro carregamento entra direto, sem animar a altura');
      await p.waitForTimeout(600);
      const topos = await p.evaluate(() => [...window.__novo]);
      // a tela entra subindo alguns pixels; o salto de antes era de uma linha ou mais
      assert.ok(topos.length && Math.max(...topos) - Math.min(...topos) <= 4, `o Novo roteiro nasce no lugar em que fica: ${topos}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    ok('a mudança no meio da animação (a busca trocada, a linha nova) segue até a altura certa, e o primeiro carregamento entra direto');
    ok('a busca apagada: o bloco cresce e o de baixo desliza; com o movimento reduzido, direto, e a busca sem achado também');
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
      console.log('ok: os blocos do Redator no Hoje (#273)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
