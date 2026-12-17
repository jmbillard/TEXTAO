// Ponta a ponta dos nomes das abas da barra do topo, rodado à parte do vitest: `npm run e2e:abas-do-topo`.
//
// "Vários itens cortados no menu em cima": nenhum texto da barra do topo (os nomes dos caminhos, o número da Fila, o
// seletor de área, o perfil) fica cortado nem com reticências, em nenhuma tela e em nenhuma largura: 1280, 1366, 1440 e
// 1680 px, o tablet (820 px) e o celular (390 px), no claro e no escuro. Um texto à vista falha se a caixa dele tem
// `scrollWidth > clientWidth` ou se um pai que corta (`overflow` diferente de `visible`) ou a janela o cortam.
//
// Confere também o meio da troca (#305): quando os nomes aparecem (a barra alarga de "só o aberto" para "todos") e quando
// o nome passa de uma aba para a outra, nenhum nome à vista (opacidade acima de 0,5) fica cortado em nenhum quadro.
// Antes, o nome ficava inteiro na cor enquanto a coluna dele ainda abria: "Fil", "Produçõ", "Campanh".
//
// A barra é uma só por pessoa (#587), a do papel, em todas as telas: a de cada um tem os mesmos caminhos no Hoje, na
// Pauta e nos Roteiros (e nas outras telas da lista), e quem não é designer não ganha Fila, Produções nem Campanhas na Pauta.
//
// Pessoas fictícias. Com CAPTURAS=pasta, as capturas do topo (densidade 2). Precisa do Playwright com o Chromium:
// NODE_PATH=$(npm root -g) npm run e2e:abas-do-topo
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, quieta, CHEFE, LIA, BRUNO, RITA } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:abas-do-topo');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const LARGURAS = [1280, 1366, 1440, 1680, 820];
const CELULAR = 390;

/** As telas de cada pessoa: o nome e o endereço. A administradora vê todos os caminhos e o seletor de área. */
const TELAS = [
  [CHEFE, 'admin', [['hoje', '#/'], ['fila', '#/designer'], ['producoes', '#/designer/producoes'], ['campanhas', '#/campanhas'], ['roteiros', '#/roteiros'], ['pauta', '#/pauta'], ['filmes', '#/filmes'], ['configuracao', '#/configuracao'], ['pendencias', '#/pendencias']]],
  [LIA, 'designer', [['hoje', '#/'], ['fila', '#/designer'], ['producoes', '#/designer/producoes'], ['campanhas', '#/campanhas'], ['roteiros', '#/roteiros'], ['pauta', '#/pauta']]],
  [BRUNO, 'editor', [['hoje', '#/'], ['producoes', '#/editor/producoes'], ['roteiros', '#/editor'], ['pauta', '#/pauta'], ['configuracao', '#/configuracao']]],
  [RITA, 'redator', [['hoje', '#/'], ['roteiros', '#/redator'], ['roteiros-da-designer', '#/roteiros'], ['pauta', '#/pauta']]],
];

/** A barra de cada papel (#587), a mesma em todas as telas: os caminhos, na ordem do topo. */
// sem os Filmes ligados, a da Designer fica sem o caminho dos Filmes
const DA_DESIGNER = ['topo-hoje', 'topo-agenda', 'topo-producoes', 'topo-campanhas', 'topo-roteiros', 'topo-pauta'];
const BARRA = {
  admin: DA_DESIGNER,
  designer: DA_DESIGNER,
  editor: ['topo-hoje', 'topo-producoes', 'topo-roteiros', 'topo-pauta'],
  redator: ['topo-hoje', 'topo-roteiros', 'topo-pauta'],
};

/** O caminho aberto em cada tela; a Configuração e os Cadastros não são caminho. */
const ABERTO = { hoje: 'topo-hoje', fila: 'topo-agenda', producoes: 'topo-producoes', campanhas: 'topo-campanhas', roteiros: 'topo-roteiros', 'roteiros-da-designer': 'topo-roteiros', pauta: 'topo-pauta' };

/** Os caminhos da barra à vista e o aberto. */
const caminhosDaBarra = (p) =>
  p.locator('.barra-topo nav.caminhos-do-topo > a').evaluateAll((as) => ({ caminhos: as.map((a) => a.classList[0]), aberto: as.find((a) => a.classList.contains('aberto'))?.classList[0] ?? null }));

