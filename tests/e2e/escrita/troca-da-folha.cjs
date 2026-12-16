// Ponta a ponta da troca Coluna ⇄ Página e do minimapa animados (#393), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=troca-da-folha node tests/e2e/escrita.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios) e abre um roteiro longo no editor.
// - Coluna → Página: a coluna ganha o tracejado do corte e os pedaços se afastam; o bloco à vista fica no mesmo lugar
//   da tela em todos os quadros da troca (medido antes, durante e depois). Página → Coluna: as páginas de antes se
//   juntam (a cópia) e somem no fim; o bloco à vista, também.
// - Nada vaza durante a troca (nenhum bloco sai da largura da folha, nenhuma rolagem de lado), no claro e no escuro,
//   no computador e no tablet.
// - O minimapa sai deslizando para a lateral no Original e volta do mesmo jeito; a janela segue a rolagem no mesmo
//   quadro (#460).
// - Com o movimento reduzido, nada anima (nem corte, nem cópia, nem deslize), e o bloco à vista continua no lugar.
// Com CAPTURAS=pasta, grava os quadros da troca (a animação parada em cada tempo).
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { trelloFalso } = require('../editor-celular.e2e.cjs');

const { subir } = require('../tour.e2e.cjs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=troca-da-folha node tests/e2e/escrita.e2e.cjs');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Bruno Teixeira'], pauta: [] };

function docLongo(cenas = 40) {
  const texto = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
  const P = (...c) => ({ type: 'paragraph', content: c });
  const content = [];
  for (let i = 1; i <= cenas; i++) {
    content.push(P(texto(`LOC: CENA ${i}, A FESTA FICTÍCIA SEGUE NA PRAÇA COM A BANDA E O PÚBLICO CANTANDO JUNTO ATÉ O FIM DA NOITE.`)));
    content.push(P(texto(`TÉC: corte seco para o palco ${i}, a luz acendendo devagar enquanto a câmera abre no público.`)));
    content.push(P(texto(`ARTE DA CENA ${i}`, [{ type: 'arte', attrs: { id: `m${i}`, subtipo: 'cartao', sugerido: false } }])));
  }
  return { type: 'doc', content };
}

async function semearLongo(api, id) {
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const iso = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
  const meta = { claquete: `CHAMADA_FESTA_TROCA_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`, titulo: 'Festa da troca', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: iso, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id, meta, doc: docLongo(), revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 40 }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status}`);
  // o original em Word (o .docx fictício das fixtures): a vista do Original, em que o minimapa sai
  const o = await fetch(`${api}/roteiros/${id}/original`, {
    method: 'PUT',
    headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'x-arquivo': 'Ficticio_Bordas_Tabela.docx' },
    body: readFileSync(join(__dirname, '..', '..', 'fixtures', 'Ficticio_Bordas_Tabela.docx')),
  });
  if (!o.ok) throw new Error(`original ${id}: ${o.status}`);
  return id;
}

async function escolherAFolha(api, folha) {
  const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ 'roteiro.folha': folha }) });
  if (!r.ok) throw new Error(`preferência da folha: ${r.status}`);
}

async function abrir(navegador, url, id, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/r/${id}`);
  await p.waitForSelector('.texto u.arte[data-id="m40"]', { timeout: 45000 });
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  await p.waitForTimeout(700);
  return { ctx, p, erros };
}

/** Rola até a cena `n` ficar no meio da tela. */
async function rolarAte(p, n) {
  await p.evaluate((n) => {
    const el = [...document.querySelectorAll('.ProseMirror > p')].find((x) => x.textContent.startsWith(`LOC: CENA ${n},`));
    scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' });
  }, n);
  await p.waitForTimeout(400);
}

/**
 * Clica na folha e mede, a cada quadro até a troca acabar, o bloco que estava à vista (o primeiro embaixo do topo), a
 * largura dos blocos contra a da folha e a rolagem de lado. Devolve as medidas e o que a troca pôs na tela.
 */
