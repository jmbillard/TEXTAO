// Ponta a ponta da instância de demonstração (#428, spec #421, ADR 0013), rodado à parte do vitest:
// `npm run e2e:demonstracao`.
//
// Sobe o servidor DE VERDADE (`node servidor/index.mjs`, num processo à parte), como na imagem de produção
// (NODE_ENV=production), com DEMO=1 e a DEMO_SENHA, numa pasta de dados temporária e numa porta livre. As variáveis de
// conector vão preenchidas de propósito, com endereços que não existem: a demonstração tem de ignorá-las. O Vite serve
// as telas e repassa /api ao servidor. Nada é falso: nem Trello, nem Teable, nem vocabulário.
// - a entrada: a senha errada não passa; a certa abre as pessoas fictícias; a Marina entra, com a etiqueta
//   "demonstração" no topo; a etiqueta troca de pessoa, no computador e no celular (#577), e o Sair fica no fim do
//   menu do perfil; a escolha (#576), a 1440, a 1366 e a 390, com a Helena no alto e as outras por equipe;
// - o roteiro da demonstração (#578): embaixo da barra do topo, em toda tela, com os passos na ordem de
//   `src/dados/roteiroDaDemonstracao.json`; fecha, continua fechado em outra tela e reabre ao lado da etiqueta; o botão
//   de um passo troca para a pessoa e abre a tela dele; no celular, cabe sem rolar de lado;
// - o fluxo inteiro, na ordem do roteiro da demonstração (o mesmo JSON: o texto que o visitante lê é a ordem que este
//   teste segue): o redator escreve e manda para aprovar; a coordenadora aprova pelo Hoje; a Produção nasce na Entrada
//   e o designer pega; a produtora da edição arrasta do "para escalar" para o editor, na Pauta de hoje, publica hoje
//   pelo aviso do rascunho e o editor vê a chamada chegar no Hoje, sem recarregar (#589); no Hoje da Paula, no celular,
//   o "para escalar", o "Pôr em…", o rascunho de hoje com o Publicar e o vazio quando nada espera (#585); o
//   administrador recomeça;
// - o recomeçar: quem não é administrador não tem a seção; o Bento recomeça na Configuração › Sistema, e os dados
//   voltam aos de partida (o roteiro e a Produção feitos na demonstração somem); a Marina, em outra janela, lê o aviso
//   de que a demonstração recomeçou antes de a tela dela mudar (#586);
// - as capturas da demonstração recém-recomeçada, no escuro: o Hoje, os Roteiros, as Produções e a Pauta;
// - o tour de cada tela (#434): o "visto" é do visitante, no navegador dele (#579): só o tour do Hoje começa sozinho,
//   uma vez por visitante (dois visitantes na mesma pessoa veem, e a pessoa seguinte do mesmo visitante não); pula, não
//   volta, o "Tour desta tela" reabre (as outras telas só por ele) e o recomeçar zera; cada passo de cada tela tem a âncora na tela
//   (se uma some, falha), o tour segue o papel (a Helena recebe o aprovar, o Téo não) e cabe no celular, no claro e no
//   escuro. Nos fluxos de antes, o navegador entra com o tour do Hoje já visto (o `abrir` marca), para ele não ficar na
//   frente.
// - o primeiro roteiro (#590), no computador e no celular: depois do tour da folha, o cursor volta ao texto e o que se
//   digita entra; o Mandar sem título e sem praça deixa os dois marcados na folha depois de o aviso sumir; no celular, o
//   mandar tem o nome à vista e o "···" só tem o descartar.
// - o acabamento (#436): a varredura das telas, no computador e no celular, falha se o texto da página (ou um title, um
//   aria-label ou um placeholder) citar o Trello, o Teable, o n8n, o Portainer, o GitHub, o Teams (#437), "Globo" ou
//   outro nome real do vocabulário embutido; a
//   folha abre com um trecho de tipo desconhecido; o "Tour desta tela" é um botão só no cartão dos atalhos (na Fila, abre o tour da
//   revisão) e está no menu do perfil, também no celular; e os Filmes não aparecem (nem pelo endereço).
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:demonstracao
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, existsSync } = require('node:fs');
const net = require('node:net');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { rolagemNosCantos, escolherNoBalao, semCheckVerde, semRolagemDeLado, textoCortadoNosBotoes } = require('./coerencia.cjs');
const { abrirTela } = require('./chegar.cjs');
const { hoje, aoMeioDia } = require('./dia.cjs');
const { novoRoteiroNaEscrita, pracaDaClaquete } = require('./escrita/comum.cjs');
const { andarPeloTour, catalogo, passoNaTela, abrirOsAtalhos, reabrirPelosAtalhos, semTour } = require('./tours-das-telas.cjs');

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
/** O roteiro da demonstração (#578), o mesmo que o visitante vê: a ordem do fluxo que este teste segue. */
const ROTEIRO = require('../../src/dados/roteiroDaDemonstracao.json');
const [ESCREVE, APROVA, PEGA, ESCALA, VE_CHEGAR, RECOMECA] = ROTEIRO.passos.map((p) => p.pessoa);
/** As telas com tour (#434). */
const TELAS_COM_TOUR = ['hoje', 'roteiros', 'escrita', 'fila', 'revisao', 'producoes', 'card', 'pauta', 'montar', 'filmes', 'configuracao'];
/** #436: os Filmes não existem na demonstração (sem a prévia e sem o Teable): o tour deles fica só no catálogo. */
const TELAS_FORA_DA_DEMO = ['filmes'];
const ID = 'feito-na-demonstracao';

