// A trava do peso: `npm run checar:peso` falha quando o início do app, o CSS ou os pedidos de uma tela passam do teto de
// `scripts/tetos-de-peso.json`. Só conta bytes e pedidos, que não mudam com a máquina; nada de relógio.
//
// - Sempre: o JS e o CSS que o `index.html` carrega (gzip nível 9), do `dist/` já montado (`npx vite build` antes).
// - Com TELAS=1: os pedidos à API até cada tela assentar, com os dados fictícios dos e2e (pede o Playwright:
//   NODE_PATH=$(npm root -g) TELAS=1 npm run checar:peso).
//
// Passou do teto de propósito? GRAVAR=1 grava os tetos novos (o medido de agora mais a folga); o porquê vai no commit.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');

const RAIZ = path.join(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');
const TETOS = path.join(__dirname, 'tetos-de-peso.json');
const FOLGA = 1.02;

function pesoDoInicio() {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const arquivos = [...new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map((m) => m[1]))];
  const soma = (re) => arquivos.filter((a) => re.test(a)).reduce((t, a) => t + zlib.gzipSync(fs.readFileSync(path.join(DIST, a)), { level: 9 }).length, 0);
  return { 'JS do início (gzip, bytes)': soma(/\.js$/), 'CSS do início (gzip, bytes)': soma(/\.css$/), 'arquivos do início': arquivos.length };
}

/** O dist e a API na mesma porta, como na produção. */
function servir(portaApi) {
  const servidor = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname.startsWith('/api')) {
      const up = http.request({ host: '127.0.0.1', port: portaApi, path: req.url, method: req.method, headers: req.headers }, (r) => (res.writeHead(r.statusCode, r.headers), r.pipe(res)));
      up.on('error', () => res.destroy());
      return void req.pipe(up);
    }
    const pedido = path.join(DIST, path.normalize(pathname));
    const arquivo = fs.existsSync(pedido) && fs.statSync(pedido).isFile() ? pedido : path.join(DIST, 'index.html');
    const tipo = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(arquivo)];
    res.writeHead(200, tipo ? { 'content-type': tipo } : {});
    fs.createReadStream(arquivo).pipe(res);
  });
  return new Promise((ok) => servidor.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${servidor.address().port}/`, fechar: () => (servidor.closeAllConnections(), servidor.close()) })));
}

async function pedidosPorTela() {
  const { chromium } = require('playwright');
  const temas = require('../tests/e2e/temas.cjs');
  const s = await temas.montar();
  const site = await servir(new URL(s.api).port);
  const navegador = await chromium.launch();
  const telas = [
    ['Hoje', temas.LIA, '#/', '.hoje-arranjo'],
    ['Fila', temas.LIA, '#/designer', '.fila-vazia'],
    ['Produções', temas.LIA, '#/designer/producoes', '.prod-card'],
    ['Pauta', temas.BRUNO, '#/pauta', '.pauta-item'],
    ['Folha de escrita', temas.RITA, `#/roteiros/${temas.ROTEIRO}`, '.texto-escrita'],
  ];
  const conta = {};
  try {
    for (const [nome, email, hash, pronta] of telas) {
      const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
      await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: site.url }]);
      const p = await ctx.newPage();
      const pedidos = [];
      p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) pedidos.push(`${r.method()} ${u.pathname}`); });
      await p.goto(site.url + hash);
      await p.locator(pronta).first().waitFor({ timeout: 60_000 });
      for (let antes = -1; antes !== pedidos.length; ) (antes = pedidos.length), await p.waitForTimeout(2000);
      conta[`pedidos à API: ${nome}`] = pedidos.length;
      if (process.env.DETALHE) console.log(nome, pedidos);
      await ctx.close();
    }
  } finally {
    await navegador.close();
    site.fechar();
    await s.descer();
  }
  return conta;
}

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('sem o dist/: rode `npx vite build` antes');
  const medido = { ...pesoDoInicio(), ...(process.env.TELAS ? await pedidosPorTela() : {}) };
  const tetos = fs.existsSync(TETOS) ? JSON.parse(fs.readFileSync(TETOS, 'utf8')) : {};
  if (process.env.GRAVAR) {
    for (const [nome, n] of Object.entries(medido)) tetos[nome] = /bytes/.test(nome) ? Math.ceil((n * FOLGA) / 100) * 100 : n;
    fs.writeFileSync(TETOS, `${JSON.stringify(tetos, null, 2)}\n`);
  }
  let passou = true;
  for (const [nome, n] of Object.entries(medido)) {
    const ok = n <= (tetos[nome] ?? Infinity);
    passou &&= ok;
    console.log(`${ok ? 'ok   ' : 'PIOROU'} ${nome}: ${n} (teto ${tetos[nome] ?? 'nenhum'})`);
  }
  process.exit(passou ? 0 : 1);
})().catch((e) => {
  console.error(e.message);
  process.exit(2);
});
