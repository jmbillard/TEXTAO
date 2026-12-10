// A busca e os filtros.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { letraAMao, textosInclinados, checksVerdes, lugarDaLupa, movimentoDaVaga, rolagemNosCantos, vagaSemSalto } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, GRAVACOES, INDO, LIA, RUI, abrir, abrirAsPracas, assentou, capturar, card, cardDe, claquetes, coluna, contas, contasRecolhido, designersDe, devices, dm, gravarMovimento, movimento, mudarNoCard, passamDaBorda, quieta, semAsLeituras, semRolagemDeLado, textos } = require('./comum.cjs');

/** O espaço pega o card e a busca no histórico (#161). */
async function espacoEBusca(navegador, url, db, api, chamadasAoTrello) {
  // o palco: a Novela na Entrada da G5, sem ninguém
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Novela Sinfonia%'").run();
  await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(p);
  chamadasAoTrello.splice(0);
  const novela = cardDe(p, 'Novela Sinfonia');
  // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
  {
    const lugar = await lugarDaLupa(p);
    assert.ok(lugar.ok, `Produções: a lupa na barra do topo, à esquerda do perfil (${JSON.stringify(lugar)})`);
    assert.deepEqual(await checksVerdes(p), [], 'Produções: nenhum check verde de estado');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'Produções: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
    assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${'Produções: nenhum check verde de estado'}`);
  }
  const lupa = p.getByRole('searchbox', { name: 'Buscar nas produções' });

  // com o foco no campo da busca, o espaço é do campo: nada muda
  await lupa.focus();
  await novela.locator('.prod-atracao, .prod-leve-atracao').first().hover();
  await p.keyboard.press(' ');
  await assentou(p);
  assert.equal(await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1, 'no campo de texto, o espaço não pega');
  assert.equal(await p.locator('.desfazer').count(), 0);
  assert.deepEqual(semAsLeituras(chamadasAoTrello), []);
  await lupa.press('Escape');

  // o espaço sobre o card: o "Produzir", com o deslize para a Produzindo e a caixinha de desfazer
  await novela.locator('.prod-atracao, .prod-leve-atracao').first().hover();
  await gravarMovimento(p);
  await p.keyboard.press(' ');
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  assert.ok((await movimento(p)).some((m) => m.startsWith('deslize card Novela Sinfonia')), 'o card pego pelo espaço desliza para a Produzindo');
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match(await caixinha.textContent(), /Produzindo Novela Sinfonia/);
  assert.equal(await designersDe(cardDe(p, 'Novela Sinfonia')), 'Lia Moraes');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`POST /cards/${card(4)}/idMembers ?value=membroLia`]);
  assert.equal(await p.locator('[role="dialog"]').count(), 0, 'o espaço sobre o card não abre a Produção');
  await capturar(p, '24-producoes-espaco-pegou');
  // de novo, no card que já é dela: nada
  await quieta(p);
  await cardDe(p, 'Novela Sinfonia').locator('.prod-atracao, .prod-leve-atracao').first().hover();
  await p.keyboard.press(' ');
  await assentou(p);
  assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1);
  assert.deepEqual(semAsLeituras(chamadasAoTrello), [], 'o espaço no card que já é da pessoa não faz nada');
  assert.equal(await p.evaluate(() => scrollY + (document.querySelector('.prod-blocos')?.scrollTop ?? 0)), 0, 'o espaço não rola a página');
  // o Desfazer da caixinha, como no Produzir
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`DELETE /cards/${card(4)}/idMembers/membroLia`]);
  console.log('ok: o espaço sobre o card pega (o deslize, a caixinha, o Desfazer); no card que já é da pessoa e no campo de texto, nada');

  // a busca (#161; #350: na visualização escolhida): o entregue de 5 dias atrás, que os blocos não mostram, sem caixa
  // nem acento, aparece no Kanban, na coluna Entregue da praça dele; as praças e as colunas ficam, só com o que bate
  assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0, 'o Jogo Antigo não está nos blocos');
  const topo = p.locator('.prod-na-busca');
  const t0 = Date.now();
  await p.keyboard.press('/');
  await p.keyboard.type('JOGO antígo');
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Antigo' }).waitFor();
  const tempoDaBusca = Date.now() - t0;
  await p.waitForFunction(() => !document.querySelector('.prod-na-busca.buscando'));
  assert.equal(await p.locator('.prod-blocos').isVisible(), true, '#350: o Kanban fica (a busca não troca a tela por uma lista)');
  assert.equal(await p.locator('.prod-busca').count(), 0, '#350: sem a lista dos achados');
  await p.waitForFunction(() => document.querySelectorAll('.prod-blocos .prod-card').length === 1);
  assert.match(await topo.locator('h2').textContent(), /1 produção com/);
  assert.match(await topo.textContent(), /também as entregues há mais tempo · Esc limpa/);
  assert.equal(await designersDe(cardDe(p, 'Jogo Antigo')), 'Enzo Prado');
  assert.ok(await p.locator('.prod-bloco[data-praca="G5"]:not(.recolhido)').isVisible(), 'a praça com o achado fica aberta');
  await semRolagemDeLado(p, 'a busca');
  await capturar(p, '25-producoes-busca');
  console.log(`ok: #350: o tempo da busca no Kanban (do teclado ao card na tela): ${tempoDaBusca} ms`);
  // pela pessoa, pela atração e pela claquete
  await lupa.fill('dora');
  await cardDe(p, 'Jogo Final').waitFor();
  await lupa.fill('ENZO');
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .prod-card .prod-claquete')].map((e) => e.textContent.slice(0, 11)).join('|') === 'Jogo Antigo');
  await lupa.fill('festa na praca');
  await cardDe(p, 'Festa na Praça').waitFor();
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .prod-card .prod-claquete')].every((e) => e.textContent.startsWith('Festa na Praça')));
  // um clique abre a Produção; o Esc fecha, e o foco volta para o card
  await lupa.fill('jogo antigo');
  await p.waitForFunction(() => document.querySelectorAll('.prod-blocos .prod-card').length === 1 && document.querySelector('.prod-blocos .prod-claquete')?.textContent.startsWith('Jogo Antigo'));
  await quieta(p);
  await cardDe(p, 'Jogo Antigo').locator('.prod-claquete').click();
  const dialogo = p.locator('[role="dialog"]');
  await dialogo.waitFor();
  assert.match(await dialogo.textContent(), /Jogo Antigo/);
  await capturar(p, '26-producoes-busca-aberta');
  await p.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'detached' });
  assert.equal(await lupa.inputValue(), 'jogo antigo', 'o Esc da Produção aberta só fecha ela');
  // o Esc fora do campo limpa a busca: a linha do que achou sai, e o Kanban volta inteiro, ainda Kanban
  await p.locator('body').click({ position: { x: 5, y: 300 } });
  await p.keyboard.press('Escape');
  await topo.waitFor({ state: 'detached' });
  assert.equal(await lupa.inputValue(), '');
  assert.ok(await p.locator('.prod-blocos').isVisible(), 'o Esc não troca a visualização');
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await cardDe(p, 'Jogo Antigo').waitFor({ state: 'detached' }); // sem a busca, o entregue antigo sai
  // na Lista: a mesma busca, nas mesmas praças e linhas, só com o que bate; o Esc limpa e a Lista fica
  await p.getByRole('radio', { name: 'Lista' }).click();
  await p.locator('.prod-grupos').waitFor();
  await lupa.fill('jogo antigo');
  await p.locator('.prod-grupos .prod-card', { hasText: 'Jogo Antigo' }).waitFor();
  await p.waitForFunction(() => document.querySelectorAll('.prod-grupos .prod-card').length === 1);
  assert.equal(await p.locator('.prod-blocos').count(), 0, 'na Lista, a Lista');
  assert.match(await topo.locator('h2').textContent(), /1 produção com/);
  // #363: na busca, o rodapé dos entregues sem o "nos últimos dias" (a busca traz as entregues de qualquer tempo)
  assert.equal((await p.locator('.prod-grupos .prod-mais').textContent()).replace(/\s+/g, ' ').trim(), '+ 1 entregue');
  await capturar(p, '25b-producoes-busca-lista');
  await lupa.press('Escape');
  await topo.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.prod-grupos').isVisible(), 'o Esc não troca a Lista');
  // #411: a volta ao Kanban fica guardada no servidor (a preferência da pessoa) antes de fechar; sem esperar, com a
  // máquina carregada, o contexto fechava antes do PUT e o celular, logo abaixo, abria na Lista, sem os blocos
  const guardouOKanban = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && /"kanban"/.test(r.request().postData() ?? ''));
  await p.getByRole('radio', { name: 'Kanban' }).click();
  await p.locator('.prod-blocos').waitFor();
  await guardouOKanban;
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular: a busca filtra a visualização e cabe sem rolar para o lado
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  const lugarNoCelular = await lugarDaLupa(cel.p);
  assert.ok(lugarNoCelular.ok, `celular: a lupa na barra do topo, à esquerda do avatar (${JSON.stringify(lugarNoCelular)})`);
  await cel.p.locator('.lupa-do-topo .busca.lupa').click();
  await cel.p.keyboard.type('jogo');
  await cardDe(cel.p, 'Jogo Antigo').waitFor();
  await cel.p.waitForFunction(() => !document.querySelector('.prod-na-busca.buscando'));
  const borda = await cel.p.locator('.prod-card').evaluateAll((bs) => bs.map((b) => parseFloat(getComputedStyle(b).borderLeftWidth)));
  assert.ok(borda.every((w) => w <= 1), 'nada de unha nos cards');
  await semRolagemDeLado(cel.p, 'celular: a busca');
  await capturar(cel.p, '27-producoes-busca-celular');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: a busca (#350: na visualização escolhida, Kanban e Lista): pela claquete, pela pessoa e pela atração, sem caixa nem acento, com o entregue antigo na coluna Entregue; o clique abre a Produção; o Esc limpa sem trocar a visualização; no celular, cabe');
}

