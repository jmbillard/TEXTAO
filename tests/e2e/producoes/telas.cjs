// As telas: o computador, o tablet, o celular, o topo e as praças arrumadas.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { CAPTURAS, CHEFE, COMPUTADOR, RUI, VIDEO, VOCAB, abrir, artesDoCard, assentou, capturar, cardDe, claquetes, coluna, contas, daPraca, designersDe, diasDaPraca, devices, dm, gravarMovimento, ha, hash, movimento, passamDaBorda, prazo, quieta, semRolagemDeLado, textos, versoesNosCards } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/** A largura da janela da página (o tablet e o celular não têm viewport fixo nas opções). */
const innerWidthDe = (p) => p.viewportSize().width;

const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });

/** As divisórias de data da coluna (#284): o dia e, na recolhida, "(recolhida, N)". */

/* ---------- #159: o topo parado ---------- */
/** O logo, o seletor de área (para quem tem mais de uma) e o perfil: onde cada um está, em px da janela. */
const PECAS_DO_TOPO = ['.barra-topo .bib-marca', '.barra-topo .seletor-area', '.barra-topo .perfil'];

const posicoesDoTopo = (p) =>
  p.evaluate((pecas) => pecas.map((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }), PECAS_DO_TOPO);

/** Os caminhos do topo, pela ordem (#168). */
const caminhosNaOrdem = (p) => p.locator('.barra-topo nav.caminhos-do-topo a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label')));

/** Mede, quadro a quadro, onde fica cada ícone dos caminhos (pela ordem) a partir de agora, por 1,2 s. Cada tela monta o
    topo dela, então a medida acha o nav de novo a cada quadro. */
const comecarAMedirOsIcones = (p) =>
  p.evaluate(() => {
    const quadros = [];
    window.__quadrosDosIcones = quadros;
    const inicio = performance.now();
    const medir = () => {
      const icones = [...document.querySelectorAll('.barra-topo nav.caminhos-do-topo .caminho-icone')];
      // no celular, os caminhos rolam de lado na barra para mostrar o da tela (#209): a medida é dentro do nav, sem a rolagem
      const rolou = document.querySelector('.barra-topo nav.caminhos-do-topo')?.scrollLeft ?? 0;
      // (o caminho que o papel não usa fica escondido no celular, #269: sem lugar, null)
      quadros.push([Math.round(performance.now() - inicio), ...icones.map((i) => (i.getBoundingClientRect().width ? i.getBoundingClientRect().left + rolou : null))]); // [ms, x...]
      if (performance.now() - inicio < 1200) requestAnimationFrame(medir);
    };
    medir();
  });

/** Os ícones dos caminhos só deslizam (#168): cada ícone que muda de lugar leva um tempo de ponta a ponta (um pulo iria
    de uma ponta à outra num quadro só). Pelo tempo e não em px por quadro: a curva --suave começa rápida, e um quadro
    longo da tela nova chegando faz um passo grande sem ser pulo. No computador, o primeiro fica parado; no celular (sem
    o nome), todos. */
async function iconesSemPulo(p, comNome, onde) {
  const todos = (await p.evaluate(() => window.__quadrosDosIcones)).filter((q) => q.length > 1);
  assert.ok(todos.length > 10, `${onde}: os quadros medidos`);
  const n = todos[todos.length - 1].length;
  const quadros = todos.filter((q) => q.length === n);
  for (let j = 1; j < n; j++) {
    const xs = quadros.map((q) => q[j]);
    // o escondido no celular (#269) não tem lugar para medir
    if (xs.some((x) => x === null)) continue;
    const [de, para] = [xs[0], xs[xs.length - 1]];
    if (!comNome || j === 1) {
      assert.ok(Math.max(...xs) - Math.min(...xs) <= 1, `${onde}: o ícone ${j} parado`);
      continue;
    }
    if (Math.abs(para - de) <= 4) continue;
    const saiu = quadros.findIndex((q) => Math.abs(q[j] - de) > 1);
    // chegou: o primeiro quadro depois do último ainda fora do lugar
    const chegou = quadros.length - [...quadros].reverse().findIndex((q) => Math.abs(q[j] - para) > 1);
    const ms = quadros[chegou][0] - quadros[saiu - 1][0];
    assert.ok(chegou - saiu >= 2 && ms >= 100, `${onde}: o ícone ${j} desliza de ${de.toFixed(0)} a ${para.toFixed(0)} (em ${ms} ms, ${chegou - saiu} quadros no meio)`);
  }
}

