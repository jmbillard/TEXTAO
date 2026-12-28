// Ponta a ponta do ver o Roteiro sendo escrito (#193): Texto | Colunas, a Folha e o .docx igual a ele. Rodado à
// parte do vitest: `PARTE=colunas npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso. A Marina (redatora, claro) escreve um roteiro com o "/" e o Ctrl+U; a Bia (coordenação, escuro) abre o mesmo
// roteiro na sala ao vivo. A Marina passa para "Colunas": os trechos andam até a coluna deles (FLIP), o vídeo à
// esquerda, o áudio à direita, a locação na linha inteira. Ela escreve nas colunas e a Bia, no texto, recebe; a Bia
// troca o tipo de um trecho (Tab) e ele muda de coluna na folha da Marina. A Folha (Ctrl+Shift+L e o botão)
// esconde tudo menos a folha, com Arial 11, a locução em caixa alta, a arte sublinhada em negrito, a sonora em negrito e
// a locação sublinhada; o "/" continua; em colunas, é a tabela de bordas pretas. O .docx baixado sai igual, em texto e
// em colunas. Com o movimento reduzido, a troca vai direto, sem animação. Claro e escuro, sem "unha" e sem ✓ verde.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=colunas npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e os vídeos da troca texto ↔ colunas e da entrada na Folha.
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const JSZip = require('jszip');
const { semCheckVerde, semUnha } = require('../coerencia.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

const { LIA, MARINA, modoFolha, subirEscrita, verComo } = require('./comum.cjs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=colunas npm run e2e:escrita');
  process.exit(2);
}

const BIA = 'bia.prado@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'colunas-e-folha-1';
const TAMANHO = { width: 1280, height: 860 };

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function abrir(navegador, url, email, tema, { nomeDoVideo, reduzido } = {}) {
  const video = CAPTURAS && nomeDoVideo ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: TAMANHO } } : {};
  const ctx = await navegador.newContext({
    viewport: TAMANHO,
    colorScheme: tema,
    acceptDownloads: true,
    ...(reduzido ? { reducedMotion: 'reduce' } : {}),
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': email },
    ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}),
    ...video,
  });
  // o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${ID}`);
  await liberada(p);
  return { ctx, p, erros, nomeDoVideo };
}
const liberada = (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
/** Os trechos na ordem do documento, com a coluna (nas colunas) e o lugar na tela. */
const trechos = (p) =>
  p.evaluate(() => {
    const els = [...document.querySelectorAll('.texto-escrita > p')];
    return els.map((el) => {
      const c = el.cloneNode(true);
      c.querySelectorAll('.collaboration-cursor__caret').forEach((x) => x.remove());
      const r = el.getBoundingClientRect();
      return { texto: c.textContent, tipo: el.dataset.tipo, coluna: el.dataset.coluna ?? null, x: Math.round(r.left), w: Math.round(r.width), y: Math.round(r.top) };
    });
  });
const esperarTextos = async (p, esperado, oQue) => {
  try {
    await p.waitForFunction(
      (e) =>
        JSON.stringify(
          [...document.querySelectorAll('.texto-escrita > p')].map((el) => {
            const c = el.cloneNode(true);
            c.querySelectorAll('.collaboration-cursor__caret').forEach((x) => x.remove());
            return c.textContent;
          }),
        ) === JSON.stringify(e),
      esperado,
      { timeout: 8000 },
    );
  } catch {
    assert.fail(`${oQue}: esperava ${JSON.stringify(esperado)}, está ${JSON.stringify((await trechos(p)).map((t) => t.texto))}`);
  }
};
/** Põe o cursor no fim do trecho n (0 é o primeiro; -1, o último) e espera o editor ler. */
const noFimDo = async (p, n) => {
  await p.evaluate((i) => {
    const alvo = [...document.querySelectorAll('.texto-escrita > p')].at(i);
    const sel = getSelection();
    const r = document.createRange();
    r.selectNodeContents(alvo);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    alvo.closest('.texto-escrita').focus();
  }, n);
  await p.waitForFunction((i) => {
    const { view, state } = document.querySelector('.texto-escrita').editor;
    const { empty, $from } = state.selection;
    const alvo = [...document.querySelectorAll('.texto-escrita > p')].at(i);
    return empty && $from.depth > 0 && view.nodeDOM($from.before()) === alvo && $from.parentOffset === $from.parent.content.size;
  }, n);
};
/** Seleciona um pedaço do texto de um trecho (para o Ctrl+U na frase) e espera o editor ler. */
const selecionar = async (p, n, pedaco) => {
  await p.evaluate(
    ([i, t]) => {
      const alvo = [...document.querySelectorAll('.texto-escrita > p')].at(i);
      const no = [...alvo.childNodes].find((x) => x.nodeType === 3 && x.nodeValue.includes(t)) ?? alvo.firstChild;
      const ini = no.nodeValue.indexOf(t);
      const r = document.createRange();
      r.setStart(no, ini);
      r.setEnd(no, ini + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      alvo.closest('.texto-escrita').focus();
    },
    [n, pedaco],
  );
  await p.waitForFunction((t) => {
    const { doc, selection } = document.querySelector('.texto-escrita').editor.state;
    return doc.textBetween(selection.from, selection.to) === t;
  }, pedaco);
};
/** Um trecho novo, com o comando do "/" (vazio: o palpite pelo texto). */
async function trecho(p, comando, texto) {
  if (comando) {
    await p.keyboard.type(`/${comando}`, { delay: 15 });
    await p.waitForSelector(`.menu-da-barra .menu-item.ativo[data-comando="${comando}"]`);
    await p.keyboard.press('Enter');
  }
  await p.keyboard.type(texto, { delay: 6 });
}
const capturar = async (p, nome, inteira = false) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(700);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
};
const fechar = async ({ ctx, p, nomeDoVideo }) => {
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho && nomeDoVideo) renameSync(caminho, join(CAPTURAS, `${nomeDoVideo}.webm`));
};
/** Quantos trechos estão andando agora (a animação do FLIP). */
const andando = (p) => p.evaluate(() => [...document.querySelectorAll('.texto-escrita > p')].filter((el) => el.getAnimations().length).length);
/** O .docx baixado: os parágrafos (com a tabela, se houver) e o XML do corpo. */
async function baixarDocx(p, botao) {
  const [download] = await Promise.all([p.waitForEvent('download'), p.click(botao)]);
  const zip = await JSZip.loadAsync(readFileSync(await download.path()));
  const xml = await zip.file('word/document.xml').async('string');
  return { nome: download.suggestedFilename(), xml };
}

