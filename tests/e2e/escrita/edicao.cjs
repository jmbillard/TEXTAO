// Ponta a ponta da vista da edição (#460, F7), rodado à parte do vitest: `PARTE=edicao npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede). A Marina escreve um roteiro
// inventado (a pasta do MC, um arquivo sem a pasta, os TCs de fala e de imagem), ele é aprovado e vai para a fila, e ela
// muda o texto depois (o texto novo fica em aprovação). A Lia, da edição, abre o último aprovado (`#/roteiros/<id>/envio`):
// - a linha do topo diz "o último aprovado, de hoje às HH:MM" e que há um texto novo em aprovação; a cabeça diz
//   "Roteiro · aprovado"; o texto é o aprovado, no texto corrido, sem o "?" dos palpites e sem o Mandar para aprovar;
// - na lateral, a claquete só para ler (sem o "trocar"), o Material primeiro, o Tempo, as Artes e, por último, a
//   Decupagem com os TCs do texto (#460); a 900 px, na gaveta da Dock (#610), e no celular, a mesma ordem, com a
//   tabela da edição por último, que a Dock mostra e esconde como a Decupagem;
// - na primeira vez, o Material pergunta onde o MC está montado neste computador; guardado, a resposta fica (também
//   depois de recarregar), e o copiar leva o caminho com o ponto na frente; o caminho a confirmar avisa no "Copiado";
// - a Decupagem é uma só: na lateral, todo TC, o de fala e o de imagem, cada um com a origem (a tabela da edição
//   não fica escondida atrás dela); no celular, a tabela da edição, com a origem;
// - o minimapa à esquerda da folha no computador; no celular, nenhum;
// - no celular, o texto primeiro (B-S5, a auditoria de 22/12/2026): a claquete colada em cima da folha e as listas
//   depois dela, na mesma ordem; o Material a um toque na faixa da Dock, que rola até ele. Sem a barra do polegar e sem
//   rolar para o lado. Sem "unha" e sem ✓ verde.
//
// Com CAPTURAS=pasta (densidade 2): 1440 e 390 px, claro e escuro; 900 px, claro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=edicao npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { visual } = require('../variantes.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { aprovadoNoBanco } = require('../aprovado.cjs');
const { assentou } = require('../chegar.cjs');
const { LIA, MARINA, mostrarLista, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=edicao npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const ID = 'escrito-edicao-e2e';
const MONTAGEM = '/Volumes/PROMO_MC';
const PASTA = 'Projects/Main/PROMOCOES/SERIE/INGEST/EPISODIO_03';

const trecho = (tipo, texto, confirmado = true) => ({ type: 'paragraph', attrs: { tipo, confirmado }, content: [{ type: 'text', text: texto }] });
const APROVADO = {
  type: 'doc',
  content: [
    trecho('producao', 'MATERIAL DISPONÍVEL NO MC, CAMINHO:'),
    trecho('producao', 'Projects / Main / PROMOCOES / SERIE / INGEST / EPISODIO_03'),
    trecho('producao', 'Arquivos: SERIE_EPISODIO_03_v2.mxf'),
    trecho('edicao', '00:02 Cenas do porto de madrugada', false),
    trecho('locucao', 'QUANDO O NAVIO ATRACA, A FISCALIZAÇÃO JÁ ESTÁ DE OLHO.', false),
    trecho('sonora', '03:00 Clara Dias: Nosso banco de dados tem mais de mil registros.', false),
    trecho('edicao', '13:13 Zoom no colete da fiscalização'),
    trecho('locucao', 'NO DOMINGO, NO PROGRAMA.'),
  ],
};
const VIVO = { type: 'doc', content: [...APROVADO.content, trecho('locucao', 'TEXTO NOVO, AINDA EM APROVAÇÃO.')] };

async function entrar(navegador, url, { tema = 'light', celular = false, largura = 1440, contexto } = {}) {
  const aparelho = celular ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } : { viewport: { width: largura, height: 900 } };
  const ctx = contexto ?? (await navegador.newContext({ ...aparelho, colorScheme: tema, permissions: ['clipboard-read', 'clipboard-write'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) }));
  if (!contexto) {
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  }
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${ID}/envio`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita');
  // #610: até 1180 px (fora do celular), as listas ficam na gaveta da Dock, fechada de começo (#612: a lateral desenha
  // só as listas à vista)
  await p.waitForSelector(!celular && largura <= 1180 ? 'main.escrita[data-gaveta]' : '.material-do-roteiro', { state: 'attached' });
  return { ctx, p, erros };
}
const capturar = async (p, nome, inteira = false) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
};
/** Os cartões à vista na lateral, na ordem da tela (de cima para baixo), sem o número da conta. */
const titulosDaLateral = (p) =>
  p.locator('.escrita-lado > .vaga-y > .vaga-dentro > *').evaluateAll((els) =>
    els
      .filter((e) => e.getBoundingClientRect().height > 0)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((e) => (e.classList.contains('claquete-da-escrita') ? 'Claquete' : (e.querySelector('.hoje-bloco-titulo, h2, h3')?.textContent ?? '').trim().replace(/\s*\d+$/, ''))),
  );
/** A ordem dos cartões da edição, a mesma em toda largura (a claquete, que muda de lugar com a largura, fica de fora). */
const CARTOES_DA_EDICAO = ['Material', 'Tempo', 'Artes', 'Decupagem'];

async function noComputador(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await entrar(navegador, url, { tema });
  const aviso = await p.locator('.escrita-do-envio').innerText();
  assert.match(aviso, /Você está lendo o último aprovado, de hoje às \d{1,2}h(\d\d)?: a versão que vale para a edição\./);
  assert.match(aviso, /Há um texto novo em aprovação: ele chega aqui quando for aprovado\./);
  assert.match(await p.locator('.folha-escrita-sobre').innerText(), /Roteiro · aprovado$/i);
  // B-F5 (auditoria de 22/12/2026): o aviso empurra a Dock para baixo, e ela termina antes do rodapé, com a sombra
  await assentou(p);
  const dock = await p.evaluate(() => ({ fim: document.querySelector('.dock-do-editor').getBoundingClientRect().bottom, rodape: document.querySelector('.rodape-da-escrita').getBoundingClientRect().top }));
  assert.ok(dock.fim <= dock.rodape - 8, `a Dock termina antes do rodapé (${JSON.stringify(dock)})`);
  // B-S6: o envio não se edita aqui; sem o "salvo" ao lado do voltar
  assert.equal(await p.locator('.escrita-barra .marca-de-salvo').count(), 0, 'sem o "salvo" na leitura do envio');
  assert.equal(await p.locator('.texto-escrita').getAttribute('data-visao'), 'texto', 'o texto corrido');
  assert.doesNotMatch(await p.locator('.texto-escrita').innerText(), /AINDA EM APROVAÇÃO/, 'o texto aprovado, não o novo');
  assert.equal(await p.locator('.tipo-na-margem.palpite').count(), 0, 'sem o "?" dos palpites');
  assert.equal(await p.locator('.escrita-mandar, .escrita-enviar, .linha-dos-palpites').count(), 0, 'sem o Mandar e sem a linha dos palpites');
  assert.deepEqual(await titulosDaLateral(p), ['Claquete', ...CARTOES_DA_EDICAO]);
  assert.equal(await p.locator('.claquete-da-escrita .claquete-trocar').count(), 0, 'a claquete só se lê');
  // o minimapa, à esquerda da folha, também para quem lê o aprovado
  await p.waitForFunction(() => Number(document.querySelector('.minimapa-roteiro-tela')?.dataset.desenhos ?? 0) > 0, null, { timeout: 15000 });
  assert.ok(await p.locator('.minimapa-trilho:not(.fora)').isVisible(), 'o minimapa à vista');

  // na primeira vez, a pergunta do ponto de montagem
  const material = p.locator('.material-do-roteiro');
  assert.match(await material.innerText(), /Onde o MC está montado neste computador\?/);
  assert.match(await material.locator('.cabeca-estado').innerText(), /1 caminho a confirmar/);
  await capturar(p, `edicao-1440-primeira-vez-${nome}`);
  assert.equal(await material.getByRole('button', { name: 'Guardar' }).isDisabled(), true);
  await material.getByLabel('O ponto de montagem do MC').fill(`${MONTAGEM}/`);
  await material.getByRole('button', { name: 'Guardar' }).click();
  await material.locator('.ponto-de-montagem-valor').waitFor();
  assert.equal(await material.locator('.ponto-de-montagem-valor').innerText(), MONTAGEM, 'sem a barra do fim');
  assert.match(await material.locator('.material-caminho').first().innerText(), new RegExp(`^${MONTAGEM}/Projects/Main/`));

  // o copiar leva o caminho com o ponto na frente; o caminho a confirmar avisa
  await material.locator('.material-item').first().getByRole('button', { name: /^Copiar / }).click();
  await p.waitForFunction(() => /Copiado:/.test(document.body.innerText));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), `${MONTAGEM}/Projects/Main/PROMOCOES/SERIE/INGEST/EPISODIO_03`);
  await material.locator('.material-item').nth(1).getByRole('button', { name: /^Copiar / }).click();
  await p.waitForFunction(() => /a pasta de SERIE_EPISODIO_03_v2\.mxf está a confirmar/i.test(document.body.innerText));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), `${MONTAGEM}/${PASTA}/SERIE_EPISODIO_03_v2.mxf`);

  // o clique no arquivo leva ao trecho dele
  await material.locator('.material-ir').nth(1).click();
  await p.waitForSelector('.linha-realcada');

  // a Decupagem da lateral, uma só: todo TC, o de imagem e o de fala, com a origem (a tabela da edição fica para a
  // tela estreita, e nem existe aqui)
  assert.deepEqual(await p.locator('.decupagem-na-lateral .decupagem-tc').evaluateAll((l) => l.map((e) => e.dataset.tc)), ['00:00:02:00', '00:03:00:00', '00:13:13:00']);
  assert.equal(await p.locator('.decupagem-da-edicao').count(), 0, 'na lateral, uma Decupagem só');
  assert.deepEqual(await p.locator('.decupagem-na-lateral .decupagem-tc-origem').allInnerTexts(), Array(3).fill('SERIE_EPISODIO_03_v2.mxf ?'), 'cada TC com a origem (o roteiro cita mais de um arquivo: "?"), como na tabela da edição');
  assert.equal(await p.locator('.decupagem-na-lateral .decupagem-tc[draggable]').count(), 0, 'quem lê o aprovado não arrasta TC para o texto');

  await semUnha(p, `a edição no ${nome}`, '.escrita *, .escrita-so-lendo');
  await semCheckVerde(p, `a edição no ${nome}`);
  await semRolagemDeLado(p, `a edição no ${nome}`);
  await capturar(p, `edicao-1440-copiado-${nome}`);

  // a resposta fica neste computador: recarregada, a folha não pergunta de novo
  await p.reload();
  await p.waitForSelector('.material-do-roteiro .ponto-de-montagem-valor');
  await p.mouse.move(5, 5);
  await capturar(p, `edicao-1440-${nome}`);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok (${nome}): a edição lê o último aprovado, com o Material, o ponto de montagem e a decupagem`);
}

