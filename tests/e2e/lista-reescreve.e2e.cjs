// Ponta a ponta da lista que reescreve o roteiro (#339), rodado à parte do vitest: `npm run e2e:lista-reescreve`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a Produção
// (fictícia) do "VC NO REALITY 1/12", com as artes do card ligadas ao roteiro na fila, e um card criado à mão (sem
// roteiro). Confere, no computador e no celular, no claro e no escuro:
// 1. na lista da revisão, o clique no TEXTO da arte abre a edição ali mesmo; o Enter grava, e a marca no texto do
//    roteiro muda na hora (pela sala ao vivo), com o desfazer; o número com a bolinha marca a arte como feita;
// 2. pelo teclado (no computador): o Tab chega à bolinha e ao texto, o Enter abre o campo, o Esc desiste e devolve o
//    foco; o Espaço na bolinha marca; o leitor de tela ouve o que cada botão faz (o aria-label e o aria-pressed);
// 3. no card aberto, a designer do card renomeia e o texto do roteiro muda; o editor vê a lista só para ler;
// 4. o administrador sem a ligação de designer renomeia no card sem roteiro (a lista é a fonte), e a linha do tempo diz
//    "mudou a arte na lista";
// 5. (#387) o riscado da lista da revisão sai quando a revisão envia, para quem está nela, e a versão seguinte chega limpa.
// Com CAPTURAS=<pasta>, guarda as capturas. Com SO_CAPTURAS=1, não confere nada (as capturas de antes, noutra versão).
//
// Nomes, e-mails, domínios e ids fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:lista-reescreve
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:lista-reescreve');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_CAPTURAS = !!process.env.SO_CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'VC NO REALITY 1/12';
const A_MAO = 'CARD A MAO 2/12';
const ARTES_DO_CARD = ['A PARTIR DO DIA 2 DE DEZEMBRO', 'VOCÊ NO REALITY', 'QRCODES DO REALITY', 'SORTEIO 13 DE DEZEMBRO'];
const linha = (id, claquete, artes) => ({ id, fields: { card_ID: '', claquete, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima","Lia Moraes"]', artes: artes.join(' | '), praca: null, filme: null, data_entrada: sp(hoje, '08:10') } });
const ARTE = [linha('recArteReality', CLAQUETE, ARTES_DO_CARD), linha('recArteAMao', A_MAO, ['ARTE FEITA NO TRELLO', 'OUTRA ARTE'])];
const DESIGNERS = [
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } },
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } },
];
const P = (...partes) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', grupo: null, obs: '', sugerido: false } }] })),
});
const DOC = {
  type: 'doc',
  content: [
    P({ a: 'A PARTIR DO DIA 2 DE DEZEMBRO', id: 'b1' }, '... TODO MUNDO COM O CELULAR NA MÃO, HEIN?'),
    P('EU TÔ FALANDO DE ', { a: 'VOCÊ NO REALITY', id: 'b2' }, ': UMA CHANCE EXTRA PRA ENTRAR NO REALITY 27.'),
    P('DURANTE A NOSSA PROGRAMAÇÃO, ', { a: 'QRCODES DO REALITY', id: 'b3' }, ' VÃO APARECER NA TELA.'),
    P('DIA 13 DE DEZEMBRO, NO DOMINGO, VAI TER UM SORTEIO. (', { a: 'SORTEIO 13 DE DEZEMBRO', id: 'b4' }, ')'),
  ],
};
const como = (s, email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });

/** #387: o card (fictício) do envio da revisão, e o texto da versão seguinte, com o nome que a revisão deu. */
const CARD_FICTICIO = 'c0ffee000000000000000387';
const DOC_RENOMEADO = { ...DOC, content: DOC.content.map((p, i) => (i === 3 ? P('DIA 13 DE DEZEMBRO, NO DOMINGO, VAI TER UM SORTEIO. (', { a: 'SORTEIO NO DOMINGO 13/12', id: 'b4' }, ')') : p)) };

/** O roteiro na fila com um texto, sem mexer na Produção. */
async function roteiroComODoc(s, id, doc) {
  const meta = { claquete: CLAQUETE, titulo: 'Você no Reality', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await como(s, LIA)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: sp(hoje, '08:00'), atualizadoEm: new Date().toISOString() }, nArtes: 4 }) });
  assert.ok(r.ok, `o roteiro: ${r.status}`);
}

