// O texto no centro da bolinha (iniciais, número, "+N", "?"), medido pelo pixel: o centro da tinta contra o centro do
// círculo pintado, de lado e na altura. A bolinha cai em qualquer fração de pixel, e o zoom do navegador muda o tamanho do
// pixel da tela. Por isso cada bolinha é medida em 16 posições (0, 0,25, 0,5 e 0,75 px nos dois eixos) e nas densidades
// 1, 1,1, 1,25, 1,5 e 2, com os textos mais tortos (o "VM" tem o branco todo de um lado, o "1" é estreito).
//
// O limite é meio pixel da tela: a linha de base da letra pousa num pixel inteiro, e o círculo também. Além dele, só a folga
// de 0,15 px: de lado, a letra anda de quarto em quarto de pixel (até 1/8 de erro), e o contraste que o navegador dá à letra
// pesa mais a linha pintada pela metade.
//
// Duas partes: `pecas`, com a bolinha de cada lugar em cada tamanho que o app usa; e `telas`, com toda bolinha à vista em
// cada tela, no lugar em que ela caiu.
//
//   NODE_PATH=$(npm root -g) npm run e2e:iniciais
//   PARTE=telas (ou pecas) roda só essa; SO=retro-1.25, só essa volta das peças; FOLHAS=<pasta> grava o recorte de cada bolinha das telas; TABELA=<arquivo> grava
//   as medidas em TSV.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
// vem com o jsdom e o pdfjs-dist; ler a foto aqui, e não na página, poupa a memória do navegador
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { montar, CHEFE, RITA } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:iniciais');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const BRUNO = 'bruno.teixeira@exemplo.com';
const LIMITE = 0.5;
const FOLGA = 0.15;
const { PARTE, FOLHAS, TABELA, SO } = process.env;
const DENSIDADES = [1, 1.1, 1.25, 1.5, 2];

const PARADO = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important }';
const BOLINHAS =
  '.cu-bolinha, .pauta-avatar, .comentario-avatar, .perfil-avatar, .prod-grupo-retrato, .cfg-pessoa-av, .presente:not([hidden]), .cu-foto, .cfg-ajuda > button, .cfg-dia-do-padrao, .cfg-teams-dia, .prod-conta, .coluna-n, .decup-n, .lt-n, .comentario-numero, .pino-na-folha, .regua-pino.arte, .campanha-mais, .escrita-comentar-conta, .botao-atalhos, .artes .b';
// só a bolinha e a letra dela na foto, sobre um fundo liso: o que está atrás ou do lado pesaria no centro, e o canto
// cortado do Cyberpunk também
const SO_ELAS = 'html, body { background: #fff !important } body * { visibility: hidden !important } [data-medida] :is(.texto-da-bolinha, .texto-da-bolinha *, .iniciais, .algarismos, .algarismos *) { visibility: visible !important } [data-medida] { clip-path: none !important; box-shadow: none !important; outline: 0 !important; visibility: visible !important; opacity: 1 !important; background: #1a4fd6 !important } [data-medida]:not([data-depois])::after { content: none !important } [data-depois] { background: none !important } [data-depois]::after { background: #1a4fd6 !important } ';
const FOTOS = [
  '[data-medida], [data-medida] *, [data-depois]::after { color: #fff !important }',
  '[data-medida], [data-medida] *, [data-medida]::before, [data-depois]::after { color: transparent !important }',
  '[data-medida][data-medida], [data-medida][data-medida] * { visibility: hidden !important }',
];

/**
 * Um navegador na escala pedida, como o zoom e a escala do sistema: o `deviceScaleFactor` do Playwright encaixa a caixa no
 * pixel do CSS e só depois amplia: esconde o erro na mesa e, no celular a 1,1x, inventa um, porque a bolinha tem pixels
 * inteiros da tela e não do CSS. O celular é uma janela estreita com toque.
 */
const navegadores = new Map();
async function navegadorNaEscala(densidade, celular = false) {
  const janela = celular ? '390,844' : '1440,900';
  const chave = `${densidade} ${janela}`;
  if (!navegadores.has(chave)) navegadores.set(chave, await chromium.launch({ args: [`--force-device-scale-factor=${densidade}`, `--window-size=${janela}`] }));
  return navegadores.get(chave);
}

/** Fecha os da volta que acabou: com um aberto por densidade, a memória da máquina acaba e o Chromium cai no meio. */
async function fecharNavegadores() {
  for (const n of navegadores.values()) await n.close();
  navegadores.clear();
}

