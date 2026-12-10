// O Kanban, a Lista e o nome longo (#350) e as Produções na C3 (#402).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { checksVerdes } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, EDU, INDO, LIA, abrir, abrirAsPracas, arrastar, assentou, card, cardDe, coluna, devices, dm, ha, quieta, semRolagemDeLado, textos } = require('./comum.cjs');

/**
 * #350, as Produções: a carga (a barrinha) na cabeça do bloco do Kanban, a mesma da Lista; os títulos das colunas da
 * Lista (no celular, não); as linhas da Lista alinhadas pelo meio; o nome longo na cabeça do bloco numa linha só, sem
 * passar por cima das colunas (os 5 estilos, claro e escuro, computador e celular); e os Filmes e os VTs como praças:
 * por designer, o filme e o VT vão para o designer que pegou. Com CAPTURAS_350=pasta, as capturas (com ANTES=1, as do
 * código de antes, sem conferir).
 */
async function asProducoesDo350(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = process.env.CAPTURAS_350 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  const LONGO = 'William Bertrand Albuquerque de Souza';
  const agoraIso = new Date().toISOString();
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Festa na Praça%'").run(JSON.stringify([LONGO]));
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Filme da Tarde%'").run(JSON.stringify(['Dora Lima']));
  db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)").run('e2e-vt-350', `VT Upfront Enzo ${dm(6)}`, 'G5', 'produzindo', JSON.stringify(['Enzo Prado']), agoraIso, agoraIso);
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const visao = (visualizacao, agrupamento) => preferir({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao, agrupamento } });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.screenshot({ path: join(PASTA, `${prefixo}-${nome}.png`) }));
  const falhas = [];
  const conferir = async (nome, f) => {
    if (ANTES) return;
    try {
      await f();
    } catch (e) {
      falhas.push(`${nome}: ${e.message}`);
    }
  };
  /** A cabeça de cada bloco aberto: o nome numa linha só e nada por cima das colunas. */
  const cabecas = (p) =>
    p.locator('.prod-bloco:not(.recolhido)').evaluateAll((bs) =>
      bs.map((b) => {
        const h = b.querySelector('.prod-bloco-topo h2').getBoundingClientRect();
        const topo = b.querySelector('.prod-bloco-topo').getBoundingClientRect();
        const colunas = b.querySelector('.prod-colunas').getBoundingClientRect();
        const sigla = b.querySelector('.prod-sigla');
        const linha = parseFloat(getComputedStyle(sigla).lineHeight) || parseFloat(getComputedStyle(sigla).fontSize);
        return { bloco: b.dataset.praca, umaLinha: sigla.getBoundingClientRect().height <= linha * 1.5, porCima: h.bottom > colunas.top + 1, dentro: h.right <= topo.right + 0.5, title: b.querySelector('.prod-bloco-topo h2').dataset.dica };
      }),
    );
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  const estilo = (e) => preferir({ 'tema.estilo': e });
  for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${e}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        assert.equal((await estilo(e)).status, 200);
        // o Kanban por designer: o nome longo, o filme e o VT com o designer
        assert.equal((await visao('kanban', 'designer')).status, 200);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 });
        p.setDefaultTimeout(15_000);
        await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
        await quieta(p);
        await foto(p, `kanban-designer-${nome}`);
        await conferir(`${nome}, Kanban por designer`, async () => {
          const cs = await cabecas(p);
          assert.ok(cs.some((c) => c.title.includes(LONGO)), `o bloco do nome longo, com o nome inteiro no title (${JSON.stringify(cs)})`);
          for (const c of cs) assert.ok(c.umaLinha && !c.porCima && c.dentro, `a cabeça do bloco ${c.bloco}: uma linha, nada por cima das colunas (${JSON.stringify(c)})`);
          assert.equal(await p.locator('.prod-bloco[data-praca^="praca:"]').count(), 0, 'por designer, sem os blocos dos Filmes e dos VTs');
          assert.equal(await p.locator('.prod-bloco[data-praca="designer:DORA LIMA"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1, 'o filme no bloco da Dora');
          assert.equal(await p.locator('.prod-bloco[data-praca="designer:ENZO PRADO"] .prod-card', { hasText: 'VT Upfront Enzo' }).count(), 1, 'o VT no bloco do Enzo');
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nada rola para o lado');
        });
        if (e === 'classico') {
          // o Kanban por praça: a carga na cabeça do bloco, a mesma peça da Lista
          assert.equal((await visao('kanban', 'praca')).status, 200);
          await p.reload();
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          await quieta(p);
          await foto(p, `kanban-praca-${nome}`);
          await conferir(`${nome}, Kanban por praça`, async () => {
            assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-bloco-topo .prod-carga').count()) > 0, 'a carga na cabeça do bloco');
            assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-bloco-topo .prod-barra').count()) > 0, 'a barrinha na cabeça do bloco');
            for (const c of await cabecas(p)) assert.ok(c.umaLinha && !c.porCima && c.dentro, `a cabeça do bloco ${c.bloco} (${JSON.stringify(c)})`);
          });
          // a Lista por praça: os títulos das colunas (no celular, não) e as linhas pelo meio
          assert.equal((await visao('lista', 'praca')).status, 200);
          await p.reload();
          await p.locator('.prod-grupo').first().waitFor();
          await quieta(p);
          await foto(p, `lista-praca-${nome}`);
          await conferir(`${nome}, Lista por praça`, async () => {
            const titulos = p.locator('.prod-grupo:not([data-recolhido]) .prod-lista-titulos').first();
            if (celular) assert.equal(await titulos.isVisible(), false, 'no celular, sem os títulos');
            else {
              assert.deepEqual((await titulos.locator('.pa-titulo').allInnerTexts()).map((t) => t.toLowerCase()), ['claquete · atração', 'designer · redator', 'artes · prazo', 'etapa']);
              const desalinhadas = await p.locator('.prod-grupos .prod-card.linha').evaluateAll((cs) =>
                cs
                  .filter((c) => c.getBoundingClientRect().height > 0)
                  .flatMap((c) => {
                    const r = c.getBoundingClientRect();
                    const meio = (e) => (e ? (e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2 : null);
                    const [pe, quem] = [c.querySelector(':scope > .prod-pe'), c.querySelector(':scope > .prod-quem')];
                    // (os designers e o redator juntos: o meio do par, do topo de um ao pé do outro)
                    const pessoas = pe && quem ? (pe.getBoundingClientRect().top + quem.getBoundingClientRect().bottom) / 2 : meio(pe ?? quem);
                    const centro = (r.top + r.bottom) / 2;
                    const fora = [['pessoas', pessoas], ['status', meio(c.querySelector(':scope > .prod-status'))], ['artes', meio(c.querySelector(':scope > .prod-linha'))]].filter(([, m]) => m !== null && Math.abs(m - centro) > 4);
                    return fora.length ? [`${c.querySelector('.prod-claquete-texto')?.textContent}: ${fora.map(([n, m]) => `${n} ${Math.round(m - centro)}`).join(', ')}`] : [];
                  }),
              );
              assert.deepEqual(desalinhadas, [], 'tudo pelo meio da linha');
              // os títulos sobre as colunas: o das pessoas começa onde começam os designers
              const [tPessoas, designers] = await Promise.all([titulos.locator('.pa-titulo').nth(1).boundingBox(), p.locator('.prod-grupo:not([data-recolhido]) .prod-card.linha > .prod-pe').first().boundingBox()]);
              assert.ok(Math.abs(tPessoas.x - designers.x) <= 2, `o título "designer · redator" sobre os designers (${tPessoas.x} × ${designers.x})`);
            }
          });
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  await estilo('classico');
  await visao('kanban', 'praca');
  db.prepare("DELETE FROM producoes WHERE id = 'e2e-vt-350'").run();
  if (falhas.length) throw new Error(`#350:\n${falhas.join('\n')}`);
  console.log('ok: #350, a carga na cabeça do Kanban, os títulos e o meio da Lista, o nome longo numa linha (5 estilos), os Filmes e os VTs com o designer');
}

/**
 * #402, as Produções na C3 (o protótipo do #398, "cores fortes"): a Produzindo 1,5 vez mais larga e a Entregue com a
 * largura da Entrada; a Entrada clara e a Produzindo e a Entregue tingidas a 24%, com todo texto a 4,5:1 ou mais (medido
 * na tela, nos dois temas e nas três larguras); o card com a claquete em 15 px, as etiquetas no topo, o redator com a
 * folha e a lista das artes com até 5 e o "+N" (que abre sem abrir o card); as bolinhas dos designers, que se afastam no
 * hover, e com 4 ou mais, 2 e o "+N"; o Entregue numa linha. O "+" pega (Entrada → Produzindo) e junta (em Produzindo),
 * os dois com desfazer, e o Trello de mentira recebe o membro e a saída dele. No computador e no tablet, sem as setas (o
 * arrasto e ← e →, com o foco acompanhando o card); no celular, as setas. As praças recolhidas do mesmo tamanho, a sigla
 * com reticências e o nome no title. Nada vaza, sem unha nem check verde. Com CAPTURAS_402=pasta, as capturas
 * (designer e editor, computador, tablet e celular, claro e escuro). E a seção "Em aprovação" no topo da Produzindo: o
 * rótulo de grupo com a Conta, só com card nela, os cards em aprovação embaixo dele e os outros depois, com as divisórias
 * por dia; soltar um card da Entrada nela leva o card a Produzindo sem mudar o status (nas três larguras).
 */
async function aC3(navegador, url, db, api, chamadasAoTrello) {
  const PASTA = process.env.CAPTURAS_402 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  // o palco: as Produções do começo, com a Novela (Produzindo, dois designers, 8 artes, 2 feitas, uma etiqueta), um card
  // da Lia em Produzindo (sem card), um na Entrada do G5 e um entregue com quatro designers
  const guardadas = db.prepare('SELECT * FROM producoes').all();
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Jogo Antigo', 'Filme da Tarde'];
  const arquivar = db.prepare('UPDATE producoes SET arquivada = 1 WHERE id = ?');
  for (const l of guardadas) if (!l.arquivada && !DO_COMECO.some((c) => l.claquete.startsWith(c))) arquivar.run(l.id);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  const OITO = ['HOJE', 'AMANHÃ', 'CAPÍTULO FINAL', 'LOGO APÓS O JORNAL', 'SEXTA 22H', 'AO VIVO DO TEATRO', 'ESPECIAL DE FIM DE ANO', 'NO APP E NA TV'];
  // (as artes que os passos de antes incluíram, apagaram ou renomearam saem: a lista é só a do palco)
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ?, artes = ?, artes_marcadas = ?, etiquetas_trello = ?, artes_novas = '[]', artes_apagadas = '[]', artes_renomeadas = '{}' WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']), JSON.stringify(OITO), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['AGUARDANDO MATERIAL']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, card_id, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c3-seu', `Rádio Aberta ${dm(2)}`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['AO VIVO', 'DOMINGO 16H', 'SÓ AQUI']), JSON.stringify(['AO VIVO']), null, ha(1), null, null, agoraIso, agoraIso);
  // a seção "Em aprovação" (#402): o card com todas as artes feitas leva a etiqueta automática
  inserir.run('c3-aprovacao', `Show Final ${dm(3)}`, 'G5', 'produzindo', JSON.stringify(['Dora Lima']), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['HOJE', 'AMANHÃ']), card(9), ha(2), null, null, agoraIso, agoraIso);
  inserir.run('c3-entrada', `Viagem Sonora ${dm(3)}`, 'G5', 'entrada', '[]', JSON.stringify(['HOJE 23H', 'AMANHÃ 23H']), '[]', null, ha(0), null, null, agoraIso, agoraIso);
  inserir.run('c3-muitos', `Cozinha Nova ${dm(-1)}`, 'G5', 'entregue', JSON.stringify(['Dora Lima', 'Enzo Prado', 'Caio Prates', 'Lia Moraes']), JSON.stringify(['NOVO HORÁRIO']), JSON.stringify(['NOVO HORÁRIO']), null, ha(3), ha(0), null, agoraIso, agoraIso);
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'producoes.tamanhos': { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' }, 'producoes.tamanhosPorPraca': {}, 'tema.estilo': 'classico' };
  for (const email of [LIA, EDU]) assert.equal((await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(limpo) })).status, 200, 'as preferências limpas');

  /** Todo texto do quadro contra o fundo de verdade atrás dele (a tela fotografada sem as letras; o fundo é a mediana da
      caixa): devolve o que fica abaixo de 4,5:1. */
  const contrasteDoQuadro = async (p) => {
    const pecas = await p.evaluate(() => {
      const fora = [];
      for (const e of document.querySelectorAll('.prod-blocos *')) {
        // o texto (o que tem letra direto nele), fora o decorativo escondido do leitor de tela (a alça ⠿, um ícone)
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.closest('[aria-hidden="true"]')) continue;
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || cs.visibility === 'hidden') continue;
        let opacidade = 1;
        for (let x = e; x; x = x.parentElement) opacidade *= Number(getComputedStyle(x).opacity);
        if (opacidade < 0.05) continue;
        // só o que está à vista (nada por cima)
        const cima = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!cima || !(e.contains(cima) || cima.contains(e))) continue;
        // a bolinha (redonda, com a vizinha por cima de um lado): o fundo é o do miolo dela
        const miolo = e.classList.contains('cu-bolinha') ? 0.25 : 0;
        const x = Math.max(0, r.x + r.width * miolo);
        const y = Math.max(0, r.y + r.height * miolo);
        fora.push({ nome: `${e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`, cor: cs.color, opacidade, caixa: { x, y, w: Math.min(r.width * (1 - 2 * miolo), innerWidth - x), h: Math.min(r.height * (1 - 2 * miolo), innerHeight - y) } });
      }
      return fora;
    });
    const sem = await p.addStyleTag({ content: '.prod-blocos, .prod-blocos * { color: transparent !important; -webkit-text-fill-color: transparent !important; } .prod-blocos svg, .riscado-mao svg, .camada-riscos { opacity: 0 !important; } .prod-blocos *, .prod-blocos *::before, .prod-blocos *::after { transition: none !important; animation: none !important; }' });
    await p.waitForTimeout(80);
    const imagem = (await p.screenshot()).toString('base64');
    await sem.evaluate((e) => e.remove());
    return p.evaluate(
      async ({ imagem, pecas }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${imagem}`;
        await img.decode();
        const k = img.width / innerWidth;
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const luz = ([r, gg, b]) => [r, gg, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const contraste = (a, b) => {
          const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const ruins = [];
        for (const pc of pecas) {
          const { data } = g.getImageData(Math.round(pc.caixa.x * k), Math.round(pc.caixa.y * k), Math.max(1, Math.round(pc.caixa.w * k)), Math.max(1, Math.round(pc.caixa.h * k)));
          const canais = [[], [], []];
          for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) canais[j].push(data[i + j]);
          const fundo = canais.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
          const [r, gg, b, a = 1] = pc.cor.match(/[\d.]+/g).map(Number);
          const alfa = a * pc.opacidade;
          const tinta = [r, gg, b].map((v, i) => v * alfa + fundo[i] * (1 - alfa));
          const n = contraste(tinta, fundo);
          if (n < 4.5) ruins.push(`${pc.nome}: ${n.toFixed(2)}:1 (${pc.cor} sobre rgb(${fundo.join(' ')}))`);
        }
        return ruins;
      },
      { imagem, pecas },
    );
  };
  /** Nada vaza do card, nada de unha, nada de check verde. (#412: o que passa dentro do título de uma linha é cortado
      por ele, com as reticências: não vaza, e o título mesmo é medido) */
  const arrumado = async (p, onde) => {
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], `${onde}: nada vaza do card`);
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], `${onde}: nada de unha`);
    assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de check verde`);
    await semRolagemDeLado(p, onde);
  };
  const larguras = (p, praca) => p.locator(`.prod-bloco[data-praca="${praca}"] .prod-coluna`).evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.getBoundingClientRect().width])));
  const lia = (c) => c.designers.includes('Lia Moraes');
  /** A Produzindo do G5: o rótulo "Em aprovação" com a Conta primeiro, o card em aprovação embaixo, depois os dias. */
  const aSecao = async (p, onde) => {
    const itens = () => coluna(p, 'G5', 'produzindo').locator('.prod-cards > .vaga-y:not(.saindo) > .vaga-dentro > *').evaluateAll((es) => es.map((e) => (e.classList.contains('prod-secao') ? `seção ${e.querySelector('.prod-dia-botao > span').textContent}${e.querySelector('.prod-conta') ? ` ${e.querySelector('.prod-conta').textContent}` : ''}` : e.classList.contains('prod-dia') ? 'dia' : e.querySelector('.prod-claquete').textContent.slice(0, 10))));
    assert.deepEqual((await itens()).slice(0, 3), ['seção Em aprovação', 'Show Final', 'dia'], `${onde}: a seção "Em aprovação" no topo da Produzindo (${await itens()})`);
    // #408: a seção recolhe como os dias (a mesma peça), com a contagem à vista quando recolhida, e abre de novo
    const botao = coluna(p, 'G5', 'produzindo').locator('.prod-secao .prod-dia-botao');
    await botao.click();
    await p.waitForFunction(() => !document.querySelector('.prod-bloco[data-praca="G5"] [data-coluna="produzindo"] .vaga-y.saindo'));
    assert.deepEqual((await itens()).slice(0, 2), ['seção Em aprovação 1', 'dia'], `${onde}: recolhida, a conta e nenhum card da seção (${await itens()})`);
    assert.equal(await botao.getAttribute('aria-expanded'), 'false');
    await botao.click();
    await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Show Final' }).waitFor();
    assert.deepEqual((await itens()).slice(0, 2), ['seção Em aprovação', 'Show Final'], `${onde}: aberta de novo`);
    await quieta(p);
    assert.equal(await coluna(p, 'SP', 'produzindo').locator('.prod-secao').count(), 0, `${onde}: sem card em aprovação, sem a seção`);
  };
  const doServidor = async (claquete) => {
    const t = await (await fetch(`${api}/producoes/por-praca`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    return t.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete.startsWith(claquete));
  };
  try {
    for (const tema of ['light', 'dark']) {
      // ---------- o computador ----------
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      await aSecao(p, `computador ${tema}`);
      const l = await larguras(p, 'G5');
      // #412: a Entregue começa compacta (mais estreita, com o card de uma linha). #454: as larguras fixas de cada tamanho (a
      // Produzindo no completo, 340 px; a Entrada no médio, 260 px; a Entregue no compacto, 170 px), não mais em frações
      assert.deepEqual(Object.fromEntries(Object.entries(l).map(([k, w]) => [k, Math.round(w)])), { entrada: 260, produzindo: 340, entregue: 170 }, `a Produzindo no completo, a Entrada no médio e a Entregue compacta, mais estreita (${JSON.stringify(l)})`);
      assert.deepEqual(await contrasteDoQuadro(p), [], `computador ${tema}: todo texto a 4,5:1 ou mais`);
      const novela = cardDe(p, 'Novela Sinfonia');
      assert.equal(await novela.locator('.prod-claquete').evaluate((e) => getComputedStyle(e).fontSize), '15px', 'a claquete em 15 px');
      assert.ok(await novela.evaluate((c) => !!(c.querySelector('.prod-etiquetas-topo').compareDocumentPosition(c.querySelector('.prod-claquete')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'as etiquetas no topo, antes da claquete');
      // as artes: 5 e o "+3 artes", que abre sem abrir o card
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 5, 'até 5 artes à vista');
      assert.equal(await novela.locator('.prod-lista-artes li.feita .riscado-mao').count(), 2, 'as feitas riscadas à mão');
      await novela.getByRole('button', { name: '+3 artes' }).click();
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 8, 'o "+3 artes" abre a lista toda');
      assert.equal(await p.locator('[role="dialog"]').count(), 0, 'o "+N" não abre o card');
      await novela.getByRole('button', { name: 'menos' }).click();
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 5, 'e "menos" fecha');
      // as bolinhas: as iniciais na cor de cada um, sobrepostas, que se afastam no hover; com 4, 2 e o "+2"
      const passo = () => novela.locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs[1].getBoundingClientRect().left - bs[0].getBoundingClientRect().right);
      const juntas = await passo();
      await novela.locator('.prod-bolinhas').hover();
      await assentou(p);
      const afastadas = await passo();
      assert.ok(juntas < 0 && afastadas > 0, `as bolinhas sobrepostas e, no hover, afastadas (${juntas} → ${afastadas})`);
      assert.deepEqual(await textos(novela.locator('.prod-bolinhas .cu-bolinha')), ['DL', 'EP'], 'as iniciais dos dois');
      assert.deepEqual(await textos(cardDe(p, 'Cozinha Nova').locator('.prod-bolinhas .cu-bolinha')), ['DL', 'EP', '+2'], 'com 4 designers, 2 bolinhas e o "+2"');
      // o Entregue numa linha, com a atração embaixo da claquete
      const uma = await cardDe(p, 'Cozinha Nova').evaluate((c) => ({ uma: c.classList.contains('uma'), aoLado: c.querySelector('.prod-bolinhas').getBoundingClientRect().right <= c.querySelector('.prod-uma-texto').getBoundingClientRect().left, atracaoEmbaixo: c.querySelector('.prod-atracao').getBoundingClientRect().top >= c.querySelector('.prod-claquete').getBoundingClientRect().bottom - 1 }));
      assert.ok(uma.uma && uma.aoLado && uma.atracaoEmbaixo, `o Entregue numa linha: as bolinhas ao lado do texto, a atração embaixo (${JSON.stringify(uma)})`);
      // o redator com a folha (sem o lápis)
      const folha = await cardDe(p, 'Festa na Praça').locator('.prod-redator svg path').first().getAttribute('d');
      assert.ok(folha.startsWith('M7 2.5h10'), `o redator com a folha (${folha})`);
      // sem as setas no computador; o "+" em todos os cards da Entrada e de Produzindo que não são da Lia
      assert.equal(await p.locator('.prod-blocos .prod-mudar').count(), 0, 'no computador, sem as setas nem o "Produzir"');
      assert.equal(await cardDe(p, 'Rádio Aberta').locator('.prod-pegar').count(), 0, 'no card da Lia, sem o "+"');
      assert.equal(await cardDe(p, 'Cozinha Nova').locator('.prod-pegar').count(), 0, 'no Entregue, sem o "+"');
      assert.equal(await novela.locator('.prod-pegar').count(), 1, 'em Produzindo, o "+"');
      // as praças recolhidas, do mesmo tamanho, com a sigla em reticências e o nome no title
      const pilha = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => ({ altura: Math.round(b.getBoundingClientRect().height), corte: getComputedStyle(b.querySelector('.prod-sigla')).textOverflow, title: b.querySelector('h2').dataset.dica })));
      assert.ok(pilha.length >= 2 && new Set(pilha.map((x) => x.altura)).size === 1 && pilha.every((x) => x.corte === 'ellipsis' && x.title), `as recolhidas do mesmo tamanho, a sigla com reticências e o nome no title (${JSON.stringify(pilha)})`);
      await arrumado(p, `computador ${tema}`);
      await novela.locator('.prod-claquete').hover();
      await foto(p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-designer`);
      assert.deepEqual(erros, [], 'sem erros na página');
      await ctx.close();
      // ---------- o editor (a mesma tela, sem o "+" e sem arrastar) ----------
      const editor = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { email: EDU });
      await cardDe(editor.p, 'Novela Sinfonia').waitFor();
      assert.equal(await editor.p.locator('.prod-pegar').count(), 0, 'o editor não tem o "+"');
      await foto(editor.p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-editor`);
      await editor.ctx.close();
      // ---------- o tablet: sem as setas ----------
      const tablet = await abrir(navegador, url, { viewport: { width: 820, height: 1180 }, colorScheme: tema, hasTouch: true });
      await cardDe(tablet.p, 'Novela Sinfonia').waitFor();
      await quieta(tablet.p);
      assert.equal(await tablet.p.locator('.prod-blocos .prod-mudar').count(), 0, 'no tablet, sem as setas');
      await aSecao(tablet.p, `tablet ${tema}`);
      assert.deepEqual(await contrasteDoQuadro(tablet.p), [], `tablet ${tema}: todo texto a 4,5:1 ou mais`);
      await arrumado(tablet.p, `tablet ${tema}`);
      await foto(tablet.p, `tablet-${tema === 'light' ? 'claro' : 'escuro'}-designer`);
      await tablet.ctx.close();
      // ---------- o celular: as setas continuam, e o "+" no tamanho do dedo ----------
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema }, '#/designer/producoes', { email });
        await cardDe(cel.p, 'Novela Sinfonia').waitFor();
        await quieta(cel.p);
        if (funcao === 'designer') {
          await aSecao(cel.p, `celular ${tema}`);
          assert.ok((await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-mudar.seta').count()) === 2, 'no celular, as setas em Produzindo');
          const dedo = await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-pegar').evaluate((b) => b.getBoundingClientRect().height);
          assert.ok(dedo >= DEDO, `o "+" no tamanho do dedo (${dedo})`);
          assert.equal(await cardDe(cel.p, 'Viagem Sonora').locator('.prod-mudar').count(), 0, 'na Entrada, o "+" no lugar do "Produzir"');
          assert.deepEqual(await contrasteDoQuadro(cel.p), [], `celular ${tema}: todo texto a 4,5:1 ou mais`);
          await arrumado(cel.p, `celular ${tema}`);
        }
        // a captura começa na Produzindo do G5, com a seção "Em aprovação" em cima
        await coluna(cel.p, 'G5', 'produzindo').locator('h3').evaluate((h) => h.scrollIntoView({ block: 'start' }));
        await foto(cel.p, `celular-${tema === 'light' ? 'claro' : 'escuro'}-${funcao}`);
        await cel.ctx.close();
      }
    }

    // ---------- o "+": pegar e juntar, com desfazer, no Trello de mentira ----------
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await cardDe(p, 'Festa na Praça').waitFor();
    await abrirAsPracas(p, ['SP', 'G5']);
    let antes = chamadasAoTrello.length;
    await cardDe(p, 'Festa na Praça').getByRole('button', { name: /^Pegar Festa na Praça/ }).click();
    await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
    await p.locator('.desfazer', { hasText: 'Festa na Praça' }).waitFor();
    assert.ok(lia(await doServidor('Festa na Praça')), 'o "+" na Entrada: a Lia é designer');
    assert.equal((await doServidor('Festa na Praça')).etapa, 'produzindo', 'e o card foi para Produzindo');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(2)) && /idMembers/.test(c) && c.startsWith('POST')), `no Trello, a Lia entra no card (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'SP', 'entrada').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('.prod-card [aria-busy], .prod-pegar:disabled'));
    assert.equal((await doServidor('Festa na Praça')).etapa, 'entrada', 'desfeito, o card volta para a Entrada');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(2)) && c.startsWith('DELETE')), `e a Lia sai do card no Trello (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await cardDe(p, 'Novela Sinfonia').getByRole('button', { name: /^Entrar junto em Novela Sinfonia/ }).click();
    await p.locator('.desfazer', { hasText: 'Você entrou em' }).waitFor();
    assert.deepEqual((await doServidor('Novela Sinfonia')).designers, ['Dora Lima', 'Enzo Prado', 'Lia Moraes'], 'o "+" em Produzindo: a Lia entra junto');
    assert.equal(await cardDe(p, 'Novela Sinfonia').locator('.prod-bolinhas .cu-bolinha').count(), 3, 'e a bolinha dela aparece');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && /idMembers/.test(c) && c.startsWith('POST')), `no Trello, a Lia vira membro do card (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForFunction(() => document.querySelectorAll('.prod-card[data-etapa="produzindo"] .prod-bolinhas').length && [...document.querySelectorAll('.prod-card')].find((c) => c.textContent.includes('Novela Sinfonia')).querySelectorAll('.prod-bolinhas .cu-bolinha').length === 2);
    // #411: as bolinhas mudam na hora; o servidor, quando o card deixa de estar a caminho (os 300 ms de antes nem
    // sempre bastavam com a máquina carregada)
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual((await doServidor('Novela Sinfonia')).designers, ['Dora Lima', 'Enzo Prado'], 'desfeito, a Lia sai');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && c.startsWith('DELETE')), `e sai do card no Trello (${chamadasAoTrello.slice(antes)})`);

    // ---------- soltar na seção "Em aprovação": o card vai para Produzindo, sem mudar o status ----------
    await arrastar(p, cardDe(p, 'Viagem Sonora'), coluna(p, 'G5', 'produzindo').locator('.prod-secao'));
    await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    const viagemNoServidor = await doServidor('Viagem Sonora');
    assert.ok(viagemNoServidor.etapa === 'produzindo' && !(viagemNoServidor.etiquetas ?? []).some((e) => /aprova/i.test(e.nome)), `soltar na seção não põe o card em aprovação (${JSON.stringify(viagemNoServidor.etiquetas)})`);
    assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Show Final' }).count(), 1, 'a seção continua com o card que já estava');
    await p.locator('.desfazer', { hasText: 'Viagem Sonora' }).getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);

    // ---------- ← e → com o card em foco: muda de coluna, com o foco acompanhando ----------
    const viagem = cardDe(p, 'Viagem Sonora');
    await viagem.focus();
    const emFoco = () => p.evaluate(() => { const c = document.activeElement.closest('.prod-card'); return c && `${c.closest('.prod-coluna').dataset.coluna}:${c.querySelector('.prod-claquete').textContent.slice(0, 13)}`; });
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'produzindo');
    assert.equal(await emFoco(), 'produzindo:Viagem Sonora', '→ leva para Produzindo, com o foco');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'entregue');
    assert.equal(await emFoco(), 'entregue:Viagem Sonora', '→ de novo, para Entregue');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowLeft');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'entrada');
    assert.equal(await emFoco(), 'entrada:Viagem Sonora', '← do Entregue volta para a Entrada');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.equal((await doServidor('Viagem Sonora')).etapa, 'entrada', 'no servidor também');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    console.log('ok: a C3 (#402): as colunas proporcionais e tingidas, o contraste, o card maior, as artes com limite, as bolinhas, o "+" (pegar e juntar, com desfazer, no Trello), sem as setas no computador e no tablet, ← e →, as recolhidas do mesmo tamanho');
  } finally {
    // o palco volta como estava
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c3-%'").run();
    const voltar = db.prepare('UPDATE producoes SET etapa = ?, designers = ?, artes = ?, artes_marcadas = ?, etiquetas_trello = ?, artes_novas = ?, artes_apagadas = ?, artes_renomeadas = ?, entrega_em = ?, arquivada = ? WHERE id = ?');
    for (const l of guardadas) voltar.run(l.etapa, l.designers, l.artes, l.artes_marcadas, l.etiquetas_trello, l.artes_novas, l.artes_apagadas, l.artes_renomeadas, l.entrega_em, l.arquivada, l.id);
  }
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['asProducoesDo350', (c) => asProducoesDo350(c.navegador, c.url, c.db, c.api)],
  ['aC3', (c) => aC3(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello)],
];

module.exports = { passos, funcoes: { asProducoesDo350, aC3 } };