/**
 * #217: os filmes sem designer e os VTs nos blocos deles, no fim, como uma praça a mais (as mesmas colunas, a mesma
 * grade; o card num bloco só), e os filtros "sem designer" e "meus cards" na ponta da linha do título: valem na tela
 * inteira, juntos (os de um ou de outro), e ficam lembrados por pessoa. Os cards que saem e voltam fecham e abrem a vaga;
 * com o movimento reduzido, nada anima. No computador (1920 px) e no celular, claro e escuro.
 */
/**
 * #285: o filtro das prioridades nas Produções, a mesma pílula e o mesmo comportamento da Agenda da fila: "prioridades N"
 * na ponta da linha do título, depois de "sem designer" e "meus cards" (a `PilulaDeFiltro`); ligado, só os cards de
 * prioridade, de estalo (nenhuma vaga fechando nem card deslizando); vale junto com os outros filtros (o número conta o
 * que eles deixaram); sem prioridade à vista, o número vai a zero e continua ligado, com o aviso (#317); não fica lembrado. No celular, no
 * tamanho do dedo e sem rolar para o lado.
 */
async function oFiltroDasPrioridades(navegador, url, db, api) {
  // o palco: só a Festa com a prioridade ALTA, sem ajuste à mão; nenhuma da Lia
  db.prepare('UPDATE producoes SET prioridade = NULL, prioridade_a_mao = NULL').run();
  db.prepare("UPDATE producoes SET prioridade = 'ALTA' WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%'").run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false } };
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const prio = (p) => pilula(p, 'prioridades');
  const numero = async (p) => (await prio(p).locator('b').textContent()).trim();
  const aVista = (p) => p.evaluate(() => [...document.querySelectorAll('.prod-bloco:not(.recolhido) .vaga-y:not(.saindo) .prod-card .prod-claquete-texto')].map((e) => e.textContent.replace(/\s+/g, ' ').trim().replace(/ \d.*$/, '')));
  // a cada quadro, durante a troca: as vagas no meio do caminho e os cards em movimento (devem ficar em zero)
  const vigiar = (p) =>
    p.evaluate(() => {
      window.__trocas = [];
      const f = () => {
        window.__trocas.push(document.querySelectorAll('.prod-cards > .vaga-y.saindo, .prod-cards > .vaga-y.entrando').length + [...document.querySelectorAll('.prod-card')].filter((c) => c.getAnimations().length).length);
        if (window.__trocas.length < 40) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
  const deEstalo = async (p) => {
    await p.waitForFunction(() => window.__trocas.length >= 40);
    return (await p.evaluate(() => window.__trocas)).every((n) => n === 0);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    await quieta(p);
    const lembrou = [];
    p.on('request', (r) => r.method() === 'PUT' && new URL(r.url()).pathname === '/api/eu/preferencias' && lembrou.push(r.postData() ?? ''));
    // a mesma pílula de "sem designer" e "meus cards", depois delas, desligada
    await prio(p).waitFor();
    assert.equal(await numero(p), '1');
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.firstChild.textContent.trim())), ['sem designer', 'meus cards', 'prioridades'], 'na ponta, depois de "sem designer" e "meus cards"');
    // ligar: só a de prioridade, de estalo
    const antes = await aVista(p);
    assert.ok(antes.length > 1 && antes.includes('Festa na Praça'), `abre com todos (${antes})`);
    await vigiar(p);
    await prio(p).click();
    assert.ok(await deEstalo(p), 'ligar troca os cards de estalo: nenhuma vaga fechando nem card deslizando');
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true');
    assert.equal(await prio(p).locator('svg').count(), 0, 'sem risco');
    assert.deepEqual(await aVista(p), ['Festa na Praça'], 'ligado, só a de prioridade');
    assert.deepEqual(await contas(p, 'SP'), [1, 0, 0], 'as contagens acompanham');
    await capturar(p, `60-producoes-prioridades-${nome}`);
    // desligar: tudo volta, de estalo
    await vigiar(p);
    await prio(p).click();
    assert.ok(await deEstalo(p), 'desligar traz os cards de estalo');
    const depois = await aVista(p);
    assert.deepEqual([...depois].sort(), [...antes].sort(), `tudo volta (${antes} → ${depois})`);
    // junto com "sem designer": a Festa continua (sem designer); com "meus cards" só, nenhuma prioridade da Lia
    await prio(p).click();
    await pilula(p, 'sem designer').click();
    await quieta(p);
    assert.equal(await numero(p), '1');
    assert.deepEqual(await aVista(p), ['Festa na Praça']);
    await pilula(p, 'sem designer').click();
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => [...document.querySelectorAll('.prod-filtros .cfg-filtro')].find((b) => /prioridades/.test(b.textContent))?.querySelector('b')?.textContent === '0');
    // #317: sem prioridade à vista, o número vai a zero e o filtro continua ligado, com o aviso dos filtros
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true', 'sem prioridade à vista, continua ligado');
    await p.locator('.nada-no-filtro', { hasText: 'nenhuma prioridade sua' }).waitFor();
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    await quieta(p);
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true', 'continua ligado');
    assert.deepEqual(await aVista(p), ['Festa na Praça'], 'sem o "meus cards", a de prioridade de novo');
    await prio(p).click();
    await quieta(p);
    // não fica lembrado: ligado e recarregado, volta desligado
    await prio(p).click();
    await p.reload();
    await prio(p).waitFor();
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'false', 'recarregado, volta desligado');
    assert.ok(lembrou.every((d) => !/prioridade/.test(d)), 'o filtro das prioridades não vai para as preferências');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // no celular: no tamanho do dedo, sem rolar para o lado
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').waitFor();
    await prio(cel.p).waitFor();
    assert.ok((await prio(cel.p).boundingBox()).height >= DEDO, 'no celular, a pílula com 44px');
    await prio(cel.p).click();
    await quieta(cel.p);
    assert.deepEqual(await aVista(cel.p), ['Festa na Praça']);
    await semRolagemDeLado(cel.p, `celular ${nome}, com o filtro das prioridades`);
    await capturar(cel.p, `61-producoes-celular-prioridades-${nome}`);
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  assert.equal((await preferir(limpo)).status, 200);
  console.log('ok: #285, o filtro das prioridades nas Produções (a pílula da Fila: liga e desliga de estalo, com os outros filtros, continua ligado sem prioridade, não fica lembrado), no computador e no celular');
}