/** Uma página parada, na densidade e no estilo pedidos. */
async function abrirPagina(s, email, hash, { densidade, celular = false, modo = 'claro', estilo = 'classico', parado = true }) {
  const ctx = await (await navegadorNaEscala(densidade, celular)).newContext({
    viewport: null,
    hasTouch: celular,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: modo === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(90000);
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 60000 });
  if (parado) await p.addStyleTag({ content: PARADO });
  if (estilo !== 'classico') await p.evaluate((e) => document.documentElement.setAttribute('data-estilo', e), estilo);
  await p.evaluate(() => document.fonts.ready);
  return { ctx, p, erros };
}

/** A foto da tela; com a máquina cheia, o Chromium às vezes perde uma. */
async function fotografar(p, clip, tentativas = 4) {
  for (;;) {
    try {
      const img = await loadImage(await p.screenshot({ clip }));
      const g = createCanvas(img.width, img.height).getContext('2d');
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, img.width, img.height);
    } catch (e) {
      if (--tentativas < 1) throw e;
      await p.waitForTimeout(1500);
    }
  }
}

/** O centroide do que difere entre duas fotos, dentro da caixa (em pixels da tela). */
function centro(a, b, [x0, y0, x1, y1]) {
  let peso = 0, sx = 0, sy = 0;
  for (let y = Math.max(0, y0); y < Math.min(y1, a.height); y++)
    for (let x = Math.max(0, x0); x < Math.min(x1, a.width); x++) {
      const i = (y * a.width + x) * 4;
      const v = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      peso += v;
      sx += v * (x + 0.5);
      sy += v * (y + 0.5);
    }
  return peso < 200 ? null : { x: sx / peso, y: sy / peso };
}

/** Os limites da tinta de uma foto em preto no branco, de `de` a `ate` (em pixels). */
function tinta(foto, de, ate) {
  const t = { esq: Infinity, dir: 0, cima: Infinity, baixo: 0, peso: 0, sx: 0, sy: 0 };
  for (let y = 0; y < foto.height; y++)
    for (let x = de; x < ate; x++) {
      const v = 255 - foto.data[(y * foto.width + x) * 4];
      if (!v) continue;
      t.peso += v;
      t.sx += v * (x + 0.5);
      t.sy += v * (y + 0.5);
      if (v < 128) continue;
      t.esq = Math.min(t.esq, x);
      t.dir = Math.max(t.dir, x + 1);
      t.cima = Math.min(t.cima, y);
      t.baixo = Math.max(t.baixo, y + 1);
    }
  return { x: t.sx / t.peso, y: t.sy / t.peso, meioX: (t.esq + t.dir) / 2, meioY: (t.cima + t.baixo) / 2 };
}

/**
 * O texto desenhado grande, com um H ao lado: do centroide ao meio da tinta (de lado) e ao meio das maiúsculas (na
 * altura), em `em`.
 */
const grandesVistos = new Map();
async function textoGrande(p, densidade, texto, letra) {
  const chave = JSON.stringify([texto, letra]);
  if (grandesVistos.has(chave)) return grandesVistos.get(chave);
  const CORPO = 120;
  await p.evaluate(
    ([texto, letra, corpo]) => {
      const d = document.createElement('div');
      d.id = 'texto-grande';
      d.style.cssText = `position:fixed;left:0;top:0;width:${corpo * 7}px;height:${corpo * 2}px;background:#fff;color:#000;z-index:2147483647;font-size:${corpo}px;line-height:${corpo * 2}px;white-space:nowrap;text-transform:none;font-style:normal`;
      Object.assign(d.style, letra);
      for (const [t, x] of [[texto, 0.5], ['H', 5.5]]) {
        const s = document.createElement('span');
        s.textContent = t;
        s.style.cssText = `position:absolute;left:${x * corpo}px;top:0`;
        d.append(s);
      }
      document.body.append(d);
    },
    [texto, letra, CORPO],
  );
  const foto = await fotografar(p, { x: 0, y: 0, width: CORPO * 7, height: CORPO * 2 });
  await p.evaluate(() => document.getElementById('texto-grande').remove());
  const meio = Math.round(CORPO * 5 * densidade);
  const t = tinta(foto, 0, meio);
  // o sinal sozinho ("+", "–") não tem a altura das maiúsculas: vale o meio dele
  const altura = /[\p{L}\d?]/u.test(texto) ? tinta(foto, meio, foto.width).meioY : t.meioY;
  const r = { x: (t.x - t.meioX) / (CORPO * densidade), y: (t.y - altura) / (CORPO * densidade) };
  grandesVistos.set(chave, r);
  return r;
}

