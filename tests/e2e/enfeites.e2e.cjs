// Ponta a ponta dos enfeites de fim de ano (#310), rodado à parte do vitest: `npm run e2e:enfeites`.
//
// Sobe o servidor e o Vite com os dados do e2e do Hoje (inicio.cjs: o Teable e o Trello de mentira, pessoas fictícias)
// e fixa o relógio do navegador (`page.clock`). Confere, no navegador:
// 1. 10/12, sem nada guardado: os enfeites de Natal estão no Hoje (ligados de fábrica), no computador e no celular, e
//    continuam na Fila; nenhuma peça cobre um controle do topo (o menu, #305, a lupa e o perfil), a cabeça do Hoje ou
//    os blocos, e o ponto do meio de cada controle do topo é dele (nenhum enfeite rouba o clique);
// 2. 31/12 às 22h: as taças e a contagem ("faltam 2h00 para 2027") no Hoje, sem cobrir nada; da Fila, o clique no
//    "Hoje" do menu leva ao Hoje;
// 3. 1º/1: o "2027!" no Hoje;
// 4. o perfil (o de toda tela, aqui o do Hoje) desliga: os enfeites somem na hora, continuam desligados ao recarregar
//    e voltam ao ligar de novo.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:enfeites
const assert = require('node:assert/strict');
const { montar } = require('./inicio.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:enfeites');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const NATAL = '2026-12-10T15:00:00-03:00';
const DIA_31 = '2026-12-31T22:00:00-03:00';
const DIA_1 = '2027-01-01T10:00:00-03:00';

async function abrir(b, s, { quando, hash = '#/', celular = false }) {
  const ctx = await b.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date(quando));
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 15000 });
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);

/** A camada desenhada: a peça na camada e a página assentada (a camada redesenha 220 ms depois que algo muda). */
async function desenhada(p, peca) {
  await p.locator(`.enfeites ${peca}`).first().waitFor({ state: 'attached', timeout: 10000 });
  if (await p.locator('.hoje-mesa').count()) await p.locator('.hoje-resumo').waitFor();
  await p.waitForTimeout(700);
}

/** As peças dos enfeites que cobrem um controle do topo, a cabeça do Hoje ou um bloco; e os controles do topo cujo
    ponto do meio não é deles (um enfeite por cima rouba o clique). Vazio é o certo. */
const cobertos = (p) =>
  p.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const pecas = [...document.querySelectorAll('.enfeites :is(.lampada, .bola, .tacas, .contagem-mao, .estouro, .floco, .confete .pedaco)')].map((e) => ({ e, r: R(e) })).filter((x) => x.r.width > 0);
    const controles = [...document.querySelectorAll('.barra-topo :is(a, button, input), .barra-topo .lupa-do-topo, .barra-topo .perfil, .hoje-cabeca h1, .hoje-resumo > *, .hoje-bloco')]
      .filter((e) => !e.closest('.bib-marca'))
      .map((e) => ({ e, r: R(e) }))
      .filter((x) => x.r.width > 0 && x.r.height > 0);
    const nome = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}"`;
    const fora = [];
    for (const pc of pecas)
      for (const c of controles) {
        const ix = Math.min(pc.r.right, c.r.right) - Math.max(pc.r.left, c.r.left);
        const iy = Math.min(pc.r.bottom, c.r.bottom) - Math.max(pc.r.top, c.r.top);
        if (ix > 1 && iy > 1) fora.push(`${pc.e.getAttribute('class')} sobre ${nome(c.e)}`);
      }
    for (const c of controles.filter((x) => x.e.closest('.barra-topo'))) {
      const no = document.elementFromPoint(c.r.left + c.r.width / 2, c.r.top + c.r.height / 2);
      if (no && no.closest('.enfeites')) fora.push(`o meio de ${nome(c.e)} é do enfeite`);
    }
    return [...new Set(fora)];
  });