function trocarEMedir(p, folha) {
  return p.evaluate(async (folha) => {
    const linha = Math.max(0, document.querySelector('.pagina .topo')?.getBoundingClientRect().bottom ?? 0);
    const blocos = [...document.querySelectorAll('.ProseMirror > :not(.quebra-de-folha)')];
    const ancora = blocos.find((b) => b.getBoundingClientRect().bottom > linha);
    const topo = ancora.getBoundingClientRect().top;
    const artigo = document.querySelector('article.folha');
    const quadros = [];
    // as animações da troca (as de script; as transições e animações do CSS, como a janela do minimapa, ficam de fora)
    const daTroca = () => document.getAnimations().filter((x) => !(x instanceof CSSAnimation || x instanceof CSSTransition) && x.effect?.target?.closest?.('article.folha'));
    const medir = () => {
      const a = artigo.getBoundingClientRect();
      const fora = blocos.filter((b) => b.isConnected).map((b) => b.getBoundingClientRect()).filter((r) => r.left < a.left - 1 || r.right > a.right + 1).length;
      quadros.push({
        desvio: ancora.getBoundingClientRect().top - topo,
        fora,
        deLado: document.documentElement.scrollWidth - innerWidth,
        cortes: document.querySelectorAll('.corte-da-folha').length,
        copia: document.querySelectorAll('.folhas-a4-copia').length,
        animando: daTroca().length,
        y: scrollY,
        q: [...document.querySelectorAll('.quebra-de-folha')].map((x) => x.offsetHeight).join('/'),
        t: Math.round(performance.now()),
      });
    };
    document.querySelector(`.canto-da-folha .folha-do-texto [data-folha="${folha}"]`).click();
    medir();
    const inicio = performance.now();
    while (performance.now() - inicio < 650 || (daTroca().length && performance.now() - inicio < 3000)) {
      await new Promise((r) => requestAnimationFrame(r));
      medir();
    }
    await new Promise((r) => setTimeout(r, 50));
    medir();
    return { quadros, texto: ancora.textContent.slice(0, 30), paginas: document.querySelectorAll('article.folha > .folhas-a4-fundo:not(.folhas-a4-copia) .folha-a4').length, trocando: artigo.classList.contains('trocando-folha') };
  }, folha);
}

