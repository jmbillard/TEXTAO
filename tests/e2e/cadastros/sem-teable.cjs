// Ponta a ponta do cadastro do PROMeiro sem o Teable (#423, ADR 0013), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=sem-teable node tests/e2e/cadastros.e2e.cjs`.
//
// Sobe o servidor e o Vite sem nenhuma variável do Teable e sem o Trello (banco temporário, nada sai para a rede). Na
// Configuração · Pessoas e papéis, a aba Cadastros (a AbaDaLista, como as outras): o administrador cadastra um
// designer com o e-mail do login, um editor e um redator, com a key; a lupa do topo busca na lista aberta. Depois, o
// designer abre as Produções e pega o card da Entrada (o "Pegar"), sem o Teable. Claro e escuro, no computador; e o
// celular, só consulta. Nomes, e-mails e claquetes fictícios. Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=sem-teable node tests/e2e/cadastros.e2e.cjs');
  process.exit(1);
}

const LIA = 'lia.moraes@exemplo.com';
const TEO = 'teo.reis@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const capturar = (p, nome) => (CAPTURAS ? p.screenshot({ path: join(CAPTURAS, `${nome}.png`) }) : null);

async function abrir(navegador, url, hash, { email = LIA, tema = 'light', viewport = { width: 1440, height: 900 } } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, colorScheme: tema, viewport, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}

const ABA = '.cfg-cadastros-aba';
const linhas = (p) => p.locator(`${ABA} .cfg-tp-corpo > .vaga-y:not(.saindo) .cfg-tp-linha b`).allTextContents();

/** Abre a lista do tipo (a aba fechada só tem o ícone, com o nome no title). */
async function escolher(p, tipo) {
  const fechada = p.locator(`${ABA} .cfg-cad-tipos [role="tab"][data-dica="${tipo}"]`);
  if (await fechada.count()) await fechada.click();
  await p.locator(`${ABA} .cfg-cad-tipos [role="tab"][aria-selected="true"]`, { hasText: tipo }).waitFor();
}

async function cadastrar(p, tipo, nome, email) {
  await escolher(p, tipo);
  await p.locator(`${ABA} .cfg-mais-pessoa`).click();
  await p.locator(`${ABA} .cfg-cad-novo input[aria-label="Nome"]`).fill(nome);
  if (email) await p.locator(`${ABA} .cfg-cad-novo input[type="email"]`).fill(email);
  await p.locator(`${ABA} .cfg-cad-novo .botao.primario`).click();
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: nome }).waitFor();
}

async function noComputador(navegador, s, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas', { tema });
  // as três abas da página: a fechada mostra só o ícone, com o nome no title
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Cadastros"]').click();
  await p.locator(ABA).waitFor();
  if (tema === 'light') {
    await cadastrar(p, 'Designers', 'Téo Reis', TEO);
    await cadastrar(p, 'Editores', 'Nina Paz', 'nina.paz@exemplo.com');
    // a key do editor (a mesma peça das atrações)
    await p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Nina Paz' }).locator('.key.nova').click();
    await p.locator(`${ABA} .key.editando`).fill('NINA');
    await p.locator(`${ABA} .key.editando`).press('Enter');
    await p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Nina Paz' }).locator('.key', { hasText: 'NINA' }).waitFor();
    await cadastrar(p, 'Redatores', 'Rui Campos', '');
  }
  await escolher(p, 'Designers');
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: 'Téo Reis' }).waitFor();
  assert.deepEqual(await linhas(p), ['Téo Reis']);
  assert.equal(await p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Téo Reis' }).locator('.c-email').textContent(), TEO);
  // nada de unha e nada vaza para o lado
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'rolagem de lado');
  await p.waitForTimeout(800);
  await capturar(p, `01-cadastros-designers-${nome}`);
  // o e-mail do login à vista em toda largura, com um rótulo para cada célula
  for (const largura of [601, 768, 901, 955]) {
    await p.setViewportSize({ width: largura, height: 900 });
    assert.equal(await p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Téo Reis' }).locator('.c-email').isVisible(), true, `cadastros ${nome}, ${largura} px: o e-mail do login`);
    const naArvore = (linha) => p.locator(`${ABA} ${linha}`).first().evaluate((l) => [...l.children].filter((c) => getComputedStyle(c).display !== 'none').length);
    assert.equal(await naArvore('.cfg-tp-cabeca'), await naArvore('.cfg-tp-linha'), `cadastros ${nome}, ${largura} px: um rótulo para cada célula`);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await escolher(p, 'Editores');
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: 'Nina Paz' }).waitFor();
  await p.waitForTimeout(700);
  await capturar(p, `02-cadastros-editores-${nome}`);
  // a lupa do topo busca na lista aberta
  await p.locator('.lupa-do-topo .busca.lupa input').fill('nina').catch(async () => {
    await p.locator('.lupa-do-topo button').first().click();
    await p.locator('.lupa-do-topo .busca.lupa input').fill('nina');
  });
  await p.waitForFunction(() => document.querySelectorAll('.cfg-cadastros-aba .cfg-tp-corpo > .vaga-y:not(.saindo) .cfg-tp-linha').length === 1);
  assert.deepEqual(erros, [], `cadastros ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: cadastros ${nome}: a aba Cadastros, designer, editor com key e redator, sem o Teable; a lupa`);
}

