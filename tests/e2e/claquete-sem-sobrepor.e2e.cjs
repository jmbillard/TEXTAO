// Ponta a ponta da claquete da revisão sem texto por cima de texto (#463), rodado à parte do vitest:
// NODE_PATH=$(npm root -g) node tests/e2e/claquete-sem-sobrepor.e2e.cjs
//
// Um roteiro fictício sem redator, com o palpite de um nome longo (e o motivo), editor de nome longo, tempo "fecha", no
// computador e no celular, no claro e no escuro. Mede as caixas dos textos da claquete (rótulos, nomes, dicas, o palpite,
// o tempo): nenhuma cruza outra, nenhuma passa da célula, e o palpite segue a tipografia das outras células (não cresce).
// Com CAPTURAS=<pasta>, guarda as capturas da claquete.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/claquete-sem-sobrepor.e2e.cjs');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Editor Fictício'], pauta: [] };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const DOC = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: NESTE SÁBADO, O PALCO É DE QUEM CANTA.' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'LOGO DO FESTIVAL FICTÍCIO', marks: [{ type: 'arte', attrs: { id: 'c1', subtipo: '', sugerido: false } }] }] }] };

async function semear(api, id) {
  const dia = new Date(Date.now() + 4 * 864e5);
  const claquete = `CHAMADA_FICTICIA_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = {
    claquete, titulo: 'Festival', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ',
    redator: '', sugestoesRedator: [{ nome: 'Fulana Maria de Albuquerque Nogueira Fictícia', motivo: 'últimos 5 do Programa Fictício', fonte: 'historico' }],
    editor: 'Beltrano Sobrenome Muito Comprido da Silva Fictício', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho',
  };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 1 }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
}

/** Na página: as caixas dos textos da claquete e o que cruza, o que vaza da célula e o maior corpo de letra. */
const medir = () => {
  const claquete = document.querySelector('.claquete');
  const celulas = [...claquete.querySelectorAll('.campo-c')];
  const textos = [];
  const andar = (el, celula) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const pai = n.parentElement;
      const cs = getComputedStyle(pai);
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0 || pai.closest('[aria-hidden="true"], [inert]')) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const c of r.getClientRects()) if (c.width > 1 && c.height > 1) textos.push({ celula, x: c.left, y: c.top, r: c.right, b: c.bottom, t: n.nodeValue.trim().slice(0, 24), corpo: parseFloat(cs.fontSize) });
    }
  };
  celulas.forEach((c, i) => andar(c, i));
  // inputs (locutor, tempo): a caixa do próprio campo
  claquete.querySelectorAll('.campo-c input:not([type=date]):not([aria-label="Selo"])').forEach((el) => {
    if (el.closest('[inert]')) return;
    const c = el.getBoundingClientRect();
    if (c.width > 1) textos.push({ celula: celulas.indexOf(el.closest('.campo-c')), x: c.left, y: c.top, r: c.right, b: c.bottom, t: `[${el.getAttribute('aria-label') || el.placeholder}]`, corpo: 0 });
  });
  const cruza = [];
  const T = 1; // folga de 1 px
  for (let i = 0; i < textos.length; i++) {
    for (let j = i + 1; j < textos.length; j++) {
      const a = textos[i];
      const b = textos[j];
      if (a.x + T < b.r && b.x + T < a.r && a.y + T < b.b && b.y + T < a.b) cruza.push(`${a.t} × ${b.t} ${JSON.stringify([a.y, a.b, b.y, b.b])}`);
    }
  }
  const vaza = textos.filter((t) => {
    const c = celulas[t.celula]?.getBoundingClientRect();
    return c && (t.r > c.right + T || t.x < c.left - T);
  }).map((t) => t.t);
  const palpite = claquete.querySelector('.palpite .sug');
  const nome = claquete.querySelector('.ir-pessoas .cu-nome');
  return { n: textos.length, cruza, vaza, palpite: palpite ? parseFloat(getComputedStyle(palpite).fontSize) : null, nome: nome ? parseFloat(getComputedStyle(nome).fontSize) : null };
};

async function principal() {
  const s = await subir();
  const navegador = await chromium.launch();
  try {
    if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
    for (const celular of [false, true]) {
      for (const tema of temasDaRodada()) {
        const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
        const id = `claquete-sem-sobrepor-${celular ? 'cel' : 'pc'}-${tema}`;
        await semear(s.api, id);
        const ctx = await navegador.newContext({
          ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
          colorScheme: tema === 'escuro' ? 'dark' : 'light',
          extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
        });
        await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
        await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
        const p = await ctx.newPage();
        const erros = [];
        p.on('pageerror', (e) => erros.push(String(e)));
        await p.goto(`${s.url}#/r/${id}`);
        await p.waitForSelector('.claquete .palpite .sug', { state: 'attached', timeout: 45000 });
        if (celular) {
          await p.locator('.claquete .ficha-resumo').click();
          await p.waitForSelector('.claquete.aberta');
        }
        await p.waitForSelector('.claquete .palpite .sug', { state: 'visible', timeout: 10000 });
        await p.waitForTimeout(800);
        if (CAPTURAS) await p.locator('.claquete').first().screenshot({ path: join(CAPTURAS, `claquete-${celular ? 'celular' : 'computador'}-${tema}.png`) });
        const m = await p.evaluate(medir);
        assert.ok(m.n > 6, `${onde}: mediu os textos da claquete (${m.n})`);
        assert.deepEqual(m.cruza, [], `${onde}: nenhum texto da claquete cruza outro`);
        assert.deepEqual(m.vaza, [], `${onde}: nenhum texto passa da célula`);
        assert.ok(m.palpite !== null && m.nome !== null && m.palpite <= 14.5, `${onde}: o palpite segue o corpo das outras células (${m.palpite}px)`);
        assert.deepEqual(erros, [], `${onde}: nenhum erro na página`);
        console.log(`ok: ${onde}`);
        await ctx.close();
      }
    }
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
