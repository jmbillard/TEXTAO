// Ponta a ponta do raio e do risco por estilo (#292), rodado à parte do vitest: `npm run e2e:raio-e-risco`.
//
// Monta o mesmo app dos temas (`temas.cjs`: o banco temporário, o Teable e o Trello de mentira, pessoas fictícias) e
// percorre os 5 estilos, no claro e no escuro, nas Produções (as colunas e os cards), no card aberto (o painel e os
// botões), na Pauta e na Configuração › Pessoas e papéis (a `AbaComRabisco`). Confere:
// (a) no Retrô 8-bit, nada com canto arredondado: nenhum elemento à vista, nem o ::before e o ::after dele, com
//     `border-radius` acima de 0 ou recorte redondo, e nenhum retângulo de SVG à vista com `rx` (as colunas, os cards,
//     o painel e os botões são contados, para a conferência não passar vazia); no Clássico, a coluna continua redonda;
//     com os enfeites de Natal (o relógio parado em dezembro), as bolas do logo também (#411);
// (b) o risco da tela e da aba escolhidas: à mão no Clássico, nenhum no Gradientes e a linha reta (sem inclinar) no
//     Careta, no Retrô e no Cyberpunk, no menu do topo e na aba da Configuração.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:raio-e-risco
const assert = require('node:assert/strict');
const { montar, lembrar, abrir, quieta, LIA, BRUNO, RITA, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:raio-e-risco');
  process.exit(2);
}

const ESTILOS = ['classico', 'gradientes', 'careta', 'retro', 'cyber'];
/** A forma esperada do risco (a mesma regra de `riscoDoEstilo`, escrita de novo aqui de propósito). */
/** Um dia de Natal (os enfeites de fim de ano à vista), no relógio de Brasília. */
const NATAL = '2026-12-10T15:00:00-03:00';
const RISCO = { classico: 'mao', gradientes: 'nenhum', careta: 'reto', retro: 'reto', cyber: 'reto' };

/** Tudo o que tem canto arredondado à vista: o elemento, o ::before e o ::after, e o retângulo de SVG com rx. */
const arredondados = (p) =>
  p.evaluate(() => {
    const fora = [];
    const nome = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/).join('.')}` : ''}`;
    const raio = (c) => ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'].some((k) => parseFloat(c[k]) > 0) || /round/.test(c.clipPath);
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const c = getComputedStyle(e);
      if (c.visibility === 'hidden') continue;
      if (raio(c)) fora.push(nome(e));
      for (const ps of ['::before', '::after']) {
        const cp = getComputedStyle(e, ps);
        if (cp.content !== 'none' && cp.display !== 'none' && raio(cp)) fora.push(`${nome(e)}${ps}`);
      }
      // o logo do Trello e o do PROMeiro (as opções das Colunas, na Dock) são marcas, com os cantos delas
      if (e.tagName === 'rect' && parseFloat(c.rx) > 0 && !e.closest('.logo-do-trello, .marca-icone')) fora.push(`rect com rx em ${nome(e.closest('[class]') ?? e)}`);
    }
    return fora;
  });

/** Quantas peças de cada tipo estão à vista (para a conferência do raio não passar vazia). */
const contar = (p, seletores) => p.evaluate((ss) => Object.fromEntries(ss.map((s) => [s, [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().width > 0).length])), seletores);

/** O risco de quem está escolhido (o `seletor`): a forma (`data-risco`, ou "nenhum"), o traço e a inclinação. */
const riscoDe = (p, seletor) =>
  p.evaluate((s) => {
    const dono = document.querySelector(s);
    if (!dono) return null;
    const svg = dono.querySelector('svg[data-risco]');
    if (!svg) return { forma: 'nenhum', soOIcone: !dono.querySelector('svg.sub') };
    return { forma: svg.dataset.risco, d: svg.querySelector('path').getAttribute('d'), inclinado: getComputedStyle(svg).transform !== 'none', visivel: svg.getBoundingClientRect().width > 4 };
  }, seletor);

function conferirRisco(r, estilo, onde) {
  assert.ok(r, `${onde}: o escolhido está à vista`);
  assert.equal(r.forma, RISCO[estilo], `${onde}: o risco ${RISCO[estilo]}`);
  if (r.forma === 'nenhum') return;
  assert.ok(r.visivel, `${onde}: o risco à vista`);
  if (r.forma === 'reto') {
    assert.match(r.d, /^M[\d.]+ [\d.]+ H[\d.]+$/, `${onde}: a linha reta`);
    assert.equal(r.inclinado, false, `${onde}: a linha reta sem inclinar`);
  } else assert.match(r.d, /C/, `${onde}: o risco à mão`);
}

