// Ponta a ponta do minimapa do roteiro (#257), rodado à parte do vitest: `npm run e2e:minimapa`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios) e abre dois roteiros no editor, no
// computador, no claro e no escuro: um curto e um longo (centenas de parágrafos). Confere que o minimapa fica à esquerda (#279)
// da folha (nada vaza), preso enquanto a página rola e com a janela acompanhando; que a miniatura tem
// as artes na cor da arte, as etiquetas na cor do tipo e as artes pendentes em vermelho; que o clique leva até o ponto e
// que arrastar a janela rola o texto; que digitar no roteiro longo não redesenha a cada tecla e que o desenho é rápido;
// sem unha, sem texto explicativo e sem barra de rolagem sobre canto arredondado. No celular, o minimapa não aparece.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:minimapa
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { trelloFalso, semearRoteiro, aparelho } = require('./editor-celular.e2e.cjs');
const { rolagemNosCantos, semCheckVerde } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const { foraDaGrade, janelaNoQuadro } = require('./escrita/pontos-e-mapa.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:minimapa');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Bruno Teixeira'], pauta: [] };

/** O roteiro longo, fictício: muitas cenas, cada uma com a locução, a técnica, uma etiqueta e uma arte (com o tipo, ou
    pendente, sem ele). */
function docLongo(cenas = 90) {
  const texto = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
  const P = (...c) => ({ type: 'paragraph', content: c });
  const arte = (id, t, subtipo) => texto(t, [{ type: 'arte', attrs: { id, subtipo, sugerido: false } }]);
  const etq = (id, t, tipo) => texto(t, [{ type: 'etiqueta', attrs: { id, tipo } }]);
  const content = [];
  for (let i = 1; i <= cenas; i++) {
    content.push(P(texto(`LOC: CENA ${i}, A FESTA FICTÍCIA SEGUE NA PRAÇA COM A BANDA E O PÚBLICO CANTANDO JUNTO ATÉ O FIM DA NOITE.`)));
    content.push(P(texto('TÉC: '), etq(`e${i}`, 'corte seco para o palco, a luz acendendo devagar', i % 2 ? 'edicao' : 'sonoplastia')));
    content.push(P(arte(`m${i}`, `ARTE DA CENA ${i}`, i % 3 === 0 ? '' : 'cartao')));
  }
  return { type: 'doc', content };
}

async function semearLongo(api, id) {
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const iso = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
  const meta = { claquete: `CHAMADA_FESTA_LONGA_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`, titulo: 'Festa longa', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: iso, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: 'Locutor Fictício', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const doc = docLongo();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 90 }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status}`);
  return id;
}

async function abrir(navegador, url, id, opcoes, ultimaArte) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/r/${id}`);
  await p.waitForSelector(`.texto u.arte[data-id="${ultimaArte}"]`, { timeout: 45000 });
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  return { ctx, p, erros };
}

/** Espera a rolagem (a lisa, do clique) parar. */
async function pararDeRolar(p) {
  let antes = -1;
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(120);
    const y = await p.evaluate(() => scrollY);
    if (y === antes) return;
    antes = y;
  }
}

/** A folha de quem usa (#257), pelo servidor: começa cada passo da folha única. */
const escolherAFolha = (api, folha) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ 'roteiro.folha': folha }) });

/** As páginas A4: as folhas desenhadas e cada bloco do texto dentro da área de uma delas. */
async function conferirAsPaginas(p, nome) {
  await p.waitForFunction(() => document.querySelectorAll('.folhas-a4-fundo .folha-a4').length >= 2 && document.querySelectorAll('.quebra-de-folha').length >= 1, null, { timeout: 10000 });
  await p.waitForTimeout(700);
  const r = await p.evaluate(() => {
    const paginas = [...document.querySelectorAll('.folhas-a4-fundo .folha-a4')].map((e) => e.getBoundingClientRect());
    const fora = [...document.querySelectorAll('.ProseMirror > :not(.quebra-de-folha)')]
      .map((e) => e.getBoundingClientRect())
      .filter((b) => b.height > 0 && !paginas.some((pg) => b.top >= pg.top - 0.5 && b.bottom <= pg.bottom + 0.5)).length;
    const respiros = paginas.slice(1).map((pg, k) => pg.top - paginas[k].bottom);
    return { n: paginas.length, quebras: document.querySelectorAll('.quebra-de-folha').length, fora, respiros, noMapa: Number(document.querySelector('.minimapa-roteiro-tela')?.dataset.paginas ?? -1) };
  });
  assert.equal(r.fora, 0, `${nome}: cada bloco do texto dentro de uma página (${JSON.stringify(r)})`);
  assert.ok(r.respiros.every((x) => x > 10), `${nome}: o respiro entre as páginas (${r.respiros})`);
  return r;
}

