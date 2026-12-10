// As telas: o computador, o tablet, o celular, o topo e as praças arrumadas.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { CAPTURAS, CHEFE, COMPUTADOR, LIA, RUI, VIDEO, VOCAB, abrir, artesDoCard, assentou, capturar, cardDe, claquetes, coluna, contas, contasRecolhido, designersDe, devices, dm, gravarMovimento, ha, hash, medidasDosBlocos, movimento, passamDaBorda, prazo, quieta, recolhidos, semRolagemDeLado, textos, versoesNosCards } = require('./comum.cjs');

const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });

/** As divisórias de data da coluna (#284): o dia e, na recolhida, "(recolhida, N)". */
const diasDe = (p, praca, k) => coluna(p, praca, k).locator('.prod-dia').evaluateAll((ds) => ds.map((d) => `${d.querySelector('.prod-dia-botao > span').textContent}${d.hasAttribute('data-recolhido') ? ` (recolhida, ${d.querySelector('.prod-conta')?.textContent})` : ''}`));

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

/** Os blocos lado a lado: a 1920px cabem todos e usam a largura toda; a 1440px, a área rola para o lado. */
async function blocosLadoALado(p, largura) {
  await quieta(p);
  const m = await medidasDosBlocos(p);
  // #284: as abertas lado a lado; as recolhidas (as vazias) na pilha, à esquerda. #419: os Filmes abrem junto com as
  // praças, em qualquer largura (os VTs, sem Produção aqui, ficam na pilha como toda praça vazia)
  assert.deepEqual(m.blocos.map((b) => b.praca), ['G5', 'FILMES', 'SP']);
  assert.deepEqual(m.pilha, ['RJ', 'IN', 'VTS']);
  assert.equal(new Set(m.blocos.map((b) => b.top)).size, 1, `${largura}: os blocos ficam lado a lado`);
  for (let i = 1; i < m.blocos.length; i++) assert.ok(m.blocos[i].left >= m.blocos[i - 1].right, `${largura}: um bloco depois do outro`);
  // dentro do bloco, as três colunas lado a lado
  const topos = await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, `${largura}: no bloco, as colunas ficam lado a lado`);
  assert.deepEqual(await passamDaBorda(p), [], `${largura}: nada passa da borda do card`);
  // no topo de cada coluna, o nome inteiro e a contagem na mesma linha (#309: a aberta sem a bolinha, o nome é a régua)
  const nomes = await p.locator('.prod-coluna:not(.fina) h3').evaluateAll((hs) =>
    hs.map((h) => ({ cortado: h.querySelector('.prod-coluna-nome').scrollWidth > h.querySelector('.prod-coluna-nome').clientWidth, linha: Math.abs(h.querySelector('.prod-conta').getBoundingClientRect().top - h.querySelector('.prod-coluna-nome').getBoundingClientRect().top) < 12 })),
  );
  assert.ok(nomes.every((n) => !n.cortado && n.linha), `${largura}: o nome da coluna e a contagem na mesma linha (${JSON.stringify(nomes)})`);
  // #210: a tela abre com o que cabe: a 1920 e a 1440 px, as três abertas e a fechada cabem (#454: sem esticar; a
  // área rola para o lado quando a pessoa abre mais do que cabe, como no tablet)
  // #217: a 1440 px, com os blocos dos filmes e dos VTs, a terceira aberta pela pessoa faz a área rolar
  if (largura >= 1920) assert.ok(m.rolaDeLado <= 1, `${largura}: os três abertos e os fechados cabem (${m.rolaDeLado}px a rolar)`);
  // #239: o mínimo de cada bloco vem das colunas dele (a vazia é fina): a 1440 px, as três abertas podem caber; o que não
  // cabe rola (conferido em asVisoes, a 1000 px). Nenhuma coluna com card fica abaixo da largura de leitura
  // (#412: a compacta, a Entregue de início, fica na largura mínima dela)
  else {
    assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-coluna:not(.fina):not(.compacta)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width))).every((w) => w >= 199), `${largura}: as colunas com card na largura de leitura`);
    assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-coluna.compacta:not(.fina)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width))).every((w) => w >= 169), `${largura}: as compactas na largura mínima delas`);
  }
  // #454: a praça tem a largura da soma das colunas dela: não estica para encher a tela (a sobra fica à direita) e, passando da tela, a área rola
  assert.ok(m.inicio - m.area.left <= 1 && (m.blocos.at(-1).right <= m.area.right + 1 || m.rolaDeLado > 0), `${largura}: os blocos começam na borda, sem esticar: a sobra à direita ou a rolagem (${JSON.stringify(m.area)})`);
}

