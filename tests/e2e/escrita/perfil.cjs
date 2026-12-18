// Ponta a ponta dos seletores das Preferências (#329), rodado à parte do vitest: `PARTE=perfil npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso. A Marina (redatora) abre o menu do perfil, que tem só o Tema, sem o título, e vai às Preferências da
// Configuração: o Tema, a Textura do papel e o Estilo são a mesma peça, o `SeletorComIcones`
// (a opção que não está escolhida mostra só o ícone, com o nome no title e no aria-label; a escolhida mostra o ícone e o
// nome, que entra com a mesma animação). Pelo teclado (Tab até a opção e Enter), ela escolhe o tema Escuro e a textura
// Sem; o leitor de tela acha cada opção pelo nome. Nada vaza da seção. No computador e no celular, no claro e no escuro.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=perfil npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2); com ANTES=1, só as capturas (o desenho de antes, sem conferir).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde } = require('../coerencia.cjs');

const { MARINA, subirEscrita } = require('./comum.cjs');
let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=perfil npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const ANTES = Boolean(process.env.ANTES);
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'perfil-seletores-1';

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
/** Os três seletores das Preferências, na ordem, e as opções de cada um. */
const SELETORES = [
  { rotulo: 'Tema', opcoes: ['Sistema', 'Claro', 'Escuro'], fabrica: 'Sistema' },
  { rotulo: 'Textura do papel', opcoes: ['Com', 'Sem'], fabrica: 'Com' },
  { rotulo: 'Estilo', opcoes: ['Clássico', 'Gradientes', 'Careta', 'Retrô 8-bit', 'Cyberpunk'], fabrica: 'Clássico' },
];