/**
 * O erro de cada bolinha com `data-medida`, em pixels da tela: { x, y } do centro da tinta ao centro do círculo.
 * O centro é o centroide (cada pixel pesa o quanto foi coberto), que não depende de onde cai o serrilhado. O centroide de um
 * "L" não é o meio dele: a diferença sai do mesmo texto desenhado grande, e é descontada.
 */
async function medir(p, densidade, clip) {
  const fotos = [];
  for (const regra of FOTOS) {
    const estilo = await p.addStyleTag({ content: SO_ELAS + regra });
    fotos.push(await fotografar(p, clip));
    await estilo.evaluate((e) => e.remove());
  }
  const lidas = await p.evaluate(() =>
    [...document.querySelectorAll('[data-medida]')].map((e) => {
      const r = e.getBoundingClientRect();
      const depois = e.dataset.depois !== undefined;
      const texto = depois ? e.dataset.numero : e.textContent.trim();
      const cs = getComputedStyle(e.querySelector('.texto-da-bolinha, .iniciais, .algarismos') ?? e, depois ? '::after' : undefined);
      const corpo = parseFloat(cs.fontSize);
      return {
        texto,
        corpo,
        classe: (e.getAttribute('class') ?? e.parentElement.className).split(' ')[0],
        tam: Math.round(r.height * 10) / 10,
        // a bolinha no `::after` fica depois do elemento
        caixa: [r.left - 3, r.top - 3, r.right + (depois ? 34 : 3), r.bottom + 3],
        letra: { fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, fontVariantNumeric: cs.fontVariantNumeric, letterSpacing: `${(parseFloat(cs.letterSpacing) || 0) / corpo}em` },
      };
    }),
  );
  const [comLetra, semLetra, semCirculo] = fotos;
  const grandes = [];
  for (const m of lidas) grandes.push(await textoGrande(p, densidade, m.texto, m.letra));
  return lidas.map(({ caixa, letra: _, corpo, ...m }, i) => {
    const grande = grandes[i];
    const px = caixa.map((v) => Math.round(v * densidade));
    const letra = centro(comLetra, semLetra, px);
    const circulo = centro(semLetra, semCirculo, px);
    if (!letra || !circulo) return { ...m, corpo, vazia: true };
    return { ...m, corpo, x: letra.x - circulo.x - grande.x * corpo * densidade, y: letra.y - circulo.y - grande.y * corpo * densidade };
  });
}

const tabela = [['onde', 'densidade', 'medidas', 'erro de lado (px da tela)', 'erro na altura (px da tela)', 'o pior']];
/** Junta as medidas de um lugar: o pior de cada eixo na tabela e o que passa do limite em `fora`. */
function anotar(onde, densidade, medidas, fora) {
  const pior = (eixo) => medidas.reduce((a, m) => (Math.abs(m[eixo]) > Math.abs(a[eixo]) ? m : a));
  const [x, y] = [pior('x'), pior('y')];
  const mais = Math.abs(x.x) > Math.abs(y.y) ? x : y;
  tabela.push([onde, densidade, medidas.length, Math.abs(x.x).toFixed(2), Math.abs(y.y).toFixed(2), `"${mais.texto}" em .${mais.classe} ${mais.tam}/${mais.corpo}`]);
  for (const m of medidas) if (Math.max(Math.abs(m.x), Math.abs(m.y)) > LIMITE + FOLGA) fora.push(`${onde}, ${densidade}x: "${m.texto}" em .${m.classe} ${m.tam}/${m.corpo}: ${m.x.toFixed(2)} de lado e ${m.y.toFixed(2)} na altura`);
}

/* ---------- as peças ---------- */

