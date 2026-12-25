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
  const campo = p.locator('[data-campo="recado"]');
  await p.locator('.montar-dia').waitFor();
  if (!(await campo.count())) await p.getByRole('button', { name: '+ recado' }).click();
  await campo.fill('reunião de pauta às 15h');
  await p.getByRole('button', { name: /Conferir|Publicar/ }).first().click();
  await p.getByRole('button', { name: /^Publicar/ }).first().click();
  const recado = p.locator('.publicada .cartao-aviso');
  await recado.waitFor();
  const [rotulo, texto] = await Promise.all([recado.locator('.cartao-aviso-rotulo').boundingBox(), recado.locator('p').boundingBox()]);
  // no computador, o texto na linha do rótulo (o protótipo aprovado), com o espaço entre os dois
  assert.ok(texto.x >= rotulo.x + rotulo.width + 8, 'o texto do recado não encosta no rótulo');
  assert.ok(rotulo.y >= texto.y && rotulo.y + rotulo.height <= texto.y + texto.height, 'o rótulo e o texto ficam na mesma linha');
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
