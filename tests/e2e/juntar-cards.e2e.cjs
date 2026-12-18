// Ponta a ponta do Juntar cards (#495), rodado à parte do vitest: `npm run e2e:juntar-cards`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// no SP, a Novela entregue (HOJE e AMANHÃ feitas, da Ana) e a mesma chamada escrita de outro jeito, num segundo card
// (CHROMA por fazer, do Caio), e um Jornal que não tem nada com elas. Tudo fictício.
// - No card aberto: a Ana abre o segundo card e escolhe "Juntar a outro card" no menu "…". O diálogo sugere a Novela
//   (a mesma chamada) e a busca acha o Jornal; escolher a Novela mostra os dois cards lado a lado e o que acontece em
//   cada sistema. Juntar fecha o card, o segundo card sai do quadro, a Novela fica com as três artes e volta para a
//   Entrada; no Trello, o segundo card fica arquivado, com o comentário, e a Novela ganha o item. O Desfazer da caixinha
//   devolve tudo.
// - Nas Duplicadas: o Administrador abre o caso; o Juntar do segundo card abre a confirmação embaixo dele; juntar fecha
//   o caso, e o Desfazer o devolve.
// - Sem unha, sem check verde, nada vaza para o lado. Com CAPTURAS=pasta, no computador (1440) e no celular (390), no
//   claro e no escuro: o menu com a ação, a escolha do destino, a confirmação, o quadro depois e o desfeito.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:juntar-cards
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela, abrirCard } = require('./chegar.cjs');
const { itensDoMenuDoCard, noMenuDoCard, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada, visual } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:juntar-cards');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const ANA = 'ana.souza@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dia = mais(hoje, 3);
const [D, M] = [Number(dia.slice(8)), Number(dia.slice(5, 7))];
const NOVELA = `Novela Sinfonia ${D}/${M} SP`;
const OUTRA = `NOVELA SINFONIA ${D}-${M} SP`;
const JORNAL = `Jornal da Noite ${D}/${M} SP`;
const ha = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
const arte = (id, n, claquete, o) => ({ id, fields: { card_ID: card(n), claquete, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: '[]', praca: 'SP', filme: null, data_entrada: ha(4 - n), ...o } });
const ARTE = [
  arte('recJnNovela', 1, NOVELA, { entregue: true, status: '["ENTREGUE"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', data_entrega: ha(1) }),
  arte('recJnOutra', 2, OUTRA, { status: '["PRODUZINDO"]', designers: '["Caio Prates"]', artes: 'CHROMA' }),
  arte('recJnJornal', 3, JORNAL, { artes: 'VINHETA' }),
];