const FUSO = 'America/Sao_Paulo';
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
  const processo = spawn(process.execPath, ['--no-warnings', '--require', join(__dirname, 'meio-dia.cjs'), join(RAIZ, 'servidor', 'index.mjs')], {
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
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
  assert.deepEqual(await unhas(p, seletor), [], `${onde}: sem unha`);
  await semRolagemDeLado(p, onde);
}
/** A etiqueta "demonstração" no topo, à vista. Abaixo de 400 px, com o roteiro da demonstração logo abaixo, é ele o
    aviso: a etiqueta sai da barra. */
async function etiquetaNoTopo(p, onde) {
  const e = p.locator('.barra-topo .etiqueta-da-demo');
  await e.waitFor({ state: 'attached', timeout: 15000 });
  if (await p.evaluate(() => innerWidth < 400 && !!document.querySelector('.roteiro-da-demonstracao:not([data-fechado])'))) {
    assert.equal(await e.isVisible(), false, `${onde}: a etiqueta fora da barra, o roteiro logo abaixo`);
    return;
  }
  await e.waitFor();
  assert.match(await e.innerText(), /demonstração|demo/i, `${onde}: a etiqueta`);
  const caixa = await e.boundingBox();
  assert.ok(caixa && caixa.width > 20 && caixa.y >= 0 && caixa.y < 90, `${onde}: a etiqueta está no topo, à vista`);
}

/** O "visto" dos tours no navegador do visitante (#579), como o `src/dados/demonstracao.ts` guarda. */
const CHAVE_DOS_TOURS_VISTOS = 'promeiro:demonstracao:tours-vistos';
const vistosNoNavegador = (p) => p.evaluate((chave) => JSON.parse(localStorage.getItem(chave) ?? '[]'), CHAVE_DOS_TOURS_VISTOS);
/** O nome de uma pessoa fictícia, como o servidor manda (o roteiro da demonstração só guarda o e-mail). */
const nomeNaDemo = async (pedir, email) => (await pedir('/eu')).corpo.demo.pessoas.find((x) => x.email === email).nome;

/** Um navegador novo (um visitante novo); com `quem`, já dentro da demonstração como a pessoa (pela rota, com a senha).
    Com `comTour`, o visitante chega sem ter visto tour nenhum (o do Hoje começa sozinho); sem ele, o navegador já viu
    todos (#579). */
async function abrir(navegador, url, hash, quem, { comTour = false, ...opcoes } = {}) {
  const vistos = comTour ? {} : { storageState: { cookies: [], origins: [{ origin: new URL(url).origin, localStorage: [{ name: CHAVE_DOS_TOURS_VISTOS, value: JSON.stringify(TELAS_COM_TOUR) }] }] } };
  const tela = await abrirTela(navegador, { url }, hash || '#', {
    // sem o cabeçalho do Access nem o tour já visto do helper: a pessoa entra pela rota, com a senha
    pessoa: null,
    tour: false,
    tema: 'escuro',
    contexto: { viewport: { width: 1440, height: 1000 }, timezoneId: FUSO, locale: 'pt-BR', ...vistos, ...opcoes },
    async antes({ ctx }) {
      // quem olha o tour fica no relógio de verdade: o tour não depende do dia da pauta
      if (!comTour) await aoMeioDia(ctx);
      if (!quem) return;
      const r = await ctx.request.post(`${url}api/demo/entrar`, { data: { senha: SENHA, pessoa: quem } });
      assert.equal(r.status(), 200, `entrar como ${quem}`);
    },
  });
  const { ctx, p, erros } = tela;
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
  // o visitante entra pela tela, com os tours já vistos (o tour da tela tem o teste dele, #434)
  const { ctx, p, erros } = await abrir(navegador, url, '', null);
  await p.waitForSelector('.tela-espera[data-espera="demo"]', { timeout: 20000 });
  assert.equal(await p.locator('.espera-pessoa').count(), 0, 'antes da senha, nenhuma pessoa aparece');
  assert.match(await p.locator('.espera-topo .etiqueta-da-demo').innerText(), /demonstração/i);
  // #580: o que o PROMeiro faz, que tudo é inventado e que nada sai dali, sem citar conector
  const entrada = await p.locator('.espera-conteudo').innerText();
  assert.match(entrada, /PROMeiro organiza o trabalho da equipe de arte/);
  assert.match(entrada, /inventados/);
  assert.match(entrada, /nada do que você fizer sai da demonstração/);
  assert.doesNotMatch(entrada, /trello|teable/i);
  await p.fill('#entrar-senha-da-demo', 'uma-senha-errada-qualquer');
  await p.click('.espera-entrar .botao.primario');
  await p.waitForSelector('.espera-erro');
  assert.match(await p.locator('.espera-erro').innerText(), /não confere/);
  await capturar(p, '01-entrada-senha-escuro');
  await p.fill('#entrar-senha-da-demo', SENHA);
  await p.click('.espera-entrar .botao.primario');
  await p.waitForSelector('.espera-pessoa');
  assert.equal(await p.locator('.espera-pessoa').count(), 13, 'as treze pessoas fictícias');
  const texto = await p.locator('.espera-escolha').innerText();
  for (const papel of ['Redator', 'Coordenador de promo', 'Produtor do design', 'Designer', 'Produtor da edição', 'Editor', 'Administrador']) assert.ok(texto.includes(papel), `a lista tem ${papel}`);
  assert.doesNotMatch(texto, /globo/i);
  await regrasDeUI(p, 'a escolha da pessoa', '.espera-escolha, .espera-escolha *');
  await capturar(p, '02-entrada-pessoas-escuro');
  await p.locator('.espera-pessoa', { hasText: 'Marina Lobo' }).click();
  await etiquetaNoTopo(p, 'o Hoje da Marina');
  await p.waitForSelector('.hoje-grupo');
  assert.match(await p.locator('.perfil-botao').innerText(), /Marina|ML/);
  // o perfil: a pessoa fictícia, sem o "Trocar de pessoa" (#577), e o Sair no fim do menu
  await p.click('.perfil-botao');
  await p.waitForSelector('.perfil-painel');
  assert.match(await p.locator('.menu-perfil-quem').innerText(), /Marina Lobo/);
  assert.doesNotMatch(await p.locator('.perfil-painel').innerText(), /Trocar de pessoa/, 'o trocar saiu do menu do perfil');
  assert.equal(await p.locator('.menu-perfil > :last-child').innerText(), 'Sair', 'o Sair no fim do menu do perfil');
  await capturar(p, '03-hoje-da-redatora-escuro');
  await p.keyboard.press('Escape');
  // #577: a etiqueta "demonstração" troca de pessoa, sem a senha, e leva ao Hoje da escolhida
  await trocarPelaEtiqueta(p, 'Marina Lobo', 'o computador');
  await capturar(p, '03b-troca-pela-etiqueta-escuro');
  await p.locator('.troca-da-demo-lista .espera-pessoa', { hasText: 'Helena Sarmento' }).click();
  // a troca recarrega o app (a pessoa vem do /api/eu): na máquina cheia, o Vite demora a servir de novo
  await p.waitForFunction(() => /Helena|HS/.test(document.querySelector('.perfil-botao')?.textContent ?? ''), null, { timeout: 60000 });
  await p.waitForSelector('.hoje-grupo[data-bloco="aprovar"]', { timeout: 30000 });
  assert.equal(await p.locator('#entrar-senha-da-demo').count(), 0, 'trocar de pessoa não pede a senha de novo');
  assert.equal(new URL(p.url()).hash, '#/', 'a troca leva ao Hoje');
  assert.deepEqual(erros, []);
  await ctx.close();
  // no celular, a etiqueta continua no topo e também troca de pessoa
  const cel = await abrir(navegador, url, '', MARINA, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await etiquetaNoTopo(cel.p, 'o celular');
  await cel.p.waitForSelector('.hoje-grupo');
  assert.ok(await cel.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'o celular não rola para o lado');
  await capturar(cel.p, '04-hoje-celular-escuro');
  await trocarPelaEtiqueta(cel.p, 'Marina Lobo', 'o celular');
  await capturar(cel.p, '04b-troca-pela-etiqueta-celular-escuro');
  await cel.p.locator('.troca-da-demo-lista .espera-pessoa', { hasText: 'Téo Arantes' }).tap();
  await cel.p.waitForFunction(() => /Téo|TA/.test(document.querySelector('.perfil-botao')?.textContent ?? ''), null, { timeout: 60000 });
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
}

/** #577: a etiqueta "demonstração" do topo é o botão de trocar de pessoa: abre a lista das treze, com a pessoa de agora
    marcada, dentro da tela, sem rolar para o lado. Deixa a lista aberta. */
async function trocarPelaEtiqueta(p, agora, onde) {
  const e = p.locator('.barra-topo button.etiqueta-da-demo');
  // no celular estreito, a etiqueta volta à barra com o roteiro fechado
  if (!(await e.isVisible())) await p.locator('.roteiro-da-demonstracao-fechar').click();
  await e.waitFor();
  assert.match(await e.getAttribute('aria-label'), /demonstração: trocar de pessoa/, `${onde}: o nome acessível`);
  await e.click();
  const lista = p.locator('.troca-da-demo-lista');
  await lista.waitFor();
  assert.equal(await e.getAttribute('aria-expanded'), 'true');
  assert.equal(await lista.locator('.espera-pessoa').count(), 13, `${onde}: as treze pessoas`);
  assert.equal(await lista.locator('.espera-pessoa[aria-current="true"]').innerText().then((t) => t.split('\n')[0]), agora, `${onde}: a pessoa de agora marcada`);
  const caixa = await lista.boundingBox();
  const largura = await p.evaluate(() => innerWidth);
  assert.ok(caixa && caixa.x >= 0 && caixa.x + caixa.width <= largura + 1, `${onde}: a lista dentro da tela`);
  await regrasDeUI(p, `${onde}: a troca pela etiqueta`, '.troca-da-demo-lista, .troca-da-demo-lista *');
}

/* ---------- o roteiro da demonstração (#578) ---------- */

/** O roteiro na tela: à vista, embaixo da barra do topo, com os passos na ordem do JSON. Devolve os cartões. */
async function roteiroAVista(p, onde) {
  const roteiro = p.locator('.roteiro-da-demonstracao:not([data-fechado])');
  await roteiro.waitFor({ timeout: 20000 });
  const passos = roteiro.locator('.roteiro-da-demonstracao-passos .espera-pessoa');
  await passos.first().waitFor();
  const textos = await passos.allInnerTexts();
  assert.equal(textos.length, ROTEIRO.passos.length, `${onde}: os passos do roteiro`);
  ROTEIRO.passos.forEach((x, i) => assert.ok(textos[i].includes(x.faz), `${onde}: o passo ${i + 1} diz "${x.faz}" (${textos[i]})`));
  // as duas medidas numa leitura só: os Roteiros, ao carregar, trocam a barra do topo por outra igual, e a medida
  // separada da barra pegava a troca no meio (sem caixa); com a máquina carregada, isso acontecia quase sempre
  const m = await p.evaluate(() => ({
    fimDoTopo: document.querySelector('.barra-topo')?.getBoundingClientRect().bottom,
    roteiro: document.querySelector('.roteiro-da-demonstracao:not([data-fechado])')?.getBoundingClientRect().top,
  }));
  assert.ok(m.roteiro >= m.fimDoTopo - 1 && m.roteiro < m.fimDoTopo + 40, `${onde}: o roteiro logo embaixo da barra do topo (${JSON.stringify(m)})`);
  return passos;
}

/** #578: o roteiro em toda tela, o fechar que vale nas outras telas e o reabrir ao lado da etiqueta, a troca pelo botão
    do passo (a da etiqueta, #577) e o celular sem rolar de lado. */
async function oRoteiroDaDemonstracao(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, '', MARINA);
  await roteiroAVista(p, 'o Hoje da Marina');
  await regrasDeUI(p, 'o roteiro da demonstração', '.roteiro-da-demonstracao, .roteiro-da-demonstracao *');
  await capturar(p, '02b-roteiro-da-demonstracao-escuro');
  for (const tela of ['#/roteiros', `#/pauta/dia/${hoje}`]) {
    await p.goto(`${url}${tela}`);
    await roteiroAVista(p, tela);
  }
  // fechado, ele fecha a vaga; continua fechado em outra tela e depois de recarregar; o botão ao lado da etiqueta reabre
  await p.locator('.roteiro-da-demonstracao-fechar').click();
  // fechado, ele recolhe até a altura zero e deixa de estar à vista: espera a marca no DOM, não a vista
  await p.locator('.roteiro-da-demonstracao[data-fechado]').waitFor({ state: 'attached' });
  await p.waitForFunction(() => document.querySelector('.roteiro-da-demonstracao').getBoundingClientRect().height < 2, null, { timeout: 5000 });
  await p.goto(`${url}#/`);
  await p.reload();
  const reabrir = p.locator('.barra-topo .abrir-o-roteiro');
  await reabrir.waitFor({ timeout: 20000 });
  assert.equal(await p.locator('.roteiro-da-demonstracao[data-fechado]').count(), 1, 'fechado, continua fechado em outra tela');
  const etiqueta = await p.locator('.barra-topo .etiqueta-da-demo').boundingBox();
  const botao = await reabrir.boundingBox();
  assert.ok(botao.x > etiqueta.x && botao.x - (etiqueta.x + etiqueta.width) < 24, 'o reabrir fica ao lado da etiqueta');
  await reabrir.click();
  const passos = await roteiroAVista(p, 'reaberto');
  // o botão de um passo troca para a pessoa e abre a tela do passo
  const alvo = 2;
  assert.match(await passos.nth(alvo).getAttribute('aria-label'), /^Trocar para /);
  await passos.nth(alvo).click();
  await p.waitForFunction((tela) => location.hash === tela, ROTEIRO.passos[alvo].tela, { timeout: 60000 });
  await roteiroAVista(p, 'depois da troca');
  await p.waitForFunction((i) => document.querySelectorAll('.roteiro-da-demonstracao-passos .espera-pessoa')[i]?.getAttribute('aria-current') === 'step', alvo, { timeout: 30000 });
  assert.equal((await (await ctx.request.get(`${url}api/eu`)).json()).email, ROTEIRO.passos[alvo].pessoa, 'entrou como a pessoa do passo');
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular, o roteiro cabe sem rolar de lado, com os cartões dentro da tela
  const cel = await abrir(navegador, url, '', ESCREVE, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const doCelular = await roteiroAVista(cel.p, 'o celular');
  await semRolagemDeLado(cel.p, 'o roteiro no celular');
  for (const c of await doCelular.all()) {
    const b = await c.boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 391, `o cartão dentro da tela do celular (${b.x}, ${b.width})`);
  }
  await regrasDeUI(cel.p, 'o roteiro no celular', '.roteiro-da-demonstracao, .roteiro-da-demonstracao *');
  await capturar(cel.p, '02c-roteiro-da-demonstracao-celular-escuro');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
}

/** A barra do topo nas telas estreitas: o perfil inteiro dentro da tela e pelo menos um caminho com o ícone inteiro.
    Abaixo de 400 px, a etiqueta sai da barra enquanto o roteiro da demonstração, logo abaixo, já diz o mesmo; fechado
    ele, ela volta, menor. */
async function oTopoEstreito(navegador, url) {
  for (const quem of [PAULA, BENTO, 'rui.bastos@exemplo.com'])
    for (const width of [320, 360, 390, 412]) {
      const { ctx, p, erros } = await abrir(navegador, url, '', quem, { viewport: { width, height: 700 }, isMobile: true, hasTouch: true });
      await roteiroAVista(p, `o topo a ${width}`);
      const conferir = async (estado, comEtiqueta) => {
        const onde = `${quem} a ${width} px, ${estado}`;
        await p.waitForTimeout(900);
        const m = await p.evaluate(() => {
          const r = (e) => e.getBoundingClientRect();
          const barra = document.querySelector('.barra-topo');
          const nav = barra.querySelector('.caminhos-do-topo');
          const inteiro = (i) => r(i).width > 0 && r(i).left >= r(nav).left - 0.5 && r(i).right <= r(nav).right + 0.5 && r(i).right <= innerWidth;
          // o toque: cada caminho com a sua área de 44 px de altura, sem cobrir a do vizinho
          const links = [...nav.querySelectorAll(':scope > a')].filter((a) => r(a).width > 0).map(r);
          return {
            areas: links.every((l, i) => l.height >= 44 && l.width >= 35.5 && (!i || l.left >= links[i - 1].right - 0.5)),
            perfil: r(barra.querySelector('.perfil')).right <= innerWidth,
            icone: [...nav.querySelectorAll(':scope > a svg')].some(inteiro),
            etiqueta: (barra.querySelector('.etiqueta-da-demo')?.getBoundingClientRect().width ?? 0) > 0,
          };
        });
        await capturar(p, `02d-topo-${quem.split('.')[0]}-${width}-${estado.replace(/ /g, '-')}`);
        assert.deepEqual(m, { areas: true, perfil: true, icone: true, etiqueta: comEtiqueta }, onde);
        await semRolagemDeLado(p, onde);
      };
      await conferir('com o roteiro', width >= 400);
      await p.locator('.roteiro-da-demonstracao-fechar').click();
      await p.locator('.roteiro-da-demonstracao[data-fechado]').waitFor({ state: 'attached' });
      await conferir('sem o roteiro', true);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  console.log('ok: o topo de 320 a 412 px, com e sem o roteiro da demonstração: o perfil, os caminhos e o toque');
}

/** No toque, a etiqueta da campanha no item do Hoje: o alvo tem 44 px (12 acima e 12 abaixo da pílula); fora dele, o
    toque é do card. */
async function oAlvoDaCampanha(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/', 'rui.bastos@exemplo.com', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const abrirCampanha = p.locator('.prod-card.item .campanhas.compacta .campanha-abrir').first();
  await abrirCampanha.waitFor({ timeout: 30000 });
  await abrirCampanha.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(900);
  const m = await abrirCampanha.evaluate((e) => {
    const botao = e.getBoundingClientRect();
    const pilula = e.closest('.campanha').getBoundingClientRect();
    const naCampanha = (y) => !!document.elementFromPoint(botao.left + botao.width / 2, y)?.closest('.campanha-abrir');
    return { acima: naCampanha(pilula.top - 11), abaixo: naCampanha(pilula.bottom + 11), foraEmCima: naCampanha(pilula.top - 14), foraEmbaixo: naCampanha(pilula.bottom + 14) };
  });
  await capturar(p, '02e-campanha-no-item-celular');
  assert.deepEqual(m, { acima: true, abaixo: true, foraEmCima: false, foraEmbaixo: false }, 'o alvo de 44 px, e nada além dele');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: no toque, a etiqueta da campanha tem 44 px, e em volta o toque é do card');
}

/** "Quem você vai ser?" (#576) a 1440 por 900, a 1366 por 768 e a 390: a Helena sozinha no alto, com a frase dela; as
    outras doze por equipe; todas à vista sem rolar dentro da caixa (no computador, sem rolar a página), e o texto
    quebra dentro do cartão. */
async function aEscolhaNosTresTamanhos(navegador, url) {
  for (const [nome, width, height, celular] of [['1440', 1440, 900, false], ['1366', 1366, 768, false], ['390', 390, 844, true]]) {
    const onde = `a escolha da pessoa a ${nome}`;
    const { ctx, p, erros } = await abrir(navegador, url, '', null, { viewport: { width, height }, ...(celular ? { isMobile: true, hasTouch: true } : {}) });
    await p.waitForSelector('#entrar-senha-da-demo', { timeout: 20000 });
    await p.fill('#entrar-senha-da-demo', SENHA);
    await p.click('.espera-entrar .botao.primario');
    await p.waitForSelector('.espera-escolha .espera-pessoa');
    // durante o alargar da caixa e depois dele: nada rola de lado nem sai da cabine
    const foraDaCabine = () =>
      p.evaluate(() => {
        const cabine = document.querySelector('.espera-cabine');
        const c = cabine.getBoundingClientRect();
        const rolados = [cabine, ...cabine.querySelectorAll('*')].filter((e) => e.scrollLeft !== 0 || e.scrollTop !== 0).map((e) => `${e.className} rolado ${e.scrollLeft}/${e.scrollTop}`);
        const fora = [...cabine.querySelectorAll('.espera-pessoa, .espera-grupo-titulo')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < c.left - 0.5 || r.right > c.right + 0.5;
        });
        return [...rolados, ...fora.map((e) => `fora da cabine: ${e.textContent.slice(0, 30)}`)];
      });
    for (let i = 0; i < 6; i++) {
      assert.deepEqual(await foraDaCabine(), [], `${onde}: durante a transição (${i})`);
      await p.waitForTimeout(40);
    }
    // mede com a escolha já no lugar: a entrada dela e o alargar da caixa terminados, e as fontes carregadas
    await p.evaluate(async () => {
      await document.fonts.ready;
      const animacoes = document.querySelector('.espera-elevador').getAnimations({ subtree: true });
      await Promise.all(animacoes.filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
    });
    assert.equal(await p.locator('.espera-pessoa').count(), 13, `${onde}: as treze`);
    const comeco = p.locator('.espera-comeco .espera-pessoa');
    assert.equal(await comeco.count(), 1, `${onde}: uma pessoa só no alto`);
    assert.match(await comeco.innerText(), /Helena Sarmento[\s\S]*Coordenador de promo · aprova os roteiros[\s\S]*aprovação/);
    const equipes = await p.locator('.espera-equipe').evaluateAll((es) => es.map((e) => [e.querySelector('.espera-grupo-titulo')?.textContent, e.querySelectorAll('.espera-pessoa').length]));
    assert.deepEqual(equipes, [['Redação', 3], ['Arte', 4], ['Edição', 4], ['Administração', 1]], `${onde}: as equipes`);
    const medida = await p.evaluate(() => {
      const cartoes = [...document.querySelectorAll('.espera-pessoa')];
      const rolam = [...document.querySelectorAll('.espera-elevador, .espera-elevador *')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      const vazam = cartoes.filter((c) => {
        const r = c.getBoundingClientRect();
        return c.scrollWidth > c.clientWidth + 1 || [...c.children].some((f) => { const q = f.getBoundingClientRect(); return q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.bottom > r.bottom + 0.5; });
      });
      return { rolam: rolam.length, vazam: vazam.map((c) => c.textContent), abaixo: cartoes.filter((c) => c.getBoundingClientRect().bottom > innerHeight).length };
    });
    assert.equal(medida.rolam, 0, `${onde}: nada rola dentro da caixa`);
    assert.deepEqual(await foraDaCabine(), [], `${onde}: nada rolado de lado nem fora da cabine`);
    // a cabine não é rolável: o foco ou o caret do campo da senha não a empurram de lado (as portas abertas, fora da
    // caixa, davam a ela uma largura de rolagem, e a escolha aparecia cortada à esquerda com a porta à direita)
    await p.evaluate(() => {
      const cabine = document.querySelector('.espera-cabine');
      cabine.scrollLeft = 200;
      cabine.scrollTop = 200;
    });
    assert.deepEqual(await foraDaCabine(), [], `${onde}: a cabine não rola nem empurrada`);
    assert.deepEqual(medida.vazam, [], `${onde}: o texto quebra dentro do cartão`);
    if (!celular) assert.equal(medida.abaixo, 0, `${onde}: as treze à vista, sem rolar a página`);
    assert.deepEqual(await textoCortadoNosBotoes(p, '.espera-escolha'), [], `${onde}: nenhum texto cortado`);
    await regrasDeUI(p, onde, '.espera-escolha, .espera-escolha *');
    await capturar(p, `02-entrada-pessoas-${nome}-escuro`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

async function escreverEMandar(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', ESCREVE);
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
  await p.waitForSelector('.artes-da-escrita .arte-da-escrita >> nth=1', { state: 'attached' });
  // #433: a praça na folha, obrigatória para mandar para aprovar
  await escolherNoBalao(await pracaDaClaquete(p), 'RJ');
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 10000 });
  // o clique na opção da praça às vezes rola a página uns pixels (a folha é mais alta que a janela), e a barra do topo
  // da folha não é presa: a etiqueta é conferida com a página no alto
  await p.evaluate(() => scrollTo(0, 0));
  await etiquetaNoTopo(p, 'a página do roteiro');
  await p.waitForSelector('.escrita-mandar:not([disabled])');
  await capturar(p, '05-escrevendo-escuro');
  await p.click('.escrita-mandar');
  await p.click('.resumo-do-mandar .resumo-do-mandar-mandar:not([disabled])');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  // #588: na folha, o clique em Roteiros, no topo, leva à lista e muda o endereço
  await p.click('.barra-topo a.topo-roteiros');
  await p.waitForSelector('.roteiros-escritos .ficha', { timeout: 15000 });
  assert.ok(!p.url().includes(`/roteiros/${ID}`), `o topo leva da folha à lista de roteiros (${p.url()})`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/* ---------- o primeiro roteiro (#590) ---------- */

/** O Novo roteiro do Hoje abre a folha em branco, pronta (o tour do Hoje, se aparecer, sai antes com o Esc). */
async function novoRoteiroPeloHoje(p) {
  if (await passoNaTela(p, 4000).catch(() => null)) {
    await p.keyboard.press('Escape');
    await semTour(p);
  }
  await p.locator('.novo-roteiro').first().click();
  await novoRoteiroNaEscrita(p);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 60000 });
}

/** Anda pelo tour aberto com o Próximo até o Terminar (a geometria de cada passo é conferida no `osPassosDeCadaTela`). */
async function terminarOTour(p) {
  for (let n = 0; n < 8; n++) {
    await passoNaTela(p);
    const botao = p.locator('.tour-pe .botao.primario');
    const ultimo = (await botao.innerText()) === 'Terminar';
    await botao.click();
    if (ultimo) break;
  }
  await semTour(p);
}

/** O tour terminou: o cursor está no texto, e o que se digita entra. */
async function digitarDepoisDoTour(p, onde, frase) {
  const noTexto = await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null, null, { timeout: 5000 }).then(() => true, () => false);
  assert.ok(noTexto, `${onde}: depois do tour, o cursor volta ao texto (o foco ficou em ${await p.evaluate(() => document.activeElement?.tagName)})`);
  await p.keyboard.type(frase, { delay: 6 });
  assert.ok((await p.locator('.texto-escrita').innerText()).includes(frase), `${onde}: o que se digita depois do tour entra no texto`);
}

/** Mandar sem título e sem praça: o resumo (#460) diz o que falta; a linha do título leva a ele, e os dois continuam
    marcados na folha. */
async function mandarSemTituloNemPraca(p, onde, mandar) {
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 10000 });
  await p.locator(`${mandar}:not([disabled])`).click();
  const resumo = p.locator('.resumo-do-mandar');
  await resumo.waitFor({ timeout: 5000 });
  assert.match(await resumo.locator('.cfg-escolher-titulo').innerText(), /Falta para mandar\s*2 coisas/, `${onde}: o resumo diz o que falta`);
  await resumo.locator('[data-linha="titulo"]').click();
  await resumo.waitFor({ state: 'detached', timeout: 5000 });
  await p.waitForFunction(() => document.activeElement?.matches('.folha-escrita-titulo'), null, { timeout: 3000 }).catch(() => {});
  assert.ok(await p.evaluate(() => document.activeElement?.matches('.folha-escrita-titulo')), `${onde}: o foco vai para o título`);
  assert.equal(await p.locator('.folha-escrita-titulo[data-atencao][aria-invalid="true"]').count(), 1, `${onde}: o título que falta fica marcado depois do aviso`);
  assert.equal(await p.locator('.claquete-praca[data-atencao]').count(), 1, `${onde}: a praça que falta fica marcada depois do aviso`);
  const fundo = await p.locator('.folha-escrita-titulo').evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(fundo, 'rgba(0, 0, 0, 0)', `${onde}: o título marcado tem o fundo tingido`);
}

async function descartarPeloMenu(p) {
  await p.locator('.escrita-menu .mais-acoes').click();
  await p.locator('.escrita-descartar').click();
  await p.waitForFunction(() => !document.querySelector('.folha-escrita'), null, { timeout: 10000 });
}

async function oPrimeiroRoteiro(navegador, url) {
  // no computador: a Marina começa um roteiro; desde o #579 só o tour do Hoje começa sozinho, e o da folha abre pelo "Tour desta tela"
  {
    const onde = 'o primeiro roteiro no computador';
    const { ctx, p, erros } = await abrir(navegador, url, '', MARINA, { comTour: true });
    await novoRoteiroPeloHoje(p);
    await reabrirPelosAtalhos(p);
    await terminarOTour(p);
    await digitarDepoisDoTour(p, onde, 'A COZINHA ABRE NO SÁBADO.');
    await mandarSemTituloNemPraca(p, onde, '.escrita-barra .escrita-mandar');
    await capturar(p, '06-mandar-sem-titulo-nem-praca-escuro');
    // escrito o título, a marca dele sai; a da praça fica até ela ser escolhida
    await p.keyboard.type('Primeiro roteiro', { delay: 6 });
    await p.waitForFunction(() => !document.querySelector('.folha-escrita-titulo[data-atencao]'), null, { timeout: 5000 });
    assert.equal(await p.locator('.claquete-praca[data-atencao]').count(), 1, `${onde}: a praça continua marcada`);
    await escolherNoBalao(await pracaDaClaquete(p), 'RJ');
    await p.waitForFunction(() => !document.querySelector('.claquete-praca[data-atencao]'), null, { timeout: 5000 });
    await descartarPeloMenu(p);
    assert.deepEqual(erros, [], onde);
    await ctx.close();
  }
  // no celular: o tour reaberto pelo menu do perfil, e o mandar da barra do polegar
  {
    const onde = 'o primeiro roteiro no celular';
    const { ctx, p, erros } = await abrir(navegador, url, '', MARINA, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await novoRoteiroPeloHoje(p);
    await p.click('.perfil-botao');
    await p.locator('.perfil-painel [data-tour="desta-tela"]').click();
    await terminarOTour(p);
    await digitarDepoisDoTour(p, onde, 'ESCRITO NO ÔNIBUS.');
    const mandar = p.locator('.barra-do-polegar .polegar-enviar');
    assert.equal((await mandar.innerText()).trim(), 'Mandar', `${onde}: o mandar tem o nome à vista`);
    assert.equal(await mandar.getAttribute('aria-label'), 'Mandar para aprovar', `${onde}: e o nome inteiro para o leitor de tela`);
    // o "···" é o menu do roteiro, não o mandar
    const mais = p.locator('.escrita-menu .mais-acoes');
    assert.doesNotMatch((await mais.getAttribute('aria-label')) ?? '', /mandar|aprovar/i, `${onde}: o "···" não se chama mandar`);
    await mais.click();
    // desde o #460 (F10) o "···" também exporta; o que importa é ele não ter o mandar
    const itens = await p.locator('.escrita-menu [role="menuitem"]').allInnerTexts().then((t) => t.map((x) => x.split('\n')[0].trim()));
    assert.equal(itens.at(-1), 'Descartar o roteiro', `${onde}: o "···" termina no descartar (${itens})`);
    assert.ok(!itens.some((x) => /mandar|aprovar/i.test(x)), `${onde}: o "···" não tem o mandar (${itens})`);
    await mais.click();
    await capturar(p, '07-mandar-no-celular-escuro');
    await mandarSemTituloNemPraca(p, onde, '.barra-do-polegar .polegar-enviar');
    await capturar(p, '08-mandar-sem-titulo-nem-praca-celular-escuro');
    await descartarPeloMenu(p);
    assert.deepEqual(erros, [], onde);
    await ctx.close();
  }
}

async function aprovar(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', APROVA);
  const item = p.locator(`.hoje-grupo[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${ID}"]`);
  await item.waitFor({ timeout: 20000 });
  // os de partida também esperam por ela
  assert.ok((await p.locator('.hoje-grupo[data-bloco="aprovar"] .hoje-roteiro').count()) >= 4, 'os de partida e o novo no "Para aprovar"');
  await capturar(p, '06-para-aprovar-no-hoje-escuro');
  await item.click();
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 15000 });
  await p.click('.escrita-aprovar');
  // #645: quem abriu pelo Hoje volta para ele depois de aprovar
  await p.waitForSelector('.avisos .aviso', { timeout: 15000 });
  await item.waitFor({ state: 'detached' });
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
  const { ctx, p, erros } = await abrir(navegador, url, '#/designer/producoes', PEGA);
  const daColuna = (coluna) => p.locator(`.quadro-coluna[data-coluna="${coluna}"] .prod-card`, { has: p.locator('.prod-claquete', { hasText: claquete }) });
  const card = daColuna('entrada');
  await card.waitFor({ timeout: 20000 });
  assert.match(await card.locator('.barra-das-artes-conta').first().innerText(), / de 2$/, 'as duas artes marcadas');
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
  // #589: o editor fica com o Hoje aberto, para ver a chamada chegar depois de publicada
  const editor = await abrir(navegador, url, '', VE_CHEGAR);
  await editor.p.locator('.hoje-grupo[data-bloco="pauta"]').waitFor({ timeout: 20000 });
  const nome = await nomeNaDemo(editor.pedir, VE_CHEGAR);
  const { ctx, p, erros } = await abrir(navegador, url, `#/pauta/dia/${hoje}`, ESCALA);
  await p.locator('.pauta-sanfona').waitFor({ timeout: 20000 });
  const lista = p.locator('.pauta-para-escalar');
  await lista.waitFor();
  const cartao = lista.locator('.coluna-claquete', { hasText: claquete });
  await cartao.waitFor();
  assert.equal(await p.locator('.pauta-falha').count(), 0, 'sem a falha do Teable');
  const alvo = p.locator(`.pauta-dia-aberto .pauta-turno-editor[data-editor="${nome}"]`);
  await p.waitForTimeout(900);
  await alvo.scrollIntoViewIfNeeded();
  const de = await cartao.boundingBox();
  const para = await alvo.boundingBox();
  await p.mouse.move(de.x + 60, de.y + de.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(de.x + 60 + ((para.x + 80 - de.x - 60) * i) / 12, de.y + de.height / 2 + ((para.y + 20 - de.y - de.height / 2) * i) / 12);
  await p.waitForFunction(() => document.querySelector('.pauta-turno-editor[data-recebe="sobre"]'));
  await p.mouse.up();
  const base = claquete.replace(/\s*\([A-Z]+\)$/, '');
  await p.waitForFunction(([c, n]) => [...document.querySelectorAll(`.pauta-turno-editor[data-editor="${n}"] .pauta-texto`)].some((e) => e.textContent.includes(c)), [base, nome], { timeout: 15000 });
  await p.waitForFunction((c) => ![...document.querySelectorAll('.pauta-para-escalar .coluna-claquete')].some((e) => e.textContent.includes(c)), claquete);
  // no rascunho, o editor não vê
  const naPautaDoEditor = editor.p.locator('.hoje-grupo[data-bloco="pauta"]', { hasText: base });
  assert.equal(await naPautaDoEditor.count(), 0, 'no rascunho, o editor não vê');
  // #589: o aviso do rascunho leva ao Montar no dia em que a Paula mexeu (hoje), não em amanhã
  await p.locator('.desfazer a', { hasText: 'Montar a pauta' }).click();
  await p.waitForFunction((d) => location.hash === `#/pauta/montar/${d}`, hoje);
  await p.getByRole('button', { name: /Conferir e publicar/ }).click();
  await p.getByRole('button', { name: 'Publicar de novo a pauta de hoje' }).click();
  await p.locator('.pub-estado', { hasText: 'Publicada às' }).waitFor({ timeout: 15000 });
  const publicadas = Number(/· (\d+) claquetes?,/.exec(await p.locator('.pub-estado').innerText())?.[1]);
  assert.ok(publicadas > 0, `publicou ${publicadas} claquetes, com a do rascunho`);
  // a chamada publicada chega ao Hoje do editor sem recarregar
  await naPautaDoEditor.waitFor({ timeout: 15000 });
  assert.deepEqual(editor.erros, []);
  await editor.ctx.close();
  // de volta à Pauta, a chamada está com o editor, publicada
  await p.goto(`${url}#/pauta/dia/${hoje}`);
  await p.waitForFunction(([c, n]) => [...document.querySelectorAll(`.pauta-turno-editor[data-editor="${n}"] .pauta-texto`)].some((e) => e.textContent.includes(c)), [base, nome], { timeout: 15000 });
  await regrasDeUI(p, 'a Pauta montada', '.pauta-turno-editor, .pauta-turno-editor *, .pauta-para-escalar *');
  await capturar(p, '09-montada-na-pauta-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #585: o Hoje da Paula, no celular, mostra o "para escalar" com o que cada chamada espera; o "Pôr em…" (⇄) leva uma ao
    Rui, o Hoje diz que ela ficou no rascunho de hoje e o Publicar abre o Montar de hoje; sem nada esperando, o bloco
    some e o Hoje volta ao vazio de sempre. */
async function oParaEscalarNoHojeDaPaula(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', PAULA, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const bloco = p.locator('.hoje-grupo[data-bloco="escalar"]');
  const itens = bloco.locator('.hoje-resumo-item[data-resumo^="escalar-"]');
  await itens.first().waitFor({ timeout: 20000 });
  for (const t of await itens.allInnerTexts()) assert.match(t, /Entrada|Produzindo|Arte OK/, `cada chamada diz o que espera: ${t}`);
  await semRolagemDeLado(p, 'o Hoje da Paula no celular');
  const primeira = itens.first();
  // #657: o ⇄ fica ao lado das linhas do item, sem uma linha só dele
  assert.ok(await primeira.evaluate((i) => i.querySelector('.coluna-destino').getBoundingClientRect().top < i.querySelector('.prod-linha').getBoundingClientRect().bottom), 'o ⇄ ao lado do texto');
  const claquete = (await primeira.locator('.prod-claquete').innerText()).trim();
  await primeira.locator('.mover-menu button').first().tap();
  // ao lado de cada nome, o turno dele (como no Montar), e não a data
  for (const t of await p.locator('[role="dialog"] li button .nota').allInnerTexts()) assert.match(t, /Manhã|Tarde|Noite|Madrugada/, `o turno ao lado do nome: ${t}`);
  assert.ok(await p.locator('[role="dialog"] li button .nota').count(), 'cada editor com o turno');
  assert.match(await p.locator('[role="dialog"] .cfg-escolher-titulo').innerText(), /(seg|ter|qua|qui|sex|sáb|dom) \d+\/\d+$/i, 'o dia no título do balão');
  await p.locator('[role="dialog"] button', { hasText: 'Rui Bastos' }).first().tap();
  assert.match(await p.locator('.desfazer').innerText(), /No rascunho/);
  const rascunho = bloco.locator(`.hoje-resumo-item[data-resumo="rascunho-${hoje}"]`);
  await rascunho.waitFor({ timeout: 15000 });
  assert.ok((await rascunho.innerText()).includes(claquete), 'a levada está no rascunho de hoje');
  await regrasDeUI(p, 'o Para escalar no Hoje', '.hoje-grupo[data-bloco="escalar"] *');
  await capturar(p, '09b-para-escalar-no-hoje-escuro');
  await rascunho.locator('button', { hasText: 'Publicar' }).tap();
  await p.waitForFunction((d) => location.hash === `#/pauta/montar/${d}`, hoje);
  // sem nada esperando (as outras levadas e o dia publicado, pela rota), o bloco fecha a vaga
  for (const c of (await pedir('/pauta/para-escalar')).corpo.claquetes) assert.equal((await pedir('/pauta/escalar', { claquete: c.claquete, dia: hoje, editor: 'Rui Bastos' })).status, 200);
  assert.equal((await pedir(`/montar-pauta/publicar?dia=${hoje}`, {})).status, 200);
  await p.goto(`${url}#/`);
  await p.locator('.hoje-grupo[data-bloco="edicao"]').waitFor({ timeout: 20000 });
  await p.waitForTimeout(1500);
  assert.equal(await bloco.count(), 0, 'sem nada esperando, o Hoje sem o Para escalar');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function recomecar(navegador, url, partida) {
  // quem não é administrador não tem a Configuração nem recomeça pela rota
  const helena = await abrir(navegador, url, '', HELENA);
  assert.equal((await helena.pedir('/demo/recomecar', {})).status, 403, 'a Helena não recomeça');
  await helena.ctx.close();

  // #586: a Marina está dentro, em outra janela, e lê o aviso antes de a tela dela mudar
  const marina = await abrir(navegador, url, '', MARINA);
  await marina.p.locator('.hoje, .hoje-grupo').first().waitFor({ timeout: 30000 });
  // o Téo, com um card aberto: o aviso fica por cima dele
  const teo = await abrir(navegador, url, '#/designer/producoes', TEO);
  await teo.p.locator('.prod-claquete', { hasText: 'ARENA TOTAL' }).first().click();
  await teo.p.locator('.card-aberto .cu-cabeca').waitFor();
  // o Caio, com a folha aberta e escrevendo quando a demonstração recomeça: a sala fecha antes do banco
  const caio = await abrir(navegador, url, '#/roteiros/demo-flor-de-sal', CAIO);
  await caio.p.locator('.folha-escrita:not(.chegando)').waitFor({ timeout: 40000 });
  await caio.p.locator('.ProseMirror[contenteditable="true"]').first().click();
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '#/configuracao/sistema', RECOMECA);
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
  // escreve até o aviso chegar, sem espaço: ele acionaria o botão do aviso
  const escrita = (async () => {
    while (!(await caio.p.locator('.demo-recomecou').count())) await caio.p.keyboard.type('FICTICIO', { delay: 20 });
  })();
  await secao.locator('[data-demo="confirmar"]').click();
  const aviso = marina.p.locator('.demo-recomecou');
  await aviso.waitFor({ timeout: 30000 });
  assert.match(await aviso.innerText(), /Bento Aguiar recomeçou a demonstração/);
  await regrasDeUI(marina.p, 'o aviso de que a demonstração recomeçou', '.demo-recomecou, .demo-recomecou *');
  await capturar(marina.p, '10b-recomecou-aviso-escuro');
  await escrita;
  await caio.ctx.close();
  // o Tab fica no aviso, também com o foco perdido na página, e o Esc não fecha o que está atrás
  await teo.p.locator('.demo-recomecou').waitFor({ timeout: 30000 });
  for (const [quem, q] of [['na tela', marina.p], ['com um card aberto', teo.p]])
    for (const tecla of ['Tab', 'Shift+Tab', 'perder', 'Tab', 'Escape', 'perder', 'Escape', 'Tab']) {
      if (tecla === 'perder') {
        await q.evaluate(() => document.activeElement.blur());
        continue;
      }
      await q.keyboard.press(tecla);
      if (tecla === 'Tab' || tecla === 'Shift+Tab') assert.ok(await q.locator('.demo-recomecou').evaluate((e) => e.contains(document.activeElement)), `${quem}, o ${tecla} fica no aviso de que recomeçou`);
    }
  await teo.p.waitForTimeout(800);
  assert.equal(await teo.p.locator('.card-aberto').count(), 1, 'o Esc no aviso não fecha o card atrás dele');
  await capturar(teo.p, '10c-recomecou-aviso-com-card');
  await teo.ctx.close();
  await marina.p.locator('[data-demo="ver-do-comeco"]').click();
  await marina.p.waitForFunction(() => !document.querySelector('.demo-recomecou') && (location.hash === '#/' || location.hash === ''), null, { timeout: 60000 });
  assert.deepEqual(marina.erros.filter((e) => !/Failed to fetch|NetworkError|503/.test(e)), []);
  await marina.ctx.close();
  // volta sozinho ao Hoje, já com os dados de partida, e o Bento continua dentro
  await p.waitForSelector('.hoje, .hoje-grupo, .pagina .barra-topo .etiqueta-da-demo', { timeout: 60000 });
  await p.waitForFunction(() => location.hash === '#/' || location.hash === '', null, { timeout: 60000 });
  await etiquetaNoTopo(p, 'depois de recomeçar');
  // #434, #579: o recomeçar zerou os tours vistos deste navegador (tinha todos): o do Hoje começa sozinho de novo
  assert.equal(await passoNaTela(p, 30000), 'dia', 'depois de recomeçar, o tour do Hoje começa sozinho');
  assert.deepEqual(await vistosNoNavegador(p), ['hoje'], 'depois de recomeçar, o navegador só viu o do Hoje');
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

/** Os tours que a pessoa fictícia viu, no servidor: na demonstração, sempre nenhum (#579). */
const vistosDe = async (pedir) => (await pedir('/eu')).corpo.toursDasTelas;

/** O "Tour desta tela": pelo cartão dos atalhos no computador, pelo menu do perfil no celular (onde não há a linha Atalhos). Desde o #460,
    quem aprova abre o roteiro na Folha, sem a barra do topo e sem as Artes e o comentar: a tecla "?" mostra o cartão dos
    atalhos, e o tour se confere fora da Folha, com a tela inteira. */
async function abrirOTourDaTela(p, { celular = false } = {}) {
  if (!celular && (await p.locator('.pagina-escrita.modo-folha').count())) {
    await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    await p.keyboard.press('?');
    await p.locator('.atalhos-cartao').waitFor({ timeout: 3000 });
    await p.keyboard.press('Escape');
    // #610: sai da Folha pelo expandir no canto da folha, e espera a transição da página acabar
    await p.locator('.expandir-a-folha[aria-pressed="true"]').click();
    await p.waitForSelector('.pagina-escrita:not(.modo-folha)');
    await p.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith('::view-transition')));
  }
  if (!celular) return reabrirPelosAtalhos(p);
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.click('.perfil-botao');
  const botao = p.locator('.perfil-painel [data-tour="desta-tela"]');
  await botao.waitFor();
  await botao.scrollIntoViewIfNeeded();
  await botao.click();
  return passoNaTela(p);
}

/** Só o tour do Hoje começa sozinho, na primeira visita do visitante; pular (o Esc e o "pular tour") não volta; as
    outras telas só abrem pelo "Tour desta tela"; as setas e o Terminar. */
async function oTourComecaPulaENaoVolta(navegador, url) {
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', JOANA, { comTour: true });
  assert.deepEqual(await vistosNoNavegador(p), [], 'o visitante ainda não viu nenhum tour');
  assert.equal(await passoNaTela(p), 'dia', 'na primeira visita ao Hoje, o tour começa sozinho, no primeiro passo');
  assert.equal(await p.locator('.tour-balao').getAttribute('aria-label'), 'Tour: Hoje');
  assert.deepEqual(await vistosNoNavegador(p), ['hoje'], 'mostrado, o tour do Hoje fica guardado como visto no navegador');
  assert.deepEqual(await vistosDe(pedir), [], 'e não na pessoa fictícia');
  // o tour não segura a tela: o clique passa (o perfil abre e fecha por baixo do tour)
  await p.click('.perfil-botao');
  await p.waitForSelector('.perfil-painel');
  // o Esc pula o tour (antes de fechar o que está por baixo), e ele não volta ao recarregar
  await p.keyboard.press('Escape');
  await semTour(p);
  await p.reload();
  await p.waitForSelector('.hoje-grupo');
  await p.waitForTimeout(2500);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'pulado, o tour do Hoje não volta sozinho');
  // as outras telas não começam sozinhas: o "Tour desta tela" abre, e o "pular tour" pula
  await p.click('.caminhos-do-topo .topo-roteiros');
  await p.waitForFunction(() => location.hash.startsWith('#/redator'));
  await p.waitForTimeout(2500);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'nos Roteiros, o tour não começa sozinho');
  assert.equal(await reabrirPelosAtalhos(p), 'lista', 'o cartão dos atalhos dos Roteiros abre o tour deles');
  await p.locator('.tour-pe .botao-texto', { hasText: 'pular tour' }).click();
  await semTour(p);
  assert.deepEqual(await vistosNoNavegador(p), ['hoje', 'roteiros']);
  // sair do meio do tour para outra tela: o tour da tela de antes sai, e o da nova não começa
  assert.equal(await reabrirPelosAtalhos(p), 'lista');
  await p.click('.caminhos-do-topo .topo-pauta');
  await semTour(p);
  await p.waitForTimeout(2500);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'na Pauta, o tour não começa sozinho');
  await p.click('.caminhos-do-topo .topo-hoje');
  await p.waitForSelector('.hoje-grupo');
  await p.waitForTimeout(2000);
  assert.equal(await p.locator('.tour-balao').count(), 0, 'de volta ao Hoje, nenhum tour: o dele já foi visto');
  // o "?" do Hoje reabre o tour, do primeiro passo; as setas andam e voltam, e o Terminar fecha
  assert.equal(await reabrirPelosAtalhos(p), 'dia', 'o "?" reabre o tour do Hoje');
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => document.querySelector('.tour-pe')?.getAttribute('data-passo') !== 'dia');
  const segundo = await passoNaTela(p);
  assert.match(await p.locator('.tour-prog').innerText(), /^2\//);
  await p.keyboard.press('ArrowLeft');
  await p.waitForFunction(() => document.querySelector('.tour-pe')?.getAttribute('data-passo') === 'dia');
  assert.notEqual(segundo, 'dia');
  const cat = await catalogo(p);
  const ids = await andarPeloTour(p, cat.hoje, 'o Hoje da Joana, pelas setas', { andar: 'tecla' });
  assert.deepEqual(ids, ['dia', 'escrevendo', 'voltou', 'roteiro-da-demonstracao'], 'o Hoje da redatora');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #579: o "visto" é do visitante. Dois visitantes na mesma pessoa veem o tour do Hoje; o mesmo visitante, ao trocar de
    pessoa, não vê de novo. */
async function doisVisitantesNaMesmaPessoa(navegador, url) {
  const primeiro = await abrir(navegador, url, '', CAIO, { comTour: true });
  assert.equal(await passoNaTela(primeiro.p), 'dia', 'o primeiro visitante do Caio vê o tour do Hoje');
  await primeiro.p.keyboard.press('Escape');
  await semTour(primeiro.p);
  const segundo = await abrir(navegador, url, '', CAIO, { comTour: true });
  assert.equal(await passoNaTela(segundo.p), 'dia', 'o segundo visitante do Caio também vê');
  assert.deepEqual(await vistosDe(segundo.pedir), [], 'o Caio, no servidor, não viu nenhum');
  await segundo.p.keyboard.press('Escape');
  await semTour(segundo.p);
  assert.deepEqual([...primeiro.erros, ...segundo.erros], []);
  await segundo.ctx.close();
  // o primeiro visitante troca para a Helena: o Hoje dela não começa o tour (o visitante já viu o do Hoje)
  assert.equal((await primeiro.pedir('/demo/entrar', { pessoa: HELENA })).status, 200, 'trocar para a Helena');
  await primeiro.p.reload();
  await primeiro.p.waitForSelector('.hoje-grupo');
  assert.match(await primeiro.p.locator('.perfil-botao').innerText(), /Helena|HS/);
  await primeiro.p.waitForTimeout(2500);
  assert.equal(await primeiro.p.locator('.tour-balao').count(), 0, 'a pessoa seguinte do mesmo visitante: o tour do Hoje não começa');
  assert.equal(await reabrirPelosAtalhos(primeiro.p), 'dia', 'e o "?" continua à disposição');
  await primeiro.ctx.close();
}

/** Cada tela, com quem a vê na demonstração e os passos que essa pessoa recebe, na ordem. `antes` leva até a tela. A
    Fila e a revisão vão no celular: no computador, o "Tour desta tela" delas abre o tour da revisão de sempre (#436). */
const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const NO_CELULAR_O_TOUR = ['fila', 'revisao'];
/** Os passos da revisão que só existem no computador, onde nada abre o tour desta tela na demonstração (#579): ele não
    começa sozinho, e o "Tour desta tela" abre o tour da revisão de sempre (#436). */
const PASSOS_SO_NO_COMPUTADOR_DA_REVISAO = ['revisao/claquete', 'revisao/artes', 'revisao/salvo'];
const TOURS = [
  ['hoje', HELENA, '', ['dia', 'aprovar', 'escrevendo', 'voltou', 'roteiro-da-demonstracao']],
  ['hoje', TEO, '', ['dia', 'meus', 'chegou', 'roteiro-da-demonstracao']],
  ['hoje', NARA, '', ['dia', 'meus', 'panorama', 'roteiro-da-demonstracao']],
  ['hoje', RUI, '', ['dia', 'pauta', 'roteiro-da-demonstracao']],
  // #591: o primeiro passo de cada papel. A Paula monta a pauta: o Montar e a edição de hoje, sem a Minha pauta vazia
  ['hoje', PAULA, '', ['dia', 'montar', 'edicao', 'roteiro-da-demonstracao']],
  ['hoje', CAIO, '', ['dia', 'escrevendo', 'voltou', 'roteiro-da-demonstracao']],
  ['hoje', BENTO, '', ['dia', 'aprovar', 'montar', 'edicao', 'escrevendo', 'roteiro-da-demonstracao']],
  ['roteiros', MARINA, '#/redator', ['lista', 'novo', 'exibir', 'roteiro']],
  ['escrita', CAIO, '#/roteiros/demo-flor-de-sal', ['folha', 'texto', 'tipo', 'artes', 'mandar', 'comentar']],
  // #591: a Helena veio aprovar: começa pelo Aprovar, sem o escrever
  ['escrita', HELENA, '#/roteiros/demo-cozinha-aberta', ['aprovar', 'folha', 'artes', 'comentar']],
  ['escrita', TEO, '#/roteiros/demo-cozinha-aberta', ['folha', 'artes', 'comentar']],
  ['fila', TEO, '#/designer', ['chegar', 'conta', 'dia', 'ficha']],
  // no celular, a revisão só tem a âncora do Próximo (#579: no computador, o "Tour desta tela" abre o tour da revisão)
  ['revisao', TEO, '#/designer', ['proximo'], (p) => p.locator('.ficha-acoes .botao').first().click()],
  ['producoes', LIA, '#/designer/producoes', ['visoes', 'bloco', 'pegar', 'abrir', 'filtros']],
  ['producoes', RUI, '#/editor/producoes', ['visoes', 'bloco', 'abrir', 'filtros']],
  ['card', LIA, '#/designer/producoes', ['cabeca', 'texto', 'artes', 'conversa', 'etapa'], (p) => p.locator('.quadro-coluna[data-coluna="entrada"] .prod-card', { hasText: 'PRIMEIRA PAGINA' }).locator('.prod-claquete').first().click()],
  // #459: no card do editor, o Roteiro começa recolhido: o passo do texto não aparece
  ['card', RUI, '#/editor/producoes', ['cabeca', 'artes', 'conversa'], (p) => p.locator('.prod-card .prod-claquete').first().click()],
  ['pauta', PAULA, `#/pauta/dia/${hoje}`, ['semana', 'minha', 'escalar', 'dia', 'montar']],
  ['pauta', RUI, `#/pauta/dia/${hoje}`, ['semana', 'ver', 'minha', 'dia']],
  // #591: o designer lê a pauta e não escala
  ['pauta', TEO, `#/pauta/dia/${hoje}`, ['semana', 'ver', 'dia']],
  ['montar', PAULA, '#/pauta/montar', ['dias', 'claquetes', 'posicao', 'recado', 'publicar']],
  ['configuracao', BENTO, '#/configuracao', ['paginas', 'pessoas', 'atracoes', 'pagina', 'recomecar']],
  ['configuracao', NARA, '#/configuracao', ['paginas', 'atracoes', 'pagina']],
];

/** Todos os passos de todas as telas: cada âncora está na tela para alguém, e o tour de cada pessoa é o do papel dela. */
async function osPassosDeCadaTela(navegador, url, soDe = null) {
  const visto = new Map();
  let cat = null;
  for (const [tela, quem, hash, esperados, antes] of TOURS) {
    if (soDe && !soDe.includes(tela)) continue;
    const onde = `${tela} · ${quem.split('@')[0]}`;
    // só o do Hoje começa sozinho (#579); os outros abrem pelo "Tour desta tela"
    const celular = NO_CELULAR_O_TOUR.includes(tela);
    const { ctx, p, erros } = await abrir(navegador, url, hash, quem, { comTour: tela === 'hoje', ...(celular ? CELULAR : {}) });
    if (antes) await antes(p);
    cat ??= await catalogo(p);
    if (tela !== 'hoje') {
      // o card e a revisão chegam depois do clique do `antes`: o menu aberto antes disso fecharia na troca
      if (tela === 'card') await p.waitForSelector('.card-aberto', { timeout: 20000 });
      if (tela === 'revisao') await p.waitForSelector('.info-da-revisao', { timeout: 20000 });
      if (tela === 'escrita') await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 });
      // com o card aberto por cima, o botão "?" fica atrás dele: a tecla "?" abre o mesmo cartão (fora do campo da
      // conversa, que o card do editor abre com o foco)
      if (tela === 'card') {
        await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
        await p.keyboard.press('?');
        await p.locator('.atalhos-cartao [data-tour="desta-tela"]').click();
      } else await abrirOTourDaTela(p, { celular });
    }
    const ids = await andarPeloTour(p, cat[tela], onde, { minimo: celular ? 1 : 3, capturar: CAPTURAS ? (id) => capturar(p, `tour-${tela}-${quem.split('.')[0]}-${id}-escuro`) : null });
    assert.deepEqual(ids, esperados, `${onde}: os passos, na ordem`);
    for (const id of ids) visto.set(`${tela}/${id}`, true);
    assert.deepEqual(erros, [], onde);
    await ctx.close();
  }
  if (soDe) return;
  const todos = Object.entries(cat).filter(([tela]) => !TELAS_FORA_DA_DEMO.includes(tela)).flatMap(([tela, passos]) => passos.filter((x) => !x.foraDaDemo).map((x) => `${tela}/${x.id}`)).filter((x) => !PASSOS_SO_NO_COMPUTADOR_DA_REVISAO.includes(x));
  assert.deepEqual(todos.filter((x) => !visto.has(x)), [], 'todo passo do catálogo apareceu na tela para alguém (a âncora existe)');
  assert.deepEqual(Object.keys(cat).sort(), [...TELAS_COM_TOUR].sort(), 'as telas com tour');
}

