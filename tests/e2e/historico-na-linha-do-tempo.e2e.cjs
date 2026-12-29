// Ponta a ponta do histórico do texto na linha do tempo e do baixar original (#345), rodado à parte do vitest:
// `npm run e2e:historico`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios, nada sai para a rede). Um roteiro
// fictício da Lia com duas versões guardadas (a criação e uma exportação, com o texto mudado) e o original em Word
// (o .docx fictício das fixtures), aberto na revisão, no computador e no celular, no claro e no escuro. Confere:
// 1. as versões do texto na linha do tempo vertical da lateral ("Lia Moraes exportou o texto"), cada uma com o "ver" e,
//    a de antes da mais recente, com o "restaurar"; sem o botão do relógio no topo e sem o balão do histórico;
// 2. o "ver" abre a versão (o card aberto, com o texto de então) e o "restaurar" volta o texto, com a caixinha do
//    desfazer, que devolve o texto de antes;
// 3. o baixar original só na vista do original (o topo sem ele), e o minimapa escondido nela.
// 4. a versão nova que toma o lugar do roteiro com a tela aberta (outro roteiro, como na Fila), com e sem rede: a tela
//    leva à nova, e o que a Lia escrevia está na linha do tempo dela, com o "restaurar"; no roteiro apagado sem versão
//    nova, o texto fica na folha, com o copiar, e quem já tinha saído o recebe na caixinha.
// Com CAPTURAS=<pasta>, guarda as capturas.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:historico
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:historico');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const CAPTURAS = process.env.CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Editor Fictício'], pauta: [] };
const ARQUIVO = 'Ficticio_Bordas_Tabela.docx';
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const P = (...partes) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })),
});
const doc = (fala) => ({ type: 'doc', content: [P('TÉC: abre na plateia lotada.'), P(`LOC: ${fala}`), P({ a: 'LOGO DO FESTIVAL FICTÍCIO', id: 'c1' }), P({ a: 'SÁBADO, DEPOIS DO JORNAL', id: 'c2' })] });
const h = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });

async function semear(api, id) {
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const claquete = `CHAMADA_FESTIVAL_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = { claquete, titulo: 'Festival', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editor Fictício', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const guardar = async (fala, marco) => {
    const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro: { id, meta, doc: doc(fala), revisao: 1, criadoEm: agora, atualizadoEm: new Date().toISOString() }, nArtes: 2, marco }) });
    if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
  };
  await guardar('A PRIMEIRA FALA DA VERSÃO UM.');
  await guardar('A FALA NOVA DEPOIS DA EXPORTAÇÃO.', 'exportou');
  const o = await fetch(`${api}/roteiros/${id}/original`, {
    method: 'PUT',
    headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'x-arquivo': ARQUIVO },
    body: readFileSync(join(RAIZ, 'tests', 'fixtures', ARQUIVO)),
  });
  if (!o.ok) throw new Error(`original ${id}: ${o.status} ${await o.text()}`);
}

async function abrir(navegador, s, id, { tema, celular }) {
  const ctx = await navegador.newContext({
    ...(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } }),
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    acceptDownloads: true,
    permissions: ['clipboard-read', 'clipboard-write'],
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/r/${id}`);
  await p.waitForSelector('.texto u.arte[data-id="c2"]', { timeout: 45000 });
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  return { ctx, p, erros };
}

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

const textoDaFolha = (p) => p.locator('.corpo .texto').innerText();