async function noCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await entrar(navegador, url, { tema, celular: true });
  // B-S5: o texto primeiro, já na primeira tela; o Material e a decupagem depois da folha
  const topo = (s) => p.locator(s).evaluate((e) => e.getBoundingClientRect().top + scrollY);
  assert.ok((await topo('.material-do-roteiro')) > (await topo('.folha-escrita')), 'o Material vem depois da folha');
  assert.ok((await topo('.decupagem-da-edicao')) > (await topo('.folha-escrita')), 'a decupagem também');
  assert.ok((await topo('.texto-escrita')) < 844 - 120, 'o texto começa na primeira tela');
  // a claquete colada em cima da folha; as listas depois, na ordem do computador
  const ordem = await p.locator('.escrita > *, .escrita > .escrita-lado > .vaga-y > .vaga-dentro > *').evaluateAll((els) =>
    els
      .filter((e) => getComputedStyle(e).display !== 'contents' && e.getBoundingClientRect().height > 0)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((e) => (e.classList.contains('claquete-da-escrita') ? 'Claquete' : e.classList.contains('folha-escrita') ? 'Folha' : (e.querySelector('.hoje-bloco-titulo, h2, h3')?.textContent ?? '').trim().replace(/\s*\d+$/, ''))),
  );
  // (a faixa da Dock, no alto, fica de fora: ela não tem título)
  assert.deepEqual(ordem.filter(Boolean), ['Claquete', 'Folha', ...CARTOES_DA_EDICAO], `a claquete, a folha e as listas na ordem do computador (${ordem.join(', ')})`);
  assert.match(await p.locator('.decupagem-da-edicao .cabeca-estado').innerText(), /3 TCs com a origem/);
  assert.equal(await p.locator('.barra-do-polegar').count(), 0, 'sem a barra de escrever');
  assert.equal(await p.locator('.minimapa-trilho:not(.fora)').count(), 0, 'no celular, sem o minimapa');
  await semRolagemDeLado(p, `a edição no celular ${nome}`);
  await semUnha(p, `a edição no celular ${nome}`, '.escrita *, .escrita-so-lendo');
  await capturar(p, `edicao-390-texto-${nome}`);
  // o Material a um toque: o da faixa rola até ele, inteiro entre a faixa e o rodapé
  await p.locator('.dock-faixa').getByRole('button', { name: 'Material', exact: true }).tap();
  // a rolagem suave até o Material não é uma animação da página: espera o cartão parar no lugar
  await p.evaluate(async () => {
    const topo = () => document.querySelector('.material-do-roteiro').getBoundingClientRect().top;
    for (let antes = NaN, parados = 0; parados < 10; ) {
      await new Promise(requestAnimationFrame);
      const agora = topo();
      parados = Math.abs(agora - antes) < 0.5 ? parados + 1 : 0;
      antes = agora;
    }
  });
  const material = await p.evaluate(() => {
    const r = document.querySelector('.material-do-roteiro').getBoundingClientRect();
    return { topo: r.top, fim: r.bottom, faixa: document.querySelector('.dock-faixa-caixa').getBoundingClientRect().bottom, rodape: document.querySelector('.rodape-da-escrita').getBoundingClientRect().top };
  });
  assert.ok(material.topo >= material.faixa && material.fim <= material.rodape, `o toque no Material da faixa o mostra inteiro (${JSON.stringify(material)})`);
  await capturar(p, `edicao-390-primeira-vez-${nome}`);
  await p.locator('.material-do-roteiro').getByLabel('O ponto de montagem do MC').fill(MONTAGEM);
  await p.locator('.material-do-roteiro').getByRole('button', { name: 'Guardar' }).click();
  await p.locator('.ponto-de-montagem-valor').waitFor();
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, `edicao-390-${nome}`);
  await p.locator('.decupagem-da-edicao').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 60));
  await capturar(p, `edicao-390-decupagem-${nome}`);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok (${nome}): no celular, o texto da edição vem antes das listas, com o Material a um toque`);
}

/** A 900 px (abaixo de 1000, a tabela da edição no lugar dos TCs): as listas abrem na gaveta pela Dock (#610), na mesma
    ordem do computador, com a Decupagem por último. */
async function naJanelaEstreita(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, { largura: 900 });
  assert.equal(await p.locator('.escrita-lado').isVisible(), false, 'a 900 px, a gaveta começa fechada');
  for (const lista of ['Arquivos', 'Tempo', 'Artes', 'Decupagem']) await mostrarLista(p, lista);
  await p.waitForSelector('.decupagem-da-edicao');
  await p.waitForTimeout(500);
  const ordem = (await titulosDaLateral(p)).filter((t) => t !== 'Claquete');
  assert.deepEqual(ordem, CARTOES_DA_EDICAO, `a 900 px, a mesma ordem, a Decupagem por último (${ordem.join(', ')})`);
  await semRolagemDeLado(p, 'a edição a 900 px');
  await capturar(p, 'edicao-900-claro');
  await p.locator('.decupagem-da-edicao').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 300));
  await capturar(p, 'edicao-900-decupagem-claro');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a 900 px, os cartões da edição na mesma ordem do computador');
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  const marina = como(MARINA);
  for (const email of [MARINA, LIA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await marina('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'SERIE(PORTO)6/12' }) })).status, 201);
  const salvar = async (doc) => {
    const r = await (await marina(`/roteiros/${ID}`)).json();
    assert.equal((await marina(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, publico: true, meta: { ...r.meta, praca: 'G5', duracaoAlvoSeg: 30 }, doc }, nArtes: 0 }) })).status, 200);
  };
  await salvar(APROVADO);
  s.db.prepare('UPDATE roteiros SET publico = 1 WHERE id = ?').run(ID);
  const escrito = await (await marina(`/roteiros/${ID}`)).json();
  aprovadoNoBanco(s.db, ID);
  const enviou = await marina(`/roteiros-escritos/${ID}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta: { ...escrito.meta, claquete: 'SERIE(PORTO)6/12', programa: 'Série' }, doc: escrito.doc }, copia: 'envio-edicao-e2e', motivo: 'primeira' }) });
  assert.equal(enviou.status, 201, 'o envio do aprovado');
  await salvar(VIVO);
  assert.equal((await (await como(LIA)(`/roteiros-escritos/${ID}/ultimo-envio`)).json()).emAprovacao, true, 'o texto novo em aprovação');

  const navegador = await chromium.launch();
  try {
    for (const tema of visual() ? ['light', 'dark'] : ['light']) await noComputador(navegador, s.url, tema);
    await naJanelaEstreita(navegador, s.url);
    for (const tema of visual() ? ['light', 'dark'] : ['dark']) await noCelular(navegador, s.url, tema);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
