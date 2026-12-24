// As iniciais (#474) e os números no centro da bolinha, medidos pelo pixel: o meio da tinta contra o meio do círculo. O card
// cai em qualquer fração de pixel (o layout anda de 1/64 em 1/64 px), e o fundo e a letra arredondam cada um por si. Por
// isso cada círculo é medido nas 64 posições, e o que se cobra é o vão (a letra no mesmo lugar em todas) além do desvio.
// Primeiro nas telas de verdade (as Produções no celular, a Lista, o Gantt da campanha e as menções), depois nas peças
// tiradas da Vitrine, soltas e dentro de uma linha de texto, em cada tamanho e estilo, e nas bolinhas com número, com um e
// dois dígitos. Nos números conta também o desvio de lado, com a bolinha num pixel inteiro: numa fração, o navegador
// encaixa a borda e o texto cada um num pixel, e sobra 1 px de vão que o CSS não tira.
//
//   NODE_PATH=$(npm root -g) npm run e2e:iniciais
//   PARTE=telas (ou pecas) roda só essa; FOLHAS=<pasta> grava os recortes das telas em cada posição.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { montar, CHEFE, RITA } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:iniciais');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
// o desvio: meio pixel, mais o serrilhado da borda da letra
const DESVIO = 0.55;
const VAO = 0.1;
const POSICOES = 64;
const { PARTE, FOLHAS } = process.env;

const PARADO = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important }';
// o círculo sozinho: o anel e a vizinhança sobreposta não entram na medida
const SEM_LETRA = '&, & *, & *::after { color: transparent !important }';
const SEM_CIRCULO = '&, & * { visibility: hidden !important }';

/** O meio do que difere entre duas fotos, em cada recorte, com a borda pesada pela cobertura do pixel: o vertical, ou o
    horizontal com `deLado`. Abaixo do `corte`, é o serrilhado que mudou de uma foto para a outra. */
const distancias = (p, fotos, recortes, densidade, { deLado = false, corte = 0.12 } = {}) =>
  p.evaluate(
    async ([fotos, recortes, densidade, deLado, corte]) => {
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
      const meio = (a, b, [x0, y0, x1, y1]) => {
        const [de0, ate0, de1, ate1] = deLado ? [x0, Math.min(x1, a.width), y0, Math.min(y1, a.height)] : [y0, Math.min(y1, a.height), x0, Math.min(x1, a.width)];
        const linhas = [];
        for (let u = de0; u < ate0; u++) {
          let maior = 0;
          for (let v = de1; v < ate1; v++) {
            const i = ((deLado ? v : u) * a.width + (deLado ? u : v)) * 4;
            maior = Math.max(maior, Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]));
          }
          linhas.push(maior);
        }
        const teto = Math.max(...linhas);
        if (teto < 30) return NaN;
        const cobre = linhas.map((v) => v / teto);
        const de = cobre.findIndex((v) => v > corte);
        const ate = cobre.findLastIndex((v) => v > corte);
        return de0 + (de + 1 - cobre[de] + ate + cobre[ate]) / 2;
      };
      return recortes.map((r) => {
        const px = r.map((v) => Math.round(v * densidade));
        return (meio(comLetra, semLetra, px) - meio(semLetra, semCirculo, px)) / densidade;
      });
    },
    [fotos, recortes, densidade, deLado, corte],
  );

/** As três fotos do recorte: como está, sem a letra e sem o círculo. */
async function tresFotos(p, seletor, clip) {
  const fotos = [];
  for (const regra of ['', SEM_LETRA, SEM_CIRCULO]) {
    const estilo = await p.addStyleTag({ content: `${seletor} { box-shadow: none !important; outline: 0 !important } ${regra.replaceAll('&', seletor)}` });
    fotos.push((await p.screenshot({ clip })).toString('base64'));
    await estilo.evaluate((e) => e.remove());
  }
  return fotos;
}

const resumo = (nome, desvios) => ({ nome, min: Math.min(...desvios), max: Math.max(...desvios) });
const ruim = ({ min, max, vao = VAO }) => !(max - min <= vao && Math.max(-min, max) <= DESVIO);
const escrito = ({ nome, min, max }) => `${nome}: vão ${(max - min).toFixed(2)} px, de ${min.toFixed(2)} a ${max.toFixed(2)}`;