/** Numa janela baixa, cada praça rola sozinha (#210): as colunas do bloco rolam por dentro, com o topo do bloco parado e
    o nome das colunas preso em cima; a área dos blocos e a página não rolam para baixo, e as outras praças ficam onde
    estavam. A quina do nome preso continua redonda com os cards passando por baixo. */
async function topoPreso(p, largura) {
  await p.setViewportSize({ width: largura, height: 460 });
  await assentou(p);
  const area = p.locator('.prod-blocos');
  assert.ok(await area.evaluate((a) => a.scrollHeight <= a.clientHeight + 1), 'a área dos blocos não rola para baixo: cada praça rola sozinha');
  // a praça que mais rola
  const praca = await p.locator('.prod-bloco:not(.recolhido)').evaluateAll((bs) => {
    const rola = (b) => { const c = b.querySelector(':scope > .prod-colunas'); return c.scrollHeight - c.clientHeight; };
    return [...bs].sort((a, b) => rola(b) - rola(a))[0].dataset.praca;
  });
  const bloco = p.locator(`.prod-bloco[data-praca="${praca}"]`);
  const colunas = bloco.locator(':scope > .prod-colunas');
  const antes = await bloco.evaluate((b) => ({ topo: b.querySelector('.prod-bloco-topo').getBoundingClientRect().top, rola: b.querySelector(':scope > .prod-colunas').scrollHeight - b.querySelector(':scope > .prod-colunas').clientHeight }));
  assert.ok(antes.rola > 40, `numa janela baixa, a praça ${praca} rola para baixo (${antes.rola}px)`);
  // rola até um card ficar passando por baixo do nome preso (a fenda depende disso; com o cabeçalho que baixa, 8 px de
  // folga), ou até o fim
  // (primeiro desce um pouco: o cabeçalho baixa, e só então a medida vale)
  await colunas.evaluate((c) => (c.scrollTop = 44));
  await assentou(p);
  await colunas.evaluate((c) => {
    const passando = () =>
      [...c.querySelectorAll('.prod-coluna')].some((col) => {
        const fim = col.querySelector('h3').getBoundingClientRect().bottom;
        return [...col.querySelectorAll('.prod-card')].some((x) => x.getBoundingClientRect().top < fim - 4 && x.getBoundingClientRect().bottom > fim + 4);
      });
    for (let y = 44; y <= c.scrollHeight; y += 4) {
      c.scrollTop = y;
      if (passando()) break;
    }
  });
  await assentou(p);
  const preso = await bloco.evaluate((b) => {
    const c = b.querySelector(':scope > .prod-colunas');
    const h3 = c.querySelector('.prod-coluna h3').getBoundingClientRect();
    // a quina: o canto do nome preso é do nome (pintado com o fundo do bloco), nunca da coluna que rolou nem de um card
    // passando por baixo (era o que deixava a quina reta)
    const quinas = [...c.querySelectorAll('.prod-coluna:not(.fina) h3')].map((h) => {
      const r = h.getBoundingClientRect();
      return [document.elementFromPoint(r.left + 1, r.top + 1), document.elementFromPoint(r.right - 1, r.top + 1)].every((e) => e?.closest('h3') === h);
    });
    return { topo: b.querySelector('.prod-bloco-topo').getBoundingClientRect().top, colunasTopo: c.getBoundingClientRect().top, nome: h3.top, quinas, rolou: c.scrollTop };
  });
  assert.ok(preso.rolou > 40 && Math.abs(preso.topo - antes.topo) <= 1, `o topo do bloco fica parado (${JSON.stringify(preso)})`);
  assert.ok(Math.abs(preso.nome - preso.colunasTopo) <= 1, 'o nome da coluna fica preso em cima, logo abaixo do topo do bloco');
  assert.ok(preso.quinas.every(Boolean), `a quina do nome preso continua redonda: nenhum card nela (${JSON.stringify(preso.quinas)})`);
  // as outras praças não rolaram
  assert.deepEqual(await p.locator(`.prod-bloco:not(.recolhido):not([data-praca="${praca}"]) > .prod-colunas`).evaluateAll((cs) => cs.map((c) => c.scrollTop)).then((t) => t.filter((x) => x > 0)), [], 'cada praça rola sozinha');
  const cantos = await bloco.evaluate((b) => {
    const e = (s, q) => getComputedStyle(b.querySelector(s), q);
    return { topo: e('.prod-bloco-topo').borderTopLeftRadius, nome: e('.prod-coluna h3', '::before').borderTopLeftRadius, fundo: e('.prod-coluna h3').backgroundColor === getComputedStyle(b).backgroundColor, coluna: e('.prod-coluna').borderTopLeftRadius, bloco: getComputedStyle(b).overflow, corte: e('.prod-coluna').overflow, raio: getComputedStyle(b).borderTopLeftRadius };
  });
  assert.deepEqual(cantos, { topo: '13px', nome: '10px', fundo: true, coluna: '10px', bloco: 'clip', corte: 'clip', raio: '14px' }, 'os cantos redondos com a praça rolando');
  // #167: rolada, o cabeçalho da coluna baixa e a fenda aparece onde há card
  // passando por baixo; de volta ao topo, tudo volta
  const rolada = await bloco.evaluate((b) => {
    const cobertas = [...b.querySelectorAll('.prod-coluna[data-coberta]')];
    return {
      marcada: b.hasAttribute('data-rolada'),
      outras: document.querySelectorAll('.prod-bloco[data-rolada]').length,
      cabeca: parseFloat(getComputedStyle(b.querySelector('.prod-coluna:not(.fina) h3')).paddingTop),
      cobertas: cobertas.length,
      fenda: cobertas.map((c) => getComputedStyle(c.querySelector('h3'), '::after').opacity),
      semFenda: [...b.querySelectorAll('.prod-coluna:not([data-coberta]) h3')].map((h) => getComputedStyle(h, '::after').opacity),
    };
  });
  assert.ok(rolada.marcada && rolada.outras === 1 && rolada.cabeca === 6, `rolada: o cabeçalho baixa, só nessa praça (${JSON.stringify(rolada)})`);
  assert.ok(rolada.cobertas > 0 && rolada.fenda.every((o) => o === '1') && rolada.semFenda.every((o) => o === '0'), `a fenda só onde há card por baixo (${JSON.stringify(rolada)})`);
  await capturar(p, `01b-producoes-${largura}-rolada`);
  assert.ok(await p.evaluate(() => scrollY === 0), 'quem rola é a praça, não a página');
  // #167: o hover do card é o da agenda: só a borda, sem subir nem sombra a mais (#309: a sombra colada de sempre)
  const card = p.locator('.prod-card').first();
  const sombraParada = await card.evaluate((c) => getComputedStyle(c).boxShadow);
  assert.match(sombraParada, /rgba\(0, 0, 0/, 'o card com a sombra colada');
  await card.hover();
  await assentou(p);
  const hover = await card.evaluate((c) => ({ transform: getComputedStyle(c).transform, sombra: getComputedStyle(c).boxShadow }));
  assert.deepEqual(hover, { transform: 'none', sombra: sombraParada }, 'o hover não levanta o card');
  await p.mouse.move(2, 2);
  await colunas.evaluate((c) => (c.scrollTop = 0));
  await assentou(p);
  const noTopo = await bloco.evaluate((b) => ({ marcada: b.hasAttribute('data-rolada'), cobertas: b.querySelectorAll('.prod-coluna[data-coberta]').length }));
  assert.ok(!noTopo.marcada && noTopo.cobertas === 0, `no topo, a fenda some (${JSON.stringify(noTopo)})`);
  await p.setViewportSize({ width: largura, height: 1000 });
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
  // no máximo 3 praças abertas: a quarta (o IN) fechada, com a sigla no topo, menor (#284 reaberto: na vertical,
  // lida de baixo para cima, no computador; o nome inteiro no leitor de tela) e o fundo da coluna vazia só no cabeçalho, sem o painel cinza até o pé. #217: com os blocos dos filmes e
  // dos VTs fechados ao lado, a 1440 px cabem duas abertas
  // #284: o RJ e o IN, sem Produção, ficam na pilha; a 1920 px cabem as três com card (os Filmes por último)
  assert.deepEqual(await recolhidos(p), ['RJ', 'IN'], 'sem escolha, as que cabem abertas');
  assert.deepEqual(await p.locator('.prod-bloco.recolhido[data-sem-opcao]').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['VTS'], '#419: os Filmes (#282: praça sem opção no Trello) abrem junto com as praças, em qualquer largura; os VTs, sem Produção, na pilha (#284)');
  const inter = await p.locator('.prod-bloco[data-praca="IN"] h2').evaluate((h) => {
    const sigla = h.querySelector('.prod-sigla').getBoundingClientRect();
    const bloco = h.closest('.prod-bloco').getBoundingClientRect();
    return { modo: getComputedStyle(h).writingMode, deitada: sigla.width > sigla.height, dentro: sigla.left >= bloco.left && sigla.right <= bloco.right, noTopo: sigla.top - bloco.top < 140, tam: parseFloat(getComputedStyle(h.querySelector('.prod-sigla')).fontSize), leitor: h.textContent };
  });
  assert.ok(inter.modo === 'vertical-rl' && !inter.deitada && inter.dentro && inter.noTopo && inter.tam < 28 && /IN/.test(inter.leitor), `a praça fechada com a sigla na vertical no topo, menor (${JSON.stringify(inter)})`);
  {
    const vazias = await p.locator('.prod-bloco:not(.recolhido) .prod-coluna.fina').evaluateAll((cs) => cs.map((c) => ({ fundo: getComputedStyle(c).backgroundColor, alto: c.getBoundingClientRect().height, cabeca: c.querySelector('h3').getBoundingClientRect().height })));
    assert.ok(vazias.every((v) => v.fundo === 'rgba(0, 0, 0, 0)' && v.cabeca < v.alto), `a coluna vazia sem o painel cinza até o pé, só o cabeçalho pintado (${JSON.stringify(vazias)})`);
    // e a praça fechada tem a altura do que mostra, sem o cartão vazio até o pé
    const fechada = await p.locator('.prod-bloco.recolhido[data-praca="IN"]').evaluate((b) => ({ alto: b.getBoundingClientRect().height, area: b.parentElement.getBoundingClientRect().height }));
    assert.ok(fechada.alto < fechada.area * 0.7, `a praça fechada na altura do que mostra (${JSON.stringify(fechada)})`);
  }
  assert.deepEqual(await contasRecolhido(p, 'IN'), [0, 0, 0], 'a fechada com o resumo das contagens');
  // a coluna vazia é fina (#239: toda, com e sem espaço); a com card, não
  const larguraDa = (praca, k) => coluna(p, praca, k).evaluate((c) => c.getBoundingClientRect().width);
  assert.ok((await larguraDa('SP', 'produzindo')) < 50, 'a Produzindo vazia é fina');
  assert.ok((await larguraDa('G5', 'produzindo')) > 100, 'a Produzindo com card, não');
  // as divisórias por dia no Entregue (#284: 7 dias): o Jogo Final, entregue ontem, e o Jogo Antigo, há 5 dias, recolhido
  assert.deepEqual(await diasDe(p, 'G5', 'entregue'), ['ontem', `${prazo(-5)} (recolhida, 1)`], 'as divisórias por dia no Entregue');

  // um bloco por praça (a que não tem nada também, na pilha), com as três colunas dentro dele
  // #282: os Filmes e os VTs são praças sem opção no Trello; #419: abertos com as praças, na ordem da Configuração
  assert.deepEqual(await p.locator('.prod-bloco').evaluateAll((fs) => fs.map((f) => f.dataset.praca)), ['RJ', 'IN', 'VTS', 'G5', 'FILMES', 'SP']);
  assert.deepEqual(await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => c.dataset.coluna)), ['entrada', 'produzindo', 'entregue']);
  assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="SP"] .prod-coluna-nome')), ['Entrada', 'Produzindo', 'Entregue']);
  // no topo do bloco, a sigla, o nome e o total da praça
  assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="SP"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['SP', 'São Paulo', '3 produções']);
  await blocosLadoALado(p, largura);

  // a contagem de cada coluna
  assert.deepEqual(await contas(p, 'SP'), [3, 0, 0]);
  assert.deepEqual(await contas(p, 'G5'), [0, 1, 2]);
  assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0]);

  // #284: pelo dia em que entrou (as divisórias), o mais novo em cima; no mesmo dia, a ordem do prazo e, no mesmo prazo, a
  // ALTA primeiro, com o marca-texto da agenda
  assert.deepEqual(await diasDe(p, 'SP', 'entrada'), ['ontem', prazo(-2)]);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Festa na Praça ${dm(3)} SP`, `Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`]);
  const festa = cardDe(p, 'Festa na Praça');
  assert.equal(await festa.locator('.marca-texto').count(), 1);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.marca-texto').count(), 0);
  // o card: a atração (do Roteiro enviado), as artes, o prazo
  assert.equal((await festa.locator('.prod-atracao, .prod-leve-atracao').first().textContent()).trim(), 'Festa na Praça');
  assert.equal(await artesDoCard(festa), '1 arte');
  // #222: o prazo é só o definido; #217: sem ele, o card não mostra prazo nem a exibição (ficam no card aberto)
  assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, nada de prazo nem de exibição no card');
  assert.equal(await p.locator('.prod-blocos').getByText('sem prazo').count(), 0, 'nada de "sem prazo"');
  // #210: o redator e o editor do Roteiro ligado; sem o Roteiro, nada. E nunca "ao ar"
  assert.deepEqual(await festa.locator('.prod-quem > span').evaluateAll((ss) => ss.map((x) => x.getAttribute('aria-label'))), ['Redator: Rita Sousa', 'Editor: Edu Lopes']);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.prod-quem').count(), 0, 'sem o Roteiro, sem redator nem editor');
  assert.equal(await p.locator('.prod-card', { hasText: /ao ar/ }).count(), 0, 'nada de "ao ar"');
  assert.equal(await artesDoCard(cardDe(p, 'Show da Noite')), '3 artes');
  // os designers e o marcador de Produzindo
  const novela = cardDe(p, 'Novela Sinfonia');
  assert.equal(await designersDe(novela), 'Dora Lima, Enzo Prado');
  // #402: o marcador nas etiquetas do topo; em Produzindo, a lista das artes (a contagem no rótulo dela)
  assert.equal((await novela.locator('.prod-etiquetas-topo .prod-marcador').textContent()).trim(), 'Aguardando material');
  assert.equal(await novela.locator('.prod-lista-artes ul').getAttribute('aria-label'), '2 artes');
  await versoesNosCards(p, `computador ${largura}px`);

  // o Entregue: só os dos últimos 7 dias (#284), o mais antigo recolhido; a arquivada não aparece
  assert.deepEqual(await claquetes(p, 'G5', 'entregue'), [`Jogo Final ${dm(0)}`]);
  assert.doesNotMatch(await coluna(p, 'G5', 'entregue').locator('h3').textContent(), /últimos/, 'o topo do Entregue sem o rótulo dos dias');
  assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0);
  assert.equal(await cardDe(p, 'RIO Show').count(), 0);

  // as sem card ficam no bloco delas, marcadas; o filme sem designer, no bloco dos filmes (#217), recolhido: a contagem
  assert.equal(await cardDe(p, 'Cozinha de Vó').locator('.prod-sem-card').count(), 1);
  assert.equal(await festa.locator('.prod-sem-card').count(), 0);
  assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), [`Filme da Tarde ${dm(4)}`], 'o filme sem designer no bloco dos filmes');
  assert.equal(await p.locator('.prod-bloco:not([data-praca="FILMES"])').locator('.prod-card', { hasText: 'Filme da Tarde' }).count(), 0, 'o filme não se repete na praça');

  await semRolagemDeLado(p, `computador ${nome}`);
  await capturar(p, `01-producoes-${largura}-${nome}`);
  await topoPreso(p, largura);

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
  console.log(`ok: computador ${nome} (${largura}px): os blocos lado a lado, na largura toda, cada praça rolando sozinha (a quina redonda), as colunas com a contagem, os cards na ordem do prazo (sem o "sem prazo" e sem a exibição, #217), o redator e o editor, o Entregue recente`);
}

