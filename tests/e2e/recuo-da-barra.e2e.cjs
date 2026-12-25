// Ponta a ponta do lugar da barra de rolagem, rodado à parte do vitest: `npm run e2e:recuo-da-barra`.
//
// Acima de 600 px, a página tem a mesma largura com e sem a barra de rolagem da janela, em toda tela: nada anda de lado
// quando ela aparece ou some, nem de uma tela para a outra, e nada rola de lado. Quem muda o zoom (ou liga um mouse no
// Mac) com a tela aberta muda a largura da barra, e o recuo acompanha. Na impressão não há recuo.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:recuo-da-barra
const assert = require('node:assert/strict');
const { montar, abrir, quieta, CHEFE, RITA, ROTEIRO } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:recuo-da-barra');
  process.exit(2);
}

const LARGURAS = [601, 768, 1024, 1280, 1440, 1920];
const [BAIXA, ALTA] = [300, 5000];
const DO_CHEFE = [
  ['Hoje', '#/', '.hoje-arranjo'],
  ['Fila', '#/designer', '.barra-topo'],
  ['Produções', '#/designer/producoes', '.prod-card'],
  ['Filmes', '#/filmes', '.barra-topo'],
  ['Pauta', '#/pauta', '.pauta-cabeca'],
  ['Montar a pauta', '#/pauta/montar', '.montar-pagina'],
  ['Roteiros', '#/roteiros', '.barra-topo'],
  ['Campanhas', '#/campanhas', '.barra-topo'],
  ['Pendências', '#/pendencias', '.barra-topo'],
  ['Configuração', '#/configuracao', '.cfg'],
];
const DA_RITA = [
  ['Roteiros da redatora', '#/roteiros', '.meus-roteiros'],
  ['Escrita', `#/roteiros/${ROTEIRO}`, '.folha-escrita'],
];

/** Onde está, de lado, cada coisa do topo e cada bloco da página; e se há barra ou rolagem de lado. */
const medir = (p) =>
  p.evaluate(() => {
    const lados = {};
    document.querySelectorAll('.barra-topo, .barra-topo a, .barra-topo button, .pagina > :not(.ponteiros, .estatisticas), .estatisticas > *, .escrita > *').forEach((e, i) => {
      const r = e.getBoundingClientRect();
      if (r.width) lados[`${i} ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`] = [Math.round(r.left * 10) / 10, Math.round(r.right * 10) / 10];
    });
    const raiz = document.documentElement;
    const lupa = document.querySelector('.lupa-da-barra');
    return { lados, lupa: lupa && Math.round(lupa.getBoundingClientRect().left * 10) / 10, barra: innerWidth - raiz.clientWidth, deLado: raiz.scrollWidth - raiz.clientWidth, recuo: getComputedStyle(document.body).paddingRight };
  });

async function principal() {
  const s = await montar();
  // com a barra que ocupa lugar, como no Windows e no Linux
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const falhas = [];
  const conferir = (ok, o) => (ok ? console.log(`ok · ${o}`) : (falhas.push(o), console.log(`FALHOU · ${o}`)));
  let falhou = false;
  try {
    for (const [pessoa, telas] of [[CHEFE, DO_CHEFE], [RITA, DA_RITA]]) {
      const { ctx, p, erros } = await abrir(b, s, pessoa, telas[0][1], { modo: 'claro' });
      const lupas = new Map();
      for (const [tela, endereco, pronto] of telas) {
        await p.setViewportSize({ width: 1440, height: 900 });
        await p.evaluate((h) => (location.hash = h), endereco);
        await p.locator(pronto).first().waitFor({ timeout: 20000 });
        await p.waitForTimeout(1200);
        const parou = await p.evaluate(() => location.hash);
        assert.ok(parou.startsWith(endereco), `${tela}: abriu ${parou} no lugar de ${endereco}`);
        for (const largura of LARGURAS) {
          const vistas = [];
          for (const altura of [BAIXA, ALTA]) {
            await p.setViewportSize({ width: largura, height: altura });
            await p.waitForTimeout(500);
            await quieta(p);
            vistas.push(await medir(p));
          }
          const [com, sem] = vistas;
          const andou = Object.keys(com.lados).filter((k) => sem.lados[k] && com.lados[k].some((x, i) => Math.abs(x - sem.lados[k][i]) > 0.5));
          conferir(!andou.length, `${tela} ${largura}: com barra (${com.barra}) e sem (${sem.barra}), nada anda de lado${andou.length ? `: ${andou.slice(0, 3).map((k) => `${k} ${com.lados[k]} → ${sem.lados[k]}`).join('; ')}` : ''}`);
          conferir(com.deLado <= 0 && sem.deLado <= 0, `${tela} ${largura}: nada rola de lado (${com.deLado}, ${sem.deLado})`);
          // a 601 px, os caminhos do topo enchem a barra, e o nome do escolhido empurra a lupa
          for (const v of vistas) if (largura > 601 && v.lupa !== null) lupas.set(largura, [...(lupas.get(largura) ?? []), [tela, v.lupa]]);
        }
      }
      for (const [largura, vistas] of lupas) {
        const xs = vistas.map(([, x]) => x);
        conferir(Math.max(...xs) - Math.min(...xs) <= 0.5, `${pessoa} ${largura}: a lupa no mesmo lugar em toda tela, com e sem barra (${[...new Set(xs)].join(', ')})`);
      }
      assert.deepEqual(erros, [], 'sem erro na página');
      await ctx.close();
    }

    // a barra muda de largura com a tela aberta, como no zoom
    const { ctx, p } = await abrir(b, s, CHEFE, '#/pauta', { modo: 'claro' });
    await p.locator('.pauta-cabeca').waitFor();
    for (const largura of [12, 19]) {
      await p.addStyleTag({ content: `::-webkit-scrollbar { width: ${largura}px; }` });
      await p.setViewportSize({ width: 1440, height: BAIXA });
      await p.waitForTimeout(450);
      const com = await medir(p);
      await p.setViewportSize({ width: 1440, height: ALTA });
      await p.waitForTimeout(450);
      const sem = await medir(p);
      conferir(com.barra === largura && com.lupa === sem.lupa, `a barra passa a ${com.barra} px com a tela aberta: a lupa fica (${com.lupa}, ${sem.lupa})`);
    }
    await p.emulateMedia({ media: 'print' });
    conferir((await medir(p)).recuo === '0px', `na impressão, sem recuo (${(await medir(p)).recuo})`);
    await ctx.close();
    assert.deepEqual(falhas, []);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
