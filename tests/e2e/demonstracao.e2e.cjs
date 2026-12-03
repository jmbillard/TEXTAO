// Ponta a ponta da instância de demonstração (#428, spec #421, ADR 0013), rodado à parte do vitest:
// `npm run e2e:demonstracao`.
//
// Sobe o servidor DE VERDADE (`node servidor/index.mjs`, num processo à parte), como na imagem de produção
// (NODE_ENV=production), com DEMO=1 e a DEMO_SENHA, numa pasta de dados temporária e numa porta livre. As variáveis de
// conector vão preenchidas de propósito, com endereços que não existem: a demonstração tem de ignorá-las. O Vite serve
// as telas e repassa /api ao servidor. Nada é falso: nem Trello, nem Teable, nem vocabulário.
// - a entrada: a senha errada não passa; a certa abre as pessoas fictícias; a Marina entra, com a etiqueta
//   "demonstração" no topo;
// - o fluxo inteiro: a Marina escreve e manda para aprovar; a Helena aprova pelo Hoje; a Produção nasce na Entrada e o
//   Téo pega; a Paula arrasta do "para escalar" para a Elis, na Pauta de hoje;
// - o recomeçar: quem não é administrador não tem a seção; o Bento recomeça na Configuração › Sistema, e os dados
//   voltam aos de partida (o roteiro e a Produção feitos na demonstração somem);
// - as capturas da demonstração recém-recomeçada, no escuro: o Hoje, os Roteiros, as Produções e a Pauta;
// - o tour de cada tela (#434): começa sozinho na primeira visita de cada pessoa a cada tela, pula, não volta, o "?"
//   reabre e o recomeçar zera; cada passo de cada tela tem a âncora na tela (se uma some, falha), o tour segue o papel
//   (a Helena recebe o aprovar, o Téo não) e cabe no celular, no claro e no escuro. Nos fluxos de antes, as pessoas
//   entram com os tours já vistos (o `abrir` marca), para o tour não ficar na frente.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:demonstracao
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdirSync, mkdtempSync, realpathSync, rmSync, existsSync } = require('node:fs');
const net = require('node:net');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { checksVerdes, rolagemNosCantos, escolherNoBalao } = require('./coerencia.cjs');
const { andarPeloTour, catalogo, passoNaTela, reabrirPeloInterrogacao, semTour } = require('./tours-das-telas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:demonstracao');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const CAPTURAS = process.env.CAPTURAS || '';
const SENHA = 'senha-inventada-da-demo';
const MARINA = 'marina.lobo@exemplo.com';
const HELENA = 'helena.sarmento@exemplo.com';
const TEO = 'teo.arantes@exemplo.com';
const PAULA = 'paula.viana@exemplo.com';
const BENTO = 'bento.aguiar@exemplo.com';
const CAIO = 'caio.tavares@exemplo.com';
const JOANA = 'joana.prates@exemplo.com';
const NARA = 'nara.queiroz@exemplo.com';
const RUI = 'rui.bastos@exemplo.com';
const LIA = 'lia.moreno@exemplo.com';
const DAVI = 'davi.rocha@exemplo.com';
const IGOR = 'igor.salles@exemplo.com';
/** As telas com tour (#434): quem entra pelos fluxos de antes entra com todos vistos. */
const TELAS_COM_TOUR = ['hoje', 'roteiros', 'escrita', 'fila', 'revisao', 'producoes', 'card', 'pauta', 'montar', 'filmes', 'configuracao'];
const ID = 'feito-na-demonstracao';

const FUSO = 'America/Sao_Paulo';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;

