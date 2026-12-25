// Ponta a ponta do espaço entre os blocos, na instância de demonstração, rodado à parte do vitest: `npm run e2e:espacos`.
// Em Roteiros, "por estado", cada estado é uma lista própria; na Fila do celular, a pílula ligada não cobre a contagem;
// na pauta publicada, o recado do dia sai no cartão de aviso, com o rótulo em cima do texto. No celular, o copiar do
// card do Editor não afasta o designer do estado, e o campo do ponto de montagem tem a altura do "Guardar". Nas colunas
// da folha, o trecho novo que abre linha fica sem o realce (ele tomaria o lugar do traço entre as linhas).
// NODE_PATH=$(npm root -g) npm run e2e:espacos
const assert = require('node:assert/strict');
const { subirADemonstracao, subirOVite, abrir } = require('./demonstracao.e2e.cjs');

const { chromium } = require('playwright');

const MARINA = 'marina.lobo@exemplo.com';
const TEO = 'teo.arantes@exemplo.com';
const HELENA = 'helena.sarmento@exemplo.com';
const CAIO = 'caio.tavares@exemplo.com';
const PAULA = 'paula.viana@exemplo.com';
const RUI = 'rui.bastos@exemplo.com';
const CELULAR = { viewport: { width: 390, height: 844 } };
/** O celular de dedo: o `pointer: coarse`, que cresce os alvos até 44px. */
const NO_DEDO = { ...CELULAR, hasTouch: true, isMobile: true };

/** `abrir` da demonstração, com folga no tempo para a máquina cheia. */
async function entrar(...a) {
  const tela = await abrir(...a);
  tela.p.setDefaultTimeout(60000);
  return tela;
}

async function osEstadosSeparados(navegador, url, opcoes) {
  const { ctx, p } = await entrar(navegador, url, '#/roteiros', MARINA, opcoes);
  await p.locator('.exibir button[aria-label="por estado"]').click();
  await p.locator('.grupo-estado').nth(1).waitFor();
  const { vaos, fios } = await p.evaluate(() => {
    const grupos = [...document.querySelectorAll('.grupo-estado')];
    const ultima = (g) => [...g.querySelectorAll('.linha-meu')].at(-1);
    return {
      vaos: grupos.slice(1).map((g, i) => g.querySelector('h3').getBoundingClientRect().top - ultima(grupos[i]).getBoundingClientRect().bottom),
      fios: grupos.map((g) => getComputedStyle(ultima(g)).borderBottomWidth),
    };
  });
  assert.ok(vaos.every((v) => v >= 20), `o título de um estado fica longe da lista de cima (${vaos.map(Math.round)})`);
  assert.ok(fios.every((f) => f === '0px'), `a última linha de cada estado não leva fio (${fios})`);
  await ctx.close();
}

async function aContagemInteira(navegador, url) {
  const vao = async (opcoes) => {
    const { ctx, p } = await entrar(navegador, url, '#/designer', TEO, opcoes);
    const pilula = p.locator('.conta-filtro').first();
    await pilula.click();
    const [contagem, caixa] = await Promise.all([p.locator('.fila-total').boundingBox(), pilula.boundingBox()]);
    await ctx.close();
    return Math.round(caixa.x - contagem.x - contagem.width);
  };
  const [noCelular, noComputador] = [await vao(CELULAR), await vao()];
  assert.equal(noCelular, noComputador, 'entre a contagem e a pílula ligada, o mesmo vão no celular e no computador');
}