async function rodar() {
  const s = await montar();
  const b = await chromium.launch();
  try {
    /* ---------- 1. o Natal, ligado de fábrica, no Hoje e na Fila ---------- */
    for (const celular of [false, true]) {
      const onde = celular ? 'no celular' : 'no computador';
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL, celular });
      await p.locator('.hoje-mesa').waitFor();
      await desenhada(p, '.gorro');
      assert.equal(await p.locator('.pagina.hoje > .enfeites').getAttribute('data-tema'), 'natal');
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), null, 'nada guardado');
      assert.ok((await p.locator('.enfeites .bola').count()) >= 1, 'as bolas');
      if (!celular) assert.ok((await p.locator('.enfeites .lampada').count()) > 0, 'o varal');
      assert.deepEqual(await cobertos(p), [], `o Natal no Hoje ${onde}: nada coberto`);
      ok(`10/12, sem nada guardado: o Natal no Hoje ${onde}, sem cobrir o menu, a lupa, o perfil nem os blocos`);
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await desenhada(p, '.gorro');
      assert.equal(await p.locator('.pagina > .enfeites').getAttribute('data-tema'), 'natal');
      assert.deepEqual(await cobertos(p), [], `o Natal na Fila ${onde}: nada coberto`);
      ok(`a Fila continua com o Natal ${onde}, sem cobrir o topo`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 2. o dia 31: as taças e a contagem; o clique no "Hoje" ---------- */
    for (const celular of [false, true]) {
      const onde = celular ? 'no celular' : 'no computador';
      const { ctx, p, erros } = await abrir(b, s, { quando: DIA_31, celular });
      await p.locator('.hoje-mesa').waitFor();
      await desenhada(p, '.tacas');
      assert.equal(await p.locator('.pagina.hoje > .enfeites').getAttribute('data-tema'), 'ano-novo');
      assert.equal((await p.locator('.enfeites .contagem-mao').innerText()).trim(), 'faltam 2h00 para 2027');
      assert.deepEqual(await cobertos(p), [], `o dia 31 no Hoje ${onde}: nada coberto`);
      ok(`31/12 às 22h: as taças e a contagem no Hoje ${onde}, sem cobrir nada`);
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await p.locator('.enfeites').waitFor({ state: 'attached' });
      await p.waitForTimeout(600);
      assert.deepEqual(await cobertos(p), [], `o dia 31 na Fila ${onde}: nada coberto`);
      await p.locator('.caminhos-do-topo > a[aria-label="Hoje"]').click();
      await p.locator('.hoje-mesa').waitFor();
      assert.equal(new URL(p.url()).hash, '#/');
      ok(`da Fila, o clique no "Hoje" do menu leva ao Hoje ${onde} (as taças não roubam o clique)`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3. o dia 1º: o ano novo ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: DIA_1 });
      await p.locator('.hoje-mesa').waitFor();
      await desenhada(p, '.contagem-mao');
      assert.equal((await p.locator('.enfeites .contagem-mao').innerText()).trim(), '2027!');
      assert.deepEqual(await cobertos(p), [], 'o dia 1º no Hoje: nada coberto');
      ok('1º/1: o "2027!" no Hoje');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 4. o perfil desliga, e fica desligado ao recarregar ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL });
      await p.locator('.hoje-mesa').waitFor();
      await desenhada(p, '.gorro');
      await p.locator('.barra-topo .perfil-botao').click();
      const escolha = p.getByRole('radiogroup', { name: 'Enfeites' });
      await escolha.waitFor();
      assert.equal(await escolha.getByRole('radio', { name: 'Ligados', exact: true }).getAttribute('aria-checked'), 'true');
      await escolha.getByRole('radio', { name: 'Desligados' }).click();
      await p.locator('.enfeites').waitFor({ state: 'detached' });
      ok('o perfil do Hoje desliga: os enfeites somem na hora');
      await p.reload();
      await p.locator('.hoje-mesa').waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.enfeites').count(), 0, 'desligados depois de recarregar');
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), 'desligados');
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.enfeites').count(), 0, 'desligados também na Fila');
      ok('continuam desligados ao recarregar, no Hoje e na Fila');
      await p.locator('.barra-topo .perfil-botao').click();
      await p.getByRole('radiogroup', { name: 'Enfeites' }).getByRole('radio', { name: 'Ligados', exact: true }).click();
      await desenhada(p, '.gorro');
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), null);
      ok('ligados de novo, voltam e nada fica guardado');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    console.log('\nTudo certo com os enfeites.');
  } finally {
    await b.close();
    await s.descer();
  }
}

rodar().catch((e) => {
  console.error(e);
  process.exit(1);
});
