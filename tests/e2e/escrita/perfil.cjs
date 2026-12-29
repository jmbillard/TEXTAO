// Ponta a ponta dos seletores das Preferências (#329), rodado à parte do vitest: `PARTE=perfil npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso. A Marina (redatora) abre o menu do perfil, que tem só o Tema, sem o título, e vai às Preferências da
// Configuração. O Tema é o `SeletorComIcones` (a opção que não está escolhida mostra só o ícone, com o nome no title e
// no aria-label; a escolhida mostra o ícone e o nome, que entra animado), com as opções juntas à esquerda, no menu e na
// página. O Estilo, com cinco opções, é a `EscolhaNoBalao` ao lado do Tema: a pílula com o ícone e o nome, o balão com
// cada estilo (ícone e nome), a escolhida no fundo tingido, sem check. A Textura do papel é o `Interruptor`. Pelo teclado,
// ela escolhe o tema Escuro, desliga a textura e escolhe o Gradientes no balão; o leitor de tela acha cada um pelo nome.
// Nada vaza da seção. No computador e no celular, no claro e no escuro.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=perfil npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2); com ANTES=1, só as capturas (o desenho de antes, sem conferir).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, irAsPreferencias } = require('../coerencia.cjs');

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
const TEMA = { rotulo: 'Tema', opcoes: ['Sistema', 'Claro', 'Escuro'], fabrica: 'Sistema' };
const ESTILOS = ['Clássico', 'Gradientes', 'Careta', 'Retrô 8-bit', 'Cyberpunk'];
/** O vão maior aceito entre duas opções vizinhas do Tema: juntas, sem se espalhar pela largura do trilho. */
const VAO_MAXIMO = 8;

/** Os vãos, em px, entre as opções vizinhas de um seletor com ícones. */
const vaosDoSeletor = (grupo) =>
  grupo.evaluate((g) => {
    const r = [...g.querySelectorAll('[role="radio"]')].map((b) => b.getBoundingClientRect());
    return r.slice(1).map((b, i) => Math.round(b.left - r[i].right));
  });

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
  const vaos = await vaosDoSeletor(painel.getByRole('radiogroup', { name: 'Tema' }));
  assert.ok(vaos.every((v) => v <= VAO_MAXIMO), `${sufixo}: no menu, as opções do Tema juntas (vãos ${vaos.join(', ')} px)`);
  // no menu, o Tema ocupa a largura toda, como as réguas e os caminhos: a escolhida estica, as outras ficam no ícone
  const largura = await painel.getByRole('radiogroup', { name: 'Tema' }).evaluate((g) => {
    const menu = g.closest('.menu-perfil').getBoundingClientRect();
    const r = g.getBoundingClientRect();
    const opcoes = [...g.querySelectorAll('[role="radio"]')].map((b) => ({ escolhida: b.getAttribute('aria-checked') === 'true', largura: b.getBoundingClientRect().width }));
    return { sobra: Math.round(menu.right - r.right), escolhida: opcoes.find((o) => o.escolhida).largura, outras: opcoes.filter((o) => !o.escolhida).map((o) => o.largura) };
  });
  assert.ok(largura.sobra <= 1, `${sufixo}: no menu, o Tema vai até a borda direita (sobram ${largura.sobra} px)`);
  assert.ok(largura.outras.every((l) => l < largura.escolhida && l <= 44), `${sufixo}: no menu, só a escolhida estica (${largura.escolhida} px; as outras ${largura.outras.join(', ')} px)`);
  await irAsPreferencias(p);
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
  const grupo = p.getByRole('radiogroup', { name: TEMA.rotulo, exact: true });
  await grupo.waitFor();
  const l = await lerSeletor(grupo);
  assert.ok(l.peca, `${sufixo}: o Tema é o SeletorComIcones`);
  assert.deepEqual(l.rotulos, TEMA.opcoes.map((o) => [o, o]), `${sufixo}: Tema, o nome de cada opção no aria-label e no title`);
  assert.ok(l.icones.every(Boolean), `${sufixo}: Tema, cada opção com o ícone`);
  assert.equal(l.nomesAVista, 0, `${sufixo}: Tema, as opções não escolhidas só com o ícone`);
  assert.equal(l.vaza, false, `${sufixo}: o Tema cabe na seção`);
  assert.ok(l.animacao && l.animacao !== 'none', `${sufixo}: o nome da escolhida entra animado (${l.animacao})`);
  const vaos = await vaosDoSeletor(grupo);
  assert.ok(vaos.every((v) => v <= VAO_MAXIMO), `${sufixo}: nas Preferências, as opções do Tema juntas (vãos ${vaos.join(', ')} px)`);

  // o Estilo: a pílula da EscolhaNoBalao, ao lado do Tema (no celular, se não couber, embaixo)
  const estilo = p.locator('.cfg .escolha-estilo .escolha-no-balao');
  const lugar = await estilo.evaluate((b) => {
    const t = document.querySelector('.cfg [role="radiogroup"][aria-label="Tema"]').getBoundingClientRect();
    const e = b.getBoundingClientRect();
    const secao = b.closest('.cfg-secao').getBoundingClientRect();
    return { alturaDoTema: Math.round(t.height), alturaDaPilula: Math.round(e.height), aoLado: e.left >= t.right && e.top < t.bottom && e.bottom > t.top, embaixo: e.top >= t.bottom, icone: Boolean(b.querySelector('svg')), nome: b.querySelector('.escolha-no-balao-valor')?.textContent.trim(), rotulo: b.getAttribute('aria-label'), vaza: e.right > secao.right + 1 || b.scrollWidth > b.clientWidth + 1 };
  });
  assert.match(lugar.rotulo, /^Estilo: /, `${sufixo}: a pílula do Estilo tem o nome para o leitor de tela`);
  assert.ok(lugar.icone, `${sufixo}: a pílula do Estilo com o ícone`);
  assert.ok(lugar.aoLado || (sufixo.startsWith('celular') && lugar.embaixo), `${sufixo}: o Estilo ao lado do Tema (${JSON.stringify(lugar)})`);
  assert.equal(lugar.vaza, false, `${sufixo}: a pílula do Estilo cabe na seção`);
  if (sufixo.startsWith('computador')) assert.ok(lugar.aoLado, `${sufixo}: no computador, o Estilo na linha do Tema`);
  // a pílula do Estilo na altura do segmento do Tema, também no celular (as duas na mesma linha se alinham)
  assert.ok(Math.abs(lugar.alturaDaPilula - lugar.alturaDoTema) <= 1, `${sufixo}: a pílula do Estilo (${lugar.alturaDaPilula} px) na altura do Tema (${lugar.alturaDoTema} px)`);
  assert.equal(await p.getByRole('radiogroup', { name: 'Estilo' }).count(), 0, `${sufixo}: o Estilo não é mais um segmento`);

  // a Textura do papel: o Interruptor
  const textura = p.getByRole('switch', { name: 'Textura do papel' });
  assert.equal(await textura.count(), 1, `${sufixo}: a Textura do papel é o Interruptor`);
  return lugar.nome;
}

