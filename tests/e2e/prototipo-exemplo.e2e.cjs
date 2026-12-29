// Ponta a ponta do protótipo de exemplo (#446), rodado à parte do vitest: `npm run e2e:prototipo`.
//
// Monta `prototipos/exemplo` com o `npm run prototipo` (as peças reais do app, num HTML único, na moldura) e confere,
// primeiro o modo padrão, "este aparelho" (tela cheia na janela, sem moldura; o modo vai para a URL e fica lembrado), e
// depois, nos três aparelhos da moldura ("os três"):
// (a) o conteúdo é o app: a barra do topo, as abas e os três cards das Produções, sem erro de JavaScript;
// (b) a peça nova aparece marcada: o contorno tracejado inteiro (sem unha) e o selo "peça nova · ResumoDaSemana" à
//     vista; e toda classe `pr-` mora dentro de uma peça nova;
// (c) é um app rodando: a aba troca ali mesmo (estado local) e o clique no card troca a tela nos três aparelhos;
// (d) a alternativa B tira o resumo, e o escuro chega ao conteúdo (`data-theme="dark"`).
// Com --capturas=<pasta>, grava a moldura no claro e no escuro.
//
// Dados fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:prototipo
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:prototipo');
  process.exit(2);
}

const RAIZ = path.resolve(__dirname, '../..');
const capturas = (process.argv.find((a) => a.startsWith('--capturas=')) || '').slice('--capturas='.length);

