// O Pedido avulso e o rascunho dele.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { botoesDescentrados } = require('../coerencia.cjs');
const { CHEFE, COMPUTADOR, EDU, LIA, PDF_DE_MENTIRA, abrir, assentou, capturar, capturarOCardEm, card, cardDe, coluna, devices, dm, ladoALado, leiturasDaLista, semRolagemDeLado, textos } = require('./comum.cjs');

/* ---------- #296: o botão principal que estica centra o texto ---------- */
/**
 * As capturas do #296 (com ANTES=1, as do código de antes), em FOTOS_296: o Pedido avulso com o "Juntar" e o "Criar
 * card novo" (a claquete igual), no celular e no computador, claro e escuro, e o card aberto com o "Produzir" no
 * celular, para comparar. Depois, a varredura: as telas do app no celular e no computador, cada `.botao` mais largo que
 * o texto com o texto no centro (sem ANTES, falha com algum fora; com ANTES, só lista).
 */
async function asFotosDo296(navegador, url, db) {
  const PASTA = process.env.FOTOS_296;
  const ANTES = process.env.ANTES === '1';
  const pre = ANTES ? 'antes' : 'depois';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const festa = `Festa na Praça ${dm(3)} SP`;
  const TELAS = [['celular', devices['iPhone 13']], ['computador', { viewport: { width: 1440, height: 900 } }]];
  for (const [tela, opcoes] of TELAS) for (const tema of ['light', 'dark']) {
    db.prepare('DELETE FROM rascunhos_do_pedido').run();
    const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
    p.setDefaultTimeout(20_000);
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if (await kanban.count() && (await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    const mais = coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(festa.toUpperCase());
    await painel.getByRole('button', { name: '+ arte' }).click();
    await p.keyboard.type('vinheta');
    await p.keyboard.press('Enter');
    await painel.locator('.pedido-igual').waitFor();
    await p.keyboard.press('Escape');
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).waitFor();
    await painel.locator('.pedido-pe').scrollIntoViewIfNeeded();
    await assentou(p);
    const tm = tema === 'dark' ? 'escuro' : 'claro';
    await p.screenshot({ path: join(PASTA, `${pre}-pedido-${tela}-${tm}.png`) });
    await painel.locator('.pedido-pe').screenshot({ path: join(PASTA, `${pre}-pedido-pe-${tela}-${tm}.png`) });
    const fora = await botoesDescentrados(p, '.pedido-pe');
    console.log(`${pre} ${tela} ${tm}: no pé do pedido, fora do centro: ${JSON.stringify(fora)}`);
    if (!ANTES) assert.deepEqual(fora, [], `${tela} ${tm}: o pé do pedido`);
    console.log(`${tela} ${tm}: pedido fotografado`);
    await ctx.close();
    // o card aberto com o botão principal do pé, para comparar
    if (tela === 'celular') {
      db.prepare('DELETE FROM rascunhos_do_pedido').run();
      const { ctx: c2, p: p2 } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
      p2.setDefaultTimeout(20_000);
      await p2.locator('.quadro-coluna, .prod-bloco').first().waitFor();
      const claquete = coluna(p2, 'SP', 'entrada').locator('.prod-claquete').first();
      await claquete.scrollIntoViewIfNeeded();
      await claquete.click();
      const card = p2.getByRole('dialog');
      await card.locator('.cu-pe').waitFor();
      await assentou(p2);
      await card.locator('.cu-pe').scrollIntoViewIfNeeded();
      await assentou(p2);
      await p2.screenshot({ path: join(PASTA, `${pre}-card-aberto-${tela}-${tm}.png`) });
      await c2.close();
    }
  }
  // a varredura: as telas do app, no celular e no computador
  const HASHES = ['#/designer/producoes', '#/editor/producoes', '#/designer', '#/roteiros', '#/pauta/dia', '#/pauta/semana', '#/pauta/montar', '#/campanhas', '#/filmes', '#/cadastros', '#/correcoes', '#/andamento', '#/configuracao', '#/configuracao/pauta', '#/configuracao/sistema', '#/configuracao/filmes', '#/configuracao/atracoes', '#/configuracao/grafia', '#/redator'];
  const todos = [];
  for (const [tela, opcoes] of TELAS) {
    const { ctx, p } = await abrir(navegador, url, opcoes, HASHES[0], { email: CHEFE });
    p.setDefaultTimeout(20_000);
    for (const h of HASHES) {
      await p.goto(`${url}${h}`);
      await p.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      await assentou(p);
      console.log(`varri ${tela} ${h}`);
      const fora = await botoesDescentrados(p);
      if (fora.length) todos.push(`${tela} ${h}: ${fora.join('; ')}`);
    }
    await ctx.close();
  }
  console.log(`${pre}: botões esticados fora do centro nas telas:\n${todos.join('\n') || '(nenhum)'}`);
  if (!ANTES) assert.deepEqual(todos, [], 'nenhum botão esticado com o texto fora do centro');
  console.log('ok: as fotos do #296');
}

/* ---------- #211: o Pedido avulso na Entrada ---------- */
/**
 * A Lia (Designer, com o "pedir arte") pede pelo "+ pedido" da Entrada do SP: o rascunho no card aberto, com a claquete
 * sugerida pela atração e pelo dia, as artes pelo mesmo "+ arte" do card e a classificação. "Criar card novo" faz o card
 * nascer no PROMeiro (na Entrada do SP, com o "novo") e no Trello de mentira (na entrada do SP, com o checklist). Depois,
 * outro pedido, de Alteração: a sugestão acha a Festa na Praça pelo nome, e "Juntar a…" põe a alteração no card dela
 * (no Trello, "ALTERAÇÃO: " no checklist). A claquete igual à de uma Produção aberta trava o criar. O redator não vê o
 * botão. Sem unha, sem rolar para o lado, claro e escuro, e no celular.
 */
async function oPedidoAvulso(navegador, url, db, chamadasAoTrello, cardsCriados, itensDe) {
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const festa = `Festa na Praça ${dm(3)} SP`;
  const abrirOSP = async (p) => {
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    // o Kanban, onde a Entrada tem o "+ pedido"
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
  };
  /** Abre o rascunho pelo "+ pedido" da Entrada do SP e espera o painel parar (o crescer do card e a leitura). */
  const abrirOPedido = async (p) => {
    // a tela relida depois do pedido anterior não troca o botão no meio do clique
    await p.waitForLoadState('networkidle');
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await p.waitForLoadState('networkidle');
    return painel;
  };
  // o rascunho guardado (#289) de um passo (o fechado no Esc) não passa para o seguinte
  const semRascunho = () => db.prepare('DELETE FROM rascunhos_do_pedido').run();
  for (const tema of ['light', 'dark']) {
    semRascunho();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    await abrirOSP(p);
    const antes = chamadasAoTrello.length;
    // 1. o pedido novo: o rascunho cresce do "+ pedido" da Entrada do SP
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso').waitFor();
    // a praça: a do bloco (a Lia pede em todas: a troca de praça do card, com o SP escolhido)
    await painel.locator('.cu-pracas [role="radio"][aria-checked="true"]', { hasText: 'SP' }).waitFor();
    // #282: os Filmes e os VTs depois das praças, pelo nome; e nada do seletor cortado (a primeira opção inteira, dentro
    // do raio, dentro do card)
    assert.deepEqual(await textos(painel.locator('.cu-pracas [role="radio"]')), ['G5', 'RJ', 'SP', 'IN', 'Filmes', 'VTs']);
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    const corte = await painel.locator('.cu-pracas').evaluate((seg) => {
      const s = seg.getBoundingClientRect();
      const linha = seg.closest('.cu-linha').getBoundingClientRect();
      const primeira = seg.querySelector('[role="radio"]').getBoundingClientRect();
      const recorte = getComputedStyle(seg.closest('.cu-linha')).clipPath.match(/inset\(([^)]+)\)/)?.[1].split(/\s+/).map(parseFloat) ?? [0, 0, 0, 0];
      const visivelDesde = linha.left + (recorte[3] ?? recorte[1] ?? 0);
      return { dentro: s.left >= visivelDesde - 0.5, primeira: primeira.left >= s.left + 1, card: s.right <= seg.closest('.card-aberto').getBoundingClientRect().right };
    });
    assert.deepEqual(corte, { dentro: true, primeira: true, card: true }, `o seletor das praças sem o corte na esquerda (${JSON.stringify(corte)})`);
    // a classificação: a Nova é a escolhida (a opção que não está escolhida mostra só o ícone)
    assert.equal(await painel.locator('.pedido-classificacao [data-classificacao="nova"]').getAttribute('aria-checked'), 'true');
    // falta a claquete e a arte: os dois botões travados
    assert.match(await painel.locator('.pedido-falta').textContent(), /a claquete/);
    assert.equal(await painel.getByRole('button', { name: 'Criar card novo' }).isDisabled(), true);
    // a atração sugere a claquete: o nome (sem a key no cadastro) e o dia de hoje
    await painel.getByRole('button', { name: /Atração/ }).click();
    await painel.locator('.menu-ligar input').fill('domingo');
    await painel.locator('.menu-ligar li', { hasText: 'Domingo Show' }).click();
    const claquete = painel.getByRole('textbox', { name: 'A claquete do pedido' });
    await p.waitForFunction(() => /^DOMINGO SHOW \d\d\/\d\d$/.test(document.querySelector('.pedido-claquete')?.value ?? ''));
    const sugerida = await claquete.inputValue();
    assert.equal(sugerida, `DOMINGO SHOW ${dm(0)}`);
    // editável: a pessoa completa a claquete
    await claquete.fill(`${sugerida} CHROMA ${tema === 'light' ? 'CLARO' : 'ESCURO'}`);
    // as artes, pelo mesmo "+ arte" do card (#289: o Enter já abre o campo da próxima)
    await painel.getByRole('button', { name: '+ arte' }).click();
    for (const arte of ['chroma 1', 'chroma 2']) {
      await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill(arte);
      await p.keyboard.press('Enter');
    }
    await painel.locator('.pa-artes li', { hasText: 'CHROMA 2' }).waitFor();
    assert.equal(await painel.locator('.pedido-falta').count(), 0, 'nada mais falta');
    assert.deepEqual(await unhas(painel), [], 'o rascunho sem unha');
    await semRolagemDeLado(p, `o rascunho do pedido (${tema})`);
    await capturar(p, `211-pedido-novo-rascunho-${tema === 'light' ? 'claro' : 'escuro'}`);
    await painel.getByRole('button', { name: 'Criar card novo' }).click();
    await painel.waitFor({ state: 'detached' });
    // o card na Entrada do SP, com o "novo", e a caixinha do desfazer
    const nome = `DOMINGO SHOW ${dm(0)} CHROMA ${tema === 'light' ? 'CLARO' : 'ESCURO'}`;
    const novo = coluna(p, 'SP', 'entrada').locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: nome }) });
    await novo.waitFor();
    await novo.locator('.prod-pedido-novo', { hasText: 'novo' }).waitFor();
    await p.locator('.desfazer', { hasText: 'Criou o card' }).waitFor();
    // no Trello de mentira: o card na entrada do SP, com o checklist das artes
    const criado = cardsCriados.find((c) => c.nome === nome);
    assert.ok(criado, 'o card nasceu no Trello');
    assert.equal(criado.lista, 'entradaSP');
    assert.deepEqual(itensDe(criado.id).map((i) => i.name), ['CHROMA 1', 'CHROMA 2']);
    await capturar(p, `211-pedido-novo-na-entrada-${tema === 'light' ? 'claro' : 'escuro'}`);

    // 2. a Alteração juntada: a sugestão acha a Festa pelo nome; a escolhida vira o "Juntar a…"
    await abrirOPedido(p);
    await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
    await claquete.fill('festa');
    const parecida = painel.locator('.pedido-parecida', { hasText: 'Festa na Praça' });
    await parecida.waitFor();
    await parecida.locator('.prod-card').click();
    assert.equal(await parecida.getAttribute('aria-checked'), 'true');
    await painel.getByRole('button', { name: '+ alteração' }).click();
    await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).fill(`selo ${tema}`);
    await p.keyboard.press('Enter');
    // a alteração aparece como na lista Alterações do card
    await painel.locator('.cu-alteracoes li', { hasText: `SELO ${tema.toUpperCase()}` }).waitFor();
    await capturar(p, `211-pedido-juntar-alteracao-${tema === 'light' ? 'claro' : 'escuro'}`);
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).click();
    await painel.waitFor({ state: 'detached' });
    await p.locator('.desfazer', { hasText: 'Juntou' }).waitFor();
    // no Trello de mentira: o item "ALTERAÇÃO: " no checklist do card da Festa, e nenhum card novo
    assert.ok(itensDe(card(2)).some((i) => i.name === `ALTERAÇÃO: SELO ${tema.toUpperCase()}`), 'a alteração no checklist da Festa');
    assert.equal(cardsCriados.filter((c) => /FESTA/.test(c.nome)).length, 0, 'juntar não cria card');
    const festaNaTela = cardDe(p, 'Festa na Praça');
    await festaNaTela.locator('.prod-pedido-novo').waitFor();
    // no card aberto, a alteração na lista Alterações
    await festaNaTela.locator('.prod-claquete').click();
    await p.getByRole('dialog').locator('.cu-alteracoes li', { hasText: `SELO ${tema.toUpperCase()}` }).waitFor();
    await capturar(p, `211-pedido-juntado-no-card-${tema === 'light' ? 'claro' : 'escuro'}`);
    await p.keyboard.press('Escape');
    await p.getByRole('dialog').waitFor({ state: 'detached' });

    // 3. a claquete igual à de uma Produção aberta na mesma praça só pode ser juntada
    await abrirOPedido(p);
    await claquete.fill(festa.toUpperCase());
    await painel.getByRole('button', { name: '+ arte' }).click();
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta');
    await p.keyboard.press('Enter');
    await painel.locator('.pedido-igual').waitFor();
    assert.equal(await painel.getByRole('button', { name: 'Criar card novo' }).isDisabled(), true, 'a claquete igual trava o criar');
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).waitFor();
    await capturar(p, `211-pedido-claquete-igual-${tema === 'light' ? 'claro' : 'escuro'}`);
    // #296: na largura do celular, o "Juntar" e o "Criar card novo" esticam e o texto fica no centro (1 px), como o
    // principal do card aberto; no computador, na largura do texto, também no centro
    for (const [largura, altura] of [[390, 844], [COMPUTADOR, 1000]]) {
      await p.setViewportSize({ width: largura, height: altura });
      await assentou(p);
      for (const nome of [`Juntar a ${festa}`, 'Criar card novo']) {
        // na troca de largura, o pedido se desenha de novo: o botão pode ainda não estar na tela
        const botao = painel.getByRole('button', { name: nome });
        await botao.waitFor();
        const b = await botao.boundingBox();
        if (largura < 600) assert.ok(b.width > 300, `${nome} estica no celular (${b.width})`);
      }
      assert.deepEqual(await botoesDescentrados(p, '.pedido-pe'), [], `os botões do pedido com o texto no centro a ${largura}px`);
    }
    // #289: o primeiro Esc encerra o campo da próxima arte; o segundo fecha o pedido
    await p.keyboard.press('Escape');
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).waitFor({ state: 'detached' });
    await p.keyboard.press('Escape');
    await painel.waitFor({ state: 'detached' });
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.startsWith('POST /cards')), 'o servidor escreveu no Trello');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no celular: o rascunho ocupa a tela, sem rolar para o lado
  semRascunho();
  {
    const { ctx, p } = await abrir(navegador, url, { ...devices['iPhone 13'] });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const botao = p.getByRole('button', { name: '+ pedido' }).first();
    await botao.scrollIntoViewIfNeeded();
    await botao.click();
    await p.getByRole('dialog').locator('.pedido-avulso').waitFor();
    await semRolagemDeLado(p, 'o rascunho do pedido no celular');
    // #296: o "Criar card novo" na largura toda, com o texto no centro, como o principal do card aberto
    assert.deepEqual(await botoesDescentrados(p, '.pedido-pe'), [], 'o Criar card novo com o texto no centro no celular');
    await capturar(p, '211-pedido-celular');
    await ctx.close();
  }

  // #362: a alteração juntada à Jogo Final (Entregue, no G5) a reabre: o card vai em 2º na entrada do G5 (entre o 1º, na
  // pos 4096, e o 2º, na 8192); desfeito o pedido, ele volta à saída do G5 também em 2º (vazia: o fim)
  semRascunho();
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirOSP(p);
    const painel = await abrirOPedido(p);
    await painel.locator('.cu-pracas [role="radio"]', { hasText: 'G5' }).click();
    await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill('jogo final');
    const entregue = painel.locator('.pedido-parecida', { hasText: 'Jogo Final' });
    await entregue.waitFor();
    await entregue.locator('.prod-card').click();
    await painel.getByRole('button', { name: '+ alteração' }).click();
    await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).fill('placar');
    await p.keyboard.press('Enter');
    await painel.locator('.cu-alteracoes li', { hasText: 'PLACAR' }).waitFor();
    chamadasAoTrello.splice(0);
    await painel.getByRole('button', { name: `Juntar a Jogo Final ${dm(0)}` }).click();
    await painel.waitFor({ state: 'detached' });
    const juntou = p.locator('.desfazer', { hasText: 'Juntou' });
    await juntou.waitFor();
    await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
    const doCard = () => chamadasAoTrello.filter((c) => c.startsWith(`PUT /cards/${card(5)} ?idList`));
    assert.deepEqual(doCard(), [`PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`], 'a reaberta vai em 2º na entrada');
    assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/entradaG5/cards'], 'a reaberta lê a entrada uma vez');
    chamadasAoTrello.splice(0);
    await juntou.getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor({ state: 'attached' });
    await p.waitForLoadState('networkidle');
    assert.deepEqual(doCard(), [`PUT /cards/${card(5)} ?idList=saidaG5&pos=bottom`], 'desfeito o pedido, volta em 2º à saída');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: #362: a alteração que reabre a Entregue põe o card em 2º na entrada; desfeito o pedido, em 2º na saída');

  // o redator continua pela Fila: sem o "+ pedido"
  db.prepare("UPDATE usuarios SET papel = 'redator' WHERE email = ?").run(LIA);
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirOSP(p);
    assert.equal(await p.getByRole('button', { name: '+ pedido' }).count(), 0, 'o redator não pede arte nas Produções');
    await ctx.close();
  }
  db.prepare("UPDATE usuarios SET papel = 'designer' WHERE email = ?").run(LIA);
}

