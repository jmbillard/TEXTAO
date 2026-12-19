// O app do PROMeiro no computador (Electron).
// - A janela abre o endereço do PROMeiro (o da web). A interface, porém, vem de dentro do app (interface-gerada/: o
//   PROMeiro com as peças do protótipo do editor), servida para a própria origem do PROMeiro: para o servidor, é o
//   navegador de sempre, com o mesmo login do Access, as mesmas rotas (/api) e o mesmo WebSocket da escrita.
// - O login é o do Cloudflare Access (o código por e-mail), na própria janela. A janela só anda pelo PROMeiro e pelo
//   Access; a sessão fica nos cookies, cifrados com a chave do sistema (o fuse EnableCookieEncryption, no build).
// - O endereço do PROMeiro não vem no app: o redator informa no primeiro acesso e troca pelo menu (configuracao.cjs).
// - A atualização (atualizacao.cjs): o aviso com o botão Atualizar; o clique troca o app e abre de novo.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, session, shell } = require('electron');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { extname, join, normalize, resolve } = require('node:path');
const { configuracao, guardarEndereco, normalizarEndereco } = require('./configuracao.cjs');
const { criarAtualizacao } = require('./atualizacao.cjs');

const PARTICAO = 'persist:promeiro';
const PONTE = join(__dirname, 'ponte.cjs');
const INTERFACE = join(__dirname, 'interface-gerada');
const conf = configuracao(app);
const origem = conf.endereco ? new URL(conf.endereco).origin : '';
// só no teste (PROMEIRO_TESTE=1 e a porta dada): a porta de depuração, para o teste da atualização olhar o app que abriu
if (conf.teste && /^\d{4,5}$/.test(process.env.PROMEIRO_DEPURAR_PORTA ?? '')) app.commandLine.appendSwitch('remote-debugging-port', process.env.PROMEIRO_DEPURAR_PORTA);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const j = BrowserWindow.getAllWindows()[0];
    if (j) {
      if (j.isMinimized()) j.restore();
      j.focus();
    }
  });
  app.whenReady().then(comecar);
  app.on('window-all-closed', () => app.quit());
}

const ehDoPromeiro = (url) => {
  try {
    return !!origem && new URL(url).origin === origem;
  } catch {
    return false;
  }
};
/** O login do Access: o domínio da equipe no Cloudflare (<equipe>.cloudflareaccess.com), só em https. */
const ehDoAccess = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname.endsWith('.cloudflareaccess.com');
  } catch {
    return false;
  }
};
const ehPaginaLocal = (url) => String(url).startsWith('file:');
const podeNaJanela = (url) => ehDoPromeiro(url) || ehDoAccess(url) || ehPaginaLocal(url);
const abrirFora = (url) => {
  if (/^https?:/i.test(url) || /^mailto:/i.test(url)) void shell.openExternal(url);
};

/* ---------- a interface de dentro do app, na origem do PROMeiro ---------- */

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.txt': 'text/plain',
};

/** O arquivo da interface para o caminho pedido, ou null (o caminho que não é dela vai para a rede). */
function arquivoDaInterface(caminho) {
  let c;
  try {
    c = decodeURIComponent(caminho);
  } catch {
    return null;
  }
  const alvo = resolve(join(INTERFACE, normalize(c)));
  if (!alvo.startsWith(INTERFACE) || !existsSync(alvo) || statSync(alvo).isDirectory()) return null;
  return alvo;
}

function servirArquivo(alvo) {
  return new Response(readFileSync(alvo), { status: 200, headers: { 'content-type': TIPOS[extname(alvo)] ?? 'application/octet-stream', 'cache-control': 'no-cache' } });
}

const pelaRede = (ses, req) => ses.fetch(req, { bypassCustomProtocolHandlers: true });

/**
 * Cada pedido https da janela. Fora do PROMeiro, a rede (o Access, o que a página buscar). No PROMeiro:
 * - /api/ e /cdn-cgi/ (o retorno do login do Access): a rede;
 * - a página (o documento): primeiro a rede, para o Access decidir. Sem login, o Access manda para o login dele e o
 *   app devolve esse caminho à janela; com login, a resposta é descartada e entra o index.html de dentro do app;
 * - um arquivo que a interface tem (os pedaços do JS e do CSS, as fontes, o OCR): de dentro do app;
 * - o resto (pôsteres, anexos públicos): a rede.
 */
