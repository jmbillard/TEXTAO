// Ponta a ponta do tour de cada tela (#434) no PROMeiro de verdade (fora da demonstração), rodado à parte do vitest:
// `npm run e2e:tour-das-telas`. O da demonstração (onde o tour começa sozinho) fica no e2e `demonstracao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, pessoas fictícias, nada sai para a rede) e confere:
// 1. nada começa sozinho: no Hoje, na Fila, nas Produções e na Pauta, nenhum tour de tela aparece na primeira visita;
// 2. o "?" da tela reabre o tour dela ("Tour desta tela"), também no Hoje, que ganhou o "?"; o Esc pula; o Terminar fecha;
// 3. o tour da revisão continua como está: o convite aparece na Fila para quem ainda não viu, o tour da tela não
//    começa por cima dele, e o "?" da Fila tem um botão só (#436), o "Tour desta tela", que recomeça o da revisão (o
//    mesmo botão do menu do perfil, que o e2e `demonstracao` confere, também no celular).
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:tour-das-telas
const assert = require('node:assert/strict');
const { subir } = require('./tour.e2e.cjs');
const { andarPeloTour, catalogo, passoNaTela, reabrirPeloInterrogacao, semTour } = require('./tours-das-telas.cjs');

/** Onde está o foco: dentro do cartão dos atalhos? E no "Tour desta tela"? */
const focoNoCartao = (p) =>
  p.evaluate(() => ({ noCartao: !!document.activeElement?.closest('.atalhos-cartao'), tour: document.activeElement?.getAttribute('data-tour') === 'desta-tela' }));

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:tour-das-telas');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const NOVA = 'nova.pessoa@exemplo.com';
const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function principal() {
  const s = await subir();
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // a Lia já viu o convite do tour da revisão
    assert.equal((await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(LIA), body: JSON.stringify({ tour: 'revisao' }) })).status, 200);
    const ctx = await navegador.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));

    // 1. nada começa sozinho
    for (const [hash, pronta] of [['', '.hoje-cabeca'], ['#/designer', '.biblioteca.fila'], ['#/designer/producoes', '.prod-pagina'], ['#/pauta', '.pauta-pagina']]) {
      await p.goto(s.url + hash);
      await p.waitForSelector(pronta, { timeout: 20000 });
      await p.waitForTimeout(2500);
      assert.equal(await p.locator('.tour-balao').count(), 0, `fora da demonstração, nada começa sozinho em "${hash || 'o Hoje'}"`);
    }
    assert.deepEqual((await (await fetch(`${s.api}/eu`, { headers: h(LIA) })).json()).toursDasTelas, [], 'e nada ficou marcado como visto');
    console.log('ok: fora da demonstração, nenhum tour de tela começa sozinho');

    // 2. o "?" reabre o tour da tela
    await p.goto(s.url);
    await p.waitForSelector('.hoje-cabeca');
    // #638: o cartão dos atalhos é modal: o Tab fica nele (no Hoje, o "Tour desta tela" é o único botão dele)
    await p.locator('.botao-atalhos').click();
    await p.waitForSelector('.atalhos-cartao[aria-modal="true"]');
    for (const tecla of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await p.keyboard.press(tecla);
      assert.deepEqual(await focoNoCartao(p), { noCartao: true, tour: true }, `com o cartão aberto, o ${tecla} fica no "Tour desta tela"`);
    }
    await p.keyboard.press('Escape');
    await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
    const cat = await catalogo(p);
    assert.equal(await reabrirPeloInterrogacao(p), 'dia', 'o "?" do Hoje abre o tour do Hoje');
    await p.keyboard.press('Escape');
    await semTour(p);
    assert.equal(await p.locator('.atalhos-cartao').count(), 0);
    await reabrirPeloInterrogacao(p);
    const ids = await andarPeloTour(p, cat.hoje, 'o Hoje da Lia');
    assert.ok(ids.includes('dia') && ids.includes('caminhos'), ids.join(', '));
    await p.goto(`${s.url}#/designer/producoes`);
    await p.waitForSelector('.prod-pagina');
    assert.equal(await reabrirPeloInterrogacao(p), 'visoes', 'o "?" das Produções abre o tour das Produções');
    await p.locator('.tour-pe .botao-texto', { hasText: 'pular tour' }).click();
    await semTour(p);
    // e a tela sem tour (o Comparar) não tem o botão
    await p.goto(`${s.url}#/comparar/cardficticio0`);
    await p.waitForSelector('.comparar.lightbox');
    await p.waitForSelector('.botao-atalhos');
    // #638: o "?" no mesmo canto de sempre, por cima do véu opaco do Comparar (#633), e não escondido atrás dele
    const noCanto = await p.locator('.botao-atalhos').evaluate((b) => {
      const r = b.getBoundingClientRect();
      // o "?" mora num span dentro do botão (91a56175): vale o que está no botão
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    assert.ok(noCanto, 'o "?" do Comparar fica por cima do véu');
    // e dentro do diálogo, para o Tab e o leitor de tela (o aria-modal esconde o que fica fora)
    assert.equal(await p.locator('.comparar.lightbox[aria-modal="true"] .botao-atalhos').count(), 1, 'o "?" dentro do diálogo do Comparar');
    assert.equal(await p.locator('.botao-atalhos').count(), 1, 'um "?" só');
    await p.locator('.botao-atalhos').click();
    await p.waitForSelector('.atalhos-cartao[aria-modal="true"]');
    assert.equal(await p.locator('.atalhos-cartao [data-tour="desta-tela"]').count(), 0, 'a tela sem tour não oferece o tour');
    // #638: sem botão no cartão, o Tab não sai dele para o Comparar, que fica atrás do fundo
    for (const tecla of ['Tab', 'Shift+Tab']) {
      await p.keyboard.press(tecla);
      assert.deepEqual(await focoNoCartao(p), { noCartao: true, tour: false }, `o ${tecla} fica no cartão`);
    }
    // o Esc fecha só o cartão: o Comparar fica, e o foco volta ao "?"
    await p.keyboard.press('Escape');
    await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
    assert.equal(await p.locator('.comparar.lightbox').count(), 1, 'o Esc com o cartão aberto não fecha o Comparar');
    assert.match(await p.evaluate(() => location.hash), /^#\/comparar\//);
    assert.equal(await p.evaluate(() => document.activeElement?.classList.contains('botao-atalhos') ?? false), true, 'o foco volta ao "?"');
    // e o Esc seguinte, já sem o cartão, fecha o Comparar
    await p.keyboard.press('Escape');
    await p.locator('.comparar.lightbox').waitFor({ state: 'detached' });
    assert.deepEqual(erros, []);
    await ctx.close();
    console.log('ok: o "?" reabre o tour da tela (o Hoje e as Produções); o Esc e o "pular tour" pulam; o Terminar fecha');

    // 3. o tour da revisão continua como está
    const ctx2 = await navegador.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': NOVA } });
    await ctx2.addCookies([{ name: 'e2e-email', value: encodeURIComponent(NOVA), url: s.url }]);
    const q = await ctx2.newPage();
    await q.goto(`${s.url}#/designer`);
    await q.waitForSelector('.tour-balao[aria-label="Tour da revisão"]', { timeout: 20000 });
    assert.match(await q.locator('.tour-balao').innerText(), /primeira vez por aqui\?/, 'o convite do tour da revisão, como antes');
    assert.equal(await q.locator('.tour-balao').count(), 1, 'só o convite: o tour da tela não começa por cima');
    // #436: um botão só no "?" da Fila, o "Tour desta tela", que abre o tour da revisão de sempre, no primeiro passo
    await q.locator('.botao-atalhos').click();
    const pe = q.locator('.atalhos-cartao .atalhos-pe');
    assert.equal(await pe.locator('button').count(), 1, 'na Fila, o "?" tem um botão só');
    assert.equal((await pe.innerText()).trim(), 'Tour desta tela');
    await pe.locator('[data-tour="desta-tela"]').click();
    await q.waitForSelector('.tour:not(.esperando) .tour-balao[aria-label="Tour da revisão"]');
    assert.match(await q.locator('.tour-balao').innerText(), /Os roteiros chegam por aqui/);
    assert.equal(await q.locator('.tour-balao').count(), 1);
    await ctx2.close();
    console.log('ok: o tour da revisão continua como está, e o "Tour desta tela" da Fila (um botão só) o reabre');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
