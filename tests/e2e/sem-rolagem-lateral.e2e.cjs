// No celular só a rolagem vertical fica liberada: a página e as camadas que rolam na vertical (o card aberto, a conversa,
// o Hoje, a Fila, as Produções, a Pauta, as Campanhas, os Roteiros) não andam para o lado, e nada passa da largura da
// janela (em 390 e em 360 px; #638: e de 601 a 768 px, a janela estreita do computador, no Clássico e no Retrô, com os seis caminhos da coordenação no
// topo; #639: o "Ver como" a pelo menos 4 px do logo). O que rola de lado de propósito (a faixa da Dock e o quadro das
// Produções deitado) segue rolando. iPhone 13 emulado pelo Chromium, tema claro; não é um iPhone de verdade.
// `NODE_PATH=$(npm root -g) npm run -s e2e:sem-rolagem-lateral`
const assert = require('node:assert/strict');
const { montar, abrir, devices, LIA, CHEFE } = require('./producoes/comum.cjs');
const { abrirCard } = require('./chegar.cjs');
const { dedoDeLado } = require('./coerencia.cjs');

const TELAS = [['o Hoje', '#/'], ['a Fila', '#/designer'], ['as Produções', '#/designer/producoes'], ['a Pauta', '#/pauta'], ['as Campanhas', '#/campanhas'], ['os Roteiros', '#/roteiros'], ['a revisão', '#/editor']];

/** Os elementos visíveis cuja borda direita passa da janela, fora dos que rolam de lado de propósito (e a dos próprios rolos). */
const passamDaLargura = () => {
  const L = innerWidth;
  const rolaDeLado = (e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowX);
  const fora = [];
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= L + 0.5) continue;
    // a cópia escondida que mede o caminho (`visibility: hidden`) não aparece
    if (getComputedStyle(e).visibility === 'hidden') continue;
    let a = e.parentElement;
    let dentro = false;
    while (a && a !== document.body) {
      if (rolaDeLado(a) && a.getBoundingClientRect().right <= L + 0.5) { dentro = true; break; }
      a = a.parentElement;
    }
    if (!dentro) fora.push(`${e.tagName.toLowerCase()}.${String(e.className).trim().replace(/\s+/g, '.').slice(0, 50)} (${Math.round(r.right)})`);
  }
  return fora;
};

/** A rolagem da página e a das camadas que só rolam na vertical (as faixas que rolam de lado de propósito ficam de fora). */
const lateral = (p) => p.evaluate(() => ({
  x: scrollX,
  doc: document.documentElement.scrollLeft,
  camadas: [...document.querySelectorAll('body *')].filter((e) => /auto|scroll|hidden/.test(getComputedStyle(e).overflowY) && !/auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollLeft !== 0).map((e) => `${e.className} ${e.scrollLeft}`),
}));

/** Um gesto de lado (o dedo e a roda) em cima de `ponto`. */
async function empurrarDeLado(p, ponto) {
  await dedoDeLado(p, { x: ponto.x + 120, y: ponto.y }, { x: ponto.x - 120, y: ponto.y });
  await p.mouse.move(ponto.x, ponto.y);
  await p.mouse.wheel(220, 0);
  await p.waitForTimeout(250);
}

async function semLado(p, onde) {
  await p.evaluate(() => { scrollBy(300, 0); });
  await empurrarDeLado(p, { x: 195, y: 400 });
  const l = await lateral(p);
  assert.equal(l.x, 0, `${onde}: a página não anda para o lado`);
  assert.equal(l.doc, 0, `${onde}: o documento não anda para o lado`);
  assert.deepEqual(l.camadas, [], `${onde}: nenhuma camada anda para o lado`);
}