async function oCopiarNaLinhaDoDesigner(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/', RUI, NO_DEDO);
  const card = p.locator('.prod-card.item:has(> .prod-acoes > .copiar-caminho-icone:only-child)').first();
  await card.waitFor();
  const m = await card.evaluate((c) => {
    const caixa = (s) => c.querySelector(s).getBoundingClientRect();
    const [linha, pe, botao, dele] = [caixa(':scope > .prod-linha'), caixa(':scope > .prod-pe'), caixa('.copiar-caminho-icone'), c.getBoundingClientRect()];
    const letras = [...c.querySelector(':scope > .prod-linha').children].map((e) => e.getBoundingClientRect());
    return {
      vao: pe.top - linha.bottom,
      toque: [botao.width, botao.height],
      centro: botao.top + botao.height / 2 - (pe.top + pe.height / 2),
      dentro: botao.top >= dele.top && botao.bottom <= dele.bottom,
      cobre: letras.some((r) => r.right > botao.left && r.left < botao.right && r.bottom > botao.top && r.top < botao.bottom),
    };
  });
  assert.ok(m.vao <= 5, `o designer fica junto do estado (${m.vao}px)`);
  assert.ok(m.toque[0] >= 44 && m.toque[1] >= 44 && Math.abs(m.centro) <= 1, `o copiar tem 44px de toque, no meio da linha do designer (${m.toque}, ${m.centro})`);
  assert.ok(m.dentro && !m.cobre, 'o toque do copiar não passa do card nem cobre o estado');
  await ctx.close();
}

async function oCampoDaAlturaDoBotao(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/roteiros/demo-arena-total/envio', RUI, CELULAR);
  const campo = p.locator('.ponto-de-montagem-campo');
  await p.locator('.ponto-de-montagem').first().waitFor();
  if (!(await campo.count())) await p.locator('.ponto-de-montagem button').first().click();
  const [entrada, botao] = await Promise.all([campo.locator('input').boundingBox(), campo.locator('button').first().boundingBox()]);
  assert.deepEqual([entrada.y, entrada.height], [botao.y, botao.height], 'o campo e o "Guardar" têm o mesmo topo e a mesma altura');
  assert.ok(botao.height >= 44, `altura de toque no celular (${botao.height})`);
  await ctx.close();
}

async function asColunasSemRealce(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/roteiros/demo-plantao-24', MARINA);
  await p.locator('.folha-escrita:not(.chegando) .ProseMirror').waitFor();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const ed = document.querySelector('.folha-escrita .ProseMirror').editor;
    const modelo = ed.state.doc.firstChild;
    const trecho = (texto, tipo) => modelo.type.create({ ...modelo.attrs, tipo, confirmado: true }, ed.state.schema.text(texto));
    ed.view.dispatch(ed.state.tr.insert(ed.state.doc.content.size, [trecho('ELES CORREM.', 'locucao'), trecho('O corredor vazio, até a porta do fundo.', 'edicao'), trecho('E A PORTA SE ABRE.', 'locucao'), trecho('A trilha sobe.', 'trilha')]));
  });
  await p.locator('[data-dock-ver="colunas"]').first().click();
  await p.waitForTimeout(1200);
  // "lido" vazio: todo trecho conta como novo desde a leitura
  await p.evaluate(() => {
    const ed = document.querySelector('.folha-escrita .ProseMirror').editor;
    const mudancas = ed.state.plugins.find((x) => /mudancas/i.test(x.key));
    ed.view.dispatch(ed.view.state.tr.setMeta(mudancas.key, []));
  });
  const novos = p.locator('.texto-escrita[data-visao="colunas"] > p.mudou-trecho-novo.abre');
  await novos.first().waitFor();
  const realces = await novos.evaluateAll((els) => els.filter((e) => {
    const atras = getComputedStyle(e, '::before');
    return atras.content !== 'none' && parseFloat(atras.height) > 1;
  }).length);
  assert.equal(realces, 0, 'nas colunas, o trecho novo que abre linha não ganha o fundo por trás');
  await ctx.close();
}

async function oRecadoNoCartao(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/pauta/montar', PAULA);
  await p.locator('[data-campo="recado"]').fill('reunião de pauta às 15h');
  await p.getByRole('button', { name: /Conferir|Publicar/ }).first().click();
  await p.getByRole('button', { name: /^Publicar/ }).first().click();
  const recado = p.locator('.pub-recado.cartao-aviso');
  await recado.waitFor();
  const [rotulo, texto] = await Promise.all([recado.locator('.cartao-aviso-rotulo').boundingBox(), recado.locator('p').boundingBox()]);
  assert.ok(texto.y >= rotulo.y + rotulo.height, 'o texto do recado fica embaixo do rótulo');
  await ctx.close();
}