/** O balão do Estilo, pelo teclado: o Enter abre, o foco vai à escolhida, as setas andam e o Enter escolhe e fecha. */
async function escolherEstiloPeloTeclado(p, sufixo, nome) {
  const pilula = p.locator('.cfg .escolha-estilo .escolha-no-balao');
  await pilula.focus();
  await p.keyboard.press('Enter');
  const balao = p.locator('.escolha-no-balao-lista');
  await balao.waitFor();
  // o balão abre alinhado à pílula: pela esquerda dela, ou pela direita quando não cabe na tela
  const [ePilula, eBalao] = [await pilula.evaluate((b) => b.getBoundingClientRect().toJSON()), await balao.evaluate((b) => b.getBoundingClientRect().toJSON())];
  const alinhado = Math.abs(ePilula.left - eBalao.left) <= 1 || Math.abs(ePilula.right - eBalao.right) <= 1;
  assert.ok(alinhado, `${sufixo}: o balão do Estilo alinhado à pílula (pílula ${Math.round(ePilula.left)}–${Math.round(ePilula.right)} px, balão ${Math.round(eBalao.left)}–${Math.round(eBalao.right)} px)`);
  const linhas = await balao.locator('li button').evaluateAll((bs) =>
    bs.map((b) => ({ nome: b.querySelector('.n').textContent.trim(), icone: Boolean(b.querySelector('svg')), escolhida: b.hasAttribute('aria-current'), fundo: getComputedStyle(b).backgroundColor })),
  );
  assert.deepEqual(linhas.map((l) => l.nome), ESTILOS, `${sufixo}: o balão com os cinco estilos`);
  assert.ok(linhas.every((l) => l.icone), `${sufixo}: cada estilo com o ícone`);
  const escolhida = linhas.find((l) => l.escolhida);
  assert.ok(escolhida, `${sufixo}: a escolhida marcada no balão`);
  assert.ok(linhas.filter((l) => !l.escolhida).every((l) => l.fundo !== escolhida.fundo), `${sufixo}: a escolhida com o fundo tingido`);
  await semCheckVerde(p, `${sufixo}, balão do Estilo`);
  if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `depois-perfil-estilo-aberto-${sufixo}.png`) });
  const de = linhas.findIndex((l) => l.escolhida);
  const para = ESTILOS.indexOf(nome);
  for (let i = de; i !== para; i += para > de ? 1 : -1) await p.keyboard.press(para > de ? 'ArrowDown' : 'ArrowUp');
  await p.keyboard.press('Enter');
  await balao.waitFor({ state: 'detached' });
  await p.waitForFunction((n) => document.querySelector('.cfg .escolha-estilo .escolha-no-balao-valor')?.textContent.trim() === n, nome);
}

/** Segura o Enter (a primeira descida e 20 repetições, uma a cada 33 ms) e conta os balões que abriram e as opções que
    levaram clique. */