async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `historico-${nome}`;
  await semear(s.api, id);
  const { ctx, p, erros } = await abrir(navegador, s, id, { tema, celular });

  // 1. as versões na linha do tempo da lateral; nada de relógio nem de balão
  // #414: a linha do tempo da revisão começa recolhida (e lembra a escolha): abre para ver as versões
  await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao').waitFor({ timeout: 15000 });
  if (await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao.fechada').count()) {
    await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao.fechada > .cu-rotulo h3 button').click();
    await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao:not(.fechada)').waitFor({ timeout: 3000 });
  }
  // #403: a linha do tempo nova (os grupos; as versões antes do card ficam em "Na revisão"); a frase inteira no data-card
  const tempo = p.locator('.info-da-revisao .lt-grupos');
  await tempo.locator('.cu-tempo-item[data-card$="|Lia Moraes exportou o texto"]').waitFor({ timeout: 15000 });
  // #417: o roteiro subido: a primeira versão é de quem subiu
  const criou = tempo.locator('.cu-tempo-item[data-card$="|Lia Moraes subiu o roteiro"]');
  await criou.waitFor();
  const exportou = tempo.locator('.cu-tempo-item[data-card$="|Lia Moraes exportou o texto"]');
  assert.equal(await exportou.locator('.versao-ver').count(), 1, `${onde}: a mais recente tem o ver`);
  assert.equal(await exportou.locator('.versao-restaurar').count(), 0, `${onde}: a mais recente é o texto de agora: sem o restaurar`);
  assert.equal(await criou.locator('.versao-ver').count(), 1, `${onde}: a de antes tem o ver`);
  // o restaurar muda o texto: segue o cadeado (no celular, onde o texto da revisão não muda, só o ver)
  assert.equal(await criou.locator('.versao-restaurar').count(), celular ? 0 : 1, `${onde}: a de antes tem o restaurar${celular ? ' (no computador)' : ''}`);
  assert.equal(await p.locator('[aria-label="Histórico de versões"]').count(), 0, `${onde}: sem o relógio e sem o balão`);
  assert.equal(await p.locator('aside.historico').count(), 0, `${onde}: sem o balão do histórico`);
  if (celular) {
    await p.locator('.mais-acoes').click();
    assert.equal(await p.locator('.menu-exportar', { hasText: 'Histórico' }).count(), 0, `${onde}: o menu sem o histórico`);
    await p.locator('.mais-acoes').click();
  }
  // a mesma peça do card: o ItemDoTempo, sem faixa
  const unha = await criou.evaluate((e) => parseFloat(getComputedStyle(e).borderLeftWidth) || 0);
  assert.ok(unha < 2, `${onde}: sem unha`);
  await criou.scrollIntoViewIfNeeded();
  await capturar(p, `01-linha-do-tempo-${nome}`);

  // 2. o ver: a versão aberta, com o texto de então
  await criou.locator('.versao-ver').click();
  const aberta = p.locator('.versao-aberta');
  await aberta.waitFor({ timeout: 10000 });
  await aberta.locator('.comparar-texto').waitFor({ timeout: 10000 });
  assert.match(await aberta.locator('.comparar-texto').innerText(), /A PRIMEIRA FALA DA VERSÃO UM/, `${onde}: o ver mostra o texto da versão`);
  assert.ok((await aberta.locator('.comparar-texto mark').count()) > 0, `${onde}: o que mudou desde então, marcado`);
  await capturar(p, `02-versao-aberta-${nome}`);
  await p.keyboard.press('Escape');
  await aberta.waitFor({ state: 'detached', timeout: 5000 });

  if (!celular) {
    // o restaurar (com o texto destravado), e o desfazer devolve o texto de antes
    // fechado o cadeado, o restaurar não muda o texto: o cadeado chacoalha e avisa
    await criou.locator('.versao-restaurar').click();
    await p.waitForTimeout(600);
    assert.match(await textoDaFolha(p), /A FALA NOVA DEPOIS DA EXPORTAÇÃO/, `${onde}: com o cadeado fechado, o texto fica`);
    if (await p.locator('.cadeado-do-texto:not(.aberto)').count()) {
      await p.locator('.cadeado-do-texto').click();
      await p.locator('.cadeado-do-texto.aberto').waitFor({ timeout: 3000 });
    }
    assert.match(await textoDaFolha(p), /A FALA NOVA DEPOIS DA EXPORTAÇÃO/);
    await criou.locator('.versao-restaurar').click();
    await p.waitForFunction(() => /A PRIMEIRA FALA DA VERSÃO UM/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 8000 });
    const caixinha = p.locator('.desfazer', { hasText: 'Versão 1 restaurada' });
    await caixinha.waitFor({ timeout: 5000 });
    await capturar(p, `03-restaurada-${nome}`);
    // #489: a dica do cadeado (o aviso solto) e a caixinha do desfazer nunca se sobrepõem: a dica empilha acima
    const dica = p.locator('.avisos .aviso');
    assert.equal(await dica.count(), 1, `${onde}: a dica do cadeado ainda está na tela`);
    // o aviso desliza até o lugar dele em cima da caixinha
    await p.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.transitionProperty === 'bottom').map((x) => x.finished.catch(() => {}))));
    const [bd, bc] = [await dica.boundingBox(), await caixinha.boundingBox()];
    assert.ok(bd && bc && bd.y + bd.height <= bc.y, `${onde}: a dica fica acima da caixinha do desfazer, sem sobrepor`);
    // #594: a altura da caixinha vai na raiz, para o aviso e para o pé das Pendências
    assert.match(await p.evaluate(() => document.documentElement.style.getPropertyValue('--sobe-do-desfazer')), /^\d+px$/, `${onde}: a altura da caixinha na raiz`);
    await caixinha.locator('.desfazer-botao').click();
    await p.waitForFunction(() => /A FALA NOVA DEPOIS DA EXPORTAÇÃO/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 8000 });
    // a restauração e o desfazer são marcos: entram na linha do tempo
    await tempo.locator('.cu-tempo-item[data-card*="restaurou a versão 1"]').first().waitFor({ timeout: 15000 });
  }

  // 3. o baixar original: o topo sem ele; na vista do original, no canto; o minimapa escondido nela
  await p.evaluate(() => window.scrollTo(0, 0));
  assert.equal(await p.locator('.topo .baixar-original').count(), 0, `${onde}: o topo sem o baixar original`);
  assert.equal(await p.locator('.baixar-original').count(), 0, `${onde}: nas marcações, sem o baixar original`);
  await p.locator('.vista-folha [data-vista="original"], .vista-folha button', { hasText: /Original/ }).first().click().catch(async () => p.locator('.vista-folha button').last().click());
  const baixar = p.locator('.folha.no-original .canto-da-folha .baixar-original');
  await baixar.waitFor({ timeout: 15000 });
  // #401: a dica é o `title` de sempre, sem o balão escuro
  assert.match((await baixar.getAttribute('data-dica')) ?? '', /^Baixar o original · /, `${onde}: a dica do baixar no title`);
  assert.equal(await baixar.locator('.dica').count(), 0, `${onde}: sem o balão escuro da dica`);
  await p.locator('.folha.no-original .docx-wrapper, .folha.no-original .visor-original').first().waitFor({ timeout: 20000 });
  // #393: o minimapa sai deslizando para a lateral (fica montado, escondido e inerte)
  await p.locator('.minimapa-roteiro').first().waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
  assert.equal(await p.locator('.minimapa-roteiro:visible').count(), 0, `${onde}: o minimapa escondido no original`);
  if (!celular) {
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), baixar.click()]);
    assert.equal(download.suggestedFilename(), ARQUIVO, `${onde}: baixa o original`);
  }
  await p.waitForTimeout(800);
  await capturar(p, `04-original-com-o-baixar-${nome}`);

  assert.deepEqual(erros, [], `${onde}: sem erro na página`);
  await ctx.close();
  console.log(`ok: ${onde}`);
}

