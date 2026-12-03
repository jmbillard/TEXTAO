// Ponta a ponta da Pauta da edição sem o Teable (#424, ADR 0013), rodado à parte do vitest:
// `npm run e2e:pauta-sem-teable`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres), SEM nenhum conector: nem o
// Teable (a API e o Postgres), nem o Trello, nem o Teams; qualquer pedido para fora falha no servidor. O PROMeiro manda:
// - o dia de hoje é montado e publicado pela API do Montar a pauta; a Pauta abre com ele (a sanfona, os turnos, o Rui
//   com a Novela Sol), sem aviso de falha;
// - "para escalar" (só para quem monta a pauta): as Produções sem dia (o Show da Tarde e a Festa da Vila), a mesma
//   lista "Das Produções" do Montar, sem o "+"; a lupa do topo filtra; arrastar o Show para o bloco da Elis o põe só no
//   rascunho (a publicação não muda): ele sai da lista e aparece no bloco "no rascunho", com a caixinha "No rascunho ·
//   publique no Montar a pauta", cujo Desfazer o devolve; o "Pôr em…" (⇄) leva a Festa para o Rui;
// - a Lia, que não monta a pauta, não vê o "para escalar";
// - nada vaza, sem unha, sem check verde, a lupa no lugar de todas, a barra fora do canto; no celular, sem rolagem de lado.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pauta-sem-teable
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro: antes, arrastando, depois e no celular.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes, rolagemNosCantos, lugarDaLupa, escolherNoBalao } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pauta-sem-teable');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();

const NOVELA = `Novela Sol ${diaMes(hoje)}`;
const SHOW = `Show da Tarde ${diaMes(mais(hoje, 1))}`;
const FESTA = `Festa da Vila ${diaMes(mais(hoje, 2))}`;

/** As Produções fictícias, direto no SQLite (entraram ontem): a Novela vai para o dia; o Show e a Festa ficam sem dia. */
function porAsProducoes(db) {
  const em = sp(mais(hoje, -1), '10:00');
  const agora = new Date().toISOString();
  [NOVELA, SHOW, FESTA].forEach((claquete, i) =>
    db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, card_id, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(`prod-e2e-${i}`, claquete, '', i === 1 ? 'produzindo' : 'entrada', em, null, agora, agora),
  );
}