/** O topo no mesmo lugar de antes: no máximo 1 px em cada lado de cada peça. */
async function topoParado(p, antes, onde) {
  const agora = await posicoesDoTopo(p);
  PECAS_DO_TOPO.forEach((peca, i) => {
    assert.equal(!!agora[i], !!antes[i], `${onde}: ${peca} ${antes[i] ? 'continua' : 'não aparece'}`);
    if (!antes[i]) return;
    const anda = Math.max(...['left', 'top', 'right', 'bottom'].map((k) => Math.abs(agora[i][k] - antes[i][k])));
    assert.ok(anda <= 1, `${onde}: ${peca} parado (andou ${anda.toFixed(1)}px: ${JSON.stringify(antes[i])} → ${JSON.stringify(agora[i])})`);
  });
}

/** #520: os conjuntos lado a lado (a Filmes e as Praças), cada um com as colunas lado a lado; o quadro rola de
    lado dentro dele, nunca a página; no topo de cada coluna, o nome inteiro e a contagem na mesma linha. */
async function conjuntosLadoALado(p, largura) {
  await quieta(p);
  const conjuntos = await p.locator('.quadro-conjunto').evaluateAll((js) => js.map((j) => ({ id: j.dataset.conjunto, ...JSON.parse(JSON.stringify(j.getBoundingClientRect())) })));
  assert.equal(new Set(conjuntos.map((j) => Math.round(j.top))).size, 1, `${largura}: os conjuntos ficam lado a lado`);
  for (let i = 1; i < conjuntos.length; i++) assert.ok(conjuntos[i].left >= conjuntos[i - 1].right, `${largura}: um conjunto depois do outro`);
  const topos = await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, `${largura}: no conjunto, as colunas ficam lado a lado`);
  assert.deepEqual(await passamDaBorda(p), [], `${largura}: nada passa da borda do card`);
  const nomes = await p.locator('.quadro-coluna-nome').evaluateAll((ns) =>
    ns.map((n) => ({ cortado: n.querySelector('.quadro-coluna-texto').scrollWidth > n.querySelector('.quadro-coluna-texto').clientWidth, linha: Math.abs(n.querySelector('.quadro-coluna-n').getBoundingClientRect().top - n.querySelector('.quadro-coluna-texto').getBoundingClientRect().top) < 12 })),
  );
  assert.ok(nomes.every((n) => !n.cortado && n.linha), `${largura}: o nome da coluna e a contagem na mesma linha (${JSON.stringify(nomes)})`);
  assert.ok(await p.locator('.quadro-grade').evaluate((q) => ['auto', 'scroll'].includes(getComputedStyle(q).overflowX)), `${largura}: o quadro rola de lado dentro dele (com poucas colunas, só se faltar espaço)`);
}