async function abrirPagina(b, s, email, hash, { densidade, celular = false, largura = 1440, modo = 'claro', parado = true }) {
  const ctx = await b.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: largura, height: 900 } }),
    deviceScaleFactor: densidade,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: modo === 'escuro' ? 'dark' : 'light',
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 30000 });
  if (parado) await p.addStyleTag({ content: PARADO });
  return { ctx, p, erros };
}

/** O círculo no lugar dele, descido de 1/64 em 1/64 px. */
async function medirNaTela(p, seletor, densidade, nome, corte) {
  const alvo = p.locator(seletor).first();
  await alvo.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await alvo.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    e.dataset.medido = '';
    // o que gruda na rolagem (a bolinha do Gantt) não desce pelo próprio `top`: desce quem a segura
    (getComputedStyle(e).position === 'sticky' ? e.parentElement : e).dataset.descido = '';
  });
  await p.waitForTimeout(500);
  const r = await alvo.boundingBox();
  const clip = { x: Math.floor(r.x) - 1, y: Math.floor(r.y) - 1, width: Math.ceil(r.width) + 3, height: Math.ceil(r.height) + 4 };
  const desvios = [];
  for (let k = 0; k < POSICOES; k++) {
    const descer = await p.addStyleTag({ content: `[data-descido] { position: relative; top: ${k / POSICOES}px !important }` });
    const fotos = await tresFotos(p, '[data-medido]', clip);
    desvios.push(...(await distancias(p, fotos, [[0, 0, clip.width, clip.height]], densidade, { corte })));
    if (FOLHAS && k % 8 === 0) writeFileSync(join(FOLHAS, `${nome}-${densidade}x-${k}.png`), Buffer.from(fotos[0], 'base64'));
    await descer.evaluate((e) => e.remove());
  }
  await p.evaluate(() => document.querySelectorAll('[data-medido], [data-descido]').forEach((e) => (delete e.dataset.medido, delete e.dataset.descido)));
  return desvios;
}

const TELAS = [
  { nome: 'fila-no-topo', onde: 'o número da Fila no topo', largura: 650, hash: '#/', seletor: '.caminho-conta.no-icone .prod-conta', corte: 0.2 },
  { nome: 'contagem-do-hoje', onde: 'a contagem de um grupo do Hoje', hash: '#/', seletor: '.pagina .prod-conta:not(.na-escolha), main .prod-conta:not(.na-escolha)', corte: 0.2 },
  {
    nome: 'producoes-celular',
    onde: 'as Produções no celular',
    celular: true,
    hash: '#/designer/producoes',
    seletor: '.prod-card .prod-bolinhas .cu-bolinha',
  },
  {
    nome: 'lista-celular',
    onde: 'o card em linha da Lista no celular',
    celular: true,
    hash: '#/designer/producoes',
    seletor: ".prod-card.leve[data-densidade='linha'] .cu-bolinha",
    chegar: (p) => p.locator('[data-dica^="Lista"], [title^="Lista"], [aria-label^="Lista"]').first().click(),
  },
  { nome: 'gantt', onde: 'o Gantt da campanha', hash: null, seletor: '.gantt-barra .cu-bolinha' },
  {
    nome: 'mencoes',
    onde: 'as menções do comentário',
    hash: '#/designer/producoes',
    seletor: '.mencao-lista .comentario-avatar:not(.mencao-equipe)',
    chegar: async (p) => {
      await p.locator('.prod-card .prod-claquete').first().click();
      await p.locator('.cu-conversa').first().click();
      await p.locator('.conversa-do-card textarea').last().pressSequentially('@');
    },
  },
];