(async () => {
  const c = await montar();
  let falhou = false;
  const achados = {};
  try {
    for (const largura of [390, 360]) {
      const aparelho = { ...devices['iPhone 13'], viewport: { width: largura, height: 780 } };
      const { ctx, p, erros } = await abrir(c.navegador, c.url, { ...aparelho, colorScheme: 'light' }, 'hoje', { email: LIA });
      await p.waitForTimeout(1200);
      const conferir = async (onde) => {
        achados[`${largura} ${onde}`] = await p.evaluate(passamDaLargura);
        await semLado(p, `${largura}: ${onde}`);
      };
      for (const [nome, hash] of TELAS) {
        await p.evaluate((h) => { location.hash = h; }, hash);
        await p.waitForTimeout(1200);
        await conferir(nome);
        if (hash === '#/designer/producoes') {
          // a faixa da Dock rola de lado de propósito
          const faixa = p.locator('.dock-faixa').first();
          if (await faixa.count()) {
            const b = await faixa.boundingBox();
            await dedoDeLado(p, { x: b.x + b.width - 30, y: b.y + b.height / 2 }, { x: b.x + 30, y: b.y + b.height / 2 });
            await p.waitForTimeout(300);
            assert.ok((await faixa.evaluate((e) => e.scrollLeft)) > 0, `${largura}: a faixa da Dock ainda rola de lado`);
            await faixa.evaluate((e) => { e.scrollLeft = 0; });
          }
          await abrirCard(p, { claquete: 'Festa na Praça' });
          await p.getByRole('dialog').locator('.cu-area').waitFor();
          await p.waitForTimeout(900);
          await conferir('o card aberto');
          const lado = p.locator('.cu-rola, .card-aberto-rolar').first();
          const b = await lado.boundingBox();
          await empurrarDeLado(p, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
          assert.equal(await lado.evaluate((e) => e.scrollLeft), 0, `${largura}: a camada do card não anda para o lado`);
          // a conversa do card
          const conversa = p.locator('.cu-conversa').first();
          if (await conversa.count()) {
            await conversa.click();
            await p.locator('.conversa-lista').waitFor();
            await p.waitForTimeout(600);
            await conferir('a conversa do card');
            const cb = await p.locator('.conversa-lista').boundingBox();
            await empurrarDeLado(p, { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 });
            assert.equal(await p.locator('.conversa-lista').evaluate((e) => e.scrollLeft), 0, `${largura}: a conversa não anda para o lado`);
          }
          await p.keyboard.press('Escape');
          await p.waitForTimeout(400);
        }
      }
      assert.deepEqual(erros, [], `${largura}: sem erro na página`);
      await ctx.close();
    }
    // #638: de 601 a 760 px, a janela estreita do computador, com a barra do topo cheia (os seis caminhos e o "Ver como"
    // da Chefe; a Lia nas Campanhas, o caminho aberto mais longo): nada passa da largura e a página não anda para o lado.
    // #639: também no Retrô, de letra mais larga, até 768 px (o tablet em pé)
    for (const estilo of ['classico', 'retro']) {
      for (const [quem, email, telas] of [['a Chefe', CHEFE, ['o Hoje', 'a Pauta', 'as Produções', 'os Roteiros', 'as Campanhas']], ['a Lia', LIA, ['as Campanhas']]]) {
        const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 650, height: 900 }, colorScheme: 'light' }, 'hoje', { email, estilo });
        await p.waitForTimeout(1200);
        for (const [nome, hash] of TELAS.filter(([n]) => telas.includes(n))) {
          await p.evaluate((h) => { location.hash = h; }, hash);
          await p.waitForTimeout(1200);
          for (const largura of [601, 620, 621, 650, 680, 681, 700, 760, 761, 767, 768]) {
            await p.setViewportSize({ width: largura, height: 900 });
            await p.waitForTimeout(300);
            achados[`${largura} ${estilo} ${quem} ${nome}`] = await p.evaluate(passamDaLargura);
            assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${estilo} ${largura}: ${nome}, com ${quem}, não rola para o lado`);
            // #639: o "Ver como" (só da administradora) não passa por cima do logo
            const folga = await p.evaluate(() => {
              const verComo = document.querySelector('.barra-topo .seletor-area');
              return verComo && verComo.getBoundingClientRect().left - document.querySelector('.barra-topo .marca-hoje').getBoundingClientRect().right;
            });
            if (email === CHEFE) assert.ok(folga !== null, `${estilo} ${largura}: ${nome}: a Chefe tem o "Ver como"`);
            if (folga !== null) assert.ok(folga >= 4, `${estilo} ${largura}: ${nome}, com ${quem}: o "Ver como" a ${folga} px do logo (no mínimo 4)`);
            // o clip da barra não corta o contorno do foco do perfil (#638, R635-10: a Chefe em Campanhas, a 601 px)
            await p.locator('.barra-topo .perfil-botao').focus();
            await p.keyboard.press('Shift+Tab');
            await p.keyboard.press('Tab');
            const foco = await p.evaluate(() => {
              const e = document.activeElement;
              const c = getComputedStyle(e);
              return { perfil: e.matches('.perfil-botao:focus-visible'), contorno: e.getBoundingClientRect().right + parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset), barra: document.querySelector('.barra-topo').getBoundingClientRect().right };
            });
            assert.ok(foco.perfil, `${estilo} ${largura}: ${nome}, com ${quem}: o foco do teclado no perfil`);
            assert.ok(foco.contorno <= foco.barra, `${estilo} ${largura}: ${nome}, com ${quem}: o contorno do foco do perfil cabe na barra (${foco.contorno} > ${foco.barra})`);
            await p.locator('.barra-topo .perfil-botao').blur();
          }
        }
        assert.deepEqual(erros, [], `${estilo} 601 a 768: sem erro na página, com ${quem}`);
        await ctx.close();
      }
    }
    // #643: a Vitrine e o Sistema nas larguras do meio
    {
      const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 650, height: 900 }, colorScheme: 'light' }, '#/vitrine', { email: CHEFE, estilo: 'classico' });
      await p.locator('#peca-MenuDeContexto').waitFor();
      await p.waitForTimeout(1500);
      for (const largura of [390, 601, 650, 670, 768, 901, 1024, 1170, 1440]) {
        await p.setViewportSize({ width: largura, height: 900 });
        await p.waitForTimeout(300);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${largura}: a Vitrine não rola para o lado`);
      }
      await p.evaluate(() => { location.hash = '#/configuracao/sistema'; });
      await p.locator('.cfg-tabelas').waitFor();
      // o pior caso: o código comprido e a tabela renomeada no Teable
      await p.locator('.cfg-tabelas .cfg-tudo-l').first().evaluate((l) => {
        l.querySelector('code').textContent = 'atracoes_da_programacao';
        l.querySelector('.cfg-tudo-como').textContent = 'pelo id (renomeada no Teable)';
      });
      for (const largura of [390, 650, 768, 1024, 1440]) {
        await p.setViewportSize({ width: largura, height: 900 });
        await p.waitForTimeout(300);
        const linhas = await p.locator('.cfg-tabelas code').first().evaluate((e) => e.getClientRects().length);
        assert.ok(linhas <= 2, `${largura}: o código da tabela não quebra letra por letra (${linhas} linhas)`);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${largura}: o Sistema não rola para o lado`);
      }
      assert.deepEqual(erros, [], 'a Vitrine e o Sistema: sem erro na página');
      await ctx.close();
    }
    // o celular deitado: o quadro das Produções ainda rola de lado, e a página não
    {
      const deitado = { ...devices['iPhone 13 landscape'], colorScheme: 'light' };
      const { ctx, p } = await abrir(c.navegador, c.url, deitado, 'producoes', { email: LIA });
      await p.locator('.quadro-grade').first().waitFor();
      await p.waitForTimeout(900);
      const grade = p.locator('.quadro-grade').first();
      if (await grade.evaluate((e) => e.scrollWidth > e.clientWidth + 1)) {
        const b = await grade.boundingBox();
        await dedoDeLado(p, { x: b.x + b.width - 40, y: b.y + 60 }, { x: b.x + 40, y: b.y + 60 });
        await p.waitForTimeout(300);
        assert.ok((await grade.evaluate((e) => e.scrollLeft)) > 0, 'deitado: o quadro das Produções ainda rola de lado');
      }
      assert.equal(await p.evaluate(() => scrollX), 0, 'deitado: a página não anda para o lado');
      await ctx.close();
    }
    for (const [onde, lista] of Object.entries(achados)) console.log(lista.length ? `passa da largura em ${onde}: ${lista.slice(0, 8).join(' | ')}` : `ok ${onde}`);
    const todos = Object.values(achados).flat();
    assert.deepEqual(todos, [], 'nada passa da largura da janela');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