function pedidoHttps(ses) {
  return async (req) => {
    const url = new URL(req.url);
    if (url.origin !== origem || req.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/')) return pelaRede(ses, req);
    const arquivo = url.pathname === '/' ? null : arquivoDaInterface(url.pathname);
    const ehDocumento = !arquivo && (req.headers.get('accept') ?? '').includes('text/html');
    if (arquivo) return servirArquivo(arquivo);
    if (!ehDocumento) return pelaRede(ses, req);
    // o Access decide pela página: sem login, ele redireciona para o login dele, e a janela vai para lá
    const r = await primeiraResposta(ses, req.url);
    if (conf.teste) console.log(`[documento] ${r.status ?? ''} ${r.para ? `para ${new URL(r.para).host}` : ''}`);
    if (r.para && new URL(r.para).origin !== origem) return new Response(null, { status: 302, headers: { location: r.para } });
    if (!r.para && (!r.status || r.status >= 400)) return pelaRede(ses, req);
    return servirArquivo(join(INTERFACE, 'index.html'));
  };
}

/**
 * A primeira resposta do servidor para a página, sem seguir o redirecionamento: { para } (o endereço do redirecionamento)
 * ou { status }. O net.fetch do Electron não devolve o 3xx (com redirect: 'manual', ele recusa com um erro), por isso o
 * ClientRequest, com os cookies da sessão. O corpo não interessa: o pedido para na primeira resposta.
 */
function primeiraResposta(ses, url) {
  return new Promise((ok) => {
    const pedido = net.request({ url, method: 'GET', session: ses, useSessionCookies: true, redirect: 'manual', bypassCustomProtocolHandlers: true });
    pedido.setHeader('accept', 'text/html');
    pedido.on('redirect', (_status, _metodo, para) => {
      pedido.abort();
      ok({ para: new URL(para, url).href });
    });
    pedido.on('response', (resposta) => {
      ok({ status: resposta.statusCode });
      resposta.on('data', () => {});
      resposta.on('error', () => {});
      pedido.abort();
    });
    pedido.on('error', () => ok({}));
    pedido.end();
  });
}

/* ---------- o app ---------- */

let atualizacao;

function comecar() {
  const ses = session.fromPartition(PARTICAO);
  if (origem && existsSync(join(INTERFACE, 'index.html'))) ses.protocol.handle(new URL(origem).protocol.slice(0, -1), pedidoHttps(ses));
  // só o que o PROMeiro usa; o resto, recusado sem perguntar
  ses.setPermissionRequestHandler((wc, permissao, responder, detalhes) => {
    const daqui = ehDoPromeiro(detalhes.requestingUrl ?? wc.getURL());
    responder(daqui && ['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'notifications'].includes(permissao));
  });

  atualizacao = criarAtualizacao({ app, ses, conf, janelas: () => BrowserWindow.getAllWindows() });
  montarMenu();
  const janela = abrirJanela();
  if (conf.endereco) void janela.loadURL(conf.endereco);
  else abrirEndereco(janela);
  janela.once('ready-to-show', () => janela.show());
  atualizacao.comecar();

  ipcMain.on('promeiro:atualizar', () => atualizacao.aplicar());
  ipcMain.on('promeiro:tentar-de-novo', (e) => {
    const j = BrowserWindow.fromWebContents(e.sender);
    if (j && conf.endereco) void j.loadURL(conf.endereco);
  });
  // o endereço do PROMeiro: só a página do endereço (do próprio app) lê e grava
  ipcMain.handle('promeiro:endereco-atual', (e) => (daPaginaDoEndereco(e) ? conf.endereco : ''));
  ipcMain.handle('promeiro:guardar-endereco', async (e, valor) => {
    if (!daPaginaDoEndereco(e)) return { ok: false };
    const endereco = normalizarEndereco(valor);
    if (!endereco) return { ok: false, erro: 'Esse endereço não serve. Confira e tente de novo.' };
    guardarEndereco(app, endereco);
    // abre de novo, já no endereço novo (a interface de dentro do app passa a responder por ele)
    await ses.cookies.flushStore().catch(() => {});
    app.relaunch();
    app.exit(0);
    return { ok: true };
  });
  ipcMain.on('promeiro:trocar-endereco', (e) => {
    const j = BrowserWindow.fromWebContents(e.sender);
    if (j && ehPaginaLocal(e.senderFrame?.url ?? '')) abrirEndereco(j);
  });
}

const PAGINA_DO_ENDERECO = join(__dirname, 'paginas', 'endereco.html');
function abrirEndereco(janela) {
  void janela.loadFile(PAGINA_DO_ENDERECO);
}
function daPaginaDoEndereco(e) {
  try {
    const u = new URL(e.senderFrame?.url ?? '');
    return u.protocol === 'file:' && normalize(decodeURIComponent(u.pathname)).endsWith(normalize('/paginas/endereco.html')) && e.senderFrame === e.sender.mainFrame;
  } catch {
    return false;
  }
}

const PREFERENCIAS = { partition: PARTICAO, preload: PONTE, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true };

function abrirJanela() {
  const janela = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: tituloDaJanela(),
    backgroundColor: '#f1efe9',
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: PREFERENCIAS,
  });
  cuidarDaJanela(janela);
  return janela;
}

function cuidarDaJanela(janela) {
  // o título da janela diz a versão (é o que muda de uma versão para a outra)
  janela.on('page-title-updated', (e) => {
    e.preventDefault();
    janela.setTitle(tituloDaJanela());
  });
  const wc = janela.webContents;
  // a janela só anda pelo PROMeiro e pelo login do Access. O link do PROMeiro para fora vai para o navegador do
  // computador; o resto (inclusive um redirecionamento para fora do Access) não abre
  wc.on('will-navigate', (e, destino) => {
    if (podeNaJanela(destino)) return;
    e.preventDefault();
    if (ehDoPromeiro(wc.getURL())) abrirFora(destino);
  });
  wc.on('will-redirect', (e, destino, _noLugar, principal) => {
    if (principal && !podeNaJanela(destino)) e.preventDefault();
  });
  wc.setWindowOpenHandler(({ url: destino }) => {
    if (ehDoPromeiro(destino)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: process.platform !== 'darwin', webPreferences: PREFERENCIAS } };
    if (ehDoPromeiro(wc.getURL())) abrirFora(destino);
    return { action: 'deny' };
  });
  wc.on('did-create-window', (nova) => cuidarDaJanela(nova));
  // sem rede ou com o servidor fora: a página do app, com o Tentar de novo
  wc.on('did-fail-load', (_e, codigo, desc, urlQueFalhou, principal) => {
    if (conf.teste && principal) console.log(`[janela] não abriu (${codigo} ${desc}): ${new URL(urlQueFalhou).host}`);
    if (!principal || codigo === -3 || ehPaginaLocal(urlQueFalhou)) return;
    void janela.loadFile(join(__dirname, 'paginas', 'sem-conexao.html'));
  });
  wc.on('did-finish-load', () => atualizacao?.mostrarNa(wc));
}

