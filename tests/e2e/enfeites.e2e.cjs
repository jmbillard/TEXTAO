// Ponta a ponta dos enfeites de fim de ano (#310, #319), rodado à parte do vitest: `npm run e2e:enfeites`.
//
// Sobe o servidor e o Vite com os dados do e2e do Hoje (hoje/designer.cjs: o Teable e o Trello de mentira, pessoas fictícias)
// e fixa o relógio do navegador (`page.clock`). Confere, no navegador:
// 1. 10/12, sem nada guardado (ligados de fábrica), no computador e no celular: sem o gorro e sem o varal do alto da
//    barra do topo; o Hoje com o varal da cabeça (as lâmpadas piscando cada uma no seu tempo, com o brilho, e uma bola
//    em cada ponto preso do fio, #333) e as bolas do logo; no computador, a neve nas margens do Hoje (#333), fora da
//    mesa, da cabeça e da barra do topo; no celular, sem neve; a Fila e as Produções só com as bolas do logo (nem
//    varal, nem neve, nem a régua da agenda); nenhuma peça cobre um controle do topo, a cabeça do Hoje ou os blocos, e
//    o ponto do meio de cada controle do topo é dele; com o movimento reduzido, a neve parada; na revisão (#343), as
//    bolas do logo inteiras, sem corte e sem a barra do roteiro por cima, no claro e no escuro;
// 2. nos 5 estilos: as bolas do logo, sem o gorro; o Hoje com a neve e uma bola em cada ponto preso; nada coberto;
// 3. 31/12 às 22h: as taças e a contagem ("faltam 2h00 para 2027") na cabeça do Hoje, sem cobrir nada; a Fila sem
//    nada (no Ano Novo não há enfeite pendurado no logo); da Fila, o clique no "Hoje" do menu leva ao Hoje;
// 4. 1º/1: o "2027!" no Hoje;
// 5. o perfil (o de toda tela, aqui o do Hoje) desliga: os enfeites somem na hora (também as bolas do logo),
//    continuam desligados ao recarregar e voltam ao ligar de novo;
// 6. o varal não samba (#335): ao carregar o Hoje e ao trocar o papel no "ver como" do Administrador, as lâmpadas
//    aparecem já no lugar: a posição delas, medida a cada quadro desde que aparecem, é sempre a mesma.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:enfeites
const assert = require('node:assert/strict');
const { montar } = require('./hoje/designer.cjs');
const { bolasCortadas, irAsPreferencias } = require('./coerencia.cjs');
const { variantes, esquemasDaRodada, ESTILOS } = require('./variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:enfeites');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const NATAL = '2026-12-10T15:00:00-03:00';
const DIA_28 = '2026-12-28T10:00:00-03:00';
const DIA_31 = '2026-12-31T22:00:00-03:00';
const DIA_1 = '2027-01-01T10:00:00-03:00';

/** Vai às Preferências da Configuração pelo menu do perfil e devolve o interruptor dos enfeites. */
async function abrirPreferencias(p) {
  await p.locator('.barra-topo .perfil-botao').click();
  await irAsPreferencias(p);
  const interruptor = p.getByRole('switch', { name: /Enfeites de Natal/ });
  await interruptor.waitFor();
  return interruptor;
}