/** A rede cai depois de o servidor gravar: o cadastro aparece na lista sem recarregar a página, e com a rede de fora, quando ela volta. */
async function aRespostaQueSePerdeu(navegador, s) {
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas');
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Cadastros"]').click();
  await escolher(p, 'Redatores');
  const noServidor = (nome) => s.db.prepare("SELECT count(*) AS n FROM cadastro_registros WHERE tabela = 'redatores' AND campos LIKE ?").get(`%${nome}%`).n;
  await p.route((u) => u.pathname === '/api/cadastros/redatores', async (r) => (await r.fetch(), await r.abort()));
  await cadastrar(p, 'Redatores', 'Davi Lemos', '');
  assert.equal(await p.locator(`${ABA} .cfg-cad-novo input[aria-label="Nome"]`).inputValue(), 'Davi Lemos', 'o que a pessoa digitou fica');
  await p.locator(`${ABA} .cfg-cad-novo .botao-texto`, { hasText: 'cancelar' }).click();

  // com a leitura também sem rede
  const semLeitura = (r) => r.abort();
  const daLista = (u) => u.pathname === '/api/cadastros';
  await p.route(daLista, semLeitura);
  await p.locator(`${ABA} .cfg-mais-pessoa`).click();
  await p.locator(`${ABA} .cfg-cad-novo input[aria-label="Nome"]`).fill('Iara Nunes');
  await p.locator(`${ABA} .cfg-cad-novo .botao.primario`).click();
  await p.locator(`${ABA} .cfg-falha`).waitFor();
  assert.equal(noServidor('Iara Nunes'), 1);
  await p.unroute(daLista, semLeitura);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: 'Iara Nunes' }).waitFor();
  assert.deepEqual(erros, [], 'a resposta que se perdeu: erros na página');
  await ctx.close();
  console.log('ok: a resposta do cadastrar que se perdeu: o cadastro aparece sem recarregar a página');
}

async function pegar(navegador, s, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  // uma Produção na Entrada, sem card (nada do Trello)
  const agora = new Date().toISOString();
  const id = `prodSemTeable${nome}`;
  s.db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'RJ', 'entrada', '[]', ?, ?, ?)").run(id, `SHOW INVENTADO ${nome.toUpperCase()} 02/12`, agora, agora, agora);
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/designer/producoes', { email: TEO, tema });
  const card = p.locator(`[data-card="${id}"], [data-producao="${id}"]`).first();
  const botao = p.locator('.prod-pegar', { has: p.locator(':scope') }).filter({ has: p.locator(':scope') });
  await p.locator('.prod-pegar').first().waitFor();
  await capturar(p, `03-pegar-antes-${nome}`);
  await p.locator(`.prod-pegar[aria-label^="Pegar SHOW INVENTADO ${nome.toUpperCase()}"]`).click();
  await p.waitForFunction(async (pid) => {
    const r = await fetch('/api/producoes/por-praca');
    const j = await r.json();
    return JSON.stringify(j).includes(pid) && j.blocos.some((b) => JSON.stringify(b.produzindo ?? b).includes(pid));
  }, id);
  const etapa = s.db.prepare('SELECT etapa, designers FROM producoes WHERE id = ?').get(id);
  assert.deepEqual([etapa.etapa, JSON.parse(etapa.designers)], ['produzindo', ['Téo Reis']]);
  await p.waitForTimeout(600);
  await capturar(p, `04-pegar-depois-${nome}`);
  void card;
  void botao;
  assert.deepEqual(erros, [], `pegar ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: pegar ${nome}: o designer do cadastro do PROMeiro pega o card da Entrada, sem o Teable`);
}

async function noCelular(navegador, s, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas', { tema, viewport: { width: 390, height: 844 } });
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Cadastros"]').click();
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: 'Téo Reis' }).waitFor();
  // só consulta: sem o "+" e sem a lixeira
  assert.equal(await p.locator(`${ABA} .cfg-mais-pessoa`).count(), 0);
  assert.equal(await p.locator(`${ABA} .lixo-cad`).count(), 0);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'rolagem de lado no celular');
  await p.waitForTimeout(700);
  await capturar(p, `05-cadastros-celular-${nome}`);
  assert.deepEqual(erros, [], `celular ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: cadastros no celular ${nome}: só consulta`);
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: LIA } });
  const navegador = await chromium.launch();
  try {
    for (const tema of esquemasDaRodada()) await noComputador(navegador, s, tema);
    await aRespostaQueSePerdeu(navegador, s);
    for (const tema of esquemasDaRodada()) await pegar(navegador, s, tema);
    for (const tema of esquemasDaRodada()) await noCelular(navegador, s, tema);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
