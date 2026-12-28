// Ponta a ponta da revisão do roteiro na língua do app (#331), rodado à parte do vitest: `npm run e2e:revisao-no-topo`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios, nada sai para a rede). Um roteiro
// fictício da Lia, aberto na revisão (#/r/…), no computador e no celular, no claro e no escuro. Confere:
// 1. a barra do topo do app (o logo, os caminhos, a lupa e o perfil) em cima da barra do roteiro, com um logo só;
// 2. o salvo na `BolinhaDeEstado` (a marca de salvo da folha de escrita), sem o ✓: "salvando" e depois "salvo";
// a lateral cabe na janela, sem cortar o último cartão no pé (o `useColunaQueCabe`);
// 3. o "LOC:" do texto, o nome da claquete e a cor do que falta nela (o "NOME DA CHAMADA" do nome vazio) com pelo menos
//    4,5:1 sobre o fundo de cada um;
// 4. as listas da claquete (a da Atração e a do Redator) abrem inteiras, sem nada que as corte, e abrir não rola os
//    campos para fora (#460);
// 5. os atalhos da revisão como antes: o Ctrl+Alt+A recolhe e mostra a lista das artes, o "?" abre os atalhos da
//    Revisão e o Esc fecha.
// Com CAPTURAS=<pasta>, guarda as capturas da tela inteira.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:revisao-no-topo
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const { claqueteParada } = require('./chegar.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:revisao-no-topo');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Editor Fictício'], pauta: [] };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const P = (...partes) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })),
});
const DOC = {
  type: 'doc',
  content: [
    P('TÉC: abre na plateia lotada, as luzes do palco acendendo.'),
    P('LOC: NESTE SÁBADO, O PALCO É DE QUEM CANTA.'),
    P({ a: 'LOGO DO FESTIVAL FICTÍCIO', id: 'c1' }),
    P('LOC: DOZE VOZES, UMA SÓ FINAL.'),
    P({ a: 'SÁBADO, DEPOIS DO JORNAL', id: 'c2' }),
  ],
};
const h = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });

async function semear(api, id) {
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const claquete = `CHAMADA_FESTIVAL_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = { claquete, titulo: 'Festival', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editor Fictício', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 2 }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
}

async function abrir(navegador, s, id, { tema, celular }) {
  const ctx = await navegador.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) }),
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/r/${id}`);
  await p.waitForSelector('.texto u.arte[data-id="c2"]', { timeout: 45000 });
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  return { ctx, p, erros };
}

