// Ponta a ponta da linha do tempo que sobe do pé do card aberto (#465, a `CaixaQueSobe`; aprovada no protótipo do
// #459), rodado à parte do vitest: `NODE_PATH=$(npm root -g) node tests/e2e/linha-do-tempo-sobe.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a mesma Produção fictícia do texto-no-card ("SUPERCHEF 5/12 SP", com o roteiro ligado e os eventos).
// No computador, no tablet e no celular, no claro e no escuro, na visão da designer:
// 1. recolhida, a linha do tempo é só o rótulo e a última ação no pé; a caixa não aparece;
// 2. aberta, sobe do pé por cima do corpo do card, sem empurrar nada (o texto e as seções ficam onde estavam), entre o
//    alto do corpo e o pé; os grupos rolam por dentro, longe dos cantos; sem unha;
// 3. fecha no mesmo rótulo, no clique fora e no Esc, em camadas: o primeiro Esc fecha a caixa e o card fica; o segundo
//    fecha o card.
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/linha-do-tempo-sobe.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-superchef-proto';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'SUPERCHEF 5/12 SP';
const ARTES = ['ESTREIA SÁBADO', 'OS 12 COZINHEIROS', 'A GRANDE FINAL AO VIVO', 'VOTE NO APP'];
const ARTE = [{ id: 'recArteChef', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima","Lia Moraes"]', artes: ARTES.join(' | '), praca: null, filme: null, data_entrada: sp(mais(hoje, -3), '16:05') } }];
const DESIGNERS = [
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } },
  { id: 'recDesCaio', fields: { designer: 'Caio Reis', email: 'caio.reis@exemplo.com', status: 'ativo' } },
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } },
];
const AUTO = 'automação do Trello';
// os eventos do card (fictícios)
const EVENTOS = [
  ['criada', null, null, null, 'Bia Nunes', sp(mais(hoje, -3), '16:05')],
  ['etiqueta', 'SP', null, 'automatica', AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prazo', null, `${mais(hoje, 2)}T18:00:00-03:00`, AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prioridade', null, 'ALTA', 'Eva Manhã', sp(mais(hoje, -3), '17:20')],
  ['designer-entrou', null, null, 'Dora Lima', 'Dora Lima', sp(mais(hoje, -2), '09:41')],
  ['etapa', null, 'entrada', 'produzindo', AUTO, sp(mais(hoje, -2), '09:41')],
  ['arte-marcada', null, null, 'ESTREIA SÁBADO', 'Dora Lima', sp(mais(hoje, -2), '15:02')],
  ['designer-entrou', null, null, 'Lia Moraes', 'Dora Lima', sp(mais(hoje, -1), '10:15')],
  ['anexo-incluido', null, null, 'logo-superchef.png', 'Lia Moraes', sp(mais(hoje, -1), '11:30')],
  ['arte-marcada', null, null, 'OS 12 COZINHEIROS', 'Lia Moraes', sp(mais(hoje, -1), '18:47')],
  ['campo', 'prazo', `${mais(hoje, 2)}T18:00:00-03:00`, `${mais(hoje, 1)}T15:00:00-03:00`, 'Eva Manhã', sp(hoje, '08:55')],
  ['arte-incluida', null, null, 'VOTE NO APP', AUTO, sp(hoje, '09:02')],
  ['abriu-o-projeto', null, null, 'Lia Moraes', 'Lia Moraes', sp(hoje, '10:20')],
];

const EDU = 'edu.lopes@exemplo.com';
const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', grupo: null, obs: '', sugerido: false } }] })) });
const doc = (fala, quem = 'DOZE COZINHEIROS, UMA COZINHA SÓ: ') => ({
  type: 'doc',
  content: [P('TÉC: abre na cozinha do programa, panelas no fogo.'), P('LOC: ', { a: 'ESTREIA SÁBADO', id: 'c1' }, ` ${fala}`), P(quem, { a: 'OS 12 COZINHEIROS', id: 'c2' }), P('E NO FIM DA TEMPORADA, ', { a: 'A GRANDE FINAL AO VIVO', id: 'c3' }, '.'), P('QUEM FICA? QUEM SAI? ', { a: 'VOTE NO APP', id: 'c4' })],
});

async function semear(s) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const guardar = async (fala, marco, quem) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  await guardar('O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO.', 'exportou');
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}




const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['tablet', { width: 834, height: 1112 }],
  ['celular', { width: 390, height: 844 }],
];

