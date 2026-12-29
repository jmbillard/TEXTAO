// Ponta a ponta do tour da revisão (spec #33, #36), rodado à parte do vitest: `npm run e2e:tour`.
//
// Sobe o servidor do PROMeiro e o Vite com um banco temporário e dados fictícios, faz o tour inteiro clicando como a
// pessoa faria e confere que nenhum pedido saiu para salvar roteiro nem para o Trello, que no fim o exemplo não está
// na fila nem na agenda, que o servidor guardou o tour como visto e que "Fazer o tour" recomeça e funciona de novo.
// O Sair no meio do tour também guarda o visto, antes de a sessão acabar.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:tour
// O e-mail da pessoa vai no cabeçalho do Access, injetado pelo próprio servidor de teste (inclusive no WebSocket, que
// o navegador do Playwright abre sem os cabeçalhos extras). Nada sai para a rede: o Trello e o Teable ficam desligados.
const { createServer } = require('node:http');
const { mkdtempSync, realpathSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const net = require('node:net');
const { movimentoDaVaga, vagaSemSalto } = require('./coerencia.cjs');
const { abrirOsAtalhos } = require('./tours-das-telas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:tour');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const ID = 'tour-revisao-exemplo';
const LIA = 'lia.moraes@exemplo.com';
const OUTRA = 'outra.pessoa@exemplo.com';
const VOCAB = {
  programas: [{ nome: 'Festival de Exemplo', chaves: ['EXEMPLO_FESTIVAL'], categoria: 'variedades' }, { nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }],
  redatores: ['Redator Fictício'],
  editores: ['Bruno Teixeira', 'Carla Nunes', 'Diego Ramos'],
  pauta: [],
};

const portaLivre = () =>
  new Promise((ok, erro) => {
    const s = net.createServer().once('error', erro);
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaMais = (n) => {
  const h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
};

/**
 * Sobe o servidor (banco temporário) e o Vite; devolve os endereços e como derrubar tudo. Sem `trello`, o envio fica
 * desligado; com ele (as variáveis, o `buscar` e, se vier, o `consultar` do Postgres falsos), o Trello e o Teable são os
 * falsos de quem chama. Com `acervo` (um criarAcervo com o Postgres do Teable falso), o acervo de artes é o de quem
 * chama. Com `env`, as variáveis do servidor (CADASTRO_ADMINS, por exemplo). Com `filmes` (a fábrica (env, deps) =>
 * criarFilmes(...), com a leitura e o Postgres falsos de quem chama), a aba Filmes é a de quem chama.
 */
async function subir({ trello: falso, acervo, filmes, cadastros, teable, pg, github, teams, n8n, agendar, backup, env: doTeste = {}, semCabecalho = false } = {}) {
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-'));
  const { abrirBanco, criarApp } = await import(join(RAIZ, 'servidor', 'app.mjs'));
  // os e2e de antes dos papéis (#203) conferem o que cada pessoa logada fazia: quem chega é Designer (como no vitest,
  // tests/setup.ts); `papelDeQuemChega` troca (o Convidado, na tela de espera)
  const { QUEM_CHEGA } = await import(join(RAIZ, 'servidor', 'papeis.mjs'));
  QUEM_CHEGA.papel = doTeste.PAPEL_DE_QUEM_CHEGA_NO_E2E ?? 'designer';
  const { criarTrello } = await import(join(RAIZ, 'servidor', 'trello.mjs'));
  const semRede = async (url) => {
    throw new Error(`o teste não sai para a rede: ${url}`);
  };
  // com `viva`, as variáveis do Trello falso são o Portainer e o Trello é refeito quando a configuração muda (a tela de
  // Configuração salva e vale na hora); sem ela, é um módulo pronto, com as variáveis dele
  const env = { ...(falso?.viva ? falso.env : {}), ...doTeste };
  const deps = { buscar: falso?.buscar ?? semRede, consultar: falso?.consultar ?? (async () => []) };
  const trello = falso?.viva ? (e) => criarTrello(e, deps) : criarTrello(falso?.env ?? env, deps);
  const db = abrirBanco(join(pasta, 'roteirista.db'));
  // `teable`: o Teable de mentira da descoberta das tabelas (#76, tests/fixtures/teable-falso.mjs)
  // `github`: o GitHub de mentira do Andamento (#92, tests/fixtures/github-falso.mjs)
  // `pg`: o Postgres do Teable de mentira (o `abrirPg` do teable-falso), para a Pauta (#94)
  // `agendar`: os trabalhos de tempo em tempo do servidor (a releitura do Teable a cada minuto…), como no criarApp
  // `backup`: as pastas do backup (#205), como o servidor passa: { pasta, fora, manter }
  // `teste`: o servidor do e2e confia no cabeçalho do Access sem o JWT, como no vitest (#213)
  // o Teams (#388) e o n8n da transcrição da voz (#531): o falso do teste, ou nada sai para a rede
  const app = criarApp({ db, env, teste: true, trello, buscarNoGitHub: github ?? semRede, buscarNoTeams: teams ?? semRede, buscarNoN8n: n8n ?? semRede, ...(teable ? { buscarNoTeable: teable } : {}), ...(pg ? { abrirPg: pg } : {}), ...(acervo ? { acervo } : {}), ...(filmes ? { filmes } : {}), ...(cadastros ? { cadastros } : {}), ...(agendar ? { agendar } : {}), ...(backup ? { backup } : {}) });
  await app.tabelasProntas;
  // sem o cabeçalho (o WebSocket do navegador não leva os extras), vale o cookie `e2e-email` do contexto, que o
  // WebSocket leva; sem ele, a Lia. É o que deixa duas pessoas no mesmo teste, cada uma na sua sala
  // `semCabecalho` (#213): o navegador chega como pela rede local, sem o Access (só os pedidos do teste levam o cabeçalho)
  const comLia = (req) => {
    if (semCabecalho) return;
    const cookie = /(?:^|;\s*)e2e-email=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
    if (!req.headers['cf-access-authenticated-user-email']) req.headers['cf-access-authenticated-user-email'] = cookie ? decodeURIComponent(cookie) : LIA;
  };
  const servidor = createServer((req, res) => (comLia(req), app(req, res)));
  servidor.on('upgrade', (req, socket, head) => (comLia(req), app.upgrade(req, socket, head)));
  // a porta que o sistema dá na hora: escolher antes e escutar depois deixa outra parte que roda junto pegar a mesma
  await new Promise((ok) => servidor.listen(0, ok));
  const portaApi = servidor.address().port;

  const { createServer: criarVite } = await import('vite');
  const react = (await import('@vitejs/plugin-react')).default;
  const subirOVite = (portaVite) =>
    criarVite({
      configFile: false,
      root: RAIZ,
      logLevel: 'silent',
      cacheDir: join(pasta, 'vite'),
      plugins: [react()],
      // num worktree, o node_modules é um link para o do checkout principal: sem o caminho de verdade na lista, o Vite
      // nega (403) os arquivos das fontes do @fontsource e a letra caía na serifa nas capturas (#241)
      server: { port: portaVite, strictPort: true, fs: { allow: [RAIZ, realpathSync(join(RAIZ, 'node_modules'))] }, proxy: { '/api': { target: `http://localhost:${portaApi}`, ws: true } } },
    });
  // o Vite só aceita a porta escolhida antes: se outro processo a pegou nesse meio-tempo (as partes do e2e:producoes
  // sobem juntas), tenta outra
  let vite;
  let portaVite;
  for (let tentativa = 1; ; tentativa++) {
    portaVite = await portaLivre();
    vite = await subirOVite(portaVite);
    try {
      await vite.listen();
      break;
    } catch (e) {
      await vite.close();
      if (tentativa >= 5 || !/already in use/.test(String(e))) throw e;
    }
  }
  const api = `http://localhost:${portaApi}/api`;
  return {
    url: `http://localhost:${portaVite}/`,
    api,
    app,
    // o SQLite do servidor, para o teste arrumar o que vem de fora (o envio, a Produção relida)
    db,
    async descer() {
      await vite.close();
      // os trabalhos de tempo em tempo param antes de o banco fechar
      await app.fechar();
      await new Promise((ok) => servidor.close(ok));
      servidor.closeAllConnections?.();
      // como no desligar do servidor (partida.mjs): os timers param antes de o banco fechar
      await app.fechar();
      db.close?.();
      rmSync(pasta, { recursive: true, force: true });
    },
  };
}

/** A Agenda da semana, com cards fictícios de outra pessoa (de ontem a daqui a 5 dias). */
async function semear(api) {
  const h = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, { type: 'text', text: 'HOJE', marks: [{ type: 'arte', attrs: { id: 'a0', subtipo: '', sugerido: false } }] }] }] };
  const nomes = ['CHAMADA_DOMINGO', 'TEASER_NOVELA', 'CHAMADA_SERIE', 'CHAMADA_REALITY', 'CHAMADA_FILME', 'CHAMADA_SHOW', 'CHAMADA_HUMOR'];
  for (let i = 0; i < nomes.length; i++) {
    const d = diaMais(i - 1);
    const id = `cardficticio${i}`;
    const claquete = `${nomes[i]}_${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    const agora = new Date().toISOString();
    const meta = { claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(d), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h(OUTRA), body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }) });
    if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
    const t = await fetch(`${api}/roteiros/${id}/trello`, { method: 'POST', headers: h(OUTRA), body: JSON.stringify({ jaEsta: { card: `cardficticio${i}` } }) });
    if (!t.ok) throw new Error(`semear ${id} no Trello: ${t.status} ${await t.text()}`);
  }
}

/** O contexto do navegador como a Lia, com o vocabulário fictício (a lista de redatores do passo da ficha, #240). */
async function contexto(navegador, url, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1680, height: 1050 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  // o que não pode sair: salvar roteiro e qualquer pedido ao Trello
  const proibidos = [];
  p.on('request', (r) => {
    const u = new URL(r.url());
    if ((u.pathname.startsWith('/api/roteiros') && r.method() === 'PUT') || /\/trello/.test(u.pathname) || u.pathname.includes(ID)) proibidos.push(`${r.method()} ${u.pathname}`);
  });
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(url);
  return { ctx, p, proibidos, erros };
}

const balaoPronto = (p) => p.waitForSelector('.tour:not(.esperando) .tour-balao', { timeout: 15000 });
const noPasso = async (p, n) => {
  await p.waitForFunction((x) => document.querySelector('.tour-prog')?.textContent === x, `${n}/7`, { timeout: 15000 });
  await balaoPronto(p);
};

/** O balão não cobre o que a pessoa precisa ver (#35, #36): devolve os seletores que o retângulo dele intersecta. */
async function balaoCobre(p, seletores) {
  // a entrada do balão (translateY) termina antes de medir
  await p.waitForTimeout(400);
  return p.evaluate((sels) => {
    const b = document.querySelector('.tour-balao')?.getBoundingClientRect();
    if (!b) return ['(sem balão)'];
    return sels.filter((s) => {
      const r = document.querySelector(s)?.getBoundingClientRect();
      if (!r) return true;
      return b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom;
    });
  }, seletores);
}

/** O lembrete: depois de um clique fora do lugar, o balão se mexe (a classe e a animação do cutucão). */
const balaoLembrou = (p) =>
  p.evaluate(() => {
    const b = document.querySelector('.tour-balao');
    return !!b?.classList.contains('cutucado') && b.getAnimations().some((a) => a.animationName === 'tour-cutucar');
  });

/**
 * O tour inteiro, do passo chegar ao Terminar, clicando como a pessoa. `aoChegar(nome)` é chamado com o tour parado em
 * cada tela que interessa às capturas ("enviar", "no-trello", "fim").
 */
async function fazerOTour(p, aoChegar = async () => {}) {
  await noPasso(p, 1);
  // um clique fora do alvo: o balão lembra onde clicar, e o tour não sai do lugar
  await p.mouse.click(1600, 1000);
  if (!(await balaoLembrou(p))) throw new Error('passo 1: o clique fora do alvo não fez o balão lembrar');
  await p.click('.convite-compacto-acoes .botao:not(.primario)');
  await noPasso(p, 2);
  await p.click(`.ficha[data-ancora="ficha:${ID}"] .ficha-acoes .botao`);
  await noPasso(p, 3);
  const cobre3 = await balaoCobre(p, ['ol.artes']);
  if (cobre3.length) throw new Error(`passo 3: o balão cobre ${cobre3.join(', ')}`);
  // o Enviar antes da hora: o tour segura e o balão lembra o passo atual
  await p.click('.acao-principal .botao.primario');
  if (!(await balaoLembrou(p))) throw new Error('passo 3: o Enviar antes da hora não fez o balão lembrar');
  await p.click('.pendencias-editor li .botao-texto');
  await p.waitForSelector('.escolha-nome-menu li:has-text("Redator Fictício")');
  await balaoPronto(p);
  await p.click('.escolha-nome-menu li:has-text("Redator Fictício")');
  await noPasso(p, 4);
  await p.locator('ol.artes li', { hasText: 'LOGO DO FESTIVAL' }).locator('.b').click();
  await noPasso(p, 5);
  const fogo = p.locator('ol.artes li', { hasText: 'MAPA ANIMADO' }).locator('.cx');
  await fogo.click();
  await p.waitForFunction(() => document.querySelector('.tour-texto')?.textContent === 'Mais um clique.', null, { timeout: 15000 });
  await balaoPronto(p);
  await fogo.click();

  // passo 6, enviar: "Mandando…" e a volta para a fila
  await noPasso(p, 6);
  await aoChegar('enviar');
  await p.click('.acao-principal .botao.primario');
  await p.waitForFunction(() => document.querySelector('.acao-principal .botao.primario')?.textContent?.includes('Mandando…'), null, { timeout: 5000 });
  await aoChegar('mandando');

  // passo 7, no Trello: o card do exemplo na agenda, só de exemplo
  await noPasso(p, 7);
  const card = p.locator(`.secao-trello [data-card="${ID}"]`);
  if (!(await card.locator('.nota-exemplo').textContent())?.includes('só de exemplo')) throw new Error('o card do exemplo não está marcado "só de exemplo"');
  if (await p.$(`.ficha[data-ancora="ficha:${ID}"]`)) throw new Error('o exemplo enviado continua na fila');
  const cobre7 = await balaoCobre(p, [`.secao-trello [data-card="${ID}"]`, `.secao-trello [data-card="${ID}"] .nota-exemplo`]);
  if (cobre7.length) throw new Error(`passo 7: o balão cobre ${cobre7.join(', ')}`);
  await aoChegar('no-trello');
  await p.click('.tour-balao .botao.primario:has-text("Terminar")');

  // o fim: a despedida aparece e some sozinha
  await p.waitForFunction(() => document.querySelector('.tour-etapa')?.textContent === 'pronto!', null, { timeout: 5000 });
  await balaoPronto(p);
  await aoChegar('fim');
  await p.waitForFunction(() => !document.querySelector('.tour'), null, { timeout: 8000 });
  // a vaga terminou de fechar
  await p.waitForTimeout(500);
  if (await p.$(`[data-card="${ID}"], .ficha[data-ancora="ficha:${ID}"]`)) throw new Error('no fim, o exemplo continua na fila ou na agenda');
}

async function tourVisto(api) {
  const r = await fetch(`${api}/eu`, { headers: { 'cf-access-authenticated-user-email': LIA } });
  return (await r.json()).tour?.revisao ?? null;
}

/**
 * O Sair do menu do perfil no meio do tour: a marca de visto está no servidor quando o pedido de sair chega lá (depois
 * dele a sessão acabou e a marca seria recusada), e o convite não volta na entrada seguinte. Pelo Access e pela senha
 * da rede local, com o mouse e o teclado, várias vezes seguidas; volta sim, volta não, a rede atrasa a marca.
 */
async function sairNoMeioDoTour(navegador, conferir) {
  const SENHA = 'uma senha de teste bem comprida';
  const amb = await subir({ env: { CADASTRO_ADMINS: LIA }, semCabecalho: true });
  const marca = () => amb.db.prepare('SELECT tour_revisao_em FROM usuarios WHERE email = ?').get(LIA)?.tour_revisao_em ?? null;
  const entrarPelaSenha = async (p) => {
    await p.fill('#entrar-email', LIA);
    await p.fill('#entrar-senha', SENHA);
    await p.click('.espera-entrar .botao');
  };
  try {
    await semear(amb.api);
    const cabecalho = { 'cf-access-authenticated-user-email': LIA };
    const r = await fetch(`${amb.api}/configuracao/senha`, { method: 'PUT', headers: { ...cabecalho, 'content-type': 'application/json' }, body: JSON.stringify({ nova: SENHA }) });
    if (!r.ok) throw new Error(`a senha da rede: ${r.status}`);
    for (const origem of ['acesso', 'senha']) {
      const { ctx, p, erros } = await contexto(navegador, 'about:blank', { extraHTTPHeaders: origem === 'acesso' ? cabecalho : {} });
      let naSaida;
      let atraso = 0;
      await ctx.route('**/api/eu/tour', async (rota) => {
        await new Promise((ok) => setTimeout(ok, atraso));
        await rota.continue().catch(() => {});
      });
      await ctx.route('**/cdn-cgi/access/logout', (rota) => ((naSaida = marca()), rota.fulfill({ contentType: 'text/html', body: '<p id="saiu">saiu</p>' })));
      await ctx.route('**/api/sair', (rota) => ((naSaida = marca()), rota.continue()));
      const abrir = async () => {
        await p.goto('about:blank');
        await p.goto(`${amb.url}#/designer`);
        if (origem === 'senha') await entrarPelaSenha(p);
        await p.waitForSelector('.convite-compacto, .fila-vazia', { timeout: 30000 });
      };
      const semMarca = [];
      const voltou = [];
      const voltas = ['mouse', 'teclado', 'mouse', 'teclado', 'mouse', 'teclado', 'mouse no editor', 'teclado no editor'];
      for (const [i, volta] of voltas.entries()) {
        amb.db.prepare('UPDATE usuarios SET tour_revisao_em = NULL WHERE email = ?').run(LIA);
        naSaida = undefined;
        atraso = i % 2 ? 400 : 0;
        await abrir();
        await balaoPronto(p);
        await p.click('.tour-balao .botao.primario:has-text("Começar")');
        await noPasso(p, 1);
        if (volta.endsWith('editor')) {
          await p.click('.convite-compacto-acoes .botao:not(.primario)');
          await noPasso(p, 2);
          await p.click(`.ficha[data-ancora="ficha:${ID}"] .ficha-acoes .botao`);
          await noPasso(p, 3);
        }
        const saiu = p.locator(origem === 'acesso' ? '#saiu' : '[data-espera="entrar"]');
        if (volta.startsWith('mouse')) {
          await p.click('.perfil-botao');
          await p.click('.perfil-sair');
        } else {
          await p.focus('.perfil-botao');
          await p.keyboard.press('Enter');
          await p.focus('.perfil-sair');
          await p.keyboard.press('Enter');
        }
        await saiu.waitFor({ timeout: 15000 });
        if (!naSaida) semMarca.push(`${i + 1} (${volta})`);
        await abrir();
        await p.waitForTimeout(800);
        if (await p.$('.tour')) voltou.push(`${i + 1} (${volta})`);
        // sai de novo, para a volta seguinte começar da porta
        if (origem === 'senha') {
          await p.click('.perfil-botao');
          await p.click('.perfil-sair');
          await saiu.waitFor({ timeout: 15000 });
        }
      }
      conferir(!semMarca.length, `Sair no meio do tour (${origem}), ${voltas.length} vezes: a marca chega antes de a sessão acabar${semMarca.length ? `; sem ela: ${semMarca.join(', ')}` : ''}`);
      conferir(!voltou.length, `depois do Sair (${origem}), o convite do tour não volta${voltou.length ? `; voltou: ${voltou.join(', ')}` : ''}`);
      conferir(!erros.length, `Sair no meio do tour (${origem}): nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
      await ctx.close();
    }
  } finally {
    await amb.descer();
  }
}

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  let falhou = false;
  const conferir = (ok, oque) => {
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`);
    if (!ok) falhou = true;
  };
  try {
    // com SO=sair, só o Sair no meio do tour
    if (process.env.SO === 'sair') return await sairNoMeioDoTour(navegador, conferir);
    await semear(amb.api);
    conferir((await tourVisto(amb.api)) === null, 'antes: o servidor diz que a Lia não viu o tour');
    const { ctx, p, proibidos, erros } = await contexto(navegador, `${amb.url}#/designer`);
    await balaoPronto(p);
    await p.click('.tour-balao .botao.primario:has-text("Começar")');
    await fazerOTour(p);
    conferir(true, 'o tour inteiro, do chegar ao Terminar, e a despedida que some sozinha');
    conferir(!(await p.$(`[data-card="${ID}"], .ficha[data-ancora="ficha:${ID}"]`)), 'no fim, o exemplo não está na fila nem na agenda');
    conferir((await tourVisto(amb.api)) !== null, 'o servidor guardou o tour como visto (/api/eu)');

    // o "Tour desta tela" no cartão de atalhos da Fila (#436: um botão só, o "Fazer o tour" de antes): recomeça na tela
    // e funciona de novo
    await abrirOsAtalhos(p);
    await p.click('.atalhos-pe [data-tour="desta-tela"]');
    await noPasso(p, 1);
    conferir(true, '"Fazer o tour" recomeça no passo 1');
    await fazerOTour(p);
    conferir(true, 'recomeçado, o tour vai de novo até o fim');

    // o menu do perfil no meio do tour: o Tema troca sem encerrar; a Configuração encerra o tour e abre
    await abrirOsAtalhos(p);
    await p.click('.atalhos-pe [data-tour="desta-tela"]');
    await noPasso(p, 1);
    await p.click('.perfil-botao');
    await p.click('.perfil-painel [data-tema="escuro"]');
    conferir((await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark' && (await p.locator('.tour-balao').count()) === 1, 'o Tema troca no meio do tour, que continua');
    await p.click('.perfil-painel [data-tema="sistema"]');
    await p.locator('.perfil-painel .perfil-link', { hasText: /^(Configuração|Preferências)/ }).click();
    await p.waitForFunction(() => location.hash.startsWith('#/configuracao'));
    await p.waitForSelector('.tour', { state: 'detached' });
    await p.goto(`${amb.url}#/designer`);
    await p.waitForSelector('.convite-compacto, .fila-vazia');
    await p.waitForTimeout(800);
    conferir(!(await p.$('.tour')), 'a Configuração, pelo menu, encerra o tour e abre');

    // recarregado, o convite não volta (o servidor guardou)
    await p.reload();
    await p.waitForSelector('.convite-compacto, .fila-vazia');
    await p.waitForTimeout(800);
    conferir(!(await p.$('.tour')), 'recarregada a página, o convite não volta');

    // #261, as vagas da Fila: dois arquivos que não dá para ler entram no alto (o "lendo" e depois o "não consegui ler");
    // tirar o primeiro fecha a vaga dele aos poucos, e o de baixo não pula
    await p.evaluate(() => {
      const dt = new DataTransfer();
      for (const nome of ['QUEBRADO_UM.docx', 'QUEBRADO_DOIS.docx']) dt.items.add(new File(['isto não é um docx'], nome, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await p.waitForFunction(() => document.querySelectorAll('.fichas-de-chegada .ficha.erro').length === 2 && !document.querySelector('.fichas-de-chegada .saindo, .ficha.lendo'), null, { timeout: 15000 });
    await p.waitForTimeout(400);
    const filmar = process.env.GRAVACOES ? join(process.env.GRAVACOES, 'fila-tirar-falha') : '';
    const tirou = await movimentoDaVaga(p, {
      item: '.ficha.erro[data-ancora="falha:QUEBRADO_UM.docx"]',
      vizinho: '.ficha.erro[data-ancora="falha:QUEBRADO_DOIS.docx"]',
      acao: () => p.click('.ficha.erro[data-ancora="falha:QUEBRADO_UM.docx"] .botao:has-text("Tirar da fila")'),
      filmar,
    });
    const ruins = vagaSemSalto(tirou);
    conferir(!ruins.length, `#261: a ficha do arquivo que não deu para ler fecha a vaga, sem o vizinho pular${ruins.length ? `: ${ruins.join(' | ')}` : ''}`);
    await p.click('.ficha.erro[data-ancora="falha:QUEBRADO_DOIS.docx"] .botao:has-text("Tirar da fila")');

    conferir(proibidos.length === 0, `nenhum pedido de salvar roteiro nem ao Trello${proibidos.length ? `: ${proibidos.join(', ')}` : ''}`);
    conferir(erros.length === 0, `nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
    await ctx.close();
    await sairNoMeioDoTour(navegador, conferir);
  } catch (e) {
    conferir(false, e instanceof Error ? e.message : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
    process.exitCode = falhou ? 1 : 0;
  }
}

module.exports = { subir, semear, contexto, fazerOTour, balaoPronto, noPasso };
if (require.main === module) void principal().finally(() => process.exit());
