// A Dock do editor e as peças da folha (#612): o que as revisões acharam quebrado depois da troca do protótipo pela
// tela de escrita.
// - A 1500 px, num roteiro mandado e aprovado (com os envios na lateral): esconder a Decupagem pela Dock esconde a
//   Decupagem, não as Artes; o Alt+3 (Revisão) esconde os Arquivos e a Decupagem; o Alt+1 (Decupagem) só desdobra as
//   listas, sem rolar a página nem a lateral.
// - No modo Folha, a barra da seleção aparece com o trecho selecionado; o Esc cala a barra, e o Esc seguinte sai do
//   modo Folha.
// - O Buscar da Dock fecha a busca como o Esc: o achado fica selecionado e o foco volta ao texto.
// - A 1100 px (a grade média), o primeiro Esc e o primeiro clique fora fecham a gaveta das listas.
// - A lista à vista tem o fundo suave do escolhido, não o disco cheio (B-S4).
//
// Nomes e textos fictícios. NODE_PATH=$(npm root -g) PARTE=dock npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { LIA, MARINA, modoFolha, subirEscrita } = require('./comum.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [{ nome: 'Brasa na Panela', chaves: ['BRASA'] }], redatores: ['Marina Teles'], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const EXIBE = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 3);
const DIA = `${EXIBE.getDate()}/${String(EXIBE.getMonth() + 1).padStart(2, '0')}`;
const DIA_ISO = `${EXIBE.getFullYear()}-${String(EXIBE.getMonth() + 1).padStart(2, '0')}-${String(EXIBE.getDate()).padStart(2, '0')}`;
const P = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const DOC = { type: 'doc', content: [P('locucao', 'NESTE SÁBADO, OITO CHURRASQUEIROS NA BRASA.'), P('edicao', '00:02 Abre no fogo'), P('locucao', 'A FINAL É AO VIVO, DEPOIS DO JORNAL.')] };

/** Os cartões da lateral e se cada um está à vista. */
const CARTOES = { claquete: '.claquete-da-escrita', tempo: '.cartao-do-tempo', arquivos: '.escrita-lado .material-do-roteiro, .escrita-lado .cartao-do-material', envios: '.andamento-da-arte', artes: '.artes-da-escrita', decupagem: '.decupagem-na-lateral' };
const aVista = (p) =>
  p.evaluate((cartoes) => {
    const r = {};
    for (const [nome, sel] of Object.entries(cartoes)) {
      const el = document.querySelector(sel);
      r[nome] = !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 1 && getComputedStyle(el).visibility !== 'hidden';
    }
    return r;
  }, CARTOES);
/** Espera as vagas da lateral pararem. */
const parar = (p) => p.waitForTimeout(900);

const dock = (p) => p.locator('aside[aria-label="Ver e mostrar"]');
const lista = (p, nome) => dock(p).locator('[aria-label="As listas ao lado da folha"]').getByRole('button', { name: nome, exact: true });

function conferencia() {
  const falhas = [];
  return {
    confere: (ok, msg) => ok || falhas.push(msg),
    fim: (onde) => assert.deepEqual(falhas, [], `${onde}:\n${falhas.join('\n')}`),
  };
}

