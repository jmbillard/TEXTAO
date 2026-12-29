// O que os e2e conferem do tour de cada tela (#434), no navegador: usado pelo `demonstracao` (onde o tour começa
// sozinho) e pelo `tour-das-telas` (o PROMeiro de verdade, onde ele só abre pelo "Tour desta tela").
const assert = require('node:assert/strict');
const { checksVerdes, rolagemNosCantos } = require('./coerencia.cjs');

/** O balão do tour da tela, pronto: à vista, com o laço desenhado. Devolve o id do passo. */
async function passoNaTela(p, espera = 15000) {
  await p.waitForSelector('.tour:not(.esperando) .tour-balao .tour-pe[data-passo]', { timeout: espera });
  await p.waitForSelector('.tour:not(.esperando) .tour-laco path', { timeout: espera });
  return p.locator('.tour-balao .tour-pe').getAttribute('data-passo');
}
const semTour = (p) => p.waitForFunction(() => !document.querySelector('.tour-balao'), null, { timeout: 8000 });

/** O catálogo dos tours, lido do próprio app (o módulo que o Vite serve). */
const catalogo = (p) =>
  p.evaluate(async () => {
    const m = await import('/src/tour/telas.ts');
    return Object.fromEntries(m.TELAS_DO_TOUR.map((t) => [t, m.TOURS_DAS_TELAS[t].passos.map((x) => ({ id: x.id, ancora: x.ancora, texto: x.texto, textoNoCelular: x.textoNoCelular, foraDaDemo: !!x.foraDaDemo }))]));
  });

/** As medidas do passo que está na tela: o alvo, o balão e o laço, e o que vazaria. */
const medidas = (p, ancora) =>
  p.evaluate((seletor) => {
    const r = (el) => {
      const c = el.getBoundingClientRect();
      return { x: c.left, y: c.top, w: c.width, h: c.height };
    };
    const alvo = [...document.querySelectorAll(seletor)].find((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0);
    const balao = document.querySelector('.tour-balao');
    const texto = balao.querySelector('.tour-texto');
    const estilo = getComputedStyle(balao);
    return {
      alvo: alvo ? r(alvo) : null,
      balao: r(balao),
      buraco: r(document.querySelector('.tour-buraco')),
      texto: texto.textContent,
      vazaDoBalao: [...balao.querySelectorAll('*')].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'visible' && el.clientWidth > 0).map((el) => el.className),
      rolaDeLado: document.documentElement.scrollWidth > innerWidth + 1,
      unha: (parseFloat(estilo.borderLeftWidth) >= 3 && estilo.borderLeftColor !== estilo.borderTopColor) || /inset\s+([3-9]|\d{2,})px\s+0/.test(estilo.boxShadow),
      vw: innerWidth,
      vh: innerHeight,
    };
  }, ancora);

/** Espera o "n/total" do tour ficar o mesmo por um tempo: os passos de âncora tardia (a sala respondeu, a lista chegou) já entraram. */
async function totalAssentado(p, parado = 1500) {
  let ultimo = '';
  let desde = Date.now();
  for (let i = 0; i < 80; i++) {
    const agora = await p.locator('.tour-prog').innerText();
    if (agora !== ultimo) {
      ultimo = agora;
      desde = Date.now();
    }
    if (Date.now() - desde >= parado) return;
    await p.waitForTimeout(150);
  }
}

/**
 * Anda pelo tour que está aberto, do passo em que ele está até o fim, conferindo em cada passo: a âncora existe e está
 * à vista, dentro do laço; o balão cabe na tela; nada vaza; sem unha nem check verde.
 * @param capturar (id) => Promise: chamada em cada passo (para as capturas)
 * @param minimo quantos passos, no mínimo (3 no computador; no celular, os que cabem)
 * @param andar 'botao' (o Próximo) ou 'tecla' (a seta para a direita, que só vale fora dos campos de digitar)
 * @returns os ids dos passos, na ordem
 */
