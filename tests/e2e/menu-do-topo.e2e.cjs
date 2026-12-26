// Ponta a ponta do menu que sai da barra do topo, com a página rolando: `npm run e2e:menu-do-topo`.
//
// Com o menu do perfil ou o seletor de área aberto, ou a busca em uso, a barra fica presa no alto e nada é cortado, com
// a roda do mouse para baixo e para cima, a 1440, 820 e 390 px. Na Configuração, onde a barra some e volta (#232), o
// menu também é aberto depois de rolar. "Inteiro" é cada ponto do menu (os cantos, as bordas e o meio) responder ao
// clique: o recorte e o que passa por cima falham aqui.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:menu-do-topo
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { montar, abrir, lembrar, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:menu-do-topo');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const TELAS = [
  ['configuracao', '#/configuracao/pessoas', '.cfg'],
  ['pendencias', '#/pendencias', '.pd-tela'],
  ['hoje', '#/', '.hoje-arranjo'],
  ['fila', '#/designer', '.biblioteca'],
  ['pauta', '#/pauta', '.pagina.pauta'],
];
const MENUS = [
  ['perfil', '.perfil-botao', '.perfil-painel'],
  ['seletor de área', '.seletor-area', '.areas-menu'],
];

/** O que está errado com o menu aberto agora: fora da janela, cortado ou coberto em algum ponto, ou a barra saindo. */
const defeitos = (p, menu) =>
  p.evaluate((menu) => {
    const m = document.querySelector(menu);
    if (!m) return ['o menu fechou'];
    const r = m.getBoundingClientRect();
    const lista = [];
    const barra = document.querySelector('.barra-topo').getBoundingClientRect();
    if (barra.top < -0.5) lista.push(`a barra saiu (topo ${Math.round(barra.top)})`);
    if (r.top < 0 || r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) lista.push(`fora da janela (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    // para dentro do raio do painel, onde o canto arredondado não conta
    for (const x of [r.left + 8, (r.left + r.right) / 2, r.right - 8])
      for (const y of [r.top + 8, (r.top + r.bottom) / 2, r.bottom - 8]) if (!m.contains(document.elementFromPoint(x, y))) lista.push(`cortado ou coberto em ${Math.round(x)},${Math.round(y)}`);
    return lista;
  }, menu);

/** A roda do mouse de verdade, fora do menu, e a tela parada depois. */
async function roda(p, dy) {
  await p.mouse.move(6, p.viewportSize().height - 60);
  await p.mouse.wheel(0, dy);
  await p.waitForTimeout(450);
}

/** A página alta o bastante para rolar, em qualquer tela, com os dados que houver. */
const esticar = (p) => p.evaluate(() => document.querySelector('.pagina').insertAdjacentHTML('beforeend', '<div style="height: 1600px; flex: none"></div>'));

(async () => {
  const s = await montar();
  await lembrar(s, CHEFE, 'classico');
  // sem o convite do tour, que cobre a Fila na primeira vez
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE } });
  const b = await chromium.launch();
  const achados = [];
  try {
    for (const largura of [1440, 820, 390]) {
      for (const [tela, hash, pronta] of TELAS) {
        const { ctx, p, erros } = await abrir(b, s, CHEFE, hash, { modo: 'claro' });
        await p.setViewportSize({ width: largura, height: 800 });
        await p.locator(pronta).first().waitFor({ timeout: 30000 });
        await p.waitForTimeout(500);
        await esticar(p);
        const conferir = async (menu, passo, nome) => {
          const d = await defeitos(p, menu);
          if (d.length) achados.push(`${largura} ${tela}, ${nome}, ${passo}: ${d[0]}`);
        };
        for (const [nome, botao, menu] of MENUS) {
          // aberto no alto da página
          await p.evaluate(() => window.scrollTo(0, 0));
          await p.waitForTimeout(400);
          await p.locator(botao).click();
          await p.locator(menu).waitFor();
          await p.waitForTimeout(300);
          for (const [passo, dy] of [['rolou um pouco', 60], ['rolou mais', 500], ['voltou um pouco', -120], ['desceu de novo', 300]]) {
            await roda(p, dy);
            assert.ok(await p.evaluate(() => scrollY > 0), `${largura} ${tela}: a página rola`);
            await conferir(menu, passo, nome);
          }
          if (CAPTURAS && nome === 'perfil') await p.screenshot({ path: join(CAPTURAS, `${tela}-${largura}-rolado.png`) });
          await p.keyboard.press('Escape');
          await p.mouse.click(6, p.viewportSize().height - 60);
          await p.locator(menu).waitFor({ state: 'detached' });
          // aberto com a página já rolada: só a Configuração traz a barra de volta
          // fora da Configuração, fechado com a página rolada, a barra sai deslizando (e de uma vez com o movimento reduzido)
          if (tela !== 'configuracao') {
            if (nome !== 'perfil') continue;
            for (const reducedMotion of ['no-preference', 'reduce']) {
              await p.emulateMedia({ reducedMotion });
              await p.evaluate(() => window.scrollTo(0, 500));
              await p.evaluate(() => window.scrollTo(0, 0));
              await p.locator(botao).click();
              await p.locator(menu).waitFor();
              await roda(p, 500);
              const topos = await p.evaluate(async () => {
                const barra = document.querySelector('.barra-topo');
                const lidos = [];
                document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                for (let i = 0; i < 30; i++) {
                  await new Promise((ok) => requestAnimationFrame(ok));
                  lidos.push(Math.round(barra.getBoundingClientRect().top));
                }
                return lidos;
              });
              const noMeio = topos.some((t) => t < -2 && t > -55);
              if (noMeio !== (reducedMotion === 'no-preference')) achados.push(`${largura} ${tela}, ao fechar (${reducedMotion}): ${[...new Set(topos)]}`);
              assert.ok(topos.at(-1) <= -59, `${largura} ${tela}: fechada, a barra sai (${topos.at(-1)})`);
            }
            await p.emulateMedia({ reducedMotion: 'no-preference' });
            continue;
          }
          await roda(p, 400);
          await roda(p, -200);
          await p.locator(botao).click();
          await p.locator(menu).waitFor();
          await p.waitForTimeout(300);
          for (const [passo, dy] of [['aberto depois de rolar', 0], ['e desceu', 120], ['e subiu', -80]]) {
            await roda(p, dy);
            await conferir(menu, passo, nome);
          }
          await p.keyboard.press('Escape');
          await p.mouse.click(6, p.viewportSize().height - 60);
          await p.locator(menu).waitFor({ state: 'detached' });
        }
        // a busca em uso: o campo não sai da tela
        const busca = p.locator('.barra-topo .busca.lupa input');
        if (await busca.count()) {
          await p.evaluate(() => window.scrollTo(0, 0));
          await p.waitForTimeout(400);
          await p.locator('.barra-topo .busca.lupa').click();
          for (const dy of [60, 500, -120, 300]) {
            await roda(p, dy);
            const topo = await busca.evaluate((e) => e.getBoundingClientRect().top);
            if (topo < 0) achados.push(`${largura} ${tela}, a busca, rolagem ${dy}: saiu da tela (${Math.round(topo)})`);
          }
        }
        assert.deepEqual(erros, [], `${largura} ${tela}: erros na página`);
        await ctx.close();
      }
    }
    assert.deepEqual(achados, [], `menus da barra do topo:\n${achados.join('\n')}`);
    console.log(`e2e menu do topo: ok (${TELAS.length} telas, 1440, 820 e 390)`);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