async function abrir(navegador, url, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${ID}`);
  await p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
  return { ctx, p, erros };
}
/** O menu do perfil tem só o Tema, sem o título; as Preferências, pelo menu, têm os três seletores. */
async function abrirPreferencias(p, sufixo) {
  await p.locator('.perfil-botao').click();
  const painel = p.locator('.perfil-painel');
  await painel.waitFor();
  assert.deepEqual(await painel.getByRole('radiogroup').evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-label'))), ['Tema'], `${sufixo}: no menu, só o Tema`);
  assert.equal(await painel.locator('.escolha-tema .rotulo').count(), 0, `${sufixo}: o Tema do menu sem o título`);
  await painel.locator('.perfil-link', { hasText: 'Preferências' }).click();
  await p.locator('.cfg[data-pagina="preferencias"] .escolha-tema').first().waitFor();
}
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  // a página, com os seletores à vista
  await p.locator('.cfg .escolha-tema').first().evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(150);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

/** Como um seletor está: a peça, a escolhida, os nomes à vista, os rótulos das opções, a animação do nome e se vaza. */
const lerSeletor = (grupo) =>
  grupo.evaluate((g) => {
    const painel = g.closest('.cfg-secao').getBoundingClientRect();
    const botoes = [...g.querySelectorAll('[role="radio"]')];
    const escolhida = botoes.find((b) => b.getAttribute('aria-checked') === 'true');
    const nome = escolhida?.querySelector('.seletor-com-icones-nome');
    return {
      peca: g.classList.contains('seletor-com-icones'),
      escolhida: escolhida?.getAttribute('aria-label') ?? null,
      rotulos: botoes.map((b) => [b.getAttribute('aria-label'), b.getAttribute('data-dica')]),
      icones: botoes.map((b) => Boolean(b.querySelector('svg'))),
      nomesAVista: botoes.filter((b) => b.getAttribute('aria-checked') === 'false').filter((b) => {
        const n = b.querySelector('.seletor-com-icones-nome');
        return n ? n.getBoundingClientRect().width > 1 : b.innerText.trim() !== '';
      }).length,
      animacao: nome ? getComputedStyle(nome).animationName : null,
      vaza: g.scrollWidth > g.clientWidth + 1 || g.getBoundingClientRect().right > painel.right + 1 || g.getBoundingClientRect().left < painel.left - 1 || (nome ? nome.scrollWidth > nome.clientWidth + 1 : false),
    };
  });

async function conferirPeca(p, sufixo) {
  const animacoes = [];
  for (const s of SELETORES) {
    const grupo = p.getByRole('radiogroup', { name: s.rotulo, exact: true });
    await grupo.waitFor();
    const l = await lerSeletor(grupo);
    assert.ok(l.peca, `${sufixo}: ${s.rotulo} é o SeletorComIcones`);
    assert.deepEqual(l.rotulos, s.opcoes.map((o) => [o, o]), `${sufixo}: ${s.rotulo}, o nome de cada opção no aria-label e no title`);
    assert.ok(l.icones.every(Boolean), `${sufixo}: ${s.rotulo}, cada opção com o ícone`);
    assert.equal(l.nomesAVista, 0, `${sufixo}: ${s.rotulo}, as opções não escolhidas só com o ícone`);
    assert.equal(l.vaza, false, `${sufixo}: ${s.rotulo} cabe na seção`);
    animacoes.push(l.animacao);
  }
  assert.ok(animacoes[0] && animacoes[0] !== 'none', `${sufixo}: o nome da escolhida entra animado (${animacoes[0]})`);
  assert.deepEqual(new Set(animacoes).size, 1, `${sufixo}: a mesma animação nos três (${animacoes.join(', ')})`);
  // o mesmo tamanho: a altura dos botões e o desenho do segmento iguais nos três
  const alturas = await p.locator('.cfg .escolha-tema .seletor-com-icones').evaluateAll((gs) => gs.map((g) => Math.round(g.getBoundingClientRect().height)));
  assert.equal(new Set(alturas).size, 1, `${sufixo}: os três segmentos com a mesma altura (${alturas.join(', ')})`);
}

/** Pelo teclado: Tab até a opção pelo nome e Enter; confere que ela virou a escolhida. */
async function escolherPeloTeclado(p, rotulo, nome) {
  const grupo = p.getByRole('radiogroup', { name: rotulo, exact: true });
  const alvo = grupo.getByRole('radio', { name: nome, exact: true });
  await grupo.getByRole('radio').first().focus();
  for (let i = 0; i < 8 && !(await alvo.evaluate((e) => e === document.activeElement)); i++) await p.keyboard.press('Tab');
  assert.ok(await alvo.evaluate((e) => e === document.activeElement), `${rotulo}: o Tab chega em "${nome}"`);
  await p.keyboard.press('Enter');
  await p.waitForFunction(([r, n]) => document.querySelector(`[role="radiogroup"][aria-label="${r}"] [aria-checked="true"]`)?.getAttribute('aria-label') === n, [rotulo, nome]);
}

async function principal() {
  const s = await subirEscrita(TABELAS, { semAdministrador: true });
  const como = (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': MARINA, ...init.headers } });
  await como('/eu/tour', { method: 'POST' });
  assert.equal((await como('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Desafio da Brasa, a final' }) })).status, 201);

  const navegador = await chromium.launch();
  try {
    const telas = [
      { nome: 'computador', opcoes: { viewport: { width: 1280, height: 860 } } },
      { nome: 'celular', opcoes: { ...devices['iPhone 13'] } },
    ];
    for (const tela of telas) {
      for (const tema of ['light', 'dark']) {
        const sufixo = `${tela.nome}-${tema === 'light' ? 'claro' : 'escuro'}`;
        const { ctx, p, erros } = await abrir(navegador, s.url, { ...tela.opcoes, colorScheme: tema });
        await abrirPreferencias(p, sufixo);
        if (!ANTES) {
          await conferirPeca(p, sufixo);
          for (const sel of SELETORES) {
            const escolhida = await p.getByRole('radiogroup', { name: sel.rotulo, exact: true }).locator('[aria-checked="true"]').getAttribute('aria-label');
            assert.equal(escolhida, sel.fabrica, `${sufixo}: ${sel.rotulo}, "${sel.fabrica}" de fábrica`);
          }
          await semCheckVerde(p, `${sufixo}`);
        }
        await capturar(p, `${ANTES ? 'antes' : 'depois'}-perfil-${sufixo}`);

        if (!ANTES) {
          // pelo teclado: o tema e a textura mudam, e a peça continua igual
          const escuro = tema === 'light' ? 'Escuro' : 'Claro';
          await escolherPeloTeclado(p, 'Tema', escuro);
          assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), escuro === 'Escuro' ? 'dark' : 'light', `${sufixo}: o tema ${escuro} vale na raiz`);
          await escolherPeloTeclado(p, 'Textura do papel', 'Sem');
          assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-textura')), 'sem', `${sufixo}: a textura Sem vale na raiz`);
          await conferirPeca(p, `${sufixo}, depois da troca`);
          await capturar(p, `depois-perfil-trocado-${sufixo}`);
          // volta ao de fábrica, para a próxima tela
          await escolherPeloTeclado(p, 'Tema', 'Sistema');
          await escolherPeloTeclado(p, 'Textura do papel', 'Com');
          await p.waitForTimeout(300);
        }
        assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
        await ctx.close();
      }
    }
    console.log(ANTES ? 'ok: as capturas de antes' : 'ok: o Tema, a Textura e o Estilo das Preferências são a mesma peça, no teclado e no leitor de tela, no computador e no celular, no claro e no escuro');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