async function noComputador(navegador, url, tema, chamadasAoTrello) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  // o claro a 1920px, o escuro a 1440px
  const largura = tema === 'dark' ? 1440 : 1920;
  const { ctx, p, erros, aoTrello, leituras } = await abrir(navegador, url, { viewport: { width: largura, height: 1000 }, colorScheme: tema }, '', { relogio: tema === 'light' });
  assert.equal(await fundoEscuro(p), tema === 'dark');

  // a entrada no topo da fila, ao lado da Agenda; o endereço próprio, na área Designer
  await p.locator('.barra-topo .perfil').waitFor();
  const naFila = await posicoesDoTopo(p);
  await p.locator('.barra-topo .topo-producoes').click();
  await p.locator('.prod-pagina').waitFor();
  await topoParado(p, naFila, `${largura}: da fila para as Produções, logo depois do clique`);
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await topoParado(p, naFila, `${largura}: nas Produções`);
  await quieta(p);
  assert.equal(hash(p), '#/designer/producoes');
  assert.equal((await p.locator('.prod-cabeca h1').textContent()).trim(), 'Produções');
  // sem o texto de explicação (#159)
  assert.equal(await p.locator('.prod-sub').count(), 0, 'sem o texto de explicação');
  assert.equal(await p.getByText(/Um bloco por praça/).count(), 0, 'sem o texto de explicação');
  // #520: o quadro, sempre com as colunas do PROMeiro: a Filmes e as Praças (todas as outras juntas, os VTs também)
  assert.deepEqual(await p.locator('.quadro-conjunto').evaluateAll((js) => js.map((j) => j.dataset.conjunto)), ['promeiro:filmes', 'promeiro:pracas']);
  // as divisórias por dia no Entregue (#284: 7 dias): o Jogo Final, entregue ontem, e o Jogo Antigo, há 5 dias, recolhido
  assert.deepEqual(await diasDaPraca(p, 'G5', 'entregue'), ['ontem', `${prazo(-5)} (recolhida, 1)`], 'as divisórias por dia no Entregue');
  // as três colunas das Praças, com o nome
  assert.deepEqual(await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna').evaluateAll((cs) => cs.map((c) => c.dataset.coluna)), ['entrada', 'produzindo', 'entregue']);
  assert.deepEqual(await textos(p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna-texto')), ['Entrada', 'Produzindo', 'Entregue']);
  // a praça de cada card nas Praças: a sigla no card (o topo da coluna não leva a praça)
  assert.equal(await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna-praca').count(), 0, 'sem a sigla no topo da coluna');
  assert.equal(await cardDe(p, 'Festa na Praça').locator('.prod-leve-sigla').textContent().then((t) => t.trim()), 'SP', 'a sigla da praça no card');
  await conjuntosLadoALado(p, largura);

  // a contagem de cada coluna
  assert.deepEqual(await contas(p, 'SP'), [3, 0, 0]);
  assert.deepEqual(await contas(p, 'G5'), [0, 1, 2]);
  assert.deepEqual(await contas(p, 'RJ'), [0, 0, 0]);

  // #284: pelo dia em que entrou (as divisórias), o mais novo em cima; no mesmo dia, a ordem do prazo e, no mesmo prazo, a
  // ALTA primeiro, com o marca-texto da agenda
  assert.deepEqual(await diasDaPraca(p, 'SP', 'entrada'), ['ontem', prazo(-2)]);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Festa na Praça ${dm(3)} SP`, `Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`]);
  const festa = cardDe(p, 'Festa na Praça');
  assert.equal(await festa.locator('.marca-texto').count(), 1);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.marca-texto').count(), 0);
  // o card: a atração (do Roteiro enviado), as artes, o prazo
  assert.equal((await festa.locator('.prod-atracao, .prod-leve-atracao').first().textContent()).trim(), 'Festa na Praça');
  assert.equal(await artesDoCard(festa), '0 de 1 arte');
  // #222: o prazo é só o definido; #217: sem ele, o card não mostra prazo nem a exibição (ficam no card aberto)
  assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, nada de prazo nem de exibição no card');
  assert.equal(await p.locator('.quadro-grade').getByText('sem prazo').count(), 0, 'nada de "sem prazo"');
  // #520: o card leve leva só os designers (o redator e o editor ficam no card aberto). E nunca "ao ar"
  assert.equal(await p.locator('.quadro-grade .prod-quem').count(), 0, 'o card leve sem o redator e o editor');
  assert.equal(await p.locator('.prod-card', { hasText: /ao ar/ }).count(), 0, 'nada de "ao ar"');
  assert.equal(await artesDoCard(cardDe(p, 'Show da Noite')), '0 de 3 artes');
  // os designers e o marcador de Produzindo
  const novela = cardDe(p, 'Novela Sinfonia');
  assert.equal(await designersDe(novela), 'Dora Lima, Enzo Prado');
  // #402: o marcador nas etiquetas do topo (#520: a pílula só de cor, com o nome na dica); em Produzindo, a conta das artes
  assert.equal(await novela.locator('.prod-leve-pilulas .etiqueta-do-card').getAttribute('aria-label'), 'Aguardando material');
  assert.equal(await artesDoCard(novela), '0 de 2 artes');
  await versoesNosCards(p, `computador ${largura}px`);

  // o Entregue: só os dos últimos 7 dias (#284), o mais antigo recolhido; a arquivada não aparece
  assert.deepEqual(await claquetes(p, 'G5', 'entregue'), [`Jogo Final ${dm(0)}`, `Jogo Antigo ${dm(-4)}`]);
  assert.doesNotMatch(await coluna(p, 'G5', 'entregue').locator('.quadro-coluna-topo').textContent(), /últimos/, 'o topo do Entregue sem o rótulo dos dias');
  assert.equal(await cardDe(p, 'Jogo Antigo').isVisible(), false, 'o mais antigo, no dia recolhido');
  assert.equal(await cardDe(p, 'RIO Show').count(), 0);

  // as sem card ficam na praça delas, marcadas (o ícone com a dica); o filme sem designer, no conjunto dos filmes (#217)
  assert.equal(await cardDe(p, 'Cozinha de Vó').locator('.prod-leve-sem-card[aria-label="sem card no Trello"]').count(), 1);
  assert.equal(await festa.locator('.prod-leve-sem-card').count(), 0);
  assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), ['Filme da Tarde'], 'o filme sem designer no conjunto dos filmes (#522: o título do filme, sem a data)');
  assert.equal(await p.locator('.quadro-conjunto:not([data-conjunto="promeiro:filmes"])').locator('.prod-card', { hasText: 'Filme da Tarde' }).count(), 0, 'o filme não se repete na praça');

  await semRolagemDeLado(p, `computador ${nome}`);
  await capturar(p, `01-producoes-${largura}-${nome}`);
  // #167: o card não sobe no hover; a auditoria do card (12/12/2026, F8): a sombra leve passa à colada, para o card avisar
  // que responde ao mouse
  const sombraParada = await festa.evaluate((c) => getComputedStyle(c).boxShadow);
  assert.match(sombraParada, /rgba\(.*px/, 'o card com a sombra leve');
  await festa.hover();
  await assentou(p);
  const hover = await festa.evaluate((c) => ({ transform: getComputedStyle(c).transform, sombra: getComputedStyle(c).boxShadow }));
  assert.equal(hover.transform, 'none', 'o hover não levanta o card');
  assert.notEqual(hover.sombra, sombraParada, 'o hover muda a sombra do card');
  await p.mouse.move(2, 2);

  // a releitura a cada minuto, como a agenda
  if (tema === 'light') {
    const antes = leituras.length;
    const releu = p.waitForRequest((r) => new URL(r.url()).pathname === '/api/producoes/por-praca', { timeout: 5000 });
    await p.clock.fastForward(61_000);
    await releu;
    assert.ok(leituras.length > antes, 'a tela se lê de novo depois de um minuto');
  }

  // os caminhos do topo (#156, #168, #180, #189, #210, #231): "Fila · Produções · Roteiros · Campanhas · Pauta da edição", com
  // as Produções abertas e as telas de todo mundo (#238) por último, sem a bolinha (#335) e sem o "De todo mundo"
  const caminhos = p.locator('.barra-topo nav.caminhos-do-topo');
  assert.deepEqual((await caminhos.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label')))).slice(0, 6), ['Hoje', 'Fila', 'Produções', 'Campanhas', 'Roteiros', 'Pauta da edição']);
  assert.equal(await caminhos.locator('[aria-current="page"]').getAttribute('aria-label'), 'Produções', 'as Produções são o caminho atual');
  assert.equal(await caminhos.locator(':scope > :not(a)').count(), 0, 'sem a bolinha separadora (#335): só os caminhos');
  assert.equal(await caminhos.locator('.topo-campanhas + .topo-roteiros + .topo-pauta').count(), 1, 'os Roteiros e a Pauta logo depois das Campanhas');
  assert.equal(await p.locator('.barra-topo', { hasText: /de todo mundo/i }).count(), 0, 'sem o "De todo mundo"');
  // a volta para a Agenda, com o topo parado
  await p.locator('.barra-topo .topo-agenda').click();
  await p.locator('.barra-topo .topo-agenda[aria-current="page"]').waitFor();
  await topoParado(p, naFila, `${largura}: das Produções para a fila`);
  assert.equal(hash(p), '#/designer');

  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(chamadasAoTrello, [], 'nenhum pedido ao Trello pelo servidor');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: computador ${nome} (${largura}px): os conjuntos das praças lado a lado (#520), o quadro rolando de lado dentro dele, as colunas com a contagem, os cards na ordem do prazo (sem o "sem prazo" e sem a exibição, #217), só os designers no card leve, o Entregue recente`);
}

async function noTablet(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPad Mini'], colorScheme: 'light' });
  await p.locator('.quadro-coluna').first().waitFor();
  await quieta(p);
  // #520: os conjuntos lado a lado, com a primeira coluna inteira à vista; o quadro rola de lado entre as praças
  const conjuntos = await p.locator('.quadro-conjunto').evaluateAll((js) => js.map((j) => ({ top: Math.round(j.getBoundingClientRect().top), right: j.getBoundingClientRect().right })));
  assert.equal(new Set(conjuntos.map((j) => j.top)).size, 1, 'tablet: os conjuntos lado a lado');
  const primeira = await p.locator('.quadro-coluna').first().evaluate((c) => c.getBoundingClientRect().right);
  assert.ok(primeira <= innerWidthDe(p) + 1, `tablet: a primeira coluna inteira à vista (${primeira}px)`);
  assert.ok(await p.locator('.quadro-grade').evaluate((q) => q.scrollWidth > q.clientWidth), 'tablet: o quadro rola para o lado entre as praças');
  const topos = await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, 'tablet: no conjunto, as colunas lado a lado');
  assert.deepEqual(await passamDaBorda(p), [], 'tablet: nada passa da borda do card');
  await versoesNosCards(p, 'tablet');
  await semRolagemDeLado(p, 'tablet');
  await capturar(p, '02-producoes-tablet');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: tablet: os conjuntos lado a lado, a coluna inteira à vista, o quadro rola para o lado entre as praças');
}

async function noCelular(navegador, url, tema, chamadasAoTrello) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // as praças uma embaixo da outra, e as etapas de cada uma também (#520: o celular em pé empilha as colunas)
  const conjuntos = await p.locator('.quadro-conjunto').evaluateAll((js) => js.map((j) => j.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })));
  assert.ok(conjuntos.every((b, i) => i === 0 || conjuntos[i - 1].bottom <= b.top), 'no celular, as praças uma embaixo da outra');
  const caixas = await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .quadro-coluna').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom, left: Math.round(r.left) })));
  assert.equal(caixas.length, 3);
  assert.ok(caixas[0].bottom <= caixas[1].top && caixas[1].bottom <= caixas[2].top, 'no celular, Entrada, Produzindo e Entregue uma embaixo da outra');
  assert.equal(new Set(caixas.map((c) => c.left)).size, 1);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Festa na Praça ${dm(3)} SP`, `Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`], 'pelo dia em que entrou (#284)');
  await versoesNosCards(p, `celular ${nome}`);
  await semRolagemDeLado(p, `celular ${nome}`);
  await capturar(p, `03-producoes-celular-${nome}`);
  // #167: rolada, no celular (a página rola; o cabeçalho da coluna não fica preso ali)
  if (CAPTURAS) {
    await p.evaluate(() => scrollTo(0, 700));
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `03b-producoes-celular-${nome}-rolada.png`) });
    await p.evaluate(() => scrollTo(0, 0));
  }
  assert.deepEqual(aoTrello, []);
  assert.deepEqual(chamadasAoTrello, []);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: celular ${nome}: as etapas uma embaixo da outra, sem rolar para o lado`);
}

