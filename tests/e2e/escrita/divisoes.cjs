// As divisões e o menu cruzado das colunas (#460), rodado à parte do vitest: `PARTE=divisoes npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede); a Marina é redatora. Textos
// fictícios. Nas colunas: o clique direito num áudio oferece "Mover para o vídeo", "Nova divisão aqui" e o grupo "No
// vídeo desta linha", que cria a Edição do lado, na mesma altura; "Marcar como arte" no áudio leva o selecionado do
// áudio para uma arte no vídeo, na mesma altura; o Alt+clique no texto parte a divisão ali (o vídeo e o áudio começam
// juntos); a célula vazia aceita o clique, abre a escolha do tipo ao escrever e o Tab confirma; o TC da sonora aparece
// inteiro no vídeo da mesma linha. Claro e escuro, sem "unha" e sem ✓ verde.
//
// A F9b do #460: a 1440 px, nas colunas, a folha não guarda a margem dos comentários (o áudio fica com a largura); o
// trecho criado do outro lado pula as alturas (o degrau) e fica ligado à origem pela marca do elo; cada TC fica na
// altura da linha da sua sonora; o que mudou de coluna fica com o "?"; a seleção que começa no áudio fica no áudio (o
// Ctrl+U marca cada pedaço); a seleção curta no áudio sugere "Criar arte no vídeo?". No celular (390 px), o TC aparece
// no vídeo, em cima da fala; deitado (844×390), as duas colunas, com o TC na margem.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) a 1440 px, a 390 e a 844×390, no claro e no escuro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=divisoes npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, semUnha } = require('../coerencia.cjs');
const { novoRoteiroNaEscrita, subirEscrita, transicaoParada, verComo, LIA, MARINA } = require('./comum.cjs');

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
  p('Seu Arlindo, de Lages, conta como acende o fogo de chão sem fumaça nenhuma: (Cap.78/bl01) 12.20 primeiro a lenha seca, depois o resto.', 'sonora'),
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
/** Cada TC do vídeo e o relógio dele na fala: o meio de um e do outro, na tela. */
const tcsEPares = (pg) =>
  pg.evaluate(() =>
    [...document.querySelectorAll('.tc-no-video .ficha-do-texto[data-par]')].map((f) => {
      const r = f.getBoundingClientRect();
      const relogio = document.querySelector(`.tc-no-video-ja[data-par="${CSS.escape(f.dataset.par)}"]`).getBoundingClientRect();
      return { tc: f.textContent, meio: r.top + r.height / 2, relogio: relogio.top + relogio.height / 2, x: r.left, visivel: r.width > 0 };
    }),
  );
