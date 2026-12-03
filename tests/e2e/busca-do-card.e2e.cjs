// Ponta a ponta da busca do card (#458), rodado à parte do vitest: `npm run e2e:busca-do-card`.
//
// A lupa do topo acha o card por tudo o que ele carrega, a mesma regra na Agenda e nas Produções: a claquete, o apelido
// da Produção, a atração, as keys da atração e os caminhos (a saída e o projeto da atração, e as bases), sem caixa e sem
// acento. Aqui, o card da Festa na Praça (atração do cadastro, com a key e as pastas dela; fictícias) é achado pela key
// (que não está em nenhum lugar do card), pelo apelido e por um pedaço do caminho, na Agenda (o card compacto da Produção
// do roteiro) e nas Produções; o que não bate some, e o Esc limpa. Nenhuma busca vai ao Trello.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:busca-do-card
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
process.env.TZ = 'America/Sao_Paulo';
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:busca-do-card');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields }, lastModifiedTime: ha(1) });
const vinculo = (id, title) => [{ id, title }];

const ARTE = [
  linha('recBuscaCard1', { card_ID: card(1), claquete: `Festa na Praça ${dm(0)} SP`, artes: 'HOJE', data_entrada: ha(1) }),
  linha('recBuscaCard2', { card_ID: card(2), claquete: `Cozinha de Vó ${dm(0)} SP`, artes: 'VINHETA', data_entrada: ha(1) }),
];
const ATRACOES = [
  { id: 'recAtrBusca1', fields: { atracao: 'Festa na Praça', categoria: 'Shows', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA', projeto_win: '\\\\arte-ficticia\\PROMO\\PROJETOS\\FESTA NA PRAÇA' } },
  { id: 'recAtrBusca2', fields: { atracao: 'Cozinha de Vó', categoria: 'Variedades' } },
];
// a key da Festa não está na claquete nem em lugar nenhum do card: só a atração a carrega
const KEYS = [{ id: 'recKeyBusca1', fields: { key: 'FSTPRC', atracoes: vinculo('recAtrBusca1', 'Festa na Praça') } }];
const DOC = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: a festa fictícia na praça.' }] }] };

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(350);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

async function abrir(navegador, url, hash, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(CHEFE), url }]);
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  const aoTrello = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  p.on('request', (r) => /trello\.com/.test(r.url()) && aoTrello.push(r.url()));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros, aoTrello };
}

/** Digita na lupa do topo e espera a tela assentar. */
async function buscar(p, termo) {
  await p.locator('body').click({ position: { x: 2, y: 200 } }).catch(() => {});
  await p.keyboard.press('/');
  const campo = p.locator('.lupa-do-topo input');
  await campo.fill(termo);
  await p.waitForTimeout(700);
}
async function limpar(p) {
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
}

const BUSCAS = [
  { como: 'a key da atração', termo: 'fstprc', acha: true },
  { como: 'a key, em caixa e acento de outro jeito', termo: 'FSTPRÇ'.replace('Ç', 'C'), acha: true },
  { como: 'o apelido da Produção', termo: 'pagodao do bairro', acha: true },
  { como: 'um pedaço do caminho', termo: 'arte-ficticia projetos', acha: true },
  { como: 'um pedaço de uma pasta', termo: 'output festa', acha: true },
  { como: 'a atração, sem acento', termo: 'praca', acha: true },
  { como: 'o que nenhum card tem', termo: 'zzzqqq', acha: false },
];

async function naAgenda(navegador, url) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, '#/designer', { viewport: { width: 1440, height: 900 } });
  try {
    const alvo = p.locator('.secao-trello [data-card="roteiro-festa-e2e"]').first();
    await alvo.waitFor({ timeout: 15000 });
    await p.waitForTimeout(600);
    for (const b of BUSCAS) {
      await buscar(p, b.termo);
      const achou = await alvo.count();
      assert.equal(achou > 0, b.acha, `Agenda: ${b.como} ("${b.termo}") ${b.acha ? 'acha' : 'não acha'} o card da Festa`);
      if (b.termo === 'fstprc') await capturar(p, 'agenda-pela-key');
      await limpar(p);
    }
    // a Cozinha não é achada pela key da Festa
    await buscar(p, 'fstprc');
    assert.equal(await p.locator('.secao-trello [data-card]', { hasText: 'Cozinha' }).count(), 0, 'Agenda: a key da Festa não acha a Cozinha');
    await limpar(p);
    assert.deepEqual(erros, [], 'Agenda: nenhum erro na página');
    assert.deepEqual(aoTrello, [], 'Agenda: nenhum pedido ao Trello');
    console.log('ok   a Agenda acha o card pela key, pelo apelido, pelo caminho e pela atração');
  } finally {
    await ctx.close();
  }
}

