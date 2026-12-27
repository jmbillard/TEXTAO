// Ponta a ponta dos itens dos menus (#470), rodado à parte do vitest: `npm run e2e:menus-sem-sombra`.
//
// "Nada de sombras dentro dos itens do menu de contexto": só o menu (a caixa) leva sombra (`--sombra-menu`); os itens
// (menuitem, menuitemradio, option, `.menu-item`) ficam sem `box-shadow` (e, no foco do teclado, sem contorno: o foco é o fundo tingido) em todos os estados (parado, hover, foco do
// teclado), em todos os estilos visuais (Clássico, Gradientes, Careta, Retrô 8-bit e Cyberpunk, no claro e no escuro) e
// no computador e no celular. Na conferência, só o Clássico no claro, nos dois aparelhos; os 5 estilos nos dois temas
// rodam no modo visual (`E2E_MODO=visual`, #554). O estado do item é o fundo levemente tingido (o foco do teclado também). Abre, na Vitrine,
// cada botão que abre um menu (`aria-haspopup`) e confere os itens que aparecem. Sem exceção.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:menus-sem-sombra
const assert = require('node:assert/strict');
const { montar, abrir, lembrar, CHEFE } = require('./temas.cjs');
const { variantes, ESTILOS } = require('./variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:menus-sem-sombra');
  process.exit(2);
}

const ITENS = '.menu-de-contexto :is([role=menuitem], [role=menuitemradio], .menu-item), [role=listbox] [role=option], [role=menu] [role=menuitem], .menu .menu-item';

const inerte = (alvo) => alvo.evaluate((e) => !!e.closest('[inert]'));

/** Os itens que o menu aberto mostra, com o `box-shadow` de cada um no hover e no foco; vazio é o certo. */
async function comSombra(p) {
  const itens = p.locator(ITENS);
  const n = await itens.count();
  const achados = [];
  for (let i = 0; i < n; i++) {
    const it = itens.nth(i);
    // o menu parado da Vitrine (`inert`) não recebe o ponteiro: esperar por ele levava 30 s por item
    if (!(await it.isVisible()) || (await inerte(it))) continue;
    for (const estado of ['parado', 'hover', 'foco']) {
      if (estado === 'hover') await it.hover({ trial: false }).catch(() => {});
      if (estado === 'foco') {
        await p.keyboard.press('Shift');
        await it.focus();
      }
      const r = await it.evaluate((e) => ({ s: getComputedStyle(e).boxShadow, o: getComputedStyle(e).outlineStyle, nome: (e.textContent || '').trim().slice(0, 20) }));
      if (r.s !== 'none') achados.push(`${r.nome} (${estado}): ${r.s}`);
      if (estado === 'foco' && r.o !== 'none') achados.push(`${r.nome} (foco): contorno ${r.o} (o foco é o fundo tingido)`);
    }
  }
  return { n, achados };
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    let total = 0;
    for (const { estilo, tema: modo, aparelho } of variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], estilos: ESTILOS, sempre: { aparelhos: ['computador', 'celular'] } })) {
      const celular = aparelho === 'celular';
      await lembrar(s, CHEFE, estilo);
      const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo, celular });
      await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
      const gatilhos = p.locator('#peca-MenuDeContexto .botao, [aria-haspopup]');
      const quantos = await gatilhos.count();
      for (let i = 0; i < quantos; i++) {
        const g = gatilhos.nth(i);
        if (!(await g.isVisible()) || (await inerte(g))) continue;
        await g.scrollIntoViewIfNeeded();
        await g.click({ timeout: 3000 }).catch(() => {});
        await p.waitForTimeout(250);
        const r = await comSombra(p);
        total += r.n;
        assert.deepEqual(r.achados, [], `${estilo}/${modo}/${aparelho}: itens de menu com sombra`);
        await p.keyboard.press('Escape');
        await p.mouse.move(0, 0);
      }
      assert.deepEqual(erros, [], 'sem erro na página');
      await ctx.close();
    }
    assert.ok(total > 10, `a varredura achou itens de menu (${total})`);
    console.log(`e2e menus sem sombra: ok (${total} itens)`);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
