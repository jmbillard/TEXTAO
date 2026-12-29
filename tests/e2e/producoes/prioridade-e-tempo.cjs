// A prioridade à mão e a linha do tempo do card aberto.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { rolagemNosCantos, semCheckVerde } = require('../coerencia.cjs');
const { CAPTURAS, COMPUTADOR, DIA, EDU, LIA, VIDEO, abrir, abrirOTempo, agora, assentou, capturar, capturarOCardEm, card, cardDe, devices, dm, ladoALado, segurar, semRolagemDeLado } = require('./comum.cjs');
const { esquemasDaRodada, temasDaRodada } = require('../variantes.cjs');

/* ---------- #247: a prioridade à mão ---------- */
/** O menu da prioridade (o clique direito no título): os dois itens, com o que vale marcado. */
const menuDaPrioridade = (p) => p.locator('.menu-de-contexto', { has: p.getByRole('menuitemradio', { name: 'Com prioridade' }) });

/** A captura só da janela: a da página inteira muda o tamanho da janela, e o menu de contexto fecha com ela. */
const capturarAJanela = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** A largura do marca-texto agora, em % (o background-size dele): a passada anima de 0 a 100. */
const larguraDoGrifo = (l) => l.evaluate((e) => parseFloat(getComputedStyle(e).backgroundSize));

/**
 * A prioridade à mão (#247): só o grifo na claquete (nenhum texto nem pílula), e o clique direito no título abre "Com
 * prioridade" / "Sem prioridade" para quem atribui arte; no toque, segurar o dedo. A mudança vale na hora, com a
 * caixinha do desfazer, e o campo Prioridade do card no Trello recebe a ALTA ou vazio. Nas Produções (o card e o card
 * aberto), na Fila (a agenda) e na revisão; o editor (sem a permissão) não tem o menu.
 */
