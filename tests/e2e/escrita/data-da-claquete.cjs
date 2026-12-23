// Ponta a ponta da exibição escrita na linha da claquete (#615), rodado à parte do vitest: `PARTE=data-da-claquete npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com a Marina redatora num Teable
// falso. Em Roteiros, o Novo roteiro abre a etapa da claquete; na linha, `30s BRASA <dia/mês daqui a nove dias> RJ L`.
// Depois do Seguir: a claquete da folha mostra a exibição, e a lista dos Roteiros põe o roteiro no dia dele, não em
// "Sem data". Um roteiro sem data na linha continua em "Sem data", com o subtítulo que não fala de arquivo.
//
// Com CAPTURAS=pasta (densidade 2): a folha e a lista, no claro e no escuro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=data-da-claquete npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { MARINA, subirEscrita } = require('./comum.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=data-da-claquete npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [{ nome: 'Brasa na Panela', chaves: ['BRASA'], categoria: 'Programas' }], redatores: [], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

/** O dia em Brasília, daqui a n dias: [AAAA-MM-DD, D/M como se escreve na linha, DD/MM como a folha mostra]. */
function dia(n) {
  const iso = new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [, m, d] = iso.split('-');
  return [iso, `${Number(d)}/${Number(m)}`, `${d}/${m}`];
}
const [DIA_ISO, DIA_DM, DIA_NA_FOLHA] = dia(9);
const [OUTRO_ISO, OUTRO_DM, OUTRO_NA_FOLHA] = dia(10);

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** O Novo roteiro, com a linha escrita; devolve com a folha aberta. */
async function comecar(p, linha) {
  await p.click('.novo-roteiro');
  await p.waitForSelector('.etapa-linha-campo');
  await p.fill('.etapa-linha-campo', linha);
  await p.getByRole('button', { name: 'Seguir para a decupagem' }).click();
  await p.waitForSelector('.folha-escrita');
  await p.waitForSelector('[data-dock-workspace="escrita"], .dock-faixa');
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  await p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 8 });
  await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
}

async function rodada(navegador, s, tema) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: tema, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  try {
    await p.goto(`${s.url}#/redator`);
    await p.waitForSelector('.roteiros-escritos');

    // com a exibição na linha
    await comecar(p, `30s BRASA ${DIA_DM} RJ L`);
    const idComData = decodeURIComponent(/#\/roteiros\/([\w-]+)/.exec(p.url())[1]);
    const resumo = await p.locator('.claquete-da-escrita').innerText();
    await capturar(p, `01-folha-com-a-exibicao-${tema}`);

    // sem data na linha
    await p.goBack().catch(() => {});
    await p.goto(`${s.url}#/redator`);
    await p.waitForSelector('.roteiros-escritos');
    await comecar(p, '30s BRASA RJ L');
    await p.goto(`${s.url}#/redator`);
    await p.waitForSelector('.roteiros-escritos');
    await p.waitForTimeout(600);
    await capturar(p, `02-lista-dos-roteiros-${tema}`);

    // cada grupo da lista: o rótulo (dia e subtítulo) e as claquetes dentro dele
    const grupos = await p.locator('.roteiros-escritos section.dia').evaluateAll((els) => els.map((e) => ({ rotulo: e.getAttribute('aria-label') ?? '', claquetes: [...e.querySelectorAll('.ficha-claquete')].map((c) => c.textContent.trim()) })));
    const doRoteiro = (claquete) => grupos.find((g) => g.claquetes.some((c) => c.startsWith(claquete)));
    const comData = doRoteiro(`BRASA ${DIA_DM}`);
    const semData = grupos.find((g) => /^Sem data/.test(g.rotulo));
    assert.ok(resumo.includes(DIA_NA_FOLHA), `a claquete da folha mostra a exibição (${DIA_NA_FOLHA}): ${resumo}`);
    assert.ok(comData, `o roteiro com a data está na lista: ${JSON.stringify(grupos)}`);
    assert.doesNotMatch(comData.rotulo, /Sem data/, `o roteiro com a data fora do "Sem data": ${comData.rotulo}`);
    assert.match(comData.rotulo, new RegExp(`^[^,]+, ${DIA_DM.split('/')[0]} de `), `no dia dele: ${comData.rotulo}`);
    assert.ok(semData, `o roteiro sem data fica em "Sem data": ${JSON.stringify(grupos)}`);
    assert.match(semData.rotulo, /ainda sem a data de exibição/);
    assert.doesNotMatch(semData.rotulo, /arquivo/, 'o roteiro escrito no PROMeiro não fala de arquivo');
    const { roteiros } = await fetch(`${s.api}/roteiros-escritos`, { headers: { 'cf-access-authenticated-user-email': MARINA } }).then((r) => r.json());
    assert.equal(roteiros.find((r) => r.id === idComData)?.meta.dataExibicao, DIA_ISO, 'a meta do roteiro tem a exibição da linha');

    // #620: trocar o dia no título muda a exibição da meta, a claquete da folha e o dia na lista; tirar a data do título
    // não apaga a exibição
    await p.goto(`${s.url}#/roteiros/${encodeURIComponent(idComData)}`);
    await p.waitForSelector('.folha-escrita');
    await p.waitForSelector('.claquete-da-escrita');
    const campo = p.locator('textarea').first();
    await campo.click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type(`BRASA ${OUTRO_DM}`, { delay: 15 });
    await p.keyboard.press('Escape');
    await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
    await p.waitForFunction((dm) => document.querySelector('.claquete-da-escrita')?.textContent?.includes(dm), OUTRO_NA_FOLHA);
    const lerMeta = async () => (await fetch(`${s.api}/roteiros-escritos`, { headers: { 'cf-access-authenticated-user-email': MARINA } }).then((r) => r.json())).roteiros.find((r) => r.id === idComData)?.meta;
    await p.waitForTimeout(1500);
    assert.equal((await lerMeta()).dataExibicao, OUTRO_ISO, 'o dia trocado no título chegou à meta');
    await p.goto(`${s.url}#/redator`);
    await p.waitForSelector('.roteiros-escritos');
    await p.waitForTimeout(600);
    const grupos2 = await p.locator('.roteiros-escritos section.dia').evaluateAll((els) => els.map((e) => ({ rotulo: e.getAttribute('aria-label') ?? '', claquetes: [...e.querySelectorAll('.ficha-claquete')].map((c) => c.textContent.trim()) })));
    const novo = grupos2.find((g) => g.claquetes.some((c) => c.startsWith(`BRASA ${OUTRO_DM}`)));
    assert.ok(novo, `o roteiro está no dia novo: ${JSON.stringify(grupos2)}`);
    assert.match(novo.rotulo, new RegExp(`^[^,]+, ${OUTRO_DM.split('/')[0]} de `), `no dia novo: ${novo.rotulo}`);
    // tirar a data do título
    await p.goto(`${s.url}#/roteiros/${encodeURIComponent(idComData)}`);
    await p.waitForSelector('.claquete-da-escrita');
    await p.locator('textarea').first().click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type('BRASA', { delay: 15 });
    await p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
    await p.waitForTimeout(1500);
    assert.equal((await lerMeta()).dataExibicao, OUTRO_ISO, 'tirar a data do título não apaga a exibição');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    for (const tema of CAPTURAS ? ['light', 'dark'] : ['light']) {
      await rodada(navegador, s, tema);
      console.log(`✔ ${tema}: a exibição escrita na linha chega à meta, à claquete da folha e ao dia na lista; o sem data não fala de arquivo`);
    }
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
