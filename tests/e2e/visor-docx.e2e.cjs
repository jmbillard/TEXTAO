// Ponta a ponta das bordas das tabelas no visor do .docx (#51), rodado à parte do vitest: `npm run e2e:visor`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios, nada sai para a rede), guarda como
// original de um roteiro o .docx fictício `tests/fixtures/Ficticio_Bordas_Tabela.docx` e abre a vista "Original" do
// editor. O .docx tem quatro tabelas de duas colunas e duas linhas, com as bordas por fora e por dentro definidas:
//   1. na tabela (w:tblBorders);
//   2. nas células (w:tcBorders);
//   3. pelo estilo da tabela (w:tblStyle → "Table Grid", o caso mais comum do Word);
//   4. pelo estilo, com a tabela dentro de uma caixa de texto do tamanho dela.
// Para cada tabela, confere que as seis linhas que o Word desenha (cima, baixo, esquerda, direita, o divisor das
// colunas e o das linhas) estão pintadas: há um traço de borda sobre cada ponto da linha, com pelo menos um pixel da
// tela de espessura depois do arredondamento que o Safari faz (a linha de 1/2 pt sumia lá), e nenhum recorte de um
// elemento de cima (overflow) o esconde.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:visor
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:visor');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Bruno Teixeira'], pauta: [] };
const ID = 'visorbordas1';
const ARQUIVO = 'Ficticio_Bordas_Tabela.docx';
const CASOS = ['bordas na tabela (w:tblBorders)', 'bordas nas células (w:tcBorders)', 'bordas pelo estilo (Table Grid)', 'pelo estilo, dentro de uma caixa de texto'];
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function semear(api) {
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2);
  const meta = { claquete: `BORDAS ${dia.getDate()}/${dia.getMonth() + 1}`, titulo: 'Bordas', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'G5', redator: 'Redator Fictício', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'instrucoes_texto', status: 'rascunho', revisar: ['editor'] };
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'TEXTO FICTÍCIO DA LOCUÇÃO 1' }] }] };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${ID}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id: ID, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  if (!r.ok) throw new Error(`semear ${ID}: ${r.status} ${await r.text()}`);
  const o = await fetch(`${api}/roteiros/${ID}/original`, {
    method: 'PUT',
    headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'x-arquivo': ARQUIVO },
    body: readFileSync(join(RAIZ, 'tests', 'fixtures', ARQUIVO)),
  });
  if (!o.ok) throw new Error(`original ${ID}: ${o.status} ${await o.text()}`);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: h });
}

/**
 * No navegador: para cada tabela do visor (de cima para baixo), as seis linhas da grade e, de cada uma, os pontos
 * (a 1/4, 1/2 e 3/4 de cada trecho) que nenhum traço de borda visível cobre. Um traço é visível na parte dele que
 * sobra depois do recorte de cada elemento de cima que não deixa o conteúdo vazar (overflow diferente de visible).
 */