/** O tour segue o papel: na mesma folha, a Helena (Coordenador de promo) recebe o aprovar e o Téo (Designer) não. */
async function oTourSegueOPapel(navegador, url) {
  const passosDe = async (quem, primeiro) => {
    // os dois já viram o tour da folha: o "?" da folha reabre (também na demonstração), no primeiro passo do papel
    const { ctx, p } = await abrir(navegador, url, '#/roteiros/demo-cozinha-aberta', quem);
    await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 });
    const cat = await catalogo(p);
    assert.equal(await abrirOTourDaTela(p), primeiro, `o "?" da folha reabre o tour (${quem})`);
    const ids = await andarPeloTour(p, cat.escrita, `a folha · ${quem}`);
    const temOBotao = await p.locator('.escrita-aprovar').count();
    await ctx.close();
    return { ids, temOBotao };
  };
  const helena = await passosDe(HELENA, 'aprovar');
  const teo = await passosDe(TEO, 'folha');
  assert.ok(helena.temOBotao > 0 && helena.ids.includes('aprovar'), 'a Helena aprova e recebe o passo de aprovar');
  assert.ok(teo.temOBotao === 0 && !teo.ids.includes('aprovar'), 'o Téo não aprova e não recebe o passo de aprovar');
  assert.ok(!teo.ids.includes('mandar') && !teo.ids.includes('texto'), 'o Téo só lê: sem o escrever e sem o mandar');
  assert.ok(helena.ids[0] === 'aprovar' && !helena.ids.includes('texto'), '#591: a Helena veio aprovar: o tour começa pelo Aprovar e não manda escrever');
}

