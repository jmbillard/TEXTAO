// Ponta a ponta dos palpites e do Mandar (#460, D2a), rodado à parte do vitest: `PARTE=palpites npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com a Marina redatora num Teable
// falso. Ela cola um roteiro inventado na folha vazia: os TCs com a descrição viram edição, o TC com quem fala vira
// sonora, a caixa alta vira locução, todos com "?" na margem. A linha dos palpites abre a vaga dela embaixo da barra
// ("N trechos com o tipo em palpite"), também ao abrir o roteiro, o "Ver um por um" leva sempre o cursor ao primeiro, e o "Confirmar todos" fecha a vaga e
// confirma num passo só do desfazer. O Mandar para aprovar abre sempre o resumo: sem a claquete no título, "Falta para
// mandar", com os palpites (os tipos e a duração do "FECHAR COM 30''") e o "Confirmar todos"; com ela, "Pronto para
// mandar", e o Enter (no celular, o toque) manda.
//
// Com CAPTURAS=pasta (densidade 2): 1440 e 390 px, claro e escuro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=palpites npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { visual } = require('../variantes.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { MARINA, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=palpites npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const ROTEIRO = [
  '00:02 Cenas do porto de madrugada',
  'QUANDO O NAVIO ATRACA, A FISCALIZAÇÃO JÁ ESTÁ DE OLHO.',
  '13:13 Zoom no colete da fiscalização',
  '03:00 Clara Dias: Nosso banco de dados tem mais de mil registros.',
  '03:26 Beto off: O programa teve acesso a imagens inéditas!',
  'NO DOMINGO, NO PROGRAMA.',
].join('\n');

async function entrar(navegador, url, id, { tema = 'light', celular = false } = {}) {
  const aparelho = celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } };
  const ctx = await navegador.newContext({ ...aparelho, colorScheme: tema, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)');
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
/** Cola o texto no foco de agora (ou no corpo da página), como o Ctrl+V. */
const colar = (p, texto) =>
  p.evaluate((texto) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', texto);
    (document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body).dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
  }, texto);