function medirBordas() {
  const visivel = (el) => {
    let r = el.getBoundingClientRect();
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      r = a.getBoundingClientRect();
      if (s.overflowX !== 'visible') (x0 = Math.max(x0, r.left)), (x1 = Math.min(x1, r.right));
      if (s.overflowY !== 'visible') (y0 = Math.max(y0, r.top)), (y1 = Math.min(y1, r.bottom));
    }
    return { x0, y0, x1, y1 };
  };
  const FOLGA = 1.5;
  const tabelas = [...document.querySelectorAll('.visor-docx .docx-table-fragment')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return tabelas.map((t) => {
    const celulas = [...t.querySelectorAll('.docx-table-cell')].map((c) => c.getBoundingClientRect());
    const xs = [...new Set(celulas.flatMap((c) => [Math.round(c.left * 4) / 4, Math.round(c.right * 4) / 4]))].sort((a, b) => a - b);
    const ys = [...new Set(celulas.flatMap((c) => [Math.round(c.top * 4) / 4, Math.round(c.bottom * 4) / 4]))].sort((a, b) => a - b);
    const [esq, dir, cima, baixo] = [xs[0], xs[xs.length - 1], ys[0], ys[ys.length - 1]];
    // O Safari e o Firefox encaixam a faixa nos pixels da tela arredondando o começo e o fim; a que fica com zero
    // pixel não aparece (o Chrome garante um). Só conta o traço que sobra com pelo menos um pixel da tela.
    const dpr = window.devicePixelRatio || 1;
    const pixels = (a, b) => Math.round(b * dpr) - Math.round(a * dpr);
    const inteiro = (el) => {
      const r = el.getBoundingClientRect();
      return el.dataset.edge === 'top' || el.dataset.edge === 'bottom' ? pixels(r.top, r.bottom) >= 1 : pixels(r.left, r.right) >= 1;
    };
    const tracos = [...t.querySelectorAll('.docx-table-border-edge-stroke')].filter(inteiro).map(visivel).filter((v) => v.x1 > v.x0 && v.y1 > v.y0);
    const coberto = (x, y) => tracos.some((v) => x >= v.x0 - FOLGA && x <= v.x1 + FOLGA && y >= v.y0 - FOLGA && y <= v.y1 + FOLGA);
    const pontos = (a, b) => [0.25, 0.5, 0.75].map((f) => a + (b - a) * f);
    const horizontal = (y) => xs.slice(0, -1).flatMap((x, i) => pontos(x, xs[i + 1]).map((px) => [px, y]));
    const vertical = (x) => ys.slice(0, -1).flatMap((y, i) => pontos(y, ys[i + 1]).map((py) => [x, py]));
    const linhas = {
      cima: horizontal(cima),
      baixo: horizontal(baixo),
      esquerda: vertical(esq),
      direita: vertical(dir),
      'divisor das colunas': xs.slice(1, -1).flatMap(vertical),
      'divisor das linhas': ys.slice(1, -1).flatMap(horizontal),
    };
    const faltando = Object.fromEntries(Object.entries(linhas).map(([nome, ps]) => [nome, ps.length ? ps.filter(([x, y]) => !coberto(x, y)).length / ps.length : 1]));
    return { colunas: xs.length - 1, linhas: ys.length - 1, faltando };
  });
}

/**
 * Os quatro cantos de cada tabela fecham (#51): numa captura de perto de cada canto, a linha vertical desce (ou sobe)
 * até a última fileira de pixels da horizontal, e a horizontal vai até a última coluna da vertical, com folga de 0,5 px
 * do CSS (meio pixel da tela não conta; na tela Retina, um). Devolve, por tabela, os cantos abertos e quanto faltou.
 *
 * No zoom quebrado (0,9×, #307), a página escalada desenha as beiradas em meio-tom, e um pixel ser "escuro" ou não
 * depende da posição fracionária da tabela: o limite fixo dava canto aberto num canto que fecha. Ali a conta é pela
 * cobertura (`cantoPelaCobertura`): a tinta do pixel da quina comparada com a das duas linhas retas do mesmo canto.
 */
/** O pixel escuro da tela inteira (1×, 2×): o cinza abaixo de 110, como antes (#51). */
const ESCURO = (255 - 110) / 255;
/** A tinta a partir da qual a linha passa por um pixel (a beirada em meio-tom, no zoom quebrado). */
const PASSA = 0.1;

/**
 * O canto pela cobertura (#307), na captura de perto (`tintas`, de 0 a 1 por pixel) de um canto que abre para (dx, dy).
 * As linhas retas medem a si mesmas longe da quina: as duas colunas de dentro (do lado oposto ao canto) só têm a
 * horizontal, e as duas fileiras de dentro só têm a vertical. A fileira de fora é a última da horizontal (b, a tinta
 * dela ali) e a coluna de fora é a última da vertical (a). Num canto que fecha, o pixel da quina (a coluna de fora na
 * fileira de fora) tem pelo menos a parte de pixel que as duas linhas cobrem juntas (a × b); num canto aberto, a linha
 * para antes e ele fica com pouca ou nenhuma tinta. A metade de a × b é a margem do meio-tom. Devolve o que falta, ou
 * '' quando fecha.
 */
function cantoPelaCobertura(tintas, dx, dy) {
  const h = tintas.length;
  const w = tintas[0]?.length ?? 0;
  if (h < 5 || w < 5) return 'captura pequena demais';
  const dentroX = dx > 0 ? [0, 1] : [w - 1, w - 2];
  const dentroY = dy > 0 ? [0, 1] : [h - 1, h - 2];
  const daHorizontal = [...Array(h).keys()].map((y) => Math.max(...dentroX.map((x) => tintas[y][x])));
  const daVertical = [...Array(w).keys()].map((x) => Math.max(...dentroY.map((y) => tintas[y][x])));
  const fileiras = [...Array(h).keys()].filter((y) => daHorizontal[y] >= PASSA);
  const colunas = [...Array(w).keys()].filter((x) => daVertical[x] >= PASSA);
  if (!fileiras.length || !colunas.length) return 'sem linha';
  const fora = dy > 0 ? Math.max(...fileiras) : Math.min(...fileiras);
  const lado = dx > 0 ? Math.max(...colunas) : Math.min(...colunas);
  const esperado = daVertical[lado] * daHorizontal[fora];
  const quina = tintas[fora][lado];
  return quina >= esperado / 2 ? '' : `a quina com ${Math.round(quina * 100)}% de tinta, das linhas ${Math.round(esperado * 100)}%`;
}

