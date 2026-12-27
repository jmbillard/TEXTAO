// Medição do peso da build e do tempo para abrir cada tela no celular (#477): `npm run medir:telas`.
//
// 1. Monta a build de produção com o relatório de composição (ANALISAR=1, rollup-plugin-visualizer) e mede cada pedaço
//    (bruto e gzip), o que cada área ocupa no pacote principal e o que cada tela puxa para ele.
// 2. Serve essa build (nada de Vite dev) por trás de um servidor de mentira (os mesmos dados fictícios dos e2e, nada sai
//    para a rede) e abre cada tela num celular emulado (Pixel 7), com a CPU 4x mais lenta e a rede 4G simulada (9 Mbps
//    de descida, 1,5 Mbps de subida, 60 ms de latência), 3 vezes por tela, sempre com o cache vazio (um contexto novo
//    do navegador a cada rodada); vale a mediana.
// 3. Grava `docs/medicoes/telas-AAAA-MM-DD.md` com as tabelas.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run medir:telas
// Opções (variáveis): SEM_BUILD=1 (usa o dist/ que já está lá, sem o relatório novo), RODADAS=3, SO=hoje,pauta (só essas telas),
// DEPOIS=1 (o depois da divisão: grava `telas-AAAA-MM-DD-depois.md`) e ANTES=docs/medicoes/telas-….md (o relatório de antes,
// para a tabela de antes e depois por tela). #497: DETALHE=1 lista, depois do toque no card, os pedidos, as tarefas longas
// e os eventos; PERFIL=pasta grava o perfil da CPU do toque. #499: LATENCIA=ms atrasa cada leitura de rede do servidor de
// mentira (o Teable, o Postgres dele, os cadastros e o Trello), para a medida mostrar o que espera a rede.
// JORNADAS=1: em vez das telas, mede as jornadas (trocar de tela, digitar, arrastar…) com uma massa grande de dados
// (scripts/medir-jornadas.cjs). RAIZ=<worktree>: mede a versão do app de lá (o dist/ e o servidor dela) com este medidor.
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');

const RAIZ = path.resolve(process.env.RAIZ || path.join(__dirname, '..'));
const DIST = path.join(RAIZ, 'dist');
const RODADAS = Number(process.env.RODADAS || 3);
const SO = process.env.SO ? process.env.SO.split(',') : null;
const DEPOIS = !!process.env.DEPOIS;
const ANTES = process.env.ANTES ? path.resolve(RAIZ, process.env.ANTES) : null;
const REDE = { offline: false, latency: 60, downloadThroughput: (9 * 1e6) / 8, uploadThroughput: (1.5 * 1e6) / 8 };
const CPU = 4;

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run medir:telas');
  process.exit(2);
}

const kb = (n) => `${(n / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kB`;
const ms = (n) => (n == null ? '—' : `${Math.round(n).toLocaleString('pt-BR')} ms`);
const mediana = (v) => {
  const o = v.filter((x) => x != null).sort((a, b) => a - b);
  if (!o.length) return null;
  return o.length % 2 ? o[(o.length - 1) / 2] : (o[o.length / 2 - 1] + o[o.length / 2]) / 2;
};
const ESQ = /^(Pedaço|Tipo|No início\?|Área|Item|#|Tela|Medida|O que pesa nela)$/;
const tabela = (cab, linhas) => [`| ${cab.join(' | ')} |`, `|${cab.map((c) => (ESQ.test(c) ? ' --- ' : ' ---: ')).join('|')}|`, ...linhas.map((l) => `| ${l.join(' | ')} |`)].join('\n');

/* ---------------------------------------------------------------- 1. a build */

function build() {
  if (process.env.SEM_BUILD) return;
  execSync('node scripts/preparar-ocr.mjs', { cwd: RAIZ, stdio: 'inherit' });
  execSync('npx vite build', { cwd: RAIZ, stdio: 'inherit', env: { ...process.env, ANALISAR: '1' } });
}

function arquivosDoDist(pasta = DIST) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivosDoDist(path.join(pasta, e.name)) : [path.join(pasta, e.name)]));
}
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;

/** Cada arquivo do dist, com o tamanho bruto e com gzip, e o que o index.html carrega logo de cara. */
function pesoDaBuild(dist = DIST) {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const noInicio = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map((m) => m[1]));
  const lista = arquivosDoDist(dist).map((f) => {
    const rel = path.relative(dist, f).split(path.sep).join('/');
    const buf = fs.readFileSync(f);
    const texto = /\.(js|mjs|css|html|svg|json|wasm|js\.map)$/.test(rel);
    return { rel, bruto: buf.length, gzip: texto ? gz(buf) : buf.length, noInicio: noInicio.has(rel), tipo: tipoDe(rel) };
  });
  const principal = lista.find((a) => /^assets\/index-.*\.js$/.test(a.rel));
  return { lista, principal, noInicio };
}
function tipoDe(rel) {
  if (/\.(woff2?|ttf)$/.test(rel)) return 'fonte';
  if (/\.wasm$/.test(rel)) return 'wasm';
  if (/\.css$/.test(rel)) return 'css';
  if (/\.(js|mjs)$/.test(rel)) return 'js';
  return 'outro';
}

