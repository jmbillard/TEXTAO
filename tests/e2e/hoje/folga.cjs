// Ponta a ponta da folga no Hoje (#570), rodado à parte do vitest: `PARTE=folga npm run e2e:hoje` (a parte `folga` do `e2e:hoje`).
//
// O palco é o da parte `designer` (o `montar` dela: a Lia e a Dora, designers, e dois cards sem designer no Chegou),
// com a escala da arte por cima: a Lia de folga hoje e a Dora de plantão hoje (fora do padrão dela). Confere, no
// navegador:
// 1. a Lia, de folga, abre o Hoje com o Chegou recolhido (a cabeça com a contagem, a seta fechada), mesmo com o Chegou
//    aberto na escolha guardada; um toque abre, com a dobra animando; ao recarregar, recolhido de novo, e a escolha
//    guardada continua a de antes;
// 2. o Produzir da Lia não pergunta nada: o card vai às Demandas, e a caixinha diz "Você está de folga hoje." ao lado
//    do Desfazer; o desfazer devolve;
// 3. a Dora, de plantão, vê o Chegou aberto, e a caixinha do Produzir é a de sempre;
// 4. no celular, o mesmo: o Chegou da Lia recolhido, e o toque abre;
// 5. com o movimento reduzido, o Chegou abre e recolhe direto, sem animar;
// 6. as checagens do coerencia.cjs com o Chegou recolhido, no computador e no celular, no claro e no escuro.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=folga npm run e2e:hoje
// Com CAPTURAS=pasta, grava as capturas (densidade 2): o Hoje da Lia de folga (recolhido, aberto e com a caixinha do
// Produzir) e o da Dora de plantão, no computador e no celular, claro e escuro.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { letraAMao, riscosRetos, rolagemNosCantos, semCheckVerde, semUnha, segurarOPrazoDoDesfazer, desfazerNaCaixinha } = require('../coerencia.cjs');
const { percorrerOsEstilos } = require('./estilos.cjs');
const { montar: montarODesigner } = require('./designer.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=folga npm run e2e:hoje');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const GUARDADO = `promeiro.hoje.recolhidos:${LIA}`;

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const diaDaSemana = new Date(`${hoje}T12:00:00Z`).getUTCDay();
const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });
const comoDe = (s) => (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });

