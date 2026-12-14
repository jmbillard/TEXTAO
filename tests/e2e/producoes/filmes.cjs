// Os filmes e o pôster do filme no card.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { cardsDeFilme } = require('./cards-de-filme.cjs');
const { ANEXOS_NO_TRELLO, CHEFE, COMPUTADOR, EDU, LIA, SHORT_LINKS, VIDEO, VOCAB, abrir, agora, capturarOCardEm, card, cardDe, coluna, devices, dm, ladoALado, mudarNoCard, quieta } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/**
 * O vídeo do movimento (#159), com VIDEO=pasta: a primeira carga (as colunas em cascata), o hover do card, o Produzir (a
 * Produzindo se abre, o card desliza, a contagem pula, a caixinha sobe), o arrasto (a Produzindo se abre com o card no
 * ar), fechar e abrir praça (a quarta fecha a mais antiga, o nome gira), arrumar as praças; e o mesmo com
 * prefers-reduced-motion (só esmaecer). Cada vídeo vai como .webm para a pasta.
 */
async function filmar(navegador, url, db, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  // um palco arrumado: a Festa e o Show na Entrada do SP, a Novela na da G5, a ordem de fábrica, nada recolhido
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Novela Sinfonia%'").run();
  for (const [nome, movimento] of [['movimento', 'no-preference'], ['movimento-reduzido', 'reduce']]) {
    const ctx = await navegador.newContext({
      extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
      viewport: { width: COMPUTADOR, height: 860 },
      recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 860 } },
      reducedMotion: movimento,
      colorScheme: 'light',
    });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer`);
    await p.locator('.barra-topo .topo-producoes').waitFor();
    await p.waitForTimeout(700);
    // a troca de tela (o topo parado) e a primeira carga
    await p.locator('.barra-topo .topo-producoes').click();
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await p.waitForTimeout(1100);
    // o hover dos cards
    for (const c of ['Festa na Praça', 'Show da Noite', 'Cozinha de Vó']) {
      await cardDe(p, c).locator('.prod-atracao, .prod-claquete-texto').first().hover();
      await p.waitForTimeout(450);
    }
    // o Produzir: a Produzindo se abre, o card desliza, a contagem pula, a caixinha sobe
    await mudarNoCard(p, cardDe(p, 'Festa na Praça'));
    await p.waitForTimeout(1400);
    // desfazer: o card volta deslizando, e a Produzindo se recolhe
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForTimeout(1300);
    // o arrasto: a Produzindo se abre com o card no ar; o card cai nela
    const novela = cardDe(p, 'Novela Sinfonia');
    const pega = await novela.locator('.prod-claquete').boundingBox();
    await novela.locator('.prod-claquete').hover();
    await p.mouse.down();
    await p.mouse.move(pega.x + pega.width / 2 + 10, pega.y + pega.height / 2 + 4, { steps: 3 });
    await p.waitForTimeout(450);
    const caixa = await coluna(p, 'G5', 'produzindo').boundingBox();
    await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + 90, { steps: 25 });
    await p.waitForTimeout(500);
    await p.mouse.up();
    await p.waitForTimeout(1300);
    // abrir a quarta praça: a mais antiga fecha, deslizando, e a sigla fica deitada no topo
    await p.locator('.prod-bloco[data-praca="IN"]').click();
    await p.waitForTimeout(1300);
    await p.getByRole('button', { name: 'Recolher o bloco RJ' }).click();
    await p.waitForTimeout(1100);
    await p.locator('.prod-bloco[data-praca="G5"]').click();
    await p.waitForTimeout(1300);
    // arrumar as praças: o SP vai para o começo, as vizinhas deslizam
    const faixa = await p.locator('.prod-bloco[data-praca="SP"] .prod-bloco-topo').boundingBox();
    await p.mouse.move(faixa.x + 60, faixa.y + 22);
    await p.mouse.down();
    await p.mouse.move(40, faixa.y + 22, { steps: 40 });
    await p.waitForTimeout(400);
    await p.mouse.up();
    await p.waitForTimeout(1200);
    const video = p.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, `producoes-${nome}.webm`));
  }
  console.log(`ok: o vídeo do movimento em ${VIDEO}`);
}

/**
 * #282, as capturas: as Produções com os blocos dos Filmes e dos VTs (as praças sem opção no Trello) abertos, o Pedido
 * avulso pedido no bloco dos Filmes (o seletor de praças, sem o corte na esquerda), o card da sessão com a designer que
 * ele ganhou do card do filme (a designer e o editor, lado a lado) e a lista de praças da Configuração (a linha da G5).
 * Computador e celular, claro e escuro, em FOTOS_282. Com ANTES=1, o código de antes (os blocos e as praças dele).
 */
async function asFotosDo282(navegador, url, db, app) {
  const PASTA = process.env.FOTOS_282;
  const ANTES = process.env.ANTES === '1';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // os cards (fictícios): dois VTs, o card da prévia com a designer (em Produzindo) e o card da sessão do IBMS, ligado
  // ao filme, com a designer que veio do card do filme
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, atracao, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f282-vt-rio', `RIO VT CONVENÇÃO ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['ABERTURA', 'ENCERRAMENTO']), card(70), null, null, null, agoraIso, agoraIso);
  inserir.run('f282-vt-g5', `VT UPFRONT ${dm(6)}`, 'G5', 'entrada', '[]', JSON.stringify(['VINHETA']), card(71), null, null, null, agoraIso, agoraIso);
  inserir.run('f282-previa', `SUPERCINE ${dm(3)} - FILME FICTÍCIO (2020)`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'HOJE', 'AMANHÃ']), card(72), 'recFilmeFicticio', 'FILME FICTÍCIO (2020)', null, agoraIso, agoraIso);
  inserir.run('f282-sessao', `SESSÃO DE SÁBADO ${dm(2)} - ESPOSA DE MENTIRINHA`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'CARTÃO']), card(73), 'recFilmeEsposa', 'ESPOSA DE MENTIRINHA (2011)', null, agoraIso, agoraIso);
  // a sessão no cadastro das atrações, com a key do começo da claquete (fictícia)
  await app.modulos().vocabulario.renovar([{ nome: 'Sessão de Sábado', chaves: ['SESSÃO DE SÁBADO'] }]);
  try {
    db.prepare("UPDATE producoes SET card_de_filme = 1, etiquetas_trello = '[\"Filmes\"]' WHERE id = 'f282-previa'").run();
  } catch {
    /* antes do #282, sem as etiquetas: o card de filme pelo vínculo */
  }
  const preferir = (prefs, email = LIA) => fetch(`${url.replace(/\/$/, '')}/api/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const TELAS = [
    ['computador', { viewport: { width: 1600, height: 1000 } }],
    ['celular', devices['iPhone 13']],
  ];
  const blocosSemOpcao = ANTES ? ['+filmes', '+vts'] : ['FILMES', 'VTS'];
  for (const [tela, opcoes] of TELAS)
    for (const tema of esquemasDaRodada()) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      // as Produções, com os blocos dos Filmes e dos VTs abertos (as outras praças fechadas, menos a G5)
      for (const email of [LIA, EDU]) await preferir({ 'producoes.recolhidos': ['RJ', 'SP', 'IN'], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } }, email);
      {
        try {
          db.prepare('DELETE FROM rascunhos_do_pedido').run();
        } catch {
          /* sem rascunho guardado */
        }
        const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes');
        await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
        for (const b of blocosSemOpcao) {
          const fechado = p.locator(`.prod-bloco.recolhido[data-praca="${b}"]`);
          if (await fechado.count()) {
            await fechado.click();
            await p.locator(`.prod-bloco[data-praca="${b}"]:not(.recolhido)`).waitFor();
          }
        }
        await quieta(p);
        if (tela === 'celular') await p.locator(`.prod-bloco[data-praca="${blocosSemOpcao[0]}"]`).scrollIntoViewIfNeeded();
        await p.screenshot({ path: join(PASTA, `producoes-${nome}.png`) });
        await ctx.close();
      }
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        // o Pedido avulso no bloco dos Filmes: o seletor das praças
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* sem rascunho guardado */
          }
          const doBloco = p.locator(`.prod-bloco[data-praca="${blocosSemOpcao[0]}"]:not(.recolhido) .prod-pedir`);
          const fechado = p.locator(`.prod-bloco.recolhido[data-praca="${blocosSemOpcao[0]}"]`);
          if (!ANTES && (await fechado.count())) {
            await fechado.click();
            await doBloco.waitFor();
          }
          const botao = !ANTES && (await doBloco.count()) ? doBloco : p.getByRole('button', { name: '+ pedido' }).first();
          await botao.scrollIntoViewIfNeeded();
          await botao.click();
          const painel = p.getByRole('dialog');
          await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`SUPERCINE ${dm(3)}`);
          await p.waitForLoadState('networkidle');
          await capturarOCardEm(p, join(PASTA, `${funcao}-pedido-${nome}.png`));
          await p.keyboard.press('Escape');
          await p.keyboard.press('Escape');
          await ctx.close();
        }
        // o card da sessão: a atração da sessão e a designer que veio do card do filme
        {
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* sem rascunho guardado */
          }
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          const sessao = cardDe(p, 'SESSÃO DE SÁBADO').locator('.prod-claquete');
          await sessao.scrollIntoViewIfNeeded();
          await sessao.click();
          const cartao = p.getByRole('dialog');
          await cartao.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          await capturarOCardEm(p, join(PASTA, `${funcao}-card-${nome}.png`));
          await ctx.close();
        }
      }
      // a lista de praças da Configuração (a chefe, administradora): a linha da G5 e as praças novas
      {
        const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/configuracao/trello', { email: CHEFE });
        await p.locator('.cfg-praca').first().waitFor();
        await quieta(p);
        await p.locator('.cfg-pracas').screenshot({ path: join(PASTA, `configuracao-pracas-${nome}.png`) });
        await ctx.close();
      }
    }
  for (const peca of ['pedido', 'card']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/**
 * #283, o pôster do filme no card aberto, no card resumido e na lista, alinhado pelo topo da claquete. O card da atração
 * da sessão (Sessão de Sábado) tem o card do filme anexado no Trello de mentira (pelo shortLink): abrir o card lê o anexo
 * (só leituras: nada é escrito no Trello) e o card ganha o pôster desse filme, na lista e no card aberto; a atração e a
 * praça continuam as da sessão. O card da semana (vários filmes, os títulos na lista) fica sem pôster, com a claquete na
 * largura inteira. O pôster (o mesmo nos três lugares) começa no topo do texto da claquete. Designer e editor, no
 * computador e no celular, claro e escuro; as capturas (com FOTOS_283) e as imagens lado a lado. Com ANTES=1, só as
 * capturas do código de antes (sem as conferências).
 */
/** Um fuso em que agora é outro dia, e não o de Brasília (#437): 17 horas à frente (das 7h de Brasília em diante, já é
    amanhã) ou 8 horas atrás (até as 8h de Brasília, ainda é ontem). Um dos dois sempre vale. */
function fusoEmOutroDia() {
  const diaEm = (fuso) => new Date().toLocaleDateString('en-CA', { timeZone: fuso });
  const fuso = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((f) => diaEm(f) !== diaEm('America/Sao_Paulo'));
  assert.ok(fuso, 'um fuso em que agora é outro dia');
  return fuso;
}

async function asFotosDo283(navegador, url, db, api, chamadasAoTrello, app) {
  const PASTA = process.env.FOTOS_283 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // o pôster do filme (fictício), guardado no PROMeiro como a cópia do pôster
  {
    const ctx = await navegador.newContext({ viewport: { width: 400, height: 500 } });
    const p = await ctx.newPage();
    await p.setContent(`<div id="poster" style="width:260px;height:380px;display:grid;place-items:end center;padding-bottom:40px;box-sizing:border-box;background:linear-gradient(160deg,#f4b740,#d9480f 55%,#3b1d5a);font:800 34px/1 system-ui,sans-serif;color:#fff;text-align:center">O GRANDE<br>FICTÍCIO</div>`);
    const dados = await p.locator('#poster').screenshot();
    await ctx.close();
    db.prepare("DELETE FROM anexos WHERE tipo = 'poster' AND chave = 'recFicticio283'").run();
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES ('poster-283', 'poster', 'recFicticio283', 'recFicticio283.png', 'image/png', ?, 'previa', ?, ?)").run(dados, agoraIso, agoraIso);
  }
  // os cards (fictícios): o card do filme (o da prévia, nos Filmes), o da atração da sessão (na G5, com o card do filme
  // anexado no Trello) e o card da semana, com vários filmes
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, atracao, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f283-previa', `SESSÃO DE SÁBADO ${dm(0)} - O GRANDE FICTÍCIO (2001)`, 'G5', 'entrada', '[]', JSON.stringify(['TÍTULO', 'HOJE']), card(76), 'recFicticio283', 'O GRANDE FICTÍCIO (2001)', null, agoraIso, agoraIso);
  inserir.run('f283-sessao', `SESSÃO DE SÁBADO ${dm(0)}`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'CARTÃO']), card(77), null, null, null, agoraIso, agoraIso);
  inserir.run('f283-semana', `SESSÃO DA TARDE ${dm(1)} A ${dm(5)} - TÍTULOS`, 'G5', 'entrada', '[]', JSON.stringify(['TÍTULO']), card(78), null, null, null, agoraIso, agoraIso);
  try {
    db.prepare("UPDATE producoes SET card_de_filme = 1, etiquetas_trello = '[\"Filmes\"]' WHERE id IN ('f283-previa', 'f283-semana')").run();
  } catch {
    /* antes do #282, sem as etiquetas */
  }
  // a sessão no cadastro das atrações do PROMeiro, com a key do começo da claquete (fictícia). #437: desde o #423 e o
  // #432 o reconhecimento lê o cadastro do PROMeiro (o PROMeiro manda; o Teable recebe a cópia), e a atração posta só
  // no vocabulário, como este passo fazia, não vale mais: o card da sessão ficava com o filme como atração
  {
    const comoChefe = { 'cf-access-authenticated-user-email': CHEFE };
    const ja = (await (await fetch(`${api}/cadastros`, { headers: comoChefe })).json()).atracoes.some((x) => x.nome === 'Sessão de Sábado');
    if (!ja) {
      const r = await fetch(`${api}/cadastros/atracoes`, { method: 'POST', headers: { ...comoChefe, 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'Sessão de Sábado', keys: ['SESSÃO DE SÁBADO'], categoria: 'Filmes', acervo: 'proprio', campos: {}, outra: true }) });
      assert.ok(r.ok, `a Sessão de Sábado no cadastro das atrações (${r.status} ${await r.text()})`);
    }
  }
  SHORT_LINKS.set('GrFc2830', card(76));
  ANEXOS_NO_TRELLO.set(card(77), [{ url: 'https://trello.com/1/cards/x/attachments/y/download/roteiro.pdf' }, { url: 'https://trello.com/c/GrFc2830/76-o-grande-ficticio' }]);
  // o roteiro da sessão na agenda da fila (o card resumido), ligado ao card da sessão
  const cab = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CHEFE };
  const hojeIso = new Date(agora).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const metaDaSessao = { claquete: `SESSÃO DE SÁBADO ${dm(0)}`, titulo: `SESSÃO DE SÁBADO ${dm(0)}`, programa: '', tipoPrograma: 'filme', dataExibicao: hojeIso, capitulo: null, edicao: '', praca: 'G5', redator: 'Rita Sousa', editor: 'Edu Lopes', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO DA SESSÃO.' }] }] };
  const r = await fetch(`${api}/roteiros/f283rot`, { method: 'PUT', headers: cab, body: JSON.stringify({ roteiro: { id: 'f283rot', meta: metaDaSessao, doc, revisao: 1, criadoEm: agoraIso, atualizadoEm: agoraIso, publico: true }, nArtes: 2 }) });
  assert.ok(r.ok, `o roteiro da sessão: ${r.status}`);
  const t = await fetch(`${api}/roteiros/f283rot/trello`, { method: 'POST', headers: cab, body: JSON.stringify({ jaEsta: { card: card(77) } }) });
  assert.ok(t.ok, `o roteiro da sessão no card: ${t.status}`);
  const ANDAMENTO_283 = { f283rot: { status: ['PRODUZINDO'], designers: ['Lia Moraes'], entregue: false, entrega: null, entrada: agoraIso, producao: 'f283-sessao' } };

  const preferir = (prefs, email = LIA) => fetch(`${url.replace(/\/$/, '')}/api/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  for (const email of [LIA, EDU]) await preferir({ 'producoes.recolhidos': ['RJ', 'SP', 'IN', 'VTS'], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } }, email);
  /** O topo do texto da primeira linha da claquete (o das maiúsculas) e o do pôster ao lado dela (px). */
  const alinhamento = (raiz, seletorDoTexto) =>
    raiz.evaluate((e, sel) => {
      const img = e.querySelector('.prod-poster');
      const texto = e.querySelector(sel);
      if (!img || !texto) return null;
      const no = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) }).nextNode();
      const faixa = document.createRange();
      faixa.setStart(no, 0);
      faixa.setEnd(no, 1);
      const letra = faixa.getBoundingClientRect();
      // o topo das maiúsculas (o que o olho vê como o topo do texto): a caixa da letra começa na subida da fonte, acima dele
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = getComputedStyle(no.parentElement).font;
      const m = ctx.measureText('H');
      const poster = img.getBoundingClientRect();
      return { poster: poster.top, texto: letra.top + (letra.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent, carregou: img.complete && img.naturalWidth > 0, esquerda: poster.right <= letra.left };
    }, seletorDoTexto);
  const conferirAlinhado = (a, onde) => {
    if (ANTES) return;
    assert.ok(a, `${onde}: o pôster ao lado da claquete`);
    assert.ok(a.carregou, `${onde}: o pôster carregou`);
    assert.ok(a.esquerda, `${onde}: o pôster à esquerda da claquete`);
    assert.ok(Math.abs(a.poster - a.texto) <= 1.5, `${onde}: o pôster alinhado pelo topo do texto da claquete (pôster ${a.poster.toFixed(1)}, texto ${a.texto.toFixed(1)})`);
  };
  const TELAS = [
    ['computador', { viewport: { width: 1600, height: 1000 } }],
    ['celular', devices['iPhone 13']],
  ];
  const trelloAntes = chamadasAoTrello.length;
  for (const [tela, opcoes] of TELAS)
    for (const tema of esquemasDaRodada()) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        // o card aberto da sessão: o pôster do filme anexado, ao lado da claquete
        {
          const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          const sessao = p.locator('.prod-card[data-producao="f283-sessao"]');
          await sessao.scrollIntoViewIfNeeded();
          await sessao.locator('.prod-claquete').click();
          const cartao = p.getByRole('dialog');
          await cartao.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          if (!ANTES) await cartao.locator('.cu-com-poster .prod-poster').waitFor();
          await p.waitForFunction(() => [...document.querySelectorAll('.card-aberto .prod-poster')].every((i) => i.complete));
          conferirAlinhado(await alinhamento(cartao.locator('.cu-cabeca'), '.cu-titulo-h'), `${funcao}, ${nome}: o card aberto`);
          if (!ANTES) {
            // a atração e a praça continuam as da sessão (o filme é só o vínculo)
            assert.equal((await cartao.locator('.cu-praca').first().textContent()).trim(), 'G5', `${funcao}, ${nome}: a praça da sessão`);
            assert.equal((await cartao.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().textContent()).trim(), 'Sessão de Sábado', `${funcao}, ${nome}: a atração da sessão`);
            const vaza = await cartao.locator('.cu-com-poster').evaluate((e) => {
              const caixa = e.getBoundingClientRect();
              return [...e.querySelectorAll('.cu-titulo, .cu-linha > *')].map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.right > caixa.right + 1).length;
            });
            assert.equal(vaza, 0, `${funcao}, ${nome}: nada vaza do cabeçalho com o pôster`);
            assert.deepEqual(erros, [], `${funcao}, ${nome}: sem erro na página`);
          }
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${funcao}-card-aberto-${nome}.png`));
          await ctx.close();
        }
        // a lista: o pôster da sessão (depois de aberta) e o do card do filme, alinhados; o card da semana sem pôster
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          const filmes = p.locator('.prod-bloco.recolhido[data-praca="FILMES"]');
          if (await filmes.count()) {
            await filmes.click();
            await p.locator('.quadro-conjunto[data-conjunto="promeiro:filmes"]').waitFor();
          }
          await quieta(p);
          await p.waitForFunction(() => [...document.querySelectorAll('img.prod-poster')].every((i) => i.complete));
          const sessao = p.locator('.prod-card[data-producao="f283-sessao"]');
          const previa = p.locator('.prod-card[data-producao="f283-previa"]');
          const semana = p.locator('.prod-card[data-producao="f283-semana"]');
          conferirAlinhado(await alinhamento(sessao, '.prod-claquete-texto'), `${funcao}, ${nome}: a sessão na lista`);
          conferirAlinhado(await alinhamento(previa, '.prod-claquete-texto'), `${funcao}, ${nome}: o card do filme na lista`);
          if (!ANTES) {
            assert.equal(await semana.locator('.prod-poster, .prod-identidade').count(), 0, `${funcao}, ${nome}: o card da semana sem pôster`);
            // sem pôster, a claquete usa a largura inteira do card
            const larguras = await semana.evaluate((e) => {
              const c = e.querySelector('.prod-claquete').getBoundingClientRect();
              const st = getComputedStyle(e);
              return { claquete: c.width, card: e.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) };
            });
            assert.ok(larguras.claquete >= larguras.card - 1, `${funcao}, ${nome}: a claquete sem pôster na largura inteira (${larguras.claquete} de ${larguras.card})`);
          }
          if (PASTA && funcao === 'designer') {
            await sessao.scrollIntoViewIfNeeded();
            await p.screenshot({ path: join(PASTA, `lista-${nome}.png`) });
            const blocos = p.locator('.prod-bloco[data-praca="G5"], .prod-bloco[data-praca="FILMES"]');
            if (tela === 'computador') {
              const caixas = await blocos.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
              const x = Math.min(...caixas.map((c) => c.x));
              const y = Math.min(...caixas.map((c) => c.y));
              await p.screenshot({ path: join(PASTA, `lista-blocos-${nome}.png`), clip: { x, y, width: Math.max(...caixas.map((c) => c.right)) - x, height: Math.min(900, Math.max(...caixas.map((c) => c.bottom)) - y) } });
            }
          }
          await ctx.close();
        }
        // o card da agenda da fila (#455: o completo, direto): o mesmo pôster ao lado da claquete. #437: o "hoje" da Agenda é o de
        // Brasília em qualquer fuso (antes, #411, era o do aparelho: das 21h à meia-noite de Brasília, no fuso do
        // servidor de teste, o dia da sessão já era "passado" e começava fechado, #413). O navegador abre num fuso em
        // que agora é outro dia, e o dia da sessão (hojeIso, o de Brasília) tem que estar aberto
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, timezoneId: fusoEmOutroDia() }, '#/designer', { email });
          await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO_283 }));
          await p.reload();
          await p.waitForSelector('.secao-trello .sanfona');
          await p.waitForTimeout(900);
          await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
          const abrirCard = p.locator('.secao-trello .sanfona [data-card="f283rot"] .card-semana-abrir');
          await abrirCard.scrollIntoViewIfNeeded();
          await abrirCard.click();
          // #455: o card da Agenda com a Produção abre direto o card completo (sem o resumido)
          const resumo = p.locator('.card-aberto');
          await resumo.locator('.cu-corpo-do-card').waitFor({ timeout: 8000 });
          await p.waitForLoadState('networkidle');
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          if (!ANTES) await resumo.locator('.cu-com-poster .prod-poster').waitFor();
          await p.waitForFunction(() => [...document.querySelectorAll('.card-aberto .prod-poster')].every((i) => i.complete));
          conferirAlinhado(await alinhamento(resumo.locator('.cu-cabeca').first(), '.cu-titulo-h'), `${funcao}, ${nome}: o card da Agenda, completo`);
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${funcao}-card-resumido-${nome}.png`));
          await ctx.close();
        }
      }
    }
  // abrir o card só lê o Trello (o card com os anexos e o id do shortLink): nada escrito, nada anexado
  if (!ANTES) assert.deepEqual(chamadasAoTrello.slice(trelloAntes).filter((c) => !c.startsWith('GET ')), [], 'o pôster não escreve nada no Trello');
  if (PASTA) for (const peca of ['card-aberto', 'card-resumido']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/**
 * As capturas do #294 (antes e depois): o card aberto da Novela com os campos dos Caminhos sem atração e sem caminho digitado (e o autocompletar aberto), com
 * um caminho digitado (sem atração) e com a atração ligada, nas visões designer (a Lia) e editor (o Edu), no computador
 * e no celular, no claro e no escuro. O card inteiro e o recorte da seção. As capturas em FOTOS_294.
 */
async function asFotosDo294(navegador, url, db) {
  const PASTA = process.env.FOTOS_294;
  const PREFIXO = process.env.ANTES === '1' ? 'antes' : 'depois';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  const ESTADOS = [
    ['sem-atracao', null, null],
    ['caminho-digitado', null, JSON.stringify({ saida: '\\\\arte-ficticia\\PROMO\\AVULSOS' })],
    ['com-atracao', 'Festa na Praça', null],
  ];
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', devices['iPhone 13']],
  ];
  for (const [estado, atracao, aMao] of ESTADOS) {
    db.prepare("UPDATE producoes SET atracao = ?, caminhos_a_mao = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(atracao, aMao);
    for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
      for (const [tela, opcoes] of TELAS)
        for (const tema of esquemasDaRodada()) {
          const nome = `${PREFIXO}-${estado}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
          db.prepare("UPDATE producoes SET atracao = ?, caminhos_a_mao = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(atracao, aMao);
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          p.setDefaultTimeout(15_000);
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          for (const sp of await p.locator('.prod-bloco.recolhido').all()) await sp.click().catch(() => {});
          const novela = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete');
          await novela.scrollIntoViewIfNeeded();
          await (tela === 'celular' ? novela.tap() : novela.click());
          const painel = p.getByRole('dialog');
          await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          const secao = painel.locator('.cu-secao[data-secao="caminhos"]');
          await secao.waitFor();
          if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
          await p.waitForLoadState('networkidle');
          await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
          await p.waitForTimeout(500);
          await capturarOCardEm(p, join(PASTA, `${nome}.png`));
          await secao.scrollIntoViewIfNeeded();
          await p.waitForTimeout(200);
          await secao.screenshot({ path: join(PASTA, `secao-${nome}.png`) });
          // o autocompletar aberto no campo vazio da saída (#294)
          if (PREFIXO === 'depois' && estado === 'sem-atracao' && funcao === 'designer') {
            await secao.getByRole('button', { name: 'digitar à mão' }).click();
            const campo = secao.getByRole('combobox', { name: 'O caminho: Saída da arte' });
            await campo.click();
            await campo.pressSequentially('ar');
            await campo.press('Tab');
            await secao.getByRole('option').first().waitFor();
            await p.waitForTimeout(300);
            await capturarOCardEm(p, join(PASTA, `${PREFIXO}-sugestoes-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}.png`));
          }
          await ctx.close();
        }
  }
  db.prepare("UPDATE producoes SET atracao = NULL, caminhos_a_mao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['filmar', (c) => filmar(c.navegador, c.url, c.db, c.api)],
  ['asFotosDo283', (c) => asFotosDo283(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello, c.app)],
  // #239: os cards de filme lidos do Trello falso dos filmes (a lista, o legado sem designer, o "Produzir" espelhado); sobe o servidor dele
  ['cards-de-filme', () => cardsDeFilme(), { servidorProprio: true }],
];

module.exports = { passos, funcoes: { filmar, asFotosDo282, fusoEmOutroDia, asFotosDo283, asFotosDo294 } };