/** #643: o exemplo da Nova campanha aparece inteiro no campo, e o campo que desce começa onde começa o título. */
async function oExemploDaCampanha(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/campanhas', HELENA, { viewport: { width: 1440, height: 900 } });
  const conferir = async (onde) => {
    await p.locator('.camp-nova').click();
    for (const largura of [1440, 1024, 768, 730, 700, 681, 650, 620, 601, 390, 360]) {
      await p.setViewportSize({ width: largura, height: 900 });
      await p.waitForTimeout(250);
      const campo = await p.locator('.camp-nome-campo input').evaluate((e) => {
        const css = getComputedStyle(e);
        const regua = document.createElement('canvas').getContext('2d');
        regua.font = css.font;
        const [caixa, titulo] = [e, document.querySelector('.prod-cabeca h1')].map((x) => x.getBoundingClientRect());
        return {
          exemplo: e.placeholder,
          texto: regua.measureText(e.placeholder).width,
          cabe: e.offsetWidth - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, l) => n + parseFloat(css[l]), 0),
          desceu: caixa.top >= titulo.bottom - 8,
          recuo: Math.round(caixa.left - titulo.left),
          lado: document.documentElement.scrollWidth - innerWidth,
        };
      });
      assert.equal(campo.exemplo, 'Nome da campanha', `${onde} ${largura}: um exemplo só`);
      assert.ok(campo.texto <= campo.cabe, `${onde} ${largura}: o exemplo cabe no campo (${Math.round(campo.texto)} em ${campo.cabe})`);
      if (campo.desceu) assert.equal(campo.recuo, 0, `${onde} ${largura}: na linha de baixo, o campo começa no título`);
      assert.equal(campo.lado, 0, `${onde} ${largura}: a página não rola de lado`);
    }
  };
  await conferir('no Clássico');
  await ctx.request.put(`${url}api/eu/preferencias`, { data: { 'tema.estilo': 'retro' } });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.reload();
  await p.locator('html[data-estilo="retro"]').waitFor();
  await conferir('no Retrô');
  await ctx.request.put(`${url}api/eu/preferencias`, { data: { 'tema.estilo': 'classico' } });
  await ctx.close();
}

const BRUTO = 'CAPTACAO_EXTERNA_PRACA_CENTRAL_DRONE_PLANO_ABERTO_TOMADA_014_REVISADA_FINAL_v2.mov';
/** #643: com dois materiais de nome comprido na Decupagem, a página não rola de lado e a nota fica com largura útil. */
async function aDecupagemDeNomeComprido(navegador, url) {
  const { ctx, p, pedir } = await entrar(navegador, url, '#/roteiros', CAIO);
  const { id } = (await pedir('/roteiros-escritos')).corpo.roteiros.find((r) => JSON.stringify(r).includes('Caio'));
  await p.evaluate((i) => { location.hash = `#/roteiros/${i}`; }, id);
  await p.locator('.folha-escrita:not(.chegando) .texto-escrita').waitFor();
  await p.keyboard.press('Alt+1');
  for (const [i, nome] of [BRUTO, 'segundo_material_da_camera_b_plano_fechado_014.mov'].entries()) {
    await p.locator('.decup input[type="file"]').setInputFiles({ name: nome, mimeType: 'video/quicktime', buffer: Buffer.from('não é vídeo') });
    const gravar = p.getByRole('button', { name: 'Gravar' });
    await gravar.waitFor();
    await p.getByLabel(/caminho na rede/i).last().fill(`\\\\servidor-ficticio\\bruto\\${nome}`);
    await gravar.click();
    await gravar.waitFor({ state: 'detached' });
    for (const [campo, tc] of [['TC de entrada', `${i + 1}00`], ['TC de saída', `${i + 1}30`]]) {
      await p.getByLabel(campo).fill(tc);
      await p.getByLabel(campo).press('Enter');
    }
    await p.locator('.decup-acoes').getByRole('button', { name: /Aproveitar/ }).click();
    await p.locator('.decup-trecho').nth(i).waitFor();
  }
  for (const largura of [1440, 1280, 1024, 901, 768, 650, 390]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => ({ lado: document.documentElement.scrollWidth - innerWidth, notas: [...document.querySelectorAll('.decup-nota')].map((n) => Math.round(n.getBoundingClientRect().width)) }));
    assert.equal(m.lado, 0, `${largura}: a Decupagem não rola a página de lado`);
    assert.ok(m.notas.length === 2 && m.notas.every((n) => n >= 160), `${largura}: a nota com largura útil (${m.notas})`);
  }
  await ctx.close();
}