async function noTablet(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPad Mini'], colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(p);
  // #210: abre com o que cabe; #412: todas as praças com Produção abertas, com a área rolando para o lado
  assert.deepEqual(await recolhidos(p), ['RJ', 'IN'], 'tablet: todas as praças com Produção abertas');
  // #419: os Filmes abertos com a G5 e o SP
  await p.waitForFunction(() => document.querySelectorAll('.prod-bloco:not(.recolhido)').length === 3);
  await quieta(p);
  await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));
  const m = await medidasDosBlocos(p);
  assert.equal(new Set(m.blocos.map((b) => b.top)).size, 1, 'tablet: os blocos lado a lado');
  assert.ok(m.blocos[0].right <= m.area.right + 1, `tablet: cabe um bloco inteiro (${m.blocos[0].width}px em ${m.largura}px)`);
  assert.ok(m.rolaDeLado > 0, 'tablet: a área rola para o lado entre as praças');
  const topos = await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, 'tablet: no bloco, as colunas lado a lado');
  assert.deepEqual(await passamDaBorda(p), [], 'tablet: nada passa da borda do card');
  await versoesNosCards(p, 'tablet');
  await semRolagemDeLado(p, 'tablet');
  await capturar(p, '02-producoes-tablet');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: tablet: um bloco inteiro à vista, a área rola para o lado entre as praças');
}