/** O tipo de cada trecho na margem, com "?" no palpite. */
const tipos = (p) => p.locator('.tipo-na-margem').evaluateAll((bs) => bs.map((b) => `${b.dataset.tipo}${b.classList.contains('palpite') ? '?' : ''}`));
const emPalpite = async (p) => (await tipos(p)).filter((t) => t.endsWith('?') && t !== 'texto?').length;
/** O cursor no fim do último trecho (no celular, o último trecho fica atrás da barra do polegar). */
async function noFimDoTexto(p) {
  await p.evaluate(() => {
    const ultimo = document.querySelector('.texto-escrita > p:last-child');
    ultimo.closest('.texto-escrita').focus();
    const r = document.createRange();
    r.selectNodeContents(ultimo);
    r.collapse(false);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await p.waitForTimeout(80);
}
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 10000 });
const novo = (api, id) => fetch(`${api}/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': MARINA, 'content-type': 'application/json' }, body: JSON.stringify({ id, titulo: 'PORTO(FISCAL)6/12' }) });

async function rodada(navegador, s, { tema, sufixo, celular }) {
  const id = `palpites-${sufixo}`;
  assert.equal((await novo(s.api, id)).status, 201);
  const { ctx, p, erros } = await entrar(navegador, s.url, id, { tema, celular });

  // 1. colar: os palpites novos na margem, e a linha abre a vaga dela embaixo da barra
  await p.locator('.texto-escrita').click({ position: { x: 12, y: 12 } });
  await colar(p, ROTEIRO);
  await p.waitForFunction(() => document.querySelectorAll('.texto-escrita > p').length >= 6, null, { timeout: 10000 });
  assert.deepEqual(await tipos(p), ['edicao?', 'locucao?', 'edicao?', 'sonora?', 'sonora?', 'locucao?'], 'TC com descrição é edição; TC com quem fala é sonora');
  const linha = p.locator('.linha-dos-palpites');
  await linha.waitFor();
  assert.match(await linha.innerText(), /6 trechos com o tipo em palpite, com o "\?" na margem\.[\s\S]*Ver um por um[\s\S]*Confirmar todos/);
  const barra = await p.locator('.escrita-barra').boundingBox();
  const caixa = await linha.boundingBox();
  const folha = await p.locator('.folha-escrita').boundingBox();
  assert.ok(caixa.y >= barra.y + barra.height - 1 && caixa.y + caixa.height <= folha.y + 1, `a linha fica entre a barra e a folha (${JSON.stringify({ barra, caixa, folha })})`);
  await semUnha(p, 'a linha dos palpites');
  await semCheckVerde(p, 'a linha dos palpites');
  if (celular) await semRolagemDeLado(p, 'a linha dos palpites no celular');
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, `01-linha-dos-palpites-${sufixo}`);

  // 2. "Ver um por um" leva sempre ao primeiro trecho em palpite, de onde estiver o cursor
  const noPrimeiro = () => p.waitForFunction(() => document.querySelector('.tipo-na-margem.no-cursor') === document.querySelector('.tipo-na-margem'), null, { timeout: 3000 });
  await p.evaluate(() => scrollTo(0, 0));
  await linha.locator('.botao-texto', { hasText: 'Ver um por um' }).click();
  await noPrimeiro();
  await noFimDoTexto(p);
  await p.evaluate(() => scrollTo(0, 0));
  await linha.locator('.botao-texto', { hasText: 'Ver um por um' }).click();
  await noPrimeiro();

  // 2b. a linha aparece sempre que há 2 palpites ou mais, também ao abrir o roteiro (sem colar nada)
  await salvou(p);
  await p.reload();
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita');
  await linha.waitFor();
  assert.match(await linha.innerText(), /6 trechos com o tipo em palpite/);

  // 3. o Mandar abre sempre o resumo: sem a claquete, "Falta para mandar", com os palpites e o "Confirmar todos"
  await noFimDoTexto(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type("FECHAR COM 30''", { delay: 6 });
  await p.waitForFunction(() => [...document.querySelectorAll('.tipo-na-margem')].some((b) => b.dataset.tipo === 'producao'));
  assert.equal(await emPalpite(p), 7, `os seis colados e o "FECHAR COM" em palpite (${await tipos(p)}) ${JSON.stringify(await p.locator('.texto-escrita > p').allInnerTexts())}`);
  await p.fill('.folha-escrita-titulo', '');
  await p.keyboard.press('Escape');
  await salvou(p);
  await p.evaluate(() => scrollTo(0, 0));
  await p.locator(celular ? '.barra-do-polegar .polegar-enviar' : '.escrita-barra .escrita-mandar').click();
  const resumo = p.locator('.resumo-do-mandar');
  await resumo.waitFor();
  const texto = await resumo.innerText();
  assert.match(texto, /Falta para mandar\s*1 coisa/);
  assert.match(texto, /Claquete\s*—/i);
  assert.match(texto, /Duração\s*30''\s*\?/i);
  assert.match(texto, /Barra o mandar\s*Falta a claquete: escreva no título/i);
  assert.match(texto, /Palpites\s*7 tipos do trecho e a duração 30''/i);
  assert.ok(await resumo.locator('.resumo-do-mandar-mandar').isDisabled(), 'sem a claquete, o mandar fica apagado');
  const noResumo = await resumo.boundingBox();
  const vw = p.viewportSize().width;
  assert.ok(noResumo.x >= 11 && noResumo.x + noResumo.width <= vw - 11, `o resumo cabe na tela (${JSON.stringify(noResumo)})`);
  await semUnha(p, 'o resumo do Mandar');
  await semCheckVerde(p, 'o resumo do Mandar');
  if (celular) await semRolagemDeLado(p, 'o resumo do Mandar no celular');
  await capturar(p, `02-resumo-falta-${sufixo}`);

  // 4. o "Confirmar todos" do resumo confirma os tipos e a duração; a seção dos palpites fecha a vaga dela
  await resumo.locator('.resumo-do-mandar-palpites .botao', { hasText: 'Confirmar todos' }).click();
  await p.waitForSelector('.resumo-do-mandar-palpites', { state: 'detached' });
  assert.equal(await emPalpite(p), 0, 'nenhum tipo em palpite');
  await p.waitForFunction(() => !/\?/.test(document.querySelector('.resumo-do-mandar-vai')?.textContent ?? '?'), null, { timeout: 5000 });
  await linha.waitFor({ state: 'detached' });
  await resumo.locator('.resumo-do-mandar-pe .botao-texto', { hasText: 'Cancelar' }).click();
  await resumo.waitFor({ state: 'detached' });

  // 5. o "Confirmar todos" da linha: a vaga fecha antes, e o desfazer volta tudo num passo só
  await noFimDoTexto(p);
  await p.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await p.waitForFunction(() => document.querySelectorAll('.tipo-na-margem.palpite:not([data-tipo="texto"])').length >= 6, null, { timeout: 5000 }).catch(() => {});
  const voltaram = await emPalpite(p);
  assert.ok(voltaram >= 6, `o desfazer volta os palpites num passo só (${voltaram})`);
  await colar(p, ' ');
  await linha.waitFor();
  // os "?" contados na página no quadro em que a vaga começa a fechar (contar depois do clique, pelo Playwright, chegava
  // tarde com a máquina carregada: a confirmação vem 310 ms depois)
  await p.evaluate(() => {
    const vaga = document.querySelector('.linha-dos-palpites').closest('.vaga-y');
    const obs = new MutationObserver(() => {
      if (!vaga.classList.contains('saindo')) return;
      obs.disconnect();
      window.__palpitesAoFechar = [...document.querySelectorAll('.tipo-na-margem.palpite')].filter((b) => b.dataset.tipo !== 'texto').length;
    });
    obs.observe(vaga, { attributes: true, attributeFilter: ['class'] });
  });
  await linha.locator('.botao', { hasText: 'Confirmar todos' }).click();
  const fechouAntes = await p.evaluate(() => window.__palpitesAoFechar);
  assert.ok(fechouAntes > 0, `a vaga fecha antes de confirmar (${fechouAntes} "?" quando a vaga começou a fechar)`);
  await linha.waitFor({ state: 'detached' });
  await p.waitForFunction(() => ![...document.querySelectorAll('.tipo-na-margem.palpite')].some((b) => b.dataset.tipo !== 'texto'), null, { timeout: 5000 });
  await p.waitForFunction(() => [...document.querySelectorAll('.avisos .aviso')].some((a) => /tipos? confirmados?\./.test(a.textContent ?? '')), null, { timeout: 5000 });

  // 6. com a claquete e a praça, "Pronto para mandar" (#610: o que falta da claquete só avisa); o Enter manda
  await p.fill('.folha-escrita-titulo', 'PORTO(FISCAL)6/12');
  await p.keyboard.press('Escape');
  await salvou(p);
  const abrirOResumo = async () => {
    await p.evaluate(() => scrollTo(0, 0));
    await p.locator(celular ? '.barra-do-polegar .polegar-enviar' : '.escrita-barra .escrita-mandar').click();
    await resumo.waitFor();
  };
  // 6a. #645: o que parece arte e ficou sem sublinhar é uma linha do "Avisa, sem barrar"; o toque leva ao primeiro
  const pareceArte = resumo.locator('[data-linha="parece-arte"]');
  await abrirOResumo();
  assert.equal(await pareceArte.count(), 0, 'sem palpite de arte, a linha não aparece');
  await resumo.locator('.resumo-do-mandar-pe .botao-texto', { hasText: 'Cancelar' }).click();
  await resumo.waitFor({ state: 'detached' });
  await noFimDoTexto(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('((Encerra logo programa))', { delay: 6 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('((Bate cartela))', { delay: 6 });
  await p.waitForFunction(() => document.querySelectorAll('.texto-escrita .palpite-de-arte').length === 2, null, { timeout: 5000 });
  await salvou(p);
  await abrirOResumo();
  assert.equal((await pareceArte.innerText()).trim(), '2 trechos parecem arte e não estão sublinhados');
  assert.ok(await resumo.locator('.resumo-do-mandar-mandar').isEnabled(), 'o aviso não barra');
  if (celular) await semRolagemDeLado(p, 'o aviso do que parece arte no celular');
  await capturar(p, `04-parece-arte-${sufixo}`);
  await pareceArte.click();
  await resumo.waitFor({ state: 'detached' });
  await p.waitForFunction(() => {
    const el = [...document.querySelectorAll('.texto-escrita > p')].find((x) => /Encerra logo/.test(x.textContent));
    const r = el?.getBoundingClientRect();
    return !!r && r.top >= 0 && r.bottom <= innerHeight;
  }, null, { timeout: 5000 });
  if (!celular) {
    // o cursor já está no trecho: o Tab sublinha, e a conta do balão baixa
    await p.keyboard.press('Tab');
    await p.waitForFunction(() => document.querySelectorAll('.texto-escrita .palpite-de-arte').length === 1, null, { timeout: 5000 });
    await salvou(p);
    await abrirOResumo();
    assert.equal((await pareceArte.innerText()).trim(), '1 trecho parece arte e não está sublinhado');
    await resumo.locator('.resumo-do-mandar-pe .botao-texto', { hasText: 'Cancelar' }).click();
    await resumo.waitFor({ state: 'detached' });
  }
  await abrirOResumo();
  assert.match(await resumo.locator('.cfg-escolher-titulo').innerText(), /Pronto para mandar\s*(nada falta|\d+ avisos?)/);
  await p.waitForSelector('.resumo-do-mandar-mandar:not([disabled])');
  await capturar(p, `03-resumo-pronto-${sufixo}`);
  // no computador, o Enter; no celular (sem o atalho à vista), o toque
  if (celular) await resumo.locator('.resumo-do-mandar-mandar').tap();
  else await p.keyboard.press('Enter');
  await p.waitForSelector('.escrita-aprovacao[data-aprovacao="em-aprovacao"]', { timeout: 10000 });
  await resumo.waitFor({ state: 'detached' });
  // 7. #645: o Desfazer do Mandar para aprovar: o roteiro volta a ser escrito, e dá para mandar de novo
  const caixinha = p.locator('.desfazer-pilha .desfazer');
  await caixinha.waitFor();
  assert.match(await caixinha.innerText(), /foi para aprovação\.[\s\S]*Desfazer/);
  await capturar(p, `05-desfazer-o-mandar-${sufixo}`);
  await caixinha.locator('.desfazer-botao').click();
  await p.waitForSelector('.escrita-aprovacao', { state: 'detached', timeout: 10000 });
  await caixinha.waitFor({ state: 'detached' });
  await p.locator(celular ? '.barra-do-polegar .polegar-enviar' : '.escrita-barra .escrita-mandar').waitFor();
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  const rodadas = [
    { tema: 'light', sufixo: '1440-claro', celular: false },
    { tema: 'light', sufixo: '390-claro', celular: true },
    ...(visual()
      ? [
          { tema: 'dark', sufixo: '1440-escuro', celular: false },
          { tema: 'dark', sufixo: '390-escuro', celular: true },
        ]
      : []),
  ];
  try {
    for (const r of rodadas) {
      await rodada(navegador, s, r);
      console.log(`✔ ${r.sufixo}: a linha dos palpites depois de colar, o "Ver um por um", o "Confirmar todos" e o resumo do Mandar`);
    }
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
