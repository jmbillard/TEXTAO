// Ponta a ponta do espaço entre os blocos, na instância de demonstração, rodado à parte do vitest: `npm run e2e:espacos`.
// Em Roteiros, "por estado", cada estado é uma lista própria; na Fila do celular, a pílula ligada não cobre a contagem;
// na pauta publicada, o recado do dia sai no cartão de aviso, com o rótulo em cima do texto.
// NODE_PATH=$(npm root -g) npm run e2e:espacos
const assert = require('node:assert/strict');
const { subirADemonstracao, subirOVite, abrir } = require('./demonstracao.e2e.cjs');

const { chromium } = require('playwright');

const MARINA = 'marina.lobo@exemplo.com';
const TEO = 'teo.arantes@exemplo.com';
const PAULA = 'paula.viana@exemplo.com';
const CELULAR = { viewport: { width: 390, height: 844 } };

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
  const { ctx, p } = await entrar(navegador, url, '#/designer', TEO, CELULAR);
  const pilula = p.locator('.conta-filtro').first();
  await pilula.click();
  const [contagem, caixa] = await Promise.all([p.locator('.fila-total').boundingBox(), pilula.boundingBox()]);
  assert.ok(caixa.x >= contagem.x + contagem.width, `a pílula não cobre a contagem (${Math.round(caixa.x - contagem.x - contagem.width)}px)`);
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
