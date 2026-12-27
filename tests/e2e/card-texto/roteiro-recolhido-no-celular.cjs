// Ponta a ponta do Roteiro recolhido no celular (#575), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=roteiro-recolhido-no-celular node tests/e2e/card-texto.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a Produção fictícia "SUPERCHEF 5/12 SP", agora com 5 artes e uma alteração pedida. Na visão da designer,
// no claro e no escuro:
// 1. a 390 px, o card abre com o Roteiro recolhido; o Design (as artes e a alteração) aparece inteiro acima do rodapé
//    fixo, sem rolar e sem corte; um toque abre o Roteiro e outro o recolhe;
// 2. o recolher e o abrir animam (a dobra passa por alturas no meio do caminho); com o movimento reduzido, trocam direto;
// 3. a 1440 px, o Roteiro abre como sempre (o texto à esquerda) e a cabeça abre inteira;
// 4. a ordem das seções é a mesma nas duas larguras.
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { abrirTela, abrirCard } = require('../chegar.cjs');
const { temasDaRodada } = require('../variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=roteiro-recolhido-no-celular node tests/e2e/card-texto.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';

const { LIA, VOCAB, CLAQUETE, ARTE, ARTES, subirComTeable, semear: semearComum } = require('./comum.cjs');

const CINCO = [...ARTES, 'PRÓXIMA SEMANA'];
const ALTERACAO = 'ALTERAÇÃO: TROCAR A FOTO';
const CARD = [{ id: ARTE[0].id, fields: { ...ARTE[0].fields, artes: [...CINCO, ALTERACAO].join(' | ') } }];

const semear = (s) =>
  semearComum(s, {
    versoes: [
      ['O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: '],
    ],
    meta: { versao: 2 },
  });

async function abrir(nav, s, { largura, tema, reduzido = false }) {
  const celular = largura < 600;
  const tela = await abrirTela(nav, s, 'producoes', { pessoa: LIA, tema, aparelho: celular ? 'celular' : 'computador', vocab: VOCAB, contexto: { viewport: { width: largura, height: celular ? 844 : 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1, reducedMotion: reduzido ? 'reduce' : 'no-preference' } });
  const { ctx, p, erros } = tela;
  await abrirCard(tela, { claquete: 'SUPERCHEF' });
  const painel = p.getByRole('dialog');
  await painel.locator('.cu').waitFor();
  await assentar(p);
  return { ctx, p, painel, erros };
}
/** Espera as animações e transições do card acabarem. */
const assentar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
/** A ordem das seções, de cima para baixo (as que o card mostra, pelo `data-secao`). */
const ordem = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('.cu-secao[data-secao]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((e) => e.dataset.secao));
/** O Design inteiro (o rótulo, as artes e as alterações) acima do rodapé fixo, sem rolar. */
const designInteiro = (painel) =>
  painel.evaluate((raiz) => {
    const secao = raiz.querySelector('.cu-secao[data-secao="artes"]');
    const pe = raiz.querySelector('.cu-pe');
    const faixa = parseFloat(getComputedStyle(pe, '::before').height) || 0;
    const limite = pe.getBoundingClientRect().top - faixa + 1;
    const linhas = [...secao.querySelectorAll('.pa-arte')];
    // o último controle do Design (a última arte ou o "+ alteração"), sem o respiro depois dele
    const controles = [...linhas, ...secao.querySelectorAll('.pa-nova-arte')];
    const rola = raiz.querySelector('.cu-rola');
    return { n: linhas.length, ultima: Math.max(...controles.map((l) => l.getBoundingClientRect().bottom)), limite, rolou: rola ? rola.scrollTop : 0 };
  });
const dobra = (painel) => painel.locator('.cu-secao[data-secao="texto"] .cu-dobra');
const altura = (painel) => dobra(painel).evaluate((e) => e.getBoundingClientRect().height);

/** Toca no rótulo e devolve a altura da dobra do Roteiro em cada quadro dos 600 ms seguintes. */
async function alturaNoMeio(p, rotulo) {
  await p.evaluate(() => {
    const e = document.querySelector('[role="dialog"] .cu-secao[data-secao="texto"] .cu-dobra');
    window.__alturas = [];
    const passo = () => {
      window.__alturas.push(Math.round(e.getBoundingClientRect().height));
      window.__quadro = requestAnimationFrame(passo);
    };
    passo();
  });
  await rotulo.tap();
  await p.waitForTimeout(600);
  return p.evaluate(() => (cancelAnimationFrame(window.__quadro), [...new Set(window.__alturas)]));
}

async function noCelular(nav, s, tema) {
  const nome = `celular-${tema}`;
  const { ctx, p, painel, erros } = await abrir(nav, s, { largura: 390, tema });
  const secao = painel.locator('.cu-secao[data-secao="texto"]');
  assert.ok(await secao.evaluate((e) => e.classList.contains('fechada')), `${nome}: o Roteiro abre recolhido`);
  await capturar(p, `celular-recolhido-${tema}`);
  const d = await designInteiro(painel);
  assert.equal(d.n, 6, `${nome}: as 5 artes e a alteração no Design`);
  assert.ok(d.ultima <= d.limite, `${nome}: o Design inteiro acima do rodapé (última ${d.ultima}, limite ${d.limite})`);
  assert.equal(d.rolou, 0, `${nome}: sem rolar`);
  // um toque abre: a dobra cresce passando por alturas no meio do caminho
  const rotulo = secao.locator('.cu-rotulo h3 button');
  // as alturas de cada quadro: numa máquina cheia, uma medida só, "60 ms depois", já chega com a animação acabada
  const meio = await alturaNoMeio(p, rotulo);
  await assentar(p);
  const aberta = await altura(painel);
  assert.ok(aberta > 100, `${nome}: o Roteiro abre com um toque (${aberta})`);
  assert.ok(meio.some((h) => h < aberta - 4 && h > 4), `${nome}: o abrir anima (${meio.join(' ')} até ${aberta})`);
  await capturar(p, `celular-aberto-${tema}`);
  const meioFechando = await alturaNoMeio(p, rotulo);
  assert.ok(meioFechando.some((h) => h > 4 && h < aberta - 4), `${nome}: o recolher anima (${meioFechando.join(' ')})`);
  await assentar(p);
  assert.ok(await secao.evaluate((e) => e.classList.contains('fechada')), `${nome}: recolhe no segundo toque`);
  assert.ok((await designInteiro(painel)).ultima <= d.limite, `${nome}: o Design volta acima do rodapé`);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${nome}: nada rola de lado`);
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  const doCelular = await ordem(painel);
  await ctx.close();
  return doCelular;
}

async function semMovimento(nav, s) {
  const nome = 'celular-movimento-reduzido';
  const { ctx, p, painel, erros } = await abrir(nav, s, { largura: 390, tema: 'claro', reduzido: true });
  const rotulo = painel.locator('.cu-secao[data-secao="texto"] .cu-rotulo h3 button');
  await rotulo.tap();
  await p.waitForTimeout(40);
  const logo = await altura(painel);
  await assentar(p);
  const fim = await altura(painel);
  assert.ok(logo > 100 && Math.abs(logo - fim) <= 1, `${nome}: o abrir troca direto (${logo} e ${fim})`);
  await rotulo.tap();
  await p.waitForTimeout(40);
  assert.ok((await altura(painel)) <= 1, `${nome}: o recolher troca direto`);
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
}

async function noComputador(nav, s, tema) {
  const nome = `computador-${tema}`;
  const { ctx, p, painel, erros } = await abrir(nav, s, { largura: 1440, tema });
  // o texto do roteiro chega depois do card: espera por ele antes de olhar
  await painel.locator('.cu-texto-col .texto').first().waitFor({ timeout: 15000 }).catch(() => {});
  assert.ok(await painel.locator('.cu-texto-col .texto').first().isVisible(), `${nome}: o Roteiro aberto, o texto à esquerda`);
  assert.equal(await painel.locator('.cu-area').evaluate((e) => e.classList.contains('encolhida')), false, `${nome}: a cabeça abre inteira, como antes`);
  assert.equal(await painel.locator('.cu-area .cu-rola').count(), 0, `${nome}: duas colunas, sem a rolagem única do celular`);
  assert.equal((await designInteiro(painel)).n, 6, `${nome}: as artes e a alteração à vista`);
  await capturar(p, `computador-${tema}`);
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  const doComputador = await ordem(painel);
  await ctx.close();
  return doComputador;
}

async function principal() {
  const s = await subirComTeable({ arte: CARD });
  await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const tema of temasDaRodada()) {
      const c = await noCelular(nav, s, tema);
      const pc = await noComputador(nav, s, tema);
      const sem = (l) => l.filter((x) => x !== 'texto' && x !== 'texto-ao-lado');
      assert.deepEqual(sem(c), sem(pc), `${tema}: a ordem das seções é a mesma no celular e no computador`);
    }
    await semMovimento(nav, s);
    console.log('ok: no celular o Roteiro abre recolhido, o Design (5 artes e a alteração) inteiro acima do rodapé, o recolher e o abrir animam (direto com o movimento reduzido); a 1440 px o Roteiro abre como antes; a mesma ordem das seções');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
module.exports = { rodar: principal };
