// Três peças que se cobriam no app (achadas na revisão das capturas do catálogo, #642) e a pílula cortada:
// - o balão da nota sem nota, para quem só lê: o × fica ao lado do texto;
// - o cartão Tempo da escrita, com o pino da arte junto do limite: o pino não cobre o rótulo da duração;
// - a lista do título da folha: a linha escolhida fica dentro da caixa;
// - a claquete da escrita: "classificação?" e "duração?" saem inteiros.
//
// NODE_PATH=$(npm root -g) npm run e2e:pecas-que-se-cobrem            o Clássico, claro e escuro, em 1440, 1280 e 390
// CAPTURAS=pasta …                                                    os cinco estilos, com as imagens (densidade 2)
// SO_CAPTURAR=1 …                                                     não confere (as imagens de antes do conserto)
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { ESTILOS } = require('./variantes.cjs');
// o servidor dos temas: já tem a designer com o cadastro, a redatora (que só lê o card) e as Produções
const { montar, LIA, RITA } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pecas-que-se-cobrem');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_CAPTURAR = !!process.env.SO_CAPTURAR;
const VOCAB = { programas: [{ nome: 'Novela do Vento', chaves: ['VENTO'], categoria: 'Novelas' }], redatores: [], editores: [], pauta: [] };
const COM_A_REGUA = 'roteiro-da-regua';
const VAZIO = 'roteiro-vazio';
const LARGURAS = [1440, 1280, 390];

const de = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });
const fala = (texto) => ({ type: 'text', text: texto });
const arte = (texto, id) => ({ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo: 'cartao', sugerido: false } }] });
/** A fala com o número de palavras que põe a arte seguinte no segundo 30, o limite da claquete (o ritmo da chamada). */
const PALAVRAS_ATE_A_ARTE = 148;
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [fala(`${Array.from({ length: PALAVRAS_ATE_A_ARTE }, (_, i) => ['NESTE', 'SÁBADO', 'A', 'FINAL'][i % 4]).join(' ')} `), arte('SELO DA FINAL', 'a1'), fala(' NA SUA TELA.')] },
  ],
};

async function semear(s) {
  const agora = new Date().toISOString();
  const grava = s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em, escrito) VALUES (?, ?, 'Rita Sousa', ?, ?, ?, ?, 'sendo-escrito')");
  grava.run(COM_A_REGUA, RITA, JSON.stringify({ titulo: 'VENTO 5/12', programa: 'Novela do Vento', praca: 'SP', duracaoAlvoSeg: 30, duracaoModo: 'fechar' }), JSON.stringify(DOC), agora, agora);
  assert.equal((await fetch(`${s.api}/roteiros-escritos`, { method: 'POST', headers: de(RITA), body: JSON.stringify({ id: VAZIO }) })).status, 201);
  // a Produção que a Lia está fazendo ganha uma alteração, sem nota
  const { id } = s.db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Cozinha de Vó%'").get();
  const r = await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: de(LIA), body: JSON.stringify({ producao: id, arte: 'trocar o selo', acao: 'incluir', alteracao: true }) });
  assert.equal(r.status, 200, `a alteração do card: ${await r.text()}`);
}

async function abrir(navegador, s, { email, estilo, modo, largura, hash }) {
  const celular = largura < 600;
  const preferencia = await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: de(email), body: JSON.stringify({ 'tema.estilo': estilo }) });
  assert.equal(preferencia.status, 200);
  const ctx = await navegador.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, ...(celular ? { isMobile: true, hasTouch: true } : {}), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  return { ctx, p, erros };
}

async function capturar(alvo, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await alvo.screenshot({ path: join(CAPTURAS, `${nome}.png`), animations: 'disabled' });
}

const confere = (o, rotulo) => {
  if (!SO_CAPTURAR) assert.ok(o, rotulo);
};

/** Os dois retângulos se cruzam (com meio pixel de folga)? */
const cruzam = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const caixaDoTexto = (e) => {
  const r = document.createRange();
  r.selectNodeContents(e);
  const { left, right, top, bottom } = r.getBoundingClientRect();
  return { left, right, top, bottom };
};
const caixa = (e) => {
  const { left, right, top, bottom } = e.getBoundingClientRect();
  return { left, right, top, bottom };
};

