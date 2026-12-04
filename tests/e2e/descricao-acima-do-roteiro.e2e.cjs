// Ponta a ponta da Descrição acima do texto do roteiro e da barra do roteiro recolhido (#471), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/descricao-acima-do-roteiro.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a Produção fictícia do linha-do-tempo-sobe ("SUPERCHEF 5/12 SP", com o roteiro ligado, o locutor e o
// selo). No computador, no tablet e no celular, na visão da designer:
// 1. com descrição: a Descrição fica logo acima do texto do roteiro, aberto e recolhido; o texto longo quebra dentro da
//    caixa (nada vaza); sem unha;
// 2. recolhido, a barra do texto do roteiro tem a altura de uma linha (nada quebra) e não mostra o nome do arquivo; o
//    selo some antes do locutor quando não cabem;
// 3. sem descrição: nada aparece acima do texto (nenhuma caixa vazia).
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/descricao-acima-do-roteiro.e2e.cjs');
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

const ARQUIVO = 'superchef-final.docx';
const DESCRICAO = 'Usar o **logo novo** do programa, na versão clara, e o fundo da cozinha. Asterisco no fim: classificação no pé. Uma palavra comprida para quebrar dentro da caixa: supercalifragilisticoexpialidocioso-da-cozinha-do-programa.';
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
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: 'Rui Voz', selo: 'Verifique a classificação indicativa', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const guardar = async (fala, marco, quem) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  await guardar('O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: ');
  // a última versão veio de um arquivo: o nome dele não vai na barra recolhida
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO.', `enviado: do arquivo ${ARQUIVO}`);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run(DESCRICAO, producao);
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}





const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['tablet', { width: 834, height: 1112 }],
  ['celular', { width: 390, height: 844 }],
];

async function abrir(nav, s, tamanho) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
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
  await painel.locator('.cu-texto-caixa, .cu-secao[data-secao="texto"]').first().waitFor();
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
const tocar = async (loc, celular) => (celular ? loc.tap() : loc.click());

/** As caixas da Descrição e do texto do roteiro (a caixa aberta ou a seção recolhida), na tela. */
const geometria = (painel) =>
  painel.evaluate((raiz) => {
    const caixa = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, sw: e.scrollWidth, cw: e.clientWidth };
    };
    const desc = raiz.querySelector('.cu-descricao-destaque');
    const aberto = raiz.querySelector('.cu-texto-caixa');
    const secao = raiz.querySelector('.cu-secao[data-secao="texto"]');
    const recolhida = secao && secao.classList.contains('fechada') ? secao : null;
    const barra = recolhida?.querySelector(':scope > .cu-rotulo');
    // o vizinho de cima do texto, na mesma coluna
    const texto = recolhida ?? (aberto?.closest('.cu-secao[data-secao="texto"]') || aberto);
    const unhas = [desc, ...(desc ? desc.querySelectorAll('*') : [])].filter(Boolean).filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).length;
    const linha = barra ? parseFloat(getComputedStyle(barra.querySelector('h3 button') || barra).lineHeight) || 16 : 0;
    const filhosDaBarra = barra ? [...barra.querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0) : [];
    return {
      desc: caixa(desc),
      descTexto: caixa(desc?.querySelector('.cu-descricao-texto')),
      texto: caixa(texto),
      anterior: texto?.previousElementSibling === desc,
      barra: caixa(barra),
      barraTexto: barra?.textContent ?? '',
      // numa linha só: todas as peças à vista cruzam uma mesma faixa horizontal
      barraLinhas: filhosDaBarra.length && Math.max(...filhosDaBarra.map((r) => r.top)) < Math.min(...filhosDaBarra.map((r) => r.bottom)) ? 1 : 2,
      selo: !!barra?.querySelector('.cu-barra-selo') && getComputedStyle(barra.querySelector('.cu-barra-selo')).display !== 'none',
      locutor: !!barra?.querySelector('.cu-barra-locutor') && getComputedStyle(barra.querySelector('.cu-barra-locutor')).display !== 'none',
      linha,
      unhas,
    };
  });