/** Destrava o texto e escreve no fim da fala. */
async function escreverNaFala(p, texto) {
  await p.locator('.cadeado-do-texto').click();
  await p.locator('.cadeado-do-texto.aberto').waitFor({ timeout: 3000 });
  await p.locator('.corpo .texto p', { hasText: 'LOC:' }).click();
  await p.keyboard.press('End');
  await p.keyboard.type(texto);
}

/** A versão nova pelo caminho da Fila (`versaoNova.substituir`): outro roteiro, com `meta.substitui`, e a anterior apagada. */
async function substituir(api, anterior, nova) {
  const { meta } = await (await fetch(`${api}/roteiros/${anterior}`, { headers: h(LIA) })).json();
  const salvar = async (daMeta, extra, marco) => {
    const r = await fetch(`${api}/roteiros/${nova}`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro: { meta: { ...meta, ...daMeta }, doc: doc('A FALA DA VERSÃO NOVA.'), revisao: 1, publico: true, ...extra }, nArtes: 2, marco }) });
    assert.equal(r.status, 200);
  };
  await salvar({ substitui: anterior }, {});
  await salvar({ versao: 2 }, { troca: 0 }, 'substituiu a versão anterior');
  assert.equal((await fetch(`${api}/roteiros/${anterior}`, { method: 'DELETE', headers: h(LIA) })).status, 200);
}