const portaLivre = () =>
  new Promise((ok, erro) => {
    const s = net.createServer().once('error', erro);
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** O servidor de verdade, num processo: a imagem de produção com DEMO=1. Devolve a porta, o log e o `descer`. */
async function subirADemonstracao() {
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-demo-e2e-'));
  const porta = await portaLivre();
  const log = [];
  const processo = spawn(process.execPath, ['--no-warnings', join(RAIZ, 'servidor', 'index.mjs')], {
    cwd: RAIZ,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      DEMO: '1',
      DEMO_SENHA: SENHA,
      PORT: String(porta),
      DADOS: pasta,
      ESTATICOS: join(pasta, 'sem-site'),
      // as de conector, preenchidas de propósito: a demonstração ignora (e nada sai para estes endereços, que não existem)
      TRELLO_KEY: '0'.repeat(32),
      TRELLO_TOKEN: 'ATTA' + '0'.repeat(72),
      TRELLO_QUADRO: 'quadroQueNaoExiste',
      TEABLE_URL: 'http://teable.invalid:3000',
      TEABLE_TOKEN: 'token-que-nao-vale',
      TEABLE_PG_URL: 'postgres://ninguem:nada@teable-db.invalid:5432/nada',
      TEABLE_PG_ESQUEMA: 'bseQueNaoExiste',
      N8N_FILMES_LER: 'http://n8n.invalid:5678/webhook/nada',
      REDIS_URL: 'redis://redis.invalid:6379',
      CADASTRO_ADMINS: 'alguem.de.fora@exemplo.com',
      // o modo de desenvolvimento não vale na imagem de produção, nem na demonstração
      DESENVOLVIMENTO: '1',
      PERFIL_LOCAL: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const pronto = new Promise((ok, erro) => {
    const ler = (b) => {
      const t = String(b);
      log.push(t);
      if (/PROMeiro \(demonstração\) em/.test(t)) ok();
    };
    processo.stdout.on('data', ler);
    processo.stderr.on('data', ler);
    processo.once('exit', (c) => erro(new Error(`o servidor da demonstração saiu (${c}):\n${log.join('')}`)));
    setTimeout(() => erro(new Error(`o servidor da demonstração não subiu:\n${log.join('')}`)), 60_000).unref();
  });
  await pronto;
  return {
    pasta,
    porta,
    log: () => log.join(''),
    async descer() {
      processo.removeAllListeners('exit');
      processo.kill('SIGTERM');
      await new Promise((ok) => (processo.exitCode !== null ? ok() : processo.once('exit', ok)));
      rmSync(pasta, { recursive: true, force: true });
    },
  };
}

async function subirOVite(portaApi) {
  const { createServer } = await import('vite');
  const react = (await import('@vitejs/plugin-react')).default;
  const porta = await portaLivre();
  const cache = mkdtempSync(join(tmpdir(), 'promeiro-demo-vite-'));
  const vite = await createServer({
    configFile: false,
    root: RAIZ,
    logLevel: 'silent',
    cacheDir: cache,
    plugins: [react()],
    server: { port: porta, strictPort: true, fs: { allow: [RAIZ, realpathSync(join(RAIZ, 'node_modules'))] }, proxy: { '/api': { target: `http://localhost:${portaApi}`, ws: true } } },
  });
  await vite.listen();
  return {
    url: `http://localhost:${porta}/`,
    async descer() {
      await vite.close();
      rmSync(cache, { recursive: true, force: true });
    },
  };
}

const capturar = async (p, nome, fullPage = false) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage });
};
const unhas = (p, seletor) =>
  p.evaluate((s) =>
    [...document.querySelectorAll(s)]
      .filter((e) => {
        const c = getComputedStyle(e);
        return (parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      })
      .map((e) => e.className),
  seletor);
async function regrasDeUI(p, onde, seletor) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: sem check verde`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
  assert.deepEqual(await unhas(p, seletor), [], `${onde}: sem unha`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
}
/** A etiqueta "demonstração" no topo, à vista. */
async function etiquetaNoTopo(p, onde) {
  const e = p.locator('.barra-topo .etiqueta-da-demo');
  await e.waitFor({ timeout: 15000 });
  assert.match(await e.innerText(), /demonstração|demo/i, `${onde}: a etiqueta`);
  const caixa = await e.boundingBox();
  assert.ok(caixa && caixa.width > 20 && caixa.y >= 0 && caixa.y < 90, `${onde}: a etiqueta está no topo, à vista`);
}

/** Um navegador novo; com `quem`, já dentro da demonstração como a pessoa (pela rota, com a senha). Com `comTour`, a
    pessoa entra como está (o tour da tela começa na primeira visita); sem ele, com os tours das telas já vistos. */
async function abrir(navegador, url, hash, quem, { comTour = false, ...opcoes } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', timezoneId: FUSO, locale: 'pt-BR', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  if (quem) {
    const r = await ctx.request.post(`${url}api/demo/entrar`, { data: { senha: SENHA, pessoa: quem } });
    assert.equal(r.status(), 200, `entrar como ${quem}`);
    if (!comTour) assert.equal((await ctx.request.post(`${url}api/eu/tour`, { data: { telas: TELAS_COM_TOUR } })).status(), 200, `os tours vistos de ${quem}`);
  }
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  const pedir = async (caminho, corpo) => {
    const r = corpo === undefined ? await ctx.request.get(`${url}api${caminho}`) : await ctx.request.post(`${url}api${caminho}`, { data: corpo });
    return { status: r.status(), corpo: await r.json().catch(() => null) };
  };
  return { ctx, p, erros, pedir };
}

/** O retrato dos dados, pelo administrador: para comparar a partida com o depois do recomeçar. */
async function retrato(pedir) {
  const producoes = (await pedir('/producoes')).corpo;
  const blocos = (await pedir('/producoes/por-praca')).corpo.blocos;
  const escritos = (await pedir('/roteiros-escritos')).corpo.roteiros.map((r) => r.id).sort();
  const escalar = (await pedir('/pauta/para-escalar')).corpo.claquetes.map((c) => c.claquete).sort();
  const cadastros = (await pedir('/cadastros')).corpo;
  return {
    total: producoes.total,
    porEtapa: producoes.porEtapa,
    cards: blocos.flatMap((b) => Object.entries(b.colunas).flatMap(([coluna, cards]) => cards.map((c) => `${b.praca}/${coluna}/${c.claquete}`))).sort(),
    escritos,
    escalar,
    atracoes: cadastros.atracoes.map((a) => a.nome).sort(),
    fila: (await pedir('/roteiros')).corpo.length,
  };
}

async function aEntrada(navegador, url) {
  // a Marina entra pela tela, com os tours já vistos (o tour da tela tem o teste dele, #434)
  await (await abrir(navegador, url, '', MARINA)).ctx.close();
  const { ctx, p, erros } = await abrir(navegador, url, '', null);
  await p.waitForSelector('.tela-espera[data-espera="demo"]', { timeout: 20000 });
  assert.equal(await p.locator('.espera-pessoa').count(), 0, 'antes da senha, nenhuma pessoa aparece');
  assert.match(await p.locator('.espera-topo .etiqueta-da-demo').innerText(), /demonstração/i);
  await p.fill('#entrar-senha-da-demo', 'uma-senha-errada-qualquer');
  await p.click('.espera-entrar .botao.primario');
  await p.waitForSelector('.espera-erro');
  assert.match(await p.locator('.espera-erro').innerText(), /não confere/);
  await capturar(p, '01-entrada-senha-escuro');
  await p.fill('#entrar-senha-da-demo', SENHA);
  await p.click('.espera-entrar .botao.primario');
  await p.waitForSelector('.espera-pessoa');
  assert.equal(await p.locator('.espera-pessoa').count(), 13, 'as treze pessoas fictícias');
  const texto = await p.locator('.espera-pessoas').innerText();
  for (const papel of ['Redator', 'Coordenador de promo', 'Produtor do design', 'Designer', 'Produtor da edição', 'Editor', 'Administrador']) assert.ok(texto.includes(papel), `a lista tem ${papel}`);
  assert.doesNotMatch(texto, /globo/i);
  await regrasDeUI(p, 'a escolha da pessoa', '.espera-pessoas, .espera-pessoas *');
  await capturar(p, '02-entrada-pessoas-escuro');
  await p.locator('.espera-pessoa', { hasText: 'Marina Lobo' }).click();
  await etiquetaNoTopo(p, 'o Hoje da Marina');
  await p.waitForSelector('.hoje-bloco');
  assert.match(await p.locator('.perfil-botao').innerText(), /Marina|ML/);
  // o perfil: a pessoa fictícia e o trocar de pessoa
  await p.click('.perfil-botao');
  await p.waitForSelector('.perfil-painel .perfil-trocar-de-pessoa');
  assert.match(await p.locator('.perfil-painel').innerText(), /pessoa fictícia da demonstração/);
  await capturar(p, '03-hoje-da-redatora-escuro');
  await p.click('.perfil-trocar-de-pessoa');
  await p.waitForSelector('.tela-espera[data-espera="demo"] .espera-pessoa', { timeout: 20000 });
  assert.equal(await p.locator('#entrar-senha-da-demo').count(), 0, 'trocar de pessoa não pede a senha de novo');
  assert.deepEqual(erros, []);
  await ctx.close();
  // no celular, a etiqueta continua no topo
  const cel = await abrir(navegador, url, '', MARINA, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await etiquetaNoTopo(cel.p, 'o celular');
  await cel.p.waitForSelector('.hoje-bloco');
  assert.ok(await cel.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'o celular não rola para o lado');
  await capturar(cel.p, '04-hoje-celular-escuro');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
}

async function escreverEMandar(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', MARINA);
  assert.equal((await pedir('/roteiros-escritos', { id: ID, titulo: `Cozinha Aberta ${diaMes(mais(hoje, 9))}` })).status, 201, 'o roteiro novo');
  await p.goto(`${url}#/roteiros/${ID}`);
  await p.reload();
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 });
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  await p.keyboard.type('NESTA SEMANA, A COZINHA É DE QUEM ASSISTE.', { delay: 6 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('RECEITAS DA PLATEIA', { delay: 6 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.keyboard.press('Enter');
  await p.keyboard.type('SÁBADO, 11H', { delay: 6 });
  await p.keyboard.press('ControlOrMeta+u');
  await p.waitForSelector('.artes-da-escrita .arte-da-escrita >> nth=1');
  // #433: a praça na folha, obrigatória para mandar para aprovar
  await escolherNoBalao(p.locator('.folha-escrita-praca'), 'RJ');
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 10000 });
  await etiquetaNoTopo(p, 'a página do roteiro');
  await p.waitForSelector('.escrita-mandar:not([disabled])');
  await capturar(p, '05-escrevendo-escuro');
  await p.click('.escrita-mandar');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function aprovar(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', HELENA);
  const item = p.locator(`.hoje-bloco[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${ID}"]`);
  await item.waitFor({ timeout: 20000 });
  // os de partida também esperam por ela
  assert.ok((await p.locator('.hoje-bloco[data-bloco="aprovar"] .hoje-roteiro').count()) >= 4, 'os de partida e o novo no "Para aprovar"');
  await capturar(p, '06-para-aprovar-no-hoje-escuro');
  await item.click();
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 15000 });
  await p.click('.escrita-aprovar');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="aprovado"]', { timeout: 15000 });
  await p.waitForSelector('.avisos .aviso');
  assert.match(await p.locator('.avisos .aviso').first().innerText(), /Entrada da arte[\s\S]*para escalar/);
  await capturar(p, '07-aprovado-escuro');
  const fila = (await pedir('/roteiros')).corpo.find((x) => x.escritoDe === ID);
  assert.ok(fila?.meta?.claquete, 'a cópia do aprovado na fila, com a claquete');
  assert.match(fila.meta.claquete, /COZINHA ABERTA/);
  assert.equal(fila.trello?.url, undefined, 'sem card no Trello');
  assert.deepEqual(erros, []);
  await ctx.close();
  return fila.meta.claquete;
}