async function filmesEVtsEFiltros(navegador, url, db, api) {
  const agoraIso = new Date().toISOString();
  // dois VTs: o do Rio, com dois designers (um é a Lia), e o da G5, sem designer
  const vt = db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)");
  vt.run('e2e-vt-rio', `RIO VT Convenção ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Dora Lima', 'Lia Moraes']), agoraIso, agoraIso);
  vt.run('e2e-vt-g5', `VT Upfront ${dm(6)}`, 'G5', 'entrada', '[]', agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare('DELETE FROM campanhas_producoes').run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false } };
  assert.equal((await preferir(limpo)).status, 200);
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const ligado = async (p, nome) => (await pilula(p, nome).getAttribute('aria-pressed')) === 'true';
  const numero = async (p, nome) => Number(await pilula(p, nome).locator('b').textContent());
  const guardou = (p) => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && r.ok());
  const abrirOsBlocos = async (p) => {
    await abrirAsPracas(p, ['FILMES', 'VTS']);
    await quieta(p);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    // #419: os Filmes e os VTs abrem junto com as praças, sem esperar sobrar lugar; abertos, os mesmos cabeçalhos,
    // colunas e contagens das praças
    assert.deepEqual((await p.locator('.prod-bloco[data-sem-opcao]').evaluateAll((bs) => bs.map((b) => [b.dataset.praca, b.classList.contains('recolhido')]))).sort(), [['FILMES', false], ['VTS', false]]);
    assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['G5', 'FILMES', 'VTS', 'SP'], 'lado a lado com as praças, na ordem da Configuração');
    assert.deepEqual(await contas(p, 'FILMES'), [1, 0, 0]);
    assert.deepEqual(await contas(p, 'VTS'), [1, 1, 0]);
    await abrirOsBlocos(p);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="FILMES"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['Filmes', '1 produção']);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="VTS"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['VTs', '2 produções']);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="VTS"] .prod-coluna-nome')), ['Entrada', 'Produzindo', 'Entregue']);
    assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), [`Filme da Tarde ${dm(4)}`]);
    assert.deepEqual(await claquetes(p, 'VTS', 'entrada'), [`VT Upfront ${dm(6)}`]);
    assert.deepEqual(await claquetes(p, 'VTS', 'produzindo'), [`RIO VT Convenção ${dm(5)}`]);
    // o card num bloco só: nem o filme nem os VTs se repetem na praça
    for (const c of ['Filme da Tarde', 'VT Upfront', 'RIO VT Convenção']) assert.equal(await cardDe(p, c).count(), 1, `${c} uma vez só`);
    // a mesma grade das praças: com espaço, os cards de uma coluna lado a lado; nada passa da borda; nada de unha
    assert.deepEqual(await passamDaBorda(p), [], 'nos blocos novos, nada passa da borda do card');
    assert.ok(await p.locator('.prod-bloco[data-sem-opcao], .prod-bloco[data-sem-opcao] .prod-card').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && ![...getComputedStyle(e).boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px[^,]*inset|inset[^,]*?(-?[\d.]+)px/g)].some((m) => Math.abs(parseFloat(m[1] ?? m[2])) > 1))), 'nada de unha (a borda esquerda grossa ou a sombra de dentro para o lado)');
    await capturar(p, `50-producoes-filmes-e-vts-${nome}`);

    // os filtros: na ponta da linha do título, ao lado do da campanha, com o número de cada um
    assert.ok(await p.locator('.prod-ferramentas > .prod-filtros + .prod-escolher-campanha').count(), 'os filtros ao lado do da campanha');
    assert.deepEqual([await ligado(p, 'sem designer'), await ligado(p, 'meus cards')], [false, false]);
    // sem designer: a Festa, o Show, a Cozinha, o filme e o VT Upfront; meus: o VT do Rio (com a Dora e a Lia)
    assert.deepEqual([await numero(p, 'sem designer'), await numero(p, 'meus cards')], [5, 1]);

    // "meus cards": a Produção com dois designers aparece para a Lia; o resto fecha a vaga
    let gravou = guardou(p);
    if (tema === 'light') {
      // #261, as vagas: o card que sai com o filtro fecha o espaço aos poucos (o VT Upfront, na Entrada dos VTs, o bloco
      // que segue aberto: #266, com "meus cards" ficam abertas só as praças com card da Lia), e o vizinho não pula
      await p.evaluate(() => {
        const vt = [...document.querySelectorAll('.prod-card')].find((c) => /VT Upfront/.test(c.textContent));
        vt.setAttribute('data-medir', 'sai');
      });
      const medida = await movimentoDaVaga(p, {
        item: '[data-medir="sai"]',
        vizinho: '.prod-bloco[data-praca="VTS"] .prod-bloco-topo',
        acao: () => pilula(p, 'meus cards').click(),
        ms: 200,
        filmar: GRAVACOES ? join(GRAVACOES, 'producoes-filtro') : '',
      });
      assert.deepEqual(vagaSemSalto(medida), [], '#261, o filtro das Produções');
    } else await pilula(p, 'meus cards').click();
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.filtros': { semDesigner: false, meus: true } });
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    assert.equal(await ligado(p, 'meus cards'), true);
    assert.deepEqual(await p.locator('.prod-bloco:not(.recolhido) .prod-card').evaluateAll((cs) => cs.map((c) => c.closest('.prod-bloco').dataset.praca)), ['VTS']);
    assert.deepEqual(await claquetes(p, 'VTS', 'produzindo'), [`RIO VT Convenção ${dm(5)}`]);
    // #266: com "meus cards", o SP (sem card da Lia) fecha; a contagem do recolhido acompanha
    assert.deepEqual(await contasRecolhido(p, 'SP'), [0, 0, 0], 'as contagens acompanham');
    await quieta(p);
    await capturar(p, `51-producoes-meus-cards-${nome}`);

    // os dois juntos: os de um ou de outro; os que voltam abrem a vaga
    gravou = guardou(p);
    await pilula(p, 'sem designer').click();
    if (tema === 'light') await p.waitForFunction(() => document.querySelectorAll('.prod-cards > .vaga-y.entrando').length > 0);
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.filtros': { semDesigner: true, meus: true } });
    await quieta(p);
    // (#266: com os dois, abrem as praças que têm card de um ou de outro)
    assert.deepEqual(await contas(p, 'SP'), [3, 0, 0]);
    assert.deepEqual(await contas(p, 'VTS'), [1, 1, 0]);
    assert.deepEqual(await contas(p, 'FILMES'), [1, 0, 0]);

    // só "sem designer": a Novela (da Dora e do Enzo) e o VT do Rio saem
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    assert.deepEqual(await contas(p, 'VTS'), [1, 0, 0]);
    assert.equal(await cardDe(p, 'Novela Sinfonia').count(), 0);
    await quieta(p);
    await capturar(p, `52-producoes-sem-designer-${nome}`);
    assert.equal(await p.locator('.prod-recusa').count(), 0);

    // lembrado por pessoa: recarregada, a tela volta com o filtro
    await p.reload();
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await pilula(p, 'sem designer').waitFor();
    assert.deepEqual([await ligado(p, 'sem designer'), await ligado(p, 'meus cards')], [true, false]);
    assert.equal(await cardDe(p, 'Novela Sinfonia').count(), 0, 'depois de recarregar, o filtro continua');
    // a outra pessoa (sem designer ligado) não tem "meus cards" e vê tudo
    const outra = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { email: RUI });
    await cardDe(outra.p, 'Novela Sinfonia').waitFor();
    assert.equal(await pilula(outra.p, 'meus cards').count(), 0, 'sem o designer ligado, sem "meus cards"');
    assert.equal(await ligado(outra.p, 'sem designer'), false);
    await outra.ctx.close();
    // desliga (a G5 ficou fechada quando a Lia abriu os blocos novos: o VT do Rio, no bloco aberto, volta)
    await pilula(p, 'sem designer').click();
    await coluna(p, 'VTS', 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // #282: o filme pego fica no bloco dos Filmes (o Produzir não o leva para a praça): desliza para a Produzindo de lá; de
  // volta à Entrada, volta na mesma Entrada
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light' });
    await cardDe(p, 'Festa na Praça').waitFor();
    await abrirAsPracas(p, ['FILMES']);
    await quieta(p);
    await gravarMovimento(p);
    await mudarNoCard(p, cardDe(p, 'Filme da Tarde'));
    await coluna(p, 'FILMES', 'produzindo').locator('.prod-card', { hasText: 'Filme da Tarde' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(await contas(p, 'FILMES'), [0, 1, 0], 'pego, o filme fica no bloco dos Filmes, em Produzindo');
    assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Filme da Tarde' }).count(), 0, 'e não vai para a praça');
    assert.ok((await movimento(p)).some((m) => m.startsWith('deslize card Filme da Tarde')), 'e desliza para a Produzindo, sem fechar a vaga');
    await mudarNoCard(p, cardDe(p, 'Filme da Tarde'), 'entrada');
    await coluna(p, 'FILMES', 'entrada').locator('.prod-card', { hasText: 'Filme da Tarde' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, nada anima: o filtro troca os cards de estalo
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, reducedMotion: 'reduce' });
    await cardDe(p, 'Festa na Praça').waitFor();
    await quieta(p);
    await p.evaluate(() => {
      window.__animadas = [];
      document.addEventListener('animationstart', (e) => e.target.closest?.('.prod-cards') && window.__animadas.push(e.animationName), true);
    });
    await pilula(p, 'sem designer').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards .prod-card[data-producao]') || document.querySelectorAll('.prod-cards .prod-card').length < 6);
    await assentou(p);
    const vagas = await p.evaluate(() => [...document.querySelectorAll('.prod-cards > .vaga-y.saindo')].map((v) => getComputedStyle(v).display));
    assert.ok(vagas.every((d) => d === 'none'), `com o movimento reduzido, quem sai some de estalo (${vagas})`);
    assert.deepEqual(await p.evaluate(() => window.__animadas), [], 'com o movimento reduzido, nada anima nos cards');
    await pilula(p, 'sem designer').click();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no celular: as pílulas no tamanho do dedo, sem rolar para o lado; os blocos um embaixo do outro, os novos no fim
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    // (cada volta do zero: o filtro que a volta de antes desligou não pode chegar ligado)
    assert.equal((await preferir(limpo)).status, 200);
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').waitFor();
    const alturas = await cel.p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    assert.ok(alturas.length === 3 && alturas.every((h) => h >= DEDO), `no celular, as pílulas com 44px (${alturas})`);
    await semRolagemDeLado(cel.p, `celular ${nome}, com os filtros`);
    // (#284: as recolhidas na pilha, em cima; as com Produção abertas, até três, os VTs por último)
    assert.deepEqual(await cel.p.locator('.prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['RJ', 'IN', 'VTS', 'G5', 'FILMES', 'SP']);
    await capturar(cel.p, `53-producoes-celular-filtros-${nome}`);
    await pilula(cel.p, 'meus cards').click();
    await cel.p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    await semRolagemDeLado(cel.p, `celular ${nome}, com "meus cards"`);
    await capturar(cel.p, `54-producoes-celular-meus-cards-${nome}`);
    // desligar e esperar o servidor guardar antes de fechar: fechado no meio, o "meus cards" ficava ligado para a volta
    // seguinte (só a praça com o card da Lia aberta, a G5 e os Filmes na pilha)
    const desligou = guardou(cel.p);
    await pilula(cel.p, 'meus cards').click();
    await desligou;
    await cardDe(cel.p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("DELETE FROM producoes WHERE id IN ('e2e-vt-rio', 'e2e-vt-g5')").run();
  console.log('ok: #217, #282: os Filmes e os VTs nos blocos das praças sem opção no Trello (o card num bloco só, o filme pego fica nos Filmes), e os filtros "sem designer" e "meus cards" (juntos, lembrados por pessoa, as vagas; com o movimento reduzido, nada anima), no computador e no celular');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['espacoEBusca', (c) => espacoEBusca(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello)],
  ['oFiltroDasPrioridades', (c) => oFiltroDasPrioridades(c.navegador, c.url, c.db, c.api)],
  ['filmesEVtsEFiltros', (c) => filmesEVtsEFiltros(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { espacoEBusca, oFiltroDasPrioridades, filmesEVtsEFiltros } };
