// A faixa do roteiro de outra pessoa (#467), rodada à parte do vitest: `npm run e2e:faixa-de-leitura`.
//
// A Carla só lê um roteiro da Lia. A faixa "Roteiro de <nome>" mostra o nome da Lia como o cadastro o guarda (a
// Lia entrou no PROMeiro; o roteiro leva um nome de login velho), tem o mesmo raio nos quatro cantos, respiro dos
// seletores acima, e nada vaza, no computador e no celular, no claro e no escuro. Sem as dicas de marcar e sem o "para
// revisar" da fila, que são de quem revisa (B-S6).
//
// Com CAPTURAS=<pasta>, guarda as capturas. NODE_PATH=$(npm root -g) npm run e2e:faixa-de-leitura
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { semear, abrir } = require('./cadeado.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const { assentou } = require('./chegar.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:faixa-de-leitura');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const CARLA = 'carla.lima@exemplo.com';

async function conferir(navegador, s, id, rotulo, opcoes) {
  const { ctx, p, erros } = await abrir(navegador, s.url, CARLA, id, opcoes);
  const faixa = p.locator('.faixa-leitura');
  await faixa.waitFor();
  const nome = await faixa.locator('strong').textContent();
  assert.notEqual(nome, 'Apelido Antigo do Login', `${rotulo}: o nome do login velho não aparece`);
  assert.ok(nome && nome.length > 2, `${rotulo}: tem o nome do cadastro (${nome})`);
  const m = await faixa.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const acima = el.previousElementSibling?.getBoundingClientRect();
    return { raios: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius], folga: acima ? r.top - acima.bottom : null, vaza: el.scrollWidth > el.clientWidth + 1 || r.right > innerWidth + 1 };
  });
  assert.equal(new Set(m.raios).size, 1, `${rotulo}: o mesmo raio nos quatro cantos (${m.raios})`);
  assert.ok(parseFloat(m.raios[0]) >= 12, `${rotulo}: o raio da nossa linguagem`);
  assert.ok(m.folga === null || m.folga >= 8, `${rotulo}: respiro dos seletores (${m.folga})`);
  assert.equal(m.vaza, false, `${rotulo}: nada vaza`);
  // B-S6 (auditoria de 22/12/2026): quem só lê não vê as dicas de marcar nem o "para revisar" com as setas da fila
  // o "para revisar" viria com a lista da fila: confere depois que ela chega à tela
  const lista = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/roteiros');
  await p.reload();
  await (await lista).finished();
  await faixa.waitFor();
  await assentou(p);
  assert.doesNotMatch(await p.locator('.folha-fim').innerText(), /marca como arte|é locução/, `${rotulo}: sem as dicas de marcar`);
  assert.equal(await p.locator('.nav-folha').count(), 0, `${rotulo}: sem o "para revisar" de quem revisa`);
  if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `faixa-${rotulo}.png`) });
  assert.deepEqual(erros, [], `${rotulo}: erros na página`);
  await ctx.close();
  return nome;
}

async function principal() {
  const s = await subir({ env: { ACESSO: 'privado' } });
  const navegador = await chromium.launch();
  try {
    if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
    const id = 'faixa-de-leitura';
    await semear(s.api, id);
    // um outro roteiro na fila: para quem revisa, haveria o "+1 para revisar"
    await semear(s.api, 'faixa-de-leitura-outro');
    const h = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });
    // sem o que pedir revisão, ele não entra na fila de ninguém
    const outro = await (await fetch(`${s.api}/roteiros/faixa-de-leitura-outro`, { headers: h(LIA) })).json();
    const doOutro = outro.roteiro ?? outro;
    const pede = await fetch(`${s.api}/roteiros/faixa-de-leitura-outro`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro: { ...doOutro, meta: { ...doOutro.meta, naProducao: true } }, nArtes: 2 }) });
    assert.ok(pede.ok, `o outro pede revisão: ${pede.status}`);
    // o roteiro leva o nome do login de quando foi criado; a Lia entrou depois, com o nome do cadastro
    const lido = await (await fetch(`${s.api}/roteiros/${id}`, { headers: h(LIA) })).json();
    const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro: { ...(lido.roteiro ?? lido), criadoPor: { nome: 'Apelido Antigo do Login', email: LIA } }, nArtes: 2 }) });
    assert.ok(r.ok, `regravar: ${r.status}`);
    await fetch(`${s.api}/eu`, { headers: h(LIA) });
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13']; // eslint-disable-line no-unused-vars
    const nomes = [];
    for (const tema of temasDaRodada()) {
      nomes.push(await conferir(navegador, s, id, `computador-${tema}`, { colorScheme: tema === 'escuro' ? 'dark' : 'light' }));
      nomes.push(await conferir(navegador, s, id, `celular-${tema}`, { ...iphone, colorScheme: tema === 'escuro' ? 'dark' : 'light' }));
    }
    console.log(`ok: a faixa de leitura (nome do cadastro: ${nomes[0]}; raio nos quatro cantos; respiro), no computador e no celular, claro e escuro`);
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