function tabelaDaBuild(peso) {
  const { lista } = peso;
  const linhas = [];
  const grandes = lista.filter((a) => a.tipo !== 'fonte' && a.bruto >= 10_000 && a.tipo !== 'outro').sort((a, b) => b.bruto - a.bruto);
  for (const a of grandes) linhas.push([`\`${a.rel}\``, a.tipo, kb(a.bruto), kb(a.gzip), a.noInicio ? 'sim' : 'não']);
  const resto = lista.filter((a) => a.tipo !== 'fonte' && a.bruto < 10_000 && a.tipo !== 'outro');
  if (resto.length) linhas.push([`${resto.length} pedaços pequenos (JS e CSS < 10 kB)`, 'js', kb(resto.reduce((s, a) => s + a.bruto, 0)), kb(resto.reduce((s, a) => s + a.gzip, 0)), `${resto.filter((a) => a.noInicio).length} deles`]);
  const fontes = lista.filter((a) => a.tipo === 'fonte');
  linhas.push([`${fontes.length} arquivos de fonte (\`.woff\`/\`.woff2\`, baixados só os que a tela usa)`, 'fonte', kb(fontes.reduce((s, a) => s + a.bruto, 0)), '(já comprimidas)', 'só o usado']);
  const outros = lista.filter((a) => a.tipo === 'outro');
  linhas.push([`${outros.length} outros (imagens, OCR em \`public/ocr\`, html…)`, 'outro', kb(outros.reduce((s, a) => s + a.bruto, 0)), kb(outros.reduce((s, a) => s + a.gzip, 0)), 'não']);
  const js = lista.filter((a) => a.tipo === 'js');
  const ini = lista.filter((a) => a.noInicio);
  linhas.push(['**Tudo que o `index.html` carrega no início** (JS e CSS)', '', `**${kb(ini.reduce((s, a) => s + a.bruto, 0))}**`, `**${kb(ini.reduce((s, a) => s + a.gzip, 0))}**`, `${ini.length} arquivos`]);
  linhas.push(['**Todo o JS da build**', '', `**${kb(js.reduce((s, a) => s + a.bruto, 0))}**`, `**${kb(js.reduce((s, a) => s + a.gzip, 0))}**`, '']);
  return tabela(['Pedaço', 'Tipo', 'Bruto', 'Gzip (nível 9)', 'No início?'], linhas);
}

/* ---------------------------------------------------------------- 1b. a composição do pacote principal */