/** #591: o caminho Produções não abre card nenhum. Nos dados de partida, o pedido do Rui no Arena Total deixava o aviso
    da conversa (#246) no Téo e no Davi, e o primeiro clique deles em Produções abria o card. */
async function oCaminhoDasProducoesNaoAbreCard(navegador, url) {
  for (const quem of [TEO, DAVI]) {
    const { ctx, p, erros } = await abrir(navegador, url, '', quem);
    const caminho = p.locator('.barra-topo .caminhos-do-topo a.topo-producoes');
    await caminho.waitFor({ timeout: 20000 });
    await caminho.click();
    await p.waitForSelector('.prod-card', { timeout: 20000 });
    await p.waitForTimeout(1500);
    assert.equal(await p.locator('.card-aberto').count(), 0, `${quem}: as Produções abrem sem card aberto`);
    assert.deepEqual(erros, [], quem);
    await ctx.close();
  }
}

/** No celular e no claro: o tour começa, cabe na tela e nada vaza (as mesmas conferências, com os passos que cabem). */
async function oTourNoCelularENoClaro(navegador, url) {
  // o do Hoje começa sozinho para o visitante novo; os outros abrem pelo "Tour desta tela" (#579)
  const casos = [
    ['hoje', DAVI, '', { ...CELULAR }, 'celular-escuro'],
    ['producoes', DAVI, '#/designer/producoes', { ...CELULAR, colorScheme: 'light' }, 'celular-claro'],
    ['pauta', BENTO, `#/pauta/dia/${hoje}`, { ...CELULAR }, 'celular-escuro'],
    ['escrita', JOANA, '#/roteiros/demo-cozinha-aberta', { ...CELULAR, colorScheme: 'light' }, 'celular-claro'],
    ['hoje', IGOR, '', { colorScheme: 'light' }, 'claro'],
    ['montar', BENTO, '#/pauta/montar', { colorScheme: 'light' }, 'claro'],
  ];
  for (const [tela, quem, hash, opcoes, nome] of casos) {
    const { ctx, p, erros } = await abrir(navegador, url, hash, quem, { comTour: tela === 'hoje', ...opcoes });
    const cat = await catalogo(p);
    if (tela !== 'hoje') await abrirOTourDaTela(p, { celular: !!opcoes.isMobile });
    const ids = await andarPeloTour(p, cat[tela], `${tela} · ${nome}`, { minimo: 2, capturar: CAPTURAS ? (id) => capturar(p, `tour-${tela}-${id}-${nome}`) : null });
    assert.ok(ids.length >= 2, `${tela} · ${nome}: ${ids.join(', ')}`);
    assert.deepEqual(erros, [], `${tela} · ${nome}`);
    await ctx.close();
  }
}