/**
 * #210: a tela abre com o que couber expandido (nunca toda fechada: a recolhida também abre quando há lugar, e a não
 * recolhida vem primeiro), e com espaço os cards de uma coluna ficam em grade, sem esticar.
 */
async function oQueCabeEAGrade(navegador, url, api) {
  const preferir = (recolhidos) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': recolhidos, 'producoes.ordem': [] }) });
  // todas recolhidas (também os filmes e os VTs, #217): abre com as que cabem (a 1440 px, duas, com os fechados ao lado)
  await preferir(['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN']);
  let a = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  await a.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  // (#284: o RJ e o IN, sem Produção, não abrem: ficam na pilha)
  assert.deepEqual(await recolhidos(a.p), ['RJ', 'IN'], 'todas recolhidas: a tela abre com o que cabe, nunca toda fechada');
  await a.ctx.close();
  // a 1440 px cabem duas; as não recolhidas (os Filmes e o SP) vêm primeiro
  await preferir(['G5', 'IN', 'VTS']);
  a = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  await a.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(a.p), ['G5', 'RJ', 'IN'], '1440 px: as duas que cabem, as não recolhidas primeiro');
  assert.deepEqual(await a.p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['FILMES', 'SP'], '1440 px: abertas as não recolhidas');
  assert.ok(await a.p.locator('.prod-blocos').evaluate((x) => x.scrollWidth <= x.clientWidth + 1), '1440 px: o que abriu cabe, sem rolar para o lado');
  assert.deepEqual(a.erros, []);
  await a.ctx.close();
  // a grade: com o SP sozinho aberto a 1920 px, os cards da Entrada lado a lado, cada um entre o mínimo e o dobro
  await preferir([]);
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    for (const praca of ['G5', 'FILMES']) if (await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-recolher`).count()) await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-recolher`).click();
    await p.waitForFunction(() => document.querySelectorAll('.prod-bloco:not(.recolhido)').length === 1);
    await quieta(p);
    const grade = await coluna(p, 'SP', 'entrada').locator('.prod-card').evaluateAll((cs) => cs.map((c) => ({ top: Math.round(c.getBoundingClientRect().top), w: Math.round(c.getBoundingClientRect().width) })));
    // #454: a coluna tem largura fixa pelo tamanho (médio = 260 px): cabe um card por linha, sem esticar com a sobra da tela
    assert.ok(grade.length >= 2 && grade[0].top < grade[1].top && grade.every((c) => c.w >= 236 && c.w <= 472), `a largura é fixa, os cards cheios na coluna, nem apertados nem largos (${JSON.stringify(grade)})`);
    assert.deepEqual(await passamDaBorda(p), [], 'na grade, nada passa da borda do card');
    await capturar(p, `03-producoes-grade-${nome}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  await preferir([]);
  console.log('ok: #210: abre com o que cabe (nunca toda fechada, a não recolhida primeiro) e, com espaço, os cards em grade');
}

async function noCelular(navegador, url, tema, chamadasAoTrello) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // as praças uma embaixo da outra, e as etapas de cada uma também
  const blocos = await p.locator('.prod-bloco').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })));
  assert.ok(blocos.every((b, i) => i === 0 || blocos[i - 1].bottom <= b.top), 'no celular, as praças uma embaixo da outra');
  const caixas = await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom, left: Math.round(r.left) })));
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

/** Arrasta a praça pela faixa do nome com o mouse até o meio do bloco de destino; `antes` olha a tela com ela no ar. */
async function arrastarPraca(p, praca, destino, antes = async () => {}) {
  // (na recolhida, pela sigla: o topo dela tem a seta, que é botão)
  const faixa = p.locator(`.prod-bloco[data-praca="${praca}"]`).locator('.prod-bloco-topo, .prod-recolhido h2').first();
  const caixa = await faixa.boundingBox();
  const de = { x: caixa.x + Math.min(40, caixa.width / 2) - 40, y: caixa.y + Math.min(20, caixa.height / 2) - 20 };
  await p.mouse.move(de.x + 40, de.y + 20);
  await p.mouse.down();
  const para = await p.locator(`.prod-bloco[data-praca="${destino}"]`).boundingBox();
  // (#239: os blocos têm larguras diferentes, pelas colunas finas: o meio da praça no ar passa 20 px do meio do destino)
  const bloco = await p.locator(`.prod-bloco[data-praca="${praca}"]`).boundingBox();
  const meio = para.x + para.width / 2 + (para.x < bloco.x ? -20 : 20);
  await p.mouse.move(meio - bloco.width / 2 + (de.x + 40 - bloco.x), de.y + 20, { steps: 12 });
  await antes();
  await p.mouse.up();
}

/** Arrasta a praça pela alça com o dedo (os toques do Chromium): encosta, anda, segura (perto da borda, a área rola
    sozinha) e solta. `segurar`: ms, ou uma função que espera a condição de soltar (a rolagem sozinha anda por quadro, e
    sob carga o navegador dá menos quadros: um tempo fixo às vezes solta antes de chegar). */
async function arrastarPracaNoDedo(p, praca, dx, dy, segurar = 0) {
  const cdp = await p.context().newCDPSession(p);
  const alca = await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-alca`).boundingBox();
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
 * #159, arrumar as praças arrastando: no mouse, pela faixa do nome, o SP vai para antes da G5, e a vizinha abre o espaço
 * deslizando; a ordem fica guardada (recarregar, outro aparelho) e a outra pessoa não é afetada; Esc cancela. #284: a
 * ordem é a das abertas (as recolhidas ficam na pilha, na ordem das praças); a recolhida arrastada para fora da pilha
 * abre onde fica, e o clique do fim do arrasto não a fecha. No dedo (o tablet e o celular), pela alça. Por fim, a ordem
 * de fábrica de volta.
 */