/** #643: na Fila do celular, "dom, 27/12" não quebra entre o dia da semana e a data. */
async function aDataDaFilaInteira(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/designer', TEO, CELULAR);
  await p.waitForFunction(() => [...document.querySelectorAll('.ficha .some')].filter((s) => /\d\d\/\d\d/.test(s.textContent)).length > 2);
  const datas = await p.evaluate(() =>
    [...document.querySelectorAll('.ficha .some')].flatMap((s) =>
      [...s.childNodes].filter((n) => n.nodeType === 3 && /\d\d\/\d\d/.test(n.data)).map((n) => {
        const { index, 0: data } = /[a-zá]{3},\s\d\d\/\d\d/.exec(n.data);
        const r = document.createRange();
        r.setStart(n, index);
        r.setEnd(n, index + data.length);
        return { data, linhas: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size };
      }),
    ),
  );
  assert.ok(datas.length > 2, `há datas na Fila (${datas.length})`);
  assert.deepEqual(datas.filter((d) => d.linhas > 1), [], 'nenhuma data em duas linhas');
  // o "·" (o fundo de um espaço) só existe com a data na mesma linha da praça
  const pontos = await p.evaluate(() =>
    [...document.querySelectorAll('.ficha')].map((f) => {
      const ponto = f.querySelector('.ficha-ponto');
      const data = document.createRange();
      data.setStart(ponto.nextSibling, 0);
      data.setEnd(ponto.nextSibling, 3);
      return { aoLado: data.getBoundingClientRect().top < f.querySelector('.ficha-praca').getBoundingClientRect().bottom - 4, largura: ponto.getBoundingClientRect().width };
    }),
  );
  assert.ok(pontos.some((x) => x.aoLado) && pontos.some((x) => !x.aoLado), 'há data ao lado da praça e data na linha de baixo');
  assert.deepEqual(pontos.filter((x) => x.aoLado !== x.largura > 0), [], 'o "·" só aparece com a data na mesma linha');
  await ctx.close();
}

/** Quanto do contorno do foco passa, em cada lado, da caixa de cada ancestral que corta (nada: `[]`). */
const contornoCortado = (p) =>
  p.evaluate(() => {
    const e = document.activeElement;
    const c = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const fora = parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset);
    const corta = [];
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflow === 'visible') continue;
      const b = a.getBoundingClientRect();
      const passa = [b.top - (r.top - fora), b.left - (r.left - fora), r.bottom + fora - b.bottom, r.right + fora - b.right].map(Math.round);
      if (passa.some((n) => n > 0)) corta.push(`${a.className} ${passa}`);
    }
    return c.outlineStyle === 'none' ? ['sem contorno'] : corta;
  });