async function pegarNaEntrada(navegador, url, claquete) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/designer/producoes', TEO);
  const daColuna = (coluna) => p.locator(`.prod-coluna[data-coluna="${coluna}"] .prod-card`, { has: p.locator('.prod-claquete', { hasText: claquete }) });
  const card = daColuna('entrada');
  await card.waitFor({ timeout: 20000 });
  assert.match(await card.innerText(), /2 artes/, 'as duas artes marcadas');
  await etiquetaNoTopo(p, 'as Produções');
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  await card.locator('.prod-pegar').click();
  await daColuna('produzindo').waitFor({ timeout: 15000 });
  await regrasDeUI(p, 'as Produções', '.prod-card, .prod-card *');
  await capturar(p, '08-pegou-na-entrada-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function montarNaPauta(navegador, url, claquete) {
  const { ctx, p, erros } = await abrir(navegador, url, `#/pauta/dia/${hoje}`, PAULA);
  await p.locator('.pauta-sanfona').waitFor({ timeout: 20000 });
  const lista = p.locator('.pauta-para-escalar');
  await lista.waitFor();
  const cartao = lista.locator('.coluna-claquete', { hasText: claquete });
  await cartao.waitFor();
  assert.equal(await p.locator('.pauta-falha').count(), 0, 'sem a falha do Teable');
  const alvo = p.locator('.pauta-dia-aberto .pauta-turno-editor[data-editor="Elis Fontes"]');
  await p.waitForTimeout(900);
  await alvo.scrollIntoViewIfNeeded();
  const de = await cartao.boundingBox();
  const para = await alvo.boundingBox();
  await p.mouse.move(de.x + 60, de.y + de.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(de.x + 60 + ((para.x + 80 - de.x - 60) * i) / 12, de.y + de.height / 2 + ((para.y + 20 - de.y - de.height / 2) * i) / 12);
  await p.waitForFunction(() => document.querySelector('.pauta-turno-editor.sobre'));
  await p.mouse.up();
  const base = claquete.replace(/\s*\([A-Z]+\)$/, '');
  await p.waitForFunction((c) => [...document.querySelectorAll('.pauta-turno-editor[data-editor="Elis Fontes"] .pauta-texto')].some((e) => e.textContent.includes(c)), base, { timeout: 15000 });
  await p.waitForFunction((c) => ![...document.querySelectorAll('.pauta-para-escalar .coluna-claquete')].some((e) => e.textContent.includes(c)), claquete);
  await regrasDeUI(p, 'a Pauta montada', '.pauta-turno-editor, .pauta-turno-editor *, .pauta-para-escalar *');
  await capturar(p, '09-montada-na-pauta-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function recomecar(navegador, url, partida) {
  // quem não é administrador não tem a Configuração nem recomeça pela rota
  const helena = await abrir(navegador, url, '', HELENA);
  assert.equal((await helena.pedir('/demo/recomecar', {})).status, 403, 'a Helena não recomeça');
  await helena.ctx.close();

  const { ctx, p, erros, pedir } = await abrir(navegador, url, '#/configuracao/sistema', BENTO);
  const mexido = await retrato(pedir);
  assert.equal(mexido.total, partida.total + 1, 'a Produção feita na demonstração');
  assert.ok(mexido.escritos.includes(ID), 'o roteiro feito na demonstração');
  const secao = p.locator('.cfg-secao[data-secao="demonstracao"]');
  await secao.waitFor({ timeout: 20000 });
  assert.equal(await p.locator('.cfg-secao[data-secao="senha"]').count(), 0, 'sem a senha da rede local na demonstração');
  await secao.scrollIntoViewIfNeeded();
  await secao.locator('[data-demo="recomecar"]').click();
  await secao.locator('[data-demo="confirmar"]').waitFor();
  assert.match(await secao.innerText(), /Não tem desfazer/);
  await regrasDeUI(p, 'a seção da demonstração', '.cfg-secao[data-secao="demonstracao"], .cfg-secao[data-secao="demonstracao"] *');
  await capturar(p, '10-recomecar-confirmar-escuro');
  await secao.locator('[data-demo="confirmar"]').click();
  // volta sozinho ao Hoje, já com os dados de partida, e o Bento continua dentro
  await p.waitForSelector('.hoje, .hoje-bloco, .pagina .barra-topo .etiqueta-da-demo', { timeout: 60000 });
  await p.waitForFunction(() => location.hash === '#/' || location.hash === '', null, { timeout: 60000 });
  await etiquetaNoTopo(p, 'depois de recomeçar');
  // #434: o recomeçar zerou os tours vistos (o Bento tinha todos): o do Hoje começa sozinho de novo
  assert.equal(await passoNaTela(p, 30000), 'dia', 'depois de recomeçar, o tour do Hoje começa sozinho');
  await p.keyboard.press('Escape');
  await semTour(p);
  const depois = await retrato(pedir);
  assert.deepEqual(depois, partida, 'depois de recomeçar, os dados de partida');
  assert.ok(!depois.escritos.includes(ID), 'o roteiro feito na demonstração sumiu');
  assert.equal((await pedir('/eu')).corpo.email, BENTO, 'o Bento continua dentro');
  assert.deepEqual(erros.filter((e) => !/Failed to fetch|NetworkError|503/.test(e)), []);
  await ctx.close();
}

/* ---------- o tour de cada tela (#434) ---------- */

/** Os tours que a pessoa já viu, como o servidor guarda. */
const vistosDe = async (pedir) => (await pedir('/eu')).corpo.toursDasTelas;

/** A primeira visita começa o tour; pular (o Esc e o "pular tour") não volta; o "?" reabre; as setas e o Terminar. */
async function oTourComecaPulaENaoVolta(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', JOANA, { comTour: true });
  assert.deepEqual(await vistosDe(pedir), [], 'a Joana ainda não viu nenhum tour');
  assert.equal(await passoNaTela(p), 'dia', 'na primeira visita ao Hoje, o tour começa sozinho, no primeiro passo');
  assert.equal(await p.locator('.tour-balao').getAttribute('aria-label'), 'Tour: Hoje');
  assert.deepEqual(await vistosDe(pedir), ['hoje'], 'mostrado, o tour do Hoje fica guardado como visto');
  // o tour não segura a tela: o clique passa (o perfil abre e fecha por baixo do tour)
  await p.click('.perfil-botao');
  await p.waitForSelector('.perfil-painel');
  // o Esc pula o tour (antes de fechar o que está por baixo), e ele não volta ao recarregar
  await p.keyboard.press('Escape');
  await semTour(p);
  await p.reload();
  await p.waitForSelector('.hoje-bloco');
  await p.waitForTimeout(2500);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'pulado, o tour do Hoje não volta sozinho');
  // outra tela, outra primeira visita: o tour dos Roteiros começa; o "pular tour" pula
  await p.click('.caminhos-do-topo .topo-roteiros');
  assert.equal(await passoNaTela(p), 'lista', 'na primeira visita aos Roteiros, o tour deles começa');
  await p.locator('.tour-pe .botao-texto', { hasText: 'pular tour' }).click();
  await semTour(p);
  assert.deepEqual(await vistosDe(pedir), ['hoje', 'roteiros']);
  // sair do meio do tour para outra tela: o tour da tela de antes sai, e o da nova (a primeira visita) começa
  await p.click('.caminhos-do-topo .topo-pauta');
  assert.equal(await passoNaTela(p), 'semana', 'a Pauta, na primeira visita');
  await p.click('.caminhos-do-topo .topo-hoje');
  await p.waitForSelector('.hoje-bloco');
  await p.waitForTimeout(2000);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'de volta ao Hoje, nenhum tour: o dele já foi visto');
  // o "?" do Hoje reabre o tour, do primeiro passo; as setas andam e voltam, e o Terminar fecha
  assert.equal(await reabrirPeloInterrogacao(p), 'dia', 'o "?" reabre o tour do Hoje');
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => document.querySelector('.tour-pe')?.getAttribute('data-passo') !== 'dia');
  const segundo = await passoNaTela(p);
  assert.match(await p.locator('.tour-prog').innerText(), /^2\//);
  await p.keyboard.press('ArrowLeft');
  await p.waitForFunction(() => document.querySelector('.tour-pe')?.getAttribute('data-passo') === 'dia');
  assert.notEqual(segundo, 'dia');
  const cat = await catalogo(p);
  const ids = await andarPeloTour(p, cat.hoje, 'o Hoje da Joana, pelas setas', { andar: 'tecla' });
  assert.deepEqual(ids, ['dia', 'escrevendo', 'voltou', 'caminhos'], 'o Hoje da redatora');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** Cada tela, com quem a vê na demonstração e os passos que essa pessoa recebe, na ordem. `antes` leva até a tela. */
const fecharOTourDeAntes = async (p) => {
  // o tour da tela de passagem (se a pessoa ainda não o viu) sai da frente
  if (!(await passoNaTela(p, 4000).catch(() => null))) return;
  await p.keyboard.press('Escape');
  await semTour(p);
};
const TOURS = [
  ['hoje', HELENA, '', ['dia', 'aprovar', 'escrevendo', 'voltou', 'caminhos']],
  ['hoje', TEO, '', ['dia', 'meus', 'chegou', 'caminhos']],
  ['hoje', NARA, '', ['dia', 'meus', 'panorama', 'caminhos']],
  ['hoje', RUI, '', ['dia', 'pauta', 'caminhos']],
  ['roteiros', MARINA, '#/redator', ['lista', 'novo', 'exibir', 'roteiro']],
  ['escrita', CAIO, '#/roteiros/demo-flor-de-sal', ['folha', 'texto', 'tipo', 'artes', 'mandar', 'comentar']],
  ['escrita', HELENA, '#/roteiros/demo-cozinha-aberta', ['folha', 'texto', 'tipo', 'artes', 'aprovar', 'comentar']],
  ['escrita', TEO, '#/roteiros/demo-cozinha-aberta', ['folha', 'artes', 'comentar']],
  ['fila', TEO, '#/designer', ['chegar', 'conta', 'dia', 'ficha']],
  ['revisao', TEO, '#/designer', ['claquete', 'artes', 'proximo', 'salvo'], async (p) => (await fecharOTourDeAntes(p), p.locator('.ficha-acoes .botao').first().click())],
  ['producoes', LIA, '#/designer/producoes', ['visoes', 'bloco', 'pegar', 'abrir', 'filtros']],
  ['producoes', RUI, '#/editor/producoes', ['visoes', 'bloco', 'abrir', 'filtros']],
  ['card', LIA, '#/designer/producoes', ['cabeca', 'texto', 'artes', 'conversa', 'etapa'], async (p) => (await fecharOTourDeAntes(p), p.locator('.prod-coluna[data-coluna="entrada"] .prod-card .prod-claquete').first().click())],
  ['card', RUI, '#/editor/producoes', ['cabeca', 'texto', 'artes', 'conversa'], async (p) => (await fecharOTourDeAntes(p), p.locator('.prod-card .prod-claquete').first().click())],
  ['pauta', PAULA, `#/pauta/dia/${hoje}`, ['semana', 'minha', 'escalar', 'dia', 'montar']],
  ['pauta', RUI, `#/pauta/dia/${hoje}`, ['semana', 'minha', 'dia']],
  ['montar', PAULA, '#/pauta/montar', ['dias', 'claquetes', 'posicao', 'recado', 'publicar']],
  ['filmes', TEO, '#/filmes', ['previa', 'agenda', 'forma']],
  ['configuracao', BENTO, '#/configuracao', ['paginas', 'pessoas', 'atracoes', 'pagina', 'recomecar']],
  ['configuracao', NARA, '#/configuracao', ['paginas', 'atracoes', 'pagina']],
];

/** Todos os passos de todas as telas: cada âncora está na tela para alguém, e o tour de cada pessoa é o do papel dela. */
async function osPassosDeCadaTela(navegador, url) {
  const visto = new Map();
  let cat = null;
  for (const [tela, quem, hash, esperados, antes] of TOURS) {
    const onde = `${tela} · ${quem.split('@')[0]}`;
    const { ctx, p, erros } = await abrir(navegador, url, hash, quem, { comTour: true });
    if (antes) await antes(p);
    cat ??= await catalogo(p);
    const ids = await andarPeloTour(p, cat[tela], onde, { capturar: CAPTURAS ? (id) => capturar(p, `tour-${tela}-${quem.split('.')[0]}-${id}-escuro`) : null });
    assert.deepEqual(ids, esperados, `${onde}: os passos, na ordem`);
    for (const id of ids) visto.set(`${tela}/${id}`, true);
    assert.deepEqual(erros, [], onde);
    await ctx.close();
  }
  const todos = Object.entries(cat).flatMap(([tela, passos]) => passos.map((x) => `${tela}/${x.id}`));
  assert.deepEqual(todos.filter((x) => !visto.has(x)), [], 'todo passo do catálogo apareceu na tela para alguém (a âncora existe)');
  assert.deepEqual(Object.keys(cat).sort(), [...TELAS_COM_TOUR].sort(), 'as telas com tour');
}

/** O tour segue o papel: na mesma folha, a Helena (Coordenador de promo) recebe o aprovar e o Téo (Designer) não. */
async function oTourSegueOPapel(navegador, url) {
  const passosDe = async (quem) => {
    // os dois já viram o tour da folha: o "?" da folha reabre (também na demonstração)
    const { ctx, p } = await abrir(navegador, url, '#/roteiros/demo-cozinha-aberta', quem);
    await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 });
    const cat = await catalogo(p);
    assert.equal(await reabrirPeloInterrogacao(p), 'folha', `o "?" da folha reabre o tour (${quem})`);
    const ids = await andarPeloTour(p, cat.escrita, `a folha · ${quem}`);
    const temOBotao = await p.locator('.escrita-aprovar').count();
    await ctx.close();
    return { ids, temOBotao };
  };
  const helena = await passosDe(HELENA);
  const teo = await passosDe(TEO);
  assert.ok(helena.temOBotao > 0 && helena.ids.includes('aprovar'), 'a Helena aprova e recebe o passo de aprovar');
  assert.ok(teo.temOBotao === 0 && !teo.ids.includes('aprovar'), 'o Téo não aprova e não recebe o passo de aprovar');
  assert.ok(!teo.ids.includes('mandar') && !teo.ids.includes('texto'), 'o Téo só lê: sem o escrever e sem o mandar');
}

