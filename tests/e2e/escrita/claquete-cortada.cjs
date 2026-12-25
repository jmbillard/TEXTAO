// Ponta a ponta da claquete cortada (#631), rodado à parte do vitest: `PARTE=claquete-cortada npm run e2e:escrita`.
//
// Um roteiro fictício com o título e a atração bem compridos. Na folha (recolhida e aberta), na etapa da claquete e na
// revisão, cada campo de nome mostra o texto inteiro: nada passa da caixa de lado nem por baixo. No celular, a claquete
// recolhida diz o que é. Na Fila do celular, a claquete quebra sem reticências e a conta das artes vai na linha do
// programa.
//
// Com CAPTURAS=pasta (densidade 2): 1440 e 390 px, claro e escuro.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { visual } = require('../variantes.cjs');
const { semRolagemDeLado } = require('../coerencia.cjs');
const { assentou, claqueteParada } = require('../chegar.cjs');
const { MARINA, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=claquete-cortada npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const TITULO = 'Festa na Praça, a chamada do sábado com um título bem comprido para ver onde ele quebra';
const SEM_ESPACOS = 'CHAMADA_COM_UM_NOME_MUITO_COMPRIDO_SEM_ESPACOSPARAVERSEQUEBRAMESMONOMEIO';
const ATRACAO = 'Especial Fictício de Fim de Ano com o Elenco Inteiro da Novela das Sete';
const CURTA = 'Chamada Fictícia 22/12 SP';
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const cabecalhos = { 'cf-access-authenticated-user-email': MARINA, 'content-type': 'application/json' };

async function semear(s) {
  const agora = new Date().toISOString();
  const doc = { type: 'doc', content: [{ type: 'paragraph', attrs: { tipo: 'loc', confirmado: true }, content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
  s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em, escrito) VALUES ('comprido', ?, 'Marina Teles', ?, ?, ?, ?, 'sendo-escrito')").run(MARINA, JSON.stringify({ titulo: TITULO, claquete: '', programa: ATRACAO, redator: 'Marina Teles' }), JSON.stringify(doc), agora, agora);
  // só o título: sem atração, praça, duração nem data, não há o que resumir
  s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em, escrito) VALUES ('so-o-titulo', ?, 'Marina Teles', ?, ?, ?, ?, 'sendo-escrito')").run(MARINA, JSON.stringify({ titulo: TITULO, claquete: '' }), JSON.stringify(doc), agora, agora);
  const hoje = new Date().toISOString().slice(0, 10);
  for (const [id, claquete] of [['fila-curta-ficticia', CURTA], ['fila-longa-ficticia', SEM_ESPACOS]]) {
    const meta = { claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'SP', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 2 }) });
    assert.ok(r.ok, `o roteiro ${id} entrou (${r.status})`);
  }
}

const problemas = [];
const conferir = (ok, oque) => {
  if (!ok) problemas.push(oque);
};

/** O texto de cada um cabe na própria caixa, de lado e por baixo. */
async function inteiros(p, seletor, onde) {
  const medidas = await p.locator(seletor).evaluateAll((l) =>
    l.filter((e) => e.checkVisibility()).map((e) => ({ nome: e.getAttribute('aria-label') || e.className, l: e.scrollWidth - e.clientWidth, a: e.scrollHeight - e.clientHeight })),
  );
  conferir(medidas.length > 0, `${onde}: nada casou com ${seletor}`);
  for (const m of medidas) conferir(m.l <= 1 && m.a <= 1, `${onde}: "${m.nome}" corta o texto (sobra ${m.l} px de lado, ${m.a} px por baixo)`);
}

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await assentou(p);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), animations: 'disabled' });
};