async function arrumarAsPracas(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.ordem': [], 'producoes.recolhidos': ['FILMES', 'VTS'] }) })).status), 200);
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(p);
  const abertas = (pg) => pg.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  assert.deepEqual(await abertas(p), ['G5', 'SP']);
  // (o arrasto guarda as recolhidas e a ordem, cada uma no seu pedido)
  const guardou = (pg = p) => pg.waitForRequest((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT' && /producoes\.ordem/.test(r.postData() ?? ''));
  // o SP (aberto) vai para o começo
  let gravou = guardou();
  await gravarMovimento(p);
  await arrastarPraca(p, 'SP', 'G5', async () => {
    const noAr = await p.locator('.prod-bloco.levantado').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
    assert.deepEqual(noAr, ['SP'], 'a praça no ar, levantada');
    assert.deepEqual(await abertas(p), ['SP', 'G5'], 'as outras abrem o lugar dela na hora');
    const houve = await movimento(p);
    assert.ok(houve.includes('deslize bloco G5') && !houve.includes('deslize bloco SP'), `a vizinha desliza para abrir o espaço (${houve})`);
    await capturar(p, '21-producoes-arrumando');
  });
  assert.deepEqual(JSON.parse((await gravou).postData()), { 'producoes.ordem': ['SP', 'G5', 'FILMES', 'VTS', 'RJ', 'IN'] });
  assert.equal(await p.locator('.prod-bloco.levantado').count(), 0, 'solta, ela assenta');
  assert.equal(await p.getByRole('dialog').count(), 0, 'o arrasto não abre nada');
  // Esc cancela: a ordem volta
  await arrastarPraca(p, 'SP', 'G5', async () => {
    assert.equal(await p.locator('.prod-bloco.levantado').count(), 1, 'a praça no ar');
    await p.keyboard.press('Escape');
  });
  await assentou(p);
  assert.deepEqual(await abertas(p), ['SP', 'G5'], 'o Esc cancela');
  // #284: a recolhida (os Filmes, na pilha) arrastada para fora da pilha abre onde fica; o clique do fim não a fecha
  gravou = guardou();
  await arrastarPraca(p, 'FILMES', 'G5');
  await gravou;
  await quieta(p);
  const depois = await abertas(p);
  assert.ok(depois.length === 3 && depois.includes('FILMES') && depois[0] !== 'FILMES', `a recolhida arrastada abre onde ficou (${depois})`);
  assert.deepEqual(await recolhidos(p), ['RJ', 'IN'], 'e saiu da pilha');
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(p);
  // (#412: todas as que ela deixou abertas, na ordem dela, com a área rolando para o lado)
  assert.deepEqual(await abertas(p), depois, 'depois de recarregar, a ordem continua');
  const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await outra.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await abertas(outra.p), ['G5', 'FILMES', 'SP'], 'a outra pessoa, na ordem de fábrica (#419: os Filmes com as praças)');
  await outra.ctx.close();
  assert.deepEqual(erros, []);
  await ctx.close();

  // no dedo (o tablet, no mesmo aparelho da pessoa): pela alça, a primeira recolhida com Produção sai da pilha e abre
  const tab = await abrir(navegador, url, { ...devices['iPad Mini'], colorScheme: 'dark' });
  await tab.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(tab.p);
  // (#412: todas as praças com Produção abrem; a última aberta fica recolhida antes, para sair da pilha pela alça)
  const ultimaAberta = (await abertas(tab.p)).at(-1);
  await tab.p.evaluate(async (x) => {
    const eu = await (await fetch('/api/eu')).json();
    await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [...(eu.preferencias['producoes.recolhidos'] ?? []), x] }) });
  }, ultimaAberta);
  await tab.p.reload();
  await tab.p.locator(`.prod-pilha > .prod-bloco[data-praca="${ultimaAberta}"]`).waitFor();
  await quieta(tab.p);
  await tab.p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));
  const daPilha = await tab.p.locator('.prod-pilha > .prod-bloco:not([data-vazio])').first().getAttribute('data-praca');
  // (a alça à vista: a pilha rola por dentro)
  await tab.p.locator(`.prod-pilha > .prod-bloco[data-praca="${daPilha}"]`).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
  await quieta(tab.p);
  const g = guardou(tab.p);
  await arrastarPracaNoDedo(tab.p, daPilha, 160, 0);
  const pedido = JSON.parse((await g).postData())['producoes.ordem'];
  await quieta(tab.p);
  assert.ok((await abertas(tab.p)).includes(daPilha) && pedido.includes(daPilha), `no dedo, pela alça, a recolhida abre (${daPilha}: ${await abertas(tab.p)})`);
  await capturar(tab.p, '22-producoes-tablet-arrumada');
  assert.deepEqual(tab.erros, []);
  await tab.ctx.close();
  // no celular, as praças uma embaixo da outra: pela alça, a última aberta sobe para o começo (a página rola sozinha)
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'light' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(cel.p);
  const noCel = await abertas(cel.p);
  const ultima = noCel.at(-1);
  await cel.p.locator(`.prod-bloco[data-praca="${ultima}"]`).evaluate((b) => b.scrollIntoView({ block: 'center' }));
  const alcaNoCel = await cel.p.locator(`.prod-bloco[data-praca="${ultima}"] .prod-alca`).boundingBox();
  const gc = guardou(cel.p);
  // segura até a página chegar ao topo (a rolagem sozinha), e um pouco mais para a praça assentar na frente
  await arrastarPracaNoDedo(cel.p, ultima, 0, 30 - alcaNoCel.y, async () => {
    await cel.p.waitForFunction(() => scrollY === 0, null, { timeout: 10_000 });
    await cel.p.waitForTimeout(200);
  });
  await assentou(cel.p);
  assert.equal(JSON.parse((await gc).postData())['producoes.ordem'][0], ultima, 'no celular, pela alça, de baixo para cima');
  assert.equal((await abertas(cel.p))[0], ultima);
  await semRolagemDeLado(cel.p, 'celular arrumando');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  // a ordem de fábrica de volta, pela rota
  const volta = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  await volta.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await volta.p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.ordem': [], 'producoes.recolhidos': [] }) })).status), 200);
  await volta.ctx.close();
  console.log('ok: arrumar as praças arrastando: pela faixa do nome (mouse) e pela alça (dedo), as vizinhas deslizando, o Esc cancela, a recolhida arrastada abre (#284), a ordem guardada por pessoa');
}