/** O roteiro na fila, ligado à Produção (um por rodada: a anterior o renomeou), e as artes do card como no começo. */
async function roteiroNovo(s, id) {
  const meta = { claquete: CLAQUETE, titulo: 'Você no Reality', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await como(s, LIA)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: sp(hoje, '08:00'), atualizadoEm: new Date().toISOString() }, nArtes: 4 }) });
  assert.ok(r.ok, `o roteiro: ${r.status}`);
  s.db.prepare("UPDATE producoes SET roteiro_id = ?, texto_visto = NULL, artes_renomeadas = '{}', artes_marcadas = '[]', artes_mudadas = '[]' WHERE claquete = ?").run(id, CLAQUETE);
  s.db.prepare("UPDATE producoes SET artes_renomeadas = '{}' WHERE claquete = ?").run(A_MAO);
}

async function abrir(navegador, s, { tema, celular, email, hash }) {
  const ctx = await navegador.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1 }),
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}${hash}`);
  return { ctx, p, erros };
}

const capturar = async (p, nome, alvo = null) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  if (alvo) {
    await alvo.scrollIntoViewIfNeeded();
    const b = await alvo.boundingBox();
    const v = p.viewportSize();
    const x = Math.max(0, b.x - 12);
    const y = Math.max(0, b.y - 12);
    await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), clip: { x, y, width: Math.min(v.width - x, b.width + 24), height: Math.min(v.height - y, b.height + 24) } });
  } else await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** 1 e 2: a lista da revisão. */
async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `revisão, ${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `roteiro-lista-${nome}`;
  await roteiroNovo(s, id);
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email: LIA, hash: `#/r/${id}` });
  await p.waitForSelector('.texto u.arte[data-id="b4"]', { timeout: 45000 });
  const artes = p.locator('.artes-da-revisao');
  const sorteio = artes.locator('[data-parte="pedido"] li.pa-arte[data-arte="SORTEIO 13 DE DEZEMBRO"]');
  await sorteio.waitFor({ timeout: 30000 });
  await p.waitForTimeout(600);
  await capturar(p, `01-revisao-lista-${nome}`, artes);
  if (SO_CAPTURAS) return void (await ctx.close());

  // a bolinha e o texto são botões, cada um com o que faz para o leitor de tela
  const bolinha = sorteio.locator('button.b');
  assert.equal(await bolinha.getAttribute('aria-label'), 'Arte 4, SORTEIO 13 DE DEZEMBRO: marcar como feita', `${onde}: o que a bolinha faz`);
  assert.equal(await bolinha.getAttribute('aria-pressed'), 'false', `${onde}: a bolinha, por fazer`);
  const texto = sorteio.locator('button.txt');
  assert.equal(await texto.getAttribute('aria-label'), 'Mudar o texto da arte 4: SORTEIO 13 DE DEZEMBRO', `${onde}: o que o texto faz`);

  // #377: outra pessoa na sala, com a revisão aberta ao mesmo tempo
  const outra = await abrir(navegador, s, { tema, celular, email: CHEFE, hash: `#/r/${id}` });
  await outra.p.waitForSelector('.texto u.arte[data-id="b4"]', { timeout: 45000 });
  await outra.p.waitForTimeout(1500);

  // 1. o clique no texto abre o campo ali mesmo, com o nome; o Enter grava; o texto do roteiro muda na hora
  await texto.click();
  const campo = sorteio.locator('input.pa-arte-campo');
  await campo.waitFor({ timeout: 3000 });
  assert.equal(await campo.inputValue(), 'SORTEIO 13 DE DEZEMBRO', `${onde}: o campo com o nome`);
  assert.equal(await sorteio.evaluate((l) => l.classList.contains('marcada')), false, `${onde}: o clique no texto não marca`);
  await campo.fill('SORTEIO NO DOMINGO 13/12');
  await capturar(p, `05-revisao-editando-${nome}`, artes);
  await campo.press('Enter');
  const novo = artes.locator('[data-parte="pedido"] li.pa-arte[data-arte="SORTEIO NO DOMINGO 13/12"]');
  await novo.waitFor({ timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('.texto u.arte[data-id="b4"]')?.textContent === 'SORTEIO NO DOMINGO 13/12', null, { timeout: 8000 });
  await p.locator('.desfazer', { hasText: 'virou' }).waitFor({ timeout: 3000 });
  // #371: no texto, o nome de antes riscado logo antes do novo (fora do texto), sem a marca "mudou" (quem renomeou está aqui)
  // (a rodada de antes renomeou e desfez no card a primeira arte, que pode vir riscada também: esta é a do b4)
  const riscado = p.locator('.texto del.troca-riscada.arte-antes-no-texto:has(+ u.arte[data-id="b4"])');
  await riscado.waitFor({ timeout: 5000 });
  assert.equal(await riscado.innerText(), 'SORTEIO 13 DE DEZEMBRO', `${onde}: o nome de antes riscado`);
  assert.equal(await p.locator('.texto u.arte[data-id="b4"] + .arte-mudou-no-texto').count(), 0, `${onde}: sem a marca "mudou"`);
  await p.locator('.texto u.arte[data-id="b4"]').scrollIntoViewIfNeeded();
  await capturar(p, `06-revisao-renomeada-${nome}`);
  // a linha do tempo: quem mudou, de onde e o antes e o depois
  await p.waitForFunction(() => /mudou a arte na lista: SORTEIO 13 DE DEZEMBRO → SORTEIO NO DOMINGO 13\/12/.test(document.querySelector('.info-da-revisao')?.textContent ?? ''), null, { timeout: 8000 });
  // o desfazer devolve o nome, no texto também
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForFunction(() => document.querySelector('.texto u.arte[data-id="b4"]')?.textContent === 'SORTEIO 13 DE DEZEMBRO', null, { timeout: 8000 });
  await sorteio.waitFor({ timeout: 5000 });
  // o desfazer tira o riscado (#377: de quem está na sala também), sem a marca "mudou"
  await riscado.waitFor({ state: 'detached', timeout: 5000 });
  const riscadoNa = (pagina) => pagina.locator('.texto del.troca-riscada.arte-antes-no-texto:has(+ u.arte[data-id="b4"])');
  await riscadoNa(outra.p).waitFor({ state: 'detached', timeout: 15000 });
  assert.equal(await p.locator('.texto .arte-mudou-no-texto').count(), 0, `${onde}: o desfazer não deixa a marca "mudou"`);
  // #377: quem abre depois também vê o riscado (o renomeio da lista da revisão de novo, pelo mesmo pedido da tela); o
  // desfazer de outra pessoa o tira de quem está na revisão
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  const renomearPelaRevisao = (corpo) => como(s, LIA)('/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, daRevisao: true, ...corpo }) });
  assert.equal((await renomearPelaRevisao({ arte: 'SORTEIO 13 DE DEZEMBRO', nome: 'SORTEIO NO DOMINGO 13/12' })).status, 200, `${onde}: o renomeio de novo`);
  // o riscado é para todos: chega na hora para quem está na sala
  await riscadoNa(outra.p).waitFor({ timeout: 15000 });
  assert.equal(await riscadoNa(outra.p).innerText(), 'SORTEIO 13 DE DEZEMBRO', `${onde}: o riscado para quem está na sala`);
  assert.equal(await outra.p.locator('.texto u.arte[data-id="b4"] + .arte-mudou-no-texto').count(), 0, `${onde}: sem a marca "mudou" para quem está na sala`);
  await outra.p.locator('.texto u.arte[data-id="b4"]').scrollIntoViewIfNeeded();
  await outra.p.waitForTimeout(400);
  await capturar(outra.p, `10-revisao-riscado-na-sala-${nome}`);
  const depois = await outra.ctx.newPage();
  await depois.goto(`${s.url}#/r/${id}`);
  await riscadoNa(depois).waitFor({ timeout: 30000 });
  assert.equal(await riscadoNa(depois).innerText(), 'SORTEIO 13 DE DEZEMBRO', `${onde}: o riscado para quem abre depois`);
  await depois.locator('.texto u.arte[data-id="b4"]').scrollIntoViewIfNeeded();
  await depois.waitForTimeout(400);
  await capturar(depois, `11-revisao-riscado-depois-${nome}`);
  assert.equal((await renomearPelaRevisao({ arte: 'SORTEIO NO DOMINGO 13/12', nome: 'SORTEIO 13 DE DEZEMBRO', desfazer: true })).status, 200, `${onde}: o desfazer`);
  await riscadoNa(depois).waitFor({ state: 'detached', timeout: 15000 });
  await riscadoNa(outra.p).waitFor({ state: 'detached', timeout: 15000 });
  await riscado.waitFor({ state: 'detached', timeout: 15000 });
  await sorteio.waitFor({ timeout: 8000 });
  await depois.close();
  assert.deepEqual(outra.erros, [], `${onde}: sem erros na página de quem está na sala`);
  await outra.ctx.close();

  // a bolinha marca (e desmarca)
  await sorteio.locator('button.b').click();
  await p.locator('.artes-da-revisao li.pa-arte.marcada[data-arte="SORTEIO 13 DE DEZEMBRO"]').waitFor({ timeout: 5000 });
  assert.equal(await sorteio.locator('button.b').getAttribute('aria-pressed'), 'true', `${onde}: a bolinha, feita`);
  await sorteio.locator('button.b').click();
  await p.locator('.artes-da-revisao li.pa-arte.marcada[data-arte="SORTEIO 13 DE DEZEMBRO"]').waitFor({ state: 'detached', timeout: 5000 });

  if (!celular) {
    // 2. pelo teclado: o Enter no texto abre o campo com o foco; o Esc desiste e o foco volta ao texto
    const qr = artes.locator('li.pa-arte[data-arte="QRCODES DO REALITY"]');
    await qr.locator('button.b').focus();
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Mudar o texto da arte 3: QRCODES DO REALITY', `${onde}: o Tab vai da bolinha ao texto`);
    await p.keyboard.press('Enter');
    await qr.locator('input.pa-arte-campo').waitFor({ timeout: 3000 });
    assert.equal(await p.evaluate(() => document.activeElement?.classList.contains('pa-arte-campo')), true, `${onde}: o foco no campo`);
    await p.keyboard.type(' NA TELA');
    await p.keyboard.press('Escape');
    await qr.locator('input.pa-arte-campo').waitFor({ state: 'detached', timeout: 3000 });
    await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Mudar o texto da arte 3: QRCODES DO REALITY', null, { timeout: 2000 });
    assert.equal(await p.locator('.texto u.arte[data-id="b3"]').textContent(), 'QRCODES DO REALITY', `${onde}: o Esc não muda nada`);
    // o Espaço na bolinha marca
    await qr.locator('button.b').focus();
    await p.keyboard.press('Space');
    await artes.locator('li.pa-arte.marcada[data-arte="QRCODES DO REALITY"]').waitFor({ timeout: 5000 });
    await p.keyboard.press('Space');
    await artes.locator('li.pa-arte.marcada[data-arte="QRCODES DO REALITY"]').waitFor({ state: 'detached', timeout: 5000 });
  }
  // #387: o riscado da lista da revisão dura até o envio. A revisão renomeia de novo (o riscado volta), envia (o
  // reenvio que ficou com o card, o "herdado") e o riscado sai, para quem está nela também; a versão seguinte chega limpa
  const producaoDaRevisao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  const pelaRevisao = (corpo) => como(s, LIA)('/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao: producaoDaRevisao, daRevisao: true, ...corpo }) });
  assert.equal((await pelaRevisao({ arte: 'SORTEIO 13 DE DEZEMBRO', nome: 'SORTEIO NO DOMINGO 13/12' })).status, 200, `${onde}: o renomeio antes do envio`);
  await riscado.waitFor({ timeout: 15000 });
  await p.locator('.texto u.arte[data-id="b4"]').scrollIntoViewIfNeeded();
  await capturar(p, `12-revisao-riscado-antes-do-envio-${nome}`);
  s.db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'herdado', ?, ?, NULL, '[]', ?, ?, 'Lia Moraes')").run(id, CARD_FICTICIO, `https://trello.com/c/${CARD_FICTICIO}`, new Date().toISOString(), LIA);
  const enviou = await como(s, LIA)(`/roteiros/${id}/trello`, { method: 'POST', body: '{}' });
  assert.equal(enviou.status, 200, `${onde}: o envio da revisão`);
  await riscado.waitFor({ state: 'detached', timeout: 15000 });
  await capturar(p, `13-revisao-depois-do-envio-${nome}`);
  // a versão seguinte (a V2 que fica com o card) chega sem o riscado
  const v2 = `${id}-v2`;
  await roteiroComODoc(s, v2, DOC_RENOMEADO);
  const herdou = await como(s, LIA)(`/roteiros/${v2}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: id }) });
  assert.equal(herdou.status, 200, `${onde}: a V2 herda o card`);
  const versao2 = await ctx.newPage();
  await versao2.goto(`${s.url}#/r/${v2}`);
  await versao2.waitForSelector('.texto u.arte[data-id="b4"]', { timeout: 45000 });
  await versao2.locator('.artes-da-revisao li.pa-arte').first().waitFor({ timeout: 30000 });
  await versao2.waitForTimeout(1500);
  assert.equal(await versao2.locator('.texto del.troca-riscada.arte-antes-no-texto').count(), 0, `${onde}: a V2 sem o riscado`);
  await versao2.locator('.texto u.arte[data-id="b4"]').scrollIntoViewIfNeeded();
  await capturar(versao2, `14-versao-seguinte-sem-riscado-${nome}`);
  await versao2.close();
  // de volta, para a próxima rodada (o nome do card)
  assert.equal((await pelaRevisao({ arte: 'SORTEIO NO DOMINGO 13/12', nome: 'SORTEIO 13 DE DEZEMBRO', desfazer: true })).status, 200, `${onde}: o nome de volta`);

  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  console.log(`ok (${onde}): o texto edita, o roteiro muda na hora, o desfazer, a bolinha marca${celular ? '' : ', e o teclado'}, e o riscado sai no envio`);
}

/** Abre o card de uma claquete nas Produções. */
async function abrirOCard(p, claquete) {
  const c = p.locator('.prod-card', { hasText: claquete }).first();
  await c.waitFor({ timeout: 30000 });
  await c.scrollIntoViewIfNeeded();
  await c.locator('.prod-claquete').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached', timeout: 20000 });
  await p.waitForTimeout(700);
  return painel;
}

/** 3 e 4: o card aberto, nas duas visões (designer e editor) e para o administrador sem a ligação. */
async function noCard(navegador, s, { tema, celular }) {
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `roteiro-card-${nome}`;
  await roteiroNovo(s, id);
  for (const [visao, email] of [['designer', LIA], ['editor', EDU], ['admin', CHEFE]]) {
    const onde = `card (${visao}), ${celular ? 'celular' : 'computador'}, ${tema}`;
    const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, email, hash: '#/designer/producoes' });
    const painel = await abrirOCard(p, visao === 'admin' ? A_MAO : CLAQUETE);
    const secao = painel.locator('.cu-secao[data-secao="artes"]');
    // o editor vê as Artes recolhidas ao lado: abre para a captura
    if (!(await secao.locator('.pa-arte').first().isVisible())) {
      await secao.locator('.cu-secao-cab, .cu-secao-titulo, button').first().click();
      await p.waitForTimeout(600);
    }
    await capturar(p, `0${visao === 'designer' ? 2 : visao === 'editor' ? 3 : 4}-card-${visao}-${nome}`);
    if (!SO_CAPTURAS) {
      if (visao === 'editor') {
        // o editor vê a lista só para ler: nem o texto nem a bolinha são botões
        assert.equal(await secao.locator('button.txt, button.b').count(), 0, `${onde}: só para ler`);
      } else {
        const primeira = visao === 'admin' ? 'ARTE FEITA NO TRELLO' : 'A PARTIR DO DIA 2 DE DEZEMBRO';
        const novo = visao === 'admin' ? 'ARTE ACERTADA NA LISTA' : 'A PARTIR DE 2/12';
        const li = secao.locator(`li.pa-arte[data-arte="${primeira}"]`);
        await li.locator('button.txt').click();
        const campo = li.locator('input.pa-arte-campo');
        await campo.waitFor({ timeout: 3000 });
        await campo.fill(novo);
        await capturar(p, `0${visao === 'designer' ? 7 : 8}-card-${visao}-editando-${nome}`);
        await campo.press('Enter');
        await secao.locator(`li.pa-arte[data-arte="${novo}"]`).waitFor({ timeout: 5000 });
        await p.locator('.desfazer', { hasText: 'virou' }).waitFor({ timeout: 3000 });
        if (visao === 'designer') {
          // o texto do roteiro mudou: a cópia da fila guardada
          // (a lista muda na hora; o servidor responde logo depois)
          let r = null;
          for (let i = 0; i < 25 && !/A PARTIR DE 2\/12/.test(JSON.stringify(r?.doc ?? '')); i++) {
            if (r) await p.waitForTimeout(200);
            r = await (await como(s, LIA)(`/roteiros/${id}`)).json();
          }
          assert.match(JSON.stringify(r.doc), /"text":"A PARTIR DE 2\/12","marks":\[\{"type":"arte","attrs":\{"id":"b1"/, `${onde}: a marca no texto do roteiro`);
          // #371: na revisão, o nome de antes riscado ao lado do novo, com a marca "mudou"
          const rev = await ctx.newPage();
          await rev.goto(`${s.url}#/r/${id}`);
          const riscado = rev.locator('.texto del.troca-riscada.arte-antes-no-texto:has(+ u.arte[data-id="b1"])');
          await riscado.waitFor({ timeout: 30000 });
          assert.equal(await riscado.innerText(), 'A PARTIR DO DIA 2 DE DEZEMBRO', `${onde}: o nome de antes riscado na revisão`);
          // #391: a marca "mudou" no meio do texto virou o title do riscado
          assert.equal(await rev.locator('.texto .arte-mudou-no-texto').count(), 0, `${onde}: sem a marca "mudou" no meio do texto`);
          assert.match(await riscado.getAttribute('title'), /mudou no card em .* · antes: /, `${onde}: de onde e o nome de antes no title do riscado`);
          await rev.waitForTimeout(600);
          await capturar(rev, `09-revisao-riscado-do-card-${nome}`);
          await rev.close();
        } else {
          // o administrador sem a ligação: a linha do tempo diz quem mudou na lista
          await p.waitForFunction(() => /mudou a arte na lista: ARTE FEITA NO TRELLO → ARTE ACERTADA NA LISTA/.test(document.querySelector('[role="dialog"]')?.textContent ?? ''), null, { timeout: 8000 });
          // e a bolinha marca
          await secao.locator(`li.pa-arte[data-arte="${novo}"] button.b`).click();
          await secao.locator(`li.pa-arte.marcada[data-arte="${novo}"]`).waitFor({ timeout: 5000 });
          await secao.locator(`li.pa-arte[data-arte="${novo}"] button.b`).click();
          await secao.locator(`li.pa-arte.marcada[data-arte="${novo}"]`).waitFor({ state: 'detached', timeout: 5000 });
        }
        await capturar(p, `0${visao === 'designer' ? 7 : 8}-card-${visao}-renomeada-${nome}`);
        // de volta, para a próxima rodada (a caixinha que já fechou: o mesmo pedido do desfazer)
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click().catch(() => {});
        await secao.locator(`li.pa-arte[data-arte="${primeira}"]`).waitFor({ timeout: 5000 }).catch(async () => {
          await como(s, email)('/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao: s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(visao === 'admin' ? A_MAO : CLAQUETE).id, arte: novo, nome: primeira, desfazer: true }) });
        });
        if (visao === 'designer') {
          // #377: o desfazer da caixinha volta ao nome que o texto tinha: nem a marca "mudou" na lista, nem o riscado
          await p.waitForTimeout(800);
          assert.equal(await secao.locator(`li.pa-arte[data-arte="${primeira}"] .prod-mudou`).count(), 0, `${onde}: o desfazer não deixa a marca "mudou" no card`);
          const rev = await ctx.newPage();
          await rev.goto(`${s.url}#/r/${id}`);
          await rev.waitForSelector('.texto u.arte[data-id="b1"]', { timeout: 45000 });
          await rev.waitForTimeout(1500);
          assert.equal(await rev.locator('.texto del.troca-riscada.arte-antes-no-texto').count(), 0, `${onde}: o desfazer não deixa o riscado`);
          assert.equal(await rev.locator('.texto .arte-mudou-no-texto').count(), 0, `${onde}: nem a marca "mudou" no texto`);
          await rev.close();
        }
      }
      assert.deepEqual(erros, [], `${onde}: sem erros na página`);
      console.log(`ok (${onde}): ${visao === 'editor' ? 'a lista só para ler' : 'renomeou na lista'}`);
    }
    await ctx.close();
  }
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const cadastros = criarCadastros(env, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(s, email)('/eu/tour', { method: 'POST' });
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const celular of process.env.SO_CELULAR ? [true] : [false, true])
      for (const tema of ['claro', 'escuro']) {
        await naRevisao(navegador, s, { tema, celular });
        await noCard(navegador, s, { tema, celular });
      }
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