async function comATelaAberta(navegador, s, semRede) {
  const onde = `com a tela aberta, ${semRede ? 'sem' : 'com'} rede`;
  const id = `trocado-${semRede ? 'sem' : 'com'}-rede`;
  await semear(s.api, id);
  const { ctx, p, erros } = await abrir(navegador, s, id, { tema: 'claro', celular: false });
  const conexoes = new Set();
  let rede = true;
  await p.routeWebSocket(/\/api\/colab\//, (ws) => {
    if (!rede) return void ws.close({ code: 1001, reason: 'sem rede' });
    ws.connectToServer();
    conexoes.add(ws);
  });
  await p.reload();
  await p.waitForSelector('.texto u.arte[data-id="c2"]', { timeout: 45000 });
  if (semRede) {
    rede = false;
    await ctx.setOffline(true);
    for (const ws of conexoes) await ws.close({ code: 1001, reason: 'sem rede' });
  }
  await escreverNaFala(p, ' E O QUE A LIA ESCREVIA.');
  const nova = `${id}-v2`;
  await substituir(s.api, id, nova);
  if (semRede) {
    await p.waitForTimeout(1500);
    assert.match(await textoDaFolha(p), /E O QUE A LIA ESCREVIA/, `${onde}: sem rede, o que ela escreve continua na tela`);
    rede = true;
    await ctx.setOffline(false);
  }
  await p.getByText('tem uma versão nova').waitFor({ timeout: 20000 });
  await p.getByRole('button', { name: 'Abrir a versão nova' }).click();
  await p.waitForFunction(() => /A FALA DA VERSÃO NOVA/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 20000 });
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
  const agora = await (await fetch(`${s.api}/roteiros/${nova}`, { headers: h(LIA) })).json();
  assert.doesNotMatch(JSON.stringify(agora.doc), /LIA ESCREVIA|DEPOIS DA EXPORTAÇÃO/, `${onde}: o texto velho não vai por cima`);
  if (await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao.fechada').count()) await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao.fechada > .cu-rotulo h3 button').click();
  const ficaram = p.locator('.info-da-revisao .cu-tempo-item[data-card$="|Lia Moraes escreveu na versão anterior"]');
  await ficaram.first().waitFor({ timeout: 15000 });
  // sem rede, o que já estava salvo fica à parte do que ela entregou depois
  assert.equal(await ficaram.count(), semRede ? 2 : 1, `${onde}: o que a Lia escrevia fica uma vez na linha do tempo`);
  const ficou = ficaram.first();
  await ficou.locator('.versao-ver').click();
  await p.locator('.versao-aberta .comparar-texto', { hasText: 'E O QUE A LIA ESCREVIA' }).waitFor({ timeout: 10000 });
  await capturar(p, `05-ficou-${semRede ? 'sem' : 'com'}-rede`);
  await p.keyboard.press('Escape');
  await p.locator('.cadeado-do-texto').click();
  await p.locator('.cadeado-do-texto.aberto').waitFor({ timeout: 3000 });
  await ficou.locator('.versao-restaurar').click();
  await p.waitForFunction(() => /E O QUE A LIA ESCREVIA/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 8000 });

  // apagado com a tela aberta e algo por salvar: ele não renasce, e o texto fica na folha, travado, com como copiar
  const desligar = async () => {
    rede = false;
    await ctx.setOffline(true);
    for (const ws of conexoes) await ws.close({ code: 1001, reason: 'sem rede' }).catch(() => {});
  };
  await p.waitForTimeout(1500);
  if (semRede) await desligar();
  await p.locator('.corpo .texto p', { hasText: 'LOC:' }).click();
  await p.keyboard.press('End');
  await p.keyboard.type(' MAIS');
  assert.equal((await fetch(`${s.api}/roteiros/${nova}`, { method: 'DELETE', headers: h(LIA) })).status, 200);
  if (semRede) {
    await p.waitForTimeout(1500);
    rede = true;
    await ctx.setOffline(false);
  }
  const faixa = p.locator('.faixa-leitura', { hasText: 'foi apagado por' });
  await faixa.waitFor({ timeout: 25000 });
  await capturar(p, `06-apagado-${semRede ? 'sem' : 'com'}-rede`);
  assert.match(await textoDaFolha(p), /E O QUE A LIA ESCREVIA\. MAIS/, `${onde}: o texto continua na folha`);
  assert.equal(await p.locator('.corpo .texto').getAttribute('contenteditable'), 'false', `${onde}: só para ler`);
  await faixa.getByRole('button', { name: 'Copiar texto' }).click();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /E O QUE A LIA ESCREVIA\. MAIS/, `${onde}: o copiar leva o texto de agora`);
  await p.waitForTimeout(1500);
  assert.equal((await fetch(`${s.api}/roteiros/${nova}`, { headers: h(LIA) })).status, 410, `${onde}: o apagado não renasce`);

  // quem já tinha saído, sem rede, recebe o texto de volta onde estiver
  if (semRede) {
    const solto = `${id}-solto`;
    await semear(s.api, solto);
    await p.goto(`${s.url}#/r/${solto}`);
    await p.waitForFunction(() => /DEPOIS DA EXPORTAÇÃO/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 20000 });
    await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
    await p.waitForTimeout(1500);
    // o que a folha de antes devolveu ao sair
    for (const x of await p.locator('.desfazer-pilha .desfazer-fechar').all()) await x.click();
    await desligar();
    await escreverNaFala(p, ' ESCRITO ANTES DE SAIR.');
    await p.evaluate(() => (location.hash = '#/fila'));
    await p.locator('.corpo .texto').waitFor({ state: 'detached', timeout: 10000 });
    assert.equal((await fetch(`${s.api}/roteiros/${solto}`, { method: 'DELETE', headers: h(LIA) })).status, 200);
    rede = true;
    await ctx.setOffline(false);
    const caixinha = p.locator('.desfazer', { hasText: 'foi apagado antes de receber' });
    await caixinha.waitFor({ timeout: 30000 });
    await capturar(p, '07-texto-que-sobrou');
    await caixinha.getByRole('button', { name: 'Copiar texto' }).click();
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /ESCRITO ANTES DE SAIR/, `${onde}: a caixinha copia o que ela escreveu`);
    await caixinha.getByRole('button', { name: 'Fechar' }).click();
    await caixinha.waitFor({ state: 'detached', timeout: 5000 });
  } else {
    // quem só estava com a folha aberta não tem texto nenhum a receber
    const parado = `${id}-parado`;
    await semear(s.api, parado);
    await p.evaluate((x) => (location.hash = `#/r/${x}`), parado);
    await p.waitForFunction(() => /DEPOIS DA EXPORTAÇÃO/.test(document.querySelector('.corpo .texto')?.textContent ?? ''), null, { timeout: 20000 });
    await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
    for (const x of await p.locator('.desfazer-pilha .desfazer-fechar').all()) await x.click();
    assert.equal((await fetch(`${s.api}/roteiros/${parado}`, { method: 'DELETE', headers: h(LIA) })).status, 200);
    await faixa.waitFor({ timeout: 10000 });
    await p.evaluate(() => (location.hash = '#/fila'));
    await p.waitForTimeout(4000);
    assert.equal(await p.locator('.desfazer', { hasText: 'foi apagado antes de receber' }).count(), 0, `${onde}: sem caixinha para quem não escreveu`);
  }
  assert.deepEqual(erros, [], `${onde}: sem erro na página`);
  await ctx.close();
  console.log(`ok: ${onde}`);
}

(async () => {
  const s = await subir();
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(LIA) });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    if (!process.env.SO_ABERTA) for (const tema of temasDaRodada()) for (const celular of process.env.SO_CELULAR ? [true] : [false, true]) await naRevisao(navegador, s, { tema, celular });
    if (!process.env.SO_CELULAR) for (const semRede of [false, true]) await comATelaAberta(navegador, s, semRede);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