/** O contraste da WCAG entre duas cores do navegador ("rgb(…)"), na página. */
const contrasteNaPagina = () => {
  const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const luz = ([r, g, b]) => {
    const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  /** o fundo de verdade: o primeiro ancestral com a cor de fundo opaca */
  const fundo = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      const a = (c.match(/[\d.]+/g) || [])[3];
      if (c && c !== 'transparent' && (a === undefined || Number(a) > 0.9)) return c;
    }
    return getComputedStyle(document.body).backgroundColor;
  };
  const razao = (a, b) => {
    const [x, y] = [luz(rgb(a)), luz(rgb(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const loc = document.querySelector('.texto .p-loc .marca-ed');
  // #345: a bolinha do salvo, verde (o --ok do tema), com contraste sobre a barra
  const bolinha = document.querySelector('.topo .marca-de-salvo[data-salvamento="salvo"] .bolinha-estado');
  const ok = (() => {
    const t = document.createElement('i');
    t.style.color = getComputedStyle(document.body).getPropertyValue('--ok');
    document.body.append(t);
    const c = getComputedStyle(t).color;
    t.remove();
    return c;
  })();
  const nome = document.querySelector('.claquete textarea[aria-label="Claquete"]');
  return {
    loc: loc ? razao(getComputedStyle(loc).color, fundo(loc.closest('.folha'))) : null,
    nome: nome ? razao(getComputedStyle(nome).color, fundo(nome)) : null,
    // a cor da falta (#331) é a do placeholder, que o Chromium calcula mesmo com o campo preenchido
    falta: nome ? razao(getComputedStyle(nome, '::placeholder').color, fundo(nome)) : null,
    salvo: bolinha ? { cor: getComputedStyle(bolinha).backgroundColor, ok, razao: razao(getComputedStyle(bolinha).backgroundColor, fundo(bolinha.parentElement)) } : null,
  };
};

/**
 * A lista que abre na claquete fica inteira à vista: nenhum ancestral que corta (o `overflow` que não é `visible`) a
 * recorta, o alto e o pé dela respondem no ponto deles, e abrir não rola os campos (o primeiro, a Exibição, segue à
 * vista). Fecha no Esc.
 */
async function listaSemCorte(p, onde, qual, abrirALista, seletor) {
  const campos = p.locator('.claquete .claquete-campos');
  await abrirALista();
  const lista = p.locator(seletor);
  await lista.waitFor({ timeout: 5000 });
  await lista.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  // a dobra dos campos não rola, e nada dentro da claquete corta o primeiro campo (a Exibição); a página e a lateral
  // podem rolar até a busca, como em qualquer campo que ganha o foco
  const primeiro = await campos.evaluate((c) => {
    const campo = c.querySelector('.campo-c:not(.claquete-nome-no-celular)');
    const r = campo.getBoundingClientRect();
    const cortes = [];
    for (let a = campo.parentElement; a && !a.classList.contains('lado-ficha'); a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const k = a.getBoundingClientRect();
      if (r.top < k.top - 0.5 || r.bottom > k.bottom + 0.5) cortes.push(a.className);
    }
    return { rolou: c.parentElement.scrollTop, rotulo: campo.querySelector('small').textContent.trim(), cortes };
  });
  assert.equal(primeiro.rolou, 0, `${onde}: ${qual} não rola os campos da claquete`);
  assert.deepEqual(primeiro.cortes, [], `${onde}: com ${qual} aberta, nada corta a ${primeiro.rotulo}`);
  const medida = await lista.evaluate((el) => {
    el.scrollIntoView({ block: 'nearest' });
    const caixa = el.getBoundingClientRect();
    const cortes = [];
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = a.getBoundingClientRect();
      if (caixa.top < c.top - 0.5 || caixa.bottom > c.bottom + 0.5 || caixa.left < c.left - 0.5 || caixa.right > c.right + 0.5) cortes.push(`${a.tagName.toLowerCase()}.${[...a.classList].join('.')} [${Math.round(c.top)}, ${Math.round(c.bottom)}]`);
    }
    const dentro = (x, y) => el.contains(document.elementFromPoint(x, y));
    const meio = caixa.left + caixa.width / 2;
    return { caixa: [Math.round(caixa.top), Math.round(caixa.bottom)], cortes, alto: dentro(meio, caixa.top + 4), pe: dentro(meio, caixa.bottom - 4), itens: el.querySelectorAll('li').length };
  });
  assert.ok(medida.itens > 0, `${onde}: ${qual} com os nomes`);
  assert.deepEqual(medida.cortes, [], `${onde}: nada corta ${qual} ${JSON.stringify(medida.caixa)}`);
  assert.ok(medida.alto && medida.pe, `${onde}: ${qual} à vista do alto ao pé (${JSON.stringify(medida)})`);
  if (CAPTURAS) {
    mkdirSync(CAPTURAS, { recursive: true });
    await p.screenshot({ path: join(CAPTURAS, `revisao-${onde.replace(/,\s*/, '-')}-${qual.replace(/\s+/g, '-').toLowerCase()}.png`) });
  }
  await p.keyboard.press('Escape');
  await lista.waitFor({ state: 'detached', timeout: 5000 });
}

async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
  const id = `revisao-topo-${celular ? 'celular' : 'computador'}-${tema}`;
  await semear(s.api, id);
  const { ctx, p, erros } = await abrir(navegador, s, id, { tema, celular });

  // 1. a barra do topo do app, em cima da barra do roteiro, com um logo só
  const ordem = await p.evaluate(() => [...document.querySelector('.pagina.editor').children].map((e) => e.className.split(' ')[0]).filter((c) => c === 'barra-topo' || c === 'topo'));
  assert.deepEqual(ordem, ['barra-topo', 'topo'], `${onde}: a barra do app e, embaixo, a do roteiro`);
  const barra = p.locator('.pagina.editor > .barra-topo');
  assert.equal(await barra.locator('.caminhos-do-topo').count(), 1, `${onde}: os caminhos`);
  assert.equal(await barra.locator('.perfil').count(), 1, `${onde}: o perfil`);
  assert.equal(await p.locator('.pagina.editor .logo-app').count(), 1, `${onde}: um logo só, o da barra do app`);
  assert.equal(await p.locator('.pagina.editor > .topo .logo-app').count(), 0, `${onde}: a barra do roteiro sem o logo`);
  // a revisão mora na Fila: o caminho da Fila fica aberto
  assert.equal(await barra.locator('.caminhos-do-topo .topo-agenda[aria-current]').count(), 1, `${onde}: a Fila aberta`);
  // o voltar da revisão continua na barra do roteiro
  assert.equal(await p.locator('.pagina.editor > .topo .aberto-voltar').count(), 1, `${onde}: o voltar`);
  const largura = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(largura <= 0, `${onde}: a página não rola para o lado (${largura})`);

  // a gota da complexidade no meio da palavra, no rodapé
  if (!celular) {
    const gota = await p.evaluate(() => {
      const meio = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
      return meio(document.querySelector('.estatisticas .cx-card .cx-pe svg path')) - meio(document.querySelector('.estatisticas .cx-card b'));
    });
    assert.ok(Math.abs(gota) <= 1.2, `${onde}: a gota no meio da palavra (${gota}px)`);
  }

  // os três pontos no meio do botão
  if (!celular) {
    const pontos = await p.locator('#roteiro-mais').evaluate((b) => {
      const meio = (r) => r.top + r.height / 2;
      return meio(b.querySelector('span').getBoundingClientRect()) - meio(b.getBoundingClientRect());
    });
    assert.ok(Math.abs(pontos) <= 1, `${onde}: os pontos do "···" no meio do botão (${pontos}px)`);
  }

  // a barra do roteiro na coluna da barra do app (o último botão acaba onde o perfil acaba), e o voltar, o título e o
  // salvo na mesma linha de base
  if (!celular) {
    const linha = await p.evaluate(() => {
      const base = (el) => {
        const no = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.textContent.trim() ? 1 : 3)).nextNode();
        const r = document.createRange();
        r.selectNodeContents(no);
        const c = document.createElement('canvas').getContext('2d');
        c.font = getComputedStyle(no.parentElement).font;
        return r.getClientRects()[0].top + c.measureText('x').fontBoundingBoxAscent;
      };
      const q = (s) => document.querySelector(s);
      return {
        fim: q('.pagina.editor > .topo .topo-dir').lastElementChild.getBoundingClientRect().right - q('.pagina.editor > .barra-topo .perfil').getBoundingClientRect().right,
        bases: ['.topo .aberto-voltar', '.topo .trilha strong', '.topo .marca-de-salvo'].map((s) => base(q(s))),
      };
    });
    assert.ok(Math.abs(linha.fim) <= 0.5, `${onde}: a barra do roteiro acaba onde a do app acaba (${linha.fim}px)`);
    assert.ok(Math.max(...linha.bases) - Math.min(...linha.bases) <= 1, `${onde}: o voltar, o título e o salvo na mesma linha (${linha.bases})`);
  }

  // a lateral cabe na janela (o `useColunaQueCabe`): embaixo da barra do topo do app, o pé dela não passa da janela
  if (!celular) {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const pe = await p.evaluate(() => ({ base: document.querySelector('.lado').getBoundingClientRect().bottom, barra: document.querySelector('.estatisticas')?.getBoundingClientRect().top ?? innerHeight }));
    assert.ok(pe.base <= pe.barra + 0.5, `${onde}: a lateral não passa da barra das contagens (${Math.round(pe.base)}, a barra em ${Math.round(pe.barra)})`);
    // com a janela baixa, a lateral rola por dentro até o rodapé (sem tira de fundo cortando um cartão), e no fim dela o
    // último cartão aparece inteiro
    await p.setViewportSize({ width: 1440, height: 560 });
    await p.waitForTimeout(400);
    const baixa = await p.evaluate(() => {
      const lado = document.querySelector('.lado');
      const barra = document.querySelector('.estatisticas').getBoundingClientRect().top;
      const rola = lado.scrollHeight > lado.clientHeight + 1;
      lado.scrollTop = lado.scrollHeight;
      return { rola, vao: barra - lado.getBoundingClientRect().bottom, ultimo: barra - lado.lastElementChild.getBoundingClientRect().bottom };
    });
    assert.ok(baixa.rola, `${onde}: com a janela baixa, a lateral rola`);
    assert.ok(Math.abs(baixa.vao) <= 1, `${onde}: a lateral vai até o rodapé (${baixa.vao}px acima dele)`);
    assert.ok(baixa.ultimo >= 8, `${onde}: o último cartão inteiro, com o vão (${baixa.ultimo}px)`);
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.evaluate(() => window.scrollTo(0, 0));
  }

  // 2. o salvo na bolinha (no computador; no celular a barra fica só com o essencial)
  if (!celular) {
    const salvo = p.locator('.pagina.editor > .topo .marca-de-salvo');
    await salvo.waitFor();
    assert.equal(await salvo.locator('.bolinha-estado').count(), 1, `${onde}: a BolinhaDeEstado`);
    assert.equal(await salvo.locator('svg').count(), 0, `${onde}: sem o ✓`);
    assert.equal(await salvo.getAttribute('data-salvamento'), 'salvo');
    assert.equal((await salvo.innerText()).trim(), 'salvo');
  } else {
    assert.equal(await p.locator('.pagina.editor > .topo .marca-de-salvo').isVisible(), false, `${onde}: o salvo fica de fora no celular`);
  }

  // 3. o LOC:, o nome da claquete e a falta com contraste (no celular, a claquete começa recolhida: abre)
  assert.equal(await p.locator('.claquete-cabeca').getAttribute('aria-expanded'), String(!celular), `${onde}: a claquete começa ${celular ? 'recolhida' : 'aberta'}`);
  if (celular) {
    await p.locator('.claquete-cabeca').click();
    await claqueteParada(p, { aberta: true });
  }
  const c = await p.evaluate(contrasteNaPagina);
  assert.ok(c.loc >= 4.5, `${onde}: o LOC: com ${c.loc?.toFixed(2)}:1`);
  assert.ok(c.nome >= 4.5, `${onde}: o nome da claquete com ${c.nome?.toFixed(2)}:1`);
  assert.ok(c.falta >= 4.5, `${onde}: a falta na claquete com ${c.falta?.toFixed(2)}:1`);
  if (!celular) {
    assert.equal(c.salvo?.cor, c.salvo?.ok, `${onde}: o salvo com a bolinha verde, o --ok (${JSON.stringify(c.salvo)})`);
    assert.ok(c.salvo.razao >= 3, `${onde}: a bolinha do salvo com contraste sobre a barra (${c.salvo.razao.toFixed(2)}:1)`);
  }

  // 4. as listas da claquete inteiras: a da Atração e a do Redator (pelo "Trocar o redator" do balão)
  await listaSemCorte(p, onde, 'a lista da Atração', () => p.locator('.claquete .atracao-c .escolha-nome-valor').click(), '.claquete .atracao-c .escolha-nome-menu');
  await listaSemCorte(
    p,
    onde,
    'a lista do Redator',
    async () => {
      await p.locator('.claquete .ir-redator .cu-pessoa').click();
      await p.locator('.cu-balao-pessoa').getByRole('button', { name: 'Trocar o redator' }).click();
    },
    '.claquete .ir-redator .escolha-nome-menu',
  );

  if (CAPTURAS) {
    mkdirSync(CAPTURAS, { recursive: true });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(600);
    await p.screenshot({ path: join(CAPTURAS, `revisao-${celular ? 'celular' : 'computador'}-${tema}.png`) });
  }

  if (!celular) {
    // o salvo anda: mudar a exibição grava, com "salvando" e depois "salvo"
    const salvo = p.locator('.pagina.editor > .topo .marca-de-salvo');
    await p.locator('.claquete input[aria-label="Data de exibição"]').fill('2027-01-15');
    await p.waitForFunction(() => document.querySelector('.topo .marca-de-salvo')?.getAttribute('data-salvamento') === 'salvando', null, { timeout: 3000 });
    assert.equal(await salvo.locator('svg').count(), 0, `${onde}: salvando, sem o ✓`);
    await p.waitForFunction(() => document.querySelector('.topo .marca-de-salvo')?.getAttribute('data-salvamento') === 'salvo', null, { timeout: 10000 });
    const lido = await (await fetch(`${s.api}/roteiros/${id}`, { headers: h(LIA) })).json();
    assert.equal(lido.meta.dataExibicao, '2027-01-15', `${onde}: gravou no servidor`);

    // 4. os atalhos da revisão: o Ctrl+Alt+A recolhe e mostra a lista das artes
    await p.evaluate(() => document.activeElement?.blur());
    const cab = p.locator('.mesa .bloco-que-recolhe .prod-grupo-chev').first();
    const antes = await cab.getAttribute('aria-expanded');
    await p.keyboard.press('Control+Alt+a');
    await p.waitForFunction((a) => document.querySelector('.mesa .bloco-que-recolhe .prod-grupo-chev')?.getAttribute('aria-expanded') !== a, antes, { timeout: 3000 });
    await p.keyboard.press('Control+Alt+a');
    await p.waitForFunction((a) => document.querySelector('.mesa .bloco-que-recolhe .prod-grupo-chev')?.getAttribute('aria-expanded') === a, antes, { timeout: 3000 });
    // o "?" abre os atalhos da Revisão (a lupa do topo não toma a tecla), e o Esc fecha
    await p.locator('body').click({ position: { x: 5, y: 600 } });
    await p.keyboard.press('?');
    await p.locator('.atalhos-cartao', { hasText: 'Revisão' }).waitFor({ timeout: 2000 });
    await p.keyboard.press('Escape');
    await p.locator('.atalhos-cartao').waitFor({ state: 'detached', timeout: 2000 });
  }

  // #345: aberto das Produções, o topo marca as Produções, como o voltar
  if (!celular) {
    await p.evaluate(() => (location.hash = '#/designer/producoes'));
    await p.locator('.pagina:not(.editor) .caminhos-do-topo .topo-producoes[aria-current]').waitFor({ timeout: 15000 });
    await p.evaluate((rid) => (location.hash = `#/r/${rid}`), id);
    await p.locator('.pagina.editor > .topo .aberto-voltar').waitFor({ timeout: 15000 });
    await p.waitForFunction(() => document.querySelector('.pagina.editor > .topo .aberto-voltar')?.textContent?.trim() === 'Produções', null, { timeout: 5000 });
    const barraDepois = p.locator('.pagina.editor > .barra-topo');
    assert.equal(await barraDepois.locator('.caminhos-do-topo .topo-producoes[aria-current]').count(), 1, `${onde}: aberto das Produções, o topo marca as Produções`);
    assert.equal(await barraDepois.locator('.caminhos-do-topo .topo-agenda[aria-current]').count(), 0, `${onde}: e não a Fila`);
  }

  assert.deepEqual(erros, [], `${onde}: sem erro na página`);
  await ctx.close();
  console.log(`ok: ${onde}`);
}

(async () => {
  const s = await subir();
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(LIA) });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const tema of temasDaRodada()) for (const celular of [false, true]) await naRevisao(navegador, s, { tema, celular });
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
