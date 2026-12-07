// Ponta a ponta do card sem referência a arquivo de roteiro (#472), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/sem-arquivo-no-card.e2e.cjs`.
//
// Decisão do usuário (04/12/2026): o roteiro é sempre embutido no card, então nenhum card mostra o arquivo de roteiro.
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a Produção fictícia "SUPERCHEF 5/12 SP", cujas versões do roteiro vieram de arquivos (o motivo guardado
// traz o nome de um .docx, de um .rtf e de um .pdf). No computador e no celular, na visão da designer (o card do design)
// e na do editor (o card da edição), com o texto aberto e recolhido, confere que o texto visível do card (e as dicas,
// os `title` e os `aria-label`) não tem ".docx", ".rtf", ".pdf" nem "do arquivo". O dado continua guardado.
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
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/sem-arquivo-no-card.e2e.cjs');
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
const PROIBIDO = /\.docx|\.rtf|\.pdf|do arquivo/i;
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
  // #508: a V2 do roteiro (a V1 não aparece na linha da versão)
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: 'Rui Voz', selo: 'Verifique a classificação indicativa', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', versao: 2 };
  const guardar = async (fala, marco, quem) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  await guardar('O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: ');
  // as versões que vieram de arquivos: o nome deles não vai em nenhum lugar do card
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO.', `enviado: do arquivo ${ARQUIVO}`);
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO!', 'enviado: texto novo (superchef-v2.rtf) e do arquivo superchef-v3.pdf');
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run(DESCRICAO, producao);
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}






const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['celular', { width: 390, height: 844 }],
];
const VISOES = [
  ['design', LIA, 'designer'],
  ['edicao', EDU, 'designer'],
];

async function abrir(nav, s, tamanho, email, rota) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/${rota}/producoes`);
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
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const tocar = async (loc, celular) => (celular ? loc.tap() : loc.click());

/** Tudo o que a pessoa lê no card: o texto visível, as dicas (`data-dica`, o `title` depois da Dica, #502) e os rótulos (`aria-label`). */
const oQueSeLe = (painel) =>
  painel.evaluate((raiz) => {
    const visivel = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const dicas = [...raiz.querySelectorAll('[data-dica], [aria-label]')].filter(visivel).flatMap((e) => [e.getAttribute('data-dica'), e.getAttribute('aria-label')].filter(Boolean));
    return { texto: raiz.innerText, dicas };
  });

async function conferir(painel, nome) {
  const { texto, dicas } = await oQueSeLe(painel);
  assert.ok(!PROIBIDO.test(texto), `${nome}: o texto visível do card não tem o arquivo de roteiro (${(texto.match(PROIBIDO) || [])[0]})`);
  const ruim = dicas.find((d) => PROIBIDO.test(d));
  assert.ok(!ruim, `${nome}: as dicas do card não têm o arquivo de roteiro (${ruim})`);
  assert.match(texto, /V\d/, `${nome}: a versão continua à vista (#508: a do roteiro, V2)`);
}

async function umaVisao(nav, s, [nomeDoTamanho, tamanho], [nomeDaVisao, email, rota]) {
  const nome = `${nomeDaVisao}-${nomeDoTamanho}`;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho, email, rota);
  // no celular e no card do editor (#459, o Roteiro entre as seções), o texto começa recolhido; no computador, o da
  // designer abre ao lado
  const noLugar = celular || nomeDaVisao === 'edicao';
  if (noLugar) {
    await tocar(painel.locator('#cu-rotulo-texto'), celular);
    await painel.locator('.cu-texto-caixa').waitFor();
    await assentar(p);
  }
  // aberto, a linha curta da versão (#459: a versão e o quando; o "enviou o texto" fica na linha do tempo)
  const linha = await painel.locator('.cu-texto-sobre').innerText();
  assert.match(linha, /^V\d+ · \S+ \d{2}:\d{2}/, `${nome}: a linha da versão (${linha})`);
  assert.doesNotMatch(linha, /enviou o texto/, `${nome}: a linha da versão curta (${linha})`);
  await conferir(painel, `${nome} aberto`);
  await capturar(p, `${nome}-aberto`);
  // recolhido
  if (noLugar) await tocar(painel.locator('#cu-rotulo-texto'), celular);
  else await tocar(painel.locator('#cu-rotulo-texto-ao-lado'), false);
  await painel.locator('.cu-secao[data-secao="texto"].fechada').waitFor();
  await assentar(p);
  await conferir(painel, `${nome} recolhido`);
  await capturar(p, `${nome}-recolhido`);
  // volta como estava (a preferência é guardada por pessoa)
  if (!noLugar) {
    await tocar(painel.locator('#cu-rotulo-texto'), false);
    await painel.locator('.cu-texto-caixa').waitFor();
  }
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
    for (const t of TAMANHOS) for (const v of VISOES) await umaVisao(nav, s, t, v);
    // o dado continua guardado: a versão guardada ainda traz o arquivo (só a exibição saiu)
    const guardado = s.db.prepare('SELECT motivo FROM versoes WHERE roteiro_id = ? AND motivo LIKE ?').all(ID, '%.docx%');
    assert.ok(guardado.length > 0, 'o motivo guardado continua com o arquivo');
    console.log('ok: nenhum card (o do design e o da edição, com o texto aberto e recolhido, no computador e no celular) mostra o arquivo de roteiro: nem .docx, .rtf, .pdf, nem "do arquivo"');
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