const LETRAS = ['GC', 'MC', 'VM', 'YC', 'LD', 'PA', 'IJ', 'W', '?'];
const NUMEROS = ['1', '4', '12', '99'];
// [o lugar, a bolinha com o `T` no lugar do texto, os textos, os tamanhos: [altura, corpo] ou null, o do estilo]
const bolinha = (classe) => `<span class="${classe}" data-medida>T</span>`;
const PECAS = [
  ['a pessoa', bolinha('cu-bolinha'), LETRAS, [[18, 7.5], [18, 8.5], [20, 8], [20, 8.5], [22, 9], [24, 10], [26, 10], [28, 10.5], [28, 11], [30, 11], [32, 11.5], [32, 12]]],
  ['a pessoa da Pauta', bolinha('pauta-avatar'), LETRAS, [[18, 8], [22, 9], [22, 10], [24, 10], [28, 10.5]]],
  ['quem comenta', bolinha('comentario-avatar'), LETRAS, [[22, 9.5], [28, 11]]],
  ['o perfil', bolinha('perfil-avatar'), LETRAS, [null, [34, null]]],
  ['a pessoa da Configuração', bolinha('cfg-pessoa-av'), LETRAS, [[28, 10.5], [32, 11], [34, 12]]],
  ['quem está junto', bolinha('presente'), LETRAS, [[24, 10], [28, 10.5], [30, 11]]],
  ['o grupo das Produções', bolinha('prod-grupo-retrato designer'), LETRAS, [null]],
  ['o grupo da categoria', bolinha('prod-grupo-retrato categoria'), ['VT', 'GC', 'PA'], [null]],
  ['o "?" da ajuda', '<span class="cfg-ajuda"><button type="button" data-medida>T</button></span>', ['?'], [null]],
  ['o "?" dos atalhos', '<button type="button" class="botao-atalhos" style="position:relative;inset:auto" data-medida>T</button>', ['?'], [null]],
  ['o dia do padrão', '<button type="button" class="cfg-dia-do-padrao" data-medida>T</button>', ['D', 'S', 'T', 'Q'], [null]],
  ['o dia do cartão do Teams', '<button type="button" class="cfg-teams-dia" data-medida>T</button>', ['D', 'S', 'T', 'Q'], [null]],
  ['a contagem', bolinha('prod-conta'), NUMEROS, [null]],
  ['a contagem da aba', bolinha('prod-conta na-escolha'), NUMEROS, [null]],
  ['a contagem da aba aberta', bolinha('prod-conta na-escolha escolhida'), NUMEROS, [null]],
  ['a Fila no topo', `<span class="caminho-conta">${bolinha('prod-conta na-escolha')}</span>`, NUMEROS, [null]],
  ['a coluna da Pauta', `<span class="coluna-rotulo">${bolinha('coluna-n')}</span>`, NUMEROS, [null]],
  ['a linha do tempo', '<span class="lt-n" style="left:4px;top:2px;right:auto;bottom:auto" data-medida>T</span>', NUMEROS, [null]],
  ['o comentário', '<span class="comentario-numero" style="left:4px;top:2px" data-medida>T</span>', NUMEROS, [null]],
  ['o pino na folha', '<span class="pino-na-folha" style="left:16px;top:14px" data-medida>T</span>', NUMEROS, [null]],
  ['o pino da régua', '<span class="regua-pino arte" style="left:14px;top:4px" data-medida>T</span>', NUMEROS, [null]],
  ['a decupagem', bolinha('decup-n'), NUMEROS, [null]],
  ['o botão Comentar', `<span class="escrita-comentar">${bolinha('escrita-comentar-conta')}</span>`, NUMEROS, [null]],
  ['o fim do trecho comentado', '<div class="folha-escrita modo-folha" style="all:unset"><div class="texto-escrita" style="all:unset"><span class="comentario-trecho" style="border:0" data-depois data-medida>\u200b</span></div></div>', NUMEROS, [null]],
  ['a arte', '<span class="artes"><span class="b" data-medida>T</span></span>', NUMEROS, [null, [18, 10], [22, 11.5]]],
  ['o +N da campanha', bolinha('campanha-mais'), ['+1', '+4', '+12'], [null]],
  ['o +N de quem está junto', bolinha('presente mais'), ['+1', '+4', '+12'], [null]],
];
// o Clássico em toda densidade; os estilos que trocam a letra ou a forma, na 1 e na 1,25
const VOLTAS = [...DENSIDADES.map((densidade) => ({ densidade, estilo: 'classico' })), ...['retro', 'cyber'].flatMap((estilo) => [1, 1.25].map((densidade) => ({ densidade, estilo })))];