const comoEm = (api) => (email) => (caminho, init = {}) => fetch(`${api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });

/** Os roteiros são todos semeados antes de abrir a primeira folha. */
async function semear(como, id) {
  const m = como(MARINA);
  assert.equal((await m('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: `Brasa na Panela ${DIA}, a final` }) })).status, 201);
  const r = await (await m(`/roteiros/${id}`)).json();
  const meta = { ...r.meta, titulo: `Brasa na Panela ${DIA}, a final`, programa: 'Brasa na Panela', dataExibicao: DIA_ISO, praca: 'RJ', duracaoAlvoSeg: 30 };
  assert.equal((await m(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta, doc: DOC }, nArtes: 0 }) })).status, 200);
}

async function entrar(nav, url, id, viewport) {
  const ctx = await nav.newContext({ viewport, colorScheme: 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (x) => x.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita', { timeout: 20000 }).catch((e) => {
    throw new Error(`a folha não abriu (${erros.join(' | ')})`, { cause: e });
  });
  await p.waitForTimeout(900);
  return { ctx, p, erros };
}

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: join(CAPTURAS, `dock-${nome}.png`) });
};

/** Seleciona `texto` no editor, com o foco nele. */
const selecionar = (p, texto) =>
  p.evaluate((t) => {
    const raiz = document.querySelector('.texto-escrita');
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(t);
      if (i < 0) continue;
      raiz.focus();
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      return true;
    }
    return false;
  }, texto);
const barraDaSelecao = (p) => p.locator('[role="toolbar"][aria-label="O trecho selecionado"]');

/** O roteiro aprovado a 1500 px: as listas da Dock, os workspaces, a barra no modo Folha e o Buscar da Dock. */
async function aprovado(nav, s) {
  const { confere, fim } = conferencia();
  const como = comoEm(s.api);
  const { ctx, p, erros } = await entrar(nav, s.url, 'dock-aprovado', { width: 1500, height: 900 });
  // mandado e aprovado com a folha aberta: os envios chegam à lateral
  assert.equal((await como(MARINA)('/roteiros-escritos/dock-aprovado/aprovacao', { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) })).status, 200);
  const aprovar = await como(LIA)('/roteiros-escritos/dock-aprovado/aprovacao', { method: 'POST', body: JSON.stringify({ acao: 'aprovar', conferida: { claquete: `BRASA ${DIA} (A)`, programa: 'Brasa na Panela', dataExibicao: DIA_ISO } }) });
  assert.equal(aprovar.status, 200, await aprovar.text());
  await p.waitForSelector('.andamento-da-arte', { timeout: 15000 });
  // o workspace Escrita, com as listas todas à vista
  await p.keyboard.press('Alt+2');
  await parar(p);
  const antes = await aVista(p);
  confere(antes.decupagem && antes.artes && antes.envios, `de começo, a Decupagem, as Artes e os envios à vista (${JSON.stringify(antes)})`);
  // B-S4 (auditoria de 22/12/2026): a lista à vista tem o fundo suave do escolhido, não o disco cheio na cor do texto
  const fundo = await lista(p, 'Artes').evaluate((el) => {
    const cor = getComputedStyle(el).backgroundColor;
    const alfa = /\/\s*([\d.]+)\)$/.exec(cor)?.[1] ?? /rgba\([^)]*,\s*([\d.]+)\)$/.exec(cor)?.[1] ?? '1';
    return { cor, alfa: Number(alfa), pressionado: el.getAttribute('aria-pressed') };
  });
  confere(fundo.pressionado === 'true' && fundo.alfa < 0.2, `a lista à vista no fundo suave (${JSON.stringify(fundo)})`);

  // esconder a Decupagem pela Dock esconde a Decupagem, e só ela
  await lista(p, 'Decupagem').click();
  await parar(p);
  const semDecupagem = await aVista(p);
  confere(!semDecupagem.decupagem, `esconder a Decupagem esconde a Decupagem (${JSON.stringify(semDecupagem)})`);
  confere(semDecupagem.artes && semDecupagem.envios && semDecupagem.claquete, `esconder a Decupagem deixa as Artes, os envios e a claquete (${JSON.stringify(semDecupagem)})`);
  await capturar(p, 'sem-decupagem');
  await lista(p, 'Decupagem').click();
  await parar(p);

  // a Revisão (Alt+3): sem os Arquivos e sem a Decupagem; o resto à vista
  await p.keyboard.press('Alt+3');
  await parar(p);
  const revisao = await aVista(p);
  confere(!revisao.decupagem && !revisao.arquivos, `a Revisão esconde a Decupagem e os Arquivos (${JSON.stringify(revisao)})`);
  confere(revisao.artes && revisao.claquete && revisao.tempo && revisao.envios, `a Revisão deixa a claquete, o Tempo, as Artes e os envios (${JSON.stringify(revisao)})`);
  await capturar(p, 'revisao');

  // a Decupagem (Alt+1) desdobra os Arquivos e a Decupagem, sem rolar nada. Parte da Escrita, já nas Colunas: a troca
  // da folha (as páginas da Revisão) e a do jeito de ver guardam o lugar da leitura, e isso não é das listas
  await p.keyboard.press('Alt+2');
  await parar(p);
  await p.evaluate(() => document.querySelector('[data-dock-ver="colunas"]').click());
  await parar(p);
  await p.evaluate(() => {
    scrollTo(0, 0);
    document.querySelector('.escrita-lado').scrollTop = 0;
  });
  await p.waitForTimeout(200);
  // quem pede para rolar até um cartão da lateral (com tudo já à vista, o pedido não mexe na tela, mas mexeria com o
  // cartão fora dela)
  await p.evaluate(() => {
    window.rolarAteOCartao = 0;
    const antes = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (...a) {
      if (this.closest('.escrita-lado')) window.rolarAteOCartao++;
      return antes.apply(this, a);
    };
  });
  await p.keyboard.press('Alt+1');
  await parar(p);
  const rolagem = await p.evaluate(() => ({ pagina: scrollY, lateral: document.querySelector('.escrita-lado').scrollTop, pedidos: window.rolarAteOCartao }));
  confere(rolagem.pagina === 0 && rolagem.lateral === 0 && rolagem.pedidos === 0, `o Alt+1 não rola a página nem a lateral (${JSON.stringify(rolagem)})`);
  const decupagem = await aVista(p);
  confere(decupagem.decupagem && decupagem.arquivos && !decupagem.artes, `a Decupagem mostra os Arquivos e a Decupagem e esconde as Artes (${JSON.stringify(decupagem)})`);
  await p.keyboard.press('Alt+2');
  await parar(p);

  // o Buscar da Dock fecha a busca como o Esc: o achado selecionado e o foco no texto
  await p.locator('.texto-escrita').click();
  await p.keyboard.press('Control+f');
  await p.waitForSelector('[role="search"][aria-label="Buscar na folha"] input[aria-label="Buscar"]');
  await p.keyboard.type('jornal');
  await p.waitForTimeout(300);
  await dock(p).getByRole('button', { name: /^Buscar e substituir/ }).click();
  await p.waitForTimeout(400);
  const fechou = await p.evaluate(() => ({
    selecionado: getSelection().toString(),
    foco: !!document.activeElement?.closest('.texto-escrita'),
    destaque: [...(CSS.highlights?.keys() ?? [])].some((k) => k === 'busca-na-folha-atual'),
  }));
  confere(fechou.selecionado.toLowerCase() === 'jornal' && fechou.foco && fechou.destaque, `o Buscar da Dock deixa o achado selecionado, destacado e o foco no texto (${JSON.stringify(fechou)})`);

  // o modo Folha: a barra da seleção à vista com o trecho selecionado; o Esc cala a barra e o seguinte sai da Folha
  await modoFolha(p, true);
  await p.waitForTimeout(400);
  await selecionar(p, 'OITO CHURRASQUEIROS');
  await p.waitForTimeout(500);
  confere(await barraDaSelecao(p).isVisible(), 'no modo Folha, a barra da seleção aparece com o trecho selecionado');
  await capturar(p, 'modo-folha');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  confere(!(await barraDaSelecao(p).isVisible()), 'o Esc cala a barra da seleção');
  confere(await p.locator('.pagina-escrita.modo-folha').count(), 'o primeiro Esc fecha a barra, e a folha continua no modo Folha');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(600);
  confere(!(await p.locator('.pagina-escrita.modo-folha').count()), 'o Esc seguinte sai do modo Folha');

  confere(!erros.length, `sem erro na página (${erros.join(' | ')})`);
  await ctx.close();
  fim('o roteiro aprovado a 1500 px');
}

/** A 1100 px: a gaveta das listas fecha no primeiro Esc e no primeiro clique fora. */
async function gaveta(nav, s) {
  const { confere, fim } = conferencia();
  const { ctx, p, erros } = await entrar(nav, s.url, 'dock-gaveta', { width: 1100, height: 800 });
  const lateral = () => p.locator('.escrita-lado').isVisible();
  confere(!(await lateral()), 'a gaveta começa fechada');
  await lista(p, 'Tempo').click();
  await parar(p);
  confere(await lateral(), 'o Tempo da Dock abre a gaveta');
  await capturar(p, 'gaveta-aberta');
  await p.keyboard.press('Escape');
  await parar(p);
  confere(!(await lateral()), 'o primeiro Esc fecha a gaveta');
  await lista(p, 'Tempo').click();
  await parar(p);
  confere(await lateral(), 'o Tempo da Dock abre a gaveta de novo');
  await p.mouse.click(420, 520);
  await parar(p);
  confere(!(await lateral()), 'o primeiro clique fora fecha a gaveta');
  confere(!erros.length, `sem erro na página (${erros.join(' | ')})`);
  await ctx.close();
  fim('a gaveta a 1100 px');
}

async function rodar() {
  const { chromium } = require('playwright');
  const s = await subirEscrita(TABELAS);
  const como = comoEm(s.api);
  await como(MARINA)('/eu/tour', { method: 'POST' });
  await semear(como, 'dock-aprovado');
  await semear(como, 'dock-gaveta');
  const nav = await chromium.launch();
  try {
    // as duas metades rodam sempre: o relatório mostra as falhas de ambas
    const falhas = [];
    for (const parte of [aprovado, gaveta]) await parte(nav, s).catch((e) => falhas.push(e.message));
    assert.deepEqual(falhas, [], falhas.join('\n'));
    console.log('ok: a Dock do editor (#612)');
  } finally {
    await nav.close();
    await s.descer();
  }
}

module.exports = { rodar };