async function medirCantos(p) {
  const dpr = await p.evaluate(() => window.devicePixelRatio || 1);
  const folga = Math.floor(0.5 * dpr + 1e-6);
  const caixas = await p.evaluate(() =>
    [...document.querySelectorAll('.visor-docx .docx-table-fragment')]
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((t) => {
        const cs = [...t.querySelectorAll('.docx-table-cell')].map((c) => c.getBoundingClientRect());
        return { esq: Math.min(...cs.map((c) => c.left)), dir: Math.max(...cs.map((c) => c.right)), cima: Math.min(...cs.map((c) => c.top)), baixo: Math.max(...cs.map((c) => c.bottom)) };
      }),
  );
  const R = 4;
  const resultado = [];
  for (const c of caixas) {
    const abertos = [];
    for (const [nome, x, y, dx, dy] of [
      ['de cima à esquerda', c.esq, c.cima, -1, -1],
      ['de cima à direita', c.dir, c.cima, 1, -1],
      ['de baixo à esquerda', c.esq, c.baixo, -1, 1],
      ['de baixo à direita', c.dir, c.baixo, 1, 1],
    ]) {
      const png = await p.screenshot({ clip: { x: x - R, y: y - R, width: 2 * R, height: 2 * R } });
      // os pixels escuros da captura, lidos no próprio navegador (sem decodificador de PNG no Node)
      const tintas = await p.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const cv = document.createElement('canvas');
        cv.width = img.width;
        cv.height = img.height;
        const g = cv.getContext('2d');
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data;
        const m = [];
        for (let yy = 0; yy < img.height; yy++) {
          const linha = [];
          for (let xx = 0; xx < img.width; xx++) {
            const i = (yy * img.width + xx) * 4;
            // a tinta do pixel, de 0 (o papel) a 1 (a linha cheia)
            linha.push(Math.max(0, Math.min(1, (255 - (d[i] + d[i + 1] + d[i + 2]) / 3) / 255)));
          }
          m.push(linha);
        }
        return m;
      }, png.toString('base64'));
      if (!Number.isInteger(dpr)) {
        const falta = cantoPelaCobertura(tintas, dx, dy);
        if (falta) abertos.push(`${nome} (${falta})`);
        continue;
      }
      const escuros = tintas.map((l) => l.map((t) => t > ESCURO));
      const h = escuros.length;
      const w = escuros[0]?.length ?? 0;
      const linhas = [...Array(h).keys()].filter((yy) => escuros[yy].some(Boolean));
      const colunas = [...Array(w).keys()].filter((xx) => escuros.some((l) => l[xx]));
      if (!linhas.length || !colunas.length) {
        abertos.push(`${nome} (sem linha)`);
        continue;
      }
      // a fileira e a coluna de fora (a última na direção do canto) e até onde cada linha chega nelas
      const fora = dy > 0 ? Math.max(...linhas) : Math.min(...linhas);
      const lado = dx > 0 ? Math.max(...colunas) : Math.min(...colunas);
      const naColuna = [...Array(h).keys()].filter((yy) => escuros[yy][lado]);
      const naFileira = [...Array(w).keys()].filter((xx) => escuros[fora][xx]);
      const faltaV = dy > 0 ? fora - Math.max(...naColuna) : Math.min(...naColuna) - fora;
      const faltaH = dx > 0 ? lado - Math.max(...naFileira) : Math.min(...naFileira) - lado;
      if (faltaV > folga || faltaH > folga) abertos.push(`${nome} (falta ${Math.max(faltaV, faltaH)} pixel da tela)`);
    }
    resultado.push(abertos);
  }
  return resultado;
}

/**
 * A prova da conta pela cobertura (#307): numa página de exemplo no zoom de 0,9×, duas tabelas de 2×2 desenhadas como
 * o visor desenha (as faixas de 1,5 px em volta das beiradas, nas posições fracionárias da tabela 4 de verdade). Na
 * primeira os quatro cantos fecham; na segunda, a vertical da direita para 1,5 px antes do fim, e o canto de baixo à
 * direita fica aberto de propósito. A checagem tem que pegar esse canto, e só ele.
 */