const nomeCurto = (id) => id.replace(/^.*\/node_modules\//, 'node_modules/').replace(/^\/(src|docs|servidor)\//, '$1/');
function composicao(peso) {
  const arq = path.join(RAIZ, 'docs', 'medicoes', 'composicao', 'composicao.json');
  if (!fs.existsSync(arq)) return null;
  const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
  // #477: o pacote inicial são todos os pedaços de JS que o index.html carrega (o principal e os que ele pré-carrega)
  const iniciais = peso.lista.filter((a) => a.noInicio && a.tipo === 'js');
  const chaves = new Set(iniciais.map((a) => a.rel));
  const mods = new Map();
  for (const [uid, m] of Object.entries(d.nodeMetas)) {
    for (const [chave, pid] of Object.entries(m.moduleParts)) {
      if (!chaves.has(chave)) continue;
      const p = d.nodeParts[pid];
      mods.set(uid, { uid, id: m.id, r: p.renderedLength, g: p.gzipLength, imported: m.imported.filter((i) => !i.dynamic).map((i) => i.uid) });
    }
  }
  const somaR = [...mods.values()].reduce((s, m) => s + m.r, 0);
  const somaG = [...mods.values()].reduce((s, m) => s + m.g, 0);
  // o visualizer mede cada módulo como entrou, antes de minificar: escala para os bytes de verdade do pacote
  const eR = iniciais.reduce((t, a) => t + a.bruto, 0) / somaR;
  const eG = iniciais.reduce((t, a) => t + a.gzip, 0) / somaG;
  for (const m of mods.values()) ((m.r *= eR), (m.g *= eG));
  const area = (id) => {
    const lib = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id);
    if (lib) return 'Bibliotecas';
    if (/\/docs\/|\.md\?raw|\/servidor\/|\.json$/.test(id)) return 'Dados embutidos';
    if (/\/src\/ui\/|\/src\/App\.tsx|\/src\/tour\//.test(id)) return 'Telas e peças de UI';
    if (/\/src\//.test(id)) return 'Lógica e modelo (src/modelo, dados, editor, importar…)';
    return 'Runtime do bundler';
  };
  const porArea = {};
  for (const m of mods.values()) {
    const a = (porArea[area(m.id)] ??= { r: 0, g: 0, n: 0 });
    a.r += m.r;
    a.g += m.g;
    a.n++;
  }
  // os itens: cada módulo de src/, e cada biblioteca somada
  const itens = new Map();
  for (const m of mods.values()) {
    const lib = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(m.id);
    const nome = lib ? `biblioteca \`${lib[1]}\`` : `\`${nomeCurto(m.id)}\``;
    const i = itens.get(nome) ?? { nome, r: 0, g: 0, n: 0 };
    i.r += m.r;
    i.g += m.g;
    i.n++;
    itens.set(nome, i);
  }
  const top = [...itens.values()].sort((a, b) => b.r - a.r).slice(0, 10);
  const grafo = new Map(Object.entries(d.nodeMetas).map(([uid, m]) => [uid, m.imported.filter((i) => !i.dynamic).map((i) => i.uid)]));
  return { mods, grafo, porArea, top, eR, eG, iniciais };
}

/** O que cada tela puxa para o pacote principal: os módulos que só ela alcança (a casca e o que é de mais de uma tela ficam à parte). */
function puxadaPelasTelas(comp) {
  const { mods, grafo } = comp;
  const porId = (re) => [...mods.values()].find((m) => re.test(m.id));
  const app = porId(/\/src\/App\.tsx$/);
  if (!app) return null;
  const telas = [
    ['Hoje', /\/src\/ui\/Hoje\.tsx$/],
    ['Fila (Biblioteca)', /\/src\/ui\/Biblioteca\.tsx$/],
    ['Pauta', /\/src\/ui\/Pauta\.tsx$/],
    ['Montar a pauta', /\/src\/ui\/MontarPauta\.tsx$/],
    ['Produções (e o card aberto)', /\/src\/ui\/Producoes\.tsx$/],
    ['Campanhas', /\/src\/ui\/Campanhas\.tsx$/],
    ['Roteiros do redator', /\/src\/ui\/MeusRoteiros\.tsx$/],
    ['Folha de escrita', /\/src\/ui\/TelaDeEscrita\.tsx$/],
    ['Revisão (TelaEditor)', /\/src\/ui\/TelaEditor\.tsx$/],
    ['Comparar', /\/src\/ui\/Comparar\.tsx$/],
    ['Filmes (agenda e banco)', /\/src\/ui\/Filmes\.tsx$/],
    ['Pendências', /\/src\/ui\/Pendencias\.tsx$/],
    ['Configuração', /\/src\/ui\/Configuracao\.tsx$/],
    ['Vitrine (catálogo de peças)', /\/src\/ui\/Vitrine\.tsx$/],
    ['Tour', /\/src\/tour\/TourDaRevisao\.tsx$/],
  ]
    .map(([nome, re]) => [nome, porId(re)])
    .filter(([, m]) => m);
  const alcance = (raiz, proibidas) => {
    const vistos = new Set();
    const pilha = [raiz.uid];
    while (pilha.length) {
      const u = pilha.pop();
      if (vistos.has(u) || !grafo.has(u) || proibidas.has(u)) continue;
      vistos.add(u);
      pilha.push(...grafo.get(u));
    }
    return new Set([...vistos].filter((u) => mods.has(u)));
  };
  // a casca: o que o App alcança sem passar por uma tela (o que está sempre no pacote)
  const raizes = new Set(telas.map(([, m]) => m.uid));
  const casca = alcance(app, raizes);
  const mainTsx = porId(/\/src\/main\.tsx$/);
  if (mainTsx) for (const u of alcance(mainTsx, raizes)) casca.add(u);
  const porTela = telas.map(([nome, m]) => [nome, alcance(m, new Set())]);
  const contagem = new Map();
  for (const [, s] of porTela) for (const u of s) contagem.set(u, (contagem.get(u) ?? 0) + 1);
  const soma = (s, f = () => true) => [...s].filter((u) => f(u)).reduce((t, u) => ({ r: t.r + mods.get(u).r, g: t.g + mods.get(u).g, n: t.n + 1 }), { r: 0, g: 0, n: 0 });
  const linhas = porTela.map(([nome, s]) => {
    const so = [...s].filter((u) => !casca.has(u) && contagem.get(u) === 1);
    const todos = [...s].filter((u) => !casca.has(u));
    const exclusivos = soma(new Set(so));
    const maiores = [...itensPorLib(so.map((u) => mods.get(u)))].slice(0, 3);
    return { nome, exclusivo: exclusivos, comPartilhado: soma(new Set(todos)), maiores };
  });
  const divididos = [...mods.keys()].filter((u) => !casca.has(u) && (contagem.get(u) ?? 0) > 1);
  const orfaos = [...mods.keys()].filter((u) => !casca.has(u) && !contagem.get(u));
  return { linhas, casca: soma(casca), compartilhado: soma(new Set(divididos)), orfaos: soma(new Set(orfaos)), total: soma(new Set(mods.keys())) };
}
function itensPorLib(ms) {
  const m = new Map();
  for (const x of ms) {
    const lib = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(x.id);
    const nome = lib ? lib[1] : nomeCurto(x.id).replace(/^src\//, '');
    m.set(nome, (m.get(nome) ?? 0) + x.r);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([n, r]) => `${n} (${kb(r)})`);
}

function textoDaComposicao(peso, comp, puxada) {
  if (!comp) return '_O relatório de composição não foi gerado (rode sem `SEM_BUILD`)._\n';
  const p = { rel: comp.iniciais.length > 1 ? `${comp.iniciais.length} pedaços de JS do início (o \`${peso.principal.rel}\` e os que ele pré-carrega)` : `\`${peso.principal.rel}\``, bruto: comp.iniciais.reduce((t, a) => t + a.bruto, 0), gzip: comp.iniciais.reduce((t, a) => t + a.gzip, 0) };
  const tot = comp.mods.size;
  const areas = Object.entries(comp.porArea).sort((a, b) => b[1].r - a[1].r);
  const fontes = peso.lista.filter((a) => a.tipo === 'fonte');
  const wasm = peso.lista.filter((a) => a.tipo === 'wasm');
  let t = `Pacote inicial: ${p.rel}, ${kb(p.bruto)} bruto, ${kb(p.gzip)} gzip, ${tot} módulos. Os tamanhos por módulo são os do rollup-plugin-visualizer, reescalados para os bytes reais do pacote minificado (estimativa).\n\n`;
  t += tabela(['Área', 'Módulos', 'Bruto (estimado)', 'Gzip (estimado)', '% do pacote'], areas.map(([a, v]) => [a, String(v.n), kb(v.r), kb(v.g), `${((v.r / p.bruto) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`]));
  t += `\n\nFora do pacote principal (arquivos próprios): ${fontes.length} fontes (${kb(fontes.reduce((s, a) => s + a.bruto, 0))}, o navegador baixa só as que o CSS usa na tela) e ${wasm.length} wasm (${wasm.map((a) => `\`${a.rel}\` ${kb(a.bruto)}`).join(', ') || 'nenhum'}), mais o CSS do início, de ${kb(peso.lista.filter((a) => a.noInicio && a.tipo === 'css').reduce((s, a) => s + a.bruto, 0))}.\n\n`;
  t += '### Os 10 maiores itens do pacote inicial\n\n';
  t += tabela(['#', 'Item', 'Módulos', 'Bruto (estimado)', 'Gzip (estimado)'], comp.top.map((i, k) => [String(k + 1), i.nome, String(i.n), kb(i.r), kb(i.g)]));
  if (puxada) {
    t += '\n\n### O que cada tela puxa para o pacote inicial\n\n';
    t += `A casca (o que o \`main.tsx\` e o \`App.tsx\` alcançam sem passar por uma tela) pesa ${kb(puxada.casca.r)} bruto e vai sempre. "Só dela" são os módulos que só aquela tela alcança (sairiam do pacote inicial se ela fosse sob demanda); "com o partilhado" soma o que ela divide com outras telas. As telas se somam acima de 100% porque dividem módulos.\n\n`;
    t += tabela(
      ['Tela', 'Só dela (bruto)', 'Só dela (gzip)', 'Com o partilhado (bruto)', 'O que pesa nela'],
      puxada.linhas.map((l) => [l.nome, kb(l.exclusivo.r), kb(l.exclusivo.g), kb(l.comPartilhado.r), l.maiores.join(', ') || '—']),
    );
    t += `\n\nCasca: ${kb(puxada.casca.r)} bruto / ${kb(puxada.casca.g)} gzip. Compartilhado entre 2 ou mais telas: ${kb(puxada.compartilhado.r)} bruto / ${kb(puxada.compartilhado.g)} gzip. Alcançado só por módulos fora da lista de telas acima: ${kb(puxada.orfaos.r)} bruto.\n`;
  }
  return t;
}