async function aPrioridadeAMao(navegador, url, db, naPrioridade) {
  const ID = 'roteiro-festa-e2e';
  // a Lia (Produtor) atribui arte e muda a prioridade; o Edu é Editor
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  // o Roteiro da Festa é da Lia e já foi para o Trello (a agenda da Fila); começa sem ajuste à mão
  db.prepare("UPDATE roteiros SET dono_email = ?, dono_nome = 'Lia Moraes' WHERE id = ?").run(LIA, ID);
  db.prepare("UPDATE envios SET estado = 'enviado' WHERE roteiro_id = ?").run(ID);
  db.prepare('UPDATE producoes SET prioridade_a_mao = NULL').run();
  db.prepare('DELETE FROM prioridades_a_mao').run();
  const novela = () => db.prepare("SELECT id, prioridade_a_mao FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get();

  // ---- as Produções, no computador: o card e o card aberto
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await p.locator('.quadro-coluna').first().waitFor();
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    await titulo.scrollIntoViewIfNeeded();
    assert.equal(await titulo.getAttribute('data-prioridade'), 'sem', 'Produções: a Novela começa sem prioridade');
    assert.equal(await cardDe(p, 'Festa na Praça').locator('.grifo-prioridade[data-prioridade="com"] .marca-texto').count(), 1, 'Produções: a Festa (ALTA na produção da arte) tem o grifo');
    assert.equal(await p.locator('.prio-nota, .cu-prioridade').count(), 0, 'Produções: nenhum texto de prioridade');
    assert.equal(await p.locator('.prod-claquete[data-dica*="prioridade" i]').count(), 0, 'Produções: nem na dica');
    await titulo.click({ button: 'right' });
    const menu = menuDaPrioridade(p);
    await menu.waitFor();
    assert.equal(await menu.getByRole('menuitemradio', { name: 'Sem prioridade' }).getAttribute('aria-checked'), 'true', 'Produções: o que vale vem marcado');
    // a opção "Com prioridade" vem grifada no próprio menu, com a sirene
    assert.equal(await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).locator('.menu-texto .marca-texto').count(), 1, 'menu: "Com prioridade" grifada');
    const caminhoDoIcone = await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).locator('svg path').getAttribute('d');
    assert.match(caminhoDoIcone ?? '', /^M7 18v-5a5 5 0 0 1 10 0v5/, 'menu: a sirene no "Com prioridade"');
    await capturarAJanela(p, 'prioridade-producoes-menu');
    // a largura do grifo lida na hora em que ele entra (com a máquina carregada, a leitura depois do waitFor chegava com a
    // passada já no fim)
    await titulo.evaluate((t) => {
      new MutationObserver((_, o) => {
        const g = t.querySelector('.marca-texto.passando');
        if (!g) return;
        window.__comecoDoGrifo = parseFloat(getComputedStyle(g).backgroundSize);
        o.disconnect();
      }).observe(t, { subtree: true, childList: true, attributes: true });
    });
    await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    // a passada: o marca-texto aparece estreito e se desenha da esquerda para a direita até a largura toda
    const grifo = titulo.locator('.marca-texto.passando');
    await grifo.waitFor();
    const comeco = await p.evaluate(() => window.__comecoDoGrifo);
    assert.ok(comeco < 60, `ligar: a passada começa estreita (${comeco}%)`);
    await p.waitForFunction((e) => parseFloat(getComputedStyle(e).backgroundSize) >= 99.9, await grifo.elementHandle(), { timeout: 3000 });
    await p.locator('.desfazer', { hasText: 'Com prioridade' }).waitFor();
    for (let i = 0; i < 50 && !naPrioridade.length; i++) await p.waitForTimeout(100);
    assert.deepEqual(naPrioridade.at(-1), { metodo: 'PUT', caminho: `/cards/${card(4)}/customField/campoPrioE2e/item`, corpo: { idValue: 'opcaoAltaE2e' } }, 'Produções: o campo Prioridade do card recebe a ALTA');
    assert.equal(JSON.parse(novela().prioridade_a_mao).com, true, 'Produções: o ajuste à mão guardado');
    await capturar(p, 'prioridade-producoes-com');
    // o desfazer volta: sem o grifo e o campo vazio no Trello
    await p.locator('.desfazer .desfazer-botao').click();
    // desligar apaga ao contrário (a fase "apagando") e só então o marca-texto sai
    await titulo.locator('.marca-texto.apagando').waitFor({ timeout: 3000 });
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor();
    await titulo.locator('.marca-texto').waitFor({ state: 'detached', timeout: 3000 });
    for (let i = 0; i < 50 && naPrioridade.at(-1)?.corpo?.idValue !== ''; i++) await p.waitForTimeout(100);
    assert.deepEqual(naPrioridade.at(-1).corpo, { idValue: '', value: '' }, 'Produções: o desfazer deixa o campo vazio');
    // o card aberto: sem a pílula, o grifo no título e o mesmo menu
    await cardDe(p, 'Novela Sinfonia').locator('.prod-claquete').click();
    const painel = p.getByRole('dialog');
    await painel.locator('.cu-titulo-linha').first().waitFor();
    assert.equal(await painel.locator('.cu-prioridade, .prio-nota').count(), 0, 'card aberto: sem a pílula da prioridade');
    const doCard = painel.locator('.cu-titulo-h .grifo-prioridade');
    await doCard.click({ button: 'right' });
    await menuDaPrioridade(p).getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    await doCard.locator('.marca-texto').waitFor();
    // a mesma claquete atrás do card aberto também ganha o grifo
    await titulo.locator('.marca-texto').waitFor({ state: 'attached' });
    // e o clique direito não abriu o campo do apelido
    assert.equal(await painel.locator('.cu-titulo-campo').count(), 0, 'card aberto: o clique direito não abre o apelido');
    await capturar(p, 'prioridade-card-aberto');
    assert.deepEqual(erros, [], 'as Produções: erros na página');
    await ctx.close();
  }

  // ---- ao abrir a tela, as grifadas passam uma vez, em cascata curta; com o movimento reduzido, aparecem direto
  {
    db.prepare("UPDATE producoes SET prioridade = 'ALTA' WHERE claquete LIKE 'Show da Noite%' OR claquete LIKE 'Jogo Final%'").run();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await p.locator('.quadro-coluna').first().waitFor();
    const grifadas = p.locator('.prod-claquete .marca-texto');
    await grifadas.nth(2).waitFor();
    const atrasos = await grifadas.evaluateAll((l) => l.map((e) => getComputedStyle(e).animationDelay));
    assert.ok(new Set(atrasos).size > 1, `abrir: em cascata (${atrasos.join(', ')})`);
    assert.ok(atrasos.every((a) => parseFloat(a) <= 0.6), `abrir: a cascata é curta (${atrasos.join(', ')})`);
    // a tela relida (a cada minuto) não passa de novo
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await p.waitForTimeout(600);
    assert.equal(await p.locator('.prod-claquete .marca-texto.passando').evaluateAll((l) => l.filter((e) => e.getAnimations().some((a) => a.playState === 'running')).length), 0, 'reler: nada passa de novo');
    await capturar(p, 'prioridade-cascata');
    assert.deepEqual(erros, [], 'a cascata: erros na página');
    await ctx.close();
    const lento = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' });
    await lento.p.locator('.quadro-coluna').first().waitFor();
    const g = lento.p.locator('.prod-claquete .marca-texto').first();
    await g.waitFor();
    assert.equal(await larguraDoGrifo(g), 100, 'movimento reduzido: o grifo aparece direto');
    await lento.ctx.close();
    db.prepare("UPDATE producoes SET prioridade = NULL WHERE claquete LIKE 'Show da Noite%' OR claquete LIKE 'Jogo Final%'").run();
  }

  // ---- o vídeo curto do grifo (VIDEO=pasta): abrir em cascata, ligar e desligar à mão
  if (VIDEO) {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1100, height: 640 }, recordVideo: { dir: join(VIDEO, 'grifo'), size: { width: 1100, height: 640 } } });
    await p.locator('.quadro-coluna').first().waitFor();
    await p.waitForTimeout(1200);
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    for (const opcao of ['Sem prioridade', 'Com prioridade']) {
      await titulo.click({ button: 'right' });
      await p.waitForTimeout(500);
      await menuDaPrioridade(p).getByRole('menuitemradio', { name: opcao }).click();
      await p.waitForTimeout(1300);
    }
    await ctx.close();
  }

  // ---- no celular: segurar o dedo no título abre o mesmo menu (e não abre o card)
  {
    const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13']);
    await p.locator('.quadro-coluna').first().waitFor();
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    await titulo.scrollIntoViewIfNeeded();
    await titulo.locator('.marca-texto').waitFor();
    await segurar(p, titulo);
    const menu = menuDaPrioridade(p);
    await menu.waitFor({ timeout: 5000 });
    assert.equal(await p.getByRole('dialog').count(), 0, 'celular: segurar não abre o card');
    await capturarAJanela(p, 'prioridade-celular-segurar');
    await menu.getByRole('menuitemradio', { name: 'Sem prioridade' }).tap();
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor();
    // (a tela muda na hora; o servidor grava logo depois)
    for (let i = 0; i < 30 && JSON.parse(novela().prioridade_a_mao).com !== false; i++) await p.waitForTimeout(100);
    assert.equal(JSON.parse(novela().prioridade_a_mao).com, false, 'celular: tirou a prioridade');
    assert.deepEqual(erros, [], 'o celular: erros na página');
    await ctx.close();
  }

  // ---- quem não tem a permissão (o Editor): o grifo sem o menu
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: EDU });
    await p.locator('.quadro-coluna').first().waitFor();
    const titulo = cardDe(p, 'Festa na Praça').locator('.prod-claquete .grifo-prioridade');
    await titulo.waitFor();
    assert.equal(await titulo.evaluate((e) => e.classList.contains('pode-mudar')), false, 'Editor: o título sem o menu');
    await titulo.click({ button: 'right' });
    await assentou(p);
    assert.equal(await menuDaPrioridade(p).count(), 0, 'Editor: o clique direito não abre o menu da prioridade');
    assert.deepEqual(erros, [], 'o Editor: erros na página');
    await ctx.close();
  }

  // ---- a Fila: o card da agenda (o Roteiro), com o apelido no mesmo menu
  {
    // a Agenda por exibição não mostra o card sem data (f693c7cd), e só o roteiro 'enviado' entra nela: o roteiro da
    // Festa ganha a data da claquete e o estado de um envio de verdade
    db.prepare("UPDATE envios SET estado = 'enviado' WHERE roteiro_id = ?").run(ID);
    db.prepare("UPDATE roteiros SET meta = json_set(meta, '$.dataExibicao', ?) WHERE id = ?").run(new Date(agora + 3 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), ID);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer');
    // #379: a Agenda da fila é a sanfona da semana; o dia fechado só tem os minicards de ver. O dia da Festa abre antes,
    // pelo cabeçalho (o dia dela pelo minicard; sem ele à vista, o da claquete)
    await p.locator('.secao-trello .sanfona').waitFor({ timeout: 30000 });
    await assentou(p);
    const diaDaFesta = (await p.locator(`.secao-trello [data-card="${ID}"], .secao-trello [data-mini="${ID}"]`).first().evaluate((e) => e.closest('[data-dia]')?.dataset.dia ?? null).catch(() => null)) ?? new Date(agora + 3 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const cabDaFesta = p.locator(`.secao-trello .sanfona-celula[data-dia="${diaDaFesta}"], .secao-trello .sanfona-dia[data-dia="${diaDaFesta}"]:not(.aberto) > .sanfona-cab`).first();
    if (await cabDaFesta.count()) await cabDaFesta.click();
    const doCard = p.locator(`.card-semana-producao[data-card="${ID}"] .prod-claquete .grifo-prioridade`); // #455 (c8bdf9f): o card com Produção é o compacto das Produções
    await doCard.waitFor({ timeout: 30000 });
    // #455 (c8bdf9f): a prioridade do card com Produção vem da Produção (a Festa é ALTA na produção da arte): começa com o grifo
    assert.equal(await doCard.getAttribute('data-prioridade'), 'com', 'Fila: a Festa começa com prioridade (a da Produção)');
    await doCard.click({ button: 'right' });
    const menu = menuDaPrioridade(p);
    await menu.waitFor();
    // #455: o card com Produção é o das Produções, com o menu delas; #491: o apelido volta ao menu, depois da prioridade
    assert.equal(await menu.getByRole('menuitem', { name: /apelido/ }).count(), 1, 'Fila: o menu do card com Produção tem o apelido (#491)');
    await capturarAJanela(p, 'prioridade-fila-menu');
    await menu.getByRole('menuitemradio', { name: 'Sem prioridade' }).click();
    await doCard.and(p.locator('[data-prioridade="sem"]')).waitFor();
    // o andamento (o que a Fila relê e conta no "N prioridades") já diz que a Festa ficou sem prioridade
    const andamento = await p.evaluate(async () => (await fetch('/api/andamento')).json());
    assert.ok(!andamento[ID]?.prioridade, 'Fila: o andamento traz o ajuste à mão (sem o campo, a prioridade saiu)');
    assert.equal(await p.locator('.card-semana .prio-nota, .ficha .prio-nota, .cu-prioridade').count(), 0, 'Fila: nenhum texto de prioridade no card');
    await capturar(p, 'prioridade-fila-sem');
    assert.deepEqual(erros, [], 'a Fila: erros na página');
    await ctx.close();
  }

  // ---- a revisão: o grifo no título do topo (o ajuste da Fila vale aqui) e o mesmo menu
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, `#/r/${ID}`);
    const titulo = p.locator('.topo .trilha .grifo-prioridade');
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor({ timeout: 30000 });
    assert.equal(await p.locator('.prio-nota').count(), 0, 'revisão: sem a palavra na claquete preta');
    await capturar(p, 'prioridade-revisao-sem');
    await titulo.click({ button: 'right' });
    await menuDaPrioridade(p).getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    await titulo.and(p.locator('[data-prioridade="com"]')).waitFor();
    await titulo.locator('.marca-texto').waitFor();
    await p.locator('.desfazer', { hasText: 'Com prioridade' }).waitFor();
    assert.equal(await p.locator('.cu-titulo-campo').count(), 0, 'revisão: o clique direito não abre o apelido');
    await capturar(p, 'prioridade-revisao-com');
    assert.deepEqual(erros, [], 'a revisão: erros na página');
    await ctx.close();
  }
  console.log('ok: a prioridade à mão (#247)');
}