async function medirTelas(b, s, fora) {
  // a Lia pega os cards da campanha: o Gantt e a Lista ganham a bolinha dela
  {
    const { ctx, p } = await abrirPagina(b, s, LIA, '#/designer/producoes', { densidade: 1 });
    for (const claquete of ['Festa na Praça', 'Show da Noite']) {
      const card = p.locator('.prod-card', { hasText: claquete }).first();
      await card.locator('.prod-pegar').click();
      await card.locator('.cu-bolinha').first().waitFor();
    }
    await p.waitForTimeout(1500);
    await ctx.close();
  }
  // um roteiro na fila: o número da Fila aparece no topo
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'HOJE', marks: [{ type: 'arte', attrs: { id: 'a0', subtipo: '', sugerido: false } }] }] }] };
  const agora = new Date().toISOString();
  const meta = { claquete: 'CHAMADA_10/01', titulo: 'CHAMADA', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: '2027-01-10', capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const posto = await fetch(`${s.api}/roteiros/fila-iniciais`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': RITA },
    body: JSON.stringify({ roteiro: { id: 'fila-iniciais', meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }),
  });
  assert.ok(posto.ok, `o roteiro na fila: ${posto.status}`);
  for (const densidade of [1, 2]) {
    for (const tela of TELAS) {
      const { ctx, p, erros } = await abrirPagina(b, s, LIA, tela.hash ?? `#/campanhas/${s.campanha}`, { densidade, celular: tela.celular, largura: tela.largura });
      await tela.chegar?.(p);
      const r = resumo(`${tela.onde}, ${densidade}x`, await medirNaTela(p, tela.seletor, densidade, tela.nome, tela.corte));
      console.log(`${ruim(r) ? 'falhou' : 'ok'} - ${escrito(r)}`);
      if (ruim(r)) fora.push(escrito(r));
      assert.deepEqual(erros, [], `sem erro na página (${tela.onde})`);
      await ctx.close();
    }
  }
}

// [a peça, o diâmetro, o corpo da letra (0: o do estilo)]
const TAMANHOS = [
  ...[[18, 7.5], [18, 8.5], [20, 8.5], [22, 9], [24, 10], [26, 10], [28, 11], [30, 11], [32, 12]].map((t) => ['cu-bolinha', ...t]),
  ...[[18, 8], [22, 9], [22, 10], [24, 10], [28, 10.5]].map((t) => ['pauta-avatar', ...t]),
  ['prod-grupo-retrato', 30, 11.5],
  ['perfil-avatar', 28, 0],
  ['perfil-avatar', 34, 0],
  ['comentario-avatar', 22, 9.5],
  ['comentario-avatar', 28, 11],
];
// o retrato do grupo e a bolinha do comentário não têm vitrine: a marcação é montada aqui
const SEM_VITRINE = {
  'prod-grupo-retrato': '<span class="prod-grupo-retrato designer"><span class="iniciais">VM</span></span>',
  'comentario-avatar': '<span class="comentario-avatar"><span class="iniciais">VM</span></span>',
};
// [a peça, a marcação com o `N` no lugar do número]: a bolinha é o `data-b`
const num = (n) => `<span class="algarismos">${n}</span>`;
const lista = (classes, atributos) => `<ul class="artes ${classes}" style="margin-left:2px"><li><span class="arte-linha"><span class="b" data-b ${atributos}><span class="num algarismos">N</span></span></span></li></ul>`;
const NUMEROS = [
  ['a contagem', `<span class="prod-conta" style="background:var(--cartao)" data-b>${num('N')}</span>`],
  ['a contagem da aba', `<span class="prod-conta na-escolha" data-b>${num('N')}</span>`],
  ['a contagem da aba aberta', `<span class="prod-conta na-escolha escolhida" data-b>${num('N')}</span>`],
  ['a Fila no topo', `<span class="caminho-conta"><span class="prod-conta na-escolha" data-b>${num('N')}</span></span>`],
  ['a coluna da pauta', `<span class="coluna-n" data-b>${num('N')}</span>`],
  ['a linha do tempo', `<span class="lt-n" style="left:8px;top:4px;right:auto;bottom:auto" data-b>${num('N')}</span>`],
  ['o comentário', `<span class="comentario-numero" style="left:8px;top:4px" data-b>${num('N')}</span>`],
  ['o pino na folha', `<span class="pino-na-folha" style="left:20px;top:15px;box-shadow:none" data-b>${num('N')}</span>`],
  ['o fim do trecho comentado', `<div class="texto-escrita" style="min-height:0;margin:0;padding:0;white-space:nowrap"><span data-b><span class="comentario-trecho fechado" data-numero="N" style="background:none;border:0">\u200b</span></span></div>`],
  ['o pino da régua', `<span class="regua-pino arte" style="left:18px;top:6px" data-b>${num('N')}</span>`],
  ['a decupagem', `<span class="decup-n" data-b>${num('N')}</span>`],
  ['a arte', lista('', '')],
  ['a arte na lista', lista('so-lista pa-artes', 'data-marca="produzir"')],
  ['a arte na lista no celular', lista('so-lista pa-artes', 'data-marca="produzir" style="min-width:22px;height:22px;font-size:11.5px"')],
  ['a arte no Hoje', `<div class="hoje-artes"><ul class="artes"><li class="pa-arte chip"><span class="b" data-b><span class="num algarismos">N</span></span></li></ul></div>`],
  ['o +N da campanha', `<span class="campanha-mais" data-b>${num('+N')}</span>`],
  ['o +N de quem está junto', `<div class="presentes" style="padding:0"><span class="presente mais" style="margin:0" data-b>${num('+N')}</span></div>`],
  ['o +N das bolinhas', `<span class="cu-bolinha prod-bolinha-resto" style="--cor:#2e7d32" data-b><span class="iniciais">+N</span></span>`],
];
// o Clássico nas duas densidades e nos dois modos; os estilos que trocam letra ou forma, no claro
const VOLTAS = [
  ...[1, 2].flatMap((densidade) => ['claro', 'escuro'].map((modo) => ({ densidade, modo, estilo: 'classico' }))),
  ...['gradientes', 'retro', 'cyber'].map((estilo) => ({ densidade: 1, modo: 'claro', estilo })),
];