const desenhos = (p) => p.evaluate(() => Number(document.querySelector('.minimapa-roteiro-tela')?.dataset.desenhos ?? 0));
const esperarODesenho = (p) => p.waitForFunction(() => Number(document.querySelector('.minimapa-roteiro-tela')?.dataset.desenhos ?? 0) > 0, null, { timeout: 15000 });

/** As cores da miniatura: quantos pixels de cada tom do tema (a arte, o vermelho da pendência, as etiquetas). */
function contarAsCores(p) {
  return p.evaluate(() => {
    const t = document.querySelector('.minimapa-roteiro-tela');
    const cs = getComputedStyle(document.querySelector('.corpo'));
    const rgb = (nome) => {
      const c = document.createElement('canvas').getContext('2d');
      c.fillStyle = cs.getPropertyValue(nome).trim();
      c.fillRect(0, 0, 1, 1);
      return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const tons = { arte: rgb('--ultra'), pendente: rgb('--perigo'), edicao: rgb('--edicao'), sonoplastia: rgb('--sonoplastia') };
    const dados = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
    const conta = Object.fromEntries(Object.keys(tons).map((k) => [k, 0]));
    for (let i = 0; i < dados.length; i += 4) {
      if (dados[i + 3] < 250) continue;
      for (const [k, [r, g, b]] of Object.entries(tons)) if (Math.abs(dados[i] - r) + Math.abs(dados[i + 1] - g) + Math.abs(dados[i + 2] - b) < 12) conta[k]++;
    }
    return conta;
  });
}

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.mouse.move(2, 300);
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

async function noComputador(navegador, url, api, tema, curto, longo) {
  for (const [qual, id, ultima] of [['curto', curto, 'c7'], ['longo', longo, 'm90']]) {
    await escolherAFolha(api, 'unica');
    const nome = `computador-${tema === 'dark' ? 'escuro' : 'claro'}-${qual}`;
    const { ctx, p, erros } = await abrir(navegador, url, id, { viewport: { width: 1440, height: 900 }, colorScheme: tema }, ultima);
    const mapa = p.locator('.minimapa-roteiro');
    await mapa.waitFor();
    await esperarODesenho(p);
    // a coluna própria, à esquerda da folha (fora dela, #279), com uns 80px; a folha com a largura de antes
    const [m, folha, lado] = await Promise.all([mapa.boundingBox(), p.locator('article.folha').boundingBox(), p.locator('aside.lado').boundingBox()]);
    // #279: à esquerda da folha, a 24px dela; a folha e a lateral no vão de sempre
    assert.ok(Math.abs(folha.x - (m.x + m.width) - 24) <= 1.5 && m.x >= 0, `${nome}: o minimapa à esquerda da folha (${JSON.stringify({ m, folha, lado })})`);
    assert.ok(lado.x - (folha.x + folha.width) <= 30, `${nome}: a folha e a lateral no vão de sempre, com o minimapa (${folha.x + folha.width} → ${lado.x})`);
    // #414: a coluna da lateral sobe 2 px, com o recuo de 2 px em cima (que guarda o anel da claquete): o que se alinha
    // com a folha é o conteúdo dela
    const conteudo = await p.locator('aside.lado').evaluate((e) => e.getBoundingClientRect().top + parseFloat(getComputedStyle(e).paddingTop));
    assert.equal(Math.round(folha.y), Math.round(conteudo), `${nome}: a folha e a lateral alinhadas no alto`);
    assert.ok(Math.abs(m.width - 80) <= 1, `${nome}: o minimapa com 80px (${m.width})`);
    assert.ok(folha.width <= 761, `${nome}: a folha não fica mais larga que antes (${folha.width})`);
    assert.equal((await mapa.innerText()).trim(), '', `${nome}: sem texto explicativo`);
    assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
    await semCheckVerde(p, `${nome}`);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
    const unha = await mapa.evaluate((e) => [e, ...e.querySelectorAll('*')].some((x) => parseFloat(getComputedStyle(x).borderLeftWidth) > 1));
    assert.equal(unha, false, `${nome}: sem unha`);
    // as marcas: as artes na cor da arte, as pendentes em vermelho e, no longo, as etiquetas na cor do tipo
    const cores = await contarAsCores(p);
    assert.ok(cores.pendente > 0, `${nome}: as pendências em vermelho (${JSON.stringify(cores)})`);
    if (qual === 'longo') {
      assert.ok(cores.arte > 0 && cores.edicao > 0 && cores.sonoplastia > 0, `${nome}: as artes e as etiquetas na cor do tipo (${JSON.stringify(cores)})`);
      // a janela à vista, e o mapa preso ao rolar
      const janela = p.locator('.minimapa-roteiro-janela');
      await janela.waitFor();
      const antes = await janela.boundingBox();
      await p.mouse.move(400, 500);
      await p.mouse.wheel(0, 2400);
      await p.waitForTimeout(600);
      const depois = await mapa.boundingBox();
      const janelaDepois = await janela.boundingBox();
      assert.ok(janelaDepois.y - depois.y > antes.y - m.y + 10, `${nome}: a janela acompanha a rolagem`);
      assert.ok(Math.abs(depois.y - 72) <= 2, `${nome}: o minimapa preso embaixo do topo ao rolar (${m.y} → ${depois.y})`);
      // #460: a janela segue a rolagem no quadro seguinte, sem transição; a folha com os pontos na grade do texto
      const quadro = await janelaNoQuadro(p, '.pagina.editor .folha .ProseMirror.texto');
      assert.equal(quadro.transicao, '0s', `${nome}: a janela do minimapa sem transição`);
      assert.ok(quadro.desvio <= 1.5, `${nome}: a janela segue a rolagem no quadro seguinte (desvio de ${quadro.desvio.toFixed(1)} px)`);
      assert.deepEqual(await foraDaGrade(p, '.pagina.editor .folha'), [], `${nome}: cada linha da revisão numa fileira de pontos`);
      // o clique leva até o ponto: o ponto de 80% fica no meio do que está à vista
      const alvo = { x: depois.x + depois.width / 2, y: depois.y + depois.height * 0.8 };
      await p.mouse.click(alvo.x, alvo.y);
      await pararDeRolar(p);
      const meio = await p.evaluate(() => {
        const r = document.querySelector('.corpo').getBoundingClientRect();
        const topo = document.querySelector('.pagina .topo').getBoundingClientRect().bottom;
        return ((topo + innerHeight) / 2 - r.top) / r.height;
      });
      assert.ok(Math.abs(meio - 0.8) < 0.04, `${nome}: o clique leva até o ponto (${meio})`);
      // arrastar a janela rola o texto
      const y0 = await p.evaluate(() => scrollY);
      const j = await janela.boundingBox();
      await p.mouse.move(j.x + j.width / 2, j.y + j.height / 2);
      await p.mouse.down();
      await p.mouse.move(j.x + j.width / 2, j.y + j.height / 2 - 120, { steps: 8 });
      await p.mouse.up();
      await p.waitForTimeout(200);
      const y1 = await p.evaluate(() => scrollY);
      assert.ok(y1 < y0 - 400, `${nome}: arrastar a janela para cima rola o texto para cima (${y0} → ${y1})`);
      // #345: o quadro pego fica preso no ponto em que foi pego: sem pulo ao pegar, e a rolagem acompanha o ponteiro.
      // No alto do texto (a janela presa em cima) e pegando longe do meio dela, que era onde o pulo aparecia
      for (const [rolagem, onde] of [[0, 0.85], [3000, 0.15], [3000, 0.85]]) {
        await p.evaluate((y) => scrollTo(0, y), rolagem);
        await p.waitForTimeout(300);
        const q = await janela.boundingBox();
        const x = q.x + q.width / 2;
        const y = q.y + q.height * onde;
        const antes = await p.evaluate(() => scrollY);
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.waitForTimeout(250);
        const pegou = await p.evaluate(() => scrollY);
        assert.ok(Math.abs(pegou - antes) <= 1, `${nome}: pegar o quadro (em ${onde}) não pula (${antes} → ${pegou})`);
        const passos = [];
        for (const d of [12, 24, 36, 48, 60]) {
          await p.mouse.move(x, y + d);
          await p.waitForTimeout(60);
          const [b, sy] = await Promise.all([janela.boundingBox(), p.evaluate(() => scrollY)]);
          passos.push({ d, preso: Math.round((y + d - b.y) - (y - q.y)), sy });
        }
        await p.mouse.up();
        // no alto, a janela presa em cima cresce embaixo antes de andar: lá, só o pulo e a rolagem contam
        if (rolagem) assert.ok(passos.every((x) => Math.abs(x.preso) <= 3), `${nome}: o quadro fica preso no ponteiro (${JSON.stringify(passos)})`);
        assert.ok(passos.every((x, i) => x.sy > (i ? passos[i - 1].sy : antes)), `${nome}: a rolagem acompanha o ponteiro, sempre para baixo (${antes}, ${JSON.stringify(passos)})`);
      }
      // digitar no roteiro longo: nenhum desenho a cada tecla, e o desenho rápido quando a digitação para
      if (tema === 'light') {
        // o texto da revisão chega trancado: abre o cadeado para digitar
        const cadeado = p.locator('.cadeado-do-texto');
        if (await cadeado.count()) {
          await cadeado.click();
          await p.locator('.cadeado-do-texto.aberto').waitFor();
        }
        const ultima = p.locator('.texto u.arte[data-id="m45"]').first();
        await ultima.scrollIntoViewIfNeeded();
        await ultima.click();
        await p.keyboard.press('End');
        const n0 = await desenhos(p);
        const t0 = Date.now();
        await p.keyboard.type(' E MAIS UM POUCO DE TEXTO DIGITADO DEPRESSA', { delay: 15 });
        const digitando = Date.now() - t0;
        const nDurante = (await desenhos(p)) - n0;
        assert.match(await p.locator('.texto p', { has: p.locator('u.arte[data-id="m45"]') }).first().innerText(), /DIGITADO DEPRESSA/, `${nome}: o texto digitado entrou`);
        await p.waitForFunction((n) => Number(document.querySelector('.minimapa-roteiro-tela').dataset.desenhos) > n, n0 + nDurante, { timeout: 5000 });
        const ms = await p.evaluate(() => Number(document.querySelector('.minimapa-roteiro-tela').dataset.ms));
        assert.ok(nDurante <= 1, `${nome}: nenhum desenho a cada tecla (${nDurante} durante a digitação)`);
        assert.ok(ms < 80, `${nome}: o desenho do roteiro longo é rápido (${ms} ms)`);
        console.log(`  o roteiro longo: ${digitando} ms para digitar 44 teclas; o desenho, ${ms} ms`);
      }
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(400);
    }
    await capturar(p, nome);
    if (qual === 'longo') {
      // as páginas A4 (#257): o seletor no canto da folha, só o ícone na opção não escolhida; a quebra entre as folhas
      // à vista, o texto inteiro dentro das páginas, e o minimapa com as divisões
      const seletor = p.locator('.canto-da-folha .folha-do-texto');
      assert.equal(await seletor.locator('button[aria-checked="false"] .seletor-com-icones-nome').isVisible(), false, `${nome}: a opção não escolhida só com o ícone`);
      await seletor.locator('[data-folha="a4"]').click();
      const r = await conferirAsPaginas(p, `${nome}-a4`);
      assert.ok(r.n >= 3, `${nome}: várias páginas (${r.n})`);
      await p.waitForFunction(() => Number(document.querySelector('.minimapa-roteiro-tela')?.dataset.paginas) >= 2, null, { timeout: 5000 });
      // digitar no A4: as quebras se refazem depois da pausa, e o texto continua dentro das páginas
      const m30 = p.locator('.texto p', { hasText: 'CENA 30,' }).first();
      await m30.scrollIntoViewIfNeeded();
      await m30.click();
      await p.keyboard.press('End');
      await p.keyboard.press('Enter');
      await p.keyboard.type('LOC: UMA LINHA A MAIS NO MEIO DA PÁGINA, PARA EMPURRAR O RESTO.', { delay: 10 });
      await p.waitForTimeout(900);
      await conferirAsPaginas(p, `${nome}-a4-digitando`);
      // a captura na passagem da primeira página para a segunda
      await p.evaluate(() => {
        const q = document.querySelector('.quebra-de-folha').getBoundingClientRect();
        scrollBy(0, q.top + q.height / 2 - innerHeight / 2);
      });
      await p.waitForTimeout(500);
      await capturar(p, nome.replace('-longo', '-a4-longo'));
      // a escolha fica lembrada: depois de recarregar, continua no A4
      await p.reload();
      await p.waitForSelector('.texto u.arte[data-id="m90"]', { timeout: 45000 });
      await p.locator('.canto-da-folha .folha-do-texto [data-folha="a4"][aria-checked="true"]').waitFor();
      await conferirAsPaginas(p, `${nome}-a4-recarregado`);
      await p.locator('.canto-da-folha .folha-do-texto [data-folha="unica"]').click();
      await p.waitForFunction(() => !document.querySelector('.folhas-a4-fundo') && !document.querySelector('.quebra-de-folha'));
    }
    assert.deepEqual(erros, [], `${nome}: sem erro na página`);
    await ctx.close();
  }
}

/** A tela média (#257): sem espaço para a coluna do mapa, ele some, e a folha fica como era, sem apertar o texto. */
async function naTelaMedia(navegador, url, longo) {
  for (const largura of [1024, 1280]) {
    const nome = `computador-${largura}-claro-longo`;
    const { ctx, p, erros } = await abrir(navegador, url, longo, { viewport: { width: largura, height: 800 } }, 'm90');
    await p.waitForTimeout(800);
    assert.equal(await p.locator('.minimapa-roteiro').isVisible(), false, `${nome}: sem espaço, o minimapa some`);
    const [folha, lado] = await Promise.all([p.locator('article.folha').boundingBox(), p.locator('aside.lado').boundingBox()]);
    assert.ok(lado.x - (folha.x + folha.width) <= 30, `${nome}: a folha e a lateral no vão de sempre (${folha.x + folha.width} → ${lado.x})`);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
    if (largura === 1024) await capturar(p, nome);
    assert.deepEqual(erros, [], `${nome}: sem erro na página`);
    await ctx.close();
  }
}

async function noCelular(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, id, { ...aparelho('iPhone 13'), ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) }, 'm90');
  await p.waitForTimeout(800);
  assert.equal(await p.locator('.minimapa-roteiro, .minimapa-trilho').count(), 0, 'no celular, o minimapa não aparece');
  await capturar(p, 'celular-claro-longo-sem-minimapa');
  // a folha também no celular (é só de ver): as páginas A4, sem o minimapa
  const seletor = p.locator('.canto-da-folha .folha-do-texto');
  await seletor.waitFor();
  await seletor.locator('[data-folha="a4"]').tap();
  await conferirAsPaginas(p, 'celular-a4');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'celular-a4: nada rola para o lado');
  await p.evaluate(() => {
    const q = document.querySelector('.quebra-de-folha').getBoundingClientRect();
    scrollBy(0, q.top + q.height / 2 - innerHeight / 2);
  });
  await p.waitForTimeout(500);
  await capturar(p, 'celular-claro-a4-longo');
  assert.deepEqual(erros, [], 'celular: sem erro na página');
  await ctx.close();
}

async function principal() {
  const falso = trelloFalso();
  const s = await subir({ trello: falso });
  const navegador = await chromium.launch();
  try {
    const { id: curto } = await semearRoteiro(s.api, 'minimapacurto1');
    const longo = await semearLongo(s.api, 'minimapalongo1');
    for (const tema of esquemasDaRodada()) await noComputador(navegador, s.url, s.api, tema, curto, longo);
    await escolherAFolha(s.api, 'unica');
    await naTelaMedia(navegador, s.url, longo);
    await noCelular(navegador, s.url, longo);
    console.log('ok: o minimapa do roteiro (#257): à esquerda da folha (#279), preso ao rolar, as marcas na cor do tipo e as pendências em vermelho, o clique e o arrasto, a digitação sem redesenho a cada tecla e nada no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

principal().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
