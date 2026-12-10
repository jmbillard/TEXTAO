// A visualização do quadro (Lista ou Kanban) e o aviso dos filtros.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { checksVerdes } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, LIA, abrir, assentou, capturar, cardDe, coluna, devices, dm, gravarMovimento, ha, movimento, passamDaBorda, quieta, semRolagemDeLado } = require('./comum.cjs');

/* ---------- #223, #239, #520: a visualização (Lista ou Kanban) do quadro ---------- */
/**
 * A visualização do quadro (#520: o agrupamento por designer e por atração saiu da tela da arte; o subgrupo e as colunas
 * do quadro estão no e2e:quadro-das-producoes): o seletor com o nome só na escolhida, a Lista guardada e lembrada, a
 * busca na própria Lista, a escolha antiga migrada, nada anima com o movimento reduzido, e o tablet e o celular sem
 * rolar a página para o lado.
 */
async function asVisoes(navegador, url, db, api) {
  const agoraIso = new Date().toISOString();
  // o palco: um VT no Rio, um VT na G5, o Jogo Final entregue ontem, o resto na Entrada
  const vt = db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)");
  vt.run('e2e-vt-rio', `RIO VT Convenção ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Dora Lima', 'Lia Moraes']), agoraIso, agoraIso);
  vt.run('e2e-vt-g5', `VT Upfront ${dm(6)}`, 'G5', 'entrada', '[]', agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', designers = ?, entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(JSON.stringify(['Dora Lima']), ha(1));
  db.prepare('DELETE FROM campanhas_producoes').run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } };
  const guardou = (p) => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && r.ok() && /producoes\.visao/.test(r.request().postData() ?? ''));
  const opcao = (p, id) => p.locator(`.prod-visoes .prod-visualizacao [role="radio"][data-visualizacao="${id}"]`);
  const pilula = (p, nome) => p.locator('.prod-filtros:not(.prod-pracas-do-quadro) .cfg-filtro', { hasText: nome });
  const lista = (p) => p.locator('.quadro-caixa[data-linhas]');
  const semUnha = (p) =>
    p.locator('.quadro-coluna, .quadro-caixa[data-linhas] .prod-card').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && ![...getComputedStyle(e).boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px[^,]*inset|inset[^,]*?(-?[\d.]+)px/g)].some((m) => Math.abs(parseFloat(m[1] ?? m[2])) > 1)));
  // os seletores do topo: a escolhida com o nome; as outras só com o ícone, o nome no title e no aria-label
  const seletor = (p, classe, dado) =>
    p.locator(`.prod-visoes .${classe} [role="radio"]`).evaluateAll((bs, q) => bs.map((b) => ({ id: b.dataset[q], marcada: b.getAttribute('aria-checked') === 'true', nome: b.getAttribute('aria-label'), title: !!b.dataset.dica, nomeAVista: b.querySelector('.seletor-com-icones-nome').getBoundingClientRect().width > 0, icone: !!b.querySelector('.icone-do-seletor svg') })), dado);

  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    await p.locator('.quadro-coluna').first().waitFor();
    await quieta(p);
    assert.deepEqual(await seletor(p, 'prod-visualizacao', 'visualizacao'), [
      { id: 'lista', marcada: false, nome: 'Lista', title: true, nomeAVista: false, icone: true },
      { id: 'kanban', marcada: true, nome: 'Kanban', title: true, nomeAVista: true, icone: true },
    ]);
    assert.deepEqual(await seletor(p, 'prod-opcao-das-colunas', 'colunas'), [
      { id: 'trello', marcada: true, nome: 'Trello', title: true, nomeAVista: true, icone: true },
      { id: 'promeiro', marcada: false, nome: 'PROMeiro', title: true, nomeAVista: false, icone: true },
    ]);
    assert.equal(await p.locator('.prod-visoes .prod-agrupamento').count(), 0, '#520: sem o agrupamento na tela da arte');
    assert.ok(await semUnha(p));
    await capturar(p, `70-kanban-${nome}`);

    // a Lista: guardada inteira, os cards deslizam para o lugar novo
    if (tema === 'light') await gravarMovimento(p);
    const gravou = guardou(p);
    await opcao(p, 'lista').click();
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.visao': { visualizacao: 'lista', agrupamento: 'praca' } });
    await lista(p).waitFor();
    await quieta(p);
    if (tema === 'light') assert.ok((await movimento(p)).some((x) => x.startsWith('deslize')), 'trocar a visualização leva os cards para o lugar novo');
    assert.equal(await opcao(p, 'lista').locator('.icone-do-seletor[data-escolhido]').count(), 1, 'o ícone escolhido dá o pulinho');
    assert.ok(await semUnha(p));
    assert.deepEqual(await passamDaBorda(p), [], 'na Lista, nada passa da borda do card');
    await capturar(p, `76-lista-${nome}`);

    // a busca vale (#350): na própria Lista, só os cards que batem; o Esc volta, ainda na Lista
    await p.keyboard.press('/');
    await p.keyboard.type('jogo');
    await p.locator('.prod-na-busca').waitFor();
    await p.waitForFunction(() => { const cs = [...document.querySelectorAll('.quadro-caixa[data-linhas] .prod-card')].filter((c) => !c.closest('.saindo')).map((c) => c.querySelector('.prod-claquete')?.textContent ?? ''); return cs.length > 0 && cs.every((t) => t.startsWith('Jogo')); });
    await p.keyboard.press('Escape');
    await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
    await lista(p).waitFor();
    // lembrada: recarregada, a Lista
    await p.reload();
    await lista(p).waitFor();
    assert.equal(await opcao(p, 'lista').getAttribute('aria-checked'), 'true');
    // de volta ao Kanban
    const voltou = guardou(p);
    await opcao(p, 'kanban').click();
    assert.deepEqual(JSON.parse((await voltou).request().postData()), { 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } });
    await p.locator('.quadro-coluna').first().waitFor();
    await lista(p).waitFor({ state: 'detached' });
    assert.deepEqual(aoTrello, []);
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // a escolha de antes (#223) é migrada: a "empilhada" de antes abre na Lista
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("UPDATE preferencias SET valor = ? WHERE email = ? AND chave = 'producoes.visao'").run(JSON.stringify({ visao: 'designer', layout: 'empilhado' }), LIA);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await lista(p).waitFor();
    assert.equal(await opcao(p, 'lista').getAttribute('aria-checked'), 'true');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, nada anima: nem a troca, nem o filtro, nem o recolher da coluna
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' });
    await p.locator('.quadro-coluna').first().waitFor();
    await quieta(p);
    await gravarMovimento(p);
    await p.evaluate(() => {
      window.__animadas = [];
      // o que se mexe: com o movimento reduzido, o app põe toda transição em 0,01 ms (estilos.css), que não se vê
      const seVe = (e) => getComputedStyle(e.target).transitionDuration.split(',').some((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000) > 1);
      document.addEventListener('animationstart', (e) => e.target.closest?.('.quadro-caixa, .prod-visoes') && window.__animadas.push(e.animationName), true);
      document.addEventListener('transitionrun', (e) => e.target.closest?.('.quadro-caixa') && seVe(e) && window.__animadas.push(`transição ${e.propertyName} ${e.target.className}`), true);
    });
    await opcao(p, 'lista').click();
    await lista(p).waitFor();
    await pilula(p, 'sem designer').click();
    await p.locator('.quadro-coluna .quadro-coluna-nome').first().click();
    await opcao(p, 'kanban').click();
    await assentou(p);
    assert.deepEqual((await movimento(p)).filter((m) => m.startsWith('deslize')), [], 'com o movimento reduzido, nenhum card desliza');
    assert.deepEqual(await p.evaluate(() => window.__animadas), [], 'com o movimento reduzido, nada anima no quadro');
    await pilula(p, 'sem designer').click();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no tablet e no celular, claro e escuro: o Kanban e a Lista sem rolar a página para o lado, nada passando da borda;
  // no celular, os seletores no tamanho do dedo
  for (const [aparelho, onde] of [['iPad Mini', 'tablet'], ['iPhone 13', 'celular']]) {
    for (const tema of ['light', 'dark']) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      assert.equal((await preferir(limpo)).status, 200);
      const { ctx, p, erros } = await abrir(navegador, url, { ...devices[aparelho], colorScheme: tema });
      await p.locator('.quadro-coluna').first().waitFor();
      await quieta(p);
      if (onde === 'celular') {
        const alturas = await p.locator('.prod-visoes [role="radio"]').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
        assert.ok(alturas.every((h) => h >= DEDO), `no celular, os seletores no tamanho do dedo (${alturas})`);
      }
      for (const visualizacao of ['kanban', 'lista']) {
        if ((await opcao(p, visualizacao).getAttribute('aria-checked')) !== 'true') await opcao(p, visualizacao).click();
        await (visualizacao === 'lista' ? lista(p).waitFor() : p.locator('.quadro-caixa:not([data-linhas])').waitFor());
        await quieta(p);
        const combinacao = `${onde} ${nome}: ${visualizacao}`;
        await semRolagemDeLado(p, combinacao);
        assert.ok(await p.evaluate(() => [...document.querySelectorAll('.prod-cabeca *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)), `${combinacao}: o topo cabe na largura`);
        assert.deepEqual(await passamDaBorda(p), [], `${combinacao}: nada passa da borda`);
        await capturar(p, `77-${onde}-${visualizacao}-${nome}`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("DELETE FROM producoes WHERE id IN ('e2e-vt-rio', 'e2e-vt-g5')").run();
  console.log('ok: #223, #239, #520: a visualização do quadro (Lista ou Kanban), com o nome só na escolhida, guardada e lembrada (a de antes migrada); a busca na Lista; nada anima com o movimento reduzido; no computador, no tablet e no celular, claro e escuro');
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
  const pilula = (p, nome) => p.locator('.prod-filtros:not(.prod-pracas-do-quadro) .cfg-filtro', { hasText: nome });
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
          // (#520: as praças saem deslizando, e o quadro fica sem card)
          await p.waitForFunction(() => !document.querySelector('.prod-card'));
          assert.match(await aviso(p).innerText(), /^nenhum card seu\s*·?\s*desligar o filtro$/, `${nome}: o aviso diz o filtro e o desligar`);
          // (#520) o aviso no lugar do quadro, dentro da largura
          const forma = await p.evaluate(() => {
            const a = document.querySelector('.nada-no-filtro');
            const r = a.getBoundingClientRect();
            return { noQuadro: !!a.closest('.quadro-caixa'), dentro: r.left >= -1 && r.right <= innerWidth + 1 };
          });
          assert.ok(forma.noQuadro && forma.dentro, `${nome}: o aviso no lugar do quadro (${JSON.stringify(forma)})`);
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
          assert.deepEqual(await p.locator('.prod-filtros:not(.prod-pracas-do-quadro) .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed'))), ['false', 'false', 'false'], `${nome}: um toque desliga todos`);
          await cardDe(p, 'Festa na Praça').waitFor();
          // na Lista, o mesmo aviso no lugar dos grupos
          await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
          await quieta(p);
          await pilula(p, 'meus cards').click();
          await aviso(p).waitFor();
          // (#520: as praças saem deslizando, e o quadro fica sem card)
          await p.waitForFunction(() => !document.querySelector('.prod-card'));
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
          const [ligada, desligada] = await p.locator('.prod-filtros:not(.prod-pracas-do-quadro) .cfg-filtro').evaluateAll((bs) => bs.slice(0, 2).map((b) => { const c = getComputedStyle(b); return { fundo: c.backgroundColor, texto: c.color, prensada: b.getAttribute('aria-pressed') }; }));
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
