// Ponta a ponta da aprovação do roteiro (#425), rodado à parte do vitest: `npm run e2e:aprovacao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com os
// Cadastros sobre um Teable falso. A Marina (redatora, a autora) e a Bia (a coordenação, que escreve junto) estão na
// mesma página do roteiro; a Bia manda para aprovação ("Mandar para aprovar", no lugar do Enviar) e as duas veem a faixa
// "Em aprovação". A Lia (administradora, com "aprovar roteiro") acha o roteiro no Para aprovar do Hoje ("primeira ida"),
// comenta um trecho e reprova com um motivo. A Marina vê o roteiro no Voltou para você do Hoje, com a marca "Para
// corrigir", o motivo e quem pediu; corrige e manda de novo; a Lia vê "voltou corrigido" e aprova. No fim, a visão por
// estado dos Roteiros. Claro e escuro, computador e celular, sem "unha" e sem ✓ verde.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:aprovacao
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
let devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:aprovacao');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const BIA = 'bia.prado@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'aprovacao-e2e-1';

const ENV_CADASTROS = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi' };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
}

async function abrir(navegador, url, caminho, email, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 820 }, colorScheme: 'light', ...opcoes, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${caminho}`);
  return { ctx, p, erros };
}
const liberada = (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
const faixa = (p) => p.locator('.escrita-aprovacao');
async function esperarFaixa(p, estado) {
  await p.waitForSelector(`.escrita-aprovacao[data-aprovacao="${estado}"]`, { timeout: 10000 });
}
/** Seleciona o trecho no texto, como a pessoa faria com o mouse (o mesmo do e2e dos comentários). */
async function selecionar(p, trecho) {
  await p.evaluate((t) => {
    const raiz = document.querySelector('.texto-escrita');
    const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const i = n.data.indexOf(t);
      if (i < 0 || n.parentElement.closest('.collaboration-cursor__caret')) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      return;
    }
    throw new Error(`não achei "${t}" no texto`);
  }, trecho);
  await p.waitForTimeout(80);
}
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('body *')].filter((e) => {
      if (e.closest('.collaboration-cursor__caret')) return false;
      const c = getComputedStyle(e);
      const borda = parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor;
      const sombra = /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
      return borda || sombra;
    }).map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
}
async function semCheckVerde(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de ✓ verde`);
}
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
const capturar = async (p, nome, opcoes = {}) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes });
};
/** O item do roteiro num bloco do Hoje. */
const itemNoHoje = (p, bloco) => p.locator(`.hoje-bloco[data-bloco="${bloco}"] .hoje-roteiro[data-roteiro="${ID}"]`);

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(LIA)('/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: BIA }) })).status, 200);
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Brasa na Panela · sábado' }) })).status, 201);

  const navegador = await chromium.launch();
  try {
    // 1. as duas redatoras na mesma página: a Marina escreve, a Bia chega
    const marina = await abrir(navegador, s.url, `#/roteiros/${ID}`, MARINA);
    await liberada(marina.p);
    await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await marina.p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 10 });
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('OITO CHURRASQUEIROS, UM SÓ TÍTULO.', { delay: 10 });
    await salvou(marina.p);
    // sendo escrito: nada de faixa; o botão da ponta é o Mandar para aprovar (o Enviar volta depois de aprovado)
    assert.equal(await faixa(marina.p).count(), 0);
    assert.equal(await marina.p.locator('.escrita-barra .escrita-mandar').innerText(), 'Mandar para aprovar');
    assert.equal(await marina.p.locator('.escrita-barra .escrita-enviar:not(.escrita-mandar)').count(), 0);
    const bia = await abrir(navegador, s.url, `#/roteiros/${ID}`, BIA);
    await liberada(bia.p);
    await marina.p.waitForSelector('.escrita-presentes :text("Bia")', { timeout: 10000 }).catch(() => {});
    await capturar(marina.p, '01-sendo-escrito-computador-claro');
    console.log('ok: as duas redatoras na página, com o Mandar para aprovar no lugar do Enviar');

    // 2. a Bia (outra redatora, não a autora) manda; as duas veem "Em aprovação" na hora
    await bia.p.waitForSelector('.escrita-mandar:not([disabled])');
    await bia.p.click('.escrita-mandar');
    await esperarFaixa(bia.p, 'em-aprovacao');
    await esperarFaixa(marina.p, 'em-aprovacao');
    assert.match(await faixa(marina.p).innerText(), /Em aprovação[\s\S]*Bia[\s\S]*mandou[\s\S]*primeira ida/);
    assert.equal(await marina.p.locator('.escrita-mandar').count(), 0, 'em aprovação, ninguém manda de novo');
    assert.equal(await faixa(marina.p).locator('.escrita-aprovar').count(), 0, 'a redatora não aprova');
    await semUnha(marina.p, 'a faixa em aprovação');
    await semCheckVerde(marina.p, 'a faixa em aprovação');
    await capturar(marina.p, '02-em-aprovacao-computador-claro');
    await bia.ctx.close();
    console.log('ok: a outra redatora manda, e a faixa "Em aprovação" chega às duas');

    // 3. a Lia acha o roteiro no Para aprovar do Hoje, comenta um trecho e reprova com o motivo
    const lia = await abrir(navegador, s.url, '#/', LIA, { colorScheme: 'dark' });
    await lia.p.waitForSelector('.hoje-bloco[data-bloco="aprovar"]');
    await itemNoHoje(lia.p, 'aprovar').waitFor();
    assert.match(await itemNoHoje(lia.p, 'aprovar').innerText(), /Brasa na Panela[\s\S]*Em aprovação[\s\S]*Bia Prado mandou[\s\S]*primeira ida/);
    // a mesma bolinha laranja no caminho dos Roteiros
    await lia.p.waitForSelector('.topo-roteiros .caminho-aviso');
    await semUnha(lia.p, 'o Para aprovar');
    await semCheckVerde(lia.p, 'o Para aprovar');
    await capturar(lia.p, '03-hoje-para-aprovar-computador-escuro');
    await itemNoHoje(lia.p, 'aprovar').click();
    await liberada(lia.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    await selecionar(lia.p, 'UM SÓ TÍTULO');
    await lia.p.keyboard.press('Control+Alt+KeyM');
    await lia.p.waitForSelector('.balao-comentario.escrevendo textarea');
    await lia.p.keyboard.type('Repete o título da arte 2.', { delay: 8 });
    await lia.p.keyboard.press('Enter');
    await lia.p.waitForSelector('.balao-comentario[data-fio]');
    await capturar(lia.p, '04-faixa-aprovador-computador-escuro');
    await lia.p.click('.escrita-reprovar');
    await lia.p.waitForSelector('.escrita-balao-reprovar textarea');
    assert.match(await lia.p.locator('.escrita-balao-reprovar').innerText(), /1 comentário aberto no texto vai junto|1 comentário aberto no texto vão junto/);
    await lia.p.fill('.escrita-balao-reprovar textarea', 'Falta dizer o horário no fim.');
    await semUnha(lia.p, 'o balão do Reprovar');
    await capturar(lia.p, '05-reprovar-computador-escuro');
    await lia.p.click('.escrita-reprovar-confirmar');
    await esperarFaixa(lia.p, 'para-corrigir');
    assert.match(await faixa(lia.p).innerText(), /Para corrigir[\s\S]*Lia[\s\S]*Falta dizer o horário no fim\./);
    console.log('ok: o aprovador acha no Hoje, comenta o trecho e reprova com o motivo');

    // 4. a Marina: a faixa muda na hora; no Hoje, o Voltou para você com a marca "Para corrigir"
    await esperarFaixa(marina.p, 'para-corrigir');
    await marina.p.goto(`${s.url}#/`);
    await itemNoHoje(marina.p, 'voltou').waitFor({ timeout: 10000 });
    const voltou = await itemNoHoje(marina.p, 'voltou').innerText();
    assert.match(voltou, /Para corrigir/);
    assert.match(voltou, /Lia Moraes pediu para corrigir[\s\S]*Falta dizer o horário no fim\./);
    assert.equal(await itemNoHoje(marina.p, 'escrevendo').count(), 0, 'o reprovado sai do Escrevendo');
    await marina.p.waitForSelector('.topo-roteiros .caminho-aviso');
    await semUnha(marina.p, 'o Voltou para você');
    await semCheckVerde(marina.p, 'o Voltou para você');
    await capturar(marina.p, '06-hoje-voltou-para-corrigir-computador-claro');
    await marina.p.emulateMedia({ colorScheme: 'dark' });
    await capturar(marina.p, '06-hoje-voltou-para-corrigir-computador-escuro');
    await marina.p.emulateMedia({ colorScheme: 'light' });
    console.log('ok: o reprovado volta para o redator, no Voltou para você, "Para corrigir"');

    // 5. a Marina corrige e manda de novo (a volta)
    await itemNoHoje(marina.p, 'voltou').click();
    await liberada(marina.p);
    await esperarFaixa(marina.p, 'para-corrigir');
    await marina.p.locator('.texto-escrita > p').last().click();
    await marina.p.keyboard.press('End');
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('SÁBADO, 22H.', { delay: 10 });
    await salvou(marina.p);
    await marina.p.waitForSelector('.escrita-mandar:not([disabled])');
    await marina.p.click('.escrita-mandar');
    await esperarFaixa(marina.p, 'em-aprovacao');
    assert.match(await faixa(marina.p).innerText(), /voltou corrigido/);
    console.log('ok: corrigido, volta para aprovação');

    // 6. a Lia vê a volta e aprova: a Produção nasce e o roteiro vai sozinho para a fila (#426)
    await esperarFaixa(lia.p, 'em-aprovacao');
    assert.match(await faixa(lia.p).innerText(), /voltou corrigido/);
    await lia.p.click('.escrita-aprovar');
    await esperarFaixa(lia.p, 'aprovado');
    await esperarFaixa(marina.p, 'aprovado');
    assert.match(await faixa(marina.p).innerText(), /Aprovado[\s\S]*por Lia Moraes/);
    // #426: aprovado, foi sozinho para a fila: a folha diz "enviado", e não há o Enviar
    await marina.p.waitForFunction(() => /enviado/.test(document.querySelector('.folha-escrita-sobre')?.textContent ?? ''), null, { timeout: 10000 });
    assert.equal(await marina.p.locator('.escrita-barra .escrita-enviar').count(), 0, 'sem o Enviar');
    await semCheckVerde(marina.p, 'a faixa aprovada');
    await semUnha(marina.p, 'a faixa aprovada');
    await capturar(marina.p, '07-aprovado-computador-claro');
    assert.deepEqual(marina.erros, []);
    assert.deepEqual(lia.erros, []);
    console.log('ok: o aprovador aprova; a faixa diz "Aprovado" às duas');

    // 7. nos Roteiros, a visão por estado (com a lupa do topo)
    await lia.p.goto(`${s.url}#/roteiros`);
    await lia.p.waitForSelector('.meus-roteiros');
    // a aba Todos (os roteiros de todos, para quem os vê) e a visão por estado
    await lia.p.click('.abas-roteiros .aba-todos');
    await lia.p.click('.exibir [data-exibir="estado"]');
    await lia.p.waitForSelector('.faixa-ciclo');
    assert.match(await lia.p.locator('.faixa-ciclo').innerText(), /Em aprovação[\s\S]*Para corrigir[\s\S]*Aprovado/);
    assert.doesNotMatch(await lia.p.locator('.faixa-ciclo').innerText(), /em breve/);
    await semRolagemDeLado(lia.p, 'os Roteiros por estado');
    await capturar(lia.p, '08-roteiros-por-estado-computador-escuro');
    await lia.ctx.close();
    await marina.ctx.close();

    // 8. no celular, no escuro: a faixa do aprovador e o Para aprovar
    await como(MARINA)(`/roteiros-escritos/${ID}/aprovacao`).then((r) => r.json());
    const id2 = 'aprovacao-e2e-2';
    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: id2, titulo: 'Festival de Exemplo · domingo' }) })).status, 201);
    // a Marina escreve na folha (a sala guarda o texto) e manda
    const escreve2 = await abrir(navegador, s.url, `#/roteiros/${id2}`, MARINA);
    await liberada(escreve2.p);
    await escreve2.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await escreve2.p.keyboard.type('DOMINGO, O FESTIVAL ABRE AS PORTAS.', { delay: 8 });
    await salvou(escreve2.p);
    await escreve2.ctx.close();
    assert.equal((await como(MARINA)(`/roteiros-escritos/${id2}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) })).status, 200);
    for (const tema of ['dark', 'light']) {
      const cel = await abrir(navegador, s.url, '#/', LIA, { ...devices['iPhone 13'], colorScheme: tema });
      await cel.p.waitForSelector(`.hoje-bloco[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${id2}"]`);
      await semRolagemDeLado(cel.p, `o Para aprovar no celular (${tema})`);
      await capturar(cel.p, `09-hoje-para-aprovar-celular-${tema === 'dark' ? 'escuro' : 'claro'}`);
      await cel.p.locator(`.hoje-bloco[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${id2}"]`).click();
      await liberada(cel.p);
      await esperarFaixa(cel.p, 'em-aprovacao');
      await semRolagemDeLado(cel.p, `a faixa no celular (${tema})`);
      await semUnha(cel.p, `a faixa no celular (${tema})`);
      await capturar(cel.p, `10-faixa-aprovador-celular-${tema === 'dark' ? 'escuro' : 'claro'}`);
      assert.deepEqual(cel.erros, []);
      await cel.ctx.close();
    }
    const celM = await abrir(navegador, s.url, `#/roteiros/${ID}`, MARINA, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await liberada(celM.p);
    await esperarFaixa(celM.p, 'aprovado');
    await semRolagemDeLado(celM.p, 'a faixa aprovada no celular');
    await capturar(celM.p, '11-aprovado-celular-escuro');
    // o Voltou para você no celular, no escuro: um terceiro roteiro reprovado
    const id3 = 'aprovacao-e2e-3';
    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: id3, titulo: 'Programa Fictício · sexta' }) })).status, 201);
    await celM.p.goto(`${s.url}#/roteiros/${id3}`);
    await liberada(celM.p);
    await celM.p.locator('.texto-escrita').click();
    await celM.p.keyboard.type('SEXTA, O PROGRAMA VOLTA.', { delay: 8 });
    await salvou(celM.p);
    assert.equal((await como(MARINA)(`/roteiros-escritos/${id3}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) })).status, 200);
    assert.equal((await como(LIA)(`/roteiros-escritos/${id3}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'reprovar', motivo: 'Trocar o dia da reprise.' }) })).status, 200);
    await esperarFaixa(celM.p, 'para-corrigir');
    await semRolagemDeLado(celM.p, 'a faixa para corrigir no celular');
    await capturar(celM.p, '12-para-corrigir-celular-escuro');
    await celM.p.goto(`${s.url}#/`);
    await celM.p.locator(`.hoje-bloco[data-bloco="voltou"] .hoje-roteiro[data-roteiro="${id3}"]`).waitFor({ timeout: 10000 });
    await semRolagemDeLado(celM.p, 'o Voltou para você no celular');
    await capturar(celM.p, '13-hoje-voltou-celular-escuro');
    await celM.ctx.close();
    console.log('ok: no celular, o Para aprovar e a faixa cabem sem rolar de lado');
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
