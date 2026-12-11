// Ponta a ponta do Roteiro sendo escrito em "Roteiros" (#189), rodado à parte do vitest: `npm run e2e:roteiros`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso (a Marina é redatora pelo e-mail; o Davi, designer, não tem cadastro; a Bia é da coordenação; a Lia, a
// administradora). Nomes e e-mails fictícios.
//
// No computador (claro): a Marina entra no Redator, que é "Roteiros" — o título, o Novo roteiro e a lupa na linha do
// título; sem a permissão de ver os de todos, a aba Meus só (sem a barra de abas, #231). O Novo roteiro abre a folha com o cursor no texto e o
// título no topo, sem claquete; ela digita o texto e o título, a bolinha verde diz "salvo" (nunca um ✓ verde) e, ao
// recarregar, está tudo lá. Na lista, o roteiro aparece em Meus (no Escrevendo), o filtro discreto dos escritos no
// PROMeiro o mantém, e a busca acha pelo título. Ela fecha o roteiro (só ela e convidados): o Davi não abre mais; reaberto, ele abre de novo.
//
// A Lia (administradora, #231): as duas abas, Meus e Todos; Meus conta só os dela, Todos traz os de todo mundo, com o
// "de quem" (que Meus não tem).
//
// O Davi (designer, escuro): o caminho "Roteiros" está na linha do logo da fila; sem os de todos, ele vê Meus (vazio) e
// abre o roteiro da Marina pelo link e vê que está só lendo (a faixa, o texto que não aceita digitar). O roteiro sendo escrito não está
// na fila dele. A Bia (coordenação) escreve no roteiro visível, sem a faixa.
//
// No celular (claro e escuro): a lista e a folha cabem, sem rolar para o lado.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e os vídeos do Novo roteiro (no computador, claro, e no celular,
// escuro).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:roteiros
const assert = require('node:assert/strict');
const { paresDaRodada } = require('./variantes.cjs');
const { mkdirSync, readdirSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, lugarDaLupa } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:roteiros');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const DAVI = 'davi.rocha@exemplo.com';
const BIA = 'bia.coord@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const ENV_CADASTROS = {
  TEABLE_URL: 'http://teable-falso',
  TEABLE_TOKEN: 'falso',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
};
const TABELAS = {
  tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }],
  tblKeyRed: [],
  tblEdi: [{ id: 'recE1', fields: { editor: 'Caio Brandão' } }],
  tblKeyEdi: [],
};
const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return ok({ records: TABELAS[tabela] });
}