async function aChecagemPegaOCantoAberto(navegador, conferir) {
  const ctx = await navegador.newContext({ viewport: { width: 520, height: 260 }, deviceScaleFactor: 0.9 });
  const p = await ctx.newPage();
  const tabela = (topo, curta) => {
    const faixa = (l, t, w, h) => `<div style="position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;background:#000"></div>`;
    const celula = (l, t) => `<div class="docx-table-cell" style="position:absolute;left:${l}px;top:${t}px;width:150px;height:17px"></div>`;
    return `<div class="docx-table-fragment" style="position:absolute;left:125.078px;top:${topo}px;width:300px;height:34px">
      ${celula(0, 0)}${celula(150, 0)}${celula(0, 17)}${celula(150, 17)}
      ${faixa(0, -0.422, 300, 1.5)}${faixa(0, 32.953, 300, 1.5)}${faixa(0, 15.953, 300, 1.5)}
      ${faixa(-0.734, -0.422, 1.5, 34.844)}${faixa(149.266, -0.422, 1.5, 34.844)}${faixa(299.25, -0.422, 1.5, 34.844 - (curta ? 1.5 : 0))}
    </div>`;
  };
  await p.setContent(`<!doctype html><body style="margin:0;background:#fff"><div class="visor-docx">${tabela(67.156, false)}${tabela(167.156, true)}</div></body>`);
  const [fecha, aberta] = await medirCantos(p);
  conferir(fecha.length === 0, `a prova, 0,9x: a tabela que fecha, sem canto aberto${fecha.length ? ` (${fecha.join(', ')})` : ''}`);
  conferir(aberta.length === 1 && aberta[0].startsWith('de baixo à direita'), `a prova, 0,9x: o canto aberto de propósito é pego, e só ele (${aberta.join(', ') || 'nenhum'})`);
  await ctx.close();
}

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  let falhou = false;
  const conferir = (ok, oque) => {
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`);
    if (!ok) falhou = true;
  };
  try {
    await aChecagemPegaOCantoAberto(navegador, conferir);
    await semear(amb.api);
    // dois zooms: a vista "Original" do editor larga e a página estreita, como num lado da comparação; e a página
    // estreita na tela Retina (2 pixels por px) e com o zoom do navegador em 90%
    for (const [largura, dpr] of [[1680, 1], [1100, 1], [1100, 2], [1280, 0.9]]) {
      const tela = `${largura}px${dpr === 1 ? '' : ` a ${dpr}x`}`;
      const ctx = await navegador.newContext({ viewport: { width: largura, height: 1050 }, deviceScaleFactor: dpr, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
      const p = await ctx.newPage();
      const erros = [];
      p.on('pageerror', (e) => erros.push(String(e)));
      await p.goto(`${amb.url}#/r/${ID}`);
      await p.waitForSelector('.vista-folha button:has-text("Original")', { timeout: 60000 });
      await p.click('.vista-folha button:has-text("Original")');
      await p.waitForFunction((n) => document.querySelectorAll('.visor-docx .docx-table-fragment').length >= n, CASOS.length, { timeout: 60000 });
      await p.waitForTimeout(800);
      const tabelas = await p.evaluate(medirBordas);
      conferir(tabelas.length === CASOS.length, `${tela}: as ${CASOS.length} tabelas no visor (achei ${tabelas.length})`);
      tabelas.slice(0, CASOS.length).forEach((t, i) => {
        const sumidas = Object.entries(t.faltando).filter(([, f]) => f > 0);
        conferir(t.colunas === 2 && t.linhas === 2 && sumidas.length === 0, `${tela}, tabela ${i + 1} (${CASOS[i]}): ${t.colunas}×${t.linhas}, ${sumidas.length ? `sem ${sumidas.map(([n, f]) => `${n} (${Math.round(f * 100)}%)`).join(', ')}` : 'as seis linhas da grade desenhadas'}`);
      });
      const cantos = await medirCantos(p);
      cantos.slice(0, CASOS.length).forEach((abertos, i) => {
        conferir(abertos.length === 0, `${tela}, tabela ${i + 1}: ${abertos.length ? `canto aberto ${abertos.join(', ')}` : 'os quatro cantos fecham'}`);
      });
      conferir(erros.length === 0, `${tela}: nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
      await ctx.close();
    }
  } catch (e) {
    conferir(false, e instanceof Error ? e.message : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
  }
  process.exit(falhou ? 1 : 0);
}

module.exports = { medirCantos };
if (require.main === module) void principal();