/** A Descrição logo acima do texto: na mesma coluna, encostada em cima (o vão da margem), sem vazar. */
function conferirAcima(g, nome) {
  assert.ok(g.desc, `${nome}: a Descrição aparece`);
  assert.ok(g.texto, `${nome}: o texto do roteiro aparece`);
  assert.ok(g.anterior, `${nome}: a Descrição é a peça logo antes do texto`);
  assert.ok(g.desc.bottom <= g.texto.top + 1 && g.texto.top - g.desc.bottom < 40, `${nome}: a Descrição logo acima do texto (${JSON.stringify([g.desc, g.texto])})`);
  assert.ok(Math.abs(g.desc.left - g.texto.left) < 2, `${nome}: na mesma coluna do texto`);
  assert.ok(g.descTexto.sw <= g.descTexto.cw + 1, `${nome}: o texto da Descrição quebra dentro da caixa`);
  assert.equal(g.unhas, 0, `${nome}: sem unha`);
}

async function umTamanho(nav, s, [nomeDoTamanho, tamanho]) {
  const nome = nomeDoTamanho;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho);
  // no celular, o texto começa recolhido; no computador e no tablet, aberto ao lado
  const rotuloRecolhido = painel.locator('#cu-rotulo-texto');
  if (celular) {
    await tocar(rotuloRecolhido, true);
    await painel.locator('.cu-texto-caixa').waitFor();
    await assentar(p);
  }
  // 1. aberto
  const g1 = await geometria(painel);
  conferirAcima(g1, `${nome} aberto`);
  await capturar(p, `${nome}-aberto`);

  // 2. recolhido: a barra de uma linha, logo abaixo da Descrição
  if (celular) await tocar(rotuloRecolhido, true);
  else await tocar(painel.locator('#cu-rotulo-texto-ao-lado'), false);
  await painel.locator('.cu-secao[data-secao="texto"].fechada').waitFor();
  await assentar(p);
  const g2 = await geometria(painel);
  conferirAcima(g2, `${nome} recolhido`);
  assert.ok(g2.barra, `${nome}: a barra recolhida`);
  assert.equal(g2.barraLinhas, 1, `${nome}: a barra recolhida numa linha só (${g2.barraTexto})`);
  assert.ok(g2.barra.height <= 48, `${nome}: a barra recolhida tem a altura de uma linha (${g2.barra.height}px)`);
  assert.ok(g2.barra.sw <= g2.barra.cw + 1, `${nome}: nada vaza da barra recolhida`);
  assert.ok(!g2.barraTexto.includes(ARQUIVO) && !/\.docx/i.test(g2.barraTexto) && !/do arquivo/i.test(g2.barraTexto), `${nome}: sem o nome do arquivo (${g2.barraTexto})`);
  assert.match(g2.barraTexto, /v\d/, `${nome}: a versão na barra`);
  assert.match(g2.barraTexto, /abrir a revisão/, `${nome}: o "abrir a revisão" na barra`);
  // o selo some antes do locutor
  assert.ok(!g2.selo || g2.locutor, `${nome}: o selo some antes do locutor`);
  await capturar(p, `${nome}-recolhido`);
  // volta como estava (a preferência é guardada por pessoa)
  if (!celular) {
    await tocar(painel.locator('#cu-rotulo-texto'), false);
    await painel.locator('.cu-texto-caixa').waitFor();
  }
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
  return g2;
}

/** Sem descrição: nada acima do texto, nenhuma caixa vazia. */
async function semDescricao(nav, s, [nome, tamanho]) {
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho);
  assert.equal(await painel.locator('.cu-descricao-destaque').count(), 0, `${nome} sem descrição: nenhuma caixa`);
  const antes = await painel.evaluate((raiz) => {
    const t = raiz.querySelector('.cu-texto-caixa') ?? raiz.querySelector('.cu-secao[data-secao="texto"]');
    return t?.previousElementSibling?.className ?? null;
  });
  assert.equal(antes, null, `${nome} sem descrição: nada acima do texto`);
  await capturar(p, `${nome}-sem-descricao`);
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
    for (const t of TAMANHOS) await umTamanho(nav, s, t);
    s.db.prepare("UPDATE producoes SET descricao = '' WHERE claquete = ?").run(CLAQUETE);
    for (const t of TAMANHOS) await semDescricao(nav, s, t);
    console.log('ok: a Descrição logo acima do texto do roteiro, aberto e recolhido; a barra recolhida numa linha, sem o nome do arquivo; sem descrição, nada (computador, tablet e celular)');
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
