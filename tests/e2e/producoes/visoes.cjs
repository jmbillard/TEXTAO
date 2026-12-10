// As visões por designer e por atração e o aviso dos filtros.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { checksVerdes } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, LIA, VOCAB, abrir, abrirAsPracas, arrastar, assentou, capturar, cardDe, coluna, contas, devices, dm, gravarMovimento, ha, movimento, passamDaBorda, quieta, semRolagemDeLado, textos } = require('./comum.cjs');

/* ---------- #223, #239: a visualização (Lista ou Kanban) e o agrupamento (praça, designer ou atração) ---------- */
async function asVisoes(navegador, url, db, api) {
  const agoraIso = new Date().toISOString();
  // o palco: os VTs (o do Rio com a Dora e a Lia), a Novela com a Dora e o Enzo, o Jogo Final entregue pela Dora, o
  // resto sem designer na Entrada (com o filme)
  const vt = db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)");
  vt.run('e2e-vt-rio', `RIO VT Convenção ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Dora Lima', 'Lia Moraes']), agoraIso, agoraIso);
  vt.run('e2e-vt-g5', `VT Upfront ${dm(6)}`, 'G5', 'entrada', '[]', agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', designers = ?, entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(JSON.stringify(['Dora Lima']), ha(1));
  db.prepare('DELETE FROM campanhas_producoes').run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha deste cenário conta com eles)
  const limpo = { 'producoes.recolhidos': ['FILMES', 'VTS'], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } };
  assert.equal((await preferir(limpo)).status, 200);
  // as categorias das atrações (o cadastro de atrações, pelo vocabulário)
  const lida = await (await fetch(`${api}/producoes/por-praca`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  const atracoes = [...new Set(lida.blocos.flatMap((b) => Object.values(b.colunas).flat()).map((c) => c.atracao).filter(Boolean))];
  const categoria = (a) => (/festa|show/i.test(a) ? 'Shows' : '');
  const vocab = { ...VOCAB, programas: atracoes.map((nome) => ({ nome, chaves: [], ...(categoria(nome) ? { categoria: categoria(nome) } : {}) })) };
  const guardou = (p) => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && r.ok());
  const opcao = (p, qual, id) => p.locator(`.prod-visoes .prod-${qual} [role="radio"][data-${qual}="${id}"]`);
  /** Escolher uma opção: a escolha nova vai para as preferências, inteira. */
  const escolher = async (p, qual, id, esperado) => {
    const gravou = guardou(p);
    await opcao(p, qual, id).click();
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.visao': esperado });
  };
  const nomesDosGrupos = (p) => p.locator('.prod-grupo .prod-grupo-nome > span:first-child').allTextContents();
  const blocosDoKanban = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  /** Em cada linha da Lista à vista: a claquete no primeiro filho e o status no último. */
  const ordemNasLinhas = (p) =>
    p.locator('.prod-grupos .prod-card').evaluateAll((cs) =>
      cs.filter((c) => c.getBoundingClientRect().height > 0).map((c) => ({ claqueteNoComeco: !!c.firstElementChild?.querySelector('.prod-claquete') || !!c.firstElementChild?.matches('.prod-claquete'), statusNoFim: !!c.lastElementChild?.matches('.prod-status') })),
    );
  /** No Kanban, toda coluna vazia é fina (estreita, com o nome na vertical) e toda coluna com card tem a largura de leitura. */
  const colunasNoKanban = (p) =>
    p.locator('.prod-bloco:not(.recolhido) .prod-coluna').evaluateAll((cs) =>
      // (os cards pela contagem da coluna: os das divisórias recolhidas, #284, não estão na tela)
      cs.map((c) => ({ coluna: `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`, cards: Number(c.querySelector('h3 .prod-conta').textContent), fina: c.classList.contains('fina'), compacta: c.classList.contains('compacta'), largura: Math.round(c.getBoundingClientRect().width), vertical: getComputedStyle(c.querySelector('.prod-coluna-nome')).writingMode })),
    );
  const colunasCertas = async (p, onde, celular = false) => {
    const cs = await colunasNoKanban(p);
    assert.ok(cs.length > 0, `${onde}: há colunas`);
    for (const c of cs) {
      assert.equal(c.fina, !c.cards, `${onde}: ${c.coluna}, a vazia fina e a com card larga (${JSON.stringify(c)})`);
      // (#412: a compacta, a Entregue de início, tem a largura mínima dela)
      if (!celular) assert.ok(c.fina ? c.largura < 50 && c.vertical === 'vertical-rl' : c.largura >= (c.compacta ? 169 : 200), `${onde}: ${c.coluna}, a largura (${JSON.stringify(c)})`);
    }
  };
  const semUnha = (p) =>
    p.locator('.prod-grupo, .prod-grupos .prod-card, .prod-bloco').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && ![...getComputedStyle(e).boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px[^,]*inset|inset[^,]*?(-?[\d.]+)px/g)].some((m) => Math.abs(parseFloat(m[1] ?? m[2])) > 1)));

  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { vocab });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    // os dois seletores, independentes: a escolhida com o nome; as outras só com o ícone, o nome no title e no aria-label
    const seletor = (qual) =>
      p.locator(`.prod-visoes .prod-${qual} [role="radio"]`).evaluateAll((bs, q) => bs.map((b) => ({ id: b.dataset[q], marcada: b.getAttribute('aria-checked') === 'true', nome: b.getAttribute('aria-label'), title: !!b.dataset.dica, nomeAVista: b.querySelector('.seletor-com-icones-nome').getBoundingClientRect().width > 0, icone: !!b.querySelector('.icone-do-seletor svg') })), qual);
    assert.deepEqual(await seletor('visualizacao'), [
      { id: 'lista', marcada: false, nome: 'Lista', title: true, nomeAVista: false, icone: true },
      { id: 'kanban', marcada: true, nome: 'Kanban', title: true, nomeAVista: true, icone: true },
    ]);
    assert.deepEqual(await seletor('agrupamento'), [
      { id: 'praca', marcada: true, nome: 'Praça', title: true, nomeAVista: true, icone: true },
      { id: 'designer', marcada: false, nome: 'Designer', title: true, nomeAVista: false, icone: true },
      { id: 'atracao', marcada: false, nome: 'Atração', title: true, nomeAVista: false, icone: true },
    ]);

    // 1. Kanban × Praça: os blocos de sempre (as praças, os filmes e os VTs); toda coluna vazia fina
    // (#284: as abertas lado a lado; as recolhidas na pilha, à esquerda, os Filmes e os VTs no fim)
    assert.deepEqual(await blocosDoKanban(p), ['G5', 'SP']);
    assert.deepEqual(await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['RJ', 'IN', 'FILMES', 'VTS']);
    await colunasCertas(p, 'Kanban por praça');
    // com os filmes e os VTs abertos, a área rola para o lado, sem nada cortado
    await abrirAsPracas(p, ['FILMES', 'VTS']);
    await quieta(p);
    // (a janela estreita: as três abertas, cada uma com o mínimo das colunas dela, não cabem)
    await p.setViewportSize({ width: 1000, height: 1000 });
    await quieta(p);
    const area = await p.locator('.prod-blocos').evaluate((a) => ({ rola: a.scrollWidth > a.clientWidth + 1, overflow: getComputedStyle(a).overflowX }));
    assert.ok(area.rola && area.overflow === 'auto', `no Kanban, a área rola para o lado (${JSON.stringify(area)})`);
    await colunasCertas(p, 'Kanban por praça, a 1000 px');
    assert.deepEqual(await passamDaBorda(p), [], 'a 1000 px, nada passa da borda do card');
    await p.setViewportSize({ width: COMPUTADOR, height: 1000 });
    await quieta(p);
    await colunasCertas(p, 'Kanban por praça, com os filmes e os VTs');
    assert.deepEqual(await passamDaBorda(p), [], 'no Kanban, nada passa da borda do card');
    await capturar(p, `70-kanban-praca-${nome}`);
    await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = a.scrollWidth));
    await quieta(p);
    await capturar(p, `71-kanban-praca-rolada-${nome}`);
    await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));

    // 2. Kanban × Designer: uma faixa de colunas por designer; a de dois designers no bloco de cada um (#363); os cards deslizam
    if (tema === 'light') await gravarMovimento(p);
    await escolher(p, 'agrupamento', 'designer', { visualizacao: 'kanban', agrupamento: 'designer' });
    await p.locator('.prod-bloco[data-praca="sem-designer"]').waitFor();
    if (tema === 'light') assert.ok((await movimento(p)).some((x) => x.startsWith('deslize card ')), 'trocar o agrupamento leva os cards para o lugar novo');
    await quieta(p);
    assert.equal(await opcao(p, 'agrupamento', 'designer').locator('.icone-do-seletor[data-escolhido]').count(), 1, 'o ícone escolhido dá o pulinho');
    // (#284: o Entregue de 7 dias traz o Jogo Antigo, do Enzo)
    // #350: os Filmes e os VTs são praças: por designer, o card deles vai para o designer (ou para o Sem designer)
    // #363: a Produção de vários designers no bloco de cada um (o VT do Rio, da Dora e da Lia, também no da Lia, você)
    assert.deepEqual(await blocosDoKanban(p), ['sem-designer', 'designer:LIA MORAES', 'designer:DORA LIMA', 'designer:ENZO PRADO']);
    assert.deepEqual(await textos(p.locator('.prod-bloco .prod-sigla')), ['Sem designer', 'Lia Moraes', 'Dora Lima', 'Enzo Prado']);
    for (const d of ['DORA LIMA', 'LIA MORAES']) assert.equal(await coluna(p, `designer:${d}`, 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' }).count(), 1, `#363: o VT do Rio no bloco de ${d}`);
    assert.equal(await cardDe(p, 'RIO VT Convenção').count(), 2, '#363: o VT do Rio nos dois blocos');
    assert.equal(await p.locator('.prod-bloco[data-praca="sem-designer"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1, 'o filme sem designer no Sem designer');
    for (const d of ['DORA LIMA', 'ENZO PRADO']) assert.equal(await coluna(p, `designer:${d}`, 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1, `#363: a Novela no bloco de ${d}`);
    assert.equal(await coluna(p, 'designer:DORA LIMA', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).count(), 1);
    // #363: as contagens de cada bloco contam o card uma vez em cada (a Lia: o VT; a Dora: o VT, a Novela e o Jogo Final)
    const totalDo = async (d) => (await p.locator(`.prod-bloco[data-praca="designer:${d}"] .prod-total`).textContent()).trim();
    assert.deepEqual([await totalDo('LIA MORAES'), await totalDo('DORA LIMA')], ['1 produção', '3 produções']);
    assert.deepEqual(await contas(p, 'designer:LIA MORAES'), [0, 1, 0]);
    assert.deepEqual(await contas(p, 'designer:DORA LIMA'), [0, 2, 1]);
    // #363: abrir a cópia do bloco da Lia abre a Produção (e o Esc a fecha)
    const copiaDaLia = coluna(p, 'designer:LIA MORAES', 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' });
    await copiaDaLia.locator('.prod-claquete').click();
    await p.locator('.pa[data-producao="e2e-vt-rio"]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.pa[data-producao="e2e-vt-rio"]').waitFor({ state: 'detached' });
    await quieta(p);
    // #363: arrastar a cópia do bloco da Lia: só as colunas do bloco dela aceitam (o da Dora, não); solto no lugar, nada muda
    await arrastar(p, copiaDaLia, coluna(p, 'designer:LIA MORAES', 'produzindo'), async () => {
      const aceitam = await p.locator('.prod-coluna.aceita').evaluateAll((cs) => cs.map((c) => `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`));
      assert.ok(aceitam.length > 0 && aceitam.every((x) => x.startsWith('designer:LIA MORAES/')), `#363: só o bloco de onde o card saiu aceita (${aceitam})`);
    });
    await quieta(p);
    assert.deepEqual(await contas(p, 'designer:LIA MORAES'), [0, 1, 0], 'solto no lugar, nada muda');
    await p.evaluate(() => document.activeElement?.blur());
    await p.mouse.move(5, 300);
    assert.equal(await p.locator('.prod-bloco .prod-alca').count(), 0, 'os grupos não se arrastam');
    await colunasCertas(p, 'Kanban por designer');
    assert.ok(await semUnha(p));
    await capturar(p, `72-kanban-designer-${nome}`);

    // 3. Kanban × Atração
    await escolher(p, 'agrupamento', 'atracao', { visualizacao: 'kanban', agrupamento: 'atracao' });
    await p.locator('.prod-bloco[data-praca="categoria:SHOWS"]').waitFor();
    await quieta(p);
    assert.deepEqual(await blocosDoKanban(p), ['categoria:SHOWS', 'sem-categoria']);
    await colunasCertas(p, 'Kanban por atração');
    await capturar(p, `73-kanban-atracao-${nome}`);

    // 4. Lista × Atração: as categorias com as atrações dentro; a claquete primeiro e o status por último
    await escolher(p, 'visualizacao', 'lista', { visualizacao: 'lista', agrupamento: 'atracao' });
    await p.locator('.prod-grupos').waitFor();
    await quieta(p);
    assert.equal(await p.locator('.prod-bloco').count(), 0, 'na Lista, sem os blocos');
    assert.deepEqual(await nomesDosGrupos(p), ['Shows', 'Sem categoria']);
    const andando = lida.blocos.filter((b) => b.praca !== 'VTS').flatMap((b) => [...b.colunas.entrada, ...b.colunas.produzindo]);
    const deShows = [...new Set(andando.map((c) => c.atracao).filter((a) => categoria(a) === 'Shows'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const shows = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Shows' }) });
    assert.deepEqual(await textos(shows.locator('.prod-grupo-parte h3')), deShows.map((a) => `${a} · ${andando.filter((c) => c.atracao === a).length}`), 'as atrações dentro da categoria');
    assert.ok((await ordemNasLinhas(p)).every((o) => o.claqueteNoComeco && o.statusNoFim), 'a claquete primeiro e o status por último');
    await capturar(p, `74-lista-atracao-${nome}`);

    // 5. Lista × Designer: o Sem designer primeiro, "com" o outro designer, os entregues recolhidos, recolher e filtrar
    await escolher(p, 'agrupamento', 'designer', { visualizacao: 'lista', agrupamento: 'designer' });
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    await quieta(p);
    assert.deepEqual(await nomesDosGrupos(p), ['Sem designer', 'Lia Moraes', 'Dora Lima', 'Enzo Prado']);
    // #350: o Sem designer numa parte só, com o filme e o VT sem designer (os Filmes e os VTs são praças)
    assert.deepEqual(await textos(p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-grupo-parte h3')), []);
    assert.equal(await p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-card').count(), 5);
    assert.equal(await p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1);
    const dora = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Dora Lima' }) });
    assert.equal((await dora.locator('.prod-card', { hasText: 'Novela Sinfonia' }).locator('.prod-designers-nomes').textContent()).trim(), 'com Enzo Prado');
    // (#350: a Novela e o VT do Rio, que agora fica com a Dora)
    assert.deepEqual(await textos(dora.locator('.prod-carga > span:not(.prod-barra)')), ['2 em andamento']);
    // #363: o VT do Rio também no grupo da Lia, "com" a Dora; a contagem de cada grupo o conta uma vez
    const lia = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Lia Moraes' }) });
    assert.equal((await lia.locator('.prod-card', { hasText: 'RIO VT Convenção' }).locator('.prod-designers-nomes').textContent()).trim(), 'com Dora Lima');
    assert.deepEqual([await lia.locator('.prod-grupo-topo .prod-conta').textContent(), await dora.locator('.prod-grupo-topo .prod-conta').textContent()].map((t) => t.trim()), ['1', '3']);
    const mais = dora.locator('.prod-mais');
    assert.equal((await mais.textContent()).replace(/\s+/g, ' ').trim(), '+ 1 entregue nos últimos dias', 'fora da busca, como antes');
    await mais.click();
    await dora.locator('.prod-grupo-entregues .artes-dobra:not([data-dobrada]) .prod-card', { hasText: 'Jogo Final' }).waitFor();
    await quieta(p);
    assert.deepEqual(await passamDaBorda(p), [], 'na Lista, nada passa da borda');
    assert.ok(await semUnha(p));
    await capturar(p, `75-lista-designer-${nome}`);
    await dora.locator('.prod-grupo-chev').click();
    await dora.locator(':scope[data-recolhido]').waitFor();
    await dora.locator('.prod-grupo-topo').click();
    await dora.locator(':scope:not([data-recolhido])').waitFor();
    await pilula(p, 'meus cards').click();
    if (tema === 'light') await p.waitForFunction(() => document.querySelectorAll('.prod-grupo-cards > .vaga-y.saindo').length > 0);
    await p.waitForFunction(() => !document.querySelector('.prod-grupo-cards > .vaga-y.saindo'));
    assert.deepEqual((await p.locator('.prod-grupos .prod-card .prod-claquete-texto').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()), [`RIO VT Convenção ${dm(5)}`, `RIO VT Convenção ${dm(5)}`], '"meus cards" acha a de dois designers (#363: no grupo da Lia e no da Dora)');
    await pilula(p, 'meus cards').click();
    await cardDe(p, 'Novela Sinfonia').first().waitFor();
    await quieta(p);

    // 6. Lista × Praça: um grupo por praça, na ordem de sempre, com os filmes e os VTs
    await escolher(p, 'agrupamento', 'praca', { visualizacao: 'lista', agrupamento: 'praca' });
    await p.locator('.prod-grupo[data-grupo="G5"]').waitFor();
    await quieta(p);
    // (#284: na ordem da pessoa: abrir os Filmes e os VTs no Kanban os levou para a frente)
    assert.deepEqual(await p.locator('.prod-grupo').evaluateAll((gs) => gs.map((g) => g.dataset.grupo)), ['VTS', 'FILMES', 'G5', 'SP', 'RJ', 'IN']);
    assert.ok((await ordemNasLinhas(p)).every((o) => o.claqueteNoComeco && o.statusNoFim));
    await capturar(p, `76-lista-praca-${nome}`);

    // a busca vale (#350): na própria Lista, só as linhas que batem; o Esc volta, ainda na Lista
    await p.keyboard.press('/');
    await p.keyboard.type('jogo');
    await p.locator('.prod-na-busca').waitFor();
    await p.waitForFunction(() => { const cs = [...document.querySelectorAll('.prod-grupos .vaga-y:not(.saindo) .prod-card .prod-claquete')]; return cs.length > 0 && cs.every((e) => e.textContent.startsWith('Jogo')); });
    await p.keyboard.press('Escape');
    await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
    await p.locator('.prod-grupos').waitFor();
    // lembrada: recarregada, a Lista por praça
    await p.reload();
    await p.locator('.prod-grupo[data-grupo="G5"]').waitFor();
    assert.equal(await opcao(p, 'visualizacao', 'lista').getAttribute('aria-checked'), 'true');
    assert.equal(await opcao(p, 'agrupamento', 'praca').getAttribute('aria-checked'), 'true');
    // de volta ao Kanban por praça
    await escolher(p, 'visualizacao', 'kanban', { visualizacao: 'kanban', agrupamento: 'praca' });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    assert.equal(await p.locator('.prod-grupos').count(), 0);
    assert.deepEqual(aoTrello, []);
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // a escolha de antes (#223) é migrada: a Lista "por designer, empilhada" de antes abre na Lista por designer
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("UPDATE preferencias SET valor = ? WHERE email = ? AND chave = 'producoes.visao'").run(JSON.stringify({ visao: 'designer', layout: 'empilhado' }), LIA);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { vocab });
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    assert.equal(await opcao(p, 'visualizacao', 'lista').getAttribute('aria-checked'), 'true');
    assert.equal(await opcao(p, 'agrupamento', 'designer').getAttribute('aria-checked'), 'true');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, nada anima: nem a troca, nem o filtro, nem o recolher
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' }, '#/designer/producoes', { vocab });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    await gravarMovimento(p);
    await p.evaluate(() => {
      window.__animadas = [];
      // o que se mexe: com o movimento reduzido, o app põe toda transição em 0,01 ms (estilos.css), que não se vê
      const seVe = (e) => getComputedStyle(e.target).transitionDuration.split(',').some((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000) > 1);
      document.addEventListener('animationstart', (e) => e.target.closest?.('.prod-grupos, .prod-visoes') && window.__animadas.push(e.animationName), true);
      document.addEventListener('transitionrun', (e) => e.target.closest?.('.prod-grupos') && seVe(e) && window.__animadas.push(`transição ${e.propertyName} ${e.target.className}`), true);
    });
    await opcao(p, 'visualizacao', 'lista').click();
    await p.locator('.prod-grupos').waitFor();
    await opcao(p, 'agrupamento', 'designer').click();
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    await pilula(p, 'sem designer').click();
    await p.locator('.prod-grupo').first().locator('.prod-grupo-chev').click();
    await opcao(p, 'visualizacao', 'kanban').click();
    await assentou(p);
    assert.deepEqual((await movimento(p)).filter((m) => m.startsWith('deslize')), [], 'com o movimento reduzido, nenhum card desliza');
    assert.deepEqual(await p.evaluate(() => window.__animadas), [], 'com o movimento reduzido, nada anima nas visões');
    await pilula(p, 'sem designer').click();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no tablet e no celular, claro e escuro: as 6 combinações, sem rolar a página para o lado; no tablet, o Kanban rola a
  // área para o lado e a coluna vazia é fina; no celular, as colunas uma embaixo da outra
  for (const [aparelho, onde] of [['iPad Mini', 'tablet'], ['iPhone 13', 'celular']]) {
    for (const tema of ['light', 'dark']) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      assert.equal((await preferir(limpo)).status, 200);
      const { ctx, p, erros } = await abrir(navegador, url, { ...devices[aparelho], colorScheme: tema }, '#/designer/producoes', { vocab });
      await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
      await quieta(p);
      if (onde === 'celular') {
        const alturas = await p.locator('.prod-visoes [role="radio"]').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
        assert.ok(alturas.every((h) => h >= DEDO), `no celular, os seletores no tamanho do dedo (${alturas})`);
      }
      for (const [visualizacao, agrupamento] of [['kanban', 'praca'], ['kanban', 'designer'], ['kanban', 'atracao'], ['lista', 'atracao'], ['lista', 'designer'], ['lista', 'praca']]) {
        if ((await opcao(p, 'visualizacao', visualizacao).getAttribute('aria-checked')) !== 'true') await opcao(p, 'visualizacao', visualizacao).click();
        if ((await opcao(p, 'agrupamento', agrupamento).getAttribute('aria-checked')) !== 'true') await opcao(p, 'agrupamento', agrupamento).click();
        await p.locator(visualizacao === 'kanban' ? '.prod-blocos > .prod-bloco' : '.prod-grupos .prod-grupo').first().waitFor();
        await quieta(p);
        const combinacao = `${onde} ${nome}: ${visualizacao} por ${agrupamento}`;
        await semRolagemDeLado(p, combinacao);
        assert.ok(await p.evaluate(() => [...document.querySelectorAll('.prod-cabeca *, .prod-grupo')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)), `${combinacao}: o topo e os grupos cabem na largura`);
        assert.deepEqual(await passamDaBorda(p), [], `${combinacao}: nada passa da borda`);
        if (visualizacao === 'kanban') await colunasCertas(p, combinacao, onde === 'celular');
        // (#284: por praça, a que cabe aberta e as outras na pilha, sem rolar; por grupo, todos abertos, a área rola)
        if (visualizacao === 'kanban' && onde === 'tablet' && agrupamento !== 'praca') {
          const rola = await p.locator('.prod-blocos').evaluate((a) => a.scrollWidth > a.clientWidth + 1);
          assert.ok(rola, `${combinacao}: a área rola para o lado`);
        }
        await capturar(p, `77-${onde}-${visualizacao}-${agrupamento}-${nome}`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("DELETE FROM producoes WHERE id IN ('e2e-vt-rio', 'e2e-vt-g5')").run();
  console.log('ok: #223, #239: a visualização (Lista ou Kanban) e o agrupamento (praça, designer, atração), independentes, nas 6 combinações (lembradas, a de antes migrada); no Kanban, a coluna vazia fina e a área rolando para o lado; a de vários designers no bloco de cada um (#363); os filtros e a busca; nada anima com o movimento reduzido; no computador, no tablet e no celular, claro e escuro');
}

/**
 * #317: o filtro que esconde tudo não parece mais uma tela quebrada. A pílula ligada (a `PilulaDeFiltro`) se distingue
 * de longe da desligada; com os filtros ligados escondendo todas as Produções, no lugar das praças abertas (ao lado da
 * pilha das recolhidas, que continuam com as contagens em zero) fica a linha curta com o que está escondendo ("nenhum
 * card seu", "nenhuma prioridade") e o "desligar o filtro", que mostra tudo de novo na hora; com mais de um, um toque
 * desliga todos. Com o filtro que esconde só parte, nada muda. No Kanban e na Lista, no computador e no celular, claro e
 * escuro (a Agenda da fila fica no agenda-celular.e2e.cjs). Com CAPTURAS_317=pasta, as capturas (com ANTES=1, as do código de antes, sem conferir).
 */
async function oAvisoDosFiltros(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_317 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  const foto = async (p, nome, alvo) => {
    if (!PASTA) return;
    await quieta(p);
    await p.waitForTimeout(250);
    await (alvo ?? p).screenshot({ path: join(PASTA, `${prefixo}-${nome}.png`) });
  };
  // o palco: as Produções do começo; nenhuma da Lia, nenhuma de prioridade; a Festa sem designer (o filtro parcial)
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Filme da Tarde'];
  const guardadas = db.prepare('SELECT id, claquete, designers, prioridade, prioridade_a_mao, arquivada FROM producoes').all();
  const arquivar = db.prepare('UPDATE producoes SET arquivada = ? WHERE id = ?');
  for (const l of guardadas) arquivar.run(DO_COMECO.some((c) => l.claquete.startsWith(c)) ? 0 : 1, l.id);
  db.prepare('UPDATE producoes SET prioridade = NULL, prioridade_a_mao = NULL').run();
  db.prepare("UPDATE producoes SET designers = ? WHERE claquete NOT LIKE 'Festa na Praça%'").run(JSON.stringify(['Dora Lima']));
  db.prepare("UPDATE producoes SET designers = '[]', etapa = 'entrada' WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("UPDATE producoes SET entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const aviso = (p) => p.locator('.nada-no-filtro');
  const cardsAVista = (p) => p.locator('.prod-card').count();
  // PARTES_317=producoes,pilulas escolhe as partes (para repetir só uma)
  const parte = (k) => (process.env.PARTES_317 || 'producoes,pilulas').split(',').includes(k);
  try {
    // ---------- no computador e no celular, claro e escuro: o Kanban e a Lista ----------
    if (parte('producoes')) for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        assert.equal((await preferir(limpo)).status, 200);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 });
        await cardDe(p, 'Festa na Praça').waitFor();
        await quieta(p);
        const todos = await cardsAVista(p);
        assert.ok(todos > 2, `${nome}: abre com todos (${todos})`);
        await foto(p, `designer-${nome}-sem-filtro`);
        // o filtro parcial ("sem designer": só a Festa): nada muda, nenhum aviso
        await pilula(p, 'sem designer').click();
        await quieta(p);
        await p.waitForTimeout(500);
        if (!ANTES) {
          assert.equal(await cardsAVista(p), 1, `${nome}: "sem designer" deixa só a Festa`);
          assert.equal(await aviso(p).count(), 0, `${nome}: com o filtro parcial, nenhum aviso`);
        }
        await foto(p, `designer-${nome}-filtro-parcial`);
        await foto(p, `designer-${nome}-pilulas`, p.locator('.prod-cabeca'));
        await pilula(p, 'sem designer').click();
        await quieta(p);
        // "meus cards" sem nenhum card da Lia: o aviso, no lugar das praças abertas
        await pilula(p, 'meus cards').click();
        await quieta(p);
        await p.waitForTimeout(500);
        await foto(p, `designer-${nome}-meus-cards`);
        if (!ANTES) {
          await aviso(p).waitFor();
          assert.equal(await cardsAVista(p), 0);
          assert.match(await aviso(p).innerText(), /^nenhum card seu\s*·?\s*desligar o filtro$/, `${nome}: o aviso diz o filtro e o desligar`);
          // as praças continuam: todas na pilha das recolhidas (vazias), com as contagens em zero; o aviso ao lado, no
          // lugar das abertas (no celular, antes da pilha, logo embaixo das pílulas)
          const forma = await p.evaluate(() => {
            const a = document.querySelector('.nada-no-filtro').getBoundingClientRect();
            const pi = document.querySelector('.prod-pilha')?.getBoundingClientRect();
            return { pilha: !!pi, aoLado: pi ? a.left >= pi.right - 1 : false, antes: pi ? a.bottom <= pi.top + 1 : false, abertas: document.querySelectorAll('.prod-blocos > .prod-bloco').length, dentro: a.right <= innerWidth + 1 };
          });
          assert.ok(forma.pilha && forma.abertas === 0 && forma.dentro && (onde === 'computador' ? forma.aoLado : forma.antes), `${nome}: a pilha das recolhidas e o aviso no lugar das abertas (${JSON.stringify(forma)})`);
          await semRolagemDeLado(p, `${nome}, com o aviso`);
          assert.deepEqual(await checksVerdes(p), [], `${nome}: nada de check verde`);
          // o desligar: tudo de novo, na hora, e o filtro desligado
          await aviso(p).getByRole('button', { name: 'desligar o filtro' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          assert.equal(await pilula(p, 'meus cards').getAttribute('aria-pressed'), 'false');
          await cardDe(p, 'Festa na Praça').waitFor();
          assert.equal(await cardsAVista(p), todos, `${nome}: desligar mostra tudo de novo`);
          // "prioridades" sem nenhuma prioridade: liga e mostra o aviso
          await pilula(p, 'prioridades').click();
          await aviso(p).waitFor();
          assert.equal(await pilula(p, 'prioridades').getAttribute('aria-pressed'), 'true', `${nome}: o filtro das prioridades fica ligado, com o aviso`);
          assert.match(await aviso(p).innerText(), /^nenhuma prioridade\s*·?\s*desligar o filtro$/);
          await foto(p, `designer-${nome}-prioridades`);
          // com dois ligados, um toque desliga os dois
          await pilula(p, 'meus cards').click();
          await quieta(p);
          assert.match(await aviso(p).innerText(), /desligar os filtros$/, `${nome}: com dois ligados, "desligar os filtros"`);
          await foto(p, `designer-${nome}-dois-filtros`);
          await aviso(p).getByRole('button', { name: 'desligar os filtros' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          assert.deepEqual(await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed'))), ['false', 'false', 'false'], `${nome}: um toque desliga todos`);
          await cardDe(p, 'Festa na Praça').waitFor();
          // na Lista, o mesmo aviso no lugar dos grupos
          await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
          await quieta(p);
          await pilula(p, 'meus cards').click();
          await aviso(p).waitFor();
          assert.equal(await cardsAVista(p), 0);
          await semRolagemDeLado(p, `${nome}, a Lista com o aviso`);
          await foto(p, `designer-${nome}-lista-meus-cards`);
          await aviso(p).getByRole('button', { name: 'desligar o filtro' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          await cardDe(p, 'Festa na Praça').waitFor();
          await p.locator('.prod-visualizacao [data-visualizacao="kanban"]').click();
        } else {
          await pilula(p, 'meus cards').click();
          await quieta(p);
          await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
          await quieta(p);
          await pilula(p, 'meus cards').click();
          await quieta(p);
          await p.waitForTimeout(500);
          await foto(p, `designer-${nome}-lista-meus-cards`);
          await pilula(p, 'meus cards').click();
          await p.locator('.prod-visualizacao [data-visualizacao="kanban"]').click();
        }
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    // ---------- a pílula ligada × desligada nos 5 estilos, claro e escuro ----------
    if (parte('pilulas')) for (const estilo of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
      for (const tema of ['light', 'dark']) {
        assert.equal((await preferir({ ...limpo, 'tema.estilo': estilo, 'producoes.filtros': { semDesigner: true, meus: false } })).status, 200);
        const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 700 }, colorScheme: tema, deviceScaleFactor: 2 });
        await cardDe(p, 'Festa na Praça').waitFor();
        await foto(p, `pilulas-${estilo}-${tema === 'dark' ? 'escuro' : 'claro'}`, p.locator('.prod-filtros'));
        if (!ANTES) {
          // ligada × desligada, de longe: o fundo e o texto da ligada contrastam com os da desligada
          const [ligada, desligada] = await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.slice(0, 2).map((b) => { const c = getComputedStyle(b); return { fundo: c.backgroundColor, texto: c.color, prensada: b.getAttribute('aria-pressed') }; }));
          assert.ok(ligada.prensada === 'true' && desligada.prensada === 'false' && ligada.fundo !== desligada.fundo && ligada.texto !== desligada.texto, `${estilo} ${tema}: a ligada se distingue (${JSON.stringify([ligada, desligada])})`);
        }
        await ctx.close();
      }
  } finally {
    const voltar = db.prepare('UPDATE producoes SET designers = ?, prioridade = ?, prioridade_a_mao = ?, arquivada = ? WHERE id = ?');
    for (const l of guardadas) voltar.run(l.designers, l.prioridade, l.prioridade_a_mao, l.arquivada, l.id);
    await preferir(limpo);
  }
  if (!ANTES) console.log('ok: #317, o aviso dos filtros que escondem tudo (com o desligar) e a pílula ligada bem marcada, no Kanban e na Lista, no computador e no celular');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['asVisoes', (c) => asVisoes(c.navegador, c.url, c.db, c.api)],
  ['oAvisoDosFiltros', (c) => oAvisoDosFiltros(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { asVisoes, oAvisoDosFiltros } };