/** #159, as divisórias por dia no Entregue: hoje, ontem e o dia curto ("qua 25/11"), do mais novo para o mais velho. */
async function divisoriasPorDia(navegador, url, db) {
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Festa na Praça%'").run(new Date().toISOString());
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Show da Noite%'").run(ha(2));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Cozinha de Vó%'").run(ha(1));
  for (const [tema, opcoes] of [['claro', { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' }], ['escuro', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes);
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const dias = coluna(p, 'SP', 'entregue').locator('.prod-dia');
    assert.deepEqual(await textos(dias.locator('.prod-dia-nome')), ['hoje', 'ontem', prazo(-2)], `${tema}: as divisórias por dia`);
    // (#284: a divisória é um item da lista, e os cards do dia vêm depois dela)
    const porDia = await coluna(p, 'SP', 'entregue').locator('.prod-cards > .vaga-y:not(.saindo)').evaluateAll((vs) =>
      vs.reduce((g, v) => (v.querySelector('.prod-dia') ? [...g, []] : (g.at(-1)?.push(v.querySelector('.prod-claquete-texto').textContent.replace(/\s+/g, ' ').trim().replace(/ \([A-Z]+\)$/, '')), g)), []),
    );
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
  ['noComputador', async (c) => { for (const tema of ['light', 'dark']) await noComputador(c.navegador, c.url, tema, c.chamadasAoTrello); }],
  ['noTablet', (c) => noTablet(c.navegador, c.url)],
  ['oQueCabeEAGrade', (c) => oQueCabeEAGrade(c.navegador, c.url, c.api)],
  ['noCelular', async (c) => { for (const tema of ['light', 'dark']) await noCelular(c.navegador, c.url, tema, c.chamadasAoTrello); }],
  ['entradaNoCelular', (c) => entradaNoCelular(c.navegador, c.url)],
  ['topoEntreAsTelas', (c) => topoEntreAsTelas(c.navegador, c.url)],
  ['arrumarAsPracas', (c) => arrumarAsPracas(c.navegador, c.url)],
  ['divisoriasPorDia', (c) => divisoriasPorDia(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { iconesSemPulo, topoParado, blocosLadoALado, topoPreso, noComputador, noTablet, oQueCabeEAGrade, noCelular, entradaNoCelular, topoEntreAsTelas, arrastarPraca, arrastarPracaNoDedo, arrumarAsPracas, divisoriasPorDia } };