const FOLHAS_DE_ESTILO = ['estilos', 'estilosVisuais', 'ui/producoes', 'ui/cardUniversal', 'ui/pauta', 'ui/diaDaPauta', 'ui/comentarios', 'ui/conversaDoCard', 'ui/configuracao', 'ui/cartaoDoTeamsDaConfiguracao', 'ui/escrita', 'ui/montarPauta', 'ui/etiquetaDaCampanha', 'ui/linhaDoTempo', 'ui/reguaDoTempo', 'ui/areas', 'ui/folha/comentarioNaFolha', 'ui/folha/decupagemDoZero'];
/** Uma página só com as fontes, o CSS do app e o `TextoDaBolinha` de verdade: abrir uma tela inteira não muda a medida. */
async function abrirAmostra(s, { densidade, estilo = 'classico', parado = true }) {
  const ctx = await (await navegadorNaEscala(densidade)).newContext({ viewport: null });
  const p = await ctx.newPage();
  p.setDefaultTimeout(90000);
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.route('**/amostra-das-bolinhas', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="pt-BR"><body></body></html>' }));
  await p.goto(`${s.url}/amostra-das-bolinhas`);
  await p.evaluate(async ([folhas, estilo]) => {
    if (estilo !== 'classico') document.documentElement.setAttribute('data-estilo', estilo);
    for (const fonte of ['@fontsource-variable/inter', '@fontsource/silkscreen/latin-400.css', '@fontsource/chakra-petch/latin-600.css']) await import(`/@id/${fonte}`);
    for (const folha of folhas) await import(`/src/${folha}.css`);
    // o que o Vite põe no index.html para o React
    const { injectIntoGlobalHook } = await import('/@react-refresh');
    injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => (tipo) => tipo;
    const { TextoDaBolinha } = await import('/src/ui/TextoDaBolinha.tsx');
    const { default: { createElement } } = await import('/@id/react');
    const { default: { createRoot } } = await import('/@id/react-dom/client');
    window.mioloDaBolinha = async (texto, desenho, contagem) => {
      const lugar = document.createElement('div');
      createRoot(lugar).render(createElement(TextoDaBolinha, { texto, contagem }, desenho && [createElement('span', { key: 's', className: 'campanha-mais-sinal' }, '+'), createElement('span', { key: 'n', className: desenho }, texto.slice(1))]));
      while (!lugar.firstChild) await new Promise((ok) => setTimeout(ok));
      return lugar.innerHTML;
    };
  }, [FOLHAS_DE_ESTILO, estilo]);
  if (parado) await p.addStyleTag({ content: PARADO });
  return { ctx, p, erros };
}

/** A bolinha de um lugar, com cada texto em cada uma das 16 posições. O texto é o `TextoDaBolinha`. */
const montarAmostra = (p, html, textos, tamanho) =>
  p.evaluate(
    async ([html, textos, tamanho]) => {
      document.getElementById('amostra')?.remove();
      const d = document.createElement('div');
      d.id = 'amostra';
      // a moldura da barra do topo: os estilos pintam o perfil por ela
      d.className = 'barra-topo';
      d.style.cssText = 'position:fixed;inset:0;height:100%;padding:0;display:block;background:#fff;z-index:99999;font:14px/1.5 var(--sans)';
      let k = 0;
      for (const t of textos) {
        // o "+N" da campanha tem o sinal e o número separados, como no app
        const miolo = await window.mioloDaBolinha(t, html.includes('campanha-mais') ? 'campanha-mais-n' : undefined, /prod-conta|lt-n|escrita-comentar-conta/.test(html));
        for (let fx = 0; fx < 4; fx++)
          for (let fy = 0; fy < 4; fy++, k++) {
            const lugar = document.createElement('div');
            lugar.style.cssText = `position:absolute;left:${10 + (k % 24) * 56 + fx / 4}px;top:${10 + Math.floor(k / 24) * 52 + fy / 4}px;width:44px;display:flex;align-items:flex-start;white-space:nowrap`;
            lugar.innerHTML = html;
            const e = lugar.querySelector('[data-medida]');
            e.style.margin = '0';
            if (tamanho?.[0]) e.style.setProperty('--bolinha', `${tamanho[0]}px`);
            if (tamanho?.[1]) e.style.setProperty('--letra', `${tamanho[1]}px`);
            if (e.dataset.depois !== undefined) e.dataset.numero = t;
            else e.innerHTML = miolo;
            d.append(lugar);
          }
      }
      document.body.append(d);
    },
    [html, textos, tamanho],
  );

async function medirPecas(s, fora) {
  for (const { densidade, estilo } of VOLTAS.filter((v) => !SO || SO === `${v.estilo}-${v.densidade}`)) {
    const { ctx, p, erros } = await abrirAmostra(s, { densidade, estilo });
    for (const [onde, html, textos, tamanhos] of PECAS) {
      const medidas = [];
      for (const tamanho of tamanhos) {
        await montarAmostra(p, html, textos, tamanho);
        await p.evaluate(() => document.fonts.ready);
        medidas.push(...(await medir(p, densidade, { x: 0, y: 0, width: 1360, height: 330 })));
      }
      assert.ok(medidas.every((m) => !m.vazia), `${onde}: todas as bolinhas aparecem na foto`);
      anotar(`${estilo}: ${onde}`, densidade, medidas, fora);
    }
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();
    await fecharNavegadores();
    console.log(`medido - as peças no ${estilo}, ${densidade}x`);
  }
}

/* ---------- as telas ---------- */

const abrirCard = async (p) => {
  await p.locator('.prod-card .prod-claquete').first().click();
  await p.locator('.card-aberto').first().waitFor();
};
const TELAS = [
  { nome: 'hoje', onde: 'o Hoje', quem: CHEFE, hash: '#/', espera: '.hoje-pessoa .cu-bolinha' },
  { nome: 'producoes', onde: 'as Produções', quem: LIA, hash: '#/designer/producoes', espera: '.prod-card .cu-bolinha' },
  { nome: 'producoes-celular', onde: 'as Produções no celular', quem: LIA, hash: '#/designer/producoes', celular: true, espera: '.prod-card .cu-bolinha' },
  { nome: 'card', onde: 'o card aberto', quem: LIA, hash: '#/designer/producoes', espera: '.prod-card', chegar: abrirCard },
  {
    nome: 'comentarios',
    onde: 'as menções do comentário',
    quem: LIA,
    hash: '#/designer/producoes',
    espera: '.prod-card',
    chegar: async (p) => {
      await abrirCard(p);
      await p.locator('.cu-conversa').first().click();
      await p.locator('.conversa-do-card textarea').last().pressSequentially('@');
      await p.locator('.mencao-lista').first().waitFor();
    },
  },
  { nome: 'fila', onde: 'a Fila', quem: LIA, hash: '#/designer', espera: '.prod-conta' },
  { nome: 'gantt', onde: 'a campanha', quem: LIA, hash: null, espera: '.gantt-barra .cu-bolinha' },
  { nome: 'pauta', onde: 'a Pauta', quem: BRUNO, hash: '#/pauta', espera: '.pauta-sanfona .cu-bolinha' },
  { nome: 'montar', onde: 'o Montar', quem: CHEFE, hash: '#/pauta/montar', espera: '.cu-bolinha' },
  { nome: 'pessoas', onde: 'as Pessoas da Configuração', quem: CHEFE, hash: '#/configuracao/pessoas', espera: '[aria-label^="Cadastros"]', chegar: async (p) => {
      await p.locator('[aria-label^="Cadastros"]').first().click();
      await p.locator('.cfg-pessoa-av').first().waitFor();
    } },
  { nome: 'design', onde: 'a escala na Configuração', quem: CHEFE, hash: '#/configuracao/design', espera: '.perfil-avatar' },
  ...['LinhaDoTempoDoCard', 'Presentes', 'EtiquetaDaCampanha', 'ReguaDoTempo', 'PessoaNoCard'].map((peca) => ({ nome: `vitrine-${peca}`, onde: `a Vitrine (${peca})`, quem: CHEFE, hash: `#/vitrine/${peca}`, espera: `#peca-${peca} :is(${BOLINHAS})` })),
];

/**
 * Espera as bolinhas pararem: a tela monta em partes e rola até a peça, e a foto tirada no meio mede uma bolinha no lugar
 * de outra. Parada é a mesma posição, o mesmo tamanho e o mesmo texto em 5 leituras seguidas, uma a cada 200 ms.
 */
async function esperarAssentar(p, onde) {
  const limite = Date.now() + 60000;
  let antes = null;
  for (let iguais = 0; iguais < 5; ) {
    assert.ok(Date.now() < limite, `${onde}: as bolinhas pararam de se mexer`);
    await p.waitForTimeout(200);
    const agora = await p.evaluate((seletor) => JSON.stringify([...document.querySelectorAll(seletor)].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, e.textContent]; })), BOLINHAS);
    iguais = agora === antes ? iguais + 1 : 0;
    antes = agora;
  }
}