async function segurarOEnter(p) {
  await p.evaluate(() => {
    const vistos = (window.__enter = { aberturas: 0, escolhas: 0 });
    const balao = '.escolha-no-balao-lista';
    const olho = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.matches?.(balao) && !n.inert && vistos.aberturas++)));
    olho.observe(document.body, { childList: true });
    const clique = (e) => e.target.closest?.(`${balao} li button`) && vistos.escolhas++;
    window.addEventListener('click', clique, true);
    vistos.parar = () => (olho.disconnect(), window.removeEventListener('click', clique, true));
  });
  for (let i = 0; i <= 20; i++) {
    await p.keyboard.down('Enter');
    await p.waitForTimeout(33);
  }
  await p.keyboard.up('Enter');
  return p.evaluate(() => (window.__enter.parar(), { aberturas: window.__enter.aberturas, escolhas: window.__enter.escolhas }));
}

/** O Enter segurado vale por uma decisão: numa opção, escolhe e não reabre; na pílula fechada, abre e não escolhe. */
async function enterSeguradoNoEstilo(p, sufixo) {
  const pilula = p.locator('.cfg .escolha-estilo .escolha-no-balao');
  const balao = p.locator('.escolha-no-balao-lista');
  await pilula.focus();
  await p.keyboard.press('Enter');
  await balao.waitFor();
  await p.keyboard.press('ArrowDown');
  assert.deepEqual(await segurarOEnter(p), { aberturas: 0, escolhas: 1 }, `${sufixo}: o Enter segurado numa opção escolhe uma vez e não reabre o balão`);
  await p.waitForFunction(() => document.documentElement.getAttribute('data-estilo') === 'gradientes');
  await pilula.focus();
  assert.deepEqual(await segurarOEnter(p), { aberturas: 1, escolhas: 0 }, `${sufixo}: o Enter segurado na pílula abre o balão uma vez e não escolhe`);
  await p.keyboard.press('Escape');
  await balao.waitFor({ state: 'detached' });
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
          const estilo = await conferirPeca(p, sufixo);
          const tema = await p.getByRole('radiogroup', { name: TEMA.rotulo, exact: true }).locator('[aria-checked="true"]').getAttribute('aria-label');
          assert.equal(tema, TEMA.fabrica, `${sufixo}: Tema, "${TEMA.fabrica}" de fábrica`);
          assert.equal(estilo, 'Clássico', `${sufixo}: Estilo, "Clássico" de fábrica`);
          assert.equal(await p.getByRole('switch', { name: 'Textura do papel' }).getAttribute('aria-checked'), 'true', `${sufixo}: a textura ligada de fábrica`);
          await semCheckVerde(p, `${sufixo}`);
        }
        await capturar(p, `${ANTES ? 'antes' : 'depois'}-perfil-${sufixo}`);

        if (!ANTES) {
          // pelo teclado: o tema e a textura mudam, e a peça continua igual
          const escuro = tema === 'light' ? 'Escuro' : 'Claro';
          await escolherPeloTeclado(p, 'Tema', escuro);
          assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), escuro === 'Escuro' ? 'dark' : 'light', `${sufixo}: o tema ${escuro} vale na raiz`);
          const textura = p.getByRole('switch', { name: 'Textura do papel' });
          await textura.focus();
          await p.keyboard.press('Space');
          await p.waitForFunction(() => document.documentElement.getAttribute('data-textura') === 'sem');
          assert.equal(await textura.getAttribute('aria-checked'), 'false', `${sufixo}: a textura desligada`);
          // no claro, o relógio parado: a volta ao Clássico chega como numa máquina rápida, logo depois de o balão fechar;
          // no escuro, com o relógio andando
          if (tema === 'light') await p.evaluate(() => { const agora = performance.now(); performance.now = () => agora; });
          await escolherEstiloPeloTeclado(p, sufixo, 'Gradientes');
          await p.waitForFunction(() => document.documentElement.getAttribute('data-estilo') === 'gradientes');
          await conferirPeca(p, `${sufixo}, depois da troca`);
          await capturar(p, `depois-perfil-trocado-${sufixo}`);
          // volta ao de fábrica, para a próxima tela
          await escolherPeloTeclado(p, 'Tema', 'Sistema');
          await textura.click();
          await p.waitForFunction(() => !document.documentElement.hasAttribute('data-textura'));
          await escolherEstiloPeloTeclado(p, sufixo, 'Clássico');
          await p.waitForFunction(() => !document.documentElement.hasAttribute('data-estilo'));
          await p.evaluate(() => delete performance.now);
          await enterSeguradoNoEstilo(p, sufixo);
          await escolherEstiloPeloTeclado(p, sufixo, 'Clássico');
          await p.waitForTimeout(300);
        }
        assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
        await ctx.close();
      }
    }
    console.log(ANTES ? 'ok: as capturas de antes' : 'ok: o Tema (o segmento, com as opções juntas), o Estilo (a EscolhaNoBalao, ao lado do Tema) e a Textura (o Interruptor) das Preferências, no teclado e no leitor de tela, no computador e no celular, no claro e no escuro');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
