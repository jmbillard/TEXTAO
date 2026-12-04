// Ponta a ponta do protótipo de exemplo (#446), rodado à parte do vitest: `npm run e2e:prototipo`.
//
// Monta `prototipos/exemplo` com o `npm run prototipo` (as peças reais do app, num HTML único, na moldura) e confere,
// nos três aparelhos da moldura:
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
    const abrir = async (hash) => {
      const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
      const erros = [];
      p.on('pageerror', (e) => erros.push(e.message));
      p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
      await p.goto(`file://${html}#${hash}`);
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].length === 3 && [...document.querySelectorAll('iframe')].every((f) => f.contentDocument?.querySelector('.prod-pagina')));
      await p.waitForTimeout(400);
      return { p, erros, frames: () => p.frames().filter((f) => f !== p.mainFrame()) };
    };

    // (a) e (b), no claro, alternativa A
    {
      const { p, erros, frames } = await abrir('tela=producoes&alt=A&tema=claro');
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
      // (c) a aba é estado local: troca só no aparelho clicado
      const [celular, , computador] = frames();
      await computador.click('.abas-cad [role="tab"][aria-label^="Meus"]');
      assert.equal(await computador.locator('.prod-cards > li').count(), 2, 'a aba Meus mostra os dois de Ana');
      assert.equal(await celular.locator('.prod-cards > li').count(), 3, 'o outro aparelho fica onde estava');
      // o card abre a tela do card, nos três
      await computador.locator('.prod-cards > li').first().click();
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
      const { p, erros, frames } = await abrir('tela=producoes&alt=B&tema=escuro');
      for (const f of frames()) {
        const r = await f.evaluate(() => ({ novas: document.querySelectorAll('[data-peca-nova]').length, tema: document.documentElement.dataset.theme, cards: document.querySelectorAll('.prod-cards > li').length }));
        assert.deepEqual(r, { novas: 0, tema: 'dark', cards: 3 }, 'a B sem o resumo, no escuro');
      }
      if (capturas) {
        const { p: p2 } = await abrir('tela=producoes&alt=A&tema=escuro');
        await p2.screenshot({ path: path.join(capturas, 'exemplo-escuro.png') });
        await p2.close();
      }
      assert.deepEqual(erros, [], 'sem erro de JavaScript');
      await p.close();
    }
    console.log('ok: o protótipo de exemplo monta com as peças reais, a peça nova marcada, nos três aparelhos e nos dois temas');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
  process.exit(falhou ? 1 : 0);
})();