async function entrar(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  // a folha se salva pela sala ao vivo (#191), e o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê
  // o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
const semCheckVerde = async (p, onde) => assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de ✓ verde`);
/** Nenhum item com faixa colorida na borda esquerda (a "unha"). */
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.folha-escrita *, .roteiros-escritos *, .escrita-so-lendo, .folha-escrita')].filter((e) => {
      const c = getComputedStyle(e);
      const borda = parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor;
      const sombra = /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      return borda || sombra;
    }).map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });

async function oDaMarina(navegador, url) {
  const video = CAPTURAS ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 1280, height: 800 } } } : {};
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light', ...video });
  await p.waitForSelector('.roteiros-escritos');
  assert.equal((await p.locator('.meus-roteiros h2').innerText()).trim(), 'Roteiros');
  // a redatora não vê os de todos: só os dela, sem a barra de abas (#231)
  assert.equal(await p.locator('.abas-roteiros').count(), 0, 'sem a aba Todos, nenhuma barra de abas');
  const lupa = await lugarDaLupa(p);
  assert.ok(lupa.ok, `a lupa na barra do topo, à esquerda do perfil: ${lupa.motivo}`);
  assert.ok(await p.locator('.caminhos-do-topo a.topo-roteiros[aria-current="page"]').count(), 'no Redator, "Roteiros" é o caminho da tela');
  await capturar(p, '01-roteiros-vazio-claro');

  // o Novo roteiro: a folha com o cursor no texto, o título no topo, sem claquete
  await p.click('.novo-roteiro');
  await p.waitForSelector('.folha-escrita');
  assert.match(p.url(), /#\/roteiros\/[\w-]+$/);
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  assert.equal(await p.locator('.folha-escrita .claquete, .folha-escrita [class*="claquete"]').count(), 0, 'sem claquete');
  assert.equal(await p.locator('.folha-escrita-titulo').getAttribute('placeholder'), 'Título do roteiro');
  await p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 12 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa.', { delay: 8 });
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('Desafio da Brasa, a final', { delay: 15 });
  await salvou(p);
  assert.equal((await p.locator('.escrita-salvo').innerText()).trim(), 'salvo');
  // a bolinha troca de cor numa transição (0.3s): a cor é a do fim dela
  await p.waitForTimeout(450);
  const cor = await p.locator('.escrita-salvo .bolinha-estado').evaluate((e) => getComputedStyle(e).backgroundColor);
  const verde = await p.evaluate(() => {
    const i = document.createElement('i');
    i.style.color = 'var(--ok)';
    document.body.append(i);
    const c = getComputedStyle(i).color;
    i.remove();
    return c;
  });
  assert.equal(cor, verde, 'a marca de salvo é a bolinha verde (--ok), desde o #345');
  await semCheckVerde(p, 'a folha');
  await semUnha(p, 'a folha');
  await capturar(p, '02-folha-claro');
  const id = /#\/roteiros\/([\w-]+)$/.exec(p.url())[1];

  // recarregar: o texto e o título voltam
  await p.reload();
  await p.waitForSelector('.folha-escrita .texto-escrita p');
  assert.equal(await p.locator('.folha-escrita-titulo').inputValue(), 'Desafio da Brasa, a final');
  const paragrafos = await p.locator('.texto-escrita p').allInnerTexts();
  assert.deepEqual(paragrafos, ['NESTE SÁBADO, A BRASA DECIDE.', 'Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa.']);

  // de volta à lista: em Meus (no Escrevendo); o filtro discreto dos escritos no PROMeiro o mantém; a busca acha pelo título
  await p.click('.escrita-voltar');
  await p.waitForSelector('.roteiros-escritos .ficha');
  assert.match(await p.locator('.roteiros-escritos .ficha').first().innerText(), /Desafio da Brasa, a final[\s\S]*Escrevendo/);
  await p.click('.filtro-escritos');
  assert.equal(await p.locator('.filtro-escritos').getAttribute('aria-pressed'), 'true');
  assert.match(await p.locator('.roteiros-escritos .ficha').first().innerText(), /Desafio da Brasa, a final/);
  await p.click('.filtro-escritos');
  await p.keyboard.press('/');
  await p.keyboard.type('brasa final');
  await p.waitForFunction(() => document.querySelectorAll('.roteiros-escritos .ficha').length === 1);
  await p.keyboard.type(' xyz');
  await p.waitForSelector('.nada-na-busca');
  await p.keyboard.press('Escape');
  await capturar(p, '03-meus-claro');
  await semCheckVerde(p, 'a lista');
  await semUnha(p, 'a lista');
  assert.deepEqual(erros, []);

  // o vídeo do Novo roteiro
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho) renameSync(caminho, join(CAPTURAS, 'novo-roteiro-computador-claro.webm'));
  return id;
}

async function fecharEReabrir(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await p.waitForSelector('.folha-escrita');
  await p.click('.escrita-visibilidade .visibilidade');
  await p.waitForSelector('.painel-compartilhar');
  assert.match(await p.locator('.painel-compartilhar').innerText(), /Fechado[\s\S]*Visível para a equipe/);
  await capturar(p, '04-quem-ve-claro');
  await p.click('.painel-compartilhar .modo:has-text("Fechado")');
  await salvou(p);
  assert.match(await p.locator('.escrita-visibilidade').innerText(), /Fechado/);
  await semCheckVerde(p, 'o painel de quem vê');

  const davi = await entrar(navegador, url, `#/roteiros/${id}`, DAVI, { viewport: { width: 1280, height: 800 } });
  await davi.p.waitForSelector('.lq[data-caso="sem-permissao"]');
  assert.equal(await davi.p.locator('.folha-escrita').count(), 0, 'fechado, o designer não abre');
  await davi.ctx.close();

  await p.click('.painel-compartilhar .modo:has-text("Visível para a equipe")');
  await salvou(p);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function oDoDavi(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, '#/designer', DAVI, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await p.waitForSelector('.caminhos-do-topo a.topo-roteiros');
  // o roteiro sendo escrito não está na fila
  await p.waitForTimeout(600);
  assert.ok(!(await p.locator('main').innerText()).includes('Desafio da Brasa'), 'o sendo escrito fora da fila');
  await p.click('.caminhos-do-topo a.topo-roteiros');
  await p.waitForSelector('.meus-vazio');
  assert.match(p.url(), /#\/roteiros$/);
  // sem os de todos (#231): Meus, só os dele (nenhum), sem as abas que saíram
  assert.equal(await p.locator('.abas-roteiros').count(), 0, 'o designer não tem a aba Todos');
  assert.equal(await p.locator('.novo-roteiro').count(), 0, 'o designer não começa roteiro');
  assert.ok(!(await p.locator('main').innerText()).includes('Desafio da Brasa'), 'o da Marina não está nos meus do designer');
  await capturar(p, '05-roteiros-designer-escuro');
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.escrita-so-lendo');
  assert.match(await p.locator('.escrita-so-lendo').innerText(), /só lendo[\s\S]*Marina Teles/);
  assert.equal(await p.locator('.texto-escrita').getAttribute('contenteditable'), 'false');
  await p.click('.texto-escrita');
  await p.keyboard.type('POR CIMA');
  assert.ok(!(await p.locator('.texto-escrita').innerText()).includes('POR CIMA'), 'o texto não aceita digitar');
  await semCheckVerde(p, 'só lendo');
  await semUnha(p, 'só lendo');
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, '06-so-lendo-escuro');
  assert.equal(p.url().endsWith(`#/roteiros/${id}`), true);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function asAbasDaLia(navegador, url) {
  // um roteiro da Lia: Meus conta só ele; Todos traz também o da Marina, com o "de quem"
  const r = await fetch(`${url.replace(/\/$/, '')}/api/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'da-lia-1', titulo: 'Recado da administração' }) });
  assert.equal(r.status, 201);
  // o computador no claro e o celular no escuro (no visual); na conferência, o celular também no claro
  for (const [tema, sufixo, opcoes] of [['light', 'claro', { viewport: { width: 1280, height: 800 } }], [...paresDaRodada().at(-1), devices['iPhone 13']]]) {
    const { ctx, p, erros } = await entrar(navegador, url, '#/roteiros', LIA, { ...opcoes, colorScheme: tema });
    await p.waitForSelector('.abas-roteiros [role="tab"]');
    const abas = () => p.locator('.abas-roteiros [role="tab"]').evaluateAll((as) => as.map((a) => ({ classe: a.className, ativa: a.getAttribute('aria-selected') === 'true', texto: a.textContent.trim(), dica: a.getAttribute('data-dica'), total: Number(a.querySelector('b, sup')?.textContent) })));
    const antes = await abas();
    assert.deepEqual(antes.map((a) => a.classe), ['aba-meus', 'aba-todos'], 'duas abas só: Meus e Todos');
    // a regra do ícone: a fechada só com o ícone e o número (o nome na dica); a ativa com o nome
    assert.deepEqual(antes.map((a) => [a.ativa, a.texto.replace(/\d+/g, '').trim(), a.dica]), [[true, 'Meus', null], [false, '', 'Todos']]);
    await p.waitForSelector('.roteiros-escritos .ficha');
    assert.equal(antes[0].total, 1, 'Meus conta só os da pessoa');
    assert.deepEqual(await p.locator('.roteiros-escritos .ficha .ficha-claquete b').allInnerTexts(), ['Recado da administração']);
    assert.equal(await p.locator('.de-quem').count(), 0, 'Meus sem o "de quem"');
    await semRolagemDeLado(p, `as abas (${sufixo})`);
    await capturar(p, `11-abas-meus-${sufixo}`);
    await p.click('.abas-roteiros .aba-todos');
    await p.waitForSelector('.de-quem');
    await p.waitForFunction(() => [...document.querySelectorAll('.roteiros-escritos .ficha .ficha-claquete b')].some((b) => b.textContent.includes('Desafio da Brasa')));
    const depois = await abas();
    assert.ok(depois[1].ativa && depois[1].total >= 2, `Todos traz os de todo mundo (${depois[1].total})`);
    assert.equal(depois[0].total, 1, 'Meus continua contando só os dela');
    await semCheckVerde(p, `as abas (${sufixo})`);
    await semRolagemDeLado(p, `Todos (${sufixo})`);
    await capturar(p, `12-abas-todos-${sufixo}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

async function aDaBia(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, BIA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await p.waitForSelector('.folha-escrita');
  assert.equal(await p.locator('.escrita-so-lendo').count(), 0, 'a coordenação escreve');
  await p.click('.texto-escrita p >> nth=-1');
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  await p.keyboard.type('TRILHA: sobe a batida.');
  await salvou(p);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function noCelular(navegador, url, id) {
  for (const [tema, sufixo] of paresDaRodada()) {
    const video = CAPTURAS && tema === 'dark' ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 390, height: 844 } } } : {};
    const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { ...devices['iPhone 13'], colorScheme: tema, ...video });
    await p.waitForSelector('.roteiros-escritos .ficha');
    await semRolagemDeLado(p, `a lista no celular (${sufixo})`);
    const lupa = await lugarDaLupa(p);
    assert.ok(lupa.ok, `a lupa no celular: ${lupa.motivo}`);
    await capturar(p, `07-roteiros-celular-${sufixo}`);
    if (tema === paresDaRodada().at(-1)[0]) {
      // o Novo roteiro no celular (na última volta: no escuro no visual, no claro na conferência): a folha com o cursor, salva sozinha
      await p.click('.novo-roteiro');
      await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
      await p.keyboard.type('LOC: a brasa no celular.', { delay: 20 });
      await salvou(p);
      await semRolagemDeLado(p, 'o Novo roteiro no celular');
      await capturar(p, '07b-novo-roteiro-celular-escuro');
      await p.goBack();
      await p.waitForSelector('.roteiros-escritos .ficha');
    }
    await p.goto(`${url}#/roteiros/${id}`);
    await p.waitForSelector('.folha-escrita .texto-escrita p');
    await semRolagemDeLado(p, `a folha no celular (${sufixo})`);
    await semCheckVerde(p, `a folha no celular (${sufixo})`);
    await capturar(p, `08-folha-celular-${sufixo}`);
    assert.deepEqual(erros, []);
    const caminho = await p.video()?.path();
    await ctx.close();
    if (caminho) renameSync(caminho, join(CAPTURAS, 'novo-roteiro-celular-escuro.webm'));
  }
}

async function noComputadorEscuro(navegador, url, id) {
  // o link da revisão de um roteiro sendo escrito leva à folha de escrita, sem ficar no histórico
  const { ctx, p } = await entrar(navegador, url, `#/r/${id}`, MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await p.waitForSelector('.folha-escrita .texto-escrita p');
  assert.ok(p.url().endsWith(`#/roteiros/${id}`), 'da revisão para a folha de escrita');
  assert.equal(await p.locator('.cadeado-do-texto').count(), 0, 'sem o cadeado da revisão');
  await semCheckVerde(p, 'a folha no escuro');
  await capturar(p, '09-folha-escuro');
  await p.goto(`${url}#/redator`);
  await p.waitForSelector('.roteiros-escritos .ficha');
  await capturar(p, '10-roteiros-meus-escuro');
  await ctx.close();
}

(async () => {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
  const navegador = await chromium.launch();
  try {
    const r = await fetch(`${s.api}/cadastros/coordenacao`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ email: BIA }) });
    assert.equal(r.status, 200);
    // o tour da revisão já visto: o convite não cobre a fila
    for (const email of [LIA, MARINA, DAVI, BIA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    const id = await oDaMarina(navegador, s.url);
    console.log('✔ o Novo roteiro abre a folha com o cursor, salva sozinho (bolinha verde) e volta ao recarregar; a lista com abas e busca');
    await fecharEReabrir(navegador, s.url, id);
    console.log('✔ fechado, o designer não abre; reaberto, abre');
    await oDoDavi(navegador, s.url, id);
    console.log('✔ o designer vê "Roteiros" no topo, só lê, e o sendo escrito não está na fila');
    await asAbasDaLia(navegador, s.url);
    console.log('✔ as duas abas: Meus só com os da pessoa, Todos com os de todo mundo e o "de quem"');
    await aDaBia(navegador, s.url, id);
    console.log('✔ a coordenação escreve no roteiro visível');
    await noCelular(navegador, s.url, id);
    console.log('✔ no celular, claro e escuro, sem rolar para o lado');
    await noComputadorEscuro(navegador, s.url, id);
    console.log('✔ no escuro, no computador; o link da revisão leva à folha de escrita');
    if (CAPTURAS) for (const f of readdirSync(join(CAPTURAS, 'video'), { withFileTypes: true }).filter((f) => f.isFile())) console.log(`vídeo: ${f.name}`);
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
