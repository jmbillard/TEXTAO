// O servidor de mentira cheio: o mesmo criarApp do worktree pedido, com o Teable falso com uma massa grande, sem Vite.
// Como módulo: const s = await require('…/cheio.cjs').montar({ RAIZ, latenciaMs, porta, estaticos });  s = { url, api, db, app, descer, idDoRoteiro, ... }
// Pela linha de comando: node cheio.cjs <worktree> [porta]   (serve também o dist/ do worktree, se houver)
const { createServer } = require('node:http');
const { mkdtempSync, rmSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const zlib = require('node:zlib');
const LIA = 'lia.moraes@exemplo.com', BRUNO = 'bruno.teixeira@exemplo.com', RITA = 'rita.sousa@exemplo.com', CHEFE = 'chefe.ficticia@exemplo.com';
const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

/* Um PNG de 300 × 450 com ruído (uns 60 kB), para o pôster pesar como uma imagem. */
function posterDeMentira() {
  const [L, A] = [300, 450]; const linhas = Buffer.alloc((L * 3 + 1) * A); let x = 7;
  for (let y = 0; y < A; y++) for (let c = 0; c < L * 3; c++) { x = (x * 1103515245 + 12345) & 0x7fffffff; linhas[y * (L * 3 + 1) + 1 + c] = ((y >> 1) + (c >> 3) + ((x >> 16) & 1)) & 255; }
  const tabela = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = tabela[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parte = (t, d) => { const n = Buffer.alloc(4); n.writeUInt32BE(d.length); const corpo = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(corpo)); return Buffer.concat([n, corpo, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(L, 0); ihdr.writeUInt32BE(A, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parte('IHDR', ihdr), parte('IDAT', zlib.deflateSync(linhas)), parte('IEND', Buffer.alloc(0))]);
}

/* O Postgres de mentira do repositório devolve a tabela inteira, sem olhar o WHERE nem as colunas. Com a massa grande isso
   distorce a conta: aqui valem os filtros que o PROMeiro usa e só as colunas pedidas. O filtro que não for reconhecido
   passa e fica em `semFiltro`, para conferir. */
function postgresDeMentira(registros, nomes, estado, semFiltro) {
  const val = (v) => { if (typeof v === 'string' && /^[[{]/.test(v)) try { return JSON.parse(v); } catch {} return v; };
  const dia = (v) => (v ? new Date(Date.parse(v) - 10_800_000).toISOString().slice(0, 10) : '');
  const doPg = Object.fromEntries(Object.entries(nomes).map(([n, pg]) => [pg, n]));
  const c = (l, campo) => (campo === '__id' ? l.id : campo === '__last_modified_time' ? l.lastModifiedTime : l.fields[campo]);
  return (sql, params = []) => {
    estado.consultas.push(sql);
    let linhas = registros[doPg[/FROM\s+"[^"]+"\."([^"]+)"/i.exec(sql)?.[1]]] ?? [];
    const onde = /\bWHERE\b([\s\S]*?)(?=\bORDER BY\b|\bLIMIT\b|$)/i.exec(sql)?.[1] ?? '';
    const p = (n) => params[Number(n) - 1]; let resto = onde;
    const regra = (re, f) => { const m = re.exec(resto); if (m) { linhas = linhas.filter(f(m)); resto = resto.replace(m[0], ''); } };
    regra(/(?:\w\.)?"data"\s*>=\s*\$1::timestamptz\s+AND\s+(?:\w\.)?"data"\s*<\s*\$2::timestamptz/i, () => { const [de, ate] = [Date.parse(params[0]), Date.parse(params[1])]; return (l) => { const d = Date.parse(l.fields.data); return d >= de && d < ate; }; });
    regra(/(?:\w\.)?"__last_modified_time"\s*>=\s*\$1(?:::timestamptz)?/i, () => { const de = Date.parse(params[0]); return (l) => !l.lastModifiedTime || Date.parse(l.lastModifiedTime) >= de; });
    regra(/(?:\w\.)?"(\w+)"::jsonb->>'id' = ANY\(\$(\d)(?:::\w+\[\])?\)/i, (m) => { const s = new Set(p(m[2])); return (l) => s.has(val(c(l, m[1]))?.id); });
    regra(/(?:\w\.)?"(\w+)"::jsonb->>'id' = \$(\d)/i, (m) => (l) => val(c(l, m[1]))?.id === p(m[2]));
    regra(/(?:\w\.)?"(\w+)" = ANY\(\$(\d)(?:::\w+\[\])?\)/i, (m) => { const s = new Set(p(m[2])); return (l) => s.has(c(l, m[1])); });
    regra(/LOWER\("(\w+)"\) = LOWER\(\$(\d)\)/i, (m) => (l) => String(c(l, m[1]) ?? '').toLowerCase() === String(p(m[2])).toLowerCase());
    regra(/\("(\w+)" AT TIME ZONE 'America\/Sao_Paulo'\)::date BETWEEN \$(\d)::date AND \$(\d)::date/i, (m) => (l) => { const d = dia(c(l, m[1])); return d >= p(m[2]) && d <= p(m[3]); });
    regra(/\("(\w+)" AT TIME ZONE 'America\/Sao_Paulo'\)::date = ANY\(\$(\d)::date\[\]\)/i, (m) => (l) => p(m[2]).includes(dia(c(l, m[1]))));
    regra(/"(\w+)" >= now\(\) - \(\$(\d) \|\| ' days'\)::interval/i, (m) => { const de = Date.now() - Number(p(m[2])) * 86_400_000; return (l) => Date.parse(c(l, m[1])) >= de; });
    regra(/(?:\w\.)?"(\w+)" = \$(\d)/i, (m) => (l) => c(l, m[1]) === p(m[2]));
    regra(/"acervo" = 'do filme' OR "atracao" ILIKE 'sess_o da tarde'/i, () => (l) => c(l, 'acervo') === 'do filme');
    resto = resto.replace(/\bAND\b|"\w+" IS NOT NULL|"\w+" <> ''|\s/gi, '');
    if (resto) { const chave = sql.replace(/\s+/g, ' ').slice(0, 400); semFiltro.set(chave, (semFiltro.get(chave) ?? 0) + 1); }
    const limite = /\bLIMIT (\d+)\s*$/i.exec(sql);
    if (limite && linhas.length > Number(limite[1])) { const o = /ORDER BY (?:\w\.)?"(\w+)"( DESC)?/i.exec(sql); if (o) linhas = [...linhas].sort((a, b) => (o[2] ? -1 : 1) * String(c(a, o[1]) ?? '').localeCompare(String(c(b, o[1]) ?? ''))); linhas = linhas.slice(0, Number(limite[1])); }
    if (/^\s*SELECT count\(\*\)/i.test(sql)) return [{ n: linhas.length }];
    // só as colunas pedidas, como o Postgres (t.* e to_jsonb trazem tudo)
    const colunas = /to_jsonb|\*/.test(sql.split(/\bFROM\b/i)[0]) ? null : [...sql.split(/\bFROM\b/i)[0].matchAll(/"(\w+)"(?:\s+AS\s+"?(\w+)"?)?/gi)].map((m) => [m[1], m[2] ?? m[1]]);
    return linhas.map((l) => { if (colunas) { const o = {}; for (const [de, para] of colunas) o[para] = c(l, de) ?? null; return o; } return { __id: l.id, id: l.id, __last_modified_time: l.lastModifiedTime ?? null, ...l.fields, ...(/AS "inteira"/.test(sql) ? { inteira: { __id: l.id, ...l.fields } } : {}) }; });
  };
}

async function montar({ RAIZ, latenciaMs = 0, porta = 0, estaticos = null, log = () => {} }) {
  const marca = Date.now(); const passo = (t) => log(`[massa] ${((Date.now() - marca) / 1000).toFixed(1)} s: ${t}`);
  const de = (...p) => import(pathToFileURL(join(RAIZ, ...p)));
  const { gerar } = await import(pathToFileURL(join(__dirname, 'gerar.mjs')));
  const g = gerar({ entregues: Number(process.env.ENTREGUES) || 0 }); passo('dados gerados');
  const { TEABLE_FALSO, teableFalso } = await de('tests', 'fixtures', 'teable-falso.mjs');
  const { comTabelas } = await de('servidor', 'tabelas-do-teable.mjs');
  const { criarCadastros } = await de('servidor', 'cadastros.mjs');
  const { criarFilmes } = await de('servidor', 'filmes.mjs');
  const { criarTrello } = await de('servidor', 'trello.mjs');
  const { abrirBanco, criarApp } = await de('servidor', 'app.mjs');
  const { QUEM_CHEGA } = await de('servidor', 'papeis.mjs'); QUEM_CHEGA.papel = 'convidado';
  const nomes = Object.fromEntries(Object.keys(g.registros).map((n) => [n, `${n.toLowerCase()}_cheio`]));
  const falso = teableFalso(nomes, { registros: g.registros, campos: { ARTE_producao: [{ name: 'designer', type: 'link', ligaA: 'designers' }, { name: 'designers', type: 'formula', isComputed: true }] } });
  const espera = () => (latenciaMs ? new Promise((ok) => setTimeout(ok, latenciaMs)) : null);
  const semFiltro = new Map(); const filtrado = postgresDeMentira(g.registros, nomes, falso.estado, semFiltro);
  // quanto o Postgres de mentira gastou: o Node é um só, então descontar isto do tempo de CPU do servidor
  const falsoGastou = { ms: 0, consultas: 0 };
  const consultar = async (sql, params) => { await espera(); const t = performance.now(); const l = filtrado(sql, params); falsoGastou.ms += performance.now() - t; falsoGastou.consultas++; return l; };
  const png = posterDeMentira();
  const teable = async (u, init) => { await espera(); return new URL(u).pathname.startsWith('/api/attachments/') ? new Response(png, { headers: { 'content-type': 'image/png' } }) : falso(u, init); };
  const abrirPg = async () => ({ query: async (sql, params) => ({ rows: await consultar(sql, params) }), end: async () => {} });

  const porCard = new Map(g.registros.ARTE_producao.map((l) => [l.fields.card_ID, l])); const checklists = new Map(); let nItem = 0;
  const itensDe = (id) => { if (!checklists.has(id)) checklists.set(id, String(porCard.get(id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name, i) => ({ id: `item${++nItem}`, name, state: i % 2 ? 'incomplete' : 'complete' }))); return checklists.get(id); };
  const buscarNoTrello = async (u, init = {}) => {
    if (new URL(u).origin === 'http://teable-falso') return teable(u, init);
    await espera(); const metodo = init.method ?? 'GET'; const caminho = new URL(u).pathname;
    const c = /^\/1\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(caminho); const listas = c && [{ id: `lista-${c[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(c[1]) }];
    if (c && metodo === 'GET') return Response.json(c[2] ? listas : { id: c[1], closed: false, checklists: listas });
    if (metodo === 'GET' && /^\/1\/boards\/quadroT/.test(caminho)) return Response.json(caminho.endsWith('quadroT') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const id = (n) => `tblFalso_bseFalso_${n}`;
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...comTabelas(nomes), TEABLE_REDATORES: id('redatores'), TEABLE_KEY_REDATORES: id('KEY_redatores'), TEABLE_EDITORES: id('editores'), TEABLE_KEY_EDITORES: id('KEY_editores'), TEABLE_CADASTRO: id('atracoes'), TEABLE_ATRACOES: id('KEY_atracoes'), TEABLE_ACERVO: id('ARTES_acervo'), TEABLE_ARTE_PRODUCAO: id('ARTE_producao'), TEABLE_PAUTA: id('EDICAO_producao'), TEABLE_FILMES: id('filmes'), TEABLE_EXIBICOES: id('exibicoes'),
    TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroT', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', N8N_FILMES_LER: 'http://n8n.falso/webhook/ler', FILMES_INTERVALO_MS: '0', ...(process.env.PROMEIRO_TEMPOS ? { PROMEIRO_TEMPOS: process.env.PROMEIRO_TEMPOS } : {}) };
  // o vocabulário e outros poucos módulos usam o fetch do Node direto: o endereço do Teable falso é atendido aqui
  const fetchDeVerdade = globalThis.fetch; globalThis.fetch = (u, i) => (String(u?.url ?? u).startsWith('http://teable-falso') ? teable(String(u?.url ?? u), i) : fetchDeVerdade(u, i));
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-massa-')); process.on('exit', () => rmSync(pasta, { recursive: true, force: true })); const db = abrirBanco(join(pasta, 'roteirista.db'));
  const semRede = async (u) => { throw new Error(`a massa não sai para a rede: ${u}`); };
  const app = criarApp({ db, env, teste: true, estaticos, agendar: () => ({ unref() {} }), buscarNoTeable: teable, abrirPg, buscarNoGitHub: semRede, buscarNoTeams: semRede, buscarNoN8n: semRede, trello: (e) => criarTrello(e, { buscar: buscarNoTrello, consultar }), cadastros: criarCadastros(env, { buscar: teable }), filmes: (e, d) => criarFilmes(e, { ...d, pasta: join(pasta, 'previas'), consultar }) });
  await app.tabelasProntas; passo('tabelas ligadas');
  // o WebSocket e as imagens do navegador não levam o cabeçalho: vale o cookie `e2e-email`, como nos e2e; sem ele, a Lia
  const quem = (req) => { const c = /(?:^|;\s*)e2e-email=([^;]+)/.exec(req.headers.cookie ?? '')?.[1]; if (!req.headers['cf-access-authenticated-user-email']) req.headers['cf-access-authenticated-user-email'] = c ? decodeURIComponent(c) : LIA; };
  const servidor = createServer((req, res) => (quem(req), app(req, res)));
  servidor.on('upgrade', (req, so, cab) => (quem(req), app.upgrade(req, so, cab)));
  await new Promise((ok, erro) => servidor.once('error', erro).listen(porta, '127.0.0.1', ok));
  const api = `http://127.0.0.1:${servidor.address().port}/api`;
  const pedir = async (email, metodo, caminho, corpo) => { const x = await fetch(`${api}${caminho}`, { method: metodo, headers: h(email), ...(corpo ? { body: JSON.stringify(corpo) } : {}) }); if (!x.ok) throw new Error(`${metodo} ${caminho}: ${x.status} ${(await x.text()).slice(0, 300)}`); return x.json().catch(() => null); };
  await app.pessoasProntas;
  for (const e of [CHEFE, LIA, BRUNO, RITA]) { await pedir(e, 'GET', '/eu'); await pedir(e, 'POST', '/eu/tour', {}); }
  for (const [e, nome, papel] of [[LIA, 'Lia Moraes', 'designer'], [BRUNO, 'Bruno Teixeira', 'editor'], [RITA, 'Rita Sousa', 'redator']]) await pedir(CHEFE, 'POST', '/configuracao/pessoas', { acao: 'papel', email: e, nome, papel });
  // os tours de cada tela já vistos: o balão não entra na medida
  db.prepare('UPDATE usuarios SET tour_revisao_em = ?, tours_das_telas = ?').run(new Date().toISOString(), JSON.stringify(TOURS));
  await app.releituraPronta;
  if (!db.prepare('SELECT count(*) n FROM producoes').get().n) await pedir(CHEFE, 'POST', '/producoes/recarregar');
  passo(`${db.prepare('SELECT count(*) n FROM producoes').get().n} Produções carregadas`);

  /* os roteiros, os envios e a ligação com a Produção: direto no banco (pela rota seriam 1.450 pedidos) */
  const linhaDe = db.prepare('SELECT id FROM producoes WHERE card_id = ?'); const ligar = db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?');
  const roteiro = db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, n_artes, revisao, origem, criado_em, atualizado_em) VALUES (?, ?, ?, 1, ?, ?, ?, 3, NULL, ?, ?)');
  const versao = db.prepare('INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const envio = db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, ?, ?, ?)");
  const evento = db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const donos = g.registros.designers.slice(0, 20).map((d) => d.fields); let nEv = 0;
  db.exec('BEGIN');
  for (const { id: rid, card, nArtes, roteiro: x } of g.roteiros) {
    const dono = g.um(donos); const meta = JSON.stringify(x.meta); const doc = JSON.stringify(x.doc);
    roteiro.run(rid, dono.email, dono.designer, meta, doc, nArtes, x.criadoEm, x.atualizadoEm);
    for (let n = 1; n <= 3; n++) versao.run(rid, n, x.criadoEm, dono.email, dono.designer, n === 1 ? 'importado' : 'edição', meta, doc);
    const p = card && linhaDe.get(card); if (!p) continue;
    envio.run(rid, card, `https://trello.com/c/${card}`, x.criadoEm, dono.email, dono.designer); ligar.run(rid, p.id);
    let quando = Date.parse(x.criadoEm); const artes = porCard.get(card).fields.artes.split(' | ').filter(Boolean);
    const ev = (tipo, campo, antes, depois) => { quando = Math.min(Date.now(), quando + g.int(5, 90) * 60_000); const q = g.um(donos); const em = new Date(quando).toISOString(); evento.run(`evMassa${++nEv}`, p.id, tipo, campo, antes, depois, q.email, q.designer, em, em); };
    ev('criada', null, null, 'entrada'); ev('designer-entrou', null, null, dono.designer); ev('etapa', null, 'entrada', 'produzindo'); for (const a of artes.slice(0, 5)) ev('arte-marcada', a, null, a);
  }
  /* a escala da edição (o Montar): esta semana e a próxima */
  const dia = db.prepare('INSERT OR IGNORE INTO escala_dias (dia, estado, gravado_por, gravado_em) VALUES (?, ?, ?, ?)'); const pos = db.prepare('INSERT INTO escala_posicoes (id, dia, ordem, turno, editor, horario) VALUES (?, ?, ?, ?, ?, ?)'); const dem = db.prepare('INSERT INTO escala_demandas (id, posicao, ordem, texto) VALUES (?, ?, ?, ?)');
  const HORAS = { madrugada: '22h às 6h', manha: '6h às 14h', tarde: '14h às 22h', noite: '16h às 0h' }; const recentes = g.registros.ARTE_producao.map((l) => l.fields.claquete); let k = 0;
  for (let n = -7; n <= 7; n++) { const d = g.diaMais(g.hoje, n); dia.run(d, 'rascunho', CHEFE, new Date().toISOString()); for (let i = 0; i < 15; i++) { const turno = Object.keys(HORAS)[i % 4]; const pid = `pos-${d}-${i}`; pos.run(pid, d, i, turno, g.registros.editores[(i + n + 50) % g.registros.editores.length].fields.editor, HORAS[turno]); for (let j = 0; j < 2 + (i % 2); j++) dem.run(`dem-${++k}`, pid, j, recentes[k % 560]); } }
  db.exec('COMMIT'); passo('roteiros, eventos e escala gravados');

  // a campanha com 40 Produções
  const { campanha } = await pedir(LIA, 'POST', '/campanhas', { nome: 'Fim de Ano Fictício' }); await pedir(LIA, 'POST', `/campanhas/${campanha.id}/producoes`, { producoes: db.prepare('SELECT id FROM producoes WHERE arquivada = 0 ORDER BY entrada_em DESC LIMIT 40').all().map((l) => l.id), liga: true });
  const ESCRITO = 'escrito-massa-0001'; await pedir(RITA, 'POST', '/roteiros-escritos', { id: ESCRITO, titulo: 'Festa Fictícia, a chamada' });
  // aquece o que o servidor de verdade já tem na memória
  for (const [e, c] of [[LIA, '/producoes/tela'], [LIA, '/roteiros'], [LIA, '/vocabulario']]) await fetch(`${api}${c}`, { headers: h(e) }).then((x) => x.arrayBuffer());
  // o que a pessoa escolhe numa tela (a aba, a coluna recolhida) fica guardado: o medidor volta ao começo a cada rodada
  const preferencias = db.prepare('SELECT email, chave, valor, em FROM preferencias').all();
  const zerar = () => { db.exec('DELETE FROM preferencias'); for (const l of preferencias) db.prepare('INSERT INTO preferencias (email, chave, valor, em) VALUES (?, ?, ?, ?)').run(l.email, l.chave, l.valor, l.em); };
  passo('pronto');
  return { url: api.replace(/api$/, ''), api, app, db, pasta, LIA, BRUNO, RITA, CHEFE, ESCRITO, campanha: campanha.id, naFila: g.roteiros.at(-1).id, enviado: g.roteiros[0].id, semFiltro, falsoGastou, zerar, consultas: falso.estado.consultas,
    async descer() { globalThis.fetch = fetchDeVerdade; servidor.closeAllConnections?.(); await new Promise((ok) => servidor.close(ok)); await app.fechar?.().catch?.(() => {}); try { db.close(); } catch {} rmSync(pasta, { recursive: true, force: true }); } };
}
const TOURS = ['hoje', 'roteiros', 'escrita', 'fila', 'revisao', 'producoes', 'card', 'pauta', 'montar', 'filmes', 'configuracao'];
module.exports = { montar, h };

if (require.main === module) {
  const RAIZ = resolve(process.argv[2] ?? process.cwd()); const dist = join(RAIZ, 'dist');
  // Ctrl+C e kill passam pelo 'exit', que apaga a pasta, mesmo no meio da montagem; sem o medidor que a subiu, ela também sai
  for (const x of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(x, () => process.exit(130));
  if (process.send) process.on('disconnect', () => process.exit(1));
  montar({ RAIZ, porta: Number(process.argv[3] ?? 8899), latenciaMs: Number(process.env.LATENCIA) || 0, estaticos: existsSync(join(dist, 'index.html')) ? dist : null, log: console.log }).then((s) => {
    console.log(`PROMeiro cheio em ${s.url} (o banco: ${join(s.pasta, 'roteirista.db')}). Quem entra: o cabeçalho cf-access-authenticated-user-email ou o cookie e2e-email; sem eles, a Lia. Ctrl+C derruba.`);
    // o medidor (medir-jornadas.cjs) sobe a massa num processo à parte e pergunta a CPU
    if (process.send) { process.on('message', (m) => { if (m === 'zerar') { s.zerar(); process.send({ zerou: true, semFiltro: [...s.semFiltro.keys()] }); } if (m === 'cpu') { const u = process.cpuUsage(); process.send({ cpu: (u.user + u.system) / 1000 - s.falsoGastou.ms }); } }); process.send({ porta: Number(new URL(s.url).port) }); }
  }).catch((e) => { console.error(e); process.exit(1); });
}
