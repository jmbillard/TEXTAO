// No celular só a rolagem vertical fica liberada: a página e as camadas que rolam na vertical (o card aberto, a conversa,
// o Hoje, a Fila, as Produções, a Pauta, as Campanhas, os Roteiros) não andam para o lado, e nada passa da largura da
// janela (em 390 e em 360 px; #638: e de 601 a 768 px, a janela estreita do computador, no Clássico e no Retrô, com os seis caminhos da coordenação no
// topo; #639: o "Ver como" a pelo menos 4 px do logo). O que rola de lado de propósito (a faixa da Dock e o quadro das
// Produções deitado) segue rolando. iPhone 13 emulado pelo Chromium, tema claro; não é um iPhone de verdade.
// `NODE_PATH=$(npm root -g) npm run -s e2e:sem-rolagem-lateral`
const assert = require('node:assert/strict');
const { montar, abrir, devices, LIA, CHEFE } = require('./producoes/comum.cjs');
const { abrirCard, assentou, depoisDosPedidos } = require('./chegar.cjs');
const { dedoDeLado } = require('./coerencia.cjs');
const { subirADemonstracao, subirOVite, abrir: abrirNaDemo } = require('./demonstracao.e2e.cjs');

const ADMIN_DA_DEMO = 'bento.aguiar@exemplo.com';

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

/** Os enfeites de fim de ano redesenham depois de as peças pararem (8 quadros, no Enfeites.tsx), o que não é uma
    animação: espera o desenho ficar igual por mais quadros do que isso. */
const enfeitesParados = (p) => p.evaluate(async () => {
  const desenho = () => [...document.querySelectorAll('.enfeites')].map((e) => e.outerHTML).join('');
  for (let antes = null, parados = 0; parados < 20; ) {
    await new Promise(requestAnimationFrame);
    const agora = desenho();
    parados = agora === antes ? parados + 1 : 0;
    antes = agora;
  }
});

async function semLado(p, onde) {
  await p.evaluate(() => { scrollBy(300, 0); });
  await empurrarDeLado(p, { x: 195, y: 400 });
  const l = await lateral(p);
  assert.equal(l.x, 0, `${onde}: a página não anda para o lado`);
  assert.equal(l.doc, 0, `${onde}: o documento não anda para o lado`);
  assert.deepEqual(l.camadas, [], `${onde}: nenhuma camada anda para o lado`);
}

/** A barra do topo na janela estreita: o contorno do foco do perfil cabe nela (#638, R635-10), e (#640) nada fica por cima
    de nada: o último caminho acaba antes das bolinhas de quem está com a fila aberta, e elas, inteiras, antes da lupa. */