/** Marca as bolinhas inteiras à vista, com texto, sem nada por cima, e devolve quantas são. */
const marcarAsDaTela = (p) =>
  p.evaluate((seletor) => {
    document.querySelectorAll('[data-medida]').forEach((e) => delete e.dataset.medida);
    const vistas = [...document.querySelectorAll(seletor)].filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width < 8 || r.top < 4 || r.left < 4 || r.bottom > innerHeight - 4 || r.right > innerWidth - 4 || !e.textContent.trim()) return false;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      // o miolo escondido (o ícone no lugar do número) não conta
      const miolo = e.querySelector('.texto-da-bolinha, .iniciais, .algarismos');
      if (miolo && !miolo.checkVisibility()) return false;
      // inteira: nem coberta nem cortada, nas quatro pontas e no meio
      const [cx, cy] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      return [[cx, cy], [r.left + 2, cy], [r.right - 2, cy], [cx, r.top + 2], [cx, r.bottom - 2]].every(([x, y]) => {
        const cima = document.elementFromPoint(x, y);
        return cima && (e.contains(cima) || (cima.contains(e) && getComputedStyle(e).pointerEvents === 'none'));
      });
    });
    vistas.forEach((e) => (e.dataset.medida = ''));
    return vistas.length;
  }, BOLINHAS);