async function abrir(b, s, { quando, hash = '#/', celular = false, email = LIA, reduzido = false }) {
  const ctx = await b.newContext({ ...(reduzido ? { reducedMotion: 'reduce' } : {}), viewport: celular ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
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
  if (await p.locator('.hoje-arranjo').count()) await p.locator('.hoje-grupo').first().waitFor();
  await p.waitForTimeout(700);
}

/** As peças dos enfeites que cobrem um controle do topo, a cabeça do Hoje ou um bloco; e os controles do topo cujo
    ponto do meio não é deles (um enfeite por cima rouba o clique). Vazio é o certo. */
const cobertos = (p) =>
  p.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const pecas = [...document.querySelectorAll('.enfeites :is(.lampada, .bola, .tacas, .contagem-mao, .floco)')].map((e) => ({ e, r: R(e) })).filter((x) => x.r.width > 0);
    const controles = [...document.querySelectorAll('.barra-topo :is(a, button, input), .barra-topo .lupa-do-topo, .barra-topo .perfil, .hoje-cabeca h1, .hoje-grupo')]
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

/** O que sobrou de cada peça que saiu no #319 (o gorro, o varal do topo, os fogos, o confete, a régua da agenda, o
    "2027!" da agenda; a neve voltou no #333, só no Hoje) e as lâmpadas fora da cabeça do Hoje. Vazio é o certo. */
const pecasQueSairam = (p) =>
  p.evaluate(() => {
    const fora = [...document.querySelectorAll('.enfeites :is(.gorro, .estouro, .confete), .dia-rel.virada')].map((e) => e.getAttribute('class'));
    const cabeca = document.querySelector('.hoje-cabeca')?.getBoundingClientRect();
    for (const l of document.querySelectorAll('.enfeites .lampada')) {
      const r = l.getBoundingClientRect();
      // a lâmpada só na linha do título do Hoje (a cabeça), nunca no alto da barra do topo
      if (!cabeca || r.top < cabeca.top - 14 || r.bottom > cabeca.bottom + 24) fora.push(`lâmpada em ${Math.round(r.left)},${Math.round(r.top)}`);
    }
    return fora;
  });

/** A neve do Hoje (#333): quantos flocos e os que saem das margens (sobre a mesa, a cabeça ou a barra do topo). */
const neve = (p) =>
  p.evaluate(() => {
    const flocos = [...document.querySelectorAll('.enfeites .floco')];
    const mesa = document.querySelector('.hoje-arranjo')?.getBoundingClientRect();
    const barra = document.querySelector('.barra-topo')?.getBoundingClientRect();
    const fora = flocos.filter((fl) => {
      const r = fl.getBoundingClientRect();
      return !mesa || !barra || (r.right > mesa.left && r.left < mesa.right) || r.top < barra.bottom;
    }).length;
    return { n: flocos.length, fora };
  });

/** Os pontos presos do varal da cabeça do Hoje (#333): onde um laço do fio acaba e o outro começa, cada um com a bola
    pendurada (o cordão começa ali). Devolve [pontos, sem bola]. */
const pontosPresos = (p) =>
  p.evaluate(() => {
    const pontos = [];
    for (const v of document.querySelectorAll('.pagina.hoje > .enfeites .varal')) {
      const fios = [...v.querySelectorAll('.fio')].map((f) => f.getAttribute('d').match(/-?[\d.]+/g).map(Number));
      for (let i = 1; i < fios.length; i++) pontos.push(fios[i][0]);
    }
    const cordoes = [...document.querySelectorAll('.pagina.hoje > .enfeites .bola .cordao')].map((c) => Number(c.getAttribute('d').match(/-?[\d.]+/)[0]));
    return [pontos.length, pontos.filter((x) => !cordoes.some((c) => Math.abs(c - x) < 0.6)).length];
  });

/** As bolas de fora do logo: no Hoje, só as da cabeça; nas outras telas, nenhuma. Devolve [no logo, fora do logo]. */
const bolas = (p) =>
  p.evaluate(() => {
    const todas = [...document.querySelectorAll('.enfeites .bola')];
    const noLogo = todas.filter((b) => b.closest('.bib-marca .bolas-do-logo')).length;
    return [noLogo, todas.length - noLogo];
  });

/** As lâmpadas piscam cada uma no seu tempo (#319): os ciclos e os começos diferentes, e o brilho na cor de cada uma. */
const pisca = (p) =>
  p.evaluate(() => {
    const ls = [...document.querySelectorAll('.enfeites .lampada')];
    const ciclos = new Set(ls.map((l) => getComputedStyle(l.querySelector('.vidro')).animationDuration));
    const atrasos = new Set(ls.map((l) => getComputedStyle(l.querySelector('.vidro')).animationDelay));
    const brilhos = ls.filter((l) => getComputedStyle(l.querySelector('.halo')).animationName === 'enfeite-brilha' && /^url\(/.test(l.querySelector('.halo').getAttribute('fill'))).length;
    return { n: ls.length, ciclos: ciclos.size, atrasos: atrasos.size, brilhos };
  });

/** As posições das lâmpadas da camada do Hoje (a nova, depois de `marca`), medidas a cada quadro desde que elas aparecem
    até `ms` depois: devolve as posições diferentes vistas (uma só é o certo: o varal apareceu já no lugar). */
const lampadasNoTempo = (p, ms = 1500) =>
  p.evaluate(
    (ms) =>
      new Promise((pronto) => {
        const vistas = [];
        let inicio = 0;
        const medir = () => {
          const camada = document.querySelector('.pagina.hoje > .enfeites:not([data-velha])');
          const ls = camada ? [...camada.querySelectorAll('.lampada')] : [];
          if (ls.length) {
            const pos = ls.map((l) => {
              const r = l.getBoundingClientRect();
              return `${Math.round(r.left)},${Math.round(r.top + scrollY)}`;
            }).join(' ');
            if (vistas[vistas.length - 1] !== pos) vistas.push(pos);
            inicio ||= performance.now();
          }
          if (inicio && performance.now() - inicio > ms) pronto(vistas);
          else requestAnimationFrame(medir);
        };
        medir();
      }),
    ms,
  );

async function rodar() {
  const s = await montar();
  const b = await chromium.launch();
  try {
    /* ---------- 1. o Natal: o Hoje com o varal da cabeça; as outras telas só com as bolas do logo ---------- */
    for (const celular of [false, true]) {
      const onde = celular ? 'no celular' : 'no computador';
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL, celular });
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.lampada');
      assert.equal(await p.locator('.pagina.hoje > .enfeites').getAttribute('data-tema'), 'natal');
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), null, 'nada guardado');
      assert.deepEqual(await pecasQueSairam(p), [], `o Natal no Hoje ${onde}: sem o gorro e sem o varal do topo`);
      const [noLogo, naCabeca] = await bolas(p);
      assert.equal(noLogo, celular ? 1 : 2, 'as bolas do logo');
      assert.ok(naCabeca >= 1, 'as bolas do varal da cabeça');
      const { n, ciclos, atrasos, brilhos } = await pisca(p);
      assert.ok(n >= 4 && ciclos > n / 2 && atrasos > n / 2, `as lâmpadas piscam cada uma no seu tempo (${n}, ${ciclos} ciclos, ${atrasos} começos)`);
      assert.equal(brilhos, n, 'cada lâmpada com o brilho na cor dela');
      const [presos, semBola] = await pontosPresos(p);
      assert.ok(presos >= 1 && semBola === 0, `uma bola em cada ponto preso do fio (${presos} pontos, ${semBola} sem bola)`);
      assert.equal(naCabeca, presos, 'as bolas da cabeça são as dos pontos presos');
      const flocos = await neve(p);
      if (celular) assert.equal(flocos.n, 0, 'no celular, sem neve');
      else assert.ok(flocos.n >= 4 && flocos.fora === 0, `a neve nas margens do Hoje (${flocos.n} flocos, ${flocos.fora} fora delas)`);
      assert.deepEqual(await cobertos(p), [], `o Natal no Hoje ${onde}: nada coberto`);
      ok(`10/12, sem nada guardado: o Hoje ${onde} com o varal da cabeça (piscando, com brilho, uma bola em cada ponto preso)${celular ? ', sem neve' : ', a neve nas margens'} e as bolas do logo, sem gorro nem varal do topo, sem cobrir nada`);
      for (const [hash, nome] of [['#/designer', 'Fila'], ['#/designer/producoes', 'Produções']]) {
        await p.goto(`${s.url}${hash}`);
        await p.locator(`.caminhos-do-topo > a[aria-current="page"][aria-label="${nome}"]`).waitFor();
        await p.locator('.bib-marca .bolas-do-logo .bola').first().waitFor();
        await p.waitForTimeout(700);
        assert.equal(await p.locator('.pagina > .enfeites').count(), 0, `${nome}: sem a camada (nem varal, nem neve, nem régua)`);
        assert.equal(await p.locator('.floco').count(), 0, `${nome}: sem neve`);
        assert.deepEqual(await pecasQueSairam(p), [], `${nome} ${onde}: nada do que saiu`);
        assert.deepEqual(await bolas(p), [celular ? 1 : 2, 0], `${nome} ${onde}: só as bolas do logo`);
        assert.deepEqual(await cobertos(p), [], `o Natal na ${nome} ${onde}: nada coberto`);
        ok(`a ${nome} ${onde} só com as bolas do logo, sem cobrir o topo`);
      }
      // #343: a revisão do roteiro, com a barra do roteiro (presa no alto, com o fundo dela) logo embaixo da barra do
      // topo: as bolas inteiras, sem corte e sem nada por cima, no claro e no escuro, e sem cobrir os controles
      for (const tema of esquemasDaRodada()) {
        await p.emulateMedia({ colorScheme: tema });
        await p.goto(`${s.url}#/r/roteiro-hoje-0`);
        await p.locator('.pagina.editor > .topo').waitFor({ timeout: 30000 });
        await p.locator('.bib-marca .bolas-do-logo .bola').first().waitFor();
        await p.waitForTimeout(700);
        assert.deepEqual(await bolasCortadas(p), [], `a revisão ${onde}, ${tema}: as bolas do logo inteiras`);
        assert.deepEqual(await cobertos(p), [], `a revisão ${onde}, ${tema}: nada coberto`);
      }
      await p.emulateMedia({ colorScheme: null });
      ok(`a revisão ${onde}: as bolas do logo inteiras, por cima da barra do roteiro, nos temas da rodada`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 2. as bolas do logo, sem o gorro, nos 5 estilos ---------- */
    const h = { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' };
    for (const { estilo } of variantes({ estilos: ESTILOS })) {
      assert.equal((await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': estilo }) })).status, 200);
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL, hash: '#/designer' });
      await p.locator('.bib-marca .bolas-do-logo .bola').first().waitFor();
      await p.waitForTimeout(700);
      assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-estilo')), estilo === 'classico' ? null : estilo);
      assert.deepEqual(await pecasQueSairam(p), [], `${estilo}: sem o gorro`);
      assert.deepEqual(await bolas(p), [2, 0], `${estilo}: só as bolas do logo`);
      assert.deepEqual(await cobertos(p), [], `${estilo}: nada coberto`);
      // o Hoje no estilo: a neve nas margens e uma bola em cada ponto preso, sem cobrir nada
      await p.goto(`${s.url}#/`);
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.floco');
      const flocos = await neve(p);
      assert.ok(flocos.n >= 4 && flocos.fora === 0, `${estilo}: a neve nas margens do Hoje (${flocos.n}, ${flocos.fora} fora)`);
      const [presos, semBola] = await pontosPresos(p);
      assert.ok(presos >= 1 && semBola === 0, `${estilo}: uma bola em cada ponto preso`);
      assert.deepEqual(await cobertos(p), [], `${estilo}: nada coberto no Hoje`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    assert.equal((await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': 'classico' }) })).status, 200);
    ok('nos estilos da rodada: as bolas no logo, sem o gorro; o Hoje com a neve e uma bola em cada ponto preso; nada coberto');

    /* ---------- 2b. o movimento reduzido: a neve parada ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL, reduzido: true });
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.floco');
      const parados = await p.evaluate(() => [...document.querySelectorAll('.enfeites .floco')].map((fl) => [getComputedStyle(fl).animationName, getComputedStyle(fl).opacity]));
      assert.ok(parados.length >= 4 && parados.every(([a, o]) => a === 'none' && Number(o) > 0), `a neve parada e à vista: ${JSON.stringify(parados.slice(0, 3))}`);
      assert.deepEqual(erros, []);
      await ctx.close();
      ok('com o movimento reduzido, a neve parada');
    }

    /* ---------- 3. o dia 31: as taças e a contagem na cabeça do Hoje; o clique no "Hoje" ---------- */
    for (const celular of [false, true]) {
      const onde = celular ? 'no celular' : 'no computador';
      const { ctx, p, erros } = await abrir(b, s, { quando: DIA_31, celular });
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.contagem-mao');
      assert.equal(await p.locator('.pagina.hoje > .enfeites').getAttribute('data-tema'), 'ano-novo');
      assert.equal((await p.locator('.enfeites .contagem-mao').innerText()).trim(), 'faltam 2h00 para 2027');
      if (!celular) assert.equal(await p.locator('.enfeites .tacas').count(), 1, 'as taças na cabeça');
      assert.equal(await p.locator('.bolas-do-logo').count(), 0, 'no Ano Novo, nada pendurado no logo');
      assert.deepEqual(await pecasQueSairam(p), [], `o dia 31 no Hoje ${onde}: sem fogos nem confete`);
      assert.deepEqual(await cobertos(p), [], `o dia 31 no Hoje ${onde}: nada coberto`);
      ok(`31/12 às 22h: as taças e a contagem na cabeça do Hoje ${onde}, sem cobrir nada`);
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await p.waitForTimeout(600);
      assert.equal(await p.locator('.enfeites').count(), 0, `o dia 31 na Fila ${onde}: nada`);
      await p.locator('.caminhos-do-topo > a[aria-label="Hoje"]').click();
      await p.locator('.hoje-arranjo').waitFor();
      assert.equal(new URL(p.url()).hash, '#/');
      ok(`a Fila ${onde} sem nada no Ano Novo; o clique no "Hoje" do menu leva ao Hoje`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3b. de 26 a 30, no celular: as taças na linha do título, à direita, sem abrir linha própria ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: DIA_28, celular: true });
      await p.locator('.hoje-arranjo').waitFor();
      for (const width of [320, 390, 700]) {
        await p.setViewportSize({ width, height: 844 });
        await desenhada(p, '.tacas');
        const m = await p.evaluate(() => {
          const h1 = document.querySelector('.hoje-cabeca h1');
          const textos = [];
          const andar = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
          for (let n = andar.nextNode(); n; n = andar.nextNode()) {
            const r = document.createRange();
            r.selectNodeContents(n);
            textos.push(...r.getClientRects());
          }
          const t = document.querySelector('.enfeites .tacas').getBoundingClientRect();
          const linha = h1.getBoundingClientRect();
          return {
            cobre: textos.some((q) => q.right > t.left && q.left < t.right && q.bottom > t.top && q.top < t.bottom),
            naLinha: t.top >= linha.top - 2 && t.bottom <= linha.top + 40,
            naTela: t.right <= innerWidth,
            embaixo: getComputedStyle(document.querySelector('.hoje-cabeca')).paddingBottom,
          };
        });
        assert.deepEqual(m, { cobre: false, naLinha: true, naTela: true, embaixo: '0px' }, `28/12 a ${width} px`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
      ok('28/12 no celular: as taças na linha do título, de 320 a 700 px, sem cobrir a data');
    }

    /* ---------- 4. o dia 1º: o ano novo ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: DIA_1 });
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.contagem-mao');
      assert.equal((await p.locator('.enfeites .contagem-mao').innerText()).trim(), '2027!');
      assert.deepEqual(await pecasQueSairam(p), [], 'o dia 1º no Hoje: nada do que saiu');
      assert.deepEqual(await cobertos(p), [], 'o dia 1º no Hoje: nada coberto');
      ok('1º/1: o "2027!" no Hoje');
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await p.waitForTimeout(600);
      assert.equal(await p.locator('.enfeites, .dia-rel.virada').count(), 0, 'o dia 1º na Fila: nada (nem o "2027!" da agenda)');
      ok('1º/1: a Fila sem nada');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 5. as Preferências desligam, e fica desligado ao recarregar ---------- */
    {
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL });
      await p.locator('.hoje-arranjo').waitFor();
      await desenhada(p, '.lampada');
      const escolha = await abrirPreferencias(p);
      assert.equal(await escolha.getAttribute('aria-checked'), 'true', 'ligados de fábrica');
      await escolha.click();
      await p.waitForFunction(() => localStorage.getItem('promeiro.enfeites') === 'desligados');
      await p.goBack();
      await p.locator('.hoje-arranjo').waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.enfeites').count(), 0, 'nem a cabeça nem as bolas do logo');
      ok('as Preferências desligam: de volta ao Hoje, sem os enfeites, também sem as bolas do logo');
      await p.reload();
      await p.locator('.hoje-arranjo').waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.enfeites').count(), 0, 'desligados depois de recarregar');
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), 'desligados');
      await p.goto(`${s.url}#/designer`);
      await p.locator('.caminhos-do-topo > a[aria-current="page"][aria-label="Fila"]').waitFor();
      await p.waitForTimeout(800);
      assert.equal(await p.locator('.enfeites').count(), 0, 'desligados também na Fila');
      ok('continuam desligados ao recarregar, no Hoje e na Fila');
      await (await abrirPreferencias(p)).click();
      await p.goBack();
      await p.locator('.bib-marca .bolas-do-logo .bola').first().waitFor();
      assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.enfeites')), null);
      ok('ligados de novo, voltam e nada fica guardado');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    /* ---------- 6. o varal não samba (#335): ao carregar e ao trocar o papel no "ver como" ---------- */
    for (const celular of [false, true]) {
      const onde = celular ? 'no celular' : 'no computador';
      const { ctx, p, erros } = await abrir(b, s, { quando: NATAL, celular, email: CHEFE });
      const naCarga = await lampadasNoTempo(p);
      assert.equal(naCarga.length, 1, `${onde}, ao carregar: o varal aparece já no lugar (${naCarga.length} posições: ${naCarga.join(' → ')})`);
      for (const papel of ['Designer', 'Editor', 'Administrador']) {
        await p.evaluate(() => document.querySelectorAll('.pagina.hoje > .enfeites').forEach((e) => e.setAttribute('data-velha', '')));
        await p.locator('.barra-topo .seletor-area').click();
        await p.locator('.areas-menu .area-item', { hasText: papel }).first().click();
        const naTroca = await lampadasNoTempo(p);
        assert.equal(naTroca.length, 1, `${onde}, ver como ${papel}: o varal aparece já no lugar (${naTroca.length} posições: ${naTroca.join(' → ')})`);
      }
      // e continua piscando, com uma bola em cada ponto preso
      const { n, ciclos } = await pisca(p);
      assert.ok(n >= 4 && ciclos > n / 2, 'o pisca-pisca depois das trocas');
      const [presos, semBola] = await pontosPresos(p);
      assert.ok(presos >= 1 && semBola === 0, 'uma bola em cada ponto preso depois das trocas');
      assert.deepEqual(erros, []);
      await ctx.close();
      ok(`o varal ${onde} não samba: ao carregar e ao trocar o papel no "ver como", as lâmpadas aparecem já no lugar`);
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