async function umEstilo(b, s, estilo, modo) {
  const nome = `${estilo}-${modo}`;
  // as Produções: as colunas e os cards; o menu do topo com as Produções escolhidas
  {
    const { ctx, p, erros } = await abrir(b, s, LIA, '#/designer/producoes', { modo });
    await p.locator('.prod-card').first().waitFor({ timeout: 15000 });
    await quieta(p);
    conferirRisco(await riscoDe(p, '.caminhos-do-topo > a.aberto'), estilo, `${nome}: o topo nas Produções`);
    if (estilo === 'retro') {
      const n = await contar(p, ['.quadro-coluna', '.prod-card', '.botao, button']);
      for (const [k, v] of Object.entries(n)) assert.ok(v > 0, `${nome}: ${k} à vista nas Produções`);
      assert.deepEqual(await arredondados(p), [], `${nome}: nas Produções, nada arredondado`);
      // o card aberto: o painel e os botões
      await p.locator('.prod-card .prod-claquete', { hasText: 'Festa na Praça' }).first().click();
      await p.locator('section.card-aberto').waitFor();
      await quieta(p);
      assert.ok((await contar(p, ['section.card-aberto']))['section.card-aberto'] > 0, `${nome}: o card aberto`);
      assert.deepEqual(await arredondados(p), [], `${nome}: no card aberto, nada arredondado`);
    }
    if (estilo === 'classico') {
      // o raio continua nos outros estilos: a coluna do quadro das Produções segue redonda
      const r = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.quadro-coluna')).borderTopLeftRadius));
      assert.ok(r > 0, `${nome}: no Clássico, a coluna das Produções continua redonda`);
    }
    assert.deepEqual(erros, [], `${nome}: as Produções sem erro na página`);
    await ctx.close();
  }
  // #411: os enfeites de fim de ano (as bolas do logo, a tampa é um retângulo de SVG com rx) só aparecem em dezembro;
  // com o relógio parado no Natal, a conferência do Retrô vale o ano todo, e não só quando o teste roda em dezembro
  if (estilo === 'retro') {
    const { ctx, p, erros } = await abrir(b, s, BRUNO, '#/pauta', { modo, quando: NATAL });
    await p.locator('.pauta-cabeca').first().waitFor({ timeout: 15000 });
    await p.locator('.bolas-do-logo rect').first().waitFor({ timeout: 15000 });
    await quieta(p);
    assert.deepEqual(await arredondados(p), [], `${nome}: com os enfeites de Natal, nada arredondado`);
    assert.deepEqual(erros, [], `${nome}: a Pauta no Natal sem erro na página`);
    await ctx.close();
  }
  // a Pauta, com o topo na Pauta
  {
    const { ctx, p, erros } = await abrir(b, s, BRUNO, '#/pauta', { modo });
    await p.locator('.pauta-cabeca').first().waitFor({ timeout: 15000 });
    await quieta(p);
    conferirRisco(await riscoDe(p, '.caminhos-do-topo > a.aberto'), estilo, `${nome}: o topo na Pauta`);
    if (estilo === 'retro') assert.deepEqual(await arredondados(p), [], `${nome}: na Pauta, nada arredondado`);
    assert.deepEqual(erros, [], `${nome}: a Pauta sem erro na página`);
    await ctx.close();
  }
  // a Configuração › Pessoas e papéis: a AbaComRabisco, nas duas abas
  {
    const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/configuracao/pessoas', { modo });
    const aba = p.locator('[role=tab][aria-selected=true]').first();
    await aba.waitFor({ timeout: 15000 });
    await quieta(p);
    conferirRisco(await riscoDe(p, '[role=tab][aria-selected=true] .rot'), estilo, `${nome}: a aba Pessoas`);
    await p.locator('[role=tab][aria-selected=false]').first().click();
    await quieta(p);
    conferirRisco(await riscoDe(p, '[role=tab][aria-selected=true] .rot'), estilo, `${nome}: a aba Papéis`);
    if (estilo === 'retro') assert.deepEqual(await arredondados(p), [], `${nome}: na Configuração, nada arredondado`);
    assert.deepEqual(erros, [], `${nome}: a Configuração sem erro na página`);
    await ctx.close();
  }
  console.log(`  ✓ ${nome}: o risco ${RISCO[estilo]} no topo e nas abas${estilo === 'retro' ? '; nada arredondado nas Produções, no card aberto, na Pauta e na Configuração' : ''}`);
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    for (const estilo of ESTILOS) {
      for (const e of [LIA, BRUNO, RITA, CHEFE]) await lembrar(s, e, estilo);
      for (const modo of ['claro', 'escuro']) await umEstilo(b, s, estilo, modo);
    }
    console.log('e2e raio e risco: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
