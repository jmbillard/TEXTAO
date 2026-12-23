// As iniciais no centro do círculo (#474): as peças de verdade, tiradas da Vitrine, em cada tamanho que o app usa, em 16
// posições fracionárias (o card cai em qualquer fração de pixel, e o fundo e a letra arredondam cada um por si). Mede
// pelo pixel o meio da tinta das letras contra o meio do círculo, na densidade 1 e na 2, em cada estilo e modo.
//
//   NODE_PATH=$(npm root -g) npm run e2e:iniciais
const assert = require('node:assert/strict');
const { montar, CHEFE } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:iniciais');
  process.exit(2);
}

const TOLERANCIA = 0.51;
const POSICOES = 16;
// [a peça, o diâmetro, o corpo da letra]
const TAMANHOS = [
  ...[[18, 7.5], [20, 8.5], [22, 9], [24, 10], [26, 10], [28, 11], [30, 11], [32, 12]].map((t) => ['cu-bolinha', ...t]),
  ...[[18, 8], [22, 9], [24, 10], [28, 10.5]].map((t) => ['pauta-avatar', ...t]),
  ['prod-grupo-retrato', 30, 11.5],
  // o do perfil com a letra do estilo (no Retrô, a de pixel): o corpo não se força
  ['perfil-avatar', 28, 0],
  ['perfil-avatar', 34, 0],
];
const ESTILOS = ['classico', 'gradientes', 'retro', 'cyber'];

// o retrato do grupo (a Lista das Produções da edição) não tem vitrine: a marcação dele é montada aqui
const SEM_VITRINE = { 'prod-grupo-retrato': '<span class="prod-grupo-retrato designer"><span class="iniciais">VM</span></span>' };

/** Clona a peça da Vitrine no tamanho pedido, `POSICOES` vezes, cada uma 1/16 de pixel mais baixa que a anterior. */
const montarAmostra = (p, peca) =>
  p.evaluate(([[classe, tam, corpo], n, escrita]) => {
    const solta = document.createElement('template');
    solta.innerHTML = escrita ?? '';
    const modelo = solta.content.firstElementChild ?? [...document.querySelectorAll(`.${classe}`)].find((e) => /^\p{L}{2}$/u.test(e.textContent.trim()));
    if (!modelo) return false;
    document.getElementById('amostra')?.remove();
    const d = document.createElement('div');
    d.id = 'amostra';
    d.style.cssText = 'position:fixed;left:0;top:0;width:820px;height:80px;background:#777;z-index:99999';
    // a moldura da barra do topo, sem caixa: os estilos pintam o perfil por ela
    const barra = document.createElement('div');
    barra.className = 'barra-topo';
    barra.style.display = 'contents';
    d.append(barra);
    for (let k = 0; k < n; k++) {
      const e = modelo.cloneNode(true);
      e.style.cssText = `position:absolute;left:${10 + k * 50}px;top:${20 + k / n}px;width:${tam}px;height:${tam}px;${corpo ? `font-size:${corpo}px;` : ''}margin:0;box-shadow:none;outline:0;--cor:#2e7d32`;
      barra.append(e);
    }
    document.body.append(d);
    return true;
  }, [peca, POSICOES, SEM_VITRINE[peca[0]] ?? null]);

/** A distância, em px de CSS, entre o meio das letras e o meio do círculo de cada amostra (positiva: letras abaixo). */
async function medir(p, densidade) {
  const foto = async (css) => {
    const estilo = await p.addStyleTag({ content: css || ' ' });
    const png = await p.screenshot({ clip: { x: 0, y: 10, width: 820, height: 60 } });
    await estilo.evaluate((e) => e.remove());
    return png.toString('base64');
  };
  const fotos = [await foto(''), await foto('#amostra * { color: transparent !important }'), await foto('#amostra * { visibility: hidden !important }')];
  return p.evaluate(async ([fotos, densidade, n]) => {
    const [comLetra, semLetra, semCirculo] = await Promise.all(
      fotos.map(async (s) => {
        const img = new Image();
        img.src = `data:image/png;base64,${s}`;
        await img.decode();
        const tela = document.createElement('canvas');
        tela.width = img.width;
        tela.height = img.height;
        const g = tela.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, tela.width, tela.height);
      }),
    );
    // o meio do que difere entre duas fotos, na vertical, com a borda pesada pela cobertura do pixel
    const meio = (a, b, x0, x1) => {
      const linhas = Array.from({ length: a.height }, (_, y) => {
        let maior = 0;
        for (let x = x0; x < x1; x++) {
          const i = (y * a.width + x) * 4;
          maior = Math.max(maior, Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]));
        }
        return maior;
      });
      const teto = Math.max(...linhas);
      const cobre = linhas.map((v) => v / teto);
      const de = cobre.findIndex((v) => v > 0.12);
      const ate = cobre.findLastIndex((v) => v > 0.12);
      return (de + 1 - cobre[de] + ate + cobre[ate]) / 2;
    };
    return Array.from({ length: n }, (_, k) => {
      const x0 = Math.floor((8 + k * 50) * densidade);
      const x1 = Math.ceil((8 + k * 50 + 36) * densidade);
      return (meio(comLetra, semLetra, x0, x1) - meio(semLetra, semCirculo, x0, x1)) / densidade;
    });
  }, [fotos, densidade, POSICOES]);
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  const fora = [];
  try {
    for (const densidade of [1, 2]) {
      for (const modo of ['claro', 'escuro']) {
        const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: densidade, colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE } });
        const p = await ctx.newPage();
        const erros = [];
        p.on('pageerror', (e) => erros.push(String(e)));
        await p.goto(`${s.url}#/vitrine`);
        await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
        await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important }' });
        await p.locator('.pauta-avatar').first().waitFor({ state: 'attached' });
        await p.evaluate(() => document.fonts.ready);
        for (const estilo of ESTILOS) {
          await p.evaluate((e) => (e === 'classico' ? document.documentElement.removeAttribute('data-estilo') : document.documentElement.setAttribute('data-estilo', e)), estilo);
          for (const peca of TAMANHOS) {
            assert.ok(await montarAmostra(p, peca), `a Vitrine tem a .${peca[0]} com duas letras`);
            const desvios = await medir(p, densidade);
            const pior = Math.max(...desvios.map(Math.abs));
            if (!(pior <= TOLERANCIA)) fora.push(`${estilo} ${modo} ${densidade}x .${peca[0]} ${peca[1]} px: ${pior.toFixed(2)} px`);
          }
        }
        assert.deepEqual(erros, [], 'sem erro na página');
        await ctx.close();
      }
      console.log(`ok - densidade ${densidade}: ${TAMANHOS.length} tamanhos, ${ESTILOS.length} estilos, claro e escuro`);
    }
    assert.deepEqual(fora, [], `as iniciais a mais de meio pixel do centro (${fora.length})`);
    console.log('ok - as iniciais no centro do círculo');
  } finally {
    await b.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
