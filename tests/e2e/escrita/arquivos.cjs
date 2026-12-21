// Ponta a ponta das miniaturas dos Arquivos da escrita no banco do PROMeiro (21/12/2026), rodado à parte do vitest:
// `PARTE=arquivos npm run e2e:escrita`.
//
// A Marina abre um roteiro fictício com um arquivo registrado de antes, com a miniatura em data URL dentro da meta: o
// servidor sobe a miniatura ao banco quando o roteiro abre, e a meta passa a guardar a referência, sem mudar a data do
// roteiro; o lápis do arquivo abre o diálogo com a miniatura carregada pela referência. Depois ela adiciona uma imagem pelo botão da lista: o diálogo faz a miniatura, o
// Gravar sobe, e a meta guarda a referência. A lista de roteiros não leva miniatura nenhuma.
//
// Nomes e caminhos fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=arquivos npm run e2e:escrita
const assert = require('node:assert/strict');
const { MARINA, subirEscrita } = require('./comum.cjs');

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'arquivos-miniatura';
const CAMINHO = '/Volumes/BRUTOS/BRASA/CENA_01.jpg';
const CHAVE = CAMINHO.toLowerCase();
const REFERENCIA = /^\/api\/anexos\/[0-9a-f-]{36}\/miniatura\.(?:jpg|png)$/;

const P = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const DOC = { type: 'doc', content: [P('locucao', 'NESTE SÁBADO, A BRASA DECIDE.')] };

/** Uma imagem de verdade, feita no navegador: a miniatura antiga (JPEG em data URL) e o PNG para escolher no computador. */
async function imagens(navegador) {
  const p = await navegador.newPage();
  const feitas = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 36;
    const g = c.getContext('2d');
    g.fillStyle = '#c0392b';
    g.fillRect(0, 0, 64, 36);
    g.fillStyle = '#f1c40f';
    g.fillRect(16, 8, 32, 20);
    return { jpeg: c.toDataURL('image/jpeg', 0.72), png: c.toDataURL('image/png') };
  });
  await p.close();
  return feitas;
}

async function semear(como, miniatura) {
  const m = como(MARINA);
  assert.equal((await m('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'BRASA(FINAL)6/12' }) })).status, 201);
  const r = await (await m(`/roteiros/${ID}`)).json();
  const arquivos = { [CHAVE]: { nome: 'CENA_01.jpg', tamanho: 48_000, tipo: 'image/jpeg', largura: 64, altura: 36, miniatura, caminho: CAMINHO, registradoEm: Date.now() } };
  const put = await m(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca: 'G5', duracaoAlvoSeg: 30, arquivos }, doc: DOC }, nArtes: 0 }) });
  assert.equal(put.status, 200);
}