/** O Trello falso: o checklist de cada card, os arquivados, os comentários e os membros, mudados de verdade. */
function trelloFalso() {
  let n = 0;
  const estado = {
    itens: [
      { id: `item${++n}`, name: 'HOJE', state: 'complete', card: card(1) },
      { id: `item${++n}`, name: 'AMANHÃ', state: 'complete', card: card(1) },
      { id: `item${++n}`, name: 'CHROMA', state: 'incomplete', card: card(2) },
      { id: `item${++n}`, name: 'VINHETA', state: 'incomplete', card: card(3) },
    ],
    arquivados: new Set(),
    comentarios: [],
  };
  const checklist = (c) => `lista${c}`;
  const buscar = async (u, init = {}) => {
    const url = new URL(u);
    const metodo = init.method ?? 'GET';
    const caminho = url.pathname.replace(/^\/1/, '');
    const q = Object.fromEntries(url.searchParams);
    let m;
    if ((m = /^\/cards\/([0-9a-f]{24})\/checklists$/.exec(caminho)) && metodo === 'GET') return Response.json([{ id: checklist(m[1]), name: 'ARTES PRODUZIDAS', checkItems: estado.itens.filter((i) => i.card === m[1]) }]);
    if ((m = /^\/cards\/([0-9a-f]{24})$/.exec(caminho))) {
      if (metodo === 'PUT' && q.closed === 'true') estado.arquivados.add(m[1]);
      if (metodo === 'PUT' && q.closed === 'false') estado.arquivados.delete(m[1]);
      return Response.json({ id: m[1], closed: estado.arquivados.has(m[1]), idBoard: 'quadroE2e', checklists: [], attachments: [] });
    }
    if ((m = /^\/cards\/([0-9a-f]{24})\/actions\/comments$/.exec(caminho)) && metodo === 'POST') {
      const c = { id: `acao${++n}`, card: m[1], texto: q.text };
      estado.comentarios.push(c);
      return Response.json({ id: c.id });
    }
    if ((m = /^\/actions\/([^/]+)$/.exec(caminho)) && metodo === 'DELETE') estado.comentarios = estado.comentarios.filter((c) => c.id !== m[1]);
    if ((m = /^\/checklists\/lista([0-9a-f]{24})\/checkItems$/.exec(caminho)) && metodo === 'POST') {
      const item = { id: `item${++n}`, name: q.name, state: q.checked === 'true' ? 'complete' : 'incomplete', card: m[1] };
      estado.itens.push(item);
      return Response.json(item);
    }
    if ((m = /\/checkItem(?:s)?\/([^/]+)$/.exec(caminho)) && metodo === 'DELETE') estado.itens = estado.itens.filter((i) => i.id !== m[1]);
    if ((m = /\/checkItem\/([^/]+)$/.exec(caminho)) && metodo === 'PUT' && q.state) estado.itens = estado.itens.map((i) => (i.id === m[1] ? { ...i, state: q.state } : i));
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(caminho) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  return { estado, buscar };
}

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
async function coerente(p, onde) {
  await semCheckVerde(p, onde);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.prod-pagina *, .card-aberto *, .juntar-dialogo *, .pendencias *, .desfazer *');
}
const texto = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ').trim();
const noQuadro = (p, t) => p.waitForFunction((t) => [...document.querySelectorAll('.quadro-coluna .prod-leve-titulo')].some((e) => !e.closest('.saindo') && e.textContent.includes(t)), t);
const foraDoQuadro = (p, t) => p.waitForFunction((t) => ![...document.querySelectorAll('.quadro-coluna .prod-leve-titulo')].some((e) => !e.closest('.saindo') && e.textContent.includes(t)), t);
const itensDe = (t, n) => t.estado.itens.filter((i) => i.card === card(n)).map((i) => `${i.name}:${i.state}`);

/** O Trello e o PROMeiro como no começo: os três cards, nada arquivado, nada comentado. */
function comoNoComeco(s, t, onde) {
  assert.deepEqual([...t.estado.arquivados], [], `${onde}: nada arquivado no Trello`);
  assert.deepEqual(t.estado.comentarios, [], `${onde}: sem comentário`);
  assert.deepEqual(itensDe(t, 1), ['HOJE:complete', 'AMANHÃ:complete'], `${onde}: a Novela com os itens dela`);
  const apagadas = s.db.prepare('SELECT card_id FROM producoes WHERE apagada IS NOT NULL').all();
  assert.deepEqual(apagadas, [], `${onde}: nenhuma Produção apagada`);
}

/** O juntar pelo card aberto: a Ana junta o segundo card à Novela e desfaz. */
async function peloCardAberto(navegador, s, t, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const { ctx, p, erros } = await abrirTela(navegador, s, 'producoes', { pessoa: ANA, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  await p.locator('.prod-card').first().waitFor({ timeout: 15000 });
  await abrirCard(p, { claquete: OUTRA });
  const painel = p.locator('.card-aberto');
  await painel.locator('.cu-corpo-do-card').waitFor();
  assert.ok((await itensDoMenuDoCard(painel)).some((i) => i.nome === 'Juntar a outro card'), 'o Juntar no menu do card');
  await painel.locator('.cu-mais-acoes').click();
  await p.getByRole('menu', { name: 'Mais ações do card' }).waitFor();
  await capturar(p, `${nome}-1-card-aberto-com-o-juntar`);
  await p.keyboard.press('Escape');
  await noMenuDoCard(painel, 'Juntar a outro card');

  // a escolha do destino: a mesma chamada sugerida; a busca acha qualquer card da praça
  const dialogo = p.locator('.juntar-dialogo');
  await dialogo.locator('.juntar-grupo').first().waitFor();
  assert.equal(await texto(dialogo.locator('.juntar-grupo').first().locator('h3')), 'Da mesma chamada');
  assert.match(await texto(dialogo.locator('.juntar-grupo').first()), new RegExp(NOVELA.replace(/[/]/g, '\\/')), 'a Novela sugerida');
  await coerente(p, `${nome}, a escolha`);
  await capturar(p, `${nome}-2-escolha-do-destino`);
  await dialogo.getByRole('searchbox').fill('jornal');
  await p.waitForFunction(() => document.querySelector('.juntar-grupo h3')?.textContent === 'Achados na praça');
  assert.match(await texto(dialogo.locator('.juntar-grupo')), /Jornal da Noite/);
  await dialogo.getByRole('searchbox').fill('');
  await p.waitForFunction(() => document.querySelector('.juntar-grupo h3')?.textContent === 'Da mesma chamada');

  // a confirmação: os dois lado a lado e o que acontece em cada sistema
  await dialogo.locator('.juntar-grupo').first().getByRole('radio').first().click();
  const confirma = dialogo.locator('.juntar-confirma');
  await confirma.waitFor();
  assert.equal(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'Cancelar', 'o foco no Cancelar');
  assert.deepEqual(await confirma.locator('.juntar-efeitos dt').allTextContents(), ['PROMeiro', 'Trello', 'Teable']);
  assert.match(await texto(confirma.locator('.juntar-card').first()), new RegExp(`sai ?${OUTRA}`));
  assert.match(await texto(confirma.locator('.juntar-card').last()), new RegExp(`fica ?${NOVELA.replace(/[/]/g, '\\/')}`));
  await coerente(p, `${nome}, a confirmação`);
  await capturar(p, `${nome}-3-confirmacao`);

  // juntar: o card fecha, o segundo card sai do quadro e a caixinha diz o que houve
  await confirma.getByRole('button', { name: 'Juntar', exact: true }).click();
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
  const caixinha = p.locator('.desfazer', { hasText: 'Juntou' });
  await caixinha.waitFor();
  assert.match(await texto(caixinha), new RegExp(`Juntou ${OUTRA} a ${NOVELA.replace(/[/]/g, '\\/')}`));
  await foraDoQuadro(p, OUTRA);
  assert.deepEqual([...t.estado.arquivados], [card(2)], 'o segundo card arquivado no Trello');
  assert.equal(t.estado.comentarios.length, 1, 'com um comentário');
  assert.match(t.estado.comentarios[0].texto, new RegExp(`https://trello.com/c/${card(1)}`));
  assert.deepEqual(itensDe(t, 1), ['HOJE:complete', 'AMANHÃ:complete', 'CHROMA:incomplete'], 'a Novela com o item novo');
  const aberta = await (await fetch(`${s.api}/producoes/aberta?producao=${s.db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(1)).id}&sincronizar=0`, { headers: { 'cf-access-authenticated-user-email': ANA } })).json();
  assert.deepEqual(aberta.artesDoCard.map((a) => `${a.nome}:${a.feita}`), ['HOJE:true', 'AMANHÃ:true', 'CHROMA:false'], 'as artes dos dois, com o estado');
  await coerente(p, `${nome}, juntado`);
  await capturar(p, `${nome}-4-quadro-depois-de-juntar`);

  // o desfazer devolve tudo
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await caixinha.waitFor({ state: 'detached' });
  await noQuadro(p, OUTRA);
  comoNoComeco(s, t, `${nome}, desfeito pelo card aberto`);
  await capturar(p, `${nome}-5-desfeito`);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: ${nome}, juntar pelo card aberto e desfazer`);
}

/** O juntar pelas Duplicadas: o Administrador junta o segundo card à Novela no caso, e desfaz. */
async function pelasDuplicadas(navegador, s, t, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const { ctx, p, erros } = await abrirTela(navegador, s, '#/pendencias/duplicadas', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const linha = p.locator('.pd-linha', { hasText: /Novela Sinfonia/i });
  await linha.first().waitFor({ timeout: 30000 });
  await linha.first().locator('.pd-linha-nome').click();
  const comparacao = aparelho === 'celular' ? linha.first().locator('.comparacao-cards') : p.locator('.pd-painel .comparacao-cards');
  await comparacao.waitFor();
  const botao = comparacao.getByRole('button', { name: 'Juntar o card 0002 a outro', exact: true });
  assert.equal(await comparacao.locator('.cc-juntar').count(), 2, 'um Juntar por card');
  await botao.click();
  const confirma = comparacao.locator('.juntar-confirma');
  await confirma.waitFor();
  assert.equal(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'Cancelar', 'o foco no Cancelar');
  await p.keyboard.press('Escape');
  await confirma.waitFor({ state: 'detached' });
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Juntar o card 0002 a outro', 'o Esc cancela e o foco volta');
  await botao.click();
  await confirma.waitFor();
  await coerente(p, `${nome}, a confirmação nas Duplicadas`);
  await capturar(p, `${nome}-6-duplicadas-confirmacao`);
  await confirma.getByRole('button', { name: 'Juntar', exact: true }).click();
  const caixinha = p.locator('.desfazer', { hasText: 'Juntou' });
  await caixinha.waitFor();
  await linha.first().waitFor({ state: 'detached' });
  assert.deepEqual([...t.estado.arquivados], [card(2)], 'o segundo card arquivado no Trello');
  await coerente(p, `${nome}, juntado nas Duplicadas`);
  await capturar(p, `${nome}-7-duplicadas-depois-de-juntar`);
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await caixinha.waitFor({ state: 'detached' });
  await linha.first().waitFor({ timeout: 15000 });
  comoNoComeco(s, t, `${nome}, desfeito pelas Duplicadas`);
  await capturar(p, `${nome}-8-duplicadas-desfeito`);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: ${nome}, juntar pelas Duplicadas e desfazer`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const designers = [
    { id: 'recDesAna', fields: { designer: 'Ana Souza', email: ANA, designer_ID: 'membroAna', status: 'ativo' } },
    { id: 'recDesCaio', fields: { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' } },
  ];
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const t = trelloFalso();
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar: t.buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
  await s.app.releituraPronta;
  const em = new Date().toISOString();
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em, pracas) VALUES (?, 'Ana Souza', '', 'designer', 'teste', ?, '[\"SP\"]') ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, pracas = excluded.pracas").run(ANA, em);
  for (const email of [CHEFE, ANA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const aparelho of visual() ? ['computador', 'celular'] : ['computador'])
      for (const tema of esquemasDaRodada()) {
        await peloCardAberto(navegador, s, t, aparelho, tema);
        await pelasDuplicadas(navegador, s, t, aparelho, tema);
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