async function andarPeloTour(p, passosDoCatalogo, onde, { capturar = null, andar = 'botao', minimo = 3 } = {}) {
  const ids = [];
  for (let n = 0; n < 12; n++) {
    const id = await passoNaTela(p);
    // a tela terminou de carregar? o passo de âncora tardia entra na lista adiante do primeiro: o total para de crescer
    if (n === 0) await totalAssentado(p);
    assert.ok(!ids.includes(id), `${onde}: o passo ${id} não se repete`);
    ids.push(id);
    const doCatalogo = passosDoCatalogo.find((x) => x.id === id);
    assert.ok(doCatalogo, `${onde}: o passo ${id} é do catálogo`);
    // o laço termina de ser desenhado e a tela, de rolar
    await p.waitForTimeout(350);
    const m = await medidas(p, doCatalogo.ancora);
    assert.ok(m.alvo, `${onde}/${id}: a âncora ${doCatalogo.ancora} está na tela`);
    // no celular, a frase é a textoNoCelular (#616); no computador, a texto
    assert.ok([doCatalogo.texto, doCatalogo.textoNoCelular].includes(m.texto), `${onde}/${id}: a frase do passo`);
    // o alvo à vista (ao menos o começo dele, quando é mais alto que a tela) e o laço em volta dele
    assert.ok(m.alvo.y < m.vh - 20 && m.alvo.y + m.alvo.h > 0 && m.alvo.x < m.vw && m.alvo.x + m.alvo.w > 0, `${onde}/${id}: o alvo está à vista (${JSON.stringify(m.alvo)})`);
    assert.ok(Math.abs(m.buraco.x - (m.alvo.x - 6)) < 3 && Math.abs(m.buraco.y - (m.alvo.y - 6)) < 3, `${onde}/${id}: o laço fica em volta do alvo`);
    assert.ok(m.balao.x >= 0 && m.balao.y >= 0 && m.balao.x + m.balao.w <= m.vw + 1 && m.balao.y + m.balao.h <= m.vh + 1, `${onde}/${id}: o balão cabe na tela (${JSON.stringify(m.balao)} em ${m.vw}x${m.vh})`);
    assert.deepEqual(m.vazaDoBalao, [], `${onde}/${id}: nada vaza do balão`);
    assert.ok(!m.rolaDeLado, `${onde}/${id}: a página não rola para o lado`);
    assert.ok(!m.unha, `${onde}/${id}: o balão não tem unha`);
    assert.deepEqual(await checksVerdes(p), [], `${onde}/${id}: sem check verde`);
    assert.deepEqual(await rolagemNosCantos(p), [], `${onde}/${id}: a barra fora do canto`);
    assert.match(await p.locator('.tour-prog').innerText(), new RegExp(`^${n + 1}/\\d$`), `${onde}/${id}: o progresso`);
    if (capturar) await capturar(id);
    const ultimo = (await p.locator('.tour-pe .botao.primario').innerText()) === 'Terminar';
    if (andar === 'tecla' && !ultimo) await p.keyboard.press('ArrowRight');
    else await p.locator('.tour-pe .botao.primario').click();
    if (ultimo) break;
    await p.waitForFunction((antes) => document.querySelector('.tour-balao .tour-pe')?.getAttribute('data-passo') !== antes, id, { timeout: 8000 });
  }
  await semTour(p);
  assert.ok(ids.length >= minimo && ids.length <= 6, `${onde}: de ${minimo} a 6 passos (${ids.join(', ')})`);
  return ids;
}

/** O cartão dos atalhos da tela, pela linha Atalhos do menu do perfil (#645). */
async function abrirOsAtalhos(p) {
  // a tela que ainda chega remonta a barra do topo, e o menu aberto fecha
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.locator('.perfil-botao').click();
  await p.getByRole('button', { name: /^Atalhos/ }).click();
  await p.locator('.atalhos-cartao[aria-modal="true"]').waitFor();
}

/** O "Tour desta tela" do cartão dos atalhos reabre o tour dela, do primeiro passo. */
async function reabrirPelosAtalhos(p) {
  await abrirOsAtalhos(p);
  await p.locator('.atalhos-cartao [data-tour="desta-tela"]').click();
  return passoNaTela(p);
}

module.exports = { andarPeloTour, catalogo, medidas, passoNaTela, abrirOsAtalhos, reabrirPelosAtalhos, semTour };
