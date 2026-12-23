// Ponta a ponta da Fila que não carregou (#624, A-F2), rodado à parte do vitest:
// NODE_PATH=$(npm root -g) PARTE=leitura-que-falhou node tests/e2e/fila.e2e.cjs
//
// Com a lista de roteiros respondendo erro, a Fila não é a Fila vazia: no lugar do convite de mandar roteiros, a
// `FalhaDaLeitura` ("Não deu para ler a Fila." e o "Tentar de novo"). Subir roteiro não depende da leitura: a área de
// soltar compacta, com o "Escolher arquivos", continua (#638). Tentar de novo com o servidor de volta traz a
// Fila. Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios, nada sai para a rede).
process.env.TZ = 'America/Sao_Paulo';
const assert = require('node:assert/strict');
const { subir, contexto } = require('../tour.e2e.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=leitura-que-falhou node tests/e2e/fila.e2e.cjs');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const ROTEIROS = (u) => u.pathname === '/api/roteiros';

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  try {
    // a Lia já fez o tour: com ele aberto, o clique fora do alvo dele não chega à tela
    await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 } });
    await ctx.route((u) => u.pathname === '/api/eu/tour', (x) => x.fulfill({ json: { ok: true } }));
    let falhar = true;
    await ctx.route(ROTEIROS, (x) => (falhar ? x.fulfill({ status: 500, json: { erro: 'Falha fictícia do servidor.' } }) : x.continue()));
    await p.goto(`${amb.url}#/designer`);
    const falha = p.locator('.falha-da-leitura');
    await falha.waitFor({ timeout: 20000 });
    assert.match(await falha.innerText(), /Não deu para ler a Fila\.\s+Tentar de novo/);
    assert.equal(await p.locator('.fila-vazia').count(), 0, 'sem o convite da Fila vazia');
    // #638: a área de soltar fica, com o "Escolher arquivos"
    assert.equal(await p.locator('.convite-compacto').count(), 1, 'a área de soltar continua');
    assert.ok(await p.locator('.convite-compacto').getByRole('button', { name: /Escolher arquivos/ }).isVisible(), 'o "Escolher arquivos" à mostra');
    console.log('ok: a Fila que não carregou diz que não leu, com o "Tentar de novo" e a área de soltar, sem o convite da Fila vazia');

    falhar = false;
    await falha.getByRole('button', { name: 'Tentar de novo' }).click();
    await falha.waitFor({ state: 'detached', timeout: 20000 });
    await p.locator('.fila-vazia, .lista .convite-compacto').first().waitFor({ timeout: 20000 });
    assert.equal(await falha.count(), 0, 'a falha sai depois da leitura');
    console.log('ok: o "Tentar de novo" lê a Fila');
    assert.deepEqual(erros.filter((e) => !/500/.test(e)), [], 'nenhum erro na página');
    await ctx.close();
  } finally {
    await navegador.close();
    await amb.descer();
  }
}

module.exports = { rodar: principal };