async function abrir(nav, s, { tamanho, tema }) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, colorScheme: tema === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  const c = p.locator('.prod-card', { hasText: 'SUPERCHEF' }).first();
  await c.waitFor({ timeout: 30000 });
  await c.click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-pe-tempo').waitFor();
  await assentar(p);
  return { ctx, p, painel, erros };
}
/** Espera as animações e transições do card acabarem. */
const assentar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(200);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const aberta = (painel) => painel.locator('.caixa-que-sobe').evaluate((e) => e.classList.contains('aberta') && getComputedStyle(e).visibility === 'visible');
/** Onde estão as peças do corpo (o texto, as seções, a rolagem do celular): abrir a linha do tempo não pode mexer nelas. */
const pecas = (painel) => painel.evaluate((raiz) => ['.cu-texto-caixa', '.cu-lado-rola', '.cu-rola'].map((c) => raiz.querySelector(c)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
const rotulo = (painel) => painel.locator('#cu-rotulo-tempo');
const tocar = async (p, loc, celular) => (celular ? loc.tap() : loc.click());

async function umTamanho(nav, s, [nomeDoTamanho, tamanho], tema) {
  const nome = `${nomeDoTamanho}-${tema}`;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, { tamanho, tema });
  // 1. recolhida: só o rótulo e a última ação no pé
  assert.equal(await aberta(painel), false, `${nome}: recolhida de início`);
  assert.equal(await rotulo(painel).getAttribute('aria-expanded'), 'false');
  await capturar(p, `${nome}-recolhida`);
  const antes = await pecas(painel);

  // 2. aberta: sobe do pé, por cima, sem empurrar
  await tocar(p, rotulo(painel), celular);
  await painel.locator('.caixa-que-sobe.aberta .lt-item').first().waitFor();
  await assentar(p);
  assert.equal(await aberta(painel), true, `${nome}: abriu`);
  assert.deepEqual(await pecas(painel), antes, `${nome}: o corpo não se mexe ao abrir`);
  const geo = await painel.evaluate((raiz) => {
    const r = (c) => raiz.querySelector(c).getBoundingClientRect();
    const caixa = r('.caixa-que-sobe'), cartao = r('.caixa-que-sobe-cartao'), corpo = r('.cu-corpo-do-card'), pe = r('.cu-pe'), rola = r('.caixa-que-sobe .lt-rola');
    const meio = document.elementFromPoint(caixa.left + caixa.width / 2, caixa.top + Math.min(40, caixa.height / 2));
    const st = getComputedStyle(raiz.querySelector('.caixa-que-sobe-cartao'));
    return { caixa: [caixa.top, caixa.bottom, caixa.left, caixa.right], cartao: [cartao.top, cartao.bottom, cartao.left, cartao.right], corpo: [corpo.top, corpo.bottom], pe: pe.top, rola: [rola.top, rola.bottom, rola.left, rola.right], raio: parseFloat(st.borderTopLeftRadius), porCima: !!meio?.closest('.caixa-que-sobe'), overflow: st.overflow };
  });
  assert.ok(geo.caixa[1] <= geo.pe + 1 && geo.caixa[0] >= geo.corpo[0] - 1, `${nome}: entre o alto do corpo e o pé (${JSON.stringify(geo)})`);
  assert.ok(geo.porCima, `${nome}: por cima do corpo`);
  assert.ok(geo.overflow === 'hidden' && geo.rola[0] >= geo.cartao[0] && geo.rola[1] <= geo.cartao[1] - geo.raio / 3 && geo.rola[3] <= geo.cartao[3] - 1, `${nome}: a rolagem dentro do raio (${JSON.stringify(geo)})`);
  const unhas = await painel.locator('.caixa-que-sobe').evaluate((raiz) => [raiz, ...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
  assert.deepEqual(unhas, [], `${nome}: sem unha`);
  await capturar(p, `${nome}-aberta`);

  // 3. fecha: no mesmo rótulo
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o rótulo fecha`);
  // no clique fora (no título do card)
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  await tocar(p, painel.locator('.cu-cabeca h2').first(), celular);
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o clique fora fecha`);
  assert.ok(await painel.isVisible(), `${nome}: o card fica`);
  // o Esc, em camadas
  await tocar(p, rotulo(painel), celular);
  await assentar(p);
  await p.keyboard.press('Escape');
  await assentar(p);
  assert.equal(await aberta(painel), false, `${nome}: o primeiro Esc fecha a linha do tempo`);
  assert.ok(await painel.isVisible(), `${nome}: o primeiro Esc não fecha o card`);
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'cu-rotulo-tempo', `${nome}: o foco volta ao rótulo`);
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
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
  await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const t of TAMANHOS) for (const tema of temasDaRodada()) await umTamanho(nav, s, t, tema);
    console.log('ok: a linha do tempo sobe do pé por cima do card, sem empurrar; rola por dentro; fecha no rótulo, fora e no Esc em camadas (computador, tablet e celular; claro e escuro)');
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