/* ---------------------------------------------------------------- 2. o servidor da build de produção */

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.gz': 'application/gzip', '.map': 'application/json' };
const COMPRIMIVEL = /\.(html|js|mjs|css|svg|json|wasm)$/;

/** Serve o dist (gzip como a produção, fallback do SPA) e repassa /api (e o WebSocket) para o servidor de mentira. */
function servirADist(portaApi, { comprimirApi = false, dist = DIST } = {}) {
  const cache = new Map();
  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api')) {
      const up = http.request({ host: '127.0.0.1', port: portaApi, path: req.url, method: req.method, headers: req.headers }, (r) => {
        const { 'content-length': _tamanho, ...cabecalhos } = r.headers;
        const comprime = comprimirApi && !r.headers['content-encoding'] && /^application\/json/.test(r.headers['content-type'] ?? '') && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
        res.writeHead(r.statusCode, comprime ? { ...cabecalhos, 'content-encoding': 'gzip' } : r.headers);
        (comprime ? r.pipe(zlib.createGzip()) : r).pipe(res);
      });
      up.on('error', () => (res.writeHead(502), res.end()));
      return req.pipe(up);
    }
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    let arq = path.join(dist, rel);
    if (!arq.startsWith(dist) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) arq = path.join(dist, 'index.html');
    const ext = path.extname(arq);
    const aceita = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && COMPRIMIVEL.test(arq);
    const chave = `${arq}|${aceita}`;
    if (!cache.has(chave)) {
      const buf = fs.readFileSync(arq);
      cache.set(chave, aceita ? zlib.gzipSync(buf, { level: 6 }) : buf);
    }
    const corpo = cache.get(chave);
    res.writeHead(200, { 'content-type': TIPOS[ext] ?? 'application/octet-stream', 'content-length': corpo.length, ...(aceita ? { 'content-encoding': 'gzip' } : {}), 'cache-control': arq.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(corpo);
  });
  servidor.on('upgrade', (req, socket, head) => {
    const up = net.connect(portaApi, '127.0.0.1', () => {
      up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
      if (head?.length) up.write(head);
      socket.pipe(up).pipe(socket);
    });
    up.on('error', () => socket.destroy());
    socket.on('error', () => up.destroy());
  });
  return new Promise((ok) => servidor.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${servidor.address().port}/`, fechar: () => new Promise((f) => (servidor.closeAllConnections?.(), servidor.close(f))) })));
}

/* ---------------------------------------------------------------- 2b. os dados fictícios das telas */

const portaDe = (api) => Number(new URL(api).port);

async function montarPrincipal() {
  const temas = require(path.join(RAIZ, 'tests', 'e2e', 'temas.cjs'));
  // #499: LATENCIA=ms atrasa cada leitura de rede do servidor de mentira (o Teable, o Postgres dele, os cadastros, o Trello)
  const s = await temas.montar({ latenciaMs: Number(process.env.LATENCIA) || 0 });
  return { s, temas };
}

/** O banco de filmes: o mesmo Postgres falso do e2e do banco, com poucos filmes (nomes inventados). */
async function montarFilmes() {
  const { subir } = require(path.join(RAIZ, 'tests', 'e2e', 'tour.e2e.cjs'));
  const { mkdtempSync } = fs;
  const { tmpdir } = require('node:os');
  const { criarFilmes } = await import(path.join(RAIZ, 'servidor', 'filmes.mjs'));
  const { teableFalso } = await import(path.join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const PG = { TEABLE_PG_URL: 'postgres://teste', TEABLE_PG_ESQUEMA: 'bse_teste', TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'token-falso' };
  const ENV = { N8N_FILMES_LER: 'http://n8n.falso/webhook/ler-pagina', FILMES_INTERVALO_MS: '0', ...PG };
  const pasta = mkdtempSync(path.join(tmpdir(), 'promeiro-medir-filmes-'));
  const nomeDePasta = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const letras = 'ACFMOS'.split('');
  const filmes = Array.from({ length: 60 }, (_, i) => {
    const titulo = `${letras[i % letras.length]}${['bismo', 'ntiga', 'oz', 'ar', 'nda', 'ombra', 'strela', 'ntes'][i % 8]} Fictício ${i + 1}`;
    return { id: `recMedir${String(i).padStart(3, '0')}`, fields: { titulo, ano_de_producao: 1990 + (i % 30), nome_da_pasta: nomeDePasta(titulo), projeto_win: `X:\\EXEMPLO\\FILMES\\TITULOS\\_${letras[i % letras.length]}_\\${nomeDePasta(titulo)}`, projeto_mac: '', output_win: '', output_mac: '', poster: null } };
  });
  const teable = teableFalso({ filmes: 'filmes_teste', exibicoes: 'exibicoes_teste' }, { base: 'bse_teste', registros: { filmes, exibicoes: [] } });
  const buscar = async (url, init) => (String(url).startsWith(PG.TEABLE_URL) ? teable(url, init) : Promise.reject(new Error(`sem rede: ${url}`)));
  const s = await subir({ env: ENV, trello: { viva: true, env: ENV, consultar: teable.consultar, buscar }, teable, pg: teable.abrirPg, filmes: (env, deps) => criarFilmes(env, { ...deps, pasta, consultar: teable.consultar }) });
  return s;
}

/* ---------------------------------------------------------------- 2c. a medição de cada tela */

const PIXEL = devices['Pixel 7'];

/**
 * Uma rodada: contexto novo (cache vazio), celular emulado, CPU 4x, rede 4G. Devolve o FCP, o tempo até o seletor
 * aparecer (desde o início da navegação) e os bytes de JS baixados até um pouco depois dele.
 */
async function rodar(navegador, base, tela) {
  const ctx = await navegador.newContext({ ...PIXEL, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light', serviceWorkers: 'block', extraHTTPHeaders: { 'cf-access-authenticated-user-email': tela.email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(tela.email), url: base }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: { programas: [], redatores: [], editores: [], pauta: [] } }));
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await cdp.send('Network.emulateNetworkConditions', REDE);
  const reqs = new Map();
  cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, mime: e.response.mimeType, tipo: e.type, dec: 0, enc: 0 }));
  cdp.on('Network.dataReceived', (e) => reqs.has(e.requestId) && (reqs.get(e.requestId).dec += e.dataLength));
  cdp.on('Network.loadingFinished', (e) => reqs.has(e.requestId) && (reqs.get(e.requestId).enc = e.encodedDataLength));
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  const marcar = (nome, sel) =>
    `(() => { const sel = ${JSON.stringify(sel)}; const ok = () => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      window.__marcas = window.__marcas || {}; const ver = () => { if (window.__marcas[${JSON.stringify(nome)}] == null && ok()) { if (!window.__esperando${nome}) { window.__esperando${nome} = true; requestAnimationFrame(() => requestAnimationFrame(() => (window.__marcas[${JSON.stringify(nome)}] = performance.now()))); } return true; } return window.__marcas[${JSON.stringify(nome)}] != null; };
      const iniciar = () => { if (ver()) return; new MutationObserver((_, o) => ver() && o.disconnect()).observe(document, { childList: true, subtree: true, attributes: true }); }; if (document.documentElement) iniciar(); else document.addEventListener('readystatechange', iniciar, { once: true }); })();`;
  await p.addInitScript(marcar('pronto', tela.seletor));
  await p.goto(base + tela.hash, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__marcas?.pronto != null, null, { timeout: 120_000, polling: 50 });
  // #477: o JS que já tinha chegado quando o conteúdo apareceu (o pacote da tela); depois disso vem o que se adianta no ócio
  const ehJs = (r) => /\.m?js(\?|$)/.test(r.url) || /javascript/.test(r.mime);
  const jsNoConteudo = [...reqs.values()].filter((r) => ehJs(r) && r.enc > 0).reduce((t, r) => t + r.enc, 0);
  let abriu = null;
  let inteiro = null;
  let detalhe = null;
  if (tela.depois) {
    await p.evaluate(marcar('abriu', tela.depois.seletor));
    // #497: o card inteiro (as artes lidas, sem o "Lendo…"), à parte do primeiro desenho do painel
    if (tela.depois.inteiro) await p.evaluate(marcar('inteiro', tela.depois.inteiro));
    // #497: o detalhe depois do toque: os pedidos (código e servidor) e as tarefas longas do navegador
    await p.evaluate(() => {
      window.__longas = [];
      try {
        new PerformanceObserver((l) => window.__longas.push(...l.getEntries().map((e) => ({ inicio: e.startTime, dura: e.duration })))).observe({ type: 'longtask' });
      } catch {}
      window.__eventos = [];
      try {
        new PerformanceObserver((l) => window.__eventos.push(...l.getEntries().filter((e) => /pointer|click|mouse/.test(e.name)).map((e) => ({ nome: e.name, inicio: e.startTime, processa: e.processingStart, fim: e.processingEnd })))).observe({ type: 'event', durationThreshold: 16 });
      } catch {}
    });
    // o relógio começa quando o dedo desce (o pointerdown na página), não quando o Playwright começa a mexer
    await p.evaluate(() => {
      window.__toque = null;
      addEventListener('pointerdown', (e) => window.__toque ?? (window.__toque = e.timeStamp), { capture: true, once: true });
    });
    const antes = await p.evaluate(() => performance.now());
    if (process.env.PERFIL) await cdp.send('Profiler.enable'), await cdp.send('Profiler.setSamplingInterval', { interval: 200 }), await cdp.send('Profiler.start');
    await tela.depois.acao(p);
    const t0 = await p.evaluate((antes) => window.__toque ?? antes, antes);
    await p.waitForFunction(() => window.__marcas?.abriu != null, null, { timeout: 60_000, polling: 50 });
    abriu = (await p.evaluate(() => window.__marcas.abriu)) - t0;
    if (tela.depois.inteiro) {
      await p.waitForFunction(() => window.__marcas?.inteiro != null, null, { timeout: 60_000, polling: 50 });
      inteiro = (await p.evaluate(() => window.__marcas.inteiro)) - t0;
    }
    if (process.env.PERFIL) {
      // PERFIL=pasta: o perfil da CPU do toque até o card inteiro (abre no DevTools, aba Performance)
      const { profile } = await cdp.send('Profiler.stop');
      fs.mkdirSync(process.env.PERFIL, { recursive: true });
      fs.writeFileSync(path.join(process.env.PERFIL, `card-${Date.now()}.cpuprofile`), JSON.stringify(profile));
    }
    await p.waitForTimeout(1500);
    detalhe = await p.evaluate((t0) => ({
      pedidos: performance
        .getEntriesByType('resource')
        .filter((e) => e.startTime >= t0 - 5)
        .map((e) => ({ url: e.name.replace(/^https?:\/\/[^/]+/, ''), inicio: e.startTime - t0, fim: e.responseEnd - t0, espera: e.responseStart - e.requestStart, bytes: e.encodedBodySize })),
      longas: window.__longas.filter((l) => l.inicio >= t0 - 5).map((l) => ({ inicio: l.inicio - t0, dura: l.dura })),
      eventos: window.__eventos.map((e) => ({ nome: e.nome, inicio: e.inicio - t0, processa: e.processa - t0, fim: e.fim - t0 })),
    }), t0);
  }
  const pronto = await p.evaluate(() => window.__marcas.pronto);
  const final = tela.depois ? await p.evaluate(() => window.__marcas.abriu) : pronto;
  // um respiro para o que o React puxa logo depois de pintar (modulepreload, chunks sob demanda)
  await p.waitForTimeout(2500);
  const fcp = await p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null);
  const js = [...reqs.values()].filter(ehJs);
  const res = { jsNoConteudo, fcp, pronto: tela.depois ? final : pronto, prontoAntes: tela.depois ? pronto : null, abriu, inteiro, detalhe, jsEnc: js.reduce((s, r) => s + r.enc, 0), jsDec: js.reduce((s, r) => s + r.dec, 0), nJs: js.length, erros };
  await ctx.close();
  return res;
}

async function medirTela(navegador, base, tela) {
  const rodadas = [];
  for (let i = 0; i < RODADAS; i++) {
    const r = await rodar(navegador, base, tela);
    rodadas.push(r);
    console.log(`  ${tela.nome} #${i + 1}: FCP ${ms(r.fcp)}, pronto ${ms(r.pronto)}${r.abriu != null ? `, toque até o painel ${ms(r.abriu)}` : ''}${r.inteiro != null ? `, até o card inteiro ${ms(r.inteiro)}` : ''}, JS ${kb(r.jsEnc)} (${r.nJs} arquivos)`);
    if (process.env.DETALHE && r.detalhe) {
      for (const d of r.detalhe.pedidos) console.log(`      pedido ${ms(d.inicio)} → ${ms(d.fim)} (espera do servidor ${ms(d.espera)}, ${kb(d.bytes)}) ${d.url}`);
      for (const l of r.detalhe.longas) console.log(`      tarefa longa em ${ms(l.inicio)}: ${ms(l.dura)}`);
      for (const e of r.detalhe.eventos) console.log(`      evento ${e.nome} em ${ms(e.inicio)}, tratado de ${ms(e.processa)} a ${ms(e.fim)}`);
    }
  }
  const m = (k) => mediana(rodadas.map((r) => r[k]));
  return { ...tela, fcp: m('fcp'), pronto: m('pronto'), prontoAntes: m('prontoAntes'), abriu: m('abriu'), inteiro: m('inteiro'), jsEnc: m('jsEnc'), jsDec: m('jsDec'), jsNoConteudo: m('jsNoConteudo'), nJs: m('nJs'), erros: rodadas.flatMap((r) => r.erros), rodadas };
}