/* ---------- o acabamento da demonstração (#436) ---------- */

/** O vocabulário embutido que traz nome real (as atrações e os locutores de fábrica), lido do próprio código: nenhum
    pode aparecer na demonstração. O nome de uma palavra só vale como está escrito (ou em caixa alta, como na claquete):
    "Encontro" é o programa, "encontro" é uma palavra qualquer. */
function nomesReais() {
  const fonte = readFileSync(join(RAIZ, 'src', 'modelo', 'vocabularios.ts'), 'utf8');
  const programas = [...fonte.slice(fonte.indexOf('export const PROGRAMAS'), fonte.indexOf('export const LOCUTORES')).matchAll(/nome: '([^']+)'/g)].map((m) => m[1]);
  const locutores = [.../export const LOCUTORES = \[([^\]]+)\]/.exec(fonte)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(programas.length >= 20 && locutores.length >= 5, 'o vocabulário embutido foi lido');
  const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const inteira = (t) => `(?<![\\p{L}\\p{N}])${t}(?![\\p{L}\\p{N}])`;
  const semCaixa = programas.filter((n) => n.includes(' ')).map((n) => inteira(escapar(n).replace(/ /g, '\\s+')));
  const comCaixa = [...programas.filter((n) => !n.includes(' ')).flatMap((n) => [n, n.toUpperCase()]), ...locutores, ...locutores.filter((l) => l.length > 3 && !l.includes(' ')).map((l) => l[0] + l.slice(1).toLowerCase())].map((n) => inteira(escapar(n)));
  return { semCaixa: `globo|${semCaixa.join('|')}`, comCaixa: comCaixa.join('|') };
}
/** #437: sem conector, nada fala dele: também o n8n, o GitHub (e o Portainer, onde as variáveis deles moram) e o Teams. */
const CONECTORES = 'trello|teable|n8n|portainer|github|teams';

