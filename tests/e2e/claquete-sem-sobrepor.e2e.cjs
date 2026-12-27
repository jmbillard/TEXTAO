// Ponta a ponta da claquete da revisão sem texto por cima de texto (#463), rodado à parte do vitest:
// NODE_PATH=$(npm root -g) node tests/e2e/claquete-sem-sobrepor.e2e.cjs
//
// Um roteiro fictício sem redator, com o palpite de um nome longo (e o motivo), no computador e no celular, no claro e
// no escuro. Mede as caixas dos textos da claquete (rótulos, nomes, dicas, o palpite): nenhuma cruza outra, nenhuma passa
// da célula, e o palpite segue a tipografia das outras células (não cresce).
// E as listas de nomes da claquete (a Atração e o Redator), da janela larga à do tablet, alta e baixa: aberta, há nome à
// vista, e a cada seta o marcado está inteiro na tela (o Enter nunca escolhe um nome que ninguém vê).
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

const DOZE = ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Eco', 'Foxtrote', 'Golfe', 'Hotel', 'Índia', 'Julieta', 'Quilo', 'Lima'];
const VOCAB_CHEIO = { ...VOCAB, programas: [...VOCAB.programas, ...DOZE.map((n) => ({ nome: `Programa ${n}`, chaves: [n.toUpperCase()], categoria: 'variedades' }))], redatores: DOZE.map((n) => `Redator ${n}`) };
const JANELAS = [[1440, 760], [1024, 900], [820, 900], [1024, 760], [820, 760]];

async function semear(api, id, mais = {}) {
  const dia = new Date(Date.now() + 4 * 864e5);
  const claquete = `CHAMADA_FICTICIA_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = {
    claquete, titulo: 'Festival', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ',
    redator: '', sugestoesRedator: [{ nome: 'Fulana Maria de Albuquerque Nogueira Fictícia', motivo: 'últimos 5 do Programa Fictício', fonte: 'historico' }],
    editor: 'Beltrano Sobrenome Muito Comprido da Silva Fictício', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', ...mais,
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
  // os campos de digitar (o nome da claquete): a caixa do próprio campo
  claquete.querySelectorAll('.campo-c :is(input:not([type=date]), textarea)').forEach((el) => {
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
  return { n: textos.length, cruza, vaza, palpite: palpite ? parseFloat(getComputedStyle(palpite).fontSize) : null };
};

/** Os nomes da lista aberta: quais estão inteiros na tela (dentro da janela e sem nada por cima) e qual está marcado. */
const nomesNaTela = (p) =>
  p.locator('.escolha-nome-menu [role="option"]').evaluateAll((l) =>
    l.map((e) => {
      const r = e.getBoundingClientRect();
      const pontos = [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2].map((y) => document.elementFromPoint(r.left + 12, y));
      return { nome: e.textContent.trim(), marcado: e.classList.contains('marcado'), inteiro: r.top >= 0 && r.bottom <= innerHeight && pontos.every((c) => c && e.contains(c)) };
    }),
  );

async function asListas(navegador, s) {
  const id = 'claquete-listas';
  // sem o palpite, o botão do Redator abre a lista
  await semear(s.api, id, { sugestoesRedator: [] });
  const falhas = [];
  for (const [width, height] of JANELAS) {
    const ctx = await navegador.newContext({ viewport: { width, height }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB_CHEIO }));
    const p = await ctx.newPage();
    await p.goto(`${s.url}#/r/${id}`);
    const claquete = p.locator('.claquete-da-revisao >> visible=true').first();
    await claquete.waitFor({ timeout: 45000 });
    await p.waitForTimeout(800);
    const cabeca = claquete.locator('.claquete-cabeca[aria-expanded="false"]');
    if (await cabeca.count()) await cabeca.click();
    for (const campo of ['Atração', 'Redator']) {
      const onde = `${campo} a ${width}x${height}`;
      const celula = claquete.locator('.campo-c', { has: p.locator(`small:text-is("${campo}")`) });
      await celula.locator('button:not([aria-hidden])').first().click({ timeout: 5000 });
      await p.locator('.escolha-nome-menu [role="option"]').first().waitFor({ timeout: 10000 });
      await p.waitForTimeout(400);
      const aberta = await nomesNaTela(p);
      if (!aberta.some((n) => n.inteiro)) falhas.push(`${onde}: aberta, sem nenhum nome à vista`);
      for (let i = 1; i < aberta.length; i++) {
        await p.keyboard.press('ArrowDown');
        await p.waitForTimeout(60);
        const m = (await nomesNaTela(p)).find((n) => n.marcado);
        if (!m?.inteiro) falhas.push(`${onde}: na ${i}ª seta, "${m?.nome}" fora da tela`);
      }
      assert.ok(aberta.length >= 12, `${onde}: a lista cheia (${aberta.length})`);
      await p.keyboard.press('Escape');
      await p.locator('.escolha-nome-menu').waitFor({ state: 'detached' });
    }
    await ctx.close();
  }
  assert.deepEqual(falhas, [], 'o nome marcado sempre inteiro na tela');
  console.log('ok: as listas da Atração e do Redator, com o marcado à vista nas cinco janelas');
}

async function principal() {
  const s = await subir();
  const navegador = await chromium.launch();
  try {
    if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
    await asListas(navegador, s);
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
          await p.locator('.claquete .claquete-cabeca[aria-expanded="false"]').click();
          await p.waitForSelector('.claquete:not([data-recolhida])');
        }
        await p.waitForSelector('.claquete .palpite .sug', { state: 'visible', timeout: 10000 });
        await p.waitForTimeout(800);
        if (CAPTURAS) await p.locator('.claquete').first().screenshot({ path: join(CAPTURAS, `claquete-${celular ? 'celular' : 'computador'}-${tema}.png`) });
        const m = await p.evaluate(medir);
        assert.ok(m.n > 6, `${onde}: mediu os textos da claquete (${m.n})`);
        assert.deepEqual(m.cruza, [], `${onde}: nenhum texto da claquete cruza outro`);
        assert.deepEqual(m.vaza, [], `${onde}: nenhum texto passa da célula`);
        assert.ok(m.palpite !== null && m.palpite <= 14.5, `${onde}: o palpite segue o corpo das outras células (${m.palpite}px)`);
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