/** No celular e no claro: o tour começa, cabe na tela e nada vaza (as mesmas conferências, com os passos que cabem). */
async function oTourNoCelularENoClaro(navegador, url) {
  const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  // quem ainda não viu o tour destas telas nos testes de antes: aqui ele também começa sozinho
  const casos = [
    ['hoje', DAVI, '', { ...celular }, 'celular-escuro'],
    ['producoes', DAVI, '#/designer/producoes', { ...celular, colorScheme: 'light' }, 'celular-claro'],
    ['pauta', BENTO, `#/pauta/dia/${hoje}`, { ...celular }, 'celular-escuro'],
    ['escrita', JOANA, '#/roteiros/demo-cozinha-aberta', { ...celular, colorScheme: 'light' }, 'celular-claro'],
    ['hoje', IGOR, '', { colorScheme: 'light' }, 'claro'],
    ['montar', BENTO, '#/pauta/montar', { colorScheme: 'light' }, 'claro'],
  ];
  for (const [tela, quem, hash, opcoes, nome] of casos) {
    const { ctx, p, erros } = await abrir(navegador, url, hash, quem, { comTour: true, ...opcoes });
    const cat = await catalogo(p);
    const ids = await andarPeloTour(p, cat[tela], `${tela} · ${nome}`, { minimo: 2, capturar: CAPTURAS ? (id) => capturar(p, `tour-${tela}-${id}-${nome}`) : null });
    assert.ok(ids.length >= 2, `${tela} · ${nome}: ${ids.join(', ')}`);
    assert.deepEqual(erros, [], `${tela} · ${nome}`);
    await ctx.close();
  }
}