/** #643: nas abas do Montar a pauta, o contorno do foco de cada dia aparece inteiro. */
async function oFocoNasAbasDoMontar(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/pauta/montar', PAULA, { viewport: { width: 1440, height: 900 } });
  await p.locator('.montar-abas .botao-icone').first().focus();
  for (let i = 0; i < 7; i++) {
    await p.keyboard.press('Tab');
    assert.ok(await p.evaluate(() => document.activeElement.matches('.montar-aba')), `o Tab ${i + 1} está numa aba`);
    assert.deepEqual(await contornoCortado(p), [], `o contorno da aba ${i + 1} inteiro`);
  }
  await ctx.close();
}

/** #643: a pilha das praças vazias só recebe o Tab com praça escondida para rolar, e aí o contorno aparece inteiro. */
async function oFocoNaPilha(navegador, url) {
  const { ctx, p } = await entrar(navegador, url, '#/editor/producoes', PAULA, { viewport: { width: 1024, height: 900 } });
  await p.locator('.prod-pilha .prod-bloco').first().waitFor();
  const oTabChega = async () => {
    await p.locator('.prod-cabeca button').last().focus();
    await p.keyboard.press('Tab');
    return p.evaluate(() => document.activeElement.matches('.prod-pilha'));
  };
  // só a folga da sombra fica fora da vista: as praças cabem
  const altura = await p.evaluate(() => Math.ceil(document.querySelector('.prod-pilha').lastElementChild.getBoundingClientRect().bottom) + 12);
  await p.setViewportSize({ width: 1024, height: altura });
  await p.waitForTimeout(300);
  assert.ok(await p.locator('.prod-pilha').evaluate((e) => e.scrollHeight > e.clientHeight), 'a pilha rola só a folga');
  assert.equal(await oTabChega(), false, 'com as praças à vista, a pilha não recebe o Tab');
  await p.setViewportSize({ width: 1024, height: 700 });
  await p.waitForTimeout(300);
  assert.equal(await oTabChega(), true, 'com praça escondida, a pilha recebe o Tab');
  assert.deepEqual(await contornoCortado(p), [], 'o contorno da pilha inteiro');
  await p.keyboard.press('End');
  await p.waitForFunction(() => document.querySelector('.prod-pilha').scrollTop > 0);
  await ctx.close();
}

async function principal() {
  const servidor = await subirADemonstracao();
  const vite = await subirOVite(servidor.porta);
  const navegador = await chromium.launch();
  let falhou = false;
  const partes = [
    ['os estados separados, no computador', () => osEstadosSeparados(navegador, vite.url)],
    ['os estados separados, no celular', () => osEstadosSeparados(navegador, vite.url, CELULAR)],
    ['a contagem da Fila inteira, no celular', () => aContagemInteira(navegador, vite.url)],
    ['o recado do dia na pauta publicada', () => oRecadoNoCartao(navegador, vite.url)],
    ['o copiar na linha do designer, no celular', () => oCopiarNaLinhaDoDesigner(navegador, vite.url)],
    ['o campo do ponto de montagem da altura do botão', () => oCampoDaAlturaDoBotao(navegador, vite.url)],
    ['as colunas da folha sem o realce', () => asColunasSemRealce(navegador, vite.url)],
    ['o exemplo da Nova campanha inteiro no campo', () => oExemploDaCampanha(navegador, vite.url)],
    ['a Decupagem com nome de arquivo comprido', () => aDecupagemDeNomeComprido(navegador, vite.url)],
    ['a data da Fila numa linha, no celular', () => aDataDaFilaInteira(navegador, vite.url)],
    ['o contorno do foco nas abas do Montar', () => oFocoNasAbasDoMontar(navegador, vite.url)],
    ['o foco na pilha das praças recolhidas', () => oFocoNaPilha(navegador, vite.url)],
  ];
  try {
    for (const [nome, rodar] of partes) {
      try {
        await rodar();
        console.log(`ok: ${nome}`);
      } catch (e) {
        falhou = true;
        console.error(`FALHOU: ${nome}: ${e.message.split('\n')[0]}`);
      }
    }
  } finally {
    await navegador.close();
    await vite.descer();
    await servidor.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