async function nota(navegador, s, v, nome) {
  // a redatora não escreve nota: ela chega ao card pela Pauta
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: '#/pauta' });
  const claquete = p.getByText(/Cozinha de Vó/).filter({ visible: true }).first();
  await claquete.waitFor({ timeout: 20000 }).catch(async (e) => { await p.screenshot({ path: '/tmp/claude-0/s/194392602019/scratchpad/rita.png' }); throw e; });
  await claquete.click();
  const botao = p.locator('.card-aberto .cu-nota').first();
  await botao.waitFor({ timeout: 15000 });
  await botao.click();
  const balao = p.locator('.card-aberto .nota-da-alteracao .balao-comentario');
  await balao.waitFor();
  await p.waitForTimeout(400);
  assert.equal(await balao.locator('textarea').count(), 0, 'quem só lê não escreve');
  const texto = await balao.locator('.nota-vazia').evaluate(caixaDoTexto);
  const fechar = await balao.locator('.balao-fechar').evaluate(caixa);
  await capturar(p.locator('.card-aberto .cu-sub-alteracoes').first(), `nota-${nome}`);
  confere(!cruzam(texto, fechar), `${nome}: o × em cima do "sem nota"`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** O cartão Tempo começa recolhido: abre. No celular ele não está na folha: devolve false. */
async function abrirOTempo(p) {
  await p.locator('.folha-escrita').waitFor({ timeout: 30000 });
  await p.waitForTimeout(900);
  const cartao = p.locator('.cartao-do-tempo >> visible=true').first();
  if (!(await cartao.count())) return false;
  const recolhido = cartao.locator('.prod-grupo-chev[aria-expanded="false"]');
  if (await recolhido.count()) await recolhido.click();
  await p.locator('.regua-alvo >> visible=true').first().waitFor({ timeout: 10000 });
  await p.waitForTimeout(500);
  return true;
}

async function regua(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${COM_A_REGUA}` });
  if (!(await abrirOTempo(p))) return void (await ctx.close());
  const r = p.locator('.regua-do-tempo >> visible=true').first();
  await r.scrollIntoViewIfNeeded();
  const [onde, limite] = await r.evaluate((e) => [parseFloat(e.querySelector('.regua-pino.arte').style.left), parseFloat(e.querySelector('.regua-alvo').style.left)]);
  assert.ok(Math.abs(onde - limite) < 4, `${nome}: o pino (${onde}%) junto do limite (${limite}%)`);
  const rotulo = await r.locator('.regua-alvo > span').evaluate(caixaDoTexto);
  const pinos = await r.locator('.regua-pino.arte').evaluateAll((l) => l.map((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; }));
  await capturar(r, `regua-${nome}`);
  confere(pinos.every((pino) => !cruzam(pino, rotulo)), `${nome}: o pino da arte em cima do rótulo da duração`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function listaEPilula(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${VAZIO}` });
  await p.locator('.folha-escrita-titulo').waitFor({ timeout: 30000 });
  await p.waitForTimeout(900);
  // a claquete começa recolhida: abre pela cabeça
  const cabeca = p.locator('.claquete-da-escrita .claquete-cabeca[aria-expanded="false"] >> visible=true');
  if (await cabeca.count()) await cabeca.click();
  const claquete = p.locator('.claquete-da-escrita >> visible=true').first();
  await claquete.locator('.claquete-classificacao').waitFor({ timeout: 10000 });
  await p.waitForTimeout(500);
  const cortadas = await claquete.locator('.escolha-no-balao-valor').evaluateAll((l) => l.filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth).map((e) => e.textContent));
  await capturar(p.locator('.claquete-da-escrita').first(), `claquete-${nome}`);
  confere(!cortadas.length, `${nome}: cortado na claquete: ${cortadas.join(', ')}`);
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('vent', { delay: 30 });
  const lista = p.locator('.lista-da-claquete');
  await lista.waitFor();
  await p.waitForTimeout(400);
  const fora = await lista.evaluate((l) => {
    const c = l.getBoundingClientRect();
    return [...l.querySelectorAll('li[role="option"]')].map((li) => li.getBoundingClientRect()).filter((r) => r.left < c.left - 0.5 || r.right > c.right + 0.5).length;
  });
  await capturar(lista, `lista-${nome}`);
  confere(fora === 0, `${nome}: ${fora} linha(s) da lista fora da caixa`);
  await p.keyboard.press('Escape');
  await p.fill('.folha-escrita-titulo', '');
  assert.deepEqual(erros, []);
  await ctx.close();
}

(async () => {
  const s = await montar();
  await semear(s);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const falhas = [];
    for (const estilo of CAPTURAS ? ESTILOS : ['classico'])
      for (const modo of ['claro', 'escuro'])
        for (const largura of LARGURAS) {
          const v = { estilo, modo, largura };
          const nome = `${largura}-${estilo}-${modo}`;
          for (const caso of [nota, regua, listaEPilula]) {
            try {
              await caso(navegador, s, v, nome);
            } catch (e) {
              falhas.push(e.message.split('\n')[0]);
            }
          }
          console.log(`… ${nome}`);
        }
    assert.deepEqual(falhas, []);
    console.log('✔ o × ao lado de "sem nota", o rótulo da duração livre do pino, a lista dentro da caixa e as pílulas da claquete inteiras');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