/** #497: o toque de verdade, com o dedo (um toque na tela, sem mouse por cima antes) um instante na tela (80 ms entre
    descer e subir); o relógio conta desde que o dedo desce. */
async function tocar(p, alvo) {
  await alvo.scrollIntoViewIfNeeded();
  const c = await alvo.boundingBox();
  const ponto = { x: Math.round(c.x + c.width / 2), y: Math.round(c.y + c.height / 2) };
  const cdp = await p.context().newCDPSession(p);
  await p.waitForTimeout(300);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto] });
  await p.waitForTimeout(80);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/* ---------------------------------------------------------------- 3. o relatório */

/** A tabela de antes e depois por tela: as linhas da tabela "As telas no celular" do relatório de antes, ao lado das de agora. */
function antesEDepois(textoAntes, resultados, peso) {
  const linhas = new Map();
  const secao = textoAntes.split('## As telas no celular')[1] ?? '';
  for (const l of secao.split('\n')) {
    const c = l.split('|').map((x) => x.trim());
    if (c.length >= 7 && /ms$/.test(c[2] ?? '')) linhas.set(c[1], { fcp: c[2], pronto: c[3], js: c[4] });
  }
  const ini = /\*\*Tudo que o `index.html` carrega no início\*\*[^|]*\|[^|]*\|\s*\*\*([^*]+)\*\*\s*\|\s*\*\*([^*]+)\*\*/.exec(textoAntes);
  const agoraIni = peso.lista.filter((a) => a.noInicio);
  const jsIni = (l) => l.filter((a) => a.tipo === 'js').reduce((t, a) => t + a.gzip, 0);
  let t = '## Antes e depois\n\n';
  t += `O pacote inicial (o que o \`index.html\` carrega, JS e CSS, gzip): ${ini ? ini[2] : '?'} antes, ${kb(agoraIni.reduce((s, a) => s + a.gzip, 0))} agora (só o JS: ${kb(jsIni(agoraIni))}).\n\n`;
  t += tabela(
    ['Tela', 'FCP antes', 'FCP depois', 'Conteúdo antes', 'Conteúdo depois', 'JS antes (gzip)', 'JS até o conteúdo depois', 'JS baixado depois'],
    resultados.map((r) => {
      const a = linhas.get(r.nome) ?? {};
      return [r.nome, a.fcp ?? '—', ms(r.fcp), a.pronto ?? '—', ms(r.pronto), a.js ?? '—', kb(r.jsNoConteudo), kb(r.jsEnc)];
    }),
  );
  return t;
}