async function montarHoje(api) {
  const pedir = (caminho, init = {}) => fetch(`${api}${caminho}`, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' } });
  const posicoes = [
    { id: 'pos-rui', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [{ id: 'd-novela', texto: NOVELA }] },
    { id: 'pos-elis', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h53', demandas: [] },
  ];
  assert.equal((await pedir(`/montar-pauta?dia=${hoje}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status, 200, 'o rascunho de hoje');
  assert.equal((await pedir(`/montar-pauta/publicar?dia=${hoje}`, { method: 'POST' })).status, 200, 'publicar hoje');
}

async function abrir(navegador, url, opcoes, quem = CHEFE) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': quem }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(quem), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  // o relógio a partir do meio-dia de hoje: da meia-noite às 6h, o dia da pauta ainda é o de ontem
  await p.clock.setSystemTime(new Date(sp(hoje, '12:00')));
  await p.goto(`${url}#/pauta/dia/${hoje}`);
  await p.locator('.pauta-sanfona').waitFor();
  return { ctx, p, erros };
}
const capturar = async (p, nome, fullPage = true) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage });
};
const textos = (l) => l.allInnerTexts().then((ts) => ts.map((t) => t.trim()));
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
/** Nenhuma unha: nenhum cartão do "para escalar" nem bloco do editor com borda esquerda grossa ou sombra por dentro. */
const unhas = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.pauta-para-escalar *, .pauta-turno-editor')]
      .filter((e) => {
        const c = getComputedStyle(e);
        return parseFloat(c.borderLeftWidth) > 1.5 || /inset/.test(c.boxShadow);
      })
      .map((e) => e.className),
  );
/** Os textos das claquetes do bloco de um editor no dia aberto. */
const doEditor = (p, nome) => textos(p.locator(`.pauta-dia-aberto .pauta-turno-editor[data-editor="${nome}"] .pauta-texto`));

async function noComputador(navegador, url, api) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const lista = p.locator('.pauta-para-escalar');
  await lista.waitFor();
  assert.ok(await p.evaluate(() => { const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return r + g + b < 200; }), 'o escuro');
  // a Pauta sem o Teable: o dia publicado no PROMeiro, sem aviso de falha
  assert.equal(await p.locator('.pauta-falha').count(), 0, 'sem a falha do Teable');
  assert.deepEqual(await doEditor(p, 'Rui Teixeira'), [NOVELA], 'o Rui com a Novela');
  // "para escalar": as Produções sem dia, sem o "+"
  assert.deepEqual(await textos(lista.locator('.coluna-claquete .mono')), [SHOW, FESTA], 'para escalar: o Show e a Festa');
  assert.equal(await lista.locator('.coluna-mais').count(), 0, 'sem o "+" (a Pauta não tem "Para distribuir")');
  assert.match(await lista.locator('.coluna-rotulo').innerText(), /para escalar/i);
  // as regras de UI
  const lugar = await lugarDaLupa(p);
  assert.ok(lugar.ok, `a lupa no lugar de todas (${JSON.stringify(lugar)})`);
  assert.deepEqual(await checksVerdes(p), [], 'sem check verde');
  assert.deepEqual(await rolagemNosCantos(p), [], 'a barra fora do canto');
  assert.deepEqual(await unhas(p), [], 'sem unha');
  await semRolagemDeLado(p, 'computador');
  await capturar(p, 'pauta-sem-teable-escuro');

  // a lupa do topo filtra o "para escalar"
  await p.keyboard.press('/');
  await p.keyboard.type('festa');
  await p.waitForFunction(() => document.querySelectorAll('.pauta-para-escalar .coluna-claquete').length === 1);
  assert.deepEqual(await textos(lista.locator('.coluna-claquete .mono')), [FESTA], 'a busca: só a Festa');
  await capturar(p, 'pauta-sem-teable-busca-escuro', false);
  await p.getByRole('searchbox', { name: 'Buscar na pauta' }).press('Escape');
  await p.waitForFunction(() => document.querySelectorAll('.pauta-para-escalar .coluna-claquete').length === 2);

  // arrastar o Show para o bloco da Elis: o bloco recebe tingido, e o Show entra na pauta publicada
  const cartao = lista.locator('.coluna-claquete', { hasText: SHOW });
  const alvo = p.locator('.pauta-dia-aberto .pauta-turno-editor[data-editor="Elis Furtado"]');
  assert.ok(await alvo.getAttribute('data-solta'), 'o bloco da Elis (escalada, sem nada ainda) recebe');
  // as vagas da busca que fechou terminam de abrir antes de pegar o cartão
  await p.waitForTimeout(900);
  await alvo.scrollIntoViewIfNeeded();
  const de = await cartao.boundingBox();
  const para = await alvo.boundingBox();
  await p.mouse.move(de.x + 60, de.y + de.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(de.x + 60 + ((para.x + 80 - de.x - 60) * i) / 12, de.y + de.height / 2 + ((para.y + 20 - de.y - de.height / 2) * i) / 12);
  await p.waitForFunction(() => document.querySelector('.pauta-turno-editor.sobre'));
  assert.ok(await alvo.evaluate((e) => e.classList.contains('sobre')), 'o bloco da Elis está recebendo');
  await capturar(p, 'pauta-sem-teable-arrastando-escuro', false);
  await p.mouse.up();
  await p.waitForFunction((show) => [...document.querySelectorAll('.pauta-turno-editor[data-editor="Elis Furtado"] .pauta-texto')].some((e) => e.textContent.includes(show)), SHOW);
  assert.deepEqual(await doEditor(p, 'Elis Furtado'), [SHOW], 'o Show com a Elis');
  // só no rascunho (decisão do usuário): a marca "no rascunho" no bloco, no fundo tingido, sem unha
  const levado = p.locator('.pauta-turno-editor[data-editor="Elis Furtado"] .pauta-item.no-rascunho');
  assert.equal(await levado.count(), 1, 'o Show marcado no rascunho');
  assert.match(await levado.locator('.pauta-no-rascunho').innerText(), /^no rascunho$/);
  await p.waitForFunction(() => document.querySelectorAll('.pauta-para-escalar .coluna-claquete').length === 1);
  assert.deepEqual(await textos(lista.locator('.coluna-claquete .mono')), [FESTA], 'o Show saiu do "para escalar"');
  // a caixinha do desfazer: "No rascunho · publique no Montar a pauta", com o link para o Montar do dia
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match((await caixinha.locator('.desfazer-texto').innerText()).trim(), /^No rascunho · publique no Montar a pauta$/);
  assert.equal(await caixinha.locator('.desfazer-texto a').getAttribute('href'), `#/pauta/montar/${hoje}`);
  assert.deepEqual(await unhas(p), [], 'sem unha no rascunho');
  assert.deepEqual(await checksVerdes(p), [], 'sem check verde no rascunho');
  await capturar(p, 'pauta-sem-teable-depois-escuro');
  // a publicação não mudou: uma publicação só, e o dia fica "alterado"; quem não monta a pauta não vê o Show
  const comoChefe = { headers: { 'cf-access-authenticated-user-email': CHEFE } };
  const montado = await (await fetch(`${api}/montar-pauta?dia=${hoje}`, comoChefe)).json();
  assert.equal(montado.historico.length, 1, 'nenhuma publicação nova');
  assert.equal(montado.estado, 'alterado');
  const daLia = await (await fetch(`${api}/pauta/dia?dia=${hoje}`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  assert.ok(!daLia.linhas.some((l) => l.texto === SHOW), 'a Lia não vê o rascunho');

  // o Desfazer devolve o Show ao "para escalar", e ele sai do bloco da Elis
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForFunction(() => document.querySelectorAll('.pauta-para-escalar .coluna-claquete').length === 2);
  await p.waitForFunction(() => !document.querySelector('.pauta-turno-editor[data-editor="Elis Furtado"] .pauta-item'));
  assert.deepEqual((await textos(lista.locator('.coluna-claquete .mono'))).sort(), [FESTA, SHOW].sort(), 'o Show voltou ao "para escalar"');
  assert.equal((await (await fetch(`${api}/montar-pauta?dia=${hoje}`, comoChefe)).json()).estado, 'publicado', 'o rascunho voltou ao publicado');
  await p.waitForTimeout(400);
  await capturar(p, 'pauta-sem-teable-desfeito-escuro', false);

  // o "Pôr em…" (⇄): a Festa vai para o Rui, também no rascunho
  await p.waitForTimeout(900);
  await escolherNoBalao(lista.locator('.coluna-claquete', { hasText: FESTA }).locator('.mover-menu'), { label: 'Rui Teixeira' });
  await p.waitForFunction((festa) => [...document.querySelectorAll('.pauta-turno-editor[data-editor="Rui Teixeira"] .pauta-texto')].some((e) => e.textContent.includes(festa)), FESTA);
  assert.deepEqual(await doEditor(p, 'Rui Teixeira'), [NOVELA, FESTA], 'a Festa com o Rui');
  assert.equal(await p.locator('.pauta-turno-editor[data-editor="Rui Teixeira"] .pauta-item.no-rascunho').count(), 1, 'só a Festa no rascunho');
  assert.deepEqual(erros, [], 'sem erro na página');
  await ctx.close();
}

async function quemNaoMonta(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' }, LIA);
  await p.locator('.pauta-dia-aberto').waitFor();
  await p.waitForTimeout(500);
  assert.equal(await p.locator('.pauta-para-escalar').count(), 0, 'a Lia não vê o "para escalar"');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function noCelular(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
  await p.locator('.pauta-para-escalar').waitFor();
  await semRolagemDeLado(p, 'celular');
  assert.deepEqual(await unhas(p), [], 'celular: sem unha');
  assert.deepEqual(await rolagemNosCantos(p), [], 'celular: a barra fora do canto');
  await capturar(p, 'pauta-sem-teable-celular-escuro');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: CHEFE } });
  porAsProducoes(s.db);
  await montarHoje(s.api);
  for (const quem of [CHEFE, LIA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': quem } });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    await quemNaoMonta(navegador, s.url);
    await noCelular(navegador, s.url);
    await noComputador(navegador, s.url, s.api);
    console.log('a Pauta sem o Teable: tudo certo');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