/** Uma saída do "···" (#460): abre o menu, escolhe a linha e devolve o arquivo baixado. */
async function baixarDoMenu(p, saida) {
  await p.click('.escrita-menu .mais-acoes');
  await p.waitForSelector('.escrita-menu .menu');
  const [download] = await Promise.all([p.waitForEvent('download'), p.click(`.escrita-menu [data-saida="${saida}"]`)]);
  const arquivo = readFileSync(await download.path());
  if (saida !== 'docx') return { nome: download.suggestedFilename(), texto: arquivo.toString('utf8') };
  const zip = await JSZip.loadAsync(arquivo);
  return { nome: download.suggestedFilename(), xml: await zip.file('word/document.xml').async('string') };
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(LIA)('/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: BIA }) })).status, 200);
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Desafio da Brasa, a final' }) })).status, 201);

  const navegador = await chromium.launch();
  try {
    // a Marina escreve o roteiro com o "/" e o Ctrl+U
    const marina = await abrir(navegador, s.url, MARINA, 'light', { nomeDoVideo: 'colunas-e-folha-marina' });
    await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await trecho(marina.p, 'locacao', 'Galpão da final');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, 'edicao', 'Abre no fogo acendendo; close na brasa. Do bruto: \\\\srv-promo\\brutos\\CAM_A_014.mxf aos 1\'20\'\'');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, '', 'TRILHA: batida da casa entrando junto com o fogo.');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, 'locucao', 'neste sábado, a brasa decide.');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, 'arte', 'DESAFIO DA BRASA');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, 'locucao', 'oito churrasqueiros. um só título.');
    await selecionar(marina.p, -1, 'oito churrasqueiros');
    await marina.p.keyboard.press('Control+u');
    await noFimDo(marina.p, -1);
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, '', 'Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa, não! 00:12:41:08');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, 'locacao', 'Bancada dos jurados');
    await marina.p.keyboard.press('Enter');
    await trecho(marina.p, '', 'E A FINAL TEM JURADO NOVO NA BANCADA.');
    await salvou(marina.p);
    const escritos = (await trechos(marina.p)).map((t) => `${t.tipo}: ${t.texto}`);
    assert.equal(escritos.length, 9, `nove trechos: ${JSON.stringify(escritos)}`);
    if (process.env.DEPURAR) console.log(escritos);
    assert.deepEqual(
      (await trechos(marina.p)).map((t) => t.tipo),
      ['locacao', 'edicao', 'trilha', 'locucao', 'arte', 'locucao', 'sonora', 'locacao', 'locucao'],
    );
    await capturar(marina.p, '01-texto-claro');
    console.log('ok: o roteiro escrito com o "/" e o Ctrl+U');

    // a cabeça da folha como no protótipo: o estado em cima, o título 30 px abaixo
    const cabecaDaFolha = async (p) => {
      // o título entra animado: mede depois de parar
      await p.locator('.folha-escrita-cabeca').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
      return p.evaluate(() => {
        const topo = (q) => Math.round(document.querySelector(q).getBoundingClientRect().top);
        return { estado: topo('.folha-escrita-sobre') - topo('.folha-escrita-cabeca'), titulo: topo('.folha-escrita-titulo') - topo('.folha-escrita-sobre') };
      });
    };
    // o Texto | Colunas mora na Dock (a Dock na web, 19/12): o seletor de baixo do título sai de vista, e a Folha é o
    // expandir no canto da folha. Cada opção com o nome no aria-label e a dica; o .docx está no "···"
    const seletor = async (p) =>
      p.evaluate(() => {
        const grupos = [...document.querySelectorAll('[role="radiogroup"]:has([data-dock-ver])')];
        return {
          grupos: grupos.length,
          antigoAVista: [...document.querySelectorAll('.escrita-ver')].some((e) => e.getBoundingClientRect().height > 0),
          opcoes: [...(grupos[0]?.querySelectorAll('[role="radio"]') ?? [])].map((b) => ({
            id: b.dataset.dockVer,
            marcada: b.getAttribute('aria-checked') === 'true',
            nome: b.getAttribute('aria-label'),
            dica: !!(b.getAttribute('data-dica') || b.getAttribute('title')),
          })),
          docxNaCabeca: !!document.querySelector('.folha-escrita-cabeca .escrita-ver-docx, .folha-escrita-cabeca button[data-saida]'),
          lembrado: document.body.innerText.toLowerCase().includes('lembrado'),
        };
      });
    const noTexto = await seletor(marina.p);
    assert.equal(noTexto.grupos, 1, 'um seletor só, na Dock');
    assert.equal(noTexto.antigoAVista, false, 'o seletor de baixo do título sai de vista');
    assert.deepEqual(
      noTexto.opcoes.map((o) => [o.id, o.nome, o.marcada, o.dica]),
      [
        ['texto', 'Texto', true, true],
        ['colunas', 'Colunas', false, true],
      ],
      'Texto e Colunas na Dock',
    );
    assert.equal(await marina.p.locator('.expandir-a-folha[aria-pressed="false"]').count(), 1, 'a Folha é o expandir no canto da folha');
    assert.deepEqual(await cabecaDaFolha(marina.p), { estado: 0, titulo: 30 }, 'o estado em cima, o título 30 px abaixo');
    assert.equal(noTexto.docxNaCabeca, false, 'o .docx não fica na cabeça (ele mora no "···")');
    assert.equal(noTexto.lembrado, false, 'sem o "lembrado"');
    console.log('ok: o Texto | Colunas na Dock, a Folha no expandir, sem o .docx na cabeça');

    // a Bia (escuro) chega pela sala
    const bia = await abrir(navegador, s.url, BIA, 'dark', { nomeDoVideo: 'colunas-e-folha-bia' });
    const textos = (await trechos(marina.p)).map((t) => t.texto);
    await esperarTextos(bia.p, textos, 'a Bia recebe o texto');

    // Colunas: os trechos andam até a coluna deles
    await marina.p.evaluate(() => scrollTo(0, 0));
    await marina.p.click('[data-dock-ver="colunas"]');
    assert.ok((await andando(marina.p)) > 0, 'a troca anda (FLIP)');
    await marina.p.waitForFunction(() => [...document.querySelectorAll('.texto-escrita > p')].every((el) => !el.getAnimations().length), null, { timeout: 4000 });
    assert.deepEqual((await seletor(marina.p)).opcoes.map((o) => [o.id, o.marcada]), [['texto', false], ['colunas', true]], 'nas colunas, a escolhida é a das colunas');
    assert.equal((await seletor(marina.p)).lembrado, false, 'a troca não diz "lembrado"');
    assert.deepEqual(await cabecaDaFolha(marina.p), { estado: 0, titulo: 30 }, 'nas colunas, a mesma cabeça');
    const nas = await trechos(marina.p);
    assert.deepEqual(
      nas.map((t) => t.coluna),
      ['linha', 'video', 'audio', 'audio', 'video', 'audio', 'audio', 'linha', 'audio'],
    );
    const video = nas.filter((t) => t.coluna === 'video');
    const audio = nas.filter((t) => t.coluna === 'audio');
    const linha = nas.filter((t) => t.coluna === 'linha');
    assert.ok(video.every((v) => audio.every((a) => v.x < a.x)), 'o vídeo à esquerda do áudio');
    assert.ok(linha.every((l) => l.w > video[0].w + audio[0].w - 4), 'a locação na linha inteira');
    // o vídeo e o áudio do mesmo grupo lado a lado: a edição e a trilha na mesma altura
    assert.equal(nas[1].y, nas[2].y, 'a edição e a trilha lado a lado');
    assert.equal(await marina.p.locator('.texto-escrita .celula-vazia').count(), 1, 'o grupo da bancada não tem vídeo: a célula vazia');
    // o rótulo do tipo vai junto, no começo do trecho
    const rotulos = await marina.p.evaluate(() => [...document.querySelectorAll('.tipo-na-margem')].map((b) => Math.round(b.getBoundingClientRect().left)));
    assert.ok(rotulos[2] > rotulos[1] + 200, 'o rótulo da trilha está na coluna do áudio');
    await semUnha(marina.p, 'as colunas (claro)');
    await capturar(marina.p, '02-colunas-claro');
    console.log('ok: as colunas, com a locação na linha inteira e a animação');

    // escrever nas colunas é escrever no texto: a Bia, no texto, recebe
    await noFimDo(marina.p, 3);
    await marina.p.keyboard.type(' E É AO VIVO.', { delay: 10 });
    textos[3] = `${textos[3]} E É AO VIVO.`;
    await esperarTextos(bia.p, textos, 'a Bia, no texto, recebe o que a Marina escreve nas colunas');
    // a Bia troca o tipo da trilha para produção (o Tab abre o menu do tipo, P8; o 7 é a produção): na folha da Marina,
    // ele muda para o vídeo
    await noFimDo(bia.p, 2);
    await bia.p.keyboard.press('Tab'); // confirma a trilha
    await bia.p.keyboard.press('Tab');
    await bia.p.waitForSelector('.menu-do-tipo');
    await bia.p.keyboard.press('7');
    await marina.p.waitForFunction(() => document.querySelectorAll('.texto-escrita > p')[2]?.dataset.coluna === 'video', null, { timeout: 8000 });
    // e volta para a trilha
    for (let i = 0; i < 2; i++) await bia.p.keyboard.press('Shift+Tab');
    await marina.p.waitForFunction(() => document.querySelectorAll('.texto-escrita > p')[2]?.dataset.coluna === 'audio', null, { timeout: 8000 });
    console.log('ok: escrever nas colunas é o mesmo documento, também na sala');

    // a Bia também vê em colunas (escuro)
    await bia.p.evaluate(() => scrollTo(0, 0));
    await verComo(bia.p, 'colunas');
    await bia.p.waitForFunction(() => document.querySelectorAll('.texto-escrita > p[data-coluna]').length === 9);
    await semUnha(bia.p, 'as colunas (escuro)');
    await semCheckVerde(bia.p, 'a folha');
    await capturar(bia.p, '03-colunas-escuro');

    // a Bia comenta um trecho (#192): na folha, o grifo; na Folha, vira uma bolinha com o número
    const comentou = await como(BIA)(`/roteiros/${ID}/comentarios`, { method: 'POST', body: JSON.stringify({ texto: 'Dá para tirar este pedaço?', ancora: { trecho: 'um só título', antes: 'oito churrasqueiros. ', depois: '.', pos: 0 } }) });
    assert.equal(comentou.status, 201);
    await marina.p.waitForSelector('.texto-escrita .comentario-trecho', { timeout: 8000 });

    // a Folha, em colunas: Ctrl+Shift+L com o cursor no texto
    await noFimDo(marina.p, -1);
    await marina.p.keyboard.press('Control+Shift+L');
    await marina.p.waitForSelector('.pagina-escrita.modo-folha');
    // a troca anda na transição da página (sem pulo seco)
    assert.ok(await marina.p.evaluate(() => document.getAnimations().some((a) => String(a.effect?.pseudoElement ?? '').startsWith('::view-transition'))), 'a Folha entra numa transição');
    await marina.p.waitForTimeout(600);
    const escondidos = await marina.p.evaluate(() =>
      ['.escrita-barra', '.escrita-lado', '.rodape-da-escrita', '.margem-dos-tipos', '.escrita-ver', '.botao-atalhos', '.topo'].filter((q) => {
        const el = document.querySelector(q);
        return el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none';
      }),
    );
    assert.deepEqual(escondidos, [], 'na Folha, só a folha');
    const tabela = await marina.p.evaluate(() => {
      const ps = [...document.querySelectorAll('.texto-escrita > p')];
      const c = (el) => getComputedStyle(el);
      return {
        fonte: c(ps[3]).fontFamily,
        tamanho: c(ps[3]).fontSize,
        borda: c(ps[1]).borderTopColor,
        bordaLargura: c(ps[1]).borderTopWidth,
        locucao: c(ps[3]).textTransform,
        sonora: c(ps[6]).fontWeight,
        locacao: c(ps[0]).textDecorationLine,
        arte: c(ps[5].querySelector('u.arte')).fontWeight,
        arteSublinhada: c(ps[5].querySelector('u.arte')).textDecorationLine,
      };
    });
    assert.match(tabela.fonte, /^Arial/);
    assert.equal(tabela.tamanho, '14.6667px', 'Arial 11');
    assert.equal(tabela.borda, 'rgb(0, 0, 0)', 'as bordas pretas');
    assert.equal(tabela.bordaLargura, '1px');
    assert.equal(tabela.locucao, 'uppercase');
    assert.equal(tabela.sonora, '700');
    assert.equal(tabela.locacao, 'underline');
    assert.equal(tabela.arte, '700');
    assert.equal(tabela.arteSublinhada, 'underline');
    const comentario = await marina.p.evaluate(() => {
      const el = [...document.querySelectorAll('.texto-escrita .comentario-trecho')].at(-1);
      const ponto = getComputedStyle(el, '::after');
      return { fundo: getComputedStyle(el).backgroundColor, ponto: ponto.content, largura: ponto.width, baloes: [...document.querySelectorAll('.balao-comentario')].filter((b) => b.getBoundingClientRect().height > 0).length };
    });
    // todo comentário numerado (19/12): na Folha, a bolinha leva o número dele
    assert.deepEqual(comentario, { fundo: 'rgba(0, 0, 0, 0)', ponto: '"1"', largura: '15px', baloes: 0 }, 'na Folha, o comentário é uma bolinha com o número');
    await semUnha(marina.p, 'a Folha em colunas', '.folha-escrita *, .escrita-barra *, .folha-escrita, .dock-do-editor *');
    await capturar(marina.p, '04-folha-colunas-claro', true);
    // o "/" continua na Folha
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('/son', { delay: 20 });
    await marina.p.waitForSelector('.menu-da-barra .menu-item.ativo[data-comando="sonora"]');
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('Seu Tião, da Bancada: a brasa não perdoa.', { delay: 5 });
    await marina.p.waitForFunction(() => [...document.querySelectorAll('.texto-escrita > p')].at(-1)?.dataset.tipo === 'sonora');
    textos.push('Seu Tião, da Bancada: a brasa não perdoa.');
    await esperarTextos(bia.p, textos, 'o que se escreve na Folha chega à Bia');
    console.log('ok: a Folha em colunas é a tabela de bordas pretas, e o "/" continua');

    // na Folha, a Dock continua à vista com o Texto | Colunas, e o expandir vira o sair (a Dock na web, 19/12: a barra
    // "Sair da Folha" do app sai); sem o .docx, que mora no "···"
    const naFolha = await marina.p.evaluate(() => ({
      barraAntiga: [...document.querySelectorAll('.sair-da-folha')].some((e) => e.getBoundingClientRect().height > 0),
      opcoes: [...document.querySelectorAll('[data-dock-ver]')].map((o) => ({ id: o.dataset.dockVer, marcada: o.getAttribute('aria-checked') === 'true' })),
      sair: document.querySelector('.expandir-a-folha')?.getAttribute('aria-label'),
      tecla: document.querySelector('.expandir-a-folha')?.getAttribute('data-dica') ?? document.querySelector('.expandir-a-folha')?.getAttribute('title') ?? '',
      docx: !!document.querySelector('.dock-do-editor [data-saida]'),
    }));
    assert.deepEqual(
      { ...naFolha, tecla: /Ctrl\+Shift\+L/.test(naFolha.tecla) },
      { barraAntiga: false, opcoes: [{ id: 'texto', marcada: false }, { id: 'colunas', marcada: true }], sair: 'Sair do modo Folha', tecla: true, docx: false },
      'na Folha, a Dock com as colunas escolhidas e o expandir que sai, com o atalho',
    );
    await capturar(marina.p, '04b-barra-da-folha-claro');
    console.log('ok: na Folha, a Dock com o texto corrido ou as colunas e o expandir que sai');

    // o .docx da Folha em colunas, pelo "···": a tabela, e as outras saídas do menu
    // 19/12/2026: sair da Folha não faz a folha pousar de novo (a animação de chegada não recomeça) e o trecho do alto
    // da tela fica na mesma altura
    // o trecho pela ordem: a folha refaz os trechos ao sair, e uma marca posta à mão não ficaria
    const { noAlto, qual } = await marina.p.evaluate(() => {
      const ps = [...document.querySelectorAll('.texto-escrita > p')];
      const i = ps.findIndex((x) => x.getBoundingClientRect().bottom > 0);
      return { noAlto: ps[i].getBoundingClientRect().top, qual: i };
    });
    await marina.p.click('.expandir-a-folha');
    await marina.p.waitForSelector('.pagina-escrita:not(.modo-folha)');
    const aoSair = await marina.p.evaluate((qual) => ({
      pousando: document.querySelector('.folha-escrita').getAnimations().filter((a) => a.playState === 'running' && /pousar|entrar/.test(a.animationName ?? '')).length,
      topo: document.querySelectorAll('.texto-escrita > p')[qual]?.getBoundingClientRect().top,
      rolagem: scrollY,
    }), qual);
    assert.equal(aoSair.pousando, 0, 'ao sair da Folha, a folha não pousa de novo');
    if (aoSair.rolagem > 0) assert.ok(Math.abs(aoSair.topo - noAlto) <= 2, `o trecho do alto fica no lugar (${noAlto} → ${aoSair.topo})`);
    await marina.p.evaluate(() => scrollTo(0, 0));
    await marina.p.click('.escrita-menu .mais-acoes');
    await marina.p.waitForSelector('.escrita-menu .menu');
    const itens = await marina.p.evaluate(() => [...document.querySelectorAll('.escrita-menu .menu [role="menuitem"]')].map((i) => ({ saida: i.dataset.saida ?? 'descartar', texto: i.innerText.trim().replace(/\s+/g, ' ') })));
    assert.deepEqual(itens.map((i) => i.saida), ['docx', 'pdf', 'lista', 'json', 'descartar'], 'o "···": Word, PDF, lista, dados e o descartar');
    // 19/12/2026: uma linha por item; o arquivo e o que ele leva na dica
    assert.deepEqual(itens.map((i) => i.texto), ['Roteiro em Word', 'Imprimir ou salvar em PDF', 'Copiar lista de artes', 'Dados do roteiro', 'Descartar o roteiro']);
    const dicas = await marina.p.evaluate(() => [...document.querySelectorAll('.escrita-menu .menu [data-saida]')].map((i) => i.getAttribute('data-dica') ?? i.getAttribute('title') ?? ''));
    assert.match(dicas[0], /\.docx: igual à Folha, em colunas/);
    assert.match(dicas[3], /\.json: os trechos, os tipos e a claquete, para outro programa/);
    assert.equal(await marina.p.evaluate(() => document.querySelectorAll('.escrita-menu .menu-sep').length >= 1 && /Exportar/i.test(document.querySelector('.exportar-no-menu-titulo')?.textContent ?? '')), true, 'o título "Exportar" e o separador');
    await capturar(marina.p, '04c-mais-claro');
    await marina.p.keyboard.press('Escape');
    const emColunas = await baixarDoMenu(marina.p, 'docx');
    assert.match(emColunas.nome, /\.docx$/);
    assert.match(emColunas.xml, /<w:tbl>/);
    assert.match(emColunas.xml, /NESTE SÁBADO, A BRASA DECIDE\. E É AO VIVO\./);
    assert.match(emColunas.xml, /w:color="000000"/);
    const dados = await baixarDoMenu(marina.p, 'json');
    assert.match(dados.nome, /\.json$/);
    assert.match(JSON.parse(dados.texto).texto.completo, /neste sábado/i, 'os dados do roteiro, em JSON');
    // #460: o "Copiar lista de artes" põe a lista na área de transferência, e o "Imprimir ou salvar em PDF" abre a impressão
    await marina.p.evaluate(() => {
      window.__copiado = null;
      window.__impressoes = 0;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => ((window.__copiado = t), Promise.resolve()) } });
      window.print = () => void window.__impressoes++;
    });
    for (const saida of ['lista', 'pdf']) {
      await marina.p.click('.escrita-menu .mais-acoes');
      await marina.p.waitForSelector('.escrita-menu .menu');
      await marina.p.click(`.escrita-menu [data-saida="${saida}"]`);
    }
    await marina.p.waitForFunction(() => window.__copiado !== null && window.__impressoes === 1, null, { timeout: 3000 });
    assert.equal(typeof (await marina.p.evaluate(() => window.__copiado)), 'string', 'a lista de artes copiada');
    assert.equal(await marina.p.locator('.escrita-menu .menu:not([inert])').count(), 0, 'o menu fecha depois de cada saída');
    console.log('ok: o .docx em colunas é a tabela, e o "···" leva os dados (.json), a lista de artes e a impressão');

    // a Folha em texto corrido: dentro da Folha, a Dock troca as colunas pelo texto, sem sair
    await modoFolha(marina.p, true);
    await marina.p.click('[data-dock-ver="texto"]');
    await marina.p.waitForFunction(() => !document.querySelector('.texto-escrita > p[data-coluna]'));
    assert.equal(await marina.p.locator('.pagina-escrita.modo-folha').count(), 1, 'trocar o texto na Folha não tira da Folha');
    const corrido = await marina.p.evaluate(() => {
      const ps = [...document.querySelectorAll('.texto-escrita > p')];
      return { borda: getComputedStyle(ps[1]).borderTopWidth, fichaPasta: getComputedStyle(ps[1].querySelector('.ficha-do-texto-pasta') ?? ps[1]).display };
    });
    assert.equal(corrido.borda, '0px', 'no texto, sem tabela');
    assert.equal(corrido.fichaPasta, 'inline', 'o caminho inteiro do arquivo, como no .docx');
    await capturar(marina.p, '05-folha-texto-claro', true);
    await marina.p.click('[data-dock-ver="colunas"]');
    await marina.p.waitForFunction(() => !!document.querySelector('.texto-escrita > p[data-coluna]'));
    await marina.p.click('[data-dock-ver="texto"]');
    await marina.p.waitForFunction(() => !document.querySelector('.texto-escrita > p[data-coluna]'));
    await modoFolha(marina.p, false);
    const emTexto = await baixarDoMenu(marina.p, 'docx');
    assert.doesNotMatch(emTexto.xml, /<w:tbl>/);
    assert.match(emTexto.xml, /NESTE SÁBADO, A BRASA DECIDE\. E É AO VIVO\./);
    assert.match(emTexto.xml, /OITO CHURRASQUEIROS/);
    console.log('ok: a Folha em texto e o .docx igual');

    // a Bia na Folha (escuro), em colunas
    await bia.p.keyboard.press('Control+Shift+L');
    await bia.p.waitForSelector('.pagina-escrita.modo-folha');
    await capturar(bia.p, '06-folha-colunas-escuro', true);
    await modoFolha(bia.p, false);
    await bia.p.evaluate(() => scrollTo(0, 0));
    await verComo(bia.p, 'texto');
    await modoFolha(bia.p, true);
    await capturar(bia.p, '07-folha-texto-escuro', true);
    await semCheckVerde(bia.p, 'a folha');

    assert.deepEqual(marina.erros, []);
    assert.deepEqual(bia.erros, []);
    await Promise.all([salvou(marina.p), bia.p.waitForTimeout(300)]);
    await fechar(marina);
    await fechar(bia);

    // com o movimento reduzido, a troca vai direto
    const quieta = await abrir(navegador, s.url, MARINA, 'light', { reduzido: true });
    await quieta.p.click('[data-dock-ver="colunas"]');
    assert.equal(await andando(quieta.p), 0, 'sem a animação');
    await quieta.p.waitForFunction(() => document.querySelectorAll('.texto-escrita > p[data-coluna]').length === 10);
    await quieta.p.keyboard.press('Control+Shift+L');
    await quieta.p.waitForSelector('.pagina-escrita.modo-folha');
    // (com o movimento reduzido, a folha de estilos dá 0,01 ms a toda transição: conta só o que dura de verdade)
    const daFolha = await quieta.p.evaluate(() =>
      document.getAnimations().filter((a) => String(a.effect?.pseudoElement ?? '').startsWith('::view-transition') || Number(a.effect?.getComputedTiming().duration) > 1).length,
    );
    assert.equal(daFolha, 0, 'a Folha entra sem animação (nem a transição da página)');
    assert.deepEqual(quieta.erros, []);
    await quieta.ctx.close();
    console.log('ok: com o movimento reduzido, tudo vai direto');

    // no celular em pé, a faixa da Dock não tem as Colunas: o roteiro fica no texto corrido (Jean, 19/12); a Folha
    // cabe, sem rolar para o lado
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 800 }, colorScheme: 'dark', extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    const cel = await ctx.newPage();
    await cel.goto(`${s.url}#/roteiros/${ID}`);
    await liberada(cel);
    await cel.waitForSelector('.dock-faixa');
    assert.equal(await cel.locator('[data-dock-ver]').count(), 0, 'no celular em pé, sem as Colunas na Dock');
    assert.equal(await cel.locator('.texto-escrita').getAttribute('data-visao'), 'texto');
    const sobra = () => cel.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(await sobra(), 0, 'o texto no celular cabe');
    await capturar(cel, '08-colunas-celular-escuro');
    await modoFolha(cel, true);
    assert.equal(await sobra(), 0, 'a Folha no celular cabe');
    await capturar(cel, '09-folha-celular-escuro');
    await modoFolha(cel, false);
    // a faixa da Dock no celular: 44 px de toque
    const toques = await cel.evaluate(() => [...document.querySelectorAll('.dock-faixa button')].map((b) => Math.round(b.getBoundingClientRect().height)));
    assert.ok(toques.length && toques.every((h) => h >= 44), `a faixa da Dock no celular, 44 px (${toques})`);
    assert.deepEqual(await cabecaDaFolha(cel), { estado: 0, titulo: 30 }, 'no celular, a mesma cabeça');
    await capturar(cel, '10-seletor-celular-escuro');
    await ctx.close();
    console.log('ok: no celular, cabe');

    await descartar(navegador, s, como);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