/** Espera a meta guardada no servidor satisfazer `ok` (a sala grava sozinha, depois de uma pausa). */
async function metaQue(como, ok, oQue) {
  const ate = Date.now() + 30_000;
  for (;;) {
    const meta = (await (await como(MARINA)(`/roteiros/${ID}`)).json()).meta;
    if (ok(meta)) return meta;
    if (Date.now() > ate) throw new Error(`${oQue}: a meta não chegou lá (${JSON.stringify(meta.arquivos).slice(0, 300)})`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

async function principal() {
  const { chromium } = require('playwright');
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await como(MARINA)('/eu/tour', { method: 'POST' });
  const navegador = await chromium.launch();
  try {
    const { jpeg, png } = await imagens(navegador);
    await semear(como, jpeg);
    // a data do roteiro pela lista (que não abre o roteiro, e por isso não migra)
    const dataNaLista = async () => (await (await como(MARINA)('/roteiros-escritos')).json()).roteiros.find((r) => r.id === ID).atualizadoEm;
    const antes = await dataNaLista();

    const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${s.url}#/roteiros/${ID}`);
    await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita[contenteditable="true"]', { timeout: 20000 });

    // a migração: o servidor sobe a antiga ao abrir, e a meta guarda a referência
    const migrada = await metaQue(como, (m) => REFERENCIA.test(m.arquivos?.[CHAVE]?.miniatura ?? ''), 'a migração');
    const referencia = migrada.arquivos[CHAVE].miniatura;
    assert.deepEqual({ ...migrada.arquivos[CHAVE], miniatura: undefined, registradoEm: undefined }, { nome: 'CENA_01.jpg', tamanho: 48_000, tipo: 'image/jpeg', largura: 64, altura: 36, miniatura: undefined, caminho: CAMINHO, registradoEm: undefined }, 'o resto do arquivo fica igual');
    const servida = await como(MARINA)(referencia.replace(/^\/api/, ''));
    assert.equal(servida.status, 200);
    assert.equal(servida.headers.get('content-type'), 'image/jpeg');
    // passada a espera da gravação da sala, a data do roteiro é a mesma: ninguém escreveu
    await p.waitForTimeout(2000);
    assert.equal(await dataNaLista(), antes, 'a migração não muda a data do roteiro');
    console.log('ok: a miniatura antiga subiu ao banco, a meta guarda a referência e a data ficou');

    // o lápis abre o diálogo com a miniatura pela referência
    const cartao = p.locator('.material-do-roteiro');
    await cartao.waitFor();
    // o cartão começa recolhido: abre pela seta e espera a dobra terminar
    if (await cartao.getAttribute('data-recolhida')) await cartao.locator('.prod-grupo-chev').click();
    await p.waitForFunction(() => !document.querySelector('.material-do-roteiro')?.hasAttribute('data-recolhida'));
    await cartao.locator('.material-editar').first().waitFor({ state: 'visible' });
    await cartao.locator('.material-editar').first().click();
    const img = p.locator('.dialogo-do-arquivo .arquivo-miniatura img');
    await img.waitFor();
    assert.equal(await img.getAttribute('src'), referencia);
    await p.waitForFunction(() => document.querySelector('.dialogo-do-arquivo .arquivo-miniatura img')?.naturalWidth > 0);
    await p.locator('.dialogo-do-arquivo button', { hasText: 'Cancelar' }).click();
    await p.waitForSelector('.dialogo-do-arquivo', { state: 'detached' });
    console.log('ok: o diálogo do arquivo mostra a miniatura guardada no banco');

    // o arquivo novo: a miniatura feita no diálogo sobe no Gravar
    await cartao.locator('input[type="file"]').setInputFiles({ name: 'CENA_02.png', mimeType: 'image/png', buffer: Buffer.from(png.split(',')[1], 'base64') });
    await p.waitForSelector('.dialogo-do-arquivo .arquivo-miniatura img');
    await p.waitForFunction(() => !document.querySelector('.dialogo-do-arquivo .arquivo-miniatura')?.hasAttribute('data-vazia'));
    const campo = p.locator('.dialogo-do-arquivo-caminho textarea, .dialogo-do-arquivo-caminho input').first();
    await campo.fill('/Volumes/BRUTOS/BRASA/');
    await p.locator('.dialogo-do-arquivo button[type="submit"]').click();
    await p.waitForSelector('.dialogo-do-arquivo', { state: 'detached' });
    const nova = await metaQue(como, (m) => Object.values(m.arquivos ?? {}).some((a) => a.nome === 'CENA_02.png' && REFERENCIA.test(a.miniatura ?? '')), 'o arquivo novo');
    assert.ok(!JSON.stringify(nova.arquivos).includes('data:image'), 'nenhuma data URL na meta');
    console.log('ok: o arquivo novo grava a miniatura no banco e a meta guarda a referência');

    // a lista de roteiros não leva a miniatura
    const lista = await (await como(MARINA)('/roteiros-escritos')).json();
    const naLista = lista.roteiros.find((r) => r.id === ID);
    assert.ok(naLista && Object.values(naLista.meta.arquivos).every((a) => !('miniatura' in a)), 'a lista sem as miniaturas');
    assert.deepEqual(erros, []);
    await ctx.close();
    console.log('ok: a lista de roteiros não leva as miniaturas');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