/** `POSICOES` cópias da peça, cada uma 1/64 px mais baixa que a anterior: soltas ou cada uma dentro de uma linha de texto. */
const montarAmostra = (p, peca, naLinha) =>
  p.evaluate(
    ([[classe, tam, corpo], n, escrita, naLinha]) => {
      const solta = document.createElement('template');
      solta.innerHTML = escrita ?? '';
      const modelo = solta.content.firstElementChild ?? [...document.querySelectorAll(`.${classe}`)].find((e) => /^\p{L}{2}$/u.test(e.textContent.trim()));
      if (!modelo) return false;
      document.getElementById('amostra')?.remove();
      const d = document.createElement('div');
      d.id = 'amostra';
      // a moldura da barra do topo: os estilos pintam o perfil por ela
      d.className = 'barra-topo';
      d.style.cssText = 'position:fixed;left:0;top:0;right:auto;width:820px;height:210px;padding:0;display:block;background:#777;z-index:99999;font:14px/1.5 var(--sans)';
      for (let k = 0; k < n; k++) {
        const e = modelo.cloneNode(true);
        e.style.cssText = `width:${tam}px;height:${tam}px;${corpo ? `font-size:${corpo}px;` : ''}margin:0;--cor:#2e7d32${classe === 'comentario-avatar' ? ';background:var(--cor)' : ''}${naLinha ? '' : ';position:absolute;left:0;top:0'}`;
        const lugar = document.createElement('div');
        lugar.style.cssText = `position:absolute;left:${10 + (k % 16) * 50}px;top:${10 + Math.floor(k / 16) * 50 + k / n}px;width:40px`;
        lugar.append(e);
        d.append(lugar);
      }
      document.body.append(d);
      return true;
    },
    [peca, POSICOES, SEM_VITRINE[peca[0]] ?? null, naLinha],
  );

/** `POSICOES` cópias da bolinha com número, cada uma 1/64 px mais baixa, num pixel inteiro de lado. O fundo azul se
    distingue até da pílula tingida de leve. */