/** O descartar (#231): o autor descarta o próprio roteiro sendo escrito pela lista (a lixeira do item) e pela folha (o
    menu do roteiro), com a caixinha do desfazer; o em branco some sozinho quando ele sai. No claro e no escuro, no
    computador e no celular. */
async function descartar(navegador, s, como) {
  const novo = async (id, titulo) => assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, ...(titulo ? { titulo } : {}) }) })).status, 201);
  const existe = async (id) => (await como(MARINA)(`/roteiros/${id}`)).status;
  const abrirComo = async (tema, viewport) => {
    const ctx = await navegador.newContext({ viewport, colorScheme: tema, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url: s.url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    return { ctx, p, erros };
  };
  const ficha = (p, titulo) => p.locator('.ficha-minha', { hasText: titulo });
  const caixinha = (p) => p.locator('.desfazer:not(.saindo)');

  // na lista (claro, computador): a lixeira do item, o desfazer e o descartar de vez
  await novo('descartar-lista-1', 'Rascunho que não vai');
  const a = await abrirComo('light', TAMANHO);
  await a.p.goto(`${s.url}#/redator`);
  await ficha(a.p, 'Rascunho que não vai').waitFor();
  await ficha(a.p, 'Rascunho que não vai').hover();
  await capturar(a.p, '11-descartar-lixeira-claro');
  await ficha(a.p, 'Rascunho que não vai').locator('.ficha-lixo').click();
  await caixinha(a.p).waitFor();
  assert.match(await caixinha(a.p).innerText(), /Rascunho que não vai descartado\./);
  await ficha(a.p, 'Rascunho que não vai').waitFor({ state: 'detached' });
  await capturar(a.p, '12-descartar-caixinha-claro');
  await caixinha(a.p).locator('.desfazer-botao').click();
  await ficha(a.p, 'Rascunho que não vai').waitFor();
  assert.equal(await existe('descartar-lista-1'), 200, 'o desfazer não pediu nada');
  await ficha(a.p, 'Rascunho que não vai').hover();
  await ficha(a.p, 'Rascunho que não vai').locator('.ficha-lixo').click();
  await caixinha(a.p).locator('.desfazer-fechar').click();
  for (let i = 0; i < 40 && (await existe('descartar-lista-1')) !== 410; i++) await a.p.waitForTimeout(100);
  assert.equal(await existe('descartar-lista-1'), 410, 'o × descarta de vez');
  console.log('ok: o descartar na lista, com o desfazer');

  // na folha (escuro, computador): o menu do roteiro; a folha volta à lista e a caixinha continua lá
  await novo('descartar-folha-1', 'Chamada que caiu');
  const b = await abrirComo('dark', TAMANHO);
  await b.p.goto(`${s.url}#/roteiros/descartar-folha-1`);
  await liberada(b.p);
  await b.p.click('.escrita-menu .mais-acoes');
  await b.p.locator('.escrita-descartar').waitFor();
  assert.match(await b.p.locator('.escrita-descartar').innerText(), /Descartar o roteiro/);
  await semUnha(b.p, 'o menu do roteiro (escuro)');
  await semCheckVerde(b.p, 'a folha');
  await capturar(b.p, '13-descartar-menu-escuro');
  await b.p.click('.escrita-descartar');
  await caixinha(b.p).waitFor();
  assert.match(await caixinha(b.p).innerText(), /Chamada que caiu descartado\./);
  await b.p.locator('.fila-topo').waitFor({ timeout: 5000 }); // a lista lê de novo ao voltar: o cabeçalho vem com a leitura
  assert.ok(await b.p.locator('.fila-topo').isVisible(), 'de volta à lista');
  assert.equal(await ficha(b.p, 'Chamada que caiu').count(), 0, 'fora da lista');
  await capturar(b.p, '14-descartar-caixinha-escuro');
  await caixinha(b.p).locator('.desfazer-botao').click();
  await ficha(b.p, 'Chamada que caiu').waitFor();
  assert.equal(await existe('descartar-folha-1'), 200);
  console.log('ok: o descartar na folha, com o desfazer');

  // o em branco some sozinho quando a pessoa sai dele
  await novo('em-branco-e2e-1');
  await b.p.goto(`${s.url}#/roteiros/em-branco-e2e-1`);
  await liberada(b.p);
  await b.p.waitForTimeout(300);
  await b.p.click('.escrita-voltar');
  await caixinha(b.p).waitFor();
  assert.match(await caixinha(b.p).innerText(), /O roteiro em branco foi descartado\./);
  await caixinha(b.p).locator('.desfazer-fechar').click();
  for (let i = 0; i < 40 && (await existe('em-branco-e2e-1')) !== 410; i++) await b.p.waitForTimeout(100);
  assert.equal(await existe('em-branco-e2e-1'), 410, 'o em branco saiu');
  // o que tem título não some
  await b.p.goto(`${s.url}#/roteiros/descartar-folha-1`);
  await liberada(b.p);
  await b.p.click('.escrita-voltar');
  await b.p.locator('.fila-topo').waitFor();
  await b.p.waitForTimeout(400);
  assert.equal(await caixinha(b.p).count(), 0, 'o roteiro com título não some');
  assert.deepEqual(a.erros, []);
  assert.deepEqual(b.erros, []);
  await a.ctx.close();
  await b.ctx.close();
  console.log('ok: o em branco some sozinho ao sair; o que tem título fica');

  // no celular (claro e escuro): o menu do roteiro cabe e descarta
  for (const tema of esquemasDaRodada()) {
    const c = await abrirComo(tema, { width: 390, height: 800 });
    await c.p.goto(`${s.url}#/roteiros/descartar-folha-1`);
    await liberada(c.p);
    await c.p.click('.escrita-menu .mais-acoes');
    await c.p.locator('.escrita-descartar').waitFor();
    assert.equal(await c.p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'o menu cabe no celular');
    const r = await c.p.locator('.escrita-descartar').boundingBox();
    assert.ok(r.x >= 0 && r.x + r.width <= 390, 'o descartar dentro da tela');
    await capturar(c.p, `15-descartar-menu-celular-${tema === 'light' ? 'claro' : 'escuro'}`);
    if (tema === 'dark') {
      await c.p.click('.escrita-descartar');
      await caixinha(c.p).waitFor();
      await capturar(c.p, '16-descartar-caixinha-celular-escuro');
    }
    assert.deepEqual(c.erros, []);
    await c.ctx.close();
  }
  console.log('ok: o descartar no celular');
}

module.exports = { rodar: principal };