/** O que a página mostra e cita o que não pode: o texto à vista e as dicas (o data-dica, #502), aria-label e placeholder. */
const citacoes = (p, { semCaixa, comCaixa }) =>
  p.evaluate(
    ([a, b]) => {
      const res = [new RegExp(a, 'iu'), new RegExp(b, 'u')];
      const cita = (t) => res.some((re) => re.test(t));
      const achados = [];
      for (const linha of document.body.innerText.split('\n')) if (cita(linha)) achados.push(`texto: ${linha.trim().slice(0, 140)}`);
      for (const e of document.querySelectorAll('[data-dica],[aria-label],[placeholder]'))
        for (const atributo of ['data-dica', 'aria-label', 'placeholder']) {
          const v = e.getAttribute(atributo);
          if (v && cita(v)) achados.push(`${atributo}: ${v.slice(0, 140)}`);
        }
      return [...new Set(achados)];
    },
    [semCaixa, comCaixa],
  );

/** As telas da demonstração, com quem as vê; `antes` leva ao que só aparece depois de um clique. */
const TELAS_DA_VARREDURA = [
  ['o Hoje da coordenadora', HELENA, ''],
  ['o Hoje da redatora', MARINA, ''],
  ['o Hoje do designer', TEO, ''],
  ['o Hoje da produtora do design', NARA, ''],
  ['o Hoje do editor', RUI, ''],
  ['o Hoje do administrador', BENTO, ''],
  ['os Roteiros', MARINA, '#/redator'],
  ['a folha', CAIO, '#/roteiros/demo-flor-de-sal', (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 })],
  ['a Fila', TEO, '#/designer'],
  ['a revisão', TEO, '#/designer', async (p) => (await p.locator('.ficha-acoes .botao').first().click(), p.waitForSelector('.info-da-revisao', { timeout: 20000 }))],
  ['as Produções da arte', LIA, '#/designer/producoes'],
  ['o card aberto', LIA, '#/designer/producoes', async (p) => (await p.locator('.prod-card .prod-claquete').first().click(), p.waitForSelector('.card-aberto', { timeout: 20000 }))],
  ['as Produções do editor', RUI, '#/editor/producoes'],
  ['as Campanhas', NARA, '#/campanhas'],
  ['a Pauta', PAULA, `#/pauta/dia/${hoje}`],
  ['o Montar a pauta', PAULA, '#/pauta/montar'],
  ['a conferência do publicar', PAULA, '#/pauta/montar', async (p) => (await p.getByRole('button', { name: /Conferir e publicar/ }).click(), p.waitForSelector('.conferir', { timeout: 20000 }))],
  ['o endereço dos Filmes', TEO, '#/filmes'],
  ...['pessoas', 'atracoes', 'edicao', 'design', 'filmes', 'trello', 'teams', 'sistema', 'historico', 'portainer', 'andamento'].map((pagina) => [`a Configuração › ${pagina}`, BENTO, `#/configuracao/${pagina}`]),
  ['o menu do perfil', TEO, '', async (p) => (await p.click('.perfil-botao'), p.waitForSelector('.perfil-painel'))],
  ['o cartão dos atalhos', TEO, '#/designer', async (p) => abrirOsAtalhos(p)],
];
/** As que também são varridas no celular. */
const NO_CELULAR = ['o Hoje do designer', 'os Roteiros', 'a folha', 'a Fila', 'a revisão', 'as Produções da arte', 'o card aberto', 'a Pauta', 'a Configuração › trello', 'a Configuração › sistema', 'o menu do perfil'];