async function nasProducoes(navegador, url, edicao = false) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, '#/designer/producoes', { viewport: { width: 1600, height: 900 } });
  try {
    await p.locator('.prod-card', { hasText: 'Festa' }).first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(600);
    for (const b of BUSCAS) {
      await buscar(p, b.termo);
      // a Cozinha sai deslizando: espera o fim do movimento
      if (b.acha) await p.waitForFunction(() => [...document.querySelectorAll('.prod-card')].some((c) => /Festa/.test(c.textContent)) && ![...document.querySelectorAll('.prod-card')].some((c) => /Cozinha/.test(c.textContent)), null, { timeout: 8000 });
      else await p.waitForFunction(() => document.querySelectorAll('.prod-card').length === 0, null, { timeout: 8000 });
      const festa = await p.locator('.prod-card', { hasText: 'Festa' }).count();
      assert.equal(festa > 0, b.acha, `Produções: ${b.como} ("${b.termo}") ${b.acha ? 'acha' : 'não acha'} o card da Festa`);
      if (b.acha) assert.equal(await p.locator('.prod-card', { hasText: 'Cozinha' }).count(), 0, `Produções: ${b.como}: a Cozinha sai da tela`);
      if (b.termo === 'fstprc') await capturar(p, 'producoes-pela-key');
      await limpar(p);
    }
    assert.deepEqual(erros, [], 'Produções: nenhum erro na página');
    assert.deepEqual(aoTrello, [], 'Produções: nenhum pedido ao Trello');
    console.log('ok   as Produções acham o card pela key, pelo apelido, pelo caminho e pela atração');
  } finally {
    await ctx.close();
  }
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', KEY_atracoes: 'keys_e2e' }, { registros: { ARTE_producao: ARTE, designers: [], atracoes: ATRACOES, KEY_atracoes: KEYS } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscarNaRede = async (u) => {
    throw new Error(`o teste não sai para a rede: ${u}`);
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso' }, consultar: teable.consultar, buscar: buscarNaRede };
  const CADASTRO = { TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes', TEABLE_ATRACOES: 'tblFalso_bseFalso_KEY_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: (env, o) => criarCadastros(env, { ...o, buscar: teable }), env: { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', ...CADASTRO } });
  await s.app.pessoasProntas;
  const h = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  // o roteiro da Festa, enviado para o card dela: a Agenda mostra o card compacto da Produção (#455)
  const em = new Date().toISOString();
  const { contarArtes } = await import(join(RAIZ, 'servidor', 'artes.mjs'));
  const meta = { claquete: `Festa na Praça ${dm(0)} SP`, titulo: 'Festa na Praça', programa: 'Festa na Praça', dataExibicao: diaSP(0), praca: 'SP', redator: 'Rita Sousa', editor: 'Edu Lopes', duracaoAlvoSeg: 30, duracaoModo: 'max' };
  s.db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('roteiro-festa-e2e', CHEFE, 'Chefe', JSON.stringify(meta), JSON.stringify(DOC), contarArtes(meta, DOC), em, em);
  const jaEsta = await fetch(`${s.api}/roteiros/roteiro-festa-e2e/trello`, { method: 'POST', headers: h, body: JSON.stringify({ jaEsta: { card: card(1) } }) });
  assert.ok(jaEsta.ok, `o roteiro da Festa no card dela: ${jaEsta.status}`);
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  const carga = await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: h });
  assert.equal(carga.status, 200, 'a carga das Produções');
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h });
  // o apelido da Produção da Festa
  const dado = await fetch(`${s.api}/apelidos`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: 'roteiro-festa-e2e', apelido: 'Pagodão do Bairro' }) });
  assert.equal(dado.status, 200, 'o apelido da Festa');
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    if (process.env.SO !== 'producoes') await naAgenda(navegador, s.url);
    if (process.env.SO !== 'agenda') await nasProducoes(navegador, s.url);
    console.log('e2e busca do card: ok');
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