/** Deixa marcado só um grupo de bolinhas que não se encostam (o número em cima da pessoa é medido à parte). */
const separarGrupo = (p, grupo) =>
  p.evaluate((grupo) => {
    if (!grupo) {
      const grupos = [];
      for (const e of document.querySelectorAll('[data-medida]')) {
        const r = e.getBoundingClientRect();
        const longe = (o) => o.left > r.right + 6 || o.right < r.left - 6 || o.top > r.bottom + 6 || o.bottom < r.top - 6;
        const livre = grupos.find((g) => g.every((x) => longe(x.r)));
        if (livre) livre.push({ e, r });
        else grupos.push([{ e, r }]);
      }
      window.gruposDeBolinhas = grupos;
    }
    document.querySelectorAll('[data-medida]').forEach((e) => delete e.dataset.medida);
    const deste = window.gruposDeBolinhas[grupo] ?? [];
    deste.forEach(({ e }) => (e.dataset.medida = ''));
    return deste.length;
  }, grupo);

async function gravarRecortes(p, nome, densidade) {
  const caixas = await p.evaluate(() => [...document.querySelectorAll('[data-medida]')].map((e) => { const r = e.getBoundingClientRect(); return { classe: e.className.split(' ')[0] || 'botao', x: r.x, y: r.y, w: r.width, h: r.height }; }));
  const vistas = new Map();
  for (const c of caixas) {
    const n = (vistas.get(c.classe) ?? 0) + 1;
    vistas.set(c.classe, n);
    if (n > 4) continue;
    await p.screenshot({ path: join(FOLHAS, `${nome}-${densidade}x-${c.classe}-${n}.png`), clip: { x: Math.floor(c.x) - 3, y: Math.floor(c.y) - 3, width: Math.ceil(c.w) + 7, height: Math.ceil(c.h) + 7 } });
  }
}

/** Os dados que faltam nas telas: a Lia pega dois cards, e um roteiro entra na Fila. */
async function prepararTelas(s) {
  const { ctx, p } = await abrirPagina(s, LIA, '#/designer/producoes', { densidade: 1 });
  for (const claquete of ['Festa na Praça', 'Show da Noite']) {
    const card = p.locator('.prod-card', { hasText: claquete }).first();
    await card.locator('.prod-pegar').click();
    await card.locator('.cu-bolinha').first().waitFor();
  }
  await p.waitForTimeout(1500);
  await ctx.close();
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'HOJE', marks: [{ type: 'arte', attrs: { id: 'a0', subtipo: '', sugerido: false } }] }] }] };
  const agora = new Date().toISOString();
  const meta = { claquete: 'CHAMADA_10/01', titulo: 'CHAMADA', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: '2027-01-10', capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const posto = await fetch(`${s.api}/roteiros/fila-iniciais`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': RITA },
    body: JSON.stringify({ roteiro: { id: 'fila-iniciais', meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }),
  });
  assert.ok(posto.ok, `o roteiro na fila: ${posto.status}`);
}