/** Os textos à vista da barra do topo que estão cortados: pela própria caixa, por um pai que corta ou pela janela. */
const cortesNoTopo = (p) =>
  p.evaluate(() => {
    const barra = document.querySelector('.barra-topo');
    if (!barra) return ['sem a barra do topo'];
    const aVista = (e) => {
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        const c = getComputedStyle(x);
        if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.05) return false;
      }
      return true;
    };
    const achados = [];
    const andar = document.createTreeWalker(barra, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const dono = n.parentElement;
      if (!n.nodeValue.trim() || !dono || !aVista(dono)) continue;
      const caixa = dono.getBoundingClientRect();
      // o texto só para o leitor de tela (a caixa de 1 px) não é de ver
      if (caixa.width <= 1 && caixa.height <= 1) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(n);
      const t = faixa.getBoundingClientRect();
      if (t.width < 1 || t.height < 1) continue;
      const texto = n.nodeValue.trim().slice(0, 24);
      const c = getComputedStyle(dono);
      if (c.display !== 'inline' && dono.scrollWidth > dono.clientWidth + 1) achados.push(`"${texto}": a caixa é menor que o texto (${dono.scrollWidth} > ${dono.clientWidth})`);
      if (c.textOverflow === 'ellipsis' && dono.scrollWidth > dono.clientWidth) achados.push(`"${texto}": com reticências`);
      for (let x = dono; x && x !== document.body; x = x.parentElement) {
        const cx = getComputedStyle(x);
        if (cx.overflowX === 'visible') continue;
        const r = x.getBoundingClientRect();
        if (t.left < r.left - 1 || t.right > r.right + 1) {
          achados.push(`"${texto}": cortado por ${x.tagName.toLowerCase()}.${[...x.classList].join('.')} (${Math.round(t.left)}–${Math.round(t.right)} fora de ${Math.round(r.left)}–${Math.round(r.right)})`);
          break;
        }
      }
      if (t.left < -1 || t.right > window.innerWidth + 1) achados.push(`"${texto}": passa da janela`);
    }
    return achados;
  });

/**
 * Lê o topo a cada quadro, durante `ms`, enquanto a troca corre, e devolve os nomes à vista (opacidade acima de 0,5)
 * que ficaram cortados pela coluna deles em algum quadro.
 */
const cortesNaTroca = (p, ms) =>
  p.evaluate(
    (ms) =>
      new Promise((pronto) => {
        const achados = new Set();
        const fim = performance.now() + ms;
        const ler = () => {
          for (const a of document.querySelectorAll('.barra-topo nav.caminhos-do-topo > a')) {
            const caixa = a.querySelector('.caminho-nome');
            const texto = a.querySelector('.caminho-texto');
            if (!caixa || !texto || Number(getComputedStyle(caixa).opacity) <= 0.5) continue;
            const falta = texto.getBoundingClientRect().width - caixa.getBoundingClientRect().width;
            if (falta > 2) achados.add(`${a.classList[0]} (${Math.round(falta)} px a menos, opacidade ${Number(getComputedStyle(caixa).opacity).toFixed(2)})`);
          }
          if (performance.now() < fim) requestAnimationFrame(ler);
          else pronto([...achados]);
        };
        requestAnimationFrame(ler);
      }),
    ms,
  );

async function abrirContexto(b, s, email, { modo, celular = false }) {
  const ctx = await b.newContext({
    viewport: celular ? { width: CELULAR, height: 844 } : { width: 1440, height: 900 },
    ...(celular ? { isMobile: true, hasTouch: true } : {}),
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: modo === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
    ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}),
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  return { ctx, p, erros };
}

async function irPara(p, s, hash) {
  await p.goto(s.url + hash);
  // a Configuração e os Cadastros não são caminho: a barra fica sem aberto
  await p.locator('.barra-topo nav.caminhos-do-topo').first().waitFor({ timeout: 20000 });
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 20000 });
  await quieta(p);
  await p.waitForTimeout(300);
  await quieta(p);
}

async function capturar(p, nome, largura) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), clip: { x: 0, y: 0, width: largura, height: 76 } });
}