/**
 * #295, #403: a linha do tempo do card aberto, a E do #400, com 19 eventos na Festa. Recolhida de início (abrir não fica
 * guardado), só a última ação, sem a faixa de quem mexeu. Aberta: a conta e o agrupamento (o `SeletorComIcones`) no
 * rótulo; a faixa de quem mexeu, com o número de ações de cada pessoa e a automação do Trello por último; os grupos por
 * etapa (a mais nova aberta), com a bolinha na cor da pessoa, o nome e o quando à esquerda e a ação à direita; as duas
 * ações seguidas da automação dobradas em "fez 2 mudanças", que abre no clique; o toque numa pessoa filtra só ela ("só
 * Dora · todos"); o agrupar por data (Hoje, Ontem…), lembrado por pessoa (fica depois de recarregar). A designer e o
 * editor, no computador, no tablet e no celular, no claro e no escuro, sem unha, sem check verde e sem vazar. Com FOTOS_295=pasta,
 * as capturas (com ANTES=1, só as capturas, do código de antes).
 */
async function aLinhaDoTempo(navegador, url, db) {
  const PASTA = process.env.FOTOS_295 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // os 19 eventos da Festa (fictícios), de agora a duas semanas atrás; o mais novo é o do pedido avulso, o mais longo. A
  // Dora pega na Entrada, o card vai para a produção, e a automação do Trello (um app) faz duas mudanças seguidas
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare('DELETE FROM eventos WHERE producao_id = ?').run(festaId);
  const MIN = 60_000;
  const DORA = ['dora@e2e.test', 'Dora Lima'];
  const AUTO = ['membro-do-token', 'Dono do Token', 'Butler'];
  const EVENTOS = [
    [14 * DIA, 'criada', null, null, null, []],
    [13 * DIA, 'designer-entrou', null, null, 'Lia Moraes'],
    [12 * DIA + 60 * MIN, 'designer-entrou', null, null, 'Dora Lima', DORA],
    [12 * DIA, 'campo', 'praca', null, 'SP'],
    [9 * DIA, 'arte-marcada', null, null, 'HOJE'],
    [8 * DIA, 'campo', 'complexidade', null, 'ALTA'],
    [5 * DIA, 'anexo-incluido', null, null, 'referencia-do-cenario.png'],
    [4 * DIA, 'arte-desmarcada', null, 'HOJE', null],
    [3 * DIA, 'campo', 'descricao', '', 'texto'],
    [2 * DIA + 60 * MIN, 'etapa', null, 'entrada', 'produzindo', []],
    [2 * DIA, 'designer-entrou', null, null, 'Caio Prates'],
    [DIA + 3 * 60 * MIN, 'designer-saiu', null, 'Caio Prates', null],
    [DIA, 'arte-incluida', null, null, 'AMANHÃ'],
    [3 * 60 * MIN, 'campo', 'descricao', 'texto', 'texto novo'],
    [60 * MIN, 'arte-marcada', null, null, 'HOJE'],
    [31 * MIN, 'etiqueta', 'EM APROVAÇÃO', null, 'posta', AUTO],
    [30 * MIN, 'etiqueta', 'URGENTE', null, 'posta', AUTO],
    [20 * MIN, 'fogo', 'HOJE', '1', '3'],
    [MIN, 'pedido', 'criado', null, 'arte'],
  ];
  const inserir = db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, anotado_em, app_do_trello) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  EVENTOS.forEach(([ha, tipo, campo, antes, depois, quem = [LIA, 'Lia Moraes']], i) => {
    const quando = new Date(agora - ha).toISOString();
    inserir.run(`ev-e2e-295-${i}`, festaId, tipo, campo, antes, depois, quem[0] ?? null, quem[1] ?? null, quando, quando, quem[2] ?? null);
  });
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['tablet', { viewport: { width: 820, height: 1180 } }],
    ['celular', devices['iPhone 13']],
  ];
  const unhasEm = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const abrirAFesta = async (p) => {
    await p.locator('.quadro-coluna').first().waitFor();
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await festa.click();
    const painel = p.getByRole('dialog');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
    await p.waitForLoadState('networkidle');
    return painel;
  };
  for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const primeira = funcao === 'designer' && tela === 'computador' && tema === 'light';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, ...(PASTA ? { deviceScaleFactor: 2 } : {}) }, '#/designer/producoes', { email });
        let painel = await abrirAFesta(p);
        const botao = painel.getByRole('button', { name: 'Linha do tempo', exact: true });
        // #441: recolhida, no pé do card (o rótulo e a última ação); aberta, a caixa dela
        let secao = painel.locator('.cu-pe-tempo');
        // recolhida: só a última ação, inteira, sem a faixa de quem mexeu (nem a conta e o agrupar)
        if ((await botao.getAttribute('aria-expanded')) === 'true') await botao.click();
        await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
        await assentou(p);
        // (o "compacta" vem da medida do que cabe, refeita quando o card termina de crescer: espera ele chegar)
        await p.waitForFunction((celular) => document.querySelector('.cu-pe-tempo')?.classList.contains('compacta') === celular, tela === 'celular').catch(() => {});
        if (!ANTES) {
          const resumo = secao.locator('.cu-resumo');
          assert.equal(await resumo.locator('.lt-item').count(), 1, `${nome}: recolhida, uma ação só`);
          assert.equal(await resumo.locator('.cu-tempo-texto').innerText(), 'criou o card pelo pedido avulso (arte nova)', `${nome}: recolhida, a última ação`);
          assert.equal(await resumo.locator('.cu-bolinha').innerText(), 'LM', `${nome}: a bolinha das iniciais`);
          assert.equal(await secao.locator('.lt-faixa').count(), 0, `${nome}: recolhida, sem a faixa de quem mexeu`);
          assert.equal(await secao.locator('.lt-agrupar').count(), 0, `${nome}: recolhida, sem o agrupar`);
          // #441: sem espaço (e sempre no celular), só a bolinha e o que fez, cortado com "…" e inteiro no title (a única
          // exceção à regra de nada cortar); com espaço, quem fez à esquerda, o quando embaixo e a ação inteira
          const compacta = await secao.evaluate((e) => e.classList.contains('compacta'));
          // (#459: no tablet, com o ícone no rótulo e os botões da etapa, o pé da designer fica compacto, como no protótipo
          // aprovado; ali vale a medida)
          if (tela !== 'tablet') assert.equal(compacta, tela === 'celular', `${nome}: compacta só sem espaço`);
          if (compacta) assert.equal(await resumo.getAttribute('data-dica'), 'criou o card pelo pedido avulso (arte nova)', `${nome}: compacta, a ação inteira no title`);
          else {
            assert.match(await resumo.locator('.lt-nome').innerText(), /^Lia Moraes$/, `${nome}: quem fez, à esquerda`);
            assert.match(await resumo.locator('time').innerText(), /^(hoje|ontem) \d{1,2}h(\d\d)?$/, `${nome}: o quando embaixo do nome`);
            const cortado = await resumo.evaluate((e) => e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('*')].some((f) => f.scrollWidth > f.clientWidth + 1 && getComputedStyle(f).overflow === 'hidden'));
            assert.equal(cortado, false, `${nome}: a última ação inteira, sem "…"`);
          }
        }
        await secao.scrollIntoViewIfNeeded();
        if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-recolhida.png`));
        // #349: recolhida de início, sempre (abrir não fica guardado)
        assert.equal(await botao.getAttribute('aria-expanded'), 'false', `${nome}: a linha do tempo vem recolhida`);
        await abrirOTempo(painel);
        await assentou(p);
        secao = painel.locator('.cu-tempo-caixa');
        if (!ANTES) {
          // o agrupar por etapa no rótulo (#408: sem o número solto do total, que ficava acima do seletor; cada grupo tem a
          // conta dele); a faixa: a Lia (14: também a praça e a complexidade, #403), a Dora (1) e a automação por último (2)
          assert.equal(await secao.locator('.cu-rotulo .lt-conta').count(), 0, `${nome}: sem o número solto no rótulo`);
          assert.equal(await secao.locator('.lt-agrupar [aria-checked="true"]').getAttribute('data-agrupar'), 'etapa', `${nome}: por etapa, o padrão`);
          // #498: o topo: a faixa à esquerda, o Etapa · Data no meio e o × na ponta direita (ou, sem espaço, quebrado na
          // linha de baixo, sem vazar); o × com o nome no title e no aria-label
          const topo = await secao.locator('.lt-topo').evaluate((t) => {
            const r = t.getBoundingClientRect();
            const [f, s, x] = ['.lt-faixa', '.lt-extra', '.lt-fechar'].map((q) => t.querySelector(q).getBoundingClientRect());
            const mesmaLinha = Math.abs(s.top - x.top) < 8;
            return { ordem: f.right <= s.left + 1 && (!mesmaLinha || s.right <= x.left + 1), direita: Math.abs(r.right - x.right) < 24, dentro: [f, s, x].every((b) => b.left >= r.left - 1 && b.right <= r.right + 1), rotulo: t.querySelector('.lt-fechar').getAttribute('aria-label'), dica: t.querySelector('.lt-fechar').dataset.dica };
          });
          assert.deepEqual(topo, { ordem: true, direita: true, dentro: true, rotulo: 'Fechar a linha do tempo', dica: 'Fechar a linha do tempo' }, `${nome}: o topo da linha do tempo (${JSON.stringify(topo)})`);
          const faixa = await secao.locator('.lt-faixa .lt-pessoa').evaluateAll((bs) => bs.map((b) => [b.getAttribute('data-dica'), b.classList.contains('automacao')]));
          assert.deepEqual(faixa, [['Lia Moraes: 14', false], ['Dora Lima: 1', false], ['automação do Trello: 2', true]], `${nome}: a faixa de quem mexeu (${JSON.stringify(faixa)})`);
          // por etapa: Produzindo (aberta) e Entrada (fechada, com as bolinhas e a conta)
          const grupos = await secao.locator('.lt-grupo').evaluateAll((gs) => gs.map((g) => [g.dataset.grupo, g.querySelector('.lt-cab').getAttribute('aria-expanded'), g.querySelector('.lt-cab .lt-conta').textContent, !!g.querySelector('.lt-cab .bolinha-estado')]));
          assert.deepEqual(grupos, [['produzindo', 'true', '10', true], ['entrada', 'false', '9', true]], `${nome}: os grupos por etapa (${JSON.stringify(grupos)})`);
          // as duas da automação dobradas: "fez 2 mudanças", discreta (a bolinha de 16 px, sem iniciais)
          const produzindo = secao.locator('.lt-grupo[data-grupo="produzindo"]');
          const dobra = produzindo.getByRole('button', { name: 'fez 2 mudanças' });
          await dobra.waitFor();
          const mini = await produzindo.locator('.lt-item.automacao .lt-mini').first().boundingBox();
          assert.ok(Math.abs(mini.width - 16) <= 0.5, `${nome}: a bolinha da automação, 16 px (${mini.width})`);
          // cada evento: a bolinha, o nome e o quando à esquerda; a ação à direita
          const lados = await produzindo.locator('.lt-item').evaluateAll((is) => is.map((i) => { const q = i.querySelector('.lt-quem').getBoundingClientRect(); const a = i.querySelector('.lt-acao').getBoundingClientRect(); return [q.right <= a.left + 1, Math.abs(q.top - a.top) < 8]; }));
          assert.ok(lados.length === 9 && lados.every(([d, t]) => d && t), `${nome}: quem à esquerda, a ação à direita (${JSON.stringify(lados)})`);
          // a bolinha na cor da pessoa (a cu-bolinha do card)
          const cores = await produzindo.locator('.lt-quem > .cu-bolinha:not(.lt-sem)').evaluateAll((bs) => [...new Set(bs.map((b) => getComputedStyle(b).backgroundColor))]);
          assert.equal(cores.length, 1, `${nome}: a Lia, numa cor só (${cores})`);
          assert.notEqual(cores[0], 'rgba(0, 0, 0, 0)', `${nome}: a bolinha pintada`);
          await dobra.click();
          await produzindo.locator('.lt-item.automacao', { hasText: 'pôs a etiqueta URGENTE' }).waitFor();
          assert.equal(await produzindo.locator('.lt-item.automacao').evaluateAll((is) => is.filter((i) => !i.closest('.saindo')).length), 2, `${nome}: aberta, as duas da automação`);
          await assentou(p);
          // nada vaza, sem unha, sem check verde
          assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
          await semCheckVerde(p, `${nome}`);
          assert.deepEqual(await unhasEm(painel), [], `${nome}: nenhuma unha`);
          const vazam = await secao.evaluate((s) => { const r = s.getBoundingClientRect(); return [...s.querySelectorAll('.lt *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className); });
          assert.deepEqual(vazam, [], `${nome}: nada vaza da linha do tempo`);
          await semRolagemDeLado(p, nome);
          await painel.locator('.cu-pe-tempo').scrollIntoViewIfNeeded();
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-aberta.png`));
          // o filtro: só a Dora; os grupos sem ela somem; "todos" volta
          await secao.getByRole('button', { name: 'Só Dora Lima: 1' }).click();
          await secao.locator('.lt-filtro', { hasText: 'só Dora' }).waitFor();
          assert.deepEqual(await secao.locator('.lt-grupo').evaluateAll((gs) => gs.map((g) => g.dataset.grupo)), ['entrada'], `${nome}: filtrada, só a Entrada`);
          await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-cab').click();
          await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-item[data-card$="|Dora Lima pegou"]').waitFor();
          await assentou(p);
          assert.equal(await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-lista > li').evaluateAll((ls) => ls.filter((l) => !l.classList.contains('saindo')).length), 1, `${nome}: filtrada, só a ação da Dora`);
          if (PASTA && tela === 'computador') await capturarOCardEm(p, join(PASTA, `${nome}-filtrada.png`));
          await secao.getByRole('button', { name: 'todos' }).click();
          await secao.locator('.lt-filtro').waitFor({ state: 'detached' });
          // por data: Hoje primeiro, aberto; a escolha fica guardada (na primeira, confere depois de recarregar)
          await secao.locator('.lt-agrupar [data-agrupar="data"]').click();
          await secao.locator('.lt-grupo[data-grupo] .lt-cab b', { hasText: /^Hoje$/ }).waitFor();
          assert.equal(await secao.locator('.lt-grupo').first().locator('.lt-cab').getAttribute('aria-expanded'), 'true', `${nome}: por data, hoje aberto`);
          assert.equal(await secao.locator('.lt-grupo .lt-cab .bolinha-estado').count(), 0, `${nome}: por data, sem a bolinha da etapa`);
          if (PASTA && tela === 'computador') await capturarOCardEm(p, join(PASTA, `${nome}-por-data.png`));
          if (primeira) {
            await p.waitForLoadState('networkidle');
            await p.reload();
            painel = await abrirAFesta(p);
            await abrirOTempo(painel);
            assert.equal(await painel.locator('.lt-agrupar [aria-checked="true"]').getAttribute('data-agrupar'), 'data', `${nome}: o agrupar por data ficou guardado`);
          }
          // de volta ao padrão (a preferência é por pessoa: as próximas começam por etapa)
          await painel.locator('.lt-agrupar [data-agrupar="etapa"]').click();
          // #498: o × recolhe a linha do tempo, como o rótulo, e o foco volta ao rótulo do pé
          await painel.locator('.cu-tempo-caixa .lt-fechar').click();
          await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
          assert.equal(await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).getAttribute('aria-expanded'), 'false', `${nome}: o × recolhe a linha do tempo`);
          assert.equal(await p.evaluate(() => document.activeElement?.id), 'cu-rotulo-tempo', `${nome}: o foco volta ao rótulo`);
          await p.waitForLoadState('networkidle');
          await p.waitForTimeout(300);
          assert.deepEqual(erros, [], `${nome}: sem erros`);
        } else {
          await painel.locator('.cu-pe-tempo').scrollIntoViewIfNeeded();
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-aberta.png`));
        }
        await ctx.close();
      }
  if (PASTA) for (const estado of ['recolhida', 'aberta']) for (const tela of ['computador', 'tablet', 'celular']) for (const tema of temasDaRodada()) await ladoALado(navegador, PASTA, `${tela}-${tema}-${estado}`, [`designer-${tela}-${tema}-${estado}`, `editor-${tela}-${tema}-${estado}`]);
  if (!ANTES) console.log('ok: a linha do tempo do card aberto (#295, #403): recolhida de início com só a última ação; aberta, a conta, a faixa de quem mexeu, os grupos por etapa e por data (lembrado), o filtro por pessoa e a dobra da automação; designer e editor, computador e celular, claro e escuro');
}

/**
 * O título quebra igual com e sem o grifo: a mesma claquete, com e sem prioridade, ocupa as mesmas linhas no card aberto e
 * no card leve do quadro. No celular com o movimento reduzido, a medida da cabeça do card aberto (que passa pela
 * encolhida, com o título em 16 px) deixava o grifo preso numa transição que pedia outra medida, sem parar: o texto
 * grifado ficava em 16 px e cabia numa linha, o sem grifo quebrava em duas. No quadro, a folga do pincel só valia com o
 * grifo e tirava 4 px da largura da claquete.
 */
async function oTituloComESemGrifo(navegador, url, db) {
  // no celular, duas linhas na letra do título (19 px) e uma só na da cabeça encolhida (16 px)
  // a data perto de hoje: na Produzindo, os dias de mais de uma semana começam recolhidos
  const CLAQUETE = `Novela Sinfonia Capítulo Um ${dm(2)}`;
  const antes = db.prepare("SELECT id, claquete, prioridade, prioridade_a_mao FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get();
  /** Abre as Produções, mede a claquete no card leve e, no card aberto, o título e a letra do texto dele. */
  const medir = async (contexto, alta) => {
    db.prepare('UPDATE producoes SET claquete = ?, prioridade = ?, prioridade_a_mao = NULL WHERE id = ?').run(CLAQUETE, alta ? 'ALTA' : '', antes.id);
    const { ctx, p, erros } = await abrir(navegador, url, contexto);
    await p.locator('.quadro-coluna').first().waitFor();
    const claquete = cardDe(p, CLAQUETE).locator('.prod-claquete');
    await claquete.waitFor();
    // a largura que sobra para o texto da claquete no card leve (sem a folga do pincel)
    const noQuadro = await claquete.evaluate((e) => {
      const s = getComputedStyle(e);
      return Math.round(e.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight));
    });
    await claquete.click();
    const titulo = p.getByRole('dialog').locator('.cu-cab-id .cu-titulo');
    await titulo.waitFor();
    await assentou(p);
    await p.waitForTimeout(600);
    const noCard = await titulo.evaluate((e) => {
      const texto = e.querySelector('.marca-texto') ?? e.querySelector('.grifo-prioridade');
      return { altura: Math.round(e.getBoundingClientRect().height), letra: getComputedStyle(e).fontSize, letraDoTexto: getComputedStyle(texto).fontSize, grifo: !!e.querySelector('.marca-texto') };
    });
    assert.deepEqual(erros, [], 'o título com e sem grifo: erros na página');
    return { ctx, p, noQuadro, noCard };
  };
  const CENARIOS = [
    ['celular-reduzido', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, 3],
    ['celular', { viewport: { width: 390, height: 844 } }, 1],
    ['computador-reduzido', { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' }, 1],
  ];
  try {
    for (const tema of esquemasDaRodada())
      for (const [nome, contexto, vezes] of CENARIOS)
        // o laço do movimento reduzido dependia do tempo: algumas aberturas seguidas pegam quase sempre
        for (let vez = 0; vez < vezes; vez++) {
          const medidas = {};
          for (const alta of [false, true]) {
            const { ctx, p, noQuadro, noCard } = await medir({ ...contexto, colorScheme: tema, deviceScaleFactor: CAPTURAS ? 2 : 1 }, alta);
            if (CAPTURAS && vez === 0) {
              mkdirSync(CAPTURAS, { recursive: true });
              await p.getByRole('dialog').locator('.cu-cabeca').screenshot({ path: join(CAPTURAS, `titulo-${alta ? 'com' : 'sem'}-grifo-${nome}-${tema}.png`) });
            }
            medidas[alta ? 'com' : 'sem'] = { noQuadro, ...noCard };
            await ctx.close();
          }
          const { sem, com } = medidas;
          const onde = `${nome} (${tema}, ${vez + 1}ª)`;
          assert.ok(com.grifo && !sem.grifo, `${onde}: só o com prioridade tem o grifo`);
          assert.equal(com.altura, sem.altura, `${onde}: o título do card aberto na mesma altura com e sem grifo (${JSON.stringify(medidas)})`);
          assert.equal(com.letraDoTexto, com.letra, `${onde}: o texto grifado na letra do título`);
          assert.equal(com.noQuadro, sem.noQuadro, `${onde}: a claquete do card leve com a mesma largura com e sem grifo`);
        }
  } finally {
    db.prepare('UPDATE producoes SET claquete = ?, prioridade = ?, prioridade_a_mao = ? WHERE id = ?').run(antes.claquete, antes.prioridade, antes.prioridade_a_mao, antes.id);
  }
  console.log('ok: o título quebra igual com e sem o grifo (o card aberto no celular, também com o movimento reduzido, e o card leve do quadro)');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['aPrioridadeAMao', (c) => aPrioridadeAMao(c.navegador, c.url, c.db, c.naPrioridade)],
  ['aLinhaDoTempo', (c) => aLinhaDoTempo(c.navegador, c.url, c.db)],
  ['oTituloComESemGrifo', (c) => oTituloComESemGrifo(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { aPrioridadeAMao, aLinhaDoTempo, oTituloComESemGrifo } };