async function rodada(navegador, s, { tema, celular }) {
  const sufixo = `${celular ? 390 : 1440}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const aparelho = celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } };
  const ctx = await navegador.newContext({ ...aparelho, colorScheme: tema, reducedMotion: 'reduce', deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: { programas: [], redatores: [], editores: [], pauta: [] } }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  const claquete = p.locator('.claquete-da-escrita');

  // a folha, com a claquete recolhida e aberta
  await p.goto(`${s.url}#/roteiros/comprido`);
  await claquete.waitFor();
  const cabeca = claquete.locator('.claquete-cabeca');
  if ((await cabeca.getAttribute('aria-expanded')) === 'true') await cabeca.click();
  await claqueteParada(p, { aberta: false });
  if (!celular) await inteiros(p, '.claquete-da-escrita [aria-label="Claquete"]', `${sufixo}, folha recolhida`);
  await claquete.scrollIntoViewIfNeeded();
  await capturar(p, `folha-recolhida-${sufixo}`);
  await cabeca.click();
  await claqueteParada(p, { aberta: true });
  await inteiros(p, '.claquete-da-escrita :is([aria-label="Claquete"], [aria-label="Atração"])', `${sufixo}, folha aberta`);
  await claquete.scrollIntoViewIfNeeded();
  await capturar(p, `folha-aberta-${sufixo}`);

  // um nome sem espaços, escrito no próprio campo: quebra no meio, o campo cresce e o Enter não parte a linha
  const campo = claquete.locator('[aria-label="Claquete"]');
  const antes = (await campo.boundingBox()).height;
  await campo.fill(SEM_ESPACOS);
  await campo.press('Enter');
  conferir((await campo.inputValue()) === SEM_ESPACOS, `${sufixo}: o Enter não muda a claquete`);
  await inteiros(p, '.claquete-da-escrita [aria-label="Claquete"]', `${sufixo}, nome sem espaços`);
  conferir((await campo.boundingBox()).height >= antes, `${sufixo}: o campo não encolhe com o nome comprido`);
  if (celular) await semRolagemDeLado(p, `${sufixo}: a folha com o nome comprido`);
  await campo.blur();
  await capturar(p, `folha-sem-espacos-${sufixo}`);
  await campo.fill(TITULO);
  await campo.blur();

  // no celular, recolhida e sem nada a resumir, a claquete diz o título
  if (celular) {
    await p.goto(`${s.url}#/roteiros/so-o-titulo`);
    await p.locator('.folha-escrita-titulo').waitFor();
    await claquete.waitFor();
    if ((await cabeca.getAttribute('aria-expanded')) === 'true') await cabeca.click();
    await claqueteParada(p, { aberta: false });
    const resumo = (await claquete.locator('.claquete-resumo-na-cabeca').innerText()).trim();
    conferir(resumo === TITULO, `${sufixo}: recolhida, a claquete diz o título (veio "${resumo}")`);
    await inteiros(p, '.claquete-da-escrita .claquete-resumo-na-cabeca', `${sufixo}, recolhida`);
    await claquete.scrollIntoViewIfNeeded();
    await capturar(p, `folha-so-o-titulo-${sufixo}`);
  }

  // a etapa: a linha de cima e a claquete
  await p.goto(`${s.url}#/roteiros/comprido/claquete`);
  await p.waitForSelector('.etapa-linha-campo');
  // o título escrito na folha já chegou à etapa (a gravação vai pelo ao vivo)
  await p.waitForFunction((t) => document.querySelector('.etapa-claquete [aria-label="Claquete"]')?.value === t, TITULO);
  await assentou(p);
  await inteiros(p, '.etapa-linha-campo, .etapa-claquete :is([aria-label="Claquete"], [aria-label="Atração"])', `${sufixo}, etapa`);
  await capturar(p, `etapa-${sufixo}`);

  // a Fila e a revisão
  // a revisão aberta na rodada de antes grava o roteiro sem arte: a conta volta a duas, fictícia como o resto
  s.db.prepare("UPDATE roteiros SET n_artes = 2 WHERE id LIKE 'fila-%'").run();
  await p.goto(`${s.url}#/designer`);
  await p.locator('.ficha', { hasText: 'Chamada' }).first().waitFor({ timeout: 20000 });
  await p.locator('.ficha', { hasText: 'CHAMADA_COM' }).first().waitFor();
  await assentou(p);
  if (celular) {
    await inteiros(p, '.ficha .seg', `${sufixo}, Fila`);
    conferir((await p.locator('.ficha-claquete > span .contagem').count()) === 2 && (await p.locator('.ficha > .ficha-artes').count()) === 0, `${sufixo}: a conta das artes na linha do programa`);
    await semRolagemDeLado(p, `${sufixo}: a Fila`);
  } else {
    conferir((await p.locator('.ficha > .ficha-artes .contagem').count()) === 2, `${sufixo}: no computador a conta segue na coluna dela`);
  }
  // as duas fichas à vista: o dia delas no alto da janela
  await p.locator('.biblioteca.fila .dia').first().evaluate((e) => e.scrollIntoView());
  await capturar(p, `fila-${sufixo}`);
  await p.locator('.ficha', { hasText: 'CHAMADA_COM' }).first().locator('.ficha-claquete').click();
  const revisao = p.locator('.claquete-da-revisao');
  await revisao.waitFor({ timeout: 20000 });
  const cabecaDaRevisao = revisao.locator('.claquete-cabeca');
  if ((await cabecaDaRevisao.getAttribute('aria-expanded')) === 'false') await cabecaDaRevisao.click();
  await claqueteParada(p, { aberta: true });
  await inteiros(p, '.claquete-da-revisao [aria-label="Claquete"]', `${sufixo}, revisão`);
  await revisao.scrollIntoViewIfNeeded();
  await capturar(p, `revisao-${sufixo}`);
  conferir(erros.length === 0, `${sufixo}: erros na página: ${erros}`);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    await semear(s);
    const rodadas = [
      { tema: 'light', celular: false },
      { tema: 'light', celular: true },
      ...(visual() ? [{ tema: 'dark', celular: false }, { tema: 'dark', celular: true }] : []),
    ];
    for (const r of rodadas) await rodada(navegador, s, r);
    assert.deepEqual(problemas, []);
    console.log('ok: a claquete inteira na folha, na etapa, na revisão e na Fila');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
