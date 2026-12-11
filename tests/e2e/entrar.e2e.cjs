// Ponta a ponta do acesso pela rede local (#213), rodado à parte do vitest: `npm run e2e:entrar`.
//
// Sobe o servidor e o Vite como o e2e do tour, mas o navegador chega sem o Cloudflare Access (sem o cabeçalho), como
// quem abre o PROMeiro pelo IP. O administrador fictício define a senha pela Configuração (pelo Access, nos pedidos
// do teste). Confere: a tela de entrar (o elevador da espera com e-mail e senha), a senha errada com a mensagem que
// não diz se o e-mail existe, a certa abrindo o PROMeiro com o cookie HttpOnly, o Sair voltando à tela de entrar, e a
// seção da senha na Configuração › Sistema (#218). No claro e no escuro, no computador e no celular, sem "unha" e sem check
// verde.
//
// Com CAPTURAS=<pasta>, guarda as capturas. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:entrar
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { checksVerdes } = require('./coerencia.cjs');
const { temasDaRodada } = require('./variantes.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:entrar');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS;
const ADMIN = 'admin.ficticio@exemplo.com';
const SENHA = 'uma frase comprida de teste';

async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .map((el) => {
        const cs = getComputedStyle(el);
        const borda = parseFloat(cs.borderLeftWidth) >= 2 && cs.borderLeftStyle !== 'none' && parseFloat(cs.borderRightWidth) < parseFloat(cs.borderLeftWidth);
        const sombra = /inset\s+[1-9]\d*px\s+0/.test(cs.boxShadow) || /\b[1-9]\d*px 0px 0px 0px[^,]*inset/.test(cs.boxShadow);
        return borda || sombra ? `${el.tagName.toLowerCase()}.${el.className}` : null;
      })
      .filter(Boolean),
  );
  assert.deepEqual(unhas, [], `${onde}: sem "unha"`);
  assert.deepEqual(await checksVerdes(p), [], `${onde}: sem check verde`);
}
const capturar = async (p, nome) => CAPTURAS && p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });

async function naTelaDeEntrar(navegador, s, tema, celular) {
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13']; // eslint-disable-line no-unused-vars
  const ctx = await navegador.newContext({ ...(celular ? iphone : { viewport: { width: 1440, height: 900 } }), colorScheme: tema === 'escuro' ? 'dark' : 'light', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
  await p.goto(s.url);
  await p.locator('[data-espera="entrar"]').waitFor();
  await p.waitForTimeout(1200);
  assert.equal(await p.locator('#entrar-senha').getAttribute('type'), 'password');
  await semUnha(p, onde);
  await capturar(p, `entrar-${celular ? 'celular' : 'computador'}-${tema}`);

  // a senha errada: a mensagem não diz se o e-mail existe, e a senha some do campo
  await p.fill('#entrar-email', ADMIN);
  await p.fill('#entrar-senha', 'não é esta');
  await p.click('.espera-entrar .botao');
  const erro = p.locator('.espera-erro');
  await erro.waitFor();
  assert.match(await erro.innerText(), /não conferem/);
  assert.equal(await p.inputValue('#entrar-senha'), '');
  if (!celular) await capturar(p, `entrar-errada-${tema}`);

  // a certa: as portas abrem e o PROMeiro entra, com o cookie HttpOnly
  await p.fill('#entrar-senha', SENHA);
  await p.click('.espera-entrar .botao');
  await p.locator('[data-espera]').waitFor({ state: 'detached', timeout: 15000 });
  await p.locator('.perfil-botao, .perfil').first().waitFor({ timeout: 15000 });
  const cookie = (await ctx.cookies()).find((c) => c.name === 'promeiro_sessao');
  assert.ok(cookie?.httpOnly, 'o cookie da sessão é HttpOnly');
  assert.equal(cookie.sameSite, 'Strict');
  assert.equal(await p.evaluate(() => document.cookie.includes('promeiro_sessao')), false, 'o script não lê o cookie');

  // sair: a tela de entrar de novo
  if (!celular) {
    await p.locator('.perfil-botao').first().click();
    await p.getByRole('button', { name: 'Sair' }).click();
    await p.locator('[data-espera="entrar"]').waitFor({ timeout: 15000 });
    assert.equal((await ctx.cookies()).some((c) => c.name === 'promeiro_sessao' && c.value), false, 'sair apaga o cookie');
  }
  assert.deepEqual(erros, [], `${onde}: erros na página`);
  await ctx.close();
}

async function naConfiguracao(navegador, s, tema) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': ADMIN }, colorScheme: tema === 'escuro' ? 'dark' : 'light', ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/configuracao/sistema`);
  const secao = p.locator('.cfg-senha');
  await secao.waitFor({ timeout: 20000 });
  assert.equal(await secao.getAttribute('data-senha'), 'tem');
  await secao.getByRole('button', { name: 'Trocar a senha' }).click();
  await secao.locator('input').nth(1).fill('curta');
  assert.match(await secao.locator('.cfg-senha-dica').innerText(), /Faltam/);
  await secao.scrollIntoViewIfNeeded();
  await semUnha(p, `configuração, ${tema}`);
  if (CAPTURAS) await secao.screenshot({ path: join(CAPTURAS, `configuracao-senha-${tema}.png`) });
  await ctx.close();
}

async function principal() {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const s = await subir({ env: { CADASTRO_ADMINS: ADMIN }, semCabecalho: true });
  const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': ADMIN };
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h });
  const r = await fetch(`${s.api}/configuracao/senha`, { method: 'PUT', headers: h, body: JSON.stringify({ nova: SENHA }) });
  assert.equal(r.status, 200, 'o admin define a senha');
  const navegador = await chromium.launch();
  try {
    for (const tema of temasDaRodada()) {
      await naTelaDeEntrar(navegador, s, tema, false);
      await naTelaDeEntrar(navegador, s, tema, true);
      await naConfiguracao(navegador, s, tema);
    }
    console.log('ok: a tela de entrar da rede local (errada, certa, cookie HttpOnly, sair) e a senha na Configuração, no claro e no escuro, no computador e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

if (require.main === module)
  principal().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
