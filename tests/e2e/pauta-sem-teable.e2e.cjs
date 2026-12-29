// Ponta a ponta da Pauta sem o Teable (#424, ADR 0013), rodado à parte do vitest:
// `npm run e2e:pauta-sem-teable`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres), SEM nenhum conector: nem o
// Teable (a API e o Postgres), nem o Trello, nem o Teams; qualquer pedido para fora falha no servidor. O PROMeiro manda:
// - o dia de hoje é montado e publicado pela API do Montar a pauta; a Pauta abre com ele (a sanfona, os turnos, o Rui
//   com a Novela Sol), sem aviso de falha;
// - "para escalar" (só para quem monta a pauta): as Produções sem dia (o Show da Tarde e a Festa da Vila), a mesma
//   lista "Em produção" do Montar, sem o "+"; a lupa do topo filtra; arrastar o Show para o bloco da Elis o põe só no
//   rascunho (a publicação não muda): ele sai da lista e aparece no bloco "no rascunho", com a caixinha "No rascunho ·
//   publique no Montar a pauta", cujo Desfazer o devolve; o "Pôr em…" (⇄) leva a Festa para o Rui;
// - a Lia, que não monta a pauta, não vê o "para escalar";
// - com o servidor lento, a claquete escolhida (no Montar e no "para escalar") não volta para a lista a caminho; volta
//   a que falha e a desfeita;
// - outra pessoa no mesmo dia: o aviso "Já está no dia, com…", sem aviso no clique duplo; a escolha a caminho fica na
//   tela e não esconde a claquete noutro dia; a leitura velha do "para escalar" não vale;
// - o código das versões no "para escalar", no Design, no Montar a pauta e no Hoje, ligado e desligado;
// - nada vaza, sem unha, sem check verde, a lupa no lugar de todas, a barra fora do canto; no celular, sem rolagem de lado.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pauta-sem-teable
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro: antes, arrastando, depois e no celular.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { hoje, aoMeioDia } = require('./dia.cjs');
const { rolagemNosCantos, escolherNoBalao, semCheckVerde, semRolagemDeLado } = require('./coerencia.cjs');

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
  await aoMeioDia(p);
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