async function entradaNoCelular(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13'], '');
  const entrada = p.locator('.barra-topo .topo-producoes');
  await entrada.waitFor();
  assert.equal(await entrada.locator('.caminho-nome').isVisible(), false, 'no celular, só o ícone');
  await semRolagemDeLado(p, 'fila no celular');
  await entrada.tap();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(hash(p), '#/designer/producoes');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: celular: a entrada no topo da fila (o ícone) abre a tela de produções');
}

/**
 * #159: o topo parado entre as telas, para quem tem as três áreas (o seletor aparece) e a aba Filmes: o logo, o seletor e
 * o perfil no mesmo lugar (no máximo 1 px) na fila, nas Produções, nos Filmes e na Pauta, logo depois do clique (no meio
 * da troca) e depois; no computador e no celular (ali, sem os Filmes, que têm a entrada própria das prévias, #80).
 * #168: os caminhos são sempre os mesmos, na mesma ordem, com o da tela atual marcado; os ícones só deslizam enquanto o
 * nome do de antes fecha e o da tela nova abre (no celular, sem o nome, nem isso), e o primeiro fica parado.
 */
async function topoEntreAsTelas(navegador, url) {
  for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 900 } }], ['celular', { ...devices['iPhone 13'] }]]) {
    // com VIDEO=pasta, o vídeo curto da troca de tela no computador (#168): o caminho da tela abrindo e o de antes fechando
    const filme = VIDEO && onde === 'computador' ? { recordVideo: { dir: join(VIDEO, 'topo'), size: { width: COMPUTADOR, height: 900 } } } : {};
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE }, ...opcoes, ...filme });
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    // a aba Filmes ligada (o servidor do teste não tem a leitura) e a lista das prévias vazia
    await ctx.route((u) => u.pathname === '/api/eu', async (r) => r.fulfill({ json: { ...(await (await r.fetch()).json()), filmes: true } }));
    await ctx.route((u) => u.pathname === '/api/filmes/previas', (r) => r.fulfill({ json: [] }));
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${url}#/designer`);
    // (no celular, os Filmes ficam no computador, #269: só os caminhos que o papel usa)
    await p.locator('.barra-topo .topo-filmes').waitFor({ state: 'attached' });
    await p.locator('.barra-topo .seletor-area').waitFor();
    const naFila = await posicoesDoTopo(p);
    const ordem = await caminhosNaOrdem(p);
    const ir = async (caminho, chegou, tela) => {
      await comecarAMedirOsIcones(p);
      await p.locator(`.barra-topo ${caminho}`).click();
      await p.locator(chegou).first().waitFor();
      await topoParado(p, naFila, `${onde}: ${tela}, logo depois do clique`);
      await p.waitForTimeout(700);
      await topoParado(p, naFila, `${onde}: ${tela}`);
      // #168: os mesmos caminhos, na mesma ordem, com o da tela aberto; os ícones deslizam, sem pular
      assert.deepEqual(await caminhosNaOrdem(p), ordem, `${onde}: ${tela}, os caminhos de sempre`);
      assert.equal(await p.locator(`.barra-topo ${caminho}`).getAttribute('aria-current'), 'page', `${onde}: ${tela}, o caminho atual`);
      await iconesSemPulo(p, onde === 'computador', `${onde}: ${tela}`);
    };
    await ir('.topo-producoes', '.prod-pagina', 'Produções');
    // no celular, a aba Filmes é a entrada das prévias (#80), com o topo próprio dela: fica de fora
    if (onde === 'computador') {
      await ir('.topo-filmes', '.pagina.filmes', 'Filmes');
      await capturar(p, '19-topo-filmes');
    }
    await ir('.topo-pauta', '.pagina.pauta', 'Pauta');
    if (onde === 'computador') await capturar(p, '20-topo-pauta');
    await ir('.topo-producoes', '.prod-pagina', 'Produções de novo');
    await ir('.topo-agenda', '.barra-topo .topo-agenda[aria-current="page"]', 'a fila de novo');
    await semRolagemDeLado(p, `${onde}: o topo`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: o topo parado (no máximo 1 px) na fila, nas Produções, nos Filmes e na Pauta, no meio da troca e depois, no computador e no celular; os caminhos de sempre, com o atual aberto e os ícones deslizando (#168)');
}

/** A alça do conjunto (`filmes` ou `pracas`), no topo da primeira coluna dele. */
const alcaDe = (p, conjunto) => p.locator(`.quadro-conjunto[data-conjunto="promeiro:${conjunto}"] .quadro-coluna-topo > .alca-da-ordem`).first();

/** Arrasta o conjunto pela alça com o mouse até o começo do conjunto de destino; `antes` olha a tela com ele no
    ar. */
async function arrastarPraca(p, conjunto, destino, antes = async () => {}) {
  const alca = alcaDe(p, conjunto);
  await alca.evaluate((a) => a.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  const caixa = await alca.boundingBox();
  const de = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
  const doConjunto = await p.locator(`.quadro-conjunto[data-conjunto="promeiro:${conjunto}"]`).boundingBox();
  const para = await p.locator(`.quadro-conjunto[data-conjunto="promeiro:${destino}"]`).boundingBox();
  await p.mouse.move(de.x, de.y);
  await p.mouse.down();
  await p.mouse.move(de.x + (para.x - doConjunto.x), de.y, { steps: 12 });
  await antes();
  await p.mouse.up();
}

/** Arrasta o conjunto pela alça com o dedo (os toques do Chromium): encosta, anda, segura (perto da borda, a
    página rola sozinha) e solta. `segurar`: ms, ou uma função que espera a condição de soltar. */
async function arrastarPracaNoDedo(p, conjunto, dx, dy, segurar = 0) {
  const cdp = await p.context().newCDPSession(p);
  const alca = await alcaDe(p, conjunto).boundingBox();
  const x = alca.x + alca.width / 2;
  const y = alca.y + alca.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }] });
    await p.waitForTimeout(16);
  }
  await (typeof segurar === 'function' ? segurar() : p.waitForTimeout(segurar));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/**
 * #159 no quadro (#520): arrumar os conjuntos (a Filmes e as Praças) pela alça do topo da coluna. No mouse, as Praças
 * vão para antes da Filmes: no ar, o conjunto leva o data-no-ar e os outros abrem o lugar dele na hora, deslizando; a ordem
 * fica guardada (recarregar) e a outra pessoa não é afetada; o Esc cancela; no teclado, a seta na alça muda um lugar.
 * No dedo (o celular), pela alça. Por fim, a ordem de fábrica de volta.
 */