/** Abre uma tela, mede toda bolinha à vista e devolve as medidas. */
async function medirTela(s, tela, onde, { densidade, modo, estilo }) {
  const { ctx, p, erros } = await abrirPagina(s, tela.quem, tela.hash ?? `#/campanhas/${s.campanha}`, { densidade, celular: tela.celular, modo, estilo });
  await p.locator(tela.espera).first().waitFor({ timeout: 60000 });
  await tela.chegar?.(p);
  await esperarAssentar(p, onde);
  assert.ok(await marcarAsDaTela(p), `${onde}: tem bolinha para medir`);
  if (FOLHAS) await gravarRecortes(p, `${tela.nome}-${modo}-${estilo}`, densidade);
  const medidas = [];
  for (let grupo = 0; await separarGrupo(p, grupo); grupo++) medidas.push(...(await medir(p, densidade)));
  assert.deepEqual(medidas.filter((m) => m.vazia), [], `${onde}: todas as bolinhas aparecem na foto`);
  assert.deepEqual(erros, [], `sem erro na página (${onde})`);
  await ctx.close();
  return medidas;
}

async function medirTelas(s, fora) {
  await prepararTelas(s);
  const voltas = process.env.VOLTAS_DAS_TELAS ? JSON.parse(process.env.VOLTAS_DAS_TELAS) : [{ densidade: 1 }, { densidade: 1.1 }, { densidade: 2 }];
  for (const { densidade, modo = 'claro', estilo = 'classico' } of voltas) {
    for (const tela of TELAS) {
      const onde = `${tela.onde}${modo === 'escuro' ? ', escuro' : ''}${estilo === 'classico' ? '' : `, ${estilo}`}`;
      const volta = { densidade, modo, estilo };
      const medidas = await medirTela(s, tela, onde, volta).catch(async (e) => {
        // sem memória, o sistema mata o navegador: a tela abre de novo, uma vez. Qualquer outro erro reprova
        if (!/crashed|has been closed/i.test(e.message)) throw new Error(`${onde}, ${densidade}x: ${e.message}`, { cause: e });
        console.log(`o navegador caiu - ${onde}, ${densidade}x: de novo`);
        await fecharNavegadores();
        return medirTela(s, tela, onde, volta);
      });
      anotar(onde, densidade, medidas, fora);
      console.log(`medido - ${onde}, ${densidade}x: ${medidas.length} bolinhas`);
    }
    await fecharNavegadores();
  }
}

/** O "+N" da campanha rola quando muda: o número começa abaixo do lugar. */
async function medirRolagemDoMais(s) {
  const { ctx, p } = await abrirAmostra(s, { densidade: 1, parado: false });
  const desce = await p.evaluate(async () => {
    const mais = document.createElement('span');
    mais.className = 'campanha-mais';
    mais.innerHTML = await window.mioloDaBolinha('+3', 'campanha-mais-n');
    document.body.append(mais);
    const e = mais.querySelector('.campanha-mais-n');
    const [rola] = e.getAnimations();
    rola.pause();
    rola.currentTime = 0;
    const noComeco = e.getBoundingClientRect().y;
    rola.finish();
    return noComeco - e.getBoundingClientRect().y;
  });
  assert.ok(desce > 5, `o "+N" da campanha começa ${desce.toFixed(1)} px abaixo do lugar (esperado mais de 5)`);
  console.log(`ok - o "+N" da campanha rola ${desce.toFixed(1)} px quando muda`);
  await ctx.close();
}

(async () => {
  if (FOLHAS) mkdirSync(FOLHAS, { recursive: true });
  const s = await montar();
  const fora = [];
  try {
    if (PARTE !== 'telas') {
      await medirRolagemDoMais(s);
      await medirPecas(s, fora);
    }
    if (PARTE !== 'pecas') await medirTelas(s, fora);
    const [, ...linhas] = tabela;
    const maior = (i) => Math.max(...linhas.map((l) => Number(l[i]))).toFixed(2);
    console.log(`o maior erro: ${maior(3)} px da tela de lado e ${maior(4)} na altura`);
    assert.deepEqual(fora.slice(0, 40), [], `texto fora do centro da bolinha em ${fora.length} medida(s)`);
    console.log('ok - o texto no centro da bolinha em toda posição, tamanho e densidade');
  } finally {
    if (TABELA) writeFileSync(TABELA, tabela.map((l) => l.join('\t')).join('\n'));
    await fecharNavegadores();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
