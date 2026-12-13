// O nome longo (#350) e o que continua da C3 (#402), no quadro (#520).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, EDU, INDO, LIA, abrir, arrastar, assentou, card, cardDe, coluna, conjuntoDaPraca, devices, dm, ha, passamDaBorda, quieta, semRolagemDeLado, textos } = require('./comum.cjs');
const { esquemasDaRodada, variantes, esquemaDe, ESTILOS } = require('../variantes.cjs');

/**
 * #350 no quadro (#520): o designer de nome longo não vaza nem empurra a tela, nos 5 estilos, claro e escuro, no
 * computador e no celular (a conferência roda o Clássico no claro, nos dois aparelhos; o visual, tudo); o nome inteiro fica na dica da bolinha; o filme e o VT, com o designer, nas colunas deles. (A
 * carga na cabeça do bloco, os títulos da Lista e o agrupamento por designer saíram com o quadro.) Com CAPTURAS_350=pasta,
 * as capturas (com ANTES=1, as do código de antes, sem conferir).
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
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  const estilo = (e) => preferir({ 'tema.estilo': e });
  // o nome longo no celular é conferência: os dois aparelhos ficam nos dois modos; os estilos e o escuro, só no visual
  for (const { estilo: e, aparelho: tela, tema: nomeDoTema } of variantes({ temas: ['claro', 'escuro'], aparelhos: TELAS.map(([t]) => t), estilos: ESTILOS, sempre: { aparelhos: TELAS.map(([t]) => t) } })) {
        const opcoes = TELAS.find(([t]) => t === tela)[1];
        const tema = esquemaDe(nomeDoTema);
        const nome = `${e}-${tela}-${nomeDoTema}`;
        assert.equal((await estilo(e)).status, 200);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 });
        p.setDefaultTimeout(15_000);
        await cardDe(p, 'Festa na Praça').waitFor();
        await quieta(p);
        await foto(p, `quadro-${nome}`);
        await conferir(`${nome}, o quadro`, async () => {
          const festa = cardDe(p, 'Festa na Praça');
          assert.equal(await festa.locator('.prod-bolinhas .cu-bolinha').count(), 1, 'a bolinha do nome longo');
          assert.match(await festa.locator('.prod-bolinhas .cu-bolinha').first().evaluate((b) => b.dataset.dica ?? b.getAttribute('aria-label') ?? ''), new RegExp(LONGO), 'o nome inteiro na dica da bolinha');
          assert.deepEqual(await passamDaBorda(p), [], 'nada passa da borda do card');
          assert.equal(await coluna(p, 'VTS', 'produzindo').locator('.prod-card', { hasText: 'VT Upfront Enzo' }).count(), 1, 'o VT na Produzindo dos VTs');
          assert.equal(await p.locator('.quadro-conjunto[data-conjunto="promeiro:filmes"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1, 'o filme na coluna dos Filmes');
          await semRolagemDeLado(p, nome);
        });
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  await estilo('classico');
  db.prepare("DELETE FROM producoes WHERE id = 'e2e-vt-350'").run();
  if (falhas.length) throw new Error(`#350:\n${falhas.join('\n')}`);
  console.log('ok: #350 no quadro: o designer de nome longo sem vazar (5 estilos, claro e escuro, computador e celular), o nome na dica da bolinha, o filme e o VT nas colunas deles');
}

/**
 * #402 no quadro (#520), o que continua da C3: todo texto do quadro a 4,5:1 ou mais (medido na tela, nos dois temas e nas
 * três larguras); as pílulas do status antes da claquete; a barra das artes ("2/8"), que abre a lista toda sem abrir o
 * card, com as feitas riscadas; as bolinhas dos designers, sobrepostas e afastadas no hover, e com 4 ou mais, 2 e o
 * "+N"; nenhuma seta no card (o arrasto, o segurar e ← e →); o "+" só onde a pessoa pode pegar ou juntar, no tamanho do
 * dedo no celular, e nunca para o editor. O "+" pega (Entrada → Produzindo) e junta (em Produzindo), os dois com
 * desfazer, e o Trello de mentira recebe o membro e a saída dele. A seção "Em aprovação" virou o subgrupo do status:
 * a etiqueta é um subgrupo da Produzindo, e soltar um card da Entrada na Produzindo não muda o status. ← e → com o card
 * em foco mudam a etapa, com o foco acompanhando. Nada vaza, sem unha nem check verde. Com CAPTURAS_402=pasta, as
 * capturas (designer e editor, computador, tablet e celular, claro e escuro).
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
  // a ALTA com o chip do prazo no rodapé (o chip sobre o fundo da prioridade)
  db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Festa na Praça%'").run(new Date(Date.now() + 3 * 86400000).toISOString());
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, card_id, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c3-seu', `Rádio Aberta ${dm(2)}`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['AO VIVO', 'DOMINGO 16H', 'SÓ AQUI']), JSON.stringify(['AO VIVO']), null, ha(1), null, null, agoraIso, agoraIso);
  // "Em aprovação" (#402): o card com todas as artes feitas leva a etiqueta automática
  inserir.run('c3-aprovacao', `Show Final ${dm(3)}`, 'G5', 'produzindo', JSON.stringify(['Dora Lima']), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['HOJE', 'AMANHÃ']), card(9), ha(2), null, null, agoraIso, agoraIso);
  inserir.run('c3-entrada', `Viagem Sonora ${dm(3)}`, 'G5', 'entrada', '[]', JSON.stringify(['HOJE 23H', 'AMANHÃ 23H']), '[]', null, ha(0), null, null, agoraIso, agoraIso);
  inserir.run('c3-muitos', `Cozinha Nova ${dm(-1)}`, 'G5', 'entregue', JSON.stringify(['Dora Lima', 'Enzo Prado', 'Caio Prates', 'Lia Moraes']), JSON.stringify(['NOVO HORÁRIO']), JSON.stringify(['NOVO HORÁRIO']), null, ha(3), ha(0), null, agoraIso, agoraIso);
  const limpo = { 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  for (const email of [LIA, EDU]) assert.equal((await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(limpo) })).status, 200, 'as preferências limpas');
  /** O quadro com o subgrupo pedido (o de fábrica é o do dia). */
  const comSubgrupo = (email, subgrupo) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.quadro': { subgrupo, ordem: {}, semSeparar: [] } }) });

  /** Todo texto do quadro contra o fundo de verdade atrás dele (a tela fotografada sem as letras; o fundo é a mediana da
      caixa): devolve o que fica abaixo de 4,5:1. */
  const contrasteDoQuadro = async (p) => {
    const pecas = await p.evaluate(() => {
      const fora = [];
      for (const e of document.querySelectorAll('.quadro-grade *')) {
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
    const sem = await p.addStyleTag({ content: '.quadro-grade, .quadro-grade * { color: transparent !important; -webkit-text-fill-color: transparent !important; } .quadro-grade svg, .riscado-mao svg, .camada-riscos { opacity: 0 !important; } .quadro-grade *, .quadro-grade *::before, .quadro-grade *::after { transition: none !important; animation: none !important; }' });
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
  /** Nada vaza do card, nada de unha, nada de check verde, nada rola para o lado. */
  const arrumado = async (p, onde) => {
    assert.deepEqual(await passamDaBorda(p), [], `${onde}: nada vaza do card`);
    const unhas = await p.locator('.quadro-grade').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], `${onde}: nada de unha`);
    await semCheckVerde(p, `${onde}`);
    await semRolagemDeLado(p, onde);
  };
  const lia = (c) => c.designers.includes('Lia Moraes');
  const doServidor = async (claquete) => {
    const t = await (await fetch(`${api}/producoes/por-praca`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    return t.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete.startsWith(claquete));
  };
  /** O card dentro da coluna (a Entregue recolhida abre antes). */
  const abrirAEntregue = async (p, praca) => {
    const col = coluna(p, praca, 'entregue');
    if ((await col.getAttribute('data-recolhida')) === 'true') await col.locator('.quadro-coluna-nome').click();
    await p.waitForFunction((s) => document.querySelector(s)?.dataset.recolhida === undefined, `.quadro-coluna[data-alvo="${conjuntoDaPraca(praca)}/entregue"]`);
    await assentou(p);
  };
  try {
    for (const tema of esquemasDaRodada()) {
      const t = tema === 'light' ? 'claro' : 'escuro';
      // ---------- o computador ----------
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await abrirAEntregue(p, 'G5');
      await quieta(p);
      assert.deepEqual(await contrasteDoQuadro(p), [], `computador ${tema}: todo texto a 4,5:1 ou mais`);
      // o chip do prazo no card de prioridade: o fundo da prioridade não engole o chip (o texto dele já está no 4,5:1 acima)
      const chip = await cardDe(p, 'Festa na Praça').evaluate((card) => {
        const rgb = (cor) => {
          const n = cor.match(/[\d.]+/g).map(Number);
          return cor.startsWith('color(') ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3);
        };
        const luz = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const el = card.querySelector('.prod-leve-prazo');
        if (!el) return null;
        const [x, y] = [luz(rgb(getComputedStyle(el).backgroundColor)), luz(rgb(getComputedStyle(card).backgroundColor))].sort((a, b) => b - a);
        return { alta: card.classList.contains('alta'), contraste: (x + 0.05) / (y + 0.05) };
      });
      assert.ok(chip?.alta, `computador ${tema}: o card de prioridade com o chip do prazo`);
      assert.ok(chip.contraste >= 1.1, `computador ${tema}: o chip do prazo à vista no fundo da prioridade (${chip.contraste.toFixed(2)}:1)`);
      const novela = cardDe(p, 'Novela Sinfonia');
      assert.ok(await novela.evaluate((c) => !!(c.querySelector('.prod-leve-pilulas').compareDocumentPosition(c.querySelector('.prod-claquete')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'as pílulas do status antes da claquete');
      // as artes: a barra "2/8" abre a lista, sem abrir o card: a lista numerada do protótipo (#519), com todas as artes e
      // as feitas riscadas
      assert.equal((await novela.locator('.barra-das-artes-conta').textContent()).trim(), '2 de 8', 'a barra das artes');
      await novela.locator('.barra-das-artes-botao').click();
      await assentou(p);
      assert.equal(await novela.locator('.prod-leve-artes li.pa-arte').count(), 8, 'todas as artes à vista');
      assert.equal(await novela.locator('.prod-leve-artes li.marcada .riscado-mao').count(), 2, 'as feitas riscadas à mão');
      assert.equal(await novela.locator('.prod-mais-artes').count(), 0, 'sem o "+N artes"');
      assert.equal(await p.locator('[role="dialog"]').count(), 0, 'a barra não abre o card');
      await novela.locator('.barra-das-artes-botao').click();
      await assentou(p);
      // as bolinhas: as iniciais na cor de cada um, sobrepostas, que se afastam no hover; com 4, 2 e o "+2"
      const passo = () => novela.locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs[1].getBoundingClientRect().left - bs[0].getBoundingClientRect().right);
      const juntas = await passo();
      await novela.locator('.prod-bolinhas').hover();
      await assentou(p);
      const afastadas = await passo();
      assert.ok(juntas < 0 && afastadas > 0, `as bolinhas sobrepostas e, no hover, afastadas (${juntas} → ${afastadas})`);
      assert.deepEqual(await textos(novela.locator('.prod-bolinhas .cu-bolinha')), ['DL', 'EP'], 'as iniciais dos dois');
      // (a da Lia, você, vem primeiro: a bolinha de sair)
      assert.equal(await cardDe(p, 'Cozinha Nova').locator('.prod-bolinhas .cu-bolinha').count(), 3, 'com 4 designers, 2 bolinhas e o "+2"');
      assert.equal((await cardDe(p, 'Cozinha Nova').locator('.prod-bolinha-resto').textContent()).trim(), '+2');
      // nenhuma seta no card; o "+" em todos os cards da Entrada e de Produzindo que não são da Lia
      assert.equal(await p.locator('.quadro-grade .prod-mudar').count(), 0, 'no card leve, sem as setas nem o "Produzir"');
      assert.equal(await cardDe(p, 'Rádio Aberta').locator('.prod-pegar').count(), 0, 'no card da Lia, sem o "+"');
      assert.equal(await cardDe(p, 'Cozinha Nova').locator('.prod-pegar').count(), 0, 'no Entregue, sem o "+"');
      assert.equal(await novela.locator('.prod-pegar').count(), 1, 'em Produzindo, o "+"');
      assert.equal(await cardDe(p, 'Viagem Sonora').locator('.prod-pegar').count(), 1, 'na Entrada, o "+"');
      await arrumado(p, `computador ${tema}`);
      await novela.locator('.prod-claquete').hover();
      await foto(p, `computador-${t}-designer`);
      assert.deepEqual(erros, [], 'sem erros na página');
      await ctx.close();
      // ---------- o editor (a mesma tela, sem o "+") ----------
      const editor = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { email: EDU });
      await cardDe(editor.p, 'Novela Sinfonia').waitFor();
      assert.equal(await editor.p.locator('.prod-pegar').count(), 0, 'o editor não tem o "+"');
      await foto(editor.p, `computador-${t}-editor`);
      await editor.ctx.close();
      // ---------- o tablet ----------
      const tablet = await abrir(navegador, url, { viewport: { width: 820, height: 1180 }, colorScheme: tema, hasTouch: true });
      await cardDe(tablet.p, 'Novela Sinfonia').waitFor();
      await quieta(tablet.p);
      assert.equal(await tablet.p.locator('.quadro-grade .prod-mudar').count(), 0, 'no tablet, sem as setas');
      assert.deepEqual(await contrasteDoQuadro(tablet.p), [], `tablet ${tema}: todo texto a 4,5:1 ou mais`);
      await arrumado(tablet.p, `tablet ${tema}`);
      await foto(tablet.p, `tablet-${t}-designer`);
      await tablet.ctx.close();
      // ---------- o celular: o "+" no tamanho do dedo ----------
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema }, '#/designer/producoes', { email });
        await cardDe(cel.p, 'Novela Sinfonia').waitFor();
        await quieta(cel.p);
        if (funcao === 'designer') {
          assert.equal(await cel.p.locator('.quadro-grade .prod-mudar').count(), 0, 'no celular também, sem as setas (o segurar e o card aberto mudam a etapa)');
          const dedo = await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-pegar').evaluate((b) => b.getBoundingClientRect().height);
          assert.ok(dedo >= DEDO, `o "+" no tamanho do dedo (${dedo})`);
          assert.deepEqual(await contrasteDoQuadro(cel.p), [], `celular ${tema}: todo texto a 4,5:1 ou mais`);
          await arrumado(cel.p, `celular ${tema}`);
        }
        await coluna(cel.p, 'G5', 'produzindo').evaluate((h) => h.scrollIntoView({ block: 'start' }));
        await foto(cel.p, `celular-${t}-${funcao}`);
        await cel.ctx.close();
      }
    }

    // ---------- "Em aprovação": um subgrupo do status na Produzindo ----------
    assert.equal((await comSubgrupo(LIA, 'status')).status, 200);
    {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes');
      await cardDe(p, 'Show Final').waitFor();
      await quieta(p);
      const subgrupos = await coluna(p, 'G5', 'produzindo').locator('.quadro-subgrupo').evaluateAll((ss) => ss.map((x) => [x.querySelector('.prod-dia-botao')?.textContent.replace(/\s+/g, ' ').trim(), [...x.querySelectorAll('.prod-claquete-texto')].map((t) => t.textContent.trim().split(' ').slice(0, 2).join(' '))]));
      const emAprovacao = subgrupos.find(([nome]) => /em aprova/i.test(nome ?? ''));
      assert.ok(emAprovacao && emAprovacao[1].includes('Show Final'), `o subgrupo "Em aprovação" com o Show Final (${JSON.stringify(subgrupos)})`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    assert.equal((await comSubgrupo(LIA, 'dia')).status, 200);

    // ---------- o "+": pegar e juntar, com desfazer, no Trello de mentira ----------
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await cardDe(p, 'Festa na Praça').waitFor();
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
    assert.equal(await cardDe(p, 'Novela Sinfonia').locator('.prod-sair').count(), 1, 'e a bolinha dela aparece (a de sair)');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && /idMembers/.test(c) && c.startsWith('POST')), `no Trello, a Lia vira membro do card (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForFunction(() => { const c = [...document.querySelectorAll('.prod-card')].find((x) => !x.closest('.saindo') && x.textContent.includes('Novela Sinfonia')); return c && !c.querySelector('.prod-sair'); });
    // #411: as bolinhas mudam na hora; o servidor, quando o card deixa de estar a caminho
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual((await doServidor('Novela Sinfonia')).designers, ['Dora Lima', 'Enzo Prado'], 'desfeito, a Lia sai');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && c.startsWith('DELETE')), `e sai do card no Trello (${chamadasAoTrello.slice(antes)})`);

    // ---------- soltar na Produzindo (onde está o card em aprovação): vai para Produzindo, sem mudar o status ----------
    await arrastar(p, cardDe(p, 'Viagem Sonora'), coluna(p, 'G5', 'produzindo'));
    await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    const viagemNoServidor = await doServidor('Viagem Sonora');
    assert.ok(viagemNoServidor.etapa === 'produzindo' && !(viagemNoServidor.etiquetas ?? []).some((e) => /aprova/i.test(e.nome)), `soltar não põe o card em aprovação (${JSON.stringify(viagemNoServidor.etiquetas)})`);
    await p.locator('.desfazer', { hasText: 'Viagem Sonora' }).getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);

    // ---------- ← e → com o card em foco: muda de coluna, com o foco acompanhando ----------
    await abrirAEntregue(p, 'G5');
    const viagem = cardDe(p, 'Viagem Sonora');
    await viagem.focus();
    const emFoco = () => p.evaluate(() => { const c = document.activeElement?.closest('.prod-card'); return c && `${c.closest('.quadro-coluna').dataset.coluna}:${c.querySelector('.prod-claquete').textContent.slice(0, 13)}`; });
    const focoEm = (k) => p.waitForFunction((k) => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.quadro-coluna')?.dataset.coluna === k, k);
    await p.keyboard.press('ArrowRight');
    await focoEm('produzindo');
    assert.equal(await emFoco(), 'produzindo:Viagem Sonora', '→ leva para Produzindo, com o foco');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowRight');
    await focoEm('entregue');
    assert.equal(await emFoco(), 'entregue:Viagem Sonora', '→ de novo, para Entregue');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowLeft');
    await focoEm('entrada');
    assert.equal(await emFoco(), 'entrada:Viagem Sonora', '← do Entregue volta para a Entrada');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.equal((await doServidor('Viagem Sonora')).etapa, 'entrada', 'no servidor também');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    console.log('ok: a C3 (#402) no quadro: o contraste, as pílulas antes da claquete, a barra das artes, as bolinhas, nenhuma seta, o "+" (pegar e juntar, com desfazer, no Trello), "Em aprovação" no subgrupo do status, ← e →');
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