/** As capturas do meio da troca (os nomes aparecendo), com o movimento parado em cada momento. */
async function capturarATroca(b, s) {
  const { ctx, p } = await abrirContexto(b, s, CHEFE, { modo: 'claro' });
  for (const ms of [100, 250, 400]) {
    await p.setViewportSize({ width: 1100, height: 900 });
    await irPara(p, s, '#/');
    await p.setViewportSize({ width: 1680, height: 900 });
    await p.locator('.barra-topo nav.caminhos-do-topo[data-nomes="todos"]').waitFor();
    await p.evaluate((ms) => {
      for (const a of document.getAnimations()) {
        if (!a.effect?.target?.closest?.('.barra-topo')) continue;
        a.pause();
        a.currentTime = ms;
      }
    }, ms);
    await capturar(p, `troca-nomes-aparecendo-${ms}ms`, 1680);
    await p.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    await quieta(p);
  }
  await ctx.close();
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    if (CAPTURAS) await capturarATroca(b, s);
    let conferidas = 0;
    for (const modo of ['claro', 'escuro']) {
      for (const [email, quem, telas] of TELAS) {
        // o computador e o tablet: a mesma página, na largura de cada um
        {
          const { ctx, p, erros } = await abrirContexto(b, s, email, { modo });
          for (const [tela, hash] of telas) {
            for (const largura of LARGURAS) {
              await p.setViewportSize({ width: largura, height: 900 });
              await irPara(p, s, hash);
              const onde = `${quem}, ${tela}, ${largura} px, ${modo}`;
              assert.deepEqual(await cortesNoTopo(p), [], `${onde}: nenhum texto do topo cortado`);
              conferidas++;
              if (largura === 1440) {
                const barra = await caminhosDaBarra(p);
                assert.deepEqual(barra.caminhos, BARRA[quem], `${onde}: a barra do papel, a mesma em todas as telas (#587)`);
                // sem os Filmes ligados, o #/filmes leva ao Hoje
                if (tela !== 'filmes') assert.equal(barra.aberto, ABERTO[tela] ?? null, `${onde}: o caminho da tela aberto`);
              }
              if (modo === 'claro' && (tela === 'hoje' || quem === 'admin') && [1280, 1440, 820].includes(largura)) await capturar(p, `topo-${quem}-${tela}-${largura}-${modo}`, largura);
            }
          }
          assert.deepEqual(erros, [], `${quem}, ${modo}: sem erro na página`);
          await ctx.close();
        }
        // o celular
        {
          const { ctx, p, erros } = await abrirContexto(b, s, email, { modo, celular: true });
          for (const [tela, hash] of telas) {
            await irPara(p, s, hash);
            assert.deepEqual(await cortesNoTopo(p), [], `${quem}, ${tela}, celular, ${modo}: nenhum texto do topo cortado`);
            conferidas++;
            if (tela === 'hoje' && modo === 'claro') await capturar(p, `topo-${quem}-${tela}-celular-${modo}`, CELULAR);
          }
          assert.deepEqual(erros, [], `${quem}, celular, ${modo}: sem erro na página`);
          await ctx.close();
        }
      }
      console.log(`  ✓ ${modo}: nenhum texto do topo cortado, em todas as telas, a ${LARGURAS.join(', ')} e ${CELULAR} px`);
    }

    // o meio da troca: a barra alarga e os nomes aparecem; o nome passa de uma aba para a outra
    for (const modo of ['claro', 'escuro']) {
      const { ctx, p, erros } = await abrirContexto(b, s, CHEFE, { modo });
      await p.setViewportSize({ width: 1100, height: 900 });
      await irPara(p, s, '#/');
      const nav = p.locator('.barra-topo nav.caminhos-do-topo');
      assert.equal(await nav.getAttribute('data-nomes'), 'ativo', `${modo}: a 1100 px, só o nome do aberto`);
      // os nomes aparecem
      await p.setViewportSize({ width: 1680, height: 900 });
      assert.deepEqual(await cortesNaTroca(p, 900), [], `${modo}: os nomes aparecendo, nenhum à vista cortado`);
      assert.equal(await nav.getAttribute('data-nomes'), 'todos', `${modo}: a 1680 px, todos os nomes`);
      await quieta(p);
      // os nomes somem
      await p.setViewportSize({ width: 1100, height: 900 });
      assert.deepEqual(await cortesNaTroca(p, 900), [], `${modo}: os nomes sumindo, nenhum à vista cortado`);
      await quieta(p);
      // o nome passa do Hoje para as Produções e delas para a Pauta
      for (const destino of ['.topo-producoes', '.topo-pauta']) {
        await nav.locator(destino).click();
        assert.deepEqual(await cortesNaTroca(p, 900), [], `${modo}: a troca para ${destino}, nenhum nome à vista cortado`);
        await quieta(p);
      }
      assert.deepEqual(erros, [], `${modo}: a troca sem erro na página`);
      await ctx.close();
    }
    console.log('  ✓ a troca: os nomes aparecendo, sumindo e passando de uma aba para a outra, nenhum à vista cortado');
    console.log(`e2e abas do topo: ok (${conferidas} telas conferidas)`);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