async function montar() {
  const s = await montarODesigner();
  const como = comoDe(s)(CHEFE);
  const padrao = (email, dias) => como('/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email, turno: 'manha', dias }) });
  const excecao = (corpo) => como('/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify(corpo) });
  // a Lia trabalha todos os dias e tem a folga marcada hoje; a Dora não trabalha hoje no padrão e faz o plantão
  assert.equal((await padrao(LIA, [0, 1, 2, 3, 4, 5, 6])).status, 200);
  assert.equal((await excecao({ email: LIA, tipo: 'folga', de: hoje })).status, 201, 'a folga da Lia hoje');
  assert.equal((await padrao(DORA, [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== diaDaSemana))).status, 200);
  assert.equal((await excecao({ email: DORA, tipo: 'plantao', de: hoje, turno: 'manha' })).status, 201, 'o plantão da Dora hoje');
  return s;
}

async function abrir(b, s, email, { celular = false, modo = 'claro', reduzido = false } = {}) {
  const ctx = await b.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', reducedMotion: reduzido ? 'reduce' : 'no-preference', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await segurarOPrazoDoDesfazer(ctx);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/`);
  // a escala chegou (a data com o turno ou a folga) e os cards do Chegou também
  await p.locator('.hoje-cabeca .data-da-sua-semana').waitFor({ timeout: 15000 });
  await p.locator('[data-bloco="chegou"] .prod-card').first().waitFor({ state: 'attached', timeout: 15000 });
  await quieta(p);
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await quieta(p);
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
}
const recolhido = (p) => p.locator('[data-bloco="chegou"]').evaluate((g) => g.hasAttribute('data-recolhido'));
const seta = (p) => p.locator('[data-bloco="chegou"] .prod-grupo-chev');
const tituloDoChegou = (p) => p.locator('[data-bloco="chegou"] > .hoje-bloco-cabeca').evaluate((c) => `${c.querySelector('h2').textContent.trim()} ${c.querySelector('.prod-conta')?.textContent ?? ''}`.trim());
/** Quantas transições a dobra do Chegou começou: o ouvinte entra antes do clique (sob carga, a transição pode acabar
    antes de a conferência perguntar). */
const ouvirADobra = (p) => p.locator('[data-bloco="chegou"] .artes-dobra').evaluate((d) => ((window.__dobra = 0), d.addEventListener('transitionrun', (e) => e.target === d && window.__dobra++)));
const animouADobra = (p) => p.evaluate(() => window.__dobra);
async function coerente(p, onde) {
  await quieta(p);
  await semCheckVerde(p, onde);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra sobre canto arredondado`);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${onde}: nada vaza para o lado`);
  await semUnha(p, onde, '.hoje-pagina *');
}
/** O Produzir do primeiro card do Chegou: devolve a frase da caixinha e desfaz. */
async function produzir(p) {
  const card = p.locator('[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-card').first();
  const id = await card.getAttribute('data-producao');
  await card.getByRole('button', { name: 'Produzir' }).click();
  await p.locator(`[data-bloco="meus"] .vaga-y:not(.saindo) .prod-card[data-producao="${id}"]`).waitFor();
  assert.equal(await p.locator('[role="dialog"], [role="alertdialog"]').count(), 0, 'o Produzir não pergunta nada');
  const frase = (await p.locator('.desfazer .desfazer-texto').innerText()).trim();
  return {
    frase,
    desfazer: async () => {
      await desfazerNaCaixinha(p);
      await p.locator(`[data-bloco="chegou"] .vaga-y:not(.saindo) .prod-card[data-producao="${id}"]`).waitFor();
      await quieta(p);
    },
  };
}

/** Os estilos do Hoje da Lia de folga, com o Chegou recolhido (na volta do `e2e:temas`, as 10 combinações). */
const estilos = (b, s, completa) =>
  percorrerOsEstilos({
    completa,
    como: comoDe(s),
    email: LIA,
    abrir: (modo) => abrir(b, s, LIA, { modo }),
    conferir: async (p, { estilo, tema }) => {
      assert.equal(await recolhido(p), true, `o Chegou recolhido no ${estilo} ${tema}`);
      await coerente(p, `o Hoje de folga no ${estilo} ${tema}`);
    },
  });

async function rodar({ soOsEstilos = false } = {}) {
  const s = await montar();
  const b = await chromium.launch();
  try {
    if (soOsEstilos) return await estilos(b, s, true);
    /* ---------- 1. de folga, o Chegou abre recolhido; um toque abre, com a dobra animando ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, LIA);
      assert.match((await p.locator('.hoje-cabeca .data-da-sua-semana').innerText()).replace(/\s+/g, ' '), /· folga/, 'o título diz a folga');
      assert.equal(await recolhido(p), true, 'de folga, o Chegou recolhido');
      assert.equal(await seta(p).getAttribute('aria-expanded'), 'false');
      assert.equal(await tituloDoChegou(p), 'Chegou 2', 'recolhido, a cabeça com a contagem');
      assert.equal(await p.locator('[data-bloco="meus"]').evaluate((g) => g.hasAttribute('data-recolhido')), false, 'as Demandas abertas');
      ok('de folga, o Chegou abre recolhido, com a contagem na cabeça; as Demandas abertas');
      await capturar(p, 'folga-computador-claro');
      await ouvirADobra(p);
      await p.locator('[data-bloco="chegou"] .hoje-bloco-cabeca h2').click();
      await p.waitForFunction(() => !document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await quieta(p);
      assert.ok((await animouADobra(p)) > 0, 'a dobra anima ao abrir');
      assert.equal(await seta(p).getAttribute('aria-expanded'), 'true');
      await quieta(p);
      assert.equal(await p.locator('[data-bloco="chegou"] .prod-card').first().isVisible(), true, 'aberto, os cards à vista');
      ok('um toque na cabeça abre o Chegou, com a dobra animando');
      await capturar(p, 'folga-aberto-computador-claro');
      /* ---------- 2. o Produzir de folga: sem pergunta, a folga na caixinha ---------- */
      const { frase, desfazer } = await produzir(p);
      assert.match(frase, /^Produzindo .+\. Você está de folga hoje\.$/, 'a caixinha diz a folga');
      assert.equal(await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).count(), 1, 'ao lado do Desfazer');
      await capturar(p, 'folga-produzir-computador-claro');
      await desfazer();
      ok('o Produzir de folga não pergunta: o card vai às Demandas, e a caixinha diz "Você está de folga hoje." ao lado do Desfazer');
      // a escolha guardada (o Chegou aberto) não muda o dia de folga, e o abrir de hoje não vai para ela
      await p.evaluate((chave) => localStorage.setItem(chave, JSON.stringify({ chegou: false })), GUARDADO);
      await p.reload();
      await p.locator('[data-bloco="chegou"] .prod-card').first().waitFor({ state: 'attached' });
      await quieta(p);
      assert.equal(await recolhido(p), true, 'ao recarregar, recolhido de novo');
      await p.locator('[data-bloco="chegou"] .hoje-bloco-cabeca h2').click();
      await p.waitForFunction(() => !document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await seta(p).click();
      await p.waitForFunction(() => document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      assert.deepEqual(JSON.parse(await p.evaluate((chave) => localStorage.getItem(chave), GUARDADO)), { chegou: false }, 'a escolha guardada continua a de antes');
      ok('ao recarregar, recolhido de novo, mesmo com o Chegou aberto na escolha guardada, que não muda');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 3. de plantão, o Chegou aberto e a caixinha de sempre ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, DORA);
      assert.doesNotMatch((await p.locator('.hoje-cabeca .data-da-sua-semana').innerText()).replace(/\s+/g, ' '), /folga/);
      assert.equal(await recolhido(p), false, 'de plantão, o Chegou aberto');
      assert.equal(await seta(p).getAttribute('aria-expanded'), 'true');
      await capturar(p, 'plantao-computador-claro');
      const { frase, desfazer } = await produzir(p);
      assert.match(frase, /^Produzindo .+\.$/);
      assert.doesNotMatch(frase, /folga/, 'a caixinha de sempre');
      await desfazer();
      ok('de plantão, o Chegou abre aberto e a caixinha do Produzir é a de sempre');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 4. no celular, o mesmo ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, LIA, { celular: true });
      assert.equal(await recolhido(p), true, 'no celular, o Chegou recolhido');
      await p.locator('[data-bloco="chegou"] .hoje-bloco-cabeca h2').tap();
      await p.waitForFunction(() => !document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await quieta(p);
      const { frase, desfazer } = await produzir(p);
      assert.match(frase, /Você está de folga hoje\.$/);
      await capturar(p, 'folga-produzir-celular-claro');
      await desfazer();
      ok('no celular, o Chegou recolhido abre com um toque, e o Produzir diz a folga');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 5. com o movimento reduzido, troca direto ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, LIA, { reduzido: true });
      await ouvirADobra(p);
      await p.locator('[data-bloco="chegou"] .hoje-bloco-cabeca h2').click();
      await p.waitForFunction(() => !document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await seta(p).click();
      await p.waitForFunction(() => document.querySelector('[data-bloco="chegou"]')?.hasAttribute('data-recolhido'));
      await p.waitForTimeout(300);
      assert.equal(await animouADobra(p), 0, 'com o movimento reduzido, abre e recolhe sem animar');
      ok('com o movimento reduzido, o Chegou abre e recolhe direto');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 6. as checagens de coerência, no computador e no celular, no claro e no escuro ---------- */
    for (const [celular, modo] of [[false, 'claro'], [false, 'escuro'], [true, 'claro'], [true, 'escuro']]) {
      const lugar = celular ? 'celular' : 'computador';
      const { ctx, p, erros } = await abrir(b, s, LIA, { celular, modo });
      assert.equal(await recolhido(p), true);
      await coerente(p, `o Hoje de folga no ${lugar} ${modo}`);
      if (modo === 'escuro' || celular) await capturar(p, `folga-${lugar}-${modo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    ok('as checagens de coerência com o Chegou recolhido, no computador e no celular, no claro e no escuro');
    await estilos(b, s, false);
    ok('o Clássico no claro');
    console.log('\nTudo certo na folga do Hoje.');
  } finally {
    await b.close();
    await s.descer();
  }
}

module.exports = { rodar };
if (require.main === module)
  rodar().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