function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const git = (c, cwd = RAIZ) => {
  try {
    return execSync(`git ${c}`, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '?';
  }
};

(async () => {
  build();
  if (process.env.JORNADAS) {
    const versoes = [RAIZ, process.env.COMPARAR].filter(Boolean).map((raiz) => path.resolve(raiz));
    await require('./medir-jornadas.cjs').medirJornadas({ versoes, chromium, devices, servirADist, pesoDaBuild, mediana, tabela, ms, kb, git });
    process.exit(0);
  }
  const peso = pesoDaBuild();
  assert.ok(peso.principal, 'o pacote principal (assets/index-*.js) não está no dist');
  const comp = composicao(peso);
  const puxada = comp && puxadaPelasTelas(comp);

  const { s, temas } = await montarPrincipal();
  const { LIA, BRUNO, RITA, ROTEIRO } = temas;
  const filmes = await montarFilmes();
  const serv = await servirADist(portaDe(s.api));
  const servFilmes = await servirADist(portaDe(filmes.api));
  const navegador = await chromium.launch();
  const telas = [
    { id: 'hoje', nome: 'Hoje', base: serv.url, email: LIA, hash: '#/', seletor: '.hoje-arranjo', seletorTexto: '`.hoje-arranjo` (os grupos do Hoje)' },
    { id: 'fila', nome: 'Fila', base: serv.url, email: LIA, hash: '#/designer', seletor: '.fila-vazia', seletorTexto: '`.fila-vazia` (o convite da fila; nos dados fictícios a fila está vazia, então mede o carregamento da tela, não uma fila cheia)' },
    { id: 'pauta', nome: 'Pauta', base: serv.url, email: BRUNO, hash: '#/pauta', seletor: '.pauta-item', seletorTexto: '`.pauta-item` (o primeiro item da pauta do dia)' },
    { id: 'producoes', nome: 'Produções', base: serv.url, email: LIA, hash: '#/designer/producoes', seletor: '.prod-card', seletorTexto: '`.prod-card` (o primeiro cartão do quadro)' },
    {
      id: 'card',
      nome: 'Card aberto',
      base: serv.url,
      email: LIA,
      hash: '#/designer/producoes',
      seletor: '.prod-card',
      depois: { seletor: 'section.card-aberto', inteiro: 'section.card-aberto .pa-arte:not(.pa-lendo-linhas .pa-arte)', acao: (p) => tocar(p, p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: 'Festa na Praça' }) }).first().locator('.prod-claquete').first()) },
      seletorTexto: '`section.card-aberto` (o painel do card), depois de abrir as Produções e tocar no card',
    },
    { id: 'folha', nome: 'Folha de escrita', base: serv.url, email: RITA, hash: `#/roteiros/${ROTEIRO}`, seletor: '.texto-escrita', seletorTexto: '`.texto-escrita` (o texto editável da folha)' },
    {
      id: 'filmes',
      nome: 'Banco de filmes',
      base: servFilmes.url,
      email: 'bia.acervo@exemplo.com',
      hash: '#/filmes',
      seletor: '.banco-pasta',
      seletorTexto: '`.banco-pasta` (a primeira pasta do banco), depois de abrir a agenda dos Filmes e tocar na aba "banco"',
    },
  ].filter((t) => !SO || SO.includes(t.id));

  // o banco de filmes abre na agenda: a medição abre a agenda e troca para a aba "banco"
  let resultados = [];
  try {
    for (const t of telas) {
      if (t.id === 'filmes') t.depois = { seletor: '.banco-pasta', acao: (p) => p.getByRole('tab', { name: 'banco' }).click() }, (t.seletor = '.agenda-filmes');
      resultados.push(await medirTela(navegador, t.base, t));
    }
  } finally {
    await navegador.close();
    await serv.fechar();
    await servFilmes.fechar();
    await s.descer();
    await filmes.descer();
  }

  const data = hoje();
  let md = `# Medição de peso e de abertura das telas (${data})\n\n`;
  md += `Ticket #477, ${DEPOIS ? 'o depois da divisão por tela (cada tela fora do Hoje, da Fila, das Produções e da Pauta carrega sob demanda)' : 'o antes da divisão por tela'}. Commit medido: \`${git('rev-parse --short HEAD')}\` (${git('rev-parse --abbrev-ref HEAD')}). Gerado por \`npm run medir:telas\`.\n\n`;
  md += '## A build\n\n' + tabelaDaBuild(peso) + '\n\n';
  md += '## O pacote inicial por dentro\n\n' + textoDaComposicao(peso, comp, puxada) + '\n\n';
  md += '## As telas no celular\n\n';
  md += `Build de produção servida por um servidor próprio (gzip como na produção), com os dados fictícios dos e2e. Celular emulado: Pixel 7 (${PIXEL.viewport.width}x${PIXEL.viewport.height}, toque), CPU ${CPU}x mais lenta (\`Emulation.setCPUThrottlingRate\`), rede 4G simulada (\`Network.emulateNetworkConditions\`: 9 Mbps de descida, 1,5 Mbps de subida, 60 ms de latência). ${RODADAS} rodadas por tela, cada uma num contexto novo (cache vazio); a tabela traz a mediana. Tempos contados desde o início da navegação.\n\n`;
  md += tabela(
    ['Tela', 'FCP', 'Até o conteúdo', 'JS até o conteúdo (gzip)', 'JS baixado (gzip)', 'JS descomprimido', 'Arquivos JS'],
    resultados.map((r) => [r.nome, ms(r.fcp), ms(r.pronto), kb(r.jsNoConteudo), kb(r.jsEnc), kb(r.jsDec), String(r.nJs)]),
  );
  md += '\n\n"JS até o conteúdo" é o que já tinha chegado quando o conteúdo apareceu; "JS baixado" soma o que chega até 2,5 s depois (com as telas que se adiantam no ócio do navegador).';
  if (ANTES && fs.existsSync(ANTES)) md += '\n\n' + antesEDepois(fs.readFileSync(ANTES, 'utf8'), resultados, peso);
  md += '\n\nO "conteúdo" de cada tela, o seletor que se espera visível (com tamanho maior que zero):\n\n';
  md += resultados.map((r) => `- **${r.nome}**: ${r.seletorTexto}.${r.id === 'card' ? ` O cartão do quadro aparece em ${ms(r.prontoAntes)}; abrir o card depois leva ${ms(r.abriu)} do toque (o dedo descendo) até o painel${r.inteiro != null ? ` e ${ms(r.inteiro)} até o card inteiro (as artes lidas)` : ''}.` : ''}${r.id === 'filmes' ? ` A agenda aparece em ${ms(r.prontoAntes)}; trocar para o banco leva ${ms(r.abriu)}.` : ''}`).join('\n');
  md += '\n\n### Rodadas (para ver a variação)\n\n';
  md += tabela(['Tela', 'FCP', 'Conteúdo', 'JS gzip'], resultados.map((r) => [r.nome, r.rodadas.map((x) => Math.round(x.fcp)).join(' / ') + ' ms', r.rodadas.map((x) => Math.round(x.pronto)).join(' / ') + ' ms', r.rodadas.map((x) => kb(x.jsEnc)).join(' / ')]));
  md += '\n';
  const comErro = resultados.filter((r) => r.erros.length);
  if (comErro.length) md += `\nErros de página: ${comErro.map((r) => `${r.nome}: ${[...new Set(r.erros)].join('; ')}`).join(' | ')}\n`;
  const saida = path.join(RAIZ, 'docs', 'medicoes', `telas-${data}${DEPOIS ? '-depois' : ''}.md`);
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, md);
  console.log(`\nGravado em ${path.relative(RAIZ, saida)}`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
