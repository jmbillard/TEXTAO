// Ponta a ponta dos blocos do Produtor do design no Hoje (#274), rodado à parte do vitest:
// `PARTE=produtor-do-design npm run e2e:hoje` (a parte `produtor-do-design` do `e2e:hoje`).
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias. A Vera é a Produtora do design; a Nina e a Duda, designers. Pela escala da arte, a Vera
// e a Nina trabalham hoje na Manhã e a Duda está de folga. A Vera tem dois cards (um atrasado); a Duda, um atrasado; a
// Nina, um em Produzindo, um na Entrada e um entregue hoje; a Nina e a Duda dividem um em Produzindo (#573); dois
// chegaram sem designer (um atrasado).
// Confere, no navegador:
// 1. a Vera cai no Hoje com as Demandas na primeira coluna e o Panorama, A equipe hoje e o Sem designer na segunda, sem
//    o resumo na cabeça; os números
//    do Panorama contam a equipe inteira (3 atrasadas, 2 sem designer, 5 produzindo, 1 entregue hoje); o card atrasado
//    dela é a linha curta "seu" e o do Sem designer, a linha curta "sem designer"; o da Duda vem inteiro, com "Duda ausente
//    hoje"; nenhum card aparece inteiro duas vezes;
// 2. a linha curta abre o card (#573); o número "sem designer" leva às Produções com o filtro "sem designer" ligado;
// 3. A equipe hoje: a Duda (de folga, com o card atrasado) primeiro, à vista; o turno da Nina e da Vera; a carga de cada
//    um (a peça da cabeça dos grupos das Produções), com a Entrada à parte de Produzindo e as artes (#573); o card
//    dividido conta para a Nina e para a Duda e uma vez no total da equipe, que fecha com o Panorama; o "você" na
//    linha da Vera;
// 4. o Atribuir: o balão de sempre (o do "+" dos designers do card aberto), com o dia e a carga na nota; escolher a Nina
//    tira o card do Sem designer (a vaga fecha), com a caixinha do desfazer, e a carga da Nina sobe; o desfazer devolve;
// 5. o Produzir, ao lado do Atribuir, leva o card às Demandas; o desfazer devolve;
// 6. a busca na lupa do topo filtra o Panorama e a equipe;
// 7. as checagens do coerencia.cjs (nada de check verde, risco reto, letra à mão, unha, barra sobre canto arredondado,
//    nada sai do bloco) e nada vaza, no Clássico claro; o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, nenhuma
//    estica, os cartões de grupo, nada rola para o lado) (os 5 estilos, no claro e no escuro, rodam na volta do `e2e:temas` no modo visual, pelo `estilos.cjs`).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=produtor-do-design npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o computador e o celular, claro e escuro, o balão do Atribuir e
// uma por estilo no computador claro. Com SO=antes, só as capturas da tela como ela está (para o antes e depois de
// outra versão do código), sem as conferências.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { letraAMao, movimentoDaVaga, riscosRetos, rolagemNosCantos, sobreposicoes, textosInclinados, vagaSemSalto, semCheckVerde, semUnha, semRolagemDeLado, segurarOPrazoDoDesfazer, desfazerNaCaixinha } = require('../coerencia.cjs');
const { temasDaRodada } = require('../variantes.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { conferirOArranjo, pilhasDoArranjo } = require('./arranjo.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=produtor-do-design npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_ANTES = process.env.SO === 'antes';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VERA = 'vera.antunes@exemplo.com';
const NINA = 'nina.prado@exemplo.com';
const DUDA = 'duda.farias@exemplo.com';

const DIA = 86_400_000;
const agora = Date.now();
const hoje = new Date(agora).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const BOLA = `Bola Rolando ${dm(-1)} SP`;
const BOLA2 = `Bola Rolando ${dm(1)} SP`;
const FEIRA = `Feira do Livro ${dm(0)} SP`;
const VIAGEM = `Viagem Sonora ${dm(3)} SP`;
const MARATONA = `Maratona de Verão ${dm(2)} SP`;
const NOITE = `Noite de Prêmios ${dm(5)} SP`;
const SESSAO = `Sessão Retrô ${dm(0)} SP`;
const DUETO = `Dueto Final ${dm(4)} SP`;
const ESTREIA = `Estreia Sul ${dm(6)} SP`;

const ARTE = [
  linha('recP1', { card_ID: card(1), claquete: BOLA, artes: 'HOJE | AO VIVO', status: '["PRODUZINDO"]', designers: '["Vera Antunes"]', data_entrada: ha(2) }),
  linha('recP2', { card_ID: card(2), claquete: BOLA2, artes: 'AMANHÃ', status: '["PRODUZINDO"]', designers: '["Vera Antunes"]', data_entrada: ha(1) }),
  linha('recP3', { card_ID: card(3), claquete: FEIRA, artes: 'HOJE', status: '["PRODUZINDO"]', designers: '["Duda Farias"]', data_entrada: ha(2) }),
  linha('recP4', { card_ID: card(4), claquete: NOITE, artes: 'VINHETA | HOJE', status: '["PRODUZINDO"]', designers: '["Nina Prado"]', data_entrada: ha(1) }),
  linha('recP5', { card_ID: card(5), claquete: SESSAO, artes: 'HOJE', status: '["PRODUZINDO"]', designers: '["Nina Prado"]', data_entrada: ha(3) }),
  linha('recP6', { card_ID: card(6), claquete: MARATONA, artes: 'HOJE | AMANHÃ', data_entrada: ha(1) }),
  linha('recP7', { card_ID: card(7), claquete: VIAGEM, artes: 'VINHETA', data_entrada: ha(0.2) }),
  // #573: o card de dois designers (a Nina e a Duda) e o da Nina ainda na Entrada
  linha('recP8', { card_ID: card(8), claquete: DUETO, artes: 'HOJE | VINHETA', status: '["PRODUZINDO"]', designers: '["Nina Prado","Duda Farias"]', data_entrada: ha(1) }),
  linha('recP9', { card_ID: card(9), claquete: ESTREIA, artes: 'HOJE', designers: '["Nina Prado"]', data_entrada: ha(0.5) }),
];
const DESIGNERS = [
  { id: 'recDesVera', fields: { designer: 'Vera Antunes', email: VERA, designer_ID: 'membroVera', status: 'ativo' } },
  { id: 'recDesNina', fields: { designer: 'Nina Prado', email: NINA, designer_ID: 'membroNina', status: 'ativo' } },
  { id: 'recDesDuda', fields: { designer: 'Duda Farias', email: DUDA, designer_ID: 'membroDuda', status: 'ativo' } },
];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: [], EDICAO_producao: [], redatores: [], KEY_redatores: [], editores: [], KEY_editores: [] };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const checklists = new Map();
  let nItem = 0;
  const itensDe = (id) => {
    if (!checklists.has(id)) checklists.set(id, String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name) => ({ id: `item${++nItem}`, name, state: 'incomplete' })));
    return checklists.get(id);
  };
  // o Trello de mentira: o checklist das artes, o card e o resto respondido vazio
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
  for (const e of [CHEFE, VERA, NINA, DUDA]) await como(e)('/eu');
  for (const e of [VERA, NINA, DUDA]) await como(e)('/eu/tour', { method: 'POST' });
  for (const [email, nome, papel] of [[VERA, 'Vera Antunes', 'produtor'], [NINA, 'Nina Prado', 'designer'], [DUDA, 'Duda Farias', 'designer']]) {
    const r = await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, nome, papel }) });
    assert.equal(r.status, 200, `o papel de ${nome}`);
  }
  // a carga das Produções depois das pessoas e dos papéis, como antes: começar do zero (#375: o recarregar só roda
  // com o PROMeiro vazio; a carga da subida veio antes deles)
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await como(CHEFE)('/producoes/recarregar', { method: 'POST' })).status, 200, 'a carga das Produções');
  const id = (inicio) => s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(inicio).id;
  const prazo = (claquete, instante) => s.db.prepare('UPDATE producoes SET prazo_em = ? WHERE id = ?').run(instante, id(claquete));
  // as atrasadas: a da Vera (ontem), a da Duda (hoje cedo) e a Maratona, sem designer (anteontem)
  prazo(BOLA, ha(1));
  prazo(FEIRA, ha(0.1));
  prazo(MARATONA, ha(2));
  prazo(BOLA2, new Date(agora + DIA).toISOString());
  // a Sessão Retrô da Nina, entregue hoje
  s.db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE id = ?").run(new Date(agora - 60_000).toISOString(), id(SESSAO));
  // #573: a Estreia da Nina ainda na Entrada (a carga põe em Produzindo o card com designer)
  s.db.prepare("UPDATE producoes SET etapa = 'entrada' WHERE id = ?").run(id(ESTREIA));
  // a escala da arte: a Vera e a Nina na Manhã todos os dias; a Duda também, mas de folga hoje
  for (const email of [VERA, NINA, DUDA]) assert.equal((await como(CHEFE)('/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }) })).status, 200);
  assert.equal((await como(CHEFE)('/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: DUDA, tipo: 'folga', de: hoje }) })).status, 201);
  return { s, como, id };
}

async function abrir(b, s, { celular = false, modo = 'claro', email = VERA, largura = celular ? 390 : 1440, semEsperar = false, segurarOPrazo = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  if (segurarOPrazo) await segurarOPrazoDoDesfazer(ctx);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  await p.locator('.hoje-cabeca h1').waitFor({ timeout: 15000 });
  if (semEsperar) return { ctx, p, erros };
  await p.locator('[data-bloco="meus"] .prod-card').first().waitFor({ timeout: 15000 });
  if (!SO_ANTES && email === VERA) await p.locator('.hoje-grupo[data-bloco="equipe"] .hoje-pessoa').first().waitFor({ timeout: 15000 });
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
const claquetes = (p, bloco) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .prod-card`).evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent?.trim() ?? ''));
const item = (p, bloco, inicio) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .vaga-y:not(.saindo) .prod-card`, { has: p.locator('.prod-claquete', { hasText: inicio }) }).first();
const curtas = (p) => p.locator('.hoje-grupo[data-bloco="panorama"] .vaga-y:not(.saindo) .hoje-curta').evaluateAll((ls) => ls.map((l) => [l.querySelector('.prod-claquete').textContent.trim(), l.querySelector('.hoje-curta-marca').textContent.trim()]));
const pessoas = (p) => p.locator('.hoje-grupo[data-bloco="equipe"] .vaga-y:not(.saindo) .hoje-pessoa').evaluateAll((ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim()));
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
    { onde: 'o bloco', itens: '.prod-card, .hoje-curta, .hoje-pessoa, .hoje-numero', bloco: '.hoje-grupo:not([data-recolhido])' },
    { onde: 'o item', filhos: '.prod-card.item', exceto: 'bolinha-estado' },
    { onde: 'a pessoa', filhos: '.hoje-pessoa' },
    { onde: 'a linha curta', filhos: '.hoje-curta', exceto: 'bolinha-estado' },
  ];
  assert.deepEqual(await sobreposicoes(p, regras), [], `${onde}: nada se sobrepõe nem sai do bloco`);
}

/** As capturas da Vera no computador e no celular, claro e escuro. */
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

/** Os estilos do Hoje de Produtor do design: as 10 combinações (`completa`, na volta do `e2e:temas`) ou só o Clássico no claro. */
const estilos = (b, s, como, completa) =>
  percorrerOsEstilos({
    completa,
    como,
    email: VERA,
    abrir: (modo) => abrir(b, s, { modo }),
    conferir: async (p, { estilo, tema }) => {
      await coerente(p, `o Hoje da Produtora do design no ${estilo} ${tema}`);
      if (estilo !== 'classico' && tema === 'claro') await capturar(p, `hoje-produtora-do-design-computador-claro-${estilo}`);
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
      await capturasDe(b, s, 'hoje-produtora-do-design');
      console.log('ok: as capturas de antes em', CAPTURAS);
      return;
    }
    /* ---------- 1. os blocos, o Panorama e as linhas curtas ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { segurarOPrazo: true });
      // o arranjo em colunas (hoje-colunas): as Demandas e A equipe hoje na primeira; o Panorama e o Sem designer na segunda
      assert.deepEqual(await pilhasDoArranjo(p), { demandas: ['meus', 'equipe'], chegou: ['panorama', 'semdesigner'], lado: [] });
      assert.equal(await p.locator('.hoje-grupo[data-bloco="chegou"]').count(), 0, 'o Sem designer no lugar do Chegou');
      const numeros = await p.locator('.hoje-numero').evaluateAll((ns) => ns.map((n) => n.innerText.replace(/\s+/g, ' ').trim()));
      assert.deepEqual(numeros, ['3 atrasadas', '2 sem designer', '5 produzindo', '1 entregue hoje']);
      assert.deepEqual(await curtas(p), [[MARATONA, 'sem designer'], [BOLA, 'seu']]);
      assert.deepEqual(await claquetes(p, 'panorama'), [FEIRA]);
      assert.match(await item(p, 'panorama', 'Feira').innerText(), /Duda ausente hoje/);
      assert.equal(await item(p, 'panorama', 'Feira').locator('.prod-acoes').count(), 0, 'o card de outra pessoa sem os botões da etapa');
      assert.deepEqual((await claquetes(p, 'meus')).sort(), [BOLA, BOLA2].sort());
      assert.deepEqual((await claquetes(p, 'semdesigner')).sort(), [MARATONA, VIAGEM].sort());
      // nenhum card inteiro duas vezes
      const todos = await p.locator('.hoje-arranjo .vaga-y:not(.saindo) .prod-card').evaluateAll((cs) => cs.map((c) => c.dataset.producao));
      assert.equal(new Set(todos).size, todos.length, 'nenhum card repetido');
      assert.equal(await p.locator('.hoje-resumo').count(), 0, 'sem o resumo da cabeça (hoje-colunas)');
      ok('as Demandas na primeira coluna e o Panorama, A equipe hoje e o Sem designer na segunda; os números da equipe inteira');
      ok('o card seu é a linha curta "seu"; o do Sem designer, a linha curta dele; o da Duda inteiro, "Duda ausente hoje"');
      await coerente(p, 'o Hoje da Produtora do design');
      await capturar(p, 'hoje-produtora-do-design-computador-claro-inteira');

      /* ---------- 2. a linha curta abre o card (#573) ---------- */
      for (const [marca, inicio] of [['seu', 'Bola Rolando'], ['sem designer', 'Maratona']]) {
        await p.locator('.hoje-grupo[data-bloco="panorama"] .hoje-curta', { hasText: marca }).click();
        const aberto = p.locator('[role="dialog"]', { has: p.locator('.cu-cabeca') });
        await aberto.waitFor();
        assert.match(await aberto.locator('.cu-cabeca').innerText(), new RegExp(inicio, 'i'));
        await p.keyboard.press('Escape');
        await aberto.waitFor({ state: 'detached' });
      }
      ok('a linha curta do Panorama abre o card (o seu, o do Sem designer)');

      /* ---------- 3. A equipe hoje (#573: a Entrada à parte, as artes, o card dividido) ---------- */
      const equipe = await pessoas(p);
      assert.equal(equipe.length, 3);
      assert.equal(equipe[0], 'DF Duda Farias de folga · 1 card com Nina 0 na Entrada 2 produzindo 1 atrasada 0 de 3 artes');
      assert.equal(equipe[1], 'NP Nina Prado Manhã, 7h–16h · 1 card com Duda 1 na Entrada 2 produzindo 0 de 5 artes');
      // #394: a Vera é Produtora do design, que não bate ponto: trabalha o dia, sem turno
      assert.equal(equipe[2], 'VA Vera Antunes você trabalha 0 na Entrada 2 produzindo 1 atrasada 0 de 3 artes');
      const total = (await p.locator('.hoje-equipe-total').innerText()).replace(/\s+/g, ' ').trim();
      assert.equal(total, 'Na equipe 1 na Entrada 5 produzindo 2 atrasadas 0 de 9 artes o card dividido conta uma vez');
      ok('A equipe hoje pela escala: a Duda de folga com o card atrasado primeiro, o turno e o "você"; a Entrada à parte de Produzindo e as artes');
      ok('o card da Nina e da Duda conta para cada uma e uma vez no total, que fecha com o "5 produzindo" do Panorama');

      /* ---------- 4. o Atribuir, com o desfazer ---------- */
      const viagem = item(p, 'semdesigner', 'Viagem');
      const botoes = await viagem.locator('.prod-acoes button').evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
      assert.deepEqual(botoes, ['Atribuir', 'Produzir'], 'o Atribuir e o Produzir lado a lado');
      await viagem.getByRole('button', { name: /^Atribuir/ }).click();
      const balao = p.getByRole('dialog', { name: 'Atribuir um designer' });
      await balao.waitFor();
      const opcoes = await balao.locator('li button').evaluateAll((bs) => bs.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
      assert.deepEqual(opcoes, ['Duda Farias de folga · 2 cards', 'Nina Prado 7h–16h · 3 cards', 'Vera Antunes você · trabalha · 2 cards']); // #394: a produtora não bate ponto
      await capturar(p, 'hoje-produtora-do-design-atribuir-computador-claro', false);
      const seletor = await p.locator('.hoje-grupo[data-bloco="semdesigner"] .prod-card').evaluateAll((cs) => cs.find((c) => c.querySelector('.prod-claquete').textContent.includes('Viagem')).dataset.producao);
      const medida = await movimentoDaVaga(p, { item: `.hoje-grupo[data-bloco="semdesigner"] .prod-card[data-producao="${seletor}"]`, vizinho: '.hoje-grupo[data-bloco="semdesigner"] .vaga-y:first-child', acao: () => balao.locator('li button', { hasText: 'Nina Prado' }).click() });
      assert.deepEqual(vagaSemSalto(medida), [], 'a vaga do Sem designer fecha aos poucos');
      await p.locator('.desfazer', { hasText: 'Você atribuiu Nina Prado' }).waitFor();
      assert.deepEqual(await claquetes(p, 'semdesigner'), [MARATONA]);
      await p.waitForFunction(() => / 2 na Entrada /.test(document.querySelector(`.hoje-pessoa[data-pessoa="nina.prado@exemplo.com"]`).innerText.replace(/\s+/g, ' ')));
      ok('o Atribuir: o balão de sempre com o dia e a carga; o card sai do Sem designer e a carga da Nina sobe');
      await coerente(p, 'depois do Atribuir');
      await desfazerNaCaixinha(p);
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-grupo[data-bloco="semdesigner"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Viagem')));
      await p.waitForFunction(() => / 1 na Entrada /.test(document.querySelector(`.hoje-pessoa[data-pessoa="nina.prado@exemplo.com"]`).innerText.replace(/\s+/g, ' ')));
      const dela = await (await como(CHEFE)(`/producoes/aberta?producao=${seletor}`)).json();
      assert.deepEqual(dela.card?.designers ?? dela.designers ?? [], [], 'o desfazer tirou a Nina no servidor');
      ok('o desfazer do Atribuir devolve o card ao Sem designer');

      /* ---------- 5. o Produzir, com o desfazer ---------- */
      await item(p, 'semdesigner', 'Viagem').getByRole('button', { name: 'Produzir' }).click();
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-grupo[data-bloco="meus"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Viagem')));
      await desfazerNaCaixinha(p);
      await p.waitForFunction(() => [...document.querySelectorAll('.hoje-grupo[data-bloco="semdesigner"] .vaga-y:not(.saindo) .prod-claquete')].some((e) => e.textContent.includes('Viagem')));
      ok('o Produzir leva o card às Demandas; o desfazer devolve');

      /* ---------- 6. a busca na lupa do topo ---------- */
      await p.keyboard.press('/');
      await p.keyboard.type('duda');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="equipe"] .vaga-y:not(.saindo) .hoje-pessoa').length === 1);
      await quieta(p);
      assert.deepEqual(await claquetes(p, 'panorama'), [FEIRA]);
      assert.deepEqual(await curtas(p), []);
      assert.equal((await pessoas(p)).length, 1);
      await capturar(p, 'hoje-produtora-do-design-busca-computador-claro');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.querySelectorAll('.hoje-grupo[data-bloco="equipe"] .vaga-y:not(.saindo) .hoje-pessoa').length === 3);
      ok('a busca na lupa do topo filtra o Panorama e a equipe');

      /* ---------- 6b. o número "sem designer" leva às Produções filtradas (#573) ---------- */
      await p.locator('.hoje-numero[data-numero="sem-designer"]').click();
      await p.waitForFunction(() => location.hash === '#/designer/producoes');
      const pilula = p.locator('[aria-label="Filtrar as produções"] button[aria-pressed="true"]');
      await pilula.first().waitFor({ timeout: 15000 });
      const ligados = await pilula.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.textContent.replace(/\s+/g, ' ').trim()));
      assert.ok(ligados.length > 0 && ligados.every((t) => /^sem designer/.test(t)), `só o "sem designer" ligado: ${ligados}`);
      await capturar(p, 'producoes-pelo-panorama-sem-designer-computador-claro', false);
      ok('o número "sem designer" do Panorama leva às Produções com o filtro ligado, à vista');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 7. o designer sem a escala da arte continua com o Chegou ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { email: NINA });
      await p.locator('.hoje-grupo[data-bloco="chegou"]').waitFor();
      assert.equal(await p.locator('.hoje-grupo[data-bloco="panorama"], .hoje-grupo[data-bloco="equipe"], .hoje-grupo[data-bloco="semdesigner"]').count(), 0);
      ok('a designer (sem a escala da arte) continua com Chegou e Demandas, nas colunas');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 7b. #624: o que não carregou não é o vazio ---------- */
    {
      // a Chefe, Administradora sem linha na tabela de designers, distribui a arte: o Panorama e o Sem designer contam
      const { ctx, p, erros } = await abrir(b, s, { email: CHEFE, semEsperar: true });
      const semDesigner = p.locator('.hoje-grupo[data-bloco="semdesigner"]');
      await semDesigner.locator('.hoje-lista > li').first().waitFor({ timeout: 15000 });
      assert.equal(await semDesigner.locator('.hoje-lista > li').count(), 2, 'os dois cards sem designer');
      assert.match(await p.locator('[data-numero="sem-designer"]').innerText(), /^2\s/);
      ok('a Administradora sem nome de designer vê o Panorama e o Sem designer com os cards (A-F1)');
      // sem o Panorama na resposta, os três blocos dizem que não deu para contar, sem contador
      await ctx.route('**/api/inicio', async (r) => {
        const resposta = await r.fetch();
        // a resposta de antes do #624: sem o Panorama e a equipe, e o Sem designer vazio
        const { panorama: _p, equipe: _e, totalDaEquipe: _t, ...resto } = await resposta.json();
        await r.fulfill({ response: resposta, json: { ...resto, chegou: [] } });
      });
      await p.reload();
      await p.locator('.hoje-grupo[data-bloco="panorama"] .vazio-a-mao').first().waitFor({ timeout: 15000 });
      for (const bloco of ['panorama', 'equipe', 'semdesigner']) {
        const g = p.locator(`.hoje-grupo[data-bloco="${bloco}"]`);
        assert.equal(await g.locator('.vazio-a-mao').innerText(), 'não deu para contar', `o ${bloco} sem o dado`);
        assert.equal(await g.locator('.prod-conta').count(), 0, `o ${bloco} sem contador`);
      }
      ok('sem o dado do servidor, o Panorama, A equipe hoje e o Sem designer dizem que não deu para contar, nunca "nada"');
      // com erro, a FalhaDaLeitura da Pauta, sem contador nos blocos; o "Tentar de novo" relê
      await ctx.unroute('**/api/inicio');
      await ctx.route('**/api/inicio', (r) => r.fulfill({ status: 500, json: { erro: 'Falha fictícia do servidor.' } }));
      await p.reload();
      const falha = p.locator('.falha-da-leitura');
      await falha.waitFor({ timeout: 15000 });
      assert.match(await falha.innerText(), /Falha fictícia do servidor\.\s+Tentar de novo/);
      assert.equal(await p.locator('.hoje-grupo .prod-conta').count(), 0, 'nenhum contador sem a leitura');
      // #636: a Administradora sem o nome de designer não vê as Demandas, nem com a leitura que falhou
      assert.equal(await p.locator('.hoje-grupo[data-bloco="meus"]').count(), 0, 'sem as Demandas');
      await ctx.unroute('**/api/inicio');
      await falha.getByRole('button', { name: 'Tentar de novo' }).click();
      await semDesigner.locator('.hoje-lista > li').first().waitFor({ timeout: 15000 });
      assert.equal(await falha.count(), 0, 'a falha sai depois da leitura');
      ok('com erro, a frase e o "Tentar de novo", sem "0" nos blocos; tentar de novo traz os blocos (A-F3)');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 8. as capturas, o celular e o Clássico ---------- */
    if (CAPTURAS) await capturasDe(b, s, 'hoje-produtora-do-design');
    else
      for (const largura of [1440, 1024, 820, 390]) {
        const { ctx, p, erros } = await abrir(b, s, { celular: largura === 390, largura });
        await conferirOArranjo(p, `o Hoje da Produtora do design a ${largura} px`);
        await coerente(p, `o Hoje da Produtora do design a ${largura} px`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    await estilos(b, s, como, false);
    ok('o arranjo a 1440, 1024 e 390 px (3, 2 e 1 coluna, os cartões de grupo) e o Clássico claro: as checagens de coerência e nada vaza');

    /* ---------- 9. sem o nome de designer ligado (#636): a Produtora sem as Demandas, a Designer com elas ---------- */
    {
      // a Rosa, Produtora do design, e a Tati, Designer, sem linha na tabela de designers (a Tati acabou de ganhar o papel)
      const ROSA = 'rosa.lemos@exemplo.com';
      const TATI = 'tati.melo@exemplo.com';
      for (const [email, nome, papel] of [[ROSA, 'Rosa Lemos', 'produtor'], [TATI, 'Tati Melo', 'designer']]) {
        await como(email)('/eu');
        await como(email)('/eu/tour', { method: 'POST' });
        assert.equal((await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, nome, papel }) })).status, 200, `o papel de ${nome}`);
      }
      // carregando (o /api/inicio atrasado) e lido: os mesmos blocos, nenhum aparece para sumir
      const blocosDe = (p) => p.locator('.hoje-arranjo').evaluate((m) => [...m.querySelectorAll('.hoje-grupo')].filter((g) => !g.closest('.saindo')).map((g) => g.dataset.bloco));
      for (const [email, esperados, lido] of [[ROSA, ['equipe', 'panorama', 'semdesigner'], '[data-bloco="equipe"] .hoje-pessoa'], [TATI, ['meus', 'chegou'], '[data-bloco="chegou"] .prod-card']]) {
        const { ctx, p, erros } = await abrir(b, s, { email, semEsperar: true });
        let soltar;
        const presa = new Promise((ok) => (soltar = ok));
        await ctx.route('**/api/inicio', async (r) => {
          await presa;
          await r.continue();
        });
        await p.reload();
        await p.locator('.hoje-grupo').first().waitFor({ timeout: 15000 });
        const carregando = await blocosDe(p);
        soltar();
        await p.locator(lido).first().waitFor({ timeout: 15000 });
        await quieta(p);
        assert.deepEqual(carregando, esperados, `${email}: carregando, os blocos do papel`);
        assert.deepEqual(await blocosDe(p), esperados, `${email}: lido, os mesmos blocos`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      // a Designer sem o nome vê o Chegou de verdade (a Entrada sem designer), não um "nada"
      {
        const { ctx, p } = await abrir(b, s, { email: TATI, semEsperar: true });
        await p.locator('.hoje-grupo[data-bloco="chegou"] .prod-card').first().waitFor({ timeout: 15000 });
        assert.deepEqual((await claquetes(p, 'chegou')).sort(), [MARATONA, VIAGEM].sort(), 'o Chegou da Tati');
        ok('a Designer sem o nome ligado vê as Demandas e o Chegou com a Entrada sem designer');
        // #630: com a leitura que falhou, as Demandas (o corpo de cards) ficam sem a faixa vazia embaixo da cabeça
        await ctx.route('**/api/inicio', (r) => r.fulfill({ status: 500, json: { erro: 'Falha fictícia do servidor.' } }));
        await p.reload();
        await p.locator('.falha-da-leitura').waitFor({ timeout: 15000 });
        assert.equal(await p.locator('.hoje-grupo[data-bloco="meus"] .hoje-grupo-corpo').evaluate((c) => Math.round(c.getBoundingClientRect().height)), 0, 'as Demandas sem a faixa vazia');
        ok('com a leitura que falhou, as Demandas sem a faixa vazia embaixo da cabeça (#630)');
        await ctx.close();
      }
      // nenhuma coluna vazia: a Rosa não tem bloco dela, só os da equipe, e nenhum aviso
      for (const largura of [1440, 1024, 820, 390]) {
        const { ctx, p, erros } = await abrir(b, s, { email: ROSA, celular: largura === 390, largura, semEsperar: true });
        await p.locator('.hoje-grupo[data-bloco="equipe"] .hoje-pessoa').first().waitFor({ timeout: 15000 });
        await quieta(p);
        await conferirOArranjo(p, `o Hoje da Produtora do design sem o nome a ${largura} px`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
      ok('a Produtora sem o nome: carregando e lido, os mesmos blocos, e nenhuma coluna vazia a 1440, 1024 e 390 px');
    }
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { rodar };

if (require.main === module)
  rodar().then(
    () => {
      console.log('ok: os blocos do Produtor do design no Hoje (#274)');
      process.exit(0);
    },
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