async function aBarraCabe(p, onde) {
  // o recuo dos caminhos leva 0,5 s para chegar ao da largura nova: mede com a barra parada
  await p.waitForFunction(() => !document.querySelector('.barra-topo').getAnimations({ subtree: true }).some((a) => a instanceof CSSTransition));
  await p.locator('.barra-topo .perfil-botao').focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  const m = await p.evaluate(() => {
    const e = document.activeElement;
    const c = getComputedStyle(e);
    const caixas = (s) => [...document.querySelectorAll(`.barra-topo ${s}`)].map((x) => x.getBoundingClientRect());
    const bolinhas = caixas('.na-fila .presente:not([hidden])');
    return {
      perfil: e.matches('.perfil-botao:focus-visible'),
      contorno: e.getBoundingClientRect().right + parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset),
      barra: document.querySelector('.barra-topo').getBoundingClientRect().right,
      caminhos: caixas('.caminhos-do-topo > a').at(-1).right,
      primeira: bolinhas[0]?.left ?? null,
      ultima: bolinhas.at(-1)?.right ?? null,
      larguras: bolinhas.map((b) => b.width),
      lupa: caixas('.lupa-do-topo')[0].left,
    };
  });
  assert.ok(m.perfil, `${onde}: o foco do teclado no perfil`);
  assert.ok(m.contorno <= m.barra, `${onde}: o contorno do foco do perfil cabe na barra (${m.contorno} > ${m.barra})`);
  assert.ok(m.caminhos <= (m.primeira ?? m.lupa) + 0.5, `${onde}: os caminhos acabam em ${m.caminhos}, por cima do que vem depois (${m.primeira ?? m.lupa})`);
  if (m.ultima !== null) {
    assert.ok(m.ultima <= m.lupa + 0.5, `${onde}: a última bolinha acaba em ${m.ultima}, por cima da lupa (${m.lupa})`);
    assert.ok(m.larguras.every((l) => l === m.larguras[0] && l >= 28), `${onde}: as bolinhas inteiras (${m.larguras})`);
  }
  await p.locator('.barra-topo .perfil-botao').blur();
}
/** Os Filmes ligados: o sétimo caminho no topo. */
async function comOsFilmes(ctx, p) {
  await ctx.route((u) => u.pathname === '/api/eu', async (r) => {
    const resposta = await r.fetch();
    await r.fulfill({ response: resposta, json: { ...(await resposta.json()), filmes: true } });
  });
  await p.reload();
  await p.locator('.barra-topo .topo-filmes').waitFor();
}
const ESTREITAS = [601, 621, 646, 681, 760];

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
      // #640: com os Filmes ligados são sete caminhos; os de nome comprido, abertos, não empurram o perfil para fora
      for (const [quem, email, telas, filmes] of [
        ['a Chefe', CHEFE, ['o Hoje', 'a Pauta', 'as Produções', 'os Roteiros', 'as Campanhas']],
        ['a Lia', LIA, ['as Campanhas']],
        ['a Chefe com os Filmes', CHEFE, ['as Produções', 'os Roteiros', 'as Campanhas'], true],
      ]) {
        const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 650, height: 900 }, colorScheme: 'light' }, 'hoje', { email, estilo });
        if (filmes) {
          await comOsFilmes(ctx, p);
        }
        await p.locator('.hoje-grupo').first().waitFor();
        await assentou(p);
        for (const [nome, hash] of TELAS.filter(([n]) => telas.includes(n))) {
          await depoisDosPedidos(p, () => p.evaluate((h) => { location.hash = h; }, hash));
          for (const largura of filmes ? [601, 621, 650, 681, 760] : [601, 620, 621, 650, 680, 681, 700, 760, 761, 767, 768]) {
            await p.setViewportSize({ width: largura, height: 900 });
            await assentou(p);
            await enfeitesParados(p);
            achados[`${largura} ${estilo} ${quem} ${nome}`] = await p.evaluate(passamDaLargura);
            assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${estilo} ${largura}: ${nome}, com ${quem}, não rola para o lado`);
            // #639: o "Ver como" (só da administradora) não passa por cima do logo
            const folga = await p.evaluate(() => {
              const verComo = document.querySelector('.barra-topo .seletor-area');
              return verComo && verComo.getBoundingClientRect().left - document.querySelector('.barra-topo .marca-hoje').getBoundingClientRect().right;
            });
            if (email === CHEFE) assert.ok(folga !== null, `${estilo} ${largura}: ${nome}: a Chefe tem o "Ver como"`);
            if (folga !== null) assert.ok(folga >= 4, `${estilo} ${largura}: ${nome}, com ${quem}: o "Ver como" a ${folga} px do logo (no mínimo 4)`);
            await aBarraCabe(p, `${estilo} ${largura}: ${nome}, com ${quem}`);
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
    // #640: a Fila aberta com os sete caminhos, o número de três dígitos e três colegas com a fila aberta
    for (const estilo of ['classico', 'retro']) {
      const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 760, height: 900 }, colorScheme: 'light' }, 'fila', { email: CHEFE, estilo });
      await comOsFilmes(ctx, p);
      // só a leitura que conta a fila (`soSemCard`): a lista da tela fica como está
      await ctx.route((u) => u.pathname === '/api/roteiros' && u.searchParams.get('soSemCard') === '1', (r) =>
        r.fulfill({ json: Array.from({ length: 135 }, (_, i) => ({ id: `na-fila-${i}`, meta: { claquete: `CHAMADA_${i}`, titulo: '', status: 'rascunho' }, atualizadoEm: new Date().toISOString() })) }),
      );
      await p.reload();
      await p.locator('.barra-topo .caminho-conta .texto-da-bolinha', { hasText: '135' }).first().waitFor({ state: 'attached' });
      const colegas = [];
      for (const quantos of [0, 1, 3]) {
        while (colegas.length < quantos) colegas.push(await abrir(c.navegador, c.url, {}, 'fila', { email: `colega${colegas.length}@exemplo.com` }));
        await p.waitForFunction((n) => (document.querySelector('.barra-topo .na-fila')?.getAttribute('aria-label').split(', ').length ?? 0) === n, quantos);
        for (const largura of ESTREITAS) {
          await p.setViewportSize({ width: largura, height: 900 });
          await p.waitForTimeout(300);
          const onde = `${largura} ${estilo} a Fila com ${quantos} colega(s)`;
          achados[onde] = await p.evaluate(passamDaLargura);
          await aBarraCabe(p, onde);
        }
      }
      if (estilo === 'classico') assert.match(await p.locator('.barra-topo .na-fila').getAttribute('aria-label'), /^Também com a fila aberta: /, 'os nomes de quem está na fila para o leitor de tela');
      assert.deepEqual(erros, [], `${estilo}: a Fila sem erro na página`);
      for (const x of [...colegas, { ctx }]) await x.ctx.close();
    }
    // #640: a demonstração, com a etiqueta ao lado do logo e os seis caminhos do administrador
    {
      const demo = await subirADemonstracao();
      const vite = await subirOVite(demo.porta);
      try {
        const { ctx, p, erros } = await abrirNaDemo(c.navegador, vite.url, '#/', ADMIN_DA_DEMO, { viewport: { width: 760, height: 900 } });
        for (const [nome, hash] of TELAS.filter(([n]) => ['a Fila', 'as Produções', 'os Roteiros', 'as Campanhas'].includes(n))) {
          await p.evaluate((h) => { location.hash = h; }, hash);
          await p.waitForTimeout(1200);
          await p.locator('.barra-topo .etiqueta-da-demo').waitFor();
          for (const largura of ESTREITAS) {
            await p.setViewportSize({ width: largura, height: 900 });
            await p.waitForTimeout(300);
            const onde = `${largura} a demonstração, ${nome}`;
            achados[onde] = await p.evaluate(passamDaLargura);
            assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${onde}: não rola para o lado`);
            await aBarraCabe(p, onde);
          }
        }
        assert.deepEqual(erros, [], 'a demonstração sem erro na página');
        await ctx.close();
      } finally {
        await vite.descer();
        await demo.descer();
      }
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
