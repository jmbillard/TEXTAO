// Ponta a ponta do texto do roteiro pronto no card (#506), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/texto-pronto.e2e.cjs`.
//
// O roteiro grande (fictício, na forma do primeiro caso de V2 grande: 123 parágrafos, 60 artes, uma coluna só, 200
// versões guardadas) no card do editor, com a seção Roteiro recolhida de início. Confere:
// 1. o servidor: o texto do card manda só a versão mais nova (#512), e o primeiro pedido, com o servidor recém-iniciado,
//    fica abaixo de 50 ms (não exporta as 200); a lista inteira continua na rota da revisão;
// 2. o texto lido e montado com o card aberto e a seção recolhida: expandir mostra o texto, sem o "Lendo o texto…";
// 3. reabrir o card mostra o texto na hora (a memória do que já foi lido), mesmo com a leitura nova demorando: nunca
//    volta ao "Lendo o texto…".
// Nomes, e-mails, textos e ids fictícios.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/texto-pronto.e2e.cjs');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-grande-ficticio';
const CLAQUETE = 'GRANDE FICT 5/12 SP';
const VERSOES = 200;
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/* A forma do roteiro: cada parágrafo é uma sequência de trechos, T (texto), I (itálico, a indicação) ou A (a arte), com
   o tamanho de cada um. Os textos são inventados. */
const FORMA =
  'I82 T44 T53 T14 I57 I121 T83 T156 T156+A34 T46 I156 I154 I46 I163 I191 I18+A34 I156 I133+A50 T12 T38 I47 T51 T16 I188 I100+A13 I116+A24 T17 T56 I76 A13 A8 A8 A33 A7 A24 I119 A5 A11 A61 A34 T31 I13+A37 I175 T126 T95 A34 A31 T83 A29 A13 A28 A16 A19 A14 A16 T143 T82 T38 A12 A8 A18 A15 A16 A17 A8 A17 T35 T21 T37 T37 T34 T46 I33 A33 A32 A22 T152 T83+A1 A33 A43 A26 A27 A36 A45 T112 I59 T49 T40+A34 T70 A18 T115 T89 A15 I47 T44 T71 I18 A21 I157 T82 I21+A26 I284 T121 I28 A12 A18 A15 A21 A14 A21 A23 A20 A30 A20 A41 I44 I165 I96 T38 T73+A26+T1 I30 I60 T108';
const PALAVRAS = 'a cozinha fica cheia de panelas e o chef prova o caldo enquanto a plateia espera pelo prato da noite com muita calma'.split(' ');
const encher = (base, n) => {
  let t = base;
  for (let i = 0; t.length < n; i++) t += (t ? ' ' : '') + PALAVRAS[i % PALAVRAS.length];
  return t.slice(0, Math.max(n, base.length));
};
function roteiroGrande() {
  const artes = [];
  const content = FORMA.split(' ').map((p) => ({
    type: 'paragraph',
    content: p.split('+').map((t) => {
      const n = Number(t.slice(1));
      if (t[0] === 'A') {
        const nome = encher(`ARTE ${artes.length + 1}`, n).toUpperCase();
        artes.push(nome);
        return { type: 'text', text: nome, marks: [{ type: 'arte', attrs: { id: `a${artes.length}`, subtipo: '', grupo: null, obs: '', sugerido: false } }] };
      }
      const texto = encher('', n);
      return t[0] === 'I' ? { type: 'text', text: texto, marks: [{ type: 'italic' }] } : { type: 'text', text: texto };
    }),
  }));
  return { doc: { type: 'doc', content }, artes };
}
const { doc, artes: ARTES } = roteiroGrande();
const ARTE = [{ id: 'recArteGrande', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Lia Moraes"]', artes: ARTES.join(' | '), praca: null, filme: null, data_entrada: new Date().toISOString() } }];
const DESIGNERS = [{ id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } }];

async function semear(s) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  const meta = { claquete: CLAQUETE, titulo: 'Grande', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'coluna_unica', status: 'rascunho' };
  for (const marco of [undefined, 'exportou']) {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc, revisao: 1, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() }, nArtes: ARTES.length, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  }
  // as versões de 5 em 5 minutos de edição, cada uma com uma linha a mais no fim
  const base = s.db.prepare('SELECT max(n) AS n FROM versoes WHERE roteiro_id = ?').get(ID).n;
  const guardar = s.db.prepare('INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  for (let i = 1; i <= VERSOES; i++) {
    const d = { ...doc, content: [...doc.content, { type: 'paragraph', content: [{ type: 'text', text: `${encher('', 20)} ${i}` }] }] };
    guardar.run(ID, base + i, new Date(Date.now() - (VERSOES - i) * 300_000).toISOString(), LIA, 'Lia Moraes', 'edição', JSON.stringify(meta), JSON.stringify(d));
  }
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  return { como, producao: s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id };
}