(async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prototipo-e2e-'));
  const html = path.join(pasta, 'prototipo.html');
  execFileSync(process.execPath, [path.join(RAIZ, 'scripts/prototipo.mjs'), 'exemplo', html], { cwd: RAIZ, stdio: 'inherit' });
  const b = await chromium.launch();
  let falhou = false;
  try {
    const abrir = async (hash, n = 3, vp = { width: 1440, height: 1000 }) => {
      const p = await b.newPage({ viewport: vp });
      const erros = [];
      p.on('pageerror', (e) => erros.push(e.message));
      p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
      await p.goto(`file://${html}#${hash}`);
      await p.waitForFunction((n) => [...document.querySelectorAll('iframe')].filter((f) => f.offsetParent).length === n && [...document.querySelectorAll('iframe')].filter((f) => f.offsetParent).every((f) => f.contentDocument?.querySelector('.prod-pagina')), n);
      await p.waitForTimeout(400);
      return { p, erros, frames: () => p.frames().filter((f) => f !== p.mainFrame()) };
    };

    // (e) o modo padrão: "este aparelho", tela cheia, na largura real da janela
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const { p, erros, frames } = await abrir('tela=producoes&alt=A', 1, vp);
      const g = await p.evaluate(() => {
        const ifr = [...document.querySelectorAll('iframe')].find((f) => f.offsetParent);
        const r = ifr.getBoundingClientRect();
        const barra = document.getElementById('barra').getBoundingClientRect();
        return { w: r.width, h: r.height, top: r.top, barra: barra.height, casco: !!document.querySelector('.casco'), escala: ifr.style.transform, grade: getComputedStyle(document.body).backgroundImage, rolaX: document.documentElement.scrollWidth > innerWidth, foco: document.activeElement === ifr, hash: location.hash, larguraInterna: ifr.contentWindow.innerWidth };
      });
      assert.equal(g.w, vp.width, 'a largura é a da janela');
      assert.equal(Math.round(g.h + g.barra), vp.height, 'a altura é a da janela, abaixo da barra');
      assert.ok(g.barra >= 36 && g.barra <= 40, 'barra fina: ' + g.barra);
      assert.equal(g.larguraInterna, vp.width, 'o app roda na largura real (os @media respondem)');
      assert.ok(!g.casco && !g.escala && g.grade === 'none', 'sem moldura, sem escala, sem grade');
      assert.ok(!g.rolaX, 'a página não rola para o lado');
      assert.ok(g.foco, 'o foco vai para o conteúdo');
      assert.match(g.hash, /foco=este/, 'o modo vai para a URL');
      assert.equal(frames().length, 1);
      // no celular a barra cabe numa linha; tema e aparelho vão para o menu
      const nBarra = await p.evaluate(() => ({ mais: getComputedStyle(document.getElementById('mais')).display, extras: getComputedStyle(document.getElementById('extras')).display, estouro: document.getElementById('barra').scrollWidth > document.getElementById('barra').clientWidth }));
      assert.ok(!nBarra.estouro, 'a barra não estoura');
      if (vp.width < 400) {
        assert.deepEqual([nBarra.mais, nBarra.extras], ['block', 'none'], 'o menu guarda tema e aparelho');
        await p.click('#mais');
        assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('extras')).display), 'flex');
        await p.click('#extras [data-tema="escuro"]');
        assert.equal(await p.evaluate(() => location.hash.includes('tema=escuro')), true);
        await p.click('#mais');
        await p.click('#extras [data-tema="claro"]');
        await p.click('#mais');
        await p.click('#extras [data-foco="celular"]');
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('este')), false, 'celular volta a moldura');
        await p.close();
        continue;
      }
      // o conteúdo roda direto: foco, digitar, arrastar, download e atalho de dentro
      const [f] = frames();
      await f.evaluate(() => { const t = document.createElement('textarea'); t.id = 'teste-e2e'; document.body.appendChild(t); window.__soltou = 0; document.addEventListener('drop', (e) => { e.preventDefault(); window.__soltou += e.dataTransfer.files.length; }); document.addEventListener('dragover', (e) => e.preventDefault()); });
      await f.click('#teste-e2e');
      await p.keyboard.type('colado');
      assert.equal(await f.evaluate(() => document.getElementById('teste-e2e').value), 'colado', 'digitar funciona');
      await f.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.txt')); document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true })); });
      assert.equal(await f.evaluate(() => window.__soltou), 1, 'soltar arquivo chega ao conteúdo');
      await f.evaluate(() => document.getElementById('teste-e2e').remove());
      const [dl] = await Promise.all([p.waitForEvent('download'), f.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['oi'])); a.download = 'teste.txt'; document.body.appendChild(a); a.click(); a.remove(); })]);
      assert.equal(dl.suggestedFilename(), 'teste.txt', 'download funciona');
      await f.locator('body').click({ position: { x: 2, y: 2 } });
      // os atalhos da moldura pedem o Alt (8df863a4): a letra solta é do protótipo e não troca a vista
      await p.keyboard.press(']');
      await p.waitForTimeout(200);
      assert.doesNotMatch(await p.evaluate(() => location.hash), /alt=B/, 'o ] sem o Alt não troca a alternativa');
      await p.keyboard.press('Alt+BracketRight');
      await p.waitForTimeout(200);
      assert.match(await p.evaluate(() => location.hash), /alt=B/, 'o atalho Alt+] troca a alternativa mesmo com o foco no conteúdo');
      // a troca para "os três" e o modo na URL
      await p.click('[data-foco="todos"]');
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].filter((x) => x.offsetParent).length === 3);
      assert.match(await p.evaluate(() => location.hash), /foco=todos/);
      assert.ok(await p.evaluate(() => !!document.querySelector('.casco')), 'com moldura');
      // o modo fica lembrado: abrir de novo sem hash volta nos três
      await p.goto(`file://${html}`);
      await p.reload();
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].filter((x) => x.offsetParent).length === 3);
      // "ambos" também é a visão com moldura; "este aparelho" volta ao tema de um só
      await p.click('[data-foco="este"]');
      await p.click('[data-tema="ambos"]');
      assert.match(await p.evaluate(() => location.hash), /foco=todos/, 'ambos leva à visão com moldura');
      await p.goto(`file://${html}#foco=este&tela=producoes`);
      await p.reload();
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].filter((x) => x.offsetParent).length === 1);
      assert.deepEqual(erros, [], 'sem erro de JavaScript');
      await p.close();
    }

    // (a) e (b), no claro, alternativa A
    {
      const { p, erros, frames } = await abrir('tela=producoes&alt=A&tema=claro&foco=todos');
      assert.equal(frames().length, 3, 'os três aparelhos');
      for (const f of frames()) {
        const r = await f.evaluate(() => {
          const nova = [...document.querySelectorAll('[data-peca-nova]')];
          const selo = nova[0]?.querySelector('.pr-peca-nova-selo');
          const cs = nova[0] && getComputedStyle(nova[0]);
          const sb = selo?.getBoundingClientRect();
          return {
            topo: !!document.querySelector('.barra-topo .bib-marca'),
            abas: document.querySelectorAll('.abas-cad [role="tab"]').length,
            cards: document.querySelectorAll('.prod-cards > li').length,
            novas: nova.map((n) => n.dataset.pecaNova),
            selo: selo?.textContent,
            seloVisivel: !!sb && sb.width > 0 && sb.height > 0 && getComputedStyle(selo).visibility === 'visible',
            contorno: cs && [cs.outlineStyle, cs.borderLeftWidth, cs.boxShadow],
            prSoltos: [...document.querySelectorAll('[class*="pr-"]')].filter((e) => !e.closest('[data-peca-nova]')).map((e) => e.className),
            tema: document.documentElement.dataset.theme,
          };
        });
        assert.ok(r.topo, 'a barra do topo do app');
        assert.equal(r.abas, 2, 'as abas Meus e Todos');
        assert.equal(r.cards, 3, 'os três cards das Produções');
        assert.deepEqual(r.novas, ['ResumoDaSemana'], 'a peça nova marcada');
        assert.equal(r.selo, 'peça nova · ResumoDaSemana');
        assert.ok(r.seloVisivel, 'o selo da peça nova fica à vista');
        assert.deepEqual(r.contorno, ['dashed', '0px', 'none'], 'contorno tracejado inteiro, sem unha');
        assert.deepEqual(r.prSoltos, [], 'classe pr- só dentro da peça nova');
        assert.equal(r.tema, 'light');
      }
      // o alternador "marcar peças novas": desliga a marcação nos três aparelhos sem mexer no layout, e fica lembrado
      const caixaDaNova = (f) => f.evaluate(() => { const r = document.querySelector('[data-peca-nova]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
      const marcacao = (f) => f.evaluate(() => { const n = document.querySelector('[data-peca-nova]'); return [getComputedStyle(n).outlineColor, getComputedStyle(n.querySelector('.pr-peca-nova-selo')).visibility]; });
      assert.equal(await p.getAttribute('[data-marcar]', 'aria-pressed'), 'true', 'ligado por padrão');
      const comp = frames()[2];
      const antes = await caixaDaNova(comp);
      const corLigada = (await marcacao(comp))[0];
      await p.click('#extras [data-marcar]');
      await p.waitForTimeout(300);
      for (const f of frames()) {
        const [cor, selo] = await marcacao(f);
        assert.equal(selo, 'hidden', 'o selo some');
        assert.notEqual(cor, corLigada, 'o contorno some');
      }
      assert.deepEqual(await caixaDaNova(comp), antes, 'o layout não muda');
      assert.equal(await p.getAttribute('[data-marcar]', 'aria-pressed'), 'false');
      await p.reload();
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].filter((x) => x.offsetParent).length === 3);
      await p.waitForTimeout(500);
      assert.equal((await marcacao(frames()[2]))[1], 'hidden', 'lembrado no navegador');
      await p.click('#extras [data-marcar]');
      await p.waitForTimeout(300);
      assert.equal((await marcacao(frames()[2]))[1], 'visible', 'ligado de novo');
      // (c) a aba é estado local: troca só no aparelho clicado
      const [celular, , computador] = frames();
      await computador.click('.abas-cad [role="tab"][aria-label^="Meus"]');
      assert.equal(await computador.locator('.prod-cards > li').count(), 2, 'a aba Meus mostra os dois de Ana');
      assert.equal(await celular.locator('.prod-cards > li').count(), 3, 'o outro aparelho fica onde estava');
      // o card abre a tela do card, nos três (pela claquete: no meio dele, a barra das artes abre a lista delas)
      await computador.locator('.prod-cards > li .prod-claquete').first().click();
      await p.waitForTimeout(500);
      for (const f of frames()) assert.match(await f.locator('.prod-cabeca h1').textContent(), /Show da Noite 05\/12 SP/, 'a tela do card nos três');
      if (capturas) {
        fs.mkdirSync(capturas, { recursive: true });
        await computador.click('.aberto-voltar');
        await p.waitForTimeout(500);
        await p.screenshot({ path: path.join(capturas, 'exemplo-claro.png') });
      }
      assert.deepEqual(erros, [], 'sem erro de JavaScript');
      await p.close();
    }

    // (d) a alternativa B e o escuro
    {
      const { p, erros, frames } = await abrir('tela=producoes&alt=B&tema=escuro&foco=todos');
      for (const f of frames()) {
        const r = await f.evaluate(() => ({ novas: document.querySelectorAll('[data-peca-nova]').length, tema: document.documentElement.dataset.theme, cards: document.querySelectorAll('.prod-cards > li').length }));
        assert.deepEqual(r, { novas: 0, tema: 'dark', cards: 3 }, 'a B sem o resumo, no escuro');
      }
      if (capturas) {
        const { p: p2 } = await abrir('tela=producoes&alt=A&tema=escuro&foco=todos');
        await p2.screenshot({ path: path.join(capturas, 'exemplo-escuro.png') });
        await p2.close();
      }
      assert.deepEqual(erros, [], 'sem erro de JavaScript');
      await p.close();
    }
    console.log('ok: o protótipo de exemplo monta com as peças reais, em tela cheia no aparelho e na moldura dos três, com a peça nova marcada, nos dois temas');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
  process.exit(falhou ? 1 : 0);
})();