/** A demonstração recém-recomeçada, no escuro: o Hoje, os Roteiros, as Produções e a Pauta. */
async function capturasDaPartida(navegador, url) {
  if (!CAPTURAS) return;
  const telas = [
    ['11-partida-hoje-escuro', HELENA, ''],
    ['12-partida-roteiros-escuro', MARINA, '#/redator'],
    ['13-partida-producoes-escuro', TEO, '#/designer/producoes'],
    ['14-partida-pauta-escuro', PAULA, `#/pauta/dia/${hoje}`],
  ];
  for (const [nome, quem, hash] of telas) {
    const { ctx, p } = await abrir(navegador, url, hash, quem, { viewport: { width: 1440, height: 1100 } });
    await etiquetaNoTopo(p, nome);
    await p.waitForLoadState('networkidle').catch(() => {});
    await p.waitForTimeout(1500);
    await capturar(p, nome);
    await ctx.close();
  }
}

async function principal() {
  const servidor = await subirADemonstracao();
  const vite = await subirOVite(servidor.porta);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // a partida: o log diz que é a demonstração, que ignorou os conectores, e o banco é o dela
    const log = servidor.log();
    assert.match(log, /instância de DEMONSTRAÇÃO/);
    assert.match(log, /variáveis ignoradas[^\n]*TRELLO_KEY[^\n]*TEABLE_URL/);
    assert.match(log, /dados de partida: 10 atrações, 13 pessoas/);
    assert.doesNotMatch(log, /MODO DE DESENVOLVIMENTO/);
    assert.ok(existsSync(join(servidor.pasta, 'demonstracao', 'demonstracao.db')), 'o banco da demonstração');
    assert.ok(!existsSync(join(servidor.pasta, 'roteirista.db')), 'o banco de verdade não é criado');
    // sem sessão, nada abre; e os atalhos do modo de teste não valem
    const semSessao = await fetch(`${vite.url}api/roteiros`, { headers: { 'cf-access-authenticated-user-email': BENTO, 'x-perfil-email': BENTO } });
    assert.equal(semSessao.status, 401, 'o cabeçalho do Access e o perfil local não entram');
    console.log('ok: subiu como na produção, com DEMO=1: banco à parte, conectores ignorados, nada do modo de teste');

    const admin = await abrir(navegador, vite.url, '', BENTO);
    const partida = await retrato(admin.pedir);
    await admin.ctx.close();
    assert.equal(partida.atracoes.length, 10);
    assert.ok(partida.total >= 7 && partida.porEtapa.entrada >= 2 && partida.porEtapa.produzindo >= 2 && partida.porEtapa.entregue >= 2, 'as Produções de partida em todas as etapas');

    await aEntrada(navegador, vite.url);
    console.log('ok: a entrada: a senha, as pessoas fictícias, a etiqueta "demonstração" no topo (computador e celular), trocar de pessoa');
    await escreverEMandar(navegador, vite.url);
    console.log('ok: a Marina escreveu e mandou para aprovar');
    const claquete = await aprovar(navegador, vite.url);
    console.log(`ok: a Helena aprovou pelo Hoje: ${claquete} nasceu, sem o Trello`);
    await pegarNaEntrada(navegador, vite.url, claquete);
    console.log('ok: o Téo pegou a Produção na Entrada');
    await montarNaPauta(navegador, vite.url, claquete);
    console.log('ok: a Paula levou do "para escalar" para a Elis: a Pauta montada');
    await recomecar(navegador, vite.url, partida);
    console.log('ok: o recomeçar, só do administrador, voltou aos dados de partida');
    await capturasDaPartida(navegador, vite.url);
    await oTourComecaPulaENaoVolta(navegador, vite.url);
    console.log('ok: o tour da tela começa na primeira visita, pula (Esc e "pular tour"), não volta, e o "?" reabre; as setas andam');
    await osPassosDeCadaTela(navegador, vite.url);
    console.log(`ok: os ${TOURS.length} tours, tela a tela e papel a papel: toda âncora está na tela, o balão cabe e nada vaza`);
    await oTourSegueOPapel(navegador, vite.url);
    console.log('ok: o tour segue o papel: a Helena recebe o aprovar, o Téo não');
    await oTourNoCelularENoClaro(navegador, vite.url);
    console.log('ok: o tour no celular e no claro');
    assert.doesNotMatch(servidor.log(), /ECONNREFUSED|ENOTFOUND|\.invalid/, 'nada tentou sair para os conectores');
    console.log('ok: nenhum pedido saiu para os conectores');
  } catch (e) {
    falhou = true;
    console.error(e);
    if (CAPTURAS) for (const [i, c] of navegador.contexts().entries()) for (const [k, pg] of c.pages().entries()) await pg.screenshot({ path: join(CAPTURAS, `falha-${i}-${k}.png`) }).catch(() => {});
    console.error(servidor.log().split('\n').slice(-25).join('\n'));
  } finally {
    await navegador.close();
    await vite.descer();
    await servidor.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