/* ---------- #289: o rascunho do Pedido avulso que não se perde, e o "+ arte" em sequência ---------- */
/**
 * O Pedido avulso: a Lia escolhe a praça, a Alteração (na cabeça, sem a linha "O pedido"), a atração, a claquete, três
 * alterações seguidas só pelo teclado (o Enter no vazio encerra) e um anexo. Vai a outra tela e volta: o pedido reabre
 * igual. Recarrega: igual. Fechado no ×, não reabre sozinho, e o "+ pedido" o devolve. "Descartar" tira (o desfazer
 * devolve igual); criado, o anexo vai para a Produção e o rascunho some. No card aberto, três artes (a designer) e três
 * alterações (o editor) seguidas só pelo teclado. Sem unha, sem rolar para o lado.
 */
async function oRascunhoDoPedido(navegador, url, db) {
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare('DELETE FROM rascunhos_do_pedido').run();
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  const abrirOSP = async () => {
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
  };
  const painel = p.getByRole('dialog');
  const claquete = painel.getByRole('textbox', { name: 'A claquete do pedido' });
  /** O pedido como está na tela: a praça, a classificação, a atração, a claquete, as artes e os anexos. */
  const comoEsta = async () => ({
    praca: (await painel.locator('.cu-pracas [role="radio"][aria-checked="true"]').textContent()).trim(),
    classificacao: await painel.locator('.pedido-classificacao [role="radio"][aria-checked="true"]').getAttribute('data-classificacao'),
    atracao: (await painel.locator('.pa-valor').textContent()).trim(),
    claquete: await claquete.inputValue(),
    artes: (await painel.locator('.pa-artes li .pa-arte-nome, .pa-artes li').allTextContents()).length,
    nomes: await painel.locator('.pa-artes li').evaluateAll((l) => l.map((e) => (e.textContent.match(/TROCAR O SELO|NOVA VINHETA|CHROMA FINAL/) ?? [''])[0])),
    anexos: await painel.locator('.cu-anexo:not(.subindo)').evaluateAll((l) => l.map((e) => e.getAttribute('data-anexo') ?? e.textContent.trim())),
  });
  /** Espera o rascunho ser guardado (o instante depois da última mudança). */
  const guardado = () => p.waitForResponse((r) => r.url().endsWith('/api/producoes/pedido/rascunho') && r.request().method() === 'PUT');
  await abrirOSP();
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  // a cabeça: a praça, o "Arte nova | Alteração" (sem rótulo) e o prazo; sem a linha "O pedido"
  assert.equal(await painel.locator('.cu-cabeca .cu-linha .pedido-classificacao').count(), 1, 'a classificação na cabeça, na linha da praça e do prazo');
  assert.equal(await painel.locator('#pedido-classificacao, [data-secao="pedido-classificacao"]').count(), 0, 'sem a linha "O pedido"');
  assert.equal(await painel.getByText('O pedido', { exact: true }).count(), 0, 'sem o rótulo "O pedido"');
  assert.equal(await painel.locator('.pedido-classificacao [data-classificacao="nova"]').getAttribute('aria-label'), 'Arte nova');
  assert.equal((await painel.locator('.pedido-classificacao [aria-checked="true"]').innerText()).trim(), 'Arte nova', 'a escolhida com o nome');
  assert.equal((await painel.locator('.pedido-classificacao [aria-checked="false"]').innerText()).trim(), '', 'a outra só no ícone');
  // o pedido: o RJ, a Alteração, a atração e a claquete
  await painel.locator('.cu-pracas [role="radio"]', { hasText: 'RJ' }).click();
  await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
  await painel.getByRole('button', { name: /Atração/ }).click();
  await painel.locator('.menu-ligar input').fill('domingo');
  await painel.locator('.menu-ligar li', { hasText: 'Domingo Show' }).click();
  await p.waitForFunction(() => /^DOMINGO SHOW/.test(document.querySelector('.pedido-claquete')?.value ?? ''));
  await claquete.fill('DOMINGO SHOW RASCUNHO');
  // três alterações seguidas só pelo teclado: o Enter grava e abre o campo da próxima, com o foco
  await painel.getByRole('button', { name: '+ alteração' }).click();
  for (const nome of ['trocar o selo', 'nova vinheta', 'chroma final']) {
    await p.keyboard.type(nome);
    await p.keyboard.press('Enter');
    await painel.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
    assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'O texto da alteração nova', `depois de ${nome}, o foco no campo da próxima`);
    assert.equal(await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).inputValue(), '');
  }
  await capturar(p, '289-pedido-proximo-campo');
  // o Enter no vazio encerra, sem item vazio
  await p.keyboard.press('Enter');
  await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).waitFor({ state: 'detached' });
  assert.equal(await painel.locator('.pa-artes li').count(), 3, 'nenhum item vazio');
  // o anexo sobe na hora
  const soltar = painel.locator('.cu-secao[data-secao="pedido-anexos"] .cu-soltar, #pedido-anexos .cu-soltar').first();
  const [escolha] = await Promise.all([p.waitForEvent('filechooser'), soltar.click()]);
  await escolha.setFiles({ name: 'referencia.pdf', mimeType: 'application/pdf', buffer: PDF_DE_MENTIRA });
  await painel.locator('.cu-anexo:not(.subindo)', { hasText: 'referencia.pdf' }).waitFor();
  await painel.locator('.cu-anexo.subindo').waitFor({ state: 'detached' });
  assert.deepEqual(await unhas(painel), [], 'o pedido sem unha');
  await semRolagemDeLado(p, 'o pedido (#289)');
  await guardado().catch(() => {});
  await p.waitForLoadState('networkidle');
  const antes = await comoEsta();
  assert.deepEqual({ ...antes, anexos: antes.anexos.length }, { praca: 'RJ', classificacao: 'alteracao', atracao: 'Domingo Show', claquete: 'DOMINGO SHOW RASCUNHO', artes: antes.artes, nomes: ['TROCAR O SELO', 'NOVA VINHETA', 'CHROMA FINAL'], anexos: 1 });

  // outra tela, e a volta: reaberto, igual
  await p.evaluate(() => (location.hash = '#/filmes'));
  await p.locator('.prod-pagina').waitFor({ state: 'detached' });
  await p.evaluate(() => (location.hash = '#/designer/producoes'));
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.pedido-avulso .pa-artes li').length === 3);
  assert.deepEqual(await comoEsta(), antes, 'de outra tela, o pedido volta igual');
  // recarregar: reaberto, igual
  await p.reload();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.pedido-avulso .pa-artes li').length === 3);
  assert.deepEqual(await comoEsta(), antes, 'recarregado, o pedido volta igual');
  // a claquete mudada logo antes de recarregar também fica (a saída da página guarda)
  await claquete.fill('DOMINGO SHOW RASCUNHO 2');
  await p.reload();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  // fechado no ×: não reabre sozinho; o "+ pedido" o devolve
  await painel.getByRole('button', { name: 'Fechar o pedido' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.reload();
  await abrirOSP();
  await p.waitForLoadState('networkidle');
  assert.equal(await painel.count(), 0, 'fechado no ×, não reabre sozinho');
  // a gravação do reaberto sai 400 ms depois de abrir: a espera começa antes do clique (#344: a tela mais ocupada
  // gravava antes de a espera começar, e o passo esperava 30 s por uma resposta que já tinha vindo)
  const guardouAberto = p.waitForResponse((r) => r.url().endsWith('/api/producoes/pedido/rascunho') && r.request().method() === 'PUT');
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  assert.equal((await comoEsta()).praca, 'RJ', 'o "+ pedido" devolve o rascunho, com a praça dele');
  // reaberto pelo "+ pedido", volta a reabrir sozinho se a pessoa sai com ele aberto
  await guardouAberto;
  await p.evaluate(() => (location.hash = '#/filmes'));
  await p.locator('.prod-pagina').waitFor({ state: 'detached' });
  await p.evaluate(() => (location.hash = '#/designer/producoes'));
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  // descartar: some; o desfazer devolve igual
  await painel.getByRole('button', { name: 'Descartar' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.locator('.desfazer', { hasText: 'Descartou o pedido' }).getByRole('button', { name: 'Desfazer' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  assert.deepEqual(await comoEsta(), { ...antes, claquete: 'DOMINGO SHOW RASCUNHO 2' }, 'o desfazer do descarte devolve igual');
  // criado: o anexo vai para a Produção, e o rascunho some
  await painel.getByRole('button', { name: 'Criar card novo' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.locator('.desfazer', { hasText: 'Criou o card' }).waitFor();
  const criada = db.prepare("SELECT id FROM producoes WHERE claquete = 'DOMINGO SHOW RASCUNHO 2'").get();
  assert.ok(criada, 'a Produção nasceu');
  assert.equal(db.prepare("SELECT count(*) AS n FROM anexos WHERE tipo = 'card' AND chave = ? AND tirado_em IS NULL").get(criada.id).n, 1, 'o anexo foi para a Produção');
  assert.equal(db.prepare('SELECT count(*) AS n FROM rascunhos_do_pedido').get().n, 0, 'o rascunho sumiu');
  await p.reload();
  await abrirOSP();
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  assert.equal(await claquete.inputValue(), '', 'o pedido novo começa vazio');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  assert.deepEqual(erros, []);
  await ctx.close();

  // no card aberto: três artes (a designer) e três alterações (o editor) seguidas só pelo teclado
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  for (const [email, botao, campo, nomes] of [[LIA, '+ arte', 'O nome da arte nova', ['abertura um', 'abertura dois', 'abertura tres']], [EDU, '+ alteração', 'O texto da alteração nova', ['ajuste um', 'ajuste dois', 'ajuste tres']]]) {
    const o = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email });
    await o.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const sp = o.p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    await cardDe(o.p, 'Festa na Praça').locator('.prod-claquete').click();
    const card = o.p.getByRole('dialog');
    await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await o.p.waitForLoadState('networkidle');
    // o Design (as artes e, #459, as alterações dentro) pode começar fechado (a escolha guardada)
    const secao = card.locator('.cu-secao[data-secao="artes"]');
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
    const mais = secao.getByRole('button', { name: botao, exact: true });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    for (const nome of nomes) {
      await o.p.keyboard.type(nome);
      await o.p.keyboard.press('Enter');
      assert.equal(await o.p.evaluate(() => document.activeElement?.getAttribute('aria-label')), campo, `${email}: depois de ${nome}, o foco no campo da próxima`);
    }
    for (const nome of nomes) await card.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
    await o.p.waitForLoadState('networkidle');
    for (const nome of nomes) assert.equal(await card.locator('.pa-artes li', { hasText: nome.toUpperCase() }).count(), 1, `${email}: ${nome} uma vez, depois das respostas`);
    await o.p.keyboard.press('Escape');
    await card.getByRole('textbox', { name: campo }).waitFor({ state: 'detached' });
    assert.ok(await card.count(), `${email}: o Esc encerra o campo sem fechar o card`);
    assert.deepEqual(o.erros, []);
    await o.ctx.close();
  }
  console.log('ok: #289: o rascunho do pedido volta igual (outra tela, recarregar, o +pedido, o desfazer do descartar), o anexo vai para a Produção, e três itens seguidos só pelo teclado no pedido e no card aberto (designer e editor)');
}

/**
 * As capturas do #289 (antes e depois): o Pedido avulso (a cabeça com a classificação, a lista com o campo do próximo
 * item aberto) e o card aberto com o campo do próximo item, nas visões designer (a Lia, as artes) e editor (o Edu, as
 * alterações), no computador e no celular, no claro e no escuro, e o lado a lado no computador claro. Com ANTES=1, o
 * código de antes (o campo fecha a cada item: o "+" é clicado de novo). As capturas em FOTOS_289.
 */
async function asFotosDo289(navegador, url, db) {
  const PASTA = process.env.FOTOS_289;
  const ANTES = process.env.ANTES === '1';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', devices['iPhone 13']],
  ];
  /** Dois itens pelo "+" e o campo do próximo aberto (antes, o "+" de novo a cada item). */
  const doisEOProximo = async (p, lugar, botao, nomes) => {
    const mais = lugar.getByRole('button', { name: botao, exact: true });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    for (const nome of nomes) {
      await p.keyboard.type(nome);
      await p.keyboard.press('Enter');
      await lugar.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
      if (ANTES) await mais.click();
    }
    await p.waitForLoadState('networkidle');
    await lugar.locator('.pa-nova-arte-campo input').scrollIntoViewIfNeeded();
  };
  let n = 0;
  for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        // o Pedido avulso
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
          if (tela === 'computador' && (await kanban.count()) && (await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
          // um pedido que tenha ficado de outra captura sai (o rascunho por pessoa)
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* antes do #289, não havia rascunho guardado */
          }
          const botao = p.getByRole('button', { name: '+ pedido' }).first();
          await botao.scrollIntoViewIfNeeded();
          await botao.click();
          const painel = p.getByRole('dialog');
          await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
          // o crescer do card (só as animações que acabam: o "guardando…" gira sem fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`DOMINGO SHOW CHROMA ${++n}`);
          const alteracao = funcao === 'editor';
          await doisEOProximo(p, painel, alteracao ? '+ alteração' : '+ arte', alteracao ? ['trocar o selo', 'tirar a data'] : ['chroma 1', 'chroma 2']);
          await capturarOCardEm(p, join(PASTA, `${funcao}-pedido-${nome}.png`));
          await p.keyboard.press('Escape');
          await painel.locator('.pa-nova-arte-campo').waitFor({ state: 'detached' });
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await p.waitForLoadState('networkidle');
          await ctx.close();
        }
        // o card aberto
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await sp.count()) await sp.click();
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await festa.click();
          const card = p.getByRole('dialog');
          await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          // o crescer do card (só as animações que acabam: o "guardando…" gira sem fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          // #459: as alterações dentro do Design
          const secao = card.locator('.cu-secao[data-secao="artes"]');
          if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
          await doisEOProximo(p, secao, funcao === 'editor' ? '+ alteração' : '+ arte', funcao === 'editor' ? [`ajuste ${++n}`, `ajuste ${++n}`] : [`abertura ${++n}`, `abertura ${++n}`]);
          await capturarOCardEm(p, join(PASTA, `${funcao}-card-${nome}.png`));
          await ctx.close();
        }
      }
  for (const peca of ['pedido', 'card']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['oPedidoAvulso', (c) => oPedidoAvulso(c.navegador, c.url, c.db, c.chamadasAoTrello, c.cardsCriados, c.itensDe)],
  ['oRascunhoDoPedido', (c) => oRascunhoDoPedido(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { asFotosDo296, oPedidoAvulso, oRascunhoDoPedido, asFotosDo289 } };