/** Perto da borda da janela, a claquete que a pessoa não levou não rola a página nem vai para ninguém, no mouse e no dedo. */
async function soltaSemLevar(navegador, url) {
  const falhas = [];
  for (const [tipo, opcoes] of [
    ['mouse', { viewport: { width: 1440, height: 700 } }],
    ['dedo', { viewport: { width: 834, height: 1112 }, hasTouch: true, isMobile: true }],
  ]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes);
    const lista = p.locator('.pauta-para-escalar .coluna-claquete');
    await lista.first().waitFor();
    // folga em volta, para a alça chegar às duas bordas
    await p.addStyleTag({ content: 'body { padding-block: 1300px !important; }' });
    await p.waitForTimeout(900);
    const antes = await textos(lista.locator('.mono'));
    const gravou = [];
    p.on('request', (r) => r.method() !== 'GET' && /pauta/.test(r.url()) && gravou.push(r.url()));
    const cdp = await ctx.newCDPSession(p);
    const alca = lista.filter({ hasText: SHOW }).locator('.arrasto-alca').first();
    const meio = async () => { const b = await alca.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const alto = opcoes.viewport.height;
    // parada perto da borda, e o escorregão na direção dela
    for (const [borda, y, dy] of [['cima', 50, 0], ['baixo', alto - 40, 0], ['cima', 22, -12], ['cima', 30, -16], ['baixo', alto - 22, 12], ['baixo', alto - 30, 16]])
      for (const ms of [100, 600]) {
        await p.evaluate((dy) => scrollBy({ top: dy, behavior: 'instant' }), (await meio()).y - y);
        await p.waitForTimeout(300);
        const a = await meio();
        if (!(await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.arrasto-alca'), a))) continue;
        const mandar = (acao, x, y = a.y) =>
          tipo === 'dedo'
            ? cdp.send('Input.dispatchTouchEvent', { type: { desce: 'touchStart', anda: 'touchMove', sobe: 'touchEnd' }[acao], touchPoints: acao === 'sobe' ? [] : [{ x, y }] })
            : cdp.send('Input.dispatchMouseEvent', { type: { desce: 'mousePressed', anda: 'mouseMoved', sobe: 'mouseReleased' }[acao], x, y, button: 'left', buttons: acao === 'sobe' ? 0 : 1, clickCount: 1 });
        const parada = await p.evaluate(() => scrollY);
        await mandar('desce', a.x);
        await mandar('anda', a.x + 3);
        await mandar('anda', a.x + 3, a.y + dy);
        await p.waitForTimeout(ms);
        const rolou = (await p.evaluate(() => scrollY)) - parada;
        await mandar('sobe', a.x + 3, a.y + dy);
        await p.waitForTimeout(400);
        const avisos = await p.locator('.avisos .aviso').allInnerTexts();
        if (rolou || gravou.length || avisos.length || (await textos(lista.locator('.mono'))).join() !== antes.join()) falhas.push(`${tipo}, borda de ${borda}, andou ${dy} px, ${ms} ms: rolou ${rolou}, gravou ${gravou.length}, aviso "${avisos}"`);
        gravou.length = 0;
      }
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();
  }
  assert.deepEqual(falhas, [], 'solta sem levar, a claquete do "para escalar" fica onde está');
  console.log('ok: no "para escalar", a claquete solta sem levar fica onde está, no mouse e no dedo');
}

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
  await semCheckVerde(p, 'a tela');
  assert.deepEqual(await rolagemNosCantos(p), [], 'a barra fora do canto');
  assert.deepEqual(await unhas(p), [], 'sem unha');
  await semRolagemDeLado(p, 'computador');
  await capturar(p, 'pauta-sem-teable-escuro');

  // solto onde não pode, com a animação da volta ligada: o aviso diz por quê, e o cartão volta
  const fechado = p.locator('.sanfona-fechado').last();
  await p.waitForTimeout(900);
  const pegou = await lista.locator('.coluna-claquete', { hasText: SHOW }).boundingBox();
  const longe = await fechado.boundingBox();
  await p.mouse.move(pegou.x + 60, pegou.y + pegou.height / 2);
  await p.mouse.down();
  await p.mouse.move(longe.x + longe.width / 2, longe.y + 40, { steps: 12 });
  await p.mouse.up();
  assert.match(await p.locator('.avisos .aviso').innerText({ timeout: 2000 }), /editor|escalado/i, 'o porquê da recusa');
  await p.waitForTimeout(600);
  assert.equal(await lista.locator('.coluna-claquete').count(), 2, 'o Show continua no "para escalar"');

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
  await p.waitForFunction(() => document.querySelector('.pauta-turno-editor[data-recebe="sobre"]'));
  assert.ok((await alvo.getAttribute('data-recebe')) === 'sobre', 'o bloco da Elis está recebendo');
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
  await semCheckVerde(p, 'sem check verde no rascunho');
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

/** A lista mostra só as primeiras: abre as outras, se houver. */
async function mostrarTodas(p) {
  await p.locator('.pauta-para-escalar .coluna-claquete').first().waitFor();
  const todas = p.locator('.pauta-para-escalar .coluna-todas[aria-expanded="false"]');
  if (await todas.count()) await todas.click();
}

/** Uma Produção com o roteiro dela dizendo as versões (o que dá o código), direto no SQLite; sem a Produção, ela nasce. */
function comRoteiro(db, claquete, codigos) {
  const agora = new Date().toISOString();
  const em = sp(mais(hoje, -1), '10:00');
  const id = `rot-${claquete}`;
  const lidas = [...codigos].map((codigo) => ({ codigo, rotulo: codigo === 'A' ? 'amanhã' : 'hoje', conhecida: true }));
  db.prepare('INSERT INTO roteiros (id, meta, doc, versoes_lidas, n_artes, publico, dono_email, dono_nome, criado_em, atualizado_em) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?)').run(id, JSON.stringify({ claquete }), '{}', JSON.stringify(lidas), CHEFE, 'Chefe', agora, agora);
  if (!db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(id, claquete).changes)
    db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, roteiro_id, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(`prod-${claquete}`, claquete, '', 'entrada', em, id, agora, agora);
}

/** "Mostrar o código das versões": o sufixo no "Para escalar", no Design, no Montar a pauta e no Hoje,
    ligado e desligado; sem versão, só o nome; escrito na claquete, uma vez só. */
async function codigoDasVersoes(navegador, url, db) {
  const GALA = `Gala das Estrelas ${diaMes(mais(hoje, 3))}`;
  comRoteiro(db, NOVELA, 'AH');
  db.prepare('UPDATE producoes SET designers = ? WHERE claquete = ?').run(JSON.stringify(['Dora Lima']), NOVELA);
  comRoteiro(db, SHOW, 'H');
  comRoteiro(db, FESTA, 'AH');
  comRoteiro(db, `${GALA} (AH)`, 'AH');
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const nomes = (l) => textos(l.locator('.coluna-claquete .mono'));
  const escalar = p.locator('.pauta-para-escalar');
  const designers = p.locator('[data-equipe="design"] .pauta-fina-nome');
  const conferir = async (lista, esperado, onde) => {
    await p.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length >= n, [lista.sel, 1]);
    for (const nome of esperado) await lista.l.filter({ hasText: nome }).first().waitFor();
    const lidos = await textos(lista.l);
    for (const nome of esperado) assert.ok(lidos.includes(nome), `${onde}: "${nome}" em ${JSON.stringify(lidos)}`);
  };
  const naPauta = async (ligado) => {
    const c = (nome, codigo) => (ligado ? `${nome} (${codigo})` : nome);
    await p.waitForFunction(([show, l]) => [...document.querySelectorAll('.pauta-para-escalar .coluna-claquete .mono')].some((e) => e.textContent.includes(show)) && !!document.querySelector('.pauta-para-escalar .sufixo-versoes') === l, [SHOW, ligado]);
    const lidos = await nomes(escalar);
    for (const nome of [c(SHOW, 'H'), c(GALA, 'AH')]) assert.ok(lidos.includes(nome), `para escalar: "${nome}" em ${JSON.stringify(lidos)}`);
    await conferir({ sel: '[data-equipe="design"] .pauta-fina-nome', l: designers }, [c(NOVELA, 'AH')], 'o Design do dia');
  };
  await escalar.waitFor();
  await naPauta(true);
  assert.equal(await escalar.locator('.sufixo-versoes', { hasText: '(H)' }).evaluate((e) => e.getAttribute('data-dica') ?? e.getAttribute('title')), 'hoje, das artes do roteiro');
  await capturar(p, 'codigo-pauta-ligado');
  const interruptor = p.getByRole('switch', { name: 'Mostrar o código das versões' });
  await interruptor.click();
  await naPauta(false);
  await interruptor.click();
  await naPauta(true);

  // o Montar a pauta: "Em produção", a grade (o mesmo da linha na Pauta) e "Para distribuir"
  await p.goto(`${url}#/pauta/montar/${hoje}`);
  const das = p.locator('section[aria-label="Em produção"]');
  await das.locator('.coluna-claquete', { hasText: GALA }).waitFor();
  assert.ok((await nomes(das)).includes(`${SHOW} (H)`), 'das Produções: o Show com o código');
  await p.locator('.montar-claquete .sufixo-versoes', { hasText: '(AH)' }).first().waitFor();
  await das.locator('.coluna-claquete', { hasText: GALA }).locator('.coluna-mais').click();
  const distribuir = p.locator('section[aria-label="Para distribuir"]');
  await distribuir.locator('.coluna-claquete', { hasText: GALA }).waitFor();
  assert.deepEqual(await nomes(distribuir), [`${GALA} (AH)`], 'para distribuir: o código uma vez só');
  await capturar(p, 'codigo-montar-ligado');

  // o Hoje de quem monta a pauta: o "para escalar" e o que está no rascunho
  // (o "para escalar" do Hoje só existe na demonstração: o /api/eu passa a dizer que é uma)
  await ctx.route((u) => u.pathname === '/api/eu', async (r) => {
    const resposta = await r.fetch();
    await r.fulfill({ response: resposta, json: { ...(await resposta.json()), demo: { passou: true, pessoas: [] } } });
  });
  // com o código solto no nome, uma sem dia e outra no rascunho com a Elis (antes da praça, onde a gravação não o põe
  // entre parênteses): no Hoje ele também aparece uma vez só
  const SOLTA = `Feira Livre ${diaMes(mais(hoje, 4))}`;
  const SOLTA_NO_DIA = `Circo Verde ${diaMes(mais(hoje, 4))}`;
  for (const nome of [`${SOLTA} AH`, `${SOLTA_NO_DIA} AH RJ`]) comRoteiro(db, nome, 'AH');
  const levada = await p.evaluate(async (corpo) => (await fetch('/api/pauta/escalar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })).status, { claquete: `${SOLTA_NO_DIA} AH RJ`, dia: hoje, editor: 'Elis Furtado' });
  assert.equal(levada, 200, 'o Circo no rascunho da Elis');
  await p.goto(`${url}#/hoje`);
  await p.reload();
  const bloco = p.locator('.hoje-grupo[data-bloco="escalar"]');
  // a Festa, que o noComputador deixou no rascunho do dia
  await bloco.locator('.hoje-resumo-claquetes .prod-claquete', { hasText: `${FESTA} (AH)` }).waitFor();
  await bloco.locator('.prod-claquete', { hasText: SHOW }).waitFor();
  await bloco.locator('.prod-claquete', { hasText: `${SHOW} (H)` }).waitFor();
  await bloco.locator('.hoje-resumo-claquetes .prod-claquete', { hasText: `${SOLTA_NO_DIA} RJ (AH)` }).waitFor();
  await bloco.locator('.prod-claquete', { hasText: `${SOLTA} (AH)` }).waitFor();
  await capturar(p, 'codigo-hoje-ligado');
  assert.deepEqual(erros, [], 'sem erro na página');
  await ctx.close();
}

/** A claquete que saiu da lista não pode voltar enquanto a gravação está a caminho: olha por `ms`. */
async function naoVolta(p, cartao, ms, oQue) {
  await cartao.waitFor({ state: 'detached', timeout: 2000 });
  for (let t = 0; t < ms; t += 100) {
    assert.equal(await cartao.count(), 0, `${oQue}: voltou para a lista ${t} ms depois`);
    await p.waitForTimeout(100);
  }
}

/** Põe Produções fictícias (entraram ontem) e devolve as claquetes, com a data de `dia`. */
function maisProducoes(db, prefixo, dia, nomes, codigo = '') {
  const em = sp(mais(hoje, -1), '11:00');
  const agora = new Date().toISOString();
  return nomes.map((nome, i) => {
    const claquete = `${nome} ${diaMes(dia)}${codigo}`;
    db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, card_id, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(`${prefixo}-${i}`, claquete, '', 'entrada', em, null, agora, agora);
    return claquete;
  });
}
/** Uma porta: quem espera por `aberta` só segue depois do `abrir`. */
function porta() {
  let abrir;
  const aberta = new Promise((ok) => (abrir = ok));
  return { aberta, abrir };
}
/** Confere a cada 100 ms, por `ms`, que as contagens continuam as esperadas. */
async function continua(p, ms, esperado, contagens, oQue) {
  for (let t = 0; t < ms; t += 100) {
    assert.deepEqual(await Promise.all(contagens.map((c) => c.count())), esperado, `${oQue}: mudou ${t} ms depois`);
    await p.waitForTimeout(100);
  }
}

/** O "Já está no dia" é a caixinha do desfazer sem o Desfazer. */
const jaEsta = (p) => p.locator('.desfazer', { hasText: 'Já está no dia' });

/** Outra pessoa no mesmo dia: quem escolhe depois é avisada; o clique duplo não; a escolha a caminho fica na tela
    enquanto o dia é relido; a escolha de um dia não esconde a claquete no outro; e a leitura velha do "para escalar" não
    vale mais que a nova. */
async function outraPessoa(navegador, url, api, db) {
  const dia = mais(hoje, 6);
  const [PIPA, DANCA, FORRO, SARAU, FEIJOADA, SERESTA] = maisProducoes(db, 'prod-outra', dia, ['Pipa no Ar', 'Dança da Vez', 'Forró do Sítio', 'Sarau da Lua', 'Feijoada Boa', 'Seresta Nova']);
  // o código solto no nome: o dia a guarda como "(AH)"
  const [QUERMESSE_AH] = maisProducoes(db, 'prod-codigo', dia, ['Quermesse Azul'], ' AH');
  const QUERMESSE = QUERMESSE_AH.slice(0, -3);
  const [MARE, VENTO, SOMBRA, FAROL] = maisProducoes(db, 'prod-pauta', mais(hoje, 4), ['Maré Alta', 'Vento Sul', 'Sombra Fresca', 'Farol Aceso']);
  const chefe = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  const posicoes = [
    { id: 'g-rui', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [] },
    { id: 'g-elis', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h53', demandas: [] },
  ];
  assert.equal((await fetch(`${api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: chefe, body: JSON.stringify({ posicoes }) })).status, 200);
  const outraEscolhe = async (claquete, posicao) => assert.equal((await fetch(`${api}/montar-pauta/escolher?dia=${dia}`, { method: 'POST', headers: chefe, body: JSON.stringify({ claquete, posicao }) })).status, 200);

  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  // o que acontece com o pedido antes de chegar ao servidor, em cada cena
  let antes = async () => {};
  let pedidos = 0;
  await ctx.route((u) => u.pathname === '/api/montar-pauta/escolher' || u.pathname === '/api/pauta/escalar', async (r) => {
    pedidos++;
    await antes();
    await r.continue();
  });
  await p.goto(`${url}#/pauta/montar/${dia}`);
  const das = p.locator('section[aria-label="Em produção"]');
  const nasProducoes = (nome) => das.locator('.coluna-claquete', { hasText: nome });
  const naLista = (nome) => p.locator('section[aria-label="Para distribuir"] .coluna-claquete', { hasText: nome });
  const com = (posicao, nome) => p.locator(`.montar-celula[data-posicao-id="${posicao}"] .montar-demanda`, { hasText: nome });
  const aviso = jaEsta(p);
  const porNa = (nome, posicao) => escolherNoBalao(nasProducoes(nome).locator('.mover-menu'), `posicao:${posicao}`);
  await nasProducoes(PIPA).waitFor();

  // duas escolhas seguidas com o servidor lento: a segunda fica na tela quando o dia é relido por causa da primeira
  antes = () => new Promise((ok) => setTimeout(ok, 3000));
  await nasProducoes(PIPA).locator('.coluna-mais').click();
  await p.waitForTimeout(500);
  await nasProducoes(DANCA).locator('.coluna-mais').click();
  await continua(p, 6500, [1, 1], [naLista(PIPA), naLista(DANCA)], 'para distribuir');
  await nasProducoes(FORRO).locator('.coluna-mais').click();
  await p.waitForTimeout(500);
  await porNa(SARAU, 'g-rui');
  await continua(p, 6500, [1, 1], [naLista(FORRO), com('g-rui', SARAU)], 'na grade');
  assert.equal(await aviso.count(), 0, 'sem aviso no que valeu');

  // o clique duplo manda um pedido só, sem aviso
  antes = async () => {};
  pedidos = 0;
  await nasProducoes(FEIJOADA).locator('.coluna-mais').dblclick();
  await naLista(FEIJOADA).waitFor();
  await p.waitForTimeout(1500);
  assert.equal(pedidos, 1, 'o clique duplo');
  assert.equal(await aviso.count(), 0, 'o clique duplo não avisa');

  // outra pessoa a pôs no Rui antes: o aviso diz com quem
  antes = () => outraEscolhe(SERESTA, 'g-rui');
  await nasProducoes(SERESTA).locator('.coluna-mais').click();
  await aviso.filter({ hasText: 'Já está no dia, com Rui.' }).waitFor();
  await com('g-rui', SERESTA).waitFor();
  await naLista(SERESTA).waitFor({ state: 'detached' });
  assert.equal(await aviso.locator('.desfazer-botao').count(), 0, 'nada a desfazer');
  // a próxima ação tira o aviso, antes do prazo dele
  antes = async () => {};
  const [PROXIMA, SOZINHO, LISTADA] = maisProducoes(db, 'prod-aviso', dia, ['Próxima Parada', 'Sozinho em Casa', 'Listada Antes']);
  await p.reload();
  await nasProducoes(PROXIMA).waitFor();
  antes = () => outraEscolhe(PROXIMA, 'g-rui');
  await nasProducoes(PROXIMA).locator('.coluna-mais').click();
  await aviso.waitFor();
  antes = async () => {};
  await nasProducoes(LISTADA).locator('.coluna-mais').click();
  await aviso.waitFor({ state: 'detached', timeout: 3000 });
  // gravada, a escolha deixa de estar a caminho: tirada por outra pessoa, sai da tela
  await p.waitForTimeout(1000);
  const lido = await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: chefe })).json();
  const { id } = lido.paraDistribuir.find((x) => x.texto === LISTADA);
  assert.equal((await fetch(`${api}/montar-pauta/para-distribuir/tirar?dia=${dia}`, { method: 'POST', headers: chefe, body: JSON.stringify({ id }) })).status, 200);
  await naLista(LISTADA).waitFor({ state: 'detached' });
  // o aviso sai ao trocar de dia e não volta
  antes = () => outraEscolhe(SOZINHO, 'g-rui');
  await nasProducoes(SOZINHO).locator('.coluna-mais').click();
  await aviso.waitFor();
  antes = async () => {};
  const irAoDia = async (d) => {
    await p.evaluate((h) => (location.hash = h), `#/pauta/montar/${d}`);
    await p.locator(`.seletor-de-dias [data-dia="${d}"][aria-selected="true"]`).waitFor();
    // a pastilha muda na hora; o dia, só quando chega
    await p.locator('.parado-na-troca[inert]').first().waitFor({ state: 'detached' });
  };
  await irAoDia(mais(dia, 1));
  await aviso.waitFor({ state: 'detached', timeout: 3000 });
  await irAoDia(dia);
  await nasProducoes(SERESTA).or(das).first().waitFor();
  await p.waitForTimeout(500);
  assert.equal(await aviso.count(), 0, 'o aviso não volta');
  // e sai sozinho no prazo da caixinha
  const [PRAZO] = maisProducoes(db, 'prod-prazo', dia, ['Prazo Curto']);
  await p.reload();
  await nasProducoes(PRAZO).waitFor();
  antes = () => outraEscolhe(PRAZO, 'g-rui');
  await nasProducoes(PRAZO).locator('.coluna-mais').click();
  await aviso.waitFor();
  await aviso.waitFor({ state: 'detached', timeout: 12000 });

  // outra pessoa a pôs em "Para distribuir" e a escolha foi para um editor: vai para ele, sem aviso
  const [ADIANTE] = maisProducoes(db, 'prod-lista', dia, ['Adiante Sempre']);
  await p.reload();
  await nasProducoes(ADIANTE).waitFor();
  antes = () => outraEscolhe(ADIANTE);
  await porNa(ADIANTE, 'g-elis');
  await continua(p, 1500, [1, 0, 0], [com('g-elis', ADIANTE), naLista(ADIANTE), aviso], 'o pedido atendido');

  // a lista de onde se escolhe é de antes, mas o dia na tela já a tem: ela não aparece no outro editor
  const releitura = porta();
  await ctx.route((u) => u.pathname === '/api/montar-pauta/claquetes', async (r) => {
    await releitura.aberta;
    await r.continue();
  });
  antes = () => new Promise((ok) => setTimeout(ok, 1500));
  await outraEscolhe(QUERMESSE_AH, 'g-rui');
  await com('g-rui', QUERMESSE).waitFor();
  await porNa(QUERMESSE, 'g-elis');
  await continua(p, 2500, [0, 1], [com('g-elis', QUERMESSE), com('g-rui', QUERMESSE)], 'o outro editor');
  await aviso.filter({ hasText: 'Já está no dia, com Rui.' }).waitFor();
  releitura.abrir();
  await ctx.unroute((u) => u.pathname === '/api/montar-pauta/claquetes');

  // a escolha a caminho num dia não esconde a claquete no outro
  const [NOITE] = maisProducoes(db, 'prod-noite', dia, ['Noite de Prosa']);
  await p.reload();
  await nasProducoes(NOITE).waitFor();
  const segura = porta();
  antes = () => segura.aberta;
  await nasProducoes(NOITE).locator('.coluna-mais').click();
  await nasProducoes(NOITE).waitFor({ state: 'detached' });
  await p.evaluate((h) => (location.hash = h), `#/pauta/montar/${mais(dia, 1)}`);
  await p.locator(`.seletor-de-dias [data-dia="${mais(dia, 1)}"][aria-selected="true"]`).waitFor();
  await nasProducoes(NOITE).waitFor();
  segura.abrir();

  // o "para escalar" da Pauta: a leitura pedida antes da gravação e entregue depois da mais nova não vale
  antes = async () => {};
  await p.goto(`${url}#/pauta/dia/${hoje}`);
  const paraEscalar = p.locator('.pauta-para-escalar');
  const aEscalar = (nome) => paraEscalar.locator('.coluna-claquete', { hasText: nome });
  const porComORui = (nome) => escolherNoBalao(aEscalar(nome).locator('.mover-menu'), { label: 'Rui Teixeira' });
  await mostrarTodas(p);
  await aEscalar(VENTO).waitFor();
  const velha = porta();
  const segurada = porta();
  let segurar = true;
  await ctx.route((u) => u.pathname === '/api/pauta/para-escalar', async (r) => {
    if (!segurar) return r.continue();
    segurar = false;
    const resposta = await r.fetch();
    segurada.abrir();
    await velha.aberta;
    await r.fulfill({ response: resposta });
  });
  await porComORui(MARE);
  await segurada.aberta;
  const nova = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/pauta/escalar').then(() => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/pauta/para-escalar'));
  await porComORui(VENTO);
  await nova;
  // o cartão termina de sair antes de a leitura velha chegar
  await aEscalar(VENTO).waitFor({ state: 'detached' });
  velha.abrir();
  await continua(p, 1500, [0, 0], [aEscalar(MARE), aEscalar(VENTO)], 'a leitura velha');

  // no "para escalar", outra pessoa levou antes: o aviso diz com quem
  antes = async () => assert.equal((await fetch(`${api}/pauta/escalar`, { method: 'POST', headers: chefe, body: JSON.stringify({ claquete: SOMBRA, dia: hoje, editor: 'Elis Furtado' }) })).status, 200);
  await porComORui(SOMBRA);
  await jaEsta(p).filter({ hasText: 'Já está no dia, com Elis.' }).waitFor();
  // ao trocar de dia, sai e não volta
  const abrirODia = async (d) => {
    await p.evaluate((h) => (location.hash = h), `#/pauta/dia/${d}`);
    await p.waitForTimeout(700);
  };
  await abrirODia(mais(hoje, 1));
  assert.equal(await jaEsta(p).count(), 0, 'o aviso no outro dia');
  await abrirODia(hoje);
  assert.equal(await jaEsta(p).count(), 0, 'o aviso não volta na Pauta');

  // outra pessoa a pôs em "Para distribuir": levar ao Rui vale, com o desfazer, que a devolve para lá
  await aEscalar(FAROL).waitFor();
  antes = async () => assert.equal((await fetch(`${api}/montar-pauta/escolher?dia=${hoje}`, { method: 'POST', headers: chefe, body: JSON.stringify({ claquete: FAROL }) })).status, 200);
  await porComORui(FAROL);
  const levada = p.locator('.desfazer', { hasText: 'No rascunho' });
  await levada.waitFor();
  assert.equal(await jaEsta(p).count(), 0, 'levada, sem aviso');
  await levada.locator('.desfazer-botao').click();
  await levada.waitFor({ state: 'detached' });
  const rascunho = await (await fetch(`${api}/montar-pauta?dia=${hoje}`, { headers: chefe })).json();
  assert.deepEqual([rascunho.paraDistribuir.filter((x) => x.texto === FAROL).length, rascunho.posicoes.flatMap((x) => x.demandas).filter((x) => x.texto === FAROL).length], [1, 0], 'o desfazer devolve à lista');
  assert.deepEqual(erros, [], 'sem erro na página');
  await ctx.close();

  // no celular: o aviso aparece à vista de quem tocou no "+" do último cartão
  const cel = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'light' });
  const [RODAPE] = maisProducoes(db, 'prod-celular', dia, ['Zum Zum do Bairro']);
  await cel.ctx.route((u) => u.pathname === '/api/montar-pauta/escolher', async (r) => {
    await outraEscolhe(RODAPE, 'g-rui');
    await r.continue();
  });
  await cel.p.goto(`${url}#/pauta/montar/${dia}`);
  const todas = cel.p.locator('section[aria-label="Em produção"] .coluna-todas');
  await cel.p.locator('section[aria-label="Em produção"] .coluna-claquete').first().waitFor();
  if (await todas.count()) await todas.click();
  const mais390 = cel.p.locator('section[aria-label="Em produção"] .coluna-claquete', { hasText: RODAPE }).locator('.coluna-mais');
  await mais390.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await mais390.click();
  await jaEsta(cel.p).waitFor();
  await cel.p.waitForTimeout(400);
  const caixa = await jaEsta(cel.p).boundingBox();
  assert.ok(caixa.y >= 0 && caixa.y + caixa.height <= 844, `o aviso fora da tela: ${caixa.y}`);
  // sem o "Desfazer", o × vai para a ponta: a mesma margem do texto à esquerda
  const margens = await jaEsta(cel.p).evaluate((c) => {
    const { left, right } = c.getBoundingClientRect();
    return [c.querySelector('.desfazer-texto').getBoundingClientRect().left - left, right - c.querySelector('.desfazer-fechar svg').getBoundingClientRect().right];
  });
  assert.ok(Math.abs(margens[0] - margens[1]) <= 1.5, `o × fora da ponta: ${margens.map(Math.round)}`);
  await cel.ctx.close();
}

/** Duas claquetes escolhidas em seguida com o servidor lento (3 s): nenhuma volta para a lista a caminho (o segundo
    clique nela gravava duas); a que falha volta, e a desfeita também. No "+" do Montar e no "Pôr em…" da Pauta. */
async function comOServidorLento(navegador, url, api, db) {
  const dia = mais(hoje, 5);
  const [ARRAIAL, FEIRA, CIRCO, BAZAR] = ['Arraial do Bairro', 'Feira do Largo', 'Circo da Praça', 'Bazar da Rua'].map((nome) => `${nome} ${diaMes(dia)}`);
  const em = sp(mais(hoje, -1), '11:00');
  const agora = new Date().toISOString();
  [ARRAIAL, FEIRA, CIRCO, BAZAR].forEach((claquete, i) =>
    db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, card_id, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(`prod-lento-${i}`, claquete, '', 'entrada', em, null, agora, agora),
  );
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  let falhar = false;
  const devagar = async (r) => {
    await new Promise((ok) => setTimeout(ok, 3000));
    if (falhar) await r.fulfill({ status: 500, json: { erro: 'O servidor não gravou.' } });
    else await r.continue();
  };
  await ctx.route((u) => u.pathname === '/api/montar-pauta/escolher' || u.pathname === '/api/pauta/escalar', devagar);
  const gravou = (caminho) => p.waitForResponse((r) => new URL(r.url()).pathname === caminho, { timeout: 15000 });

  // o "Pôr em…" do "para escalar", na Pauta
  const paraEscalar = p.locator('.pauta-para-escalar');
  const naLista = (nome) => paraEscalar.locator('.coluna-claquete', { hasText: nome });
  const porComORui = (nome) => escolherNoBalao(naLista(nome).locator('.mover-menu'), { label: 'Rui Teixeira' });
  await mostrarTodas(p);
  await naLista(BAZAR).waitFor();
  await porComORui(CIRCO);
  await p.waitForTimeout(500);
  await porComORui(BAZAR);
  await naoVolta(p, naLista(BAZAR), 5000, 'para escalar');
  await p.waitForFunction(([a, b]) => [a, b].every((nome) => [...document.querySelectorAll('.pauta-turno-editor[data-editor="Rui Teixeira"] .pauta-texto')].some((e) => e.textContent.includes(nome))), [CIRCO, BAZAR]);
  assert.equal(await naLista(CIRCO).count() + (await naLista(BAZAR).count()), 0, 'as duas fora do "para escalar"');

  // o "+" do Montar a pauta
  await p.goto(`${url}#/pauta/montar/${dia}`);
  const das = p.locator('section[aria-label="Em produção"]');
  const distribuir = p.locator('section[aria-label="Para distribuir"]');
  const nasProducoes = (nome) => das.locator('.coluna-claquete', { hasText: nome });
  const gravadas = async () => (await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json()).paraDistribuir.map((d) => d.texto).sort();
  await nasProducoes(FEIRA).waitFor();
  await nasProducoes(ARRAIAL).locator('.coluna-mais').click();
  await p.waitForTimeout(500);
  await nasProducoes(FEIRA).locator('.coluna-mais').click();
  await naoVolta(p, nasProducoes(FEIRA), 6500, 'das Produções');
  assert.deepEqual(await gravadas(), [ARRAIAL, FEIRA].sort(), 'cada uma uma vez em "Para distribuir"');

  // a desfeita volta
  await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).getByRole('button', { name: /^Tirar .* de Para distribuir$/ }).click();
  await nasProducoes(FEIRA).waitFor();

  // a que não gravou volta
  falhar = true;
  const falhou = gravou('/api/montar-pauta/escolher');
  await nasProducoes(FEIRA).locator('.coluna-mais').click();
  await nasProducoes(FEIRA).waitFor({ state: 'detached' });
  await falhou;
  await nasProducoes(FEIRA).waitFor();
  assert.deepEqual(await gravadas(), [ARRAIAL], 'a que falhou não foi gravada');

  // a que gravou e ficou sem resposta (a rede caiu) aparece em "Para distribuir", sem recarregar a página
  falhar = false;
  const semResposta = async (r) => (await r.fetch(), await new Promise((ok) => setTimeout(ok, 1500)), await r.abort());
  const doEscolher = (u) => u.pathname === '/api/montar-pauta/escolher';
  await p.route(doEscolher, semResposta);
  const perdida = p.waitForEvent('requestfailed', (r) => doEscolher(new URL(r.url())));
  await nasProducoes(FEIRA).locator('.coluna-mais').click();
  await perdida;
  await p.waitForTimeout(1500);
  await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).waitFor({ timeout: 5000 });
  await nasProducoes(FEIRA).waitFor({ state: 'detached' });
  assert.deepEqual(await gravadas(), [ARRAIAL, FEIRA].sort(), 'a sem resposta foi gravada uma vez');
  await p.unroute(doEscolher, semResposta);
  await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).getByRole('button', { name: /^Tirar .* de Para distribuir$/ }).click();
  await nasProducoes(FEIRA).waitFor();
  assert.deepEqual(await gravadas(), [ARRAIAL]);

  // sem rede também para reler: ela aparece quando a rede volta, e o recado escrito nesse meio fica e é gravado
  const semRede = async (r) => r.abort();
  const doDia = (u) => u.pathname === '/api/montar-pauta';
  await p.route(doEscolher, semResposta);
  await p.route(doDia, semRede);
  const outraPerdida = p.waitForEvent('requestfailed', (r) => doEscolher(new URL(r.url())));
  await nasProducoes(FEIRA).locator('.coluna-mais').click();
  await outraPerdida;
  await p.waitForTimeout(1500);
  assert.equal(await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).count(), 0, 'sem rede, a tela fica como estava');
  await p.getByRole('button', { name: '+ recado' }).click();
  await p.keyboard.type('Recado sem rede');
  await p.getByRole('button', { name: 'tentar de novo' }).waitFor();
  await p.unroute(doEscolher, semResposta);
  await p.unroute(doDia, semRede);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).waitFor({ timeout: 5000 });
  await p.getByRole('button', { name: 'tentar de novo' }).waitFor({ state: 'detached' });
  const recado = (await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json()).recado;
  assert.equal(recado, 'Recado sem rede');
  assert.deepEqual(await gravadas(), [ARRAIAL, FEIRA].sort(), 'a sem resposta foi gravada uma vez, e a releitura não a tirou');
  await distribuir.locator('.coluna-claquete', { hasText: FEIRA }).getByRole('button', { name: /^Tirar .* de Para distribuir$/ }).click();
  await nasProducoes(FEIRA).waitFor();

  // só o recado escrito sem rede, sem nenhuma leitura no meio: é gravado uma vez quando a rede volta, e o aviso sai
  const gravacoes = [];
  p.on('request', (r) => r.method() === 'PUT' && doDia(new URL(r.url())) && gravacoes.push(r.postDataJSON().recado));
  await p.route(doDia, semRede);
  await p.getByText('Recado sem rede', { exact: true }).click();
  await p.keyboard.press('End');
  await p.keyboard.type(' de novo');
  await p.getByRole('button', { name: 'tentar de novo' }).waitFor();
  await p.unroute(doDia, semRede);
  gravacoes.length = 0;
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.getByRole('button', { name: 'tentar de novo' }).waitFor({ state: 'detached', timeout: 5000 });
  await p.waitForTimeout(1500);
  assert.deepEqual(gravacoes, ['Recado sem rede de novo'], 'gravado uma vez');
  assert.equal((await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json()).recado, 'Recado sem rede de novo');

  // sem rede, sair do dia e voltar: o aviso em português, que sai quando ela volta e o texto é gravado
  const noDia = (d) => p.evaluate((x) => (location.hash = `#/pauta/montar/${x}`), d);
  const voltarARede = async () => (await p.unroute(doDia, semRede), await p.evaluate(() => window.dispatchEvent(new Event('online'))));
  const escreverNoRecado = async (antes, mais) => {
    await p.getByText(antes, { exact: true }).click();
    await p.keyboard.press('End');
    await p.keyboard.type(mais);
    await p.getByRole('button', { name: 'tentar de novo' }).waitFor();
  };
  const oRecado = async () => (await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json()).recado;
  const outroDia = mais(dia, 1);
  await p.route(doDia, semRede);
  await escreverNoRecado('Recado sem rede de novo', ' e fora');
  await noDia(outroDia);
  await p.locator('.pauta-falha').waitFor();
  await noDia(dia);
  await p.locator('.montar-erro', { hasText: /^Sem conexão\. Tente de novo quando a internet voltar\.$/ }).waitFor();
  assert.doesNotMatch(await p.locator('body').innerText(), /failed to fetch/i);
  await voltarARede();
  await p.waitForFunction(() => !document.querySelector('.montar-erro'), null, { timeout: 5000 });
  assert.equal(await oRecado(), 'Recado sem rede de novo e fora');

  // trocar de dia sem rede: na volta, o de antes é gravado e o novo abre sozinho
  await p.route(doDia, semRede);
  await escreverNoRecado('Recado sem rede de novo e fora', ' outra vez');
  await noDia(outroDia);
  await p.locator('.pauta-falha').waitFor();
  await voltarARede();
  await p.locator('.pauta-falha').waitFor({ state: 'detached', timeout: 5000 });
  await p.locator('.montar-dia').waitFor();
  assert.equal(await p.locator('.montar-erro').count(), 0);
  assert.equal(await oRecado(), 'Recado sem rede de novo e fora outra vez');
  falhar = true;

  // a que não gravou volta também ao "para escalar"
  await p.goto(`${url}#/pauta/dia/${hoje}`);
  await mostrarTodas(p);
  await naLista(FEIRA).waitFor();
  const falhouNaPauta = gravou('/api/pauta/escalar');
  await porComORui(FEIRA);
  await naLista(FEIRA).waitFor({ state: 'detached' });
  await falhouNaPauta;
  await naLista(FEIRA).waitFor();
  assert.deepEqual(erros, [], 'sem erro na página');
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
    await soltaSemLevar(navegador, s.url);
    await noComputador(navegador, s.url, s.api);
    await codigoDasVersoes(navegador, s.url, s.db);
    await comOServidorLento(navegador, s.url, s.api, s.db);
    await outraPessoa(navegador, s.url, s.api, s.db);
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