const montarNumeros = (p, html) =>
  p.evaluate(
    ([html, n]) => {
      document.getElementById('amostra')?.remove();
      const d = document.createElement('div');
      d.id = 'amostra';
      d.className = 'barra-topo';
      d.style.cssText = 'position:fixed;left:0;top:0;right:auto;width:820px;height:210px;padding:0;display:block;background:#3b6ea5;z-index:99999;font:14px/1.5 var(--sans)';
      for (let k = 0; k < n; k++) {
        const lugar = document.createElement('div');
        lugar.style.cssText = `position:absolute;left:${10 + (k % 16) * 50}px;top:${10 + Math.floor(k / 16) * 50 + k / n}px;width:40px;white-space:nowrap`;
        lugar.innerHTML = html;
        d.append(lugar);
      }
      document.body.append(d);
    },
    [html, POSICOES],
  );

/** O "+N" da campanha rola quando muda: dentro do `.algarismos`, o começo da rolagem continua abaixo do lugar. */
async function medirRolagemDoMais(b, s) {
  const { ctx, p } = await abrirPagina(b, s, CHEFE, '#/vitrine', { densidade: 1, parado: false });
  const desce = await p.locator('#peca-EtiquetaDaCampanha .campanha-mais-n').first().evaluate((e) => {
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

const RECORTES = Array.from({ length: POSICOES }, (_, k) => {
  const x = 8 + (k % 16) * 50;
  const y = 3 + Math.floor(k / 16) * 50;
  return [x, y, x + 40, y + 48];
});

async function medirPecas(b, s, fora) {
  for (const { densidade, modo, estilo } of VOLTAS) {
    const { ctx, p, erros } = await abrirPagina(b, s, CHEFE, '#/vitrine', { densidade, modo });
    await p.locator('.pauta-avatar').first().waitFor({ state: 'attached' });
    await p.evaluate(() => document.fonts.ready);
    if (estilo !== 'classico') await p.evaluate((e) => document.documentElement.setAttribute('data-estilo', e), estilo);
    for (const peca of TAMANHOS) {
      for (const naLinha of [false, true]) {
        assert.ok(await montarAmostra(p, peca, naLinha), `a Vitrine tem a .${peca[0]} com duas letras`);
        const fotos = await tresFotos(p, '#amostra > div > *', { x: 0, y: 0, width: 820, height: 210 });
        const r = resumo(`${estilo} ${modo} ${densidade}x .${peca[0]} ${peca[1]}/${peca[2]}${naLinha ? ' na linha' : ''}`, await distancias(p, fotos, RECORTES, densidade));
        // a forma recortada (o perfil no Cyber) não encaixa no pixel: é a borda dela que anda, meio pixel no máximo
        if (await p.evaluate(() => getComputedStyle(document.querySelector('#amostra > div > *')).clipPath !== 'none')) r.vao = 0.51;
        if (ruim(r)) fora.push(escrito(r));
      }
    }
    for (const [nome, html] of NUMEROS) {
      for (const n of ['4', '12']) {
        await montarNumeros(p, html.replaceAll('N', n));
        await p.evaluate(() => document.fonts.ready);
        const fotos = await tresFotos(p, '#amostra [data-b]', { x: 0, y: 0, width: 820, height: 210 });
        const onde = `${estilo} ${modo} ${densidade}x, ${nome} (${n})`;
        const r = resumo(onde, await distancias(p, fotos, RECORTES, densidade, { corte: 0.2 }));
        if (ruim(r)) fora.push(escrito(r));
        const lado = resumo(`${onde}, de lado`, await distancias(p, fotos, RECORTES, densidade, { corte: 0.2, deLado: true }));
        if (ruim(lado)) fora.push(escrito(lado));
      }
    }
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();
    console.log(`ok - ${estilo} ${modo} ${densidade}x: ${TAMANHOS.length} tamanhos de iniciais e ${NUMEROS.length} bolinhas com número medidos`);
  }
}

(async () => {
  if (FOLHAS) mkdirSync(FOLHAS, { recursive: true });
  const s = await montar();
  const b = await chromium.launch();
  const fora = [];
  try {
    await medirRolagemDoMais(b, s);
    if (PARTE !== 'pecas') await medirTelas(b, s, fora);
    if (PARTE !== 'telas') await medirPecas(b, s, fora);
    assert.deepEqual(fora, [], `iniciais ou números fora do lugar em ${fora.length} medida(s)`);
    console.log('ok - iniciais e números no centro da bolinha, no mesmo lugar em toda posição');
  } finally {
    await b.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