/** A troca parada em cada tempo, para o resumo: clica, pausa as animações e captura cada quadro. */
async function quadrosDaTroca(p, folha, nome) {
  if (!CAPTURAS) return;
  await p.evaluate((folha) => {
    document.querySelector(`.canto-da-folha .folha-do-texto [data-folha="${folha}"]`).click();
    for (const a of document.getAnimations()) a.pause();
  }, folha);
  for (const t of [0, 60, 120, 180, 250, 380]) {
    await p.evaluate((t) => {
      for (const a of document.getAnimations()) if (a.playState === 'paused') a.currentTime = t;
    }, t);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${String(t).padStart(3, '0')}ms.png`) });
  }
  await p.evaluate(() => {
    for (const a of document.getAnimations()) a.play();
  });
  await p.waitForTimeout(600);
}

async function aTroca(navegador, url, id, { tema, viewport, onde }) {
  const { ctx, p, erros } = await abrir(navegador, url, id, { viewport, colorScheme: tema });
  await p.locator('.canto-da-folha .folha-do-texto [data-folha="unica"][aria-checked="true"]').waitFor();
  await rolarAte(p, 18);

  // Coluna → Página: o corte aparece, os pedaços se afastam, o bloco à vista não sai do lugar
  const ida = await trocarEMedir(p, 'a4');
  assert.ok(ida.paginas > 1, `${onde}: a Página desenha as páginas`);
  assert.ok(ida.quadros.some((q) => q.animando > 0), `${onde}: a ida para a Página anima`);
  assert.ok(ida.quadros.some((q) => q.cortes > 0), `${onde}: o tracejado do corte aparece na coluna`);
  const desvioIda = Math.max(...ida.quadros.map((q) => Math.abs(q.desvio)));
  assert.ok(desvioIda < 3, `${onde}: o bloco à vista ("${ida.texto}") fica no lugar na ida (desvio de ${desvioIda.toFixed(1)}px: ${JSON.stringify(ida.quadros.map(({ desvio, y, q, t }) => ({ desvio, y, q, t })))})`);
  assert.equal(Math.max(...ida.quadros.map((q) => q.fora)), 0, `${onde}: nenhum bloco sai da largura da folha na ida`);
  assert.ok(Math.max(...ida.quadros.map((q) => q.deLado)) <= 0, `${onde}: nada rola de lado na ida`);
  const fimIda = ida.quadros.at(-1);
  assert.equal(fimIda.cortes + fimIda.animando, 0, `${onde}: no fim da ida, sem corte e sem animação`);
  console.log(`ok: ${onde}: Coluna → Página, o corte e a separação, o bloco à vista parado (máx. ${desvioIda.toFixed(1)}px)`);

  // Página → Coluna: as páginas se juntam, a cópia some no fim
  await rolarAte(p, 26);
  const volta = await trocarEMedir(p, 'unica');
  assert.equal(volta.paginas, 0, `${onde}: a Coluna sem páginas`);
  assert.ok(volta.quadros.some((q) => q.copia > 0 && q.animando > 0), `${onde}: na volta, as páginas de antes se juntam`);
  const desvioVolta = Math.max(...volta.quadros.map((q) => Math.abs(q.desvio)));
  assert.ok(desvioVolta < 3, `${onde}: o bloco à vista ("${volta.texto}") fica no lugar na volta (desvio de ${desvioVolta.toFixed(1)}px)`);
  assert.equal(Math.max(...volta.quadros.map((q) => q.fora)), 0, `${onde}: nenhum bloco sai da largura da folha na volta`);
  const fimVolta = volta.quadros.at(-1);
  assert.equal(fimVolta.copia + fimVolta.cortes + fimVolta.animando, 0, `${onde}: no fim da volta, sem a cópia, sem corte e sem animação`);
  assert.equal(volta.trocando, false, `${onde}: a coluna volta com o papel dela`);
  console.log(`ok: ${onde}: Página → Coluna, as páginas se juntam, o bloco à vista parado (máx. ${desvioVolta.toFixed(1)}px)`);

  if (CAPTURAS) {
    await rolarAte(p, 9);
    await quadrosDaTroca(p, 'a4', `${onde}-separar`);
    await quadrosDaTroca(p, 'unica', `${onde}-juntar`);
  }
  assert.deepEqual(erros, [], `${onde}: sem erro na página`);
  await ctx.close();
}

async function oMinimapa(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, id, { viewport: { width: 1440, height: 900 } });
  const trilho = p.locator('.minimapa-trilho');
  await p.locator('.minimapa-trilho.pronto').waitFor({ timeout: 10000 });
  // #460: a janela segue a rolagem no mesmo quadro, sem a transição que a deixava para trás (o minimapa.e2e mede)
  const transicao = await p.evaluate(() => getComputedStyle(document.querySelector('.minimapa-roteiro-janela')).transitionDuration);
  assert.equal(transicao, '0s', 'a janela do minimapa sem transição no lugar dela');
  // clica na vista e mede o deslocamento do trilho a cada quadro (o deslize)
  const deslize = (vista) =>
    p.evaluate(async (vista) => {
      const t = document.querySelector('.minimapa-trilho');
      document.querySelector(`.vista-folha [data-vista="${vista}"]`).click();
      // a transição nasce na troca do estilo: lida já, mesmo que o quadro seguinte demore (o Word desenhando)
      await new Promise((r) => requestAnimationFrame(r));
      getComputedStyle(t).transform;
      const desliza = t.getAnimations().some((a) => a.transitionProperty === 'transform' && a.effect.getTiming().duration > 100);
      const xs = [];
      for (let i = 0; i < 40; i++) {
        const tf = getComputedStyle(t).transform;
        xs.push(tf === 'none' ? 0 : new DOMMatrix(tf).m41);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { xs, desliza, fora: t.classList.contains('fora') };
    }, vista);
  // a primeira ida ao Original abre o Word (pesado): o deslize se mede nas seguintes
  await p.locator('.vista-folha [data-vista="original"]').click();
  await trilho.locator('.minimapa-roteiro').waitFor({ state: 'hidden', timeout: 5000 });
  await p.waitForTimeout(1500);
  const entrando = await deslize('texto');
  assert.equal(entrando.fora, false, 'nas Marcações, o minimapa volta');
  assert.ok(entrando.desliza || entrando.xs.some((x) => x < -1 && x > -23), `o minimapa volta deslizando da lateral (${entrando.xs.map((x) => x.toFixed(0)).join(',')})`);
  assert.ok(Math.abs(entrando.xs.at(-1)) < 0.5, 'o minimapa volta ao lugar');
  await p.waitForTimeout(800);
  const saindo = await deslize('original');
  assert.ok(saindo.fora, 'no Original, o minimapa sai');
  assert.ok(saindo.desliza || saindo.xs.some((x) => x < -1 && x > -23), `o minimapa sai deslizando (${saindo.xs.map((x) => x.toFixed(0)).join(',')})`);
  await trilho.locator('.minimapa-roteiro').waitFor({ state: 'hidden', timeout: 3000 });
  console.log('ok: o minimapa sai e entra deslizando da lateral; a janela segue a rolagem no mesmo quadro');
  assert.deepEqual(erros, [], 'minimapa: sem erro na página');
  await ctx.close();
}

async function menosMovimento(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, id, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await rolarAte(p, 18);
  for (const folha of ['a4', 'unica']) {
    const r = await trocarEMedir(p, folha);
    assert.equal(Math.max(...r.quadros.map((q) => q.animando)), 0, `menos movimento: nada anima na troca para ${folha}`);
    assert.equal(Math.max(...r.quadros.map((q) => q.cortes + q.copia)), 0, `menos movimento: sem corte e sem cópia (${folha})`);
    const desvio = Math.max(...r.quadros.map((q) => Math.abs(q.desvio)));
    assert.ok(desvio < 3, `menos movimento: o bloco à vista no lugar (${folha}, ${desvio.toFixed(1)}px)`);
  }
  const mapa = await p.evaluate(() => getComputedStyle(document.querySelector('.minimapa-trilho')).transitionDuration);
  assert.ok(mapa.split(',').every((d) => parseFloat(d) < 0.02), `menos movimento: o minimapa não desliza (${mapa})`);
  console.log('ok: com o movimento reduzido, a troca vai direto (sem animação), e o bloco à vista fica no lugar');
  assert.deepEqual(erros, [], 'menos movimento: sem erro na página');
  await ctx.close();
}

async function principal() {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const s = await subir({ trello: trelloFalso() });
  const navegador = await chromium.launch();
  try {
    const id = await semearLongo(s.api, 'trocadafolha1');
    await escolherAFolha(s.api, 'unica').catch(() => {});
    if (!process.env.SO_TABLET) await aTroca(navegador, s.url, id, { tema: 'light', viewport: { width: 1440, height: 900 }, onde: 'computador-claro' });
    if (!process.env.SO_TABLET) await aTroca(navegador, s.url, id, { tema: 'dark', viewport: { width: 1440, height: 900 }, onde: 'computador-escuro' });
    await aTroca(navegador, s.url, id, { tema: 'light', viewport: { width: 1024, height: 1366 }, onde: 'tablet-claro' });
    await aTroca(navegador, s.url, id, { tema: 'dark', viewport: { width: 1024, height: 1366 }, onde: 'tablet-escuro' });
    await oMinimapa(navegador, s.url, id);
    await menosMovimento(navegador, s.url, id);
    console.log('ok: a troca Coluna ⇄ Página e o minimapa animados (#393)');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
