// O elástico do iOS na cabeça do card aberto, rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/cabeca-elastico.e2e.cjs`.
//
// No iPhone, a rolagem rápida até o fim faz o elástico: o `scrollTop` passa do máximo e volta. Aqui isso é emulado:
// o Chromium não passa do máximo, então o teste troca o `scrollTop` da área por um valor controlado e dispara os eventos
// de rolagem na ordem do elástico (não é um iPhone de verdade). A cabeça só muda por rolagem de verdade da pessoa: o
// elástico (acima do máximo, abaixo de 0 e o trecho de volta) não abre nem encolhe nada, e uma subida pequena depois
// do fim não abre a cabeça. Rolar para cima de verdade, a partir do fim, abre; no topo, a cabeça fica inteira.
// Mesmos dados e servidor da parte `rolagem-do-card` do e2e:card-texto; nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirCard } = require('./chegar.cjs');
const { ARTE, DESIGNERS, VOCAB, CLAQUETE, LIA, CHEFE } = require('./card-texto/comum.cjs');
const { semear, TAM } = require('./card-texto/rolagem-do-card.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/cabeca-elastico.e2e.cjs');
  process.exit(2);
}

/** Uma volta no celular: estica a área até `alcance` px de rolagem, desce rápido até o fim e faz o elástico. */
async function volta(b, url, alcance) {
  const [w, h] = TAM.celular;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/designer/producoes`);
  await abrirCard(p, { claquete: CLAQUETE });
  await p.getByRole('dialog').locator('.cu').waitFor();
  await p.waitForTimeout(900);
  const r = await p.evaluate(async ([alcance]) => {
    const quadro = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const ar = document.querySelector('.cu-area');
    const a = document.querySelector('.cu-rola');
    const P = () => {
      const h1 = parseFloat(ar.style.getPropertyValue('--h1'));
      const h2 = parseFloat(ar.style.getPropertyValue('--h2'));
      const hc = parseFloat(ar.style.getPropertyValue('--hc'));
      return h1 - h2 > 0 && hc ? (h1 - hc) / (h1 - h2) : 0;
    };
    // a área com o alcance pedido: o que passar some, o que faltar vira um bloco no fim
    const d = document.createElement('div');
    d.style.height = '0px';
    a.appendChild(d);
    for (const f of [...a.children]) if (f !== d && a.scrollHeight - a.clientHeight > alcance + 4) f.style.display = 'none';
    d.style.height = `${Math.max(0, alcance - (a.scrollHeight - a.clientHeight))}px`;
    await quadro();
    const max = () => a.scrollHeight - a.clientHeight;
    const n = parseFloat(ar.style.getPropertyValue('--h1')) - parseFloat(ar.style.getPropertyValue('--h2'));
    const saida = { n, alcance: max(), pIni: P() };
    // a rolagem rápida até o fim, em poucos saltos grandes (cada um dispara a rolagem de verdade)
    for (const f of [0.25, 0.6, 1]) {
      a.scrollTop = Math.round(max() * f);
      await quadro();
    }
    saida.pNoFim = P();
    saida.stNoFim = a.scrollTop;
    // o elástico: o scrollTop passa do máximo e volta (e, no fim, passa um tiquinho abaixo do máximo, como o iOS faz)
    let falso = a.scrollTop;
    Object.defineProperty(a, 'scrollTop', { configurable: true, get: () => falso, set: () => {} });
    const ps = [];
    for (const dm of [8, 30, 70, 110, 80, 40, 15, 3, -0.4, 0]) {
      falso = max() + dm;
      a.dispatchEvent(new Event('scroll', { bubbles: true }));
      await quadro();
      ps.push(P());
    }
    delete a.scrollTop;
    saida.pElastico = ps;
    saida.pMin = Math.min(...ps);
    saida.pDepois = P();
    // rolar para cima de verdade, a partir do fim, em saltos grandes (o dedo rápido): a cabeça abre
    for (const f of [0.7, 0.4, 0.15]) {
      a.scrollTop = Math.round(max() * f);
      await quadro();
    }
    a.scrollTop = 0;
    await quadro();
    saida.pTopo = P();
    // o elástico de cima: o scrollTop passa de 0 para baixo e volta; a cabeça segue inteira
    falso = 0;
    Object.defineProperty(a, 'scrollTop', { configurable: true, get: () => falso, set: () => {} });
    const pc = [];
    for (const dm of [-10, -40, -90, -60, -30, -8, 0]) {
      falso = dm;
      a.dispatchEvent(new Event('scroll', { bubbles: true }));
      await quadro();
      pc.push(P());
    }
    delete a.scrollTop;
    saida.pElasticoDeCima = pc;
    saida.pMaxDeCima = Math.max(...pc);
    // uma subida pequena depois do fim, no meio do elástico, não abre a cabeça
    a.scrollTop = max();
    await quadro();
    saida.pFim2 = P();
    falso = a.scrollTop;
    Object.defineProperty(a, 'scrollTop', { configurable: true, get: () => falso, set: () => {} });
    for (const dm of [20, 60, 25]) {
      falso = max() + dm;
      a.dispatchEvent(new Event('scroll', { bubbles: true }));
      await quadro();
    }
    falso = max() - 6;
    a.dispatchEvent(new Event('scroll', { bubbles: true }));
    await quadro();
    saida.pPequena = P();
    delete a.scrollTop;
    return saida;
  }, [alcance]);
  await ctx.close();
  return { ...r, erros };
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  let falhou = false;
  const b = await chromium.launch();
  try {
    await semear(s);
    // o alcance: curto (a cabeça quase não encolhe), médio (encolhe só um pouco) e longo (encolhe de todo)
    for (const alcance of [260, 320, 400, 1600]) {
      const nome = `celular/alcance ${alcance}`;
      const r = await volta(b, s.url, alcance);
      try {
        assert.deepEqual(r.erros, [], `${nome}: sem erro na página`);
        assert.ok(r.n > 0, `${nome}: a cabeça tem o que encolher`);
        assert.ok(r.pNoFim > 0, `${nome}: descendo até o fim, a cabeça encolhe`);
        assert.ok(r.pMin >= r.pNoFim - 1e-3, `${nome}: no elástico, a cabeça não abre (de ${r.pNoFim} foi a ${r.pMin})`);
        assert.ok(Math.abs(r.pDepois - r.pNoFim) < 1e-3, `${nome}: depois do elástico, a cabeça fica como estava (${r.pNoFim} → ${r.pDepois})`);
        assert.equal(r.pTopo, 0, `${nome}: rolando para cima de verdade, no topo a cabeça está inteira`);
        assert.equal(r.pMaxDeCima, 0, `${nome}: no elástico de cima, a cabeça segue inteira (${JSON.stringify(r.pElasticoDeCima)})`);
        assert.equal(r.pPequena, 1, `${nome}: uma subida pequena depois do fim não abre a cabeça (${r.pPequena})`);
        console.log(`ok ${nome}`);
      } catch (e) {
        falhou = true;
        console.error(`FALHOU ${nome}: ${e.message}\n${JSON.stringify(r)}`);
      }
    }
  } finally {
    await b.close();
    await s.descer();
  }
  if (!falhou) console.log('elástico da cabeça: tudo certo');
  process.exit(falhou ? 1 : 0);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