function tituloDaJanela() {
  return `PROMeiro ${app.getVersion()}`;
}

function montarMenu() {
  const mac = process.platform === 'darwin';
  const sobre = () => dialog.showMessageBox({ type: 'info', title: 'PROMeiro', message: `PROMeiro ${app.getVersion()}`, buttons: ['OK'] });
  const trocar = {
    label: 'Trocar o endereço do PROMeiro…',
    click: () => {
      const j = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      if (j) abrirEndereco(j);
    },
  };
  const modelo = [
    ...(mac ? [{ label: 'PROMeiro', submenu: [{ label: 'Sobre o PROMeiro', click: sobre }, { type: 'separator' }, trocar, { type: 'separator' }, { role: 'hide', label: 'Ocultar o PROMeiro' }, { role: 'hideOthers', label: 'Ocultar os outros' }, { role: 'unhide', label: 'Mostrar tudo' }, { type: 'separator' }, { role: 'quit', label: 'Sair do PROMeiro' }] }] : []),
    ...(mac ? [] : [{ label: 'Arquivo', submenu: [trocar, { type: 'separator' }, { role: 'quit', label: 'Sair' }] }]),
    {
      label: 'Editar',
      submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'pasteAndMatchStyle', label: 'Colar sem a formatação' }, { role: 'selectAll', label: 'Selecionar tudo' }],
    },
    {
      label: 'Ver',
      submenu: [{ role: 'reload', label: 'Recarregar' }, { type: 'separator' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'zoomIn', label: 'Aumentar' }, { role: 'zoomOut', label: 'Diminuir' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Tela cheia' }, ...(conf.teste ? [{ role: 'toggleDevTools', label: 'Ferramentas do desenvolvedor' }] : [])],
    },
    { label: 'Janela', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'close', label: 'Fechar' }] },
    ...(mac ? [] : [{ label: 'Ajuda', submenu: [{ label: 'Sobre o PROMeiro', click: sobre }] }]),
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(modelo));
}