/** O editor da folha, para pôr o cursor ou a seleção num texto. */
const selecionar = (pg, comeco, tamanho = 0) =>
  pg.evaluate(
    ([comeco, tamanho]) => {
      const ed = document.querySelector('.texto-escrita').editor;
      let de = 0;
      ed.state.doc.forEach((no, pos) => {
        if (!de && no.textContent.startsWith(comeco)) de = pos + 1;
      });
      ed.chain().focus().setTextSelection({ from: de, to: de + tamanho }).run();
    },
    [comeco, tamanho],
  );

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
  await verComo(pg, 'colunas');
  await pg.waitForSelector('.texto-escrita[data-visao="colunas"] > p[data-coluna]');
  await pg.waitForTimeout(500);

  // o TC da sonora, inteiro, no vídeo da mesma linha
  const tc = await pg.locator('.tc-no-video').first().evaluate((w) => ({ coluna: w.dataset.coluna, tc: w.querySelector('.ficha-do-texto').textContent, origem: w.querySelector('small')?.textContent, x: w.getBoundingClientRect().left }));
  const sonora = await caixaDe(pg, '(Cap.77');
  assert.deepEqual({ coluna: tc.coluna, tc: tc.tc, origem: tc.origem }, { coluna: 'video', tc: '00:03:59:00', origem: 'Cap.77/bl03' });
  assert.ok(tc.x < sonora.x, 'o TC fica no vídeo, à esquerda da sonora');
  // o vídeo na metade, arredondado para baixo na entrelinha (30 px), como no protótipo
  const larguras = await pg.evaluate(() => getComputedStyle(document.querySelector('.texto-escrita')).gridTemplateColumns.split(' ').map(parseFloat));
  assert.ok(larguras[0] % 30 === 0 && larguras[0] <= larguras[1] && larguras[1] - larguras[0] < 60, `o vídeo na metade, em entrelinhas: ${larguras}`);
  // na fala fica só o relógio
  const naFala = await pg.locator('.texto-escrita > p[data-tipo="sonora"] .tc-no-video-ja').first().evaluate((f) => ({ ficha: f.classList.contains('ficha-do-texto'), tamanho: getComputedStyle(f).fontSize, largura: f.getBoundingClientRect().width }));
  assert.deepEqual({ ficha: naFala.ficha, tamanho: naFala.tamanho }, { ficha: true, tamanho: '0px' }, 'o TC some da fala');
  assert.ok(naFala.largura > 10 && naFala.largura < 30, `fica o relógio: ${naFala.largura}`);
  // os comentários (F9b): nas colunas, a folha não guarda a margem dos balões, e o áudio fica com a largura
  const margem = await pg.evaluate(() => ({
    corpo: parseFloat(getComputedStyle(document.querySelector('.folha-escrita-corpo')).paddingRight),
    audio: getComputedStyle(document.querySelector('.texto-escrita')).gridTemplateColumns.split(' ').map(parseFloat)[1],
    comentarios: document.querySelector('.comentarios-da-folha')?.className ?? '',
  }));
  assert.equal(margem.corpo, 0, `sem a margem dos comentários nas colunas: ${JSON.stringify(margem)}`);
  assert.ok(margem.audio > 300, `o áudio com a largura (eram 210 px com a margem): ${margem.audio}`);
  assert.ok(!margem.comentarios.includes(' larga'), `os balões abrem por cima: ${margem.comentarios}`);
  // cada TC na altura da linha da sonora dele (o meio do TC no meio do relógio da fala)
  const tcs = await tcsEPares(pg);
  assert.deepEqual(tcs.map((t) => t.tc), ['00:03:59:00', '00:12:20:00']);
  for (const t of tcs) assert.ok(Math.abs(t.meio - t.relogio) <= 3 || t.meio > t.relogio, `o TC na linha da sonora: ${JSON.stringify(t)}`);
  assert.ok(Math.abs(tcs[1].meio - tcs[1].relogio) <= 3, `o TC do meio da fala, na linha dele: ${JSON.stringify(tcs[1])}`);
  const arlindo = await caixaDe(pg, 'Seu Arlindo');
  assert.ok(tcs[1].meio > arlindo.y + 30, 'o segundo TC desce até a linha do meio da fala');
  console.log(`  ✔ ${tema}: a 1440, as colunas sem a margem dos comentários; cada TC na linha da sua sonora`);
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
  // enquanto a transição da página anda, o clique vai para a página toda, não para o texto
  await transicaoParada(pg);
  console.log(`  ✔ ${tema}: o TC sai da fala e vai ao vídeo, também na Folha em 11 para 9`);

  // o menu cruzado no áudio: mover, a divisão nova e "No vídeo desta linha"
  await cliqueDireitoEm(pg, 'OITO CHURRASQUEIROS');
  const nomes = await nomesDoMenu(pg);
  for (const n of ['Mover para o vídeo', 'Nova divisão aqui', '# No vídeo desta linha', 'Criar arte', 'Criar edição', 'Criar produção', 'Criar timecode', 'Criar arquivo na rede', 'Criar recado para o design']) assert.ok(nomes.includes(n), `${n} no menu: ${JSON.stringify(nomes)}`);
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
  // o vínculo: o elo no fim do áudio de origem; passar por cima acende o trecho criado; o clique leva a ele
  const elo = pg.locator('.texto-escrita > p', { hasText: 'OITO CHURRASQUEIROS' }).locator('.marca-do-elo');
  assert.equal(await elo.getAttribute('aria-label'), 'Ligado à edição na coluna do vídeo');
  await elo.hover();
  await pg.waitForTimeout(250);
  const aceso = await pg.locator('.texto-escrita > p', { hasText: 'Plano aberto da mesa.' }).evaluate((x) => getComputedStyle(x).backgroundColor);
  assert.notEqual(aceso, 'rgba(0, 0, 0, 0)', 'o trecho criado acende com o elo');
  await capturar(pg, `06-elo-1440-${tema}`);
  await selecionar(pg, 'Abre no fogo');
  await elo.click();
  assert.equal(await pg.evaluate(() => document.querySelector('.texto-escrita').editor.state.selection.$from.parent.textContent), 'Plano aberto da mesa.');
  // o degrau: o vídeo criado na altura da sonora pula as alturas vazias e começa ao lado dela
  await cliqueDireitoEm(pg, 'TRILHA SOBE');
  await pg.click('.menu-da-folha [data-no-outro-lado="producao"]');
  await pg.keyboard.type('Fumaça no contra.', { delay: 5 });
  await pg.waitForTimeout(500);
  const fumaca = await achar(pg, 'Fumaça no contra.');
  const sobe = await achar(pg, 'TRILHA SOBE');
  assert.equal(fumaca.linhaDaGrade, sobe.linhaDaGrade, `a Produção na linha da trilha: ${JSON.stringify([fumaca, sobe])}`);
  assert.ok(Math.abs(fumaca.y - sobe.y) <= 4, 'a Produção começa ao lado da trilha');
  assert.ok(!(await trechos(pg)).some((t) => t.divisao), 'sem partir a divisão');
  assert.equal(await pg.locator('.texto-escrita > p', { hasText: 'Fumaça no contra.' }).getAttribute('data-degrau'), '2');
  await capturar(pg, `07-degrau-1440-${tema}`);
  console.log(`  ✔ ${tema}: o elo liga a origem ao trecho criado; o degrau leva o vídeo à altura do áudio`);

  // "Marcar como arte" no áudio (P35, antes "Criar arte com este texto"): o selecionado do áudio vira arte no vídeo, na mesma altura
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
  await pg.click('.menu-da-folha .menu-item:has-text("Marcar como arte")');
  await pg.waitForTimeout(500);
  const arte = (await trechos(pg)).find((t) => t.tipo === 'arte');
  assert.equal(arte?.texto, 'NESTE SÁBADO');
  assert.equal(arte.coluna, 'video');
  // a altura do áudio já tem o vídeo do começo: a arte entra logo embaixo dele, sem partir a divisão
  assert.equal(arte.linhaDaGrade, (await achar(pg, 'NESTE SÁBADO,')).linhaDaGrade + 1, 'a arte logo embaixo do vídeo daquela altura');
  assert.equal((await achar(pg, 'Abre no fogo')).linhaDaGrade, (await achar(pg, 'NESTE SÁBADO,')).linhaDaGrade, 'o vídeo do começo fica no lugar');
  // a lista das artes nasce recolhida (#460): o texto da arte está nela, mesmo fora de vista
  assert.equal(await pg.locator('.artes-da-escrita').first().textContent().then((t) => t.includes('NESTE SÁBADO')), true, 'a arte entra na lista das artes');
  console.log(`  ✔ ${tema}: "Marcar como arte" no áudio leva o texto do áudio para uma arte no vídeo`);

  // "Mover para o vídeo": o trecho vai para a outra coluna com o "?", e o "?" fica quando o cursor sai
  await recomecar(pg);
  await pg.waitForTimeout(300);
  await cliqueDireitoEm(pg, 'TRILHA SOBE');
  await pg.click('.menu-da-folha .menu-item:has-text("Mover para o vídeo")');
  await pg.waitForTimeout(400);
  await selecionar(pg, 'Abre no fogo');
  await pg.waitForTimeout(400);
  const movido = pg.locator('.texto-escrita > p', { hasText: 'TRILHA SOBE' });
  assert.equal(await movido.getAttribute('data-coluna'), 'video', 'o trecho foi para o vídeo');
  assert.notEqual(await movido.getAttribute('data-confirmado'), 'true', 'o "?" fica depois que o cursor sai');
  assert.ok((await pg.locator('.tipo-na-margem.palpite').count()) > 0, 'a margem mostra o palpite');
  console.log(`  ✔ ${tema}: o trecho que mudou de coluna fica com o "?"`);

  // a seleção presa à coluna: arrastar do áudio até a altura da sonora, passando pelo vídeo, seleciona só o áudio
  await recomecar(pg);
  await pg.waitForTimeout(300);
  const ini = await caixaDe(pg, 'NESTE SÁBADO');
  const zelia = await caixaDe(pg, '(Cap.77');
  const video = await caixaDe(pg, 'Abre no fogo');
  await pg.mouse.move(ini.x + 92, ini.y + 20);
  await pg.mouse.down();
  await pg.mouse.move(video.x + 200, zelia.y + 20, { steps: 8 });
  await pg.mouse.up();
  await pg.waitForTimeout(200);
  const pedacos = await pg.evaluate(() => [...document.querySelectorAll('.selecao-da-coluna')].map((x) => x.closest('p').dataset.coluna));
  assert.ok(pedacos.length >= 2 && pedacos.every((c) => c === 'audio'), `a seleção fica no áudio: ${JSON.stringify(pedacos)}`);
  await capturar(pg, `08-selecao-presa-1440-${tema}`);
  // P35 (teste de uso, 20/12): o Ctrl+U no áudio das colunas copia o selecionado para uma arte no vídeo, ao lado; o
  // áudio fica igual
  const audioAntes = await pg.locator('.texto-escrita > p[data-coluna="audio"]').allInnerTexts();
  await pg.keyboard.press('Control+u');
  await pg.waitForTimeout(300);
  assert.equal(await pg.locator('.texto-escrita > p[data-coluna="audio"] u.arte').count(), 0, 'o áudio não ganha o sublinhado da arte');
  assert.deepEqual(await pg.locator('.texto-escrita > p[data-coluna="audio"]').allInnerTexts(), audioAntes, 'o áudio fica igual');
  const origem = await achar(pg, 'NESTE SÁBADO');
  const daCopia = (await trechos(pg)).find((t) => t.coluna === 'video' && t.tipo === 'arte' && t.texto.includes('SÁBADO'));
  assert.ok(daCopia && daCopia.linhaDaGrade === origem.linhaDaGrade, `a cópia em arte no vídeo, ao lado do áudio: ${JSON.stringify({ daCopia, origem })}`);
  console.log(`  ✔ ${tema}: a seleção que começa no áudio fica no áudio, e o Ctrl+U copia o selecionado para uma arte no vídeo`);

  // a sugestão: a seleção curta no áudio ganha "Criar arte no vídeo?"
  await recomecar(pg);
  await pg.waitForTimeout(300);
  await selecionar(pg, 'OITO CHURRASQUEIROS', 'OITO CHURRASQUEIROS'.length);
  await pg.waitForSelector('.sugestao-da-arte');
  assert.match(await pg.locator('.sugestao-da-arte').innerText(), /Letreiro\?[\s\S]*Criar arte no vídeo/);
  await semUnha(pg, 'a sugestão da arte');
  await capturar(pg, `09-sugestao-da-arte-1440-${tema}`);
  await pg.click('.sugestao-da-arte .ligar-sug');
  await pg.waitForTimeout(400);
  assert.equal((await trechos(pg)).find((t) => t.tipo === 'arte')?.texto, 'OITO CHURRASQUEIROS');
  assert.equal(await pg.locator('.sugestao-da-arte').count(), 0);
  console.log(`  ✔ ${tema}: a seleção curta no áudio sugere "Criar arte no vídeo?"`);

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
  assert.deepEqual(await pg.locator('.escolha-da-celula .menu-item .menu-texto').allInnerTexts(), ['Edição', 'Arte', 'Produção', 'Design']);
  await semUnha(pg, 'a escolha da célula');
  await capturar(pg, `04-celula-vazia-1440-${tema}`);
  await pg.keyboard.press('Tab');
  await pg.waitForSelector('.escolha-da-celula', { state: 'detached' });
  assert.equal(await pg.locator('.texto-escrita > p', { hasText: 'close nas mãos' }).getAttribute('data-confirmado'), 'true');
  console.log(`  ✔ ${tema}: a célula vazia aceita o clique, e o Tab confirma o tipo`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** O celular (390 px, em pé, só o texto corrido) e o celular deitado (844×390): o TC no vídeo, e as colunas como no protótipo. */
async function rodadaPequena(navegador, url, id, tema, largura, altura) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, isMobile: true, hasTouch: true, colorScheme: tema === 'claro' ? 'light' : 'dark', deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}#/roteiros/${id}`);
  await pg.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita p');
  await recomecar(pg);
  const nome = `${largura}x${altura}`;
  // no celular em pé, a faixa da Dock não tem o Texto · Colunas: o roteiro fica no texto corrido (Jean, 19/12)
  if (largura <= 600) {
    assert.equal(await pg.locator('[data-dock-ver]').count(), 0, `${nome}: em pé, sem as Colunas na Dock`);
    assert.equal(await pg.locator('.texto-escrita').getAttribute('data-visao'), 'texto', `${nome}: em pé, o texto corrido`);
    console.log(`  ✔ ${tema}: a ${nome}, só o texto corrido`);
    assert.deepEqual(erros, []);
    return ctx.close();
  }
  await verComo(pg, 'colunas', { toque: true });
  await pg.waitForSelector('.texto-escrita[data-visao="colunas"] > p[data-coluna]');
  await pg.waitForTimeout(600);
  const grade = await pg.evaluate(() => getComputedStyle(document.querySelector('.texto-escrita')).display);
  const tcs = await tcsEPares(pg);
  assert.deepEqual(tcs.map((t) => t.tc), ['00:03:59:00', '00:12:20:00'], `${nome}: os TCs no vídeo`);
  assert.ok(tcs.every((t) => t.visivel), `${nome}: os TCs à vista`);
  const relogio = await pg.locator('.texto-escrita > p[data-tipo="sonora"] .tc-no-video-ja').first().evaluate((f) => getComputedStyle(f).fontSize);
  assert.equal(relogio, '0px', `${nome}: na fala, só o relógio`);
  assert.equal(grade, 'grid', 'deitado, as duas colunas');
  const zelia = await caixaDe(pg, '(Cap.77');
  assert.ok(tcs[0].x < zelia.x, 'o TC na margem do vídeo');
  for (const t of tcs) assert.ok(Math.abs(t.meio - t.relogio) <= 3 || t.meio > t.relogio, `o TC na linha da sonora: ${JSON.stringify(t)}`);
  await semUnha(pg, `as colunas a ${nome}`);
  await capturar(pg, `10-colunas-${nome}-${tema}`);
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await pg.locator('.texto-escrita > p', { hasText: '(Cap.77' }).first().evaluate((x) => x.scrollIntoView({ block: 'center' }));
  await pg.waitForTimeout(300);
  await capturar(pg, `11-colunas-tc-${nome}-${tema}`);
  console.log(`  ✔ ${tema}: a ${nome}, o TC no vídeo e as duas colunas`);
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
    await novoRoteiroNaEscrita(pg);
    await pg.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    const id = /#\/roteiros\/([\w-]+)$/.exec(pg.url())[1];
    await pg.keyboard.type('Começo.', { delay: 5 });
    await pg.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
    await ctx.close();
    for (const tema of ['claro', 'escuro']) {
      await rodada(navegador, s.url, id, tema);
      await rodadaPequena(navegador, s.url, id, tema, 390, 844);
      await rodadaPequena(navegador, s.url, id, tema, 844, 390);
    }
    console.log('✔ as colunas: o menu cruzado, o elo e o degrau, o criar arte do áudio, o palpite, a seleção presa, o Alt+clique, a célula vazia e o TC no vídeo, também no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