/**
 * A varredura (#436): nenhuma tela da demonstração cita o Trello ou o Teable (sem conector, nada fala dele), nem "Globo"
 * ou outro nome real do vocabulário embutido. #437: nem o n8n, o GitHub, o Teams ou o Portainer; os endereços do Teams,
 * do Portainer e do Andamento continuam na varredura: levam a uma página que existe, sem falar deles.
 */
async function nadaDeConectorNemDeNomeReal(navegador, url) {
  const nomes = nomesReais();
  const proibido = { semCaixa: `${CONECTORES}|${nomes.semCaixa}`, comCaixa: nomes.comCaixa };
  const achados = [];
  let telas = 0;
  for (const [modo, opcoes] of [['computador', {}], ['celular', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    for (const [nome, quem, hash, antes] of TELAS_DA_VARREDURA) {
      if (modo === 'celular' && !NO_CELULAR.includes(nome)) continue;
      // TELAS=<regex do nome>: só as telas que casam (para conferir depressa, com a máquina cheia)
      if (process.env.TELAS && !new RegExp(process.env.TELAS).test(nome)) continue;
      const { ctx, p, erros } = await abrir(navegador, url, hash, quem, opcoes);
      // dentro da demonstração (a etiqueta existe; na folha, a barra do topo pode estar fora da janela)
      await p.waitForSelector('.etiqueta-da-demo', { state: 'attached', timeout: 20000 });
      await p.waitForLoadState('networkidle').catch(() => {});
      await p.waitForTimeout(700);
      if (antes) await antes(p);
      await p.waitForTimeout(500);
      for (const a of await citacoes(p, proibido)) achados.push(`${nome} (${modo}) · ${a}`);
      assert.equal(await p.getByText('Esta tela não abriu').count(), 0, `${nome} (${modo}): a tela abriu`);
      // #582: o logo do Trello é imagem (não tem texto): sem o Trello, nenhuma tela o desenha, e nenhum card diz "sem card"
      assert.equal(await p.locator('.logo-do-trello').count(), 0, `${nome} (${modo}): sem o logo do Trello`);
      assert.equal(await p.locator('.prod-sem-card, .prod-leve-sem-card').count(), 0, `${nome} (${modo}): sem "sem card"`);
      assert.deepEqual(erros, [], `${nome} (${modo})`);
      telas += 1;
      await ctx.close();
    }
  }
  assert.deepEqual(achados, [], 'nenhuma tela da demonstração cita um conector nem um nome real');
  return telas;
}

/** #436: o tipo de arte que trazia o nome da emissora aparece com o nome neutro, na lista de artes da folha. */
async function oLogoTemNomeNeutro(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/roteiros/demo-flor-de-sal', CAIO);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 20000 });
  const artes = p.locator('.artes-da-escrita');
  await artes.waitFor();
  assert.match(await artes.textContent(), /Logo da emissora/, 'a lista de artes da folha diz "Logo da emissora"');
  await capturar(p, '15-folha-logo-da-emissora-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #436: a folha abre com um trecho de tipo desconhecido (o dado ruim), que aparece como texto comum. */
async function aFolhaAbreComTipoDesconhecido(navegador, url) {
  const id = 'tipo-desconhecido-na-demo';
  const { ctx, p, erros, pedir } = await abrir(navegador, url, '', MARINA);
  assert.equal((await pedir('/roteiros-escritos', { id, titulo: `Café com Prosa ${diaMes(mais(hoje, 6))}` })).status, 201, 'o roteiro novo');
  const r = (await pedir(`/roteiros/${id}`)).corpo;
  const trecho = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
  const doc = { type: 'doc', content: [trecho('tecnica', 'Sofá do estúdio, luz da manhã.'), trecho('locucao', 'TODA MANHÃ, UMA BOA CONVERSA.'), trecho('um-tipo-que-nao-existe', 'A apresentadora serve o café.')] };
  const gravou = await ctx.request.put(`${url}api/roteiros/${id}`, { data: { roteiro: { ...r, doc }, nArtes: 0 } });
  assert.ok(gravou.ok(), `o roteiro com o tipo desconhecido foi gravado (${gravou.status()})`);
  await p.goto(`${url}#/roteiros/${id}`);
  await p.reload();
  // a leitura de cima ficou com a vez de preencher a sala (20 s, no servidor): a folha espera a vez passar para ela
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 60000 });
  assert.equal(await p.getByText('Esta tela não abriu').count(), 0, 'a folha abriu');
  const texto = await p.locator('.texto-escrita').innerText();
  assert.match(texto, /Sofá do estúdio[\s\S]*TODA MANHÃ[\s\S]*serve o café/, 'os três trechos estão na folha');
  // o trecho de tipo desconhecido aparece como texto comum: dá para pôr o cursor nele e seguir escrevendo
  await p.locator('.texto-escrita p').first().click();
  await p.keyboard.press('End');
  await p.keyboard.type(' Sobe a trilha.', { delay: 6 });
  assert.match(await p.locator('.texto-escrita').innerText(), /luz da manhã\. Sobe a trilha\./);
  await regrasDeUI(p, 'a folha com o tipo desconhecido', '.folha-escrita, .folha-escrita *');
  await capturar(p, '16-folha-tipo-desconhecido-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #436: um botão só no cartão dos atalhos ("Tour desta tela"; na Fila e na revisão, o tour da revisão de sempre), e o mesmo no menu
    do perfil, no computador e no celular (onde não há a linha Atalhos). */
async function oTourDestaTelaUmBotaoSo(navegador, url) {
  const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  // no cartão dos atalhos da Fila, um botão só, que abre o tour da revisão
  const fila = await abrir(navegador, url, '#/designer', TEO);
  await abrirOsAtalhos(fila.p);
  const pe = fila.p.locator('.atalhos-cartao .atalhos-pe');
  assert.equal(await pe.locator('button').count(), 1, 'um botão só no cartão da Fila');
  assert.equal((await pe.innerText()).trim(), 'Tour desta tela');
  await capturar(fila.p, '17-atalhos-da-fila-um-botao-escuro');
  await pe.locator('[data-tour="desta-tela"]').click();
  await fila.p.waitForSelector('.tour:not(.esperando) .tour-balao[aria-label="Tour da revisão"]', { timeout: 20000 });
  assert.match(await fila.p.locator('.tour-balao').innerText(), /Os roteiros chegam por aqui/, 'na Fila, o "Tour desta tela" abre o tour da revisão de sempre');
  assert.deepEqual(fila.erros, []);
  await fila.ctx.close();
  // no menu do perfil, no computador: o tour do Hoje
  const pc = await abrir(navegador, url, '', TEO);
  await pc.p.waitForSelector('.hoje-grupo');
  await pc.p.click('.perfil-botao');
  await pc.p.locator('.perfil-painel [data-tour="desta-tela"]').click();
  assert.equal(await passoNaTela(pc.p), 'dia', 'no computador, o menu do perfil reabre o tour do Hoje');
  assert.equal(await pc.p.locator('.perfil-painel:not([inert])').count(), 0, 'o menu do perfil fecha ao abrir o tour');
  await pc.ctx.close();
  // no celular: sem a linha Atalhos, e o menu do perfil reabre o tour da tela (o Hoje, as Produções e a Fila)
  for (const [tela, hash, primeiro] of [['o Hoje', '', 'dia'], ['as Produções', '#/designer/producoes', 'visoes'], ['a Fila', '#/designer', null]]) {
    const { ctx, p, erros } = await abrir(navegador, url, hash, TEO, celular);
    await etiquetaNoTopo(p, `${tela} no celular`);
    await p.waitForLoadState('networkidle').catch(() => {});
    await p.click('.perfil-botao');
    const botao = p.locator('.perfil-painel [data-tour="desta-tela"]');
    await botao.waitFor();
    assert.match(await botao.innerText(), /Tour desta tela/);
    assert.equal(await p.locator('.perfil-painel').getByRole('button', { name: /^Atalhos/ }).count(), 0, `${tela}: no celular, sem a linha Atalhos`);
    await regrasDeUI(p, `o menu do perfil no celular (${tela})`, '.perfil-painel, .perfil-painel *');
    if (tela === 'o Hoje') await capturar(p, '18-perfil-tour-desta-tela-celular-escuro');
    await botao.scrollIntoViewIfNeeded();
    await botao.click();
    const passo = await passoNaTela(p);
    if (primeiro) assert.equal(passo, primeiro, `${tela}: no celular, o menu do perfil reabre o tour da tela`);
    else assert.ok(passo, `${tela}: no celular, o menu do perfil abre o tour da tela (o da revisão não existe no celular)`);
    assert.equal(await p.locator('.tour-balao[aria-label="Tour da revisão"]').count(), 0, `${tela}: no celular, nunca o tour da revisão`);
    if (tela === 'o Hoje') await capturar(p, '19-tour-reaberto-pelo-perfil-celular-escuro');
    assert.deepEqual(erros, [], `${tela} no celular`);
    await ctx.close();
  }
}

/** #436: os Filmes resolvidos: sem a prévia e sem o Teable, a tela não aparece (nem no topo, nem no perfil, nem na
    Configuração), e o endereço dela leva ao Hoje. */
async function osFilmesNaoAparecem(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, '#/filmes', BENTO);
  await p.waitForSelector('.hoje-grupo', { timeout: 20000 });
  await p.waitForFunction(() => location.hash === '#/' || location.hash === '');
  assert.equal(await p.locator('.agenda-filmes-falha').count(), 0, 'sem o "Não deu para ler a agenda"');
  assert.equal(await p.locator('.caminhos-do-topo a[href="#/filmes"]').count(), 0, 'sem o caminho dos Filmes no topo');
  await p.click('.perfil-botao');
  await p.waitForSelector('.perfil-painel');
  assert.doesNotMatch(await p.locator('.perfil-painel').innerText(), /Filmes/, 'sem os Filmes no menu do perfil');
  await p.keyboard.press('Escape');
  await p.goto(`${url}#/configuracao`);
  const coluna = p.locator('.cfg-coluna');
  await coluna.waitFor({ timeout: 20000 });
  const paginas = await coluna.innerText();
  assert.doesNotMatch(paginas, /Filmes/, 'sem a página dos Filmes na Configuração');
  assert.match(paginas, /Praças/, 'a página das praças, sem o Trello no nome');
  await capturar(p, '20-configuracao-sem-conectores-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/**
 * #583: as telas sem dado nem função (Duplicadas, Correção de grafia, Roteiros do editor) não aparecem no menu
 * nem no topo, e o endereço delas leva ao Hoje; e nenhum caminho do topo ou do menu de quem usa leva a uma tela vazia.
 */
async function semTelaSemFuncao(navegador, url) {
  // a tela inteira sem o que mostrar (um dia sem nada na Pauta ou uma busca sem resultado não contam)
  // (a Vitrine mostra essas peças como amostra do catálogo: não conta)
  const vazia = ['.fila-vazia', '.meus-vazio', '.camp-nada', '.cad-vazio'].map((c) => `${c}:not(.vitrine ${c})`).join(', ');
  const noHoje = (p) => p.waitForFunction(() => location.hash === '#/' || location.hash === '');
  // o endereço dessas telas leva ao Hoje, com o aviso (o antigo das Duplicadas passa pelas Pendências, #604)
  for (const [quem, hash] of [[BENTO, '#/cadastros/duplicadas'], [BENTO, '#/cadastros/padeiros'], [BENTO, '#/configuracao/padeiros'], [BENTO, '#/configuracao/grafia'], [RUI, '#/editor']]) {
    const { ctx, p, erros } = await abrir(navegador, url, hash, quem);
    await noHoje(p);
    await p.waitForSelector('.hoje-grupo', { timeout: 20000 });
    assert.deepEqual(erros, [], hash);
    await ctx.close();
  }
  // a Configuração › Edição não oferece a Correção de grafia
  {
    const { ctx, p } = await abrir(navegador, url, '#/configuracao/edicao', BENTO);
    await p.locator('.cfg-grade').waitFor({ timeout: 20000 });
    assert.equal(await p.locator('.cfg-secao[data-secao="grafia"]').count(), 0, 'a Edição sem a Correção de grafia');
    await ctx.close();
  }
  // cada pessoa: os caminhos do topo e os links do menu do perfil
  let caminhos = 0;
  for (const quem of [BENTO, NARA, TEO, RUI, MARINA, HELENA, PAULA]) {
    const { ctx, p, erros } = await abrir(navegador, url, '', quem);
    await p.waitForSelector('.barra-topo .caminhos-do-topo a', { timeout: 20000 });
    const hrefs = await p.locator('.barra-topo .caminhos-do-topo a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    assert.ok(!hrefs.includes('#/editor'), `${quem}: sem os Roteiros do editor no topo`);
    for (const href of hrefs) {
      await p.goto(`${url}${href}`);
      await p.waitForLoadState('networkidle').catch(() => {});
      await p.waitForTimeout(600);
      // a lista de roteiros: espera carregar (sem esperar, a tela vazia às vezes passa) e confere que há roteiro à vista
      if (/^#\/(roteiros|redator)$/.test(href) || (await p.locator('.meus-roteiros').count())) {
        await p.waitForSelector('.meus-roteiros[aria-busy="false"]', { timeout: 20000 });
        assert.ok(await p.locator('.meus-roteiros .exibicao-dos-meus li').count() > 0, `${quem} ${href}: a lista de roteiros abre com roteiro à vista`);
      }
      assert.equal(await p.locator('.etiqueta-da-demo').count() > 0, true, `${quem} ${href}: dentro da demonstração`);
      assert.equal(await p.locator(vazia).count(), 0, `${quem} ${href}: o caminho do topo leva a uma tela vazia`);
      assert.equal(await p.getByText('Esta tela não abriu').count(), 0, `${quem} ${href}: a tela abriu`);
      caminhos += 1;
    }
    await p.goto(`${url}#/`);
    await p.click('.perfil-botao');
    await p.waitForSelector('.perfil-painel');
    const itens = await p.locator('.perfil-painel .perfil-link').allInnerTexts();
    for (const t of itens) assert.doesNotMatch(t, /Duplicadas|Correção de grafia/, `${quem}: o menu do perfil`);
    const seguem = itens.filter((t) => !/Tour desta tela|Atalhos/.test(t));
    for (let i = 0; i < seguem.length; i++) {
      await p.locator('.perfil-painel .perfil-link:not([data-tour])').nth(i).click();
      await p.waitForLoadState('networkidle').catch(() => {});
      await p.waitForTimeout(600);
      assert.equal(await p.locator(vazia).count(), 0, `${quem}: o link "${seguem[i].split('\n')[0]}" do menu leva a uma tela vazia`);
      caminhos += 1;
      await p.goto(`${url}#/`);
      await p.click('.perfil-botao');
      await p.waitForSelector('.perfil-painel');
    }
    assert.deepEqual(erros, [], quem);
    await ctx.close();
  }
  return caminhos;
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
  // a lista de Roteiros de quem vê a aba Todos e não tem roteiro seu: entra na Todos
  for (const [quem, hash] of [[BENTO, '#/roteiros'], [HELENA, '#/redator'], [TEO, '#/roteiros']]) {
    for (const [modo, opcoes] of [['computador', { viewport: { width: 1440, height: 1100 } }], ['celular', CELULAR]]) {
      for (const [tema, cor] of [['escuro', {}], ['claro', { colorScheme: 'light' }]]) {
        const nome = `15-roteiros-${quem.split('.')[0]}-${modo}-${tema}`;
        const { ctx, p } = await abrir(navegador, url, hash, quem, { ...opcoes, ...cor });
        await p.waitForSelector('.meus-roteiros[aria-busy="false"] .exibicao-dos-meus li', { timeout: 20000 });
        await capturar(p, nome);
        await ctx.close();
      }
    }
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

    // SO=varredura: só a varredura das telas (#436, #437) e a conferência das telas sem função (#583), para conferir depressa
    if (process.env.SO === 'varredura') {
      const telas = await nadaDeConectorNemDeNomeReal(navegador, vite.url);
      console.log(`ok: a varredura de ${telas} telas (computador e celular)`);
      console.log(`ok: ${await semTelaSemFuncao(navegador, vite.url)} caminhos do topo e do menu (#583), nenhum leva a tela vazia`);
      return;
    }
    // SO=pauta: só o escalar, o publicar e o editor vendo chegar (#589), com uma claquete de partida do "para escalar"
    // (o começo do nome: a data dela anda com o dia da semeadura)
    if (process.env.SO === 'pauta') {
      await montarNaPauta(navegador, vite.url, 'PRIMEIRA PAGINA');
      console.log('ok: o escalar, o publicar pelo aviso do rascunho e o editor vendo chegar');
      await oParaEscalarNoHojeDaPaula(navegador, vite.url);
      console.log('ok: o Para escalar no Hoje da Paula, no celular: o Pôr em…, o rascunho, o Publicar e o vazio');
      return;
    }
    // SO=topo: só a barra do topo nas telas estreitas
    if (process.env.SO === 'topo') return void (await oTopoEstreito(navegador, vite.url));
    // SO=campanha: só o alvo da etiqueta da campanha no card
    if (process.env.SO === 'campanha') return void (await oAlvoDaCampanha(navegador, vite.url));
    // SO=roteiro: só o roteiro da demonstração (#578), para conferir depressa
    if (process.env.SO === 'roteiro') {
      await oRoteiroDaDemonstracao(navegador, vite.url);
      console.log('ok: o roteiro da demonstração (#578)');
      return;
    }
    // SO=entrada: só a entrada e a escolha da pessoa, para conferir depressa
    if (process.env.SO === 'entrada') {
      await aEntrada(navegador, vite.url);
      await aEscolhaNosTresTamanhos(navegador, vite.url);
      console.log('ok: a entrada e a escolha da pessoa nos três tamanhos');
      return;
    }
    // SO=primeiro-roteiro: só o primeiro roteiro (#590), para conferir depressa
    if (process.env.SO === 'primeiro-roteiro') {
      await oPrimeiroRoteiro(navegador, vite.url);
      console.log('ok: o primeiro roteiro (computador e celular)');
      return;
    }
    // SO=tours-producoes: só os tours das Produções e do card, para conferir depressa
    if (process.env.SO === 'tours-producoes') {
      await osPassosDeCadaTela(navegador, vite.url, ['producoes', 'card']);
      await oCaminhoDasProducoesNaoAbreCard(navegador, vite.url);
      console.log('ok: os tours das Produções e do card; o caminho Produções não abre card');
      return;
    }
    // SO=visitante: só o "visto" do visitante (#579): o tour do Hoje, os dois visitantes, o celular e o claro
    if (process.env.SO === 'visitante') {
      await oTourComecaPulaENaoVolta(navegador, vite.url);
      await doisVisitantesNaMesmaPessoa(navegador, vite.url);
      await oTourNoCelularENoClaro(navegador, vite.url);
      console.log('ok: o "visto" do visitante, o tour do Hoje, o celular e o claro');
      return;
    }
    // SO=tours:revisao,escrita: só os tours das telas que a lista diz
    if (process.env.SO?.startsWith('tours:')) {
      await osPassosDeCadaTela(navegador, vite.url, process.env.SO.slice('tours:'.length).split(','));
      if (process.env.SO.includes('escrita')) await oTourSegueOPapel(navegador, vite.url);
      console.log(`ok: os tours de ${process.env.SO.slice('tours:'.length)}`);
      return;
    }
    const admin = await abrir(navegador, vite.url, '', BENTO);
    const partida = await retrato(admin.pedir);
    await admin.ctx.close();
    assert.equal(partida.atracoes.length, 10);
    assert.ok(partida.total >= 7 && partida.porEtapa.entrada >= 2 && partida.porEtapa.produzindo >= 2 && partida.porEtapa.entregue >= 2, 'as Produções de partida em todas as etapas');

    await aEntrada(navegador, vite.url);
    console.log('ok: a entrada: a senha, as pessoas fictícias, a etiqueta "demonstração" no topo (computador e celular), trocar de pessoa pela etiqueta');
    await aEscolhaNosTresTamanhos(navegador, vite.url);
    console.log('ok: quem você vai ser, a 1440, a 1366 e a 390: a Helena no alto, as outras por equipe, todas à vista sem rolar dentro da caixa');
    await oRoteiroDaDemonstracao(navegador, vite.url);
    await oTopoEstreito(navegador, vite.url);
    await oAlvoDaCampanha(navegador, vite.url);
    console.log('ok: o roteiro da demonstração em toda tela: os seis passos na ordem, o fechar e o reabrir, a troca pelo passo e o celular sem rolar de lado (#578)');
    const passo = (i) => `o passo ${i + 1} do roteiro, quem ${ROTEIRO.passos[i].faz}`;
    await escreverEMandar(navegador, vite.url);
    console.log(`ok: ${passo(0)}`);
    const claquete = await aprovar(navegador, vite.url);
    console.log(`ok: ${passo(1)}: ${claquete} nasceu, sem o Trello`);
    await pegarNaEntrada(navegador, vite.url, claquete);
    console.log(`ok: ${passo(2)}`);
    await montarNaPauta(navegador, vite.url, claquete);
    console.log(`ok: ${passo(3)}; ${passo(4)}, sem recarregar (#589)`);
    await oParaEscalarNoHojeDaPaula(navegador, vite.url);
    console.log('ok: o Para escalar no Hoje da Paula, no celular: o Pôr em…, o rascunho, o Publicar e o vazio (#585)');
    await recomecar(navegador, vite.url, partida);
    console.log(`ok: ${passo(5)}: só o administrador, e os dados voltaram aos de partida`);
    await oPrimeiroRoteiro(navegador, vite.url);
    console.log('ok: o primeiro roteiro (computador e celular): o cursor volta ao texto depois do tour, o que falta fica marcado, o mandar do celular tem nome');
    await oTourComecaPulaENaoVolta(navegador, vite.url);
    console.log('ok: só o tour do Hoje começa sozinho, na primeira visita do visitante; pula (Esc e "pular tour"), não volta; o "?" abre os outros; as setas andam');
    await doisVisitantesNaMesmaPessoa(navegador, vite.url);
    console.log('ok: o "visto" é do visitante: dois visitantes no Caio veem o tour do Hoje, e a pessoa seguinte do mesmo visitante não');
    await osPassosDeCadaTela(navegador, vite.url);
    console.log(`ok: os ${TOURS.length} tours, tela a tela e papel a papel: toda âncora está na tela, o balão cabe e nada vaza`);
    await oTourSegueOPapel(navegador, vite.url);
    console.log('ok: o tour segue o papel: a Helena começa pelo aprovar e não escreve, o Téo não aprova');
    await oCaminhoDasProducoesNaoAbreCard(navegador, vite.url);
    console.log('ok: o caminho Produções do Téo e do Davi não abre o card Arena Total (#591)');
    await oTourNoCelularENoClaro(navegador, vite.url);
    console.log('ok: o tour no celular e no claro');
    // as capturas da partida vêm depois dos tours: elas entram com os tours já vistos, e o tour não começaria sozinho
    await capturasDaPartida(navegador, vite.url);
    const telas = await nadaDeConectorNemDeNomeReal(navegador, vite.url);
    console.log(`ok: a varredura de ${telas} telas (computador e celular): nenhuma cita o Trello, o Teable, o n8n, o Portainer, o GitHub, o Teams, "Globo" ou outro nome real`);
    await oLogoTemNomeNeutro(navegador, vite.url);
    console.log('ok: o tipo de arte do logo aparece como "Logo da emissora"');
    await aFolhaAbreComTipoDesconhecido(navegador, vite.url);
    console.log('ok: a folha abre com um trecho de tipo desconhecido, como texto comum');
    await oTourDestaTelaUmBotaoSo(navegador, vite.url);
    console.log('ok: o "Tour desta tela" é um botão só no cartão dos atalhos (na Fila, o tour da revisão) e está no menu do perfil, também no celular');
    await osFilmesNaoAparecem(navegador, vite.url);
    console.log('ok: os Filmes não aparecem na demonstração, e o endereço deles leva ao Hoje');
    console.log(`ok: ${await semTelaSemFuncao(navegador, vite.url)} caminhos do topo e do menu (#583): sem as telas sem função, nenhum leva a tela vazia, e o endereço delas leva ao Hoje`);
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
module.exports = { subirADemonstracao, subirOVite, abrir };
if (require.main === module) void principal();