/** 1. O texto do card manda só a versão mais nova (#512): o primeiro pedido não exporta as 200 versões. */
async function noServidor(s, como, producao) {
  // o servidor recém-iniciado, já sem a carga do começo por perto (o texto de nenhuma versão foi tirado ainda)
  await Promise.all([s.app.pessoasProntas, s.app.recuperacaoPronta, s.app.cardsDeFilmeProntos, s.app.pastasDosFilmesProntas].map((p) => Promise.resolve(p).catch(() => null)));
  const t0 = performance.now();
  const r = await (await como(EDU)(`/producoes/texto?producao=${producao}`)).json();
  const ms = performance.now() - t0;
  assert.ok(ms < 50, `o primeiro pedido do texto do card, com o servidor recém-iniciado, abaixo de 50 ms (${Math.round(ms)} ms)`);
  assert.equal(r.versoes, undefined, 'sem a lista das versões');
  const lista = await (await como(EDU)(`/roteiros/${ID}/versoes`)).json();
  assert.equal(lista.length, VERSOES, 'a lista inteira, na rota da revisão');
  assert.deepEqual(r.versao, lista[0], 'a versão do card é a mais nova da lista');
  console.log(`o primeiro pedido do texto do card: ${Math.round(ms)} ms`);
}

/** O que a caixa do texto mostrou, quadro a quadro, até o texto aparecer (ou o tempo acabar). */
const quadros = (p, limite = 15000) =>
  p.evaluate(async (limite) => {
    const ini = performance.now();
    const vistos = [];
    while (performance.now() - ini < limite) {
      const cx = document.querySelector('.cu-secao[data-secao="texto"] .cu-texto-caixa');
      const agora = !cx ? 'sem-caixa' : cx.querySelector('.cu-texto-lendo') ? 'lendo' : cx.querySelector('[aria-busy]') ? 'enquanto-chega' : cx.querySelector('.texto u.arte') ? 'pronto' : 'vazio';
      if (vistos.at(-1) !== agora) vistos.push(agora);
      if (agora === 'pronto') break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    return vistos;
  }, limite);

async function noCard(nav, s) {
  const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': EDU } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(EDU), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  // a leitura do texto, segurada à vontade: no reabrir, ela demora (o servidor ocupado)
  let segurar = 0;
  let lidos = 0;
  await ctx.route('**/api/producoes/texto*', async (r) => {
    if (segurar) await new Promise((ok) => setTimeout(ok, segurar));
    await r.continue();
    lidos++;
  });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  const abrir = async (recolhida = true) => {
    const c = p.locator('.prod-card', { hasText: 'GRANDE FICT' }).first();
    await c.waitFor({ timeout: 30000 });
    await c.click();
    const secao = p.getByRole('dialog').locator('.cu-secao[data-secao="texto"]');
    await secao.waitFor();
    assert.equal(await secao.evaluate((e) => e.classList.contains('fechada')), recolhida, recolhida ? 'o Roteiro recolhido (o de início no card do editor)' : 'o Roteiro aberto, como ficou');
    return secao;
  };
  const alternar = async (secao, recolher) => {
    await secao.locator('.cu-rotulo h3 button').click();
    if (recolher) await secao.locator('.cu-dobra.fechada').waitFor({ state: 'attached' });
  };
  const fechar = async () => {
    await p.keyboard.press('Escape');
    await p.getByRole('dialog').waitFor({ state: 'detached' });
  };

  // 2. lido e montado com a seção recolhida: expandir não espera nada
  let secao = await abrir();
  await p.waitForFunction(() => !!document.querySelector('.cu-secao[data-secao="texto"] .cu-texto-caixa .texto u.arte'), null, { timeout: 30000 });
  assert.equal(await secao.locator('.cu-texto-caixa .texto u.arte').count(), ARTES.length, 'recolhida, o texto já montado, com as artes');
  await alternar(secao);
  assert.deepEqual(await quadros(p), ['pronto'], 'expandir mostra o texto na hora');
  // de novo recolhida (a seção fica como a pessoa deixou), para reabrir como a pessoa conta
  await alternar(secao, true);
  await fechar();

  // 3. reabrir: o texto na hora, mesmo com a leitura nova demorando; recolhida e expandida, e depois aberta direto
  segurar = 4000;
  const antes = lidos;
  secao = await abrir();
  await alternar(secao);
  assert.deepEqual(await quadros(p), ['pronto'], 'reaberto, expandir mostra o texto na hora, sem o "Lendo o texto…"');
  assert.equal(lidos, antes, 'a leitura nova ainda não chegou');
  // a leitura nova chega e vale por cima, sem voltar ao "Lendo"
  const depois = await p.evaluate(
    (ms) =>
      new Promise((ok) => {
        const vistos = new Set();
        const fim = performance.now() + ms;
        const olhar = () => {
          if (document.querySelector('.cu-secao[data-secao="texto"] .cu-texto-lendo')) vistos.add('lendo');
          if (performance.now() < fim) requestAnimationFrame(olhar);
          else ok([...vistos]);
        };
        olhar();
      }),
    segurar + 1500,
  );
  assert.ok(lidos > antes, 'a leitura nova chegou');
  assert.deepEqual(depois, [], 'nem quando a leitura nova chega');
  assert.equal(await secao.locator('.cu-texto-caixa .texto u.arte').count(), ARTES.length, 'o texto com as artes');
  await fechar();
  // com a seção deixada aberta, o card reaberto já chega com o texto
  const segunda = lidos;
  await abrir(false);
  assert.deepEqual(await quadros(p), ['pronto'], 'reaberto com a seção aberta, o texto na hora');
  assert.equal(lidos, segunda, 'antes de a leitura nova chegar');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  const { como, producao } = await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    await noServidor(s, como, producao);
    await noCard(nav, s);
    console.log(`ok: o texto do roteiro grande (${ARTES.length} artes, ${VERSOES} versões) pronto no card (#506): só a versão mais nova, na hora, no servidor (#512); montado com a seção recolhida; reaberto, na hora, sem o "Lendo o texto…"`);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
principal();