async function arrumarAsPracas(navegador, url) {
  const FABRICA = ['filmes', 'pracas'];
  const ordem = (pg) => pg.locator('.quadro-conjunto').evaluateAll((js) => js.filter((j) => !j.closest('.saindo')).map((j) => j.dataset.conjunto.replace('promeiro:', '')));
  const guardou = (pg) => pg.waitForRequest((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT' && /producoes\.quadro/.test(r.postData() ?? ''));
  /** A ordem dos conjuntos no que foi guardado (os ids na ordem em que aparecem no pedido). */
  const ordemGuardada = (pedido) => FABRICA.map((x) => [x, pedido.indexOf(`"promeiro:${x}"`)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([x]) => x);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna').first().waitFor();
  await quieta(p);
  assert.deepEqual(await ordem(p), FABRICA);
  // as Praças vão para o começo
  let gravou = guardou(p);
  await gravarMovimento(p);
  await arrastarPraca(p, 'pracas', 'filmes', async () => {
    assert.equal(await p.locator('[data-no-ar] .quadro-conjunto').getAttribute('data-conjunto'), 'promeiro:pracas', 'o conjunto no ar');
    assert.equal((await ordem(p))[0], 'pracas', 'o outro abre o lugar dele na hora');
    assert.ok((await movimento(p)).some((m) => m.startsWith('deslize')), 'o vizinho desliza');
    await capturar(p, '21-producoes-arrumando');
  });
  assert.deepEqual(ordemGuardada((await gravou).postData()), ['pracas', 'filmes'], 'a ordem guardada');
  await assentou(p);
  assert.equal(await p.locator('[data-no-ar]').count(), 0, 'solto, ele assenta');
  assert.equal(await p.getByRole('dialog').count(), 0, 'o arrasto não abre nada');
  const arrumada = await ordem(p);
  assert.deepEqual(arrumada, ['pracas', 'filmes']);
  // Esc cancela: a ordem volta
  await arrastarPraca(p, 'filmes', 'pracas', async () => {
    assert.equal(await p.locator('[data-no-ar]').count(), 1, 'o conjunto no ar');
    await p.keyboard.press('Escape');
  });
  await assentou(p);
  assert.deepEqual(await ordem(p), arrumada, 'o Esc cancela');
  // no teclado: a seta na alça muda um lugar, e o foco fica nela
  gravou = guardou(p);
  await alcaDe(p, 'pracas').focus();
  await p.keyboard.press('ArrowRight');
  await gravou;
  await assentou(p);
  assert.deepEqual(await ordem(p), ['filmes', 'pracas'], 'a seta muda um lugar');
  assert.equal(await p.evaluate(() => document.activeElement?.closest('.quadro-conjunto')?.dataset.conjunto), 'promeiro:pracas', 'o foco fica na alça');
  const depois = await ordem(p);
  await p.reload();
  await p.locator('.quadro-coluna').first().waitFor();
  await quieta(p);
  assert.deepEqual(await ordem(p), depois, 'depois de recarregar, a ordem continua');
  const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await outra.p.locator('.quadro-coluna').first().waitFor();
  assert.deepEqual(await ordem(outra.p), FABRICA, 'a outra pessoa, na ordem de fábrica');
  await outra.ctx.close();
  assert.deepEqual(erros, []);
  await ctx.close();

  // no dedo (o celular, com os conjuntos um embaixo do outro): pela alça, o segundo sobe para o começo (a página rola
  // sozinha)
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna').first().waitFor();
  await quieta(cel.p);
  const segunda = (await ordem(cel.p))[1];
  await alcaDe(cel.p, segunda).evaluate((a) => a.scrollIntoView({ block: 'center' }));
  await assentou(cel.p);
  const alcaNoCel = await alcaDe(cel.p, segunda).boundingBox();
  const g = guardou(cel.p);
  // segura até a página chegar ao topo (a rolagem sozinha), e um pouco mais para a praça assentar na frente
  await arrastarPracaNoDedo(cel.p, segunda, 0, 20 - (alcaNoCel.y + alcaNoCel.height / 2), async () => {
    await cel.p.waitForFunction(() => scrollY === 0, null, { timeout: 10_000 });
    await cel.p.waitForTimeout(200);
  });
  assert.equal(ordemGuardada((await g).postData())[0], segunda, 'no celular, pela alça, de baixo para cima');
  await assentou(cel.p);
  assert.equal((await ordem(cel.p))[0], segunda);
  await semRolagemDeLado(cel.p, 'celular arrumando');
  await capturar(cel.p, '22-producoes-celular-arrumada');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  // a ordem de fábrica de volta, pela rota
  const volta = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  await volta.p.locator('.quadro-coluna').first().waitFor();
  assert.equal(await volta.p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.quadro': { subgrupo: 'dia', ordem: {}, semSeparar: [] } }) })).status), 200);
  await volta.ctx.close();
  console.log('ok: arrumar os conjuntos pela alça (#520): no mouse e no dedo, as vizinhas deslizando, o Esc cancela, a seta no teclado, a ordem guardada por pessoa');
}

/** #159, as divisórias por dia no Entregue: hoje, ontem e o dia curto ("qua 25/11"), do mais novo para o mais velho. */
async function divisoriasPorDia(navegador, url, db) {
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Festa na Praça%'").run(new Date().toISOString());
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Show da Noite%'").run(ha(2));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Cozinha de Vó%'").run(ha(1));
  for (const [tema, opcoes] of [['claro', { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' }], ['escuro', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes);
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    // (#520: a Entregue começa recolhida: abre)
    await coluna(p, 'SP', 'entregue').locator('.quadro-coluna-nome').click();
    await assentou(p);
    const dias = coluna(p, 'SP', 'entregue').locator('.prod-dia');
    assert.deepEqual(await diasDaPraca(p, 'SP', 'entregue'), ['hoje', 'ontem', prazo(-2)], `${tema}: as divisórias por dia`);
    // (#520: cada dia é um subgrupo, com os cards dele embaixo da divisória)
    const porDia = (
      await coluna(p, 'SP', 'entregue')
        .locator('.quadro-subgrupo')
        .evaluateAll((ss) =>
          ss
            .filter((x) => !x.closest('.saindo'))
            .map((x) => [...x.querySelectorAll('.prod-card')].filter((c) => c.querySelector('.prod-leve-sigla')?.textContent.trim() === 'SP').map((c) => c.querySelector('.prod-claquete-texto').textContent.replace(/\s+/g, ' ').trim().replace(/ \([A-Z]+\)$/, ''))),
        )
    ).filter((dia) => dia.length);
    assert.deepEqual(porDia, [[`Festa na Praça ${dm(3)} SP`], [`Cozinha de Vó ${dm(1)} SP`], [`Show da Noite ${dm(3)} SP`]], `${tema}: os cards de cada dia`);
    // nada de unha nas divisórias
    const borda = await dias.evaluateAll((ds) => ds.map((d) => parseFloat(getComputedStyle(d).borderLeftWidth)));
    assert.ok(borda.every((w) => w <= 1));
    await semRolagemDeLado(p, `${tema}: as divisórias`);
    await capturar(p, `23-producoes-divisorias-${tema}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: o Entregue com as divisórias por dia (hoje, ontem, o dia curto), no computador e no celular');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['noComputador', async (c) => { for (const tema of esquemasDaRodada()) await noComputador(c.navegador, c.url, tema, c.chamadasAoTrello); }],
  ['noTablet', (c) => noTablet(c.navegador, c.url)],
  ['noCelular', async (c) => { for (const tema of esquemasDaRodada()) await noCelular(c.navegador, c.url, tema, c.chamadasAoTrello); }],
  ['entradaNoCelular', (c) => entradaNoCelular(c.navegador, c.url)],
  ['topoEntreAsTelas', (c) => topoEntreAsTelas(c.navegador, c.url)],
  ['arrumarAsPracas', (c) => arrumarAsPracas(c.navegador, c.url)],
  ['divisoriasPorDia', (c) => divisoriasPorDia(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { iconesSemPulo, topoParado, conjuntosLadoALado, noComputador, noTablet, noCelular, entradaNoCelular, topoEntreAsTelas, arrastarPraca, arrastarPracaNoDedo, arrumarAsPracas, divisoriasPorDia } };
