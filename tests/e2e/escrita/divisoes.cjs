// As divisões e o menu cruzado das colunas (#460), rodado à parte do vitest: `PARTE=divisoes npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede); a Marina é redatora. Textos
// fictícios. Nas colunas: o clique direito num áudio oferece "Mover para o vídeo", "Nova divisão aqui" e o grupo "No
// vídeo desta linha", que cria a Edição do lado, na mesma altura; "Criar arte com este texto" leva o selecionado do
// áudio para uma arte no vídeo, na mesma altura; o Alt+clique no texto parte a divisão ali (o vídeo e o áudio começam
// juntos); a célula vazia aceita o clique, abre a escolha do tipo ao escrever e o Tab confirma; o TC da sonora aparece
// inteiro no vídeo da mesma linha. Claro e escuro, sem "unha" e sem ✓ verde.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) a 1440 px, no claro e no escuro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=divisoes npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, semUnha } = require('../coerencia.cjs');
const { LIA, MARINA, subirEscrita } = require('./comum.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=divisoes npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

const p = (texto, tipo) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const ROTEIRO = [
  p('Cozinha do galpão', 'locacao'),
  p('Abre no fogo, plano fechado na brasa.', 'edicao'),
  p('NESTE SÁBADO, A BRASA DECIDE.', 'locucao'),
  p('OITO CHURRASQUEIROS, UMA FINAL.', 'locucao'),
  p('(Cap.77/bl03) 03.59 Dona Zélia: aqui ninguém leva carne crua.', 'sonora'),
  p('TRILHA SOBE', 'trilha'),
];

const capturar = async (pg, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
/** Cada trecho: o texto, o tipo, a coluna, a divisão e o topo na tela. */
const trechos = (pg) =>
  pg.locator('.texto-escrita > p').evaluateAll((ps) =>
    ps.map((x) => {
      // o topo na grade (sem a animação do FLIP) e a primeira linha do texto
      const r = document.createRange();
      r.selectNodeContents(x);
      const linha = r.getClientRects()[0];
      return { texto: x.textContent, tipo: x.dataset.tipo, coluna: x.dataset.coluna, divisao: x.dataset.divisao === 'true', y: x.offsetTop, linhaDaGrade: parseInt(x.style.gridRow, 10), linha: Math.round(linha ? linha.top : 0) };
    }),
  );
const achar = async (pg, comeco) => (await trechos(pg)).find((t) => t.texto.startsWith(comeco));
const caixaDe = (pg, comeco) => pg.locator('.texto-escrita > p', { hasText: comeco }).first().boundingBox();
const nomesDoMenu = (pg) =>
  pg.locator('.menu-da-folha').evaluate((m) =>
    [...m.querySelectorAll('.menu-titulo, .menu-item')].map((e) => (e.classList.contains('menu-titulo') ? `# ${e.textContent}` : e.querySelector('.menu-texto').textContent.replace(/\s?\?$/, ''))),
  );
async function cliqueDireitoEm(pg, comeco) {
  await pg.locator('.texto-escrita > p', { hasText: comeco }).first().scrollIntoViewIfNeeded();
  const c = await caixaDe(pg, comeco);
  await pg.mouse.click(c.x + c.width - 40, c.y + 14, { button: 'right' });
  await pg.waitForSelector('.menu-da-folha');
  await pg.waitForTimeout(200);
}
/** Volta ao roteiro de partida (o documento todo de novo), nas colunas. */
const recomecar = (pg) =>
  pg.evaluate((doc) => {
    const ed = document.querySelector('.texto-escrita').editor;
    ed.commands.setContent({ type: 'doc', content: doc }, true);
    ed.commands.blur();
  }, ROTEIRO);

async function rodada(navegador, url, id, tema) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: tema === 'claro' ? 'light' : 'dark', deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/roteiros/${id}`);
  await pg.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita p');
  await recomecar(pg);
  await pg.click('.escrita-ver [data-ver="colunas"]');
  await pg.waitForSelector('.texto-escrita[data-visao="colunas"] > p[data-coluna]');
  await pg.waitForTimeout(500);

  // o TC da sonora, inteiro, no vídeo da mesma linha
  const tc = await pg.locator('.tc-no-video').evaluate((w) => ({ coluna: w.dataset.coluna, tc: w.querySelector('.ficha-do-texto').textContent, origem: w.querySelector('small')?.textContent, x: w.getBoundingClientRect().left }));
  const sonora = await caixaDe(pg, '(Cap.77');
  assert.deepEqual({ coluna: tc.coluna, tc: tc.tc, origem: tc.origem }, { coluna: 'video', tc: '00:03:59:00', origem: 'Cap.77/bl03' });
  assert.ok(tc.x < sonora.x, 'o TC fica no vídeo, à esquerda da sonora');
  // o vídeo um pouco mais largo que o áudio
  const larguras = await pg.evaluate(() => getComputedStyle(document.querySelector('.texto-escrita')).gridTemplateColumns.split(' ').map(parseFloat));
  assert.ok(larguras[0] > larguras[1], `o vídeo mais largo: ${larguras}`);
  // na fala fica só o relógio
  const naFala = await pg.locator('.texto-escrita > p[data-tipo="sonora"] .tc-no-video-ja').evaluate((f) => ({ ficha: f.classList.contains('ficha-do-texto'), tamanho: getComputedStyle(f).fontSize, largura: f.getBoundingClientRect().width }));
  assert.deepEqual({ ficha: naFala.ficha, tamanho: naFala.tamanho }, { ficha: true, tamanho: '0px' }, 'o TC some da fala');
  assert.ok(naFala.largura > 10 && naFala.largura < 30, `fica o relógio: ${naFala.largura}`);
  await capturar(pg, `01-colunas-1440-${tema}`);

  // a Folha em colunas: o vídeo mais largo (11 para 9) e o TC à esquerda do vídeo da mesma linha
  await pg.keyboard.press('Control+Shift+L');
  await pg.waitForSelector('.folha-escrita.modo-folha .texto-escrita[data-visao="colunas"]');
  await pg.waitForTimeout(600);
  const folha = await pg.evaluate(() => {
    const cols = getComputedStyle(document.querySelector('.texto-escrita')).gridTemplateColumns.split(' ').map(parseFloat);
    const w = document.querySelector('.tc-no-video');
    const r = w.getBoundingClientRect();
    const fala = [...document.querySelectorAll('.texto-escrita > p')].find((p) => p.textContent.includes('Dona Zélia')).getBoundingClientRect();
    return { cols, tc: w.querySelector('.ficha-do-texto').textContent, visivel: getComputedStyle(w).display !== 'none' && r.width > 0, x: r.right, fala: fala.left };
  });
  assert.ok(Math.abs(folha.cols[0] / folha.cols[1] - 11 / 9) < 0.05, `a Folha em 11 para 9: ${folha.cols}`);
  assert.ok(folha.visivel && folha.tc === '00:03:59:00', `o TC no vídeo, na Folha: ${JSON.stringify(folha)}`);
  assert.ok(folha.x < folha.fala, 'o TC fica no vídeo, à esquerda da fala');
  await capturar(pg, `05-folha-colunas-1440-${tema}`);
  await pg.keyboard.press('Control+Shift+L');
  await pg.waitForSelector('.folha-escrita:not(.modo-folha)');
  await pg.waitForTimeout(400);
  console.log(`  ✔ ${tema}: o TC sai da fala e vai ao vídeo, também na Folha em 11 para 9`);

  // o menu cruzado no áudio: mover, a divisão nova e "No vídeo desta linha"
  await cliqueDireitoEm(pg, 'OITO CHURRASQUEIROS');
  const nomes = await nomesDoMenu(pg);
  for (const n of ['Mover para o vídeo', 'Nova divisão aqui', '# No vídeo desta linha', 'Arte', 'Edição', 'Produção', 'Timecode', 'Arquivo na rede', 'Recado']) assert.ok(nomes.includes(n), `${n} no menu: ${JSON.stringify(nomes)}`);
  await semUnha(pg, 'o menu cruzado');
  await semCheckVerde(pg, 'o menu cruzado');
  await capturar(pg, `02-menu-cruzado-1440-${tema}`);
  await pg.click('.menu-da-folha [data-no-outro-lado="edicao"]');
  await pg.keyboard.type('Plano aberto da mesa.', { delay: 5 });
  await pg.waitForTimeout(500);
  const criada = await achar(pg, 'Plano aberto da mesa.');
  const oito = await achar(pg, 'OITO CHURRASQUEIROS');
  assert.equal(criada.coluna, 'video');
  assert.equal(criada.tipo, 'edicao');
  assert.equal(criada.linhaDaGrade, oito.linhaDaGrade, 'a Edição na linha do áudio');
  assert.ok(Math.abs(criada.y - oito.y) <= 4, `a Edição na altura do áudio: ${criada.y} × ${oito.y}`);
  console.log(`  ✔ ${tema}: "No vídeo desta linha" cria a Edição na altura do áudio`);

  // "Criar arte com este texto": o selecionado do áudio vira arte no vídeo, na mesma altura
  await recomecar(pg);
  await pg.waitForTimeout(300);
  await pg.evaluate(() => {
    const ed = document.querySelector('.texto-escrita').editor;
    let de = 0;
    ed.state.doc.forEach((no, pos) => {
      if (no.textContent.startsWith('NESTE SÁBADO')) de = pos + 1;
    });
    ed.chain().focus().setTextSelection({ from: de, to: de + 'NESTE SÁBADO'.length }).run();
  });
  const neste = await caixaDe(pg, 'NESTE SÁBADO');
  await pg.mouse.click(neste.x + 60, neste.y + 14, { button: 'right' });
  await pg.waitForSelector('.menu-da-folha');
  await pg.click('.menu-da-folha .menu-item:has-text("Criar arte com este texto")');
  await pg.waitForTimeout(500);
  const arte = (await trechos(pg)).find((t) => t.tipo === 'arte');
  assert.equal(arte?.texto, 'NESTE SÁBADO');
  assert.equal(arte.coluna, 'video');
  assert.equal(arte.linhaDaGrade, (await achar(pg, 'NESTE SÁBADO,')).linhaDaGrade, 'a arte na linha do áudio');
  assert.equal(await pg.locator('.artes-da-escrita').first().innerText().then((t) => t.includes('NESTE SÁBADO')), true, 'a arte entra na lista das artes');
  console.log(`  ✔ ${tema}: "Criar arte com este texto" leva o texto do áudio para uma arte no vídeo`);

  // o Alt+clique no texto do áudio: a divisão nasce ali, e o vídeo e o áudio começam juntos
  await recomecar(pg);
  await pg.waitForTimeout(300);
  const trilha = await caixaDe(pg, 'OITO CHURRASQUEIROS');
  await pg.keyboard.down('Alt');
  await pg.mouse.click(trilha.x + 100, trilha.y + 14);
  await pg.keyboard.up('Alt');
  await pg.waitForTimeout(500);
  const depois = await trechos(pg);
  const nova = depois.find((t) => t.texto.startsWith('CHURRASQUEIROS') || t.texto.startsWith('OITO'));
  assert.ok(depois.some((t) => t.divisao), `a divisão ficou no documento: ${JSON.stringify(depois)}`);
  const vazia = await pg.locator('.celula-vazia[data-coluna="video"]').first().evaluate((v) => ({ y: v.offsetTop }));
  const abre = depois.find((t) => t.divisao);
  assert.ok(Math.abs(vazia.y - abre.y) <= 4, `a célula do vídeo começa junto com o áudio: ${JSON.stringify({ vazia, abre, nova })}`);
  await capturar(pg, `03-alt-clique-1440-${tema}`);
  console.log(`  ✔ ${tema}: o Alt+clique parte a divisão no ponto clicado`);

  // a célula vazia: o clique põe o cursor ali; ao escrever, a escolha do tipo; o Tab confirma
  const cel = await pg.locator('.celula-vazia[data-coluna="video"]').first().boundingBox();
  await pg.mouse.click(cel.x + cel.width / 2, cel.y + 16);
  await pg.keyboard.type('close nas mãos', { delay: 10 });
  await pg.waitForSelector('.escolha-da-celula');
  const nascido = await achar(pg, 'close nas mãos');
  assert.equal(nascido.coluna, 'video', 'o trecho da célula fica no vídeo');
  assert.deepEqual(await pg.locator('.escolha-da-celula .menu-item .menu-texto').allInnerTexts(), ['Edição', 'Arte', 'Produção', 'Recado']);
  await semUnha(pg, 'a escolha da célula');
  await capturar(pg, `04-celula-vazia-1440-${tema}`);
  await pg.keyboard.press('Tab');
  await pg.waitForSelector('.escolha-da-celula', { state: 'detached' });
  assert.equal(await pg.locator('.texto-escrita > p', { hasText: 'close nas mãos' }).getAttribute('data-confirmado'), 'true');
  console.log(`  ✔ ${tema}: a célula vazia aceita o clique, e o Tab confirma o tipo`);
  // o rodapé mostra o atalho da divisão nova
  assert.match(await pg.locator('.rodape-da-escrita').innerText(), /divisão/);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    for (const email of [LIA, MARINA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    // o roteiro nasce pela tela, como sempre
    const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    const pg = await ctx.newPage();
    await pg.goto(`${s.url}#/redator`);
    await pg.waitForSelector('.roteiros-escritos');
    await pg.click('.novo-roteiro');
    await pg.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    const id = /#\/roteiros\/([\w-]+)$/.exec(pg.url())[1];
    await pg.keyboard.type('Começo.', { delay: 5 });
    await pg.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
    await ctx.close();
    for (const tema of ['claro', 'escuro']) await rodada(navegador, s.url, id, tema);
    console.log('✔ as colunas: o menu cruzado, o criar arte do áudio, o Alt+clique, a célula vazia e o TC no vídeo');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
