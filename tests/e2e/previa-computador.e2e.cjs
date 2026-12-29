// Ponta a ponta da prévia de filmes aberta no computador, rodado à parte do vitest: `npm run e2e:previa`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios), com a leitura por IA, o Postgres do
// Teable, o Teable e o Trello falsos: nada sai para a rede. Gera uma prévia fictícia em PDF com 8 colunas em cima
// (títulos longos) e a Sessão da Tarde embaixo, mais uma segunda página, sobe pelo seletor de arquivos e confere a página lida: a data que a
// leitura devolve como AAAA-MM-DD aparece como DD/MM (V1), a sessão "---" fica sem sessão e pede "qual sessão?" (V2), o
// filme lido duas vezes fica marcado como repetido (V5), e em 1440, 1280 e 1024 nada vaza do cartão, a página não rola
// de lado e o título não quebra no meio da palavra (V6). A troca de página passa pela transição (V21). Uma fileira por vez:
// a barra do pé passa as fileiras com o "Próxima ›" sem sair do lugar, até o "Resumo ›". Depois o Criar cards: um card por filme pronto, nenhum com "---" e
// o repetido uma vez só; com o Trello falso lento, a tela da criação conta "N de 8", cada card passa de esmaecido a
// inteiro, o recusado mostra o erro, e recarregar no meio volta à mesma tela. Por fim, quem não tem a permissão "Revisar e enviar filmes" vê a prévia sem corrigir nem
// enviar (V23). A ficha do filme (V3/V4): corrigir a data do sem data, tirar um filme (com o desfazer) e acrescentar o
// que a leitura não achou; o resumo e o Criar cards seguem a página corrigida. Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:previa
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { acimaDaBarra, caberiaACaixinha } = require('./no-pe.cjs');
const { subir } = require('./tour.e2e.cjs');
const { png, trelloFalso, ENV_TRELLO, NO_POSTGRES } = require('./filmes-celular.e2e.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:previa');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const LIA = 'lia.moraes@exemplo.com';
const BRUNO = 'bruno.teixeira@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const BANCO = [
  { __id: 'recKong01', titulo: 'Kong - A Ilha da Caveira', ano_de_producao: 2017 },
  { __id: 'recTardeUm', titulo: 'Tarde Ficticia Um', ano_de_producao: 2018 },
];
/** A exibição da semana da Sessão da Tarde gravada sem card (V18): os títulos já estavam no acervo. */
const SEM_CARD = [{ filme: { id: 'recTardeUm', title: '' }, sessao: { id: 'recSessaoTarde', title: 'Sessão da Tarde' }, data_de_exibicao: '2027-01-04T03:00:00.000Z', card_ID: null, link: null, labels: null }];
const consultar = async (sql) => (sql.includes('"filmes_teste"') ? BANCO : sql.includes('"exibicoes_teste"') ? SEM_CARD : []);

/** Os filmes da página como a leitura de verdade devolve: a data em AAAA-MM-DD e a sessão que ela não reconhece em "---". */
const DE_CIMA = [
  { titulo: 'PANTERA NEGRA 2: WAKANDA PARA SEMPRE', ano_de_producao: 2022, sessao: 'SUPERCINE', data: '2027-01-01', inedito: true },
  { titulo: 'RYE LANE: UM AMOR INESPERADO', ano_de_producao: 2023, sessao: 'TELA QUENTE', data: '2027-01-02', inedito: true },
  { titulo: 'TITANIC', ano_de_producao: 1997, sessao: '---', data: '2027-01-03' },
  { titulo: 'MISSAO IMPOSSIVEL: ACERTO DE CONTAS', ano_de_producao: 2023, sessao: 'DOMINGO MAIOR', data: '2027-01-04', inedito: true },
  { titulo: 'GUARDIOES DA GALAXIA VOL. 3', ano_de_producao: 2023, sessao: 'CORUJAO', data: '2027-01-05' },
  { titulo: 'CAMPEOES', ano_de_producao: 2023, sessao: 'SUPERCINE', data: '2027-01-08', inedito: true },
  { titulo: 'KONG: ILHA DA CAVEIRA', ano_de_producao: 2017, sessao: 'CINEMACO', data: '2027-01-09' },
  { titulo: 'KONG: ILHA DA CAVEIRA', ano_de_producao: 2017, sessao: 'CINEMACO', data: '2027-01-09' },
];
const DA_TARDE = [
  { titulo: 'TARDE FICTICIA UM', ano_de_producao: 2018, sessao: 'SESSÃO DA TARDE', data: '2027-01-04' },
  { titulo: 'TARDE FICTICIA DOIS', ano_de_producao: 2017, sessao: 'SESSÃO DA TARDE', data: '2027-01-05' },
  { titulo: 'TARDE SEM DATA', ano_de_producao: 1990, sessao: 'SESSÃO DA TARDE', data: '' },
];
/** Um pôster da fileira de cima que a leitura não devolve: o pôster sem filme, com a data no cabeçalho da coluna e a
    sessão em logotipo (sem texto), que nenhuma sessão da página explica (F2). */
const SO_NO_PDF = { titulo: 'O FILME QUE A LEITURA NAO VIU', sessao: 'CINEMACO', data: '2027-01-10', logo: true };
/** A segunda página útil: um filme só. */
const DA_SEGUNDA = [{ titulo: 'FILME DA SEGUNDA PAGINA', ano_de_producao: 2020, sessao: 'SUPERCINE', data: '2027-01-15' }];
/** Liga o erro da leitura na segunda página útil (o n8n respondendo 500), para a página com erro. */
let segundaComErro = false;
const leitura = async (endereco, init) => {
  if (endereco !== ENV_TRELLO.N8N_FILMES_LER) throw new Error(`o teste não sai para a rede: ${endereco}`);
  const n = Number(init.body.get('original_page_number'));
  if (segundaComErro && n === 3) return { ok: false, status: 500, text: async () => 'erro do fluxo' };
  const movies = (n === 2 ? [...DE_CIMA, ...DA_TARDE] : DA_SEGUNDA).map((f) => ({ inedito: false, ...f }));
  return { ok: true, status: 200, text: async () => JSON.stringify({ movies }) };
};

/** A prévia fictícia: a capa, uma página útil com as 8 colunas em cima e a Sessão da Tarde embaixo, e a contracapa. */
async function pdfDaPrevia(capaDoFim = 'FIM') {
  const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  const capa = (texto) => doc.addPage([842, 595]).drawText(texto, { x: 60, y: 300, size: 28, font: fonte });
  capa('PREVIA FICTICIA DO COMPUTADOR');
  const pg = doc.addPage([842, 595]);
  pg.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: rgb(0.09, 0.13, 0.23) });
  const cores = [[176, 52, 40], [32, 92, 150], [60, 120, 70], [120, 70, 140]];
  const fileiras = [
    [360, 90, [...DE_CIMA, SO_NO_PDF], 80],
    [110, 260, DA_TARDE, 70],
  ];
  for (const [k, [y, passo, filmes, largura]] of fileiras.entries())
    for (const [i, { titulo, sessao, data, logo }] of filmes.entries()) {
      const x = 22 + i * passo;
      pg.drawImage(await doc.embedPng(png(8, 12, cores[(i + k) % cores.length])), { x, y, width: largura, height: largura * 1.5 });
      pg.drawText(titulo, { x, y: y - 12, size: 4, font: fonte, color: rgb(1, 1, 1) });
      // o cabeçalho da coluna, em cima: a data e a sessão
      if (k === 0) {
        pg.drawText(data.slice(8, 10) + '/' + data.slice(5, 7), { x, y: y + largura * 1.5 + 16, size: 6, font: fonte, color: rgb(1, 1, 1) });
        if (!logo) pg.drawText(sessao, { x, y: y + largura * 1.5 + 6, size: 5, font: fonte, color: rgb(1, 1, 1) });
      }
    }
  const segunda = doc.addPage([842, 595]);
  segunda.drawImage(await doc.embedPng(png(8, 12, cores[0])), { x: 60, y: 250, width: 100, height: 150 });
  segunda.drawText(DA_SEGUNDA[0].titulo, { x: 60, y: 235, size: 7, font: fonte });
  capa(capaDoFim);
  return Buffer.from(await doc.save());
}

/** O que vaza do cartão, a rolagem de lado, o título cortado no meio de uma linha ou partido no meio da palavra, e a
    pílula do inédito, nas duas fileiras. O card segue a coluna do PDF: a sessão, o pôster na largura do card (com a
    pílula), o título com o ano e a data. */
async function conferirOCartao(p, largura) {
  await p.setViewportSize({ width: largura, height: 900 });
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const problemas = [];
    if (document.documentElement.scrollWidth > window.innerWidth) problemas.push(`a página rola de lado (${document.documentElement.scrollWidth}px)`);
    const alturas = [...document.querySelectorAll('.fileira.cima .cartao-filme')].map((c) => `${c.className.replace(/\s+/g, ' ')}=${Math.round(c.getBoundingClientRect().height)}`);
    if (new Set(alturas.map((a) => a.split('=')[1])).size > 1) problemas.push(`os cartões de cima têm alturas diferentes: ${alturas.join(', ')}`);
    const dentro = (e, c) => e.left >= c.left - 1 && e.right <= c.right + 1 && e.top >= c.top - 1 && e.bottom <= c.bottom + 1;
    for (const card of document.querySelectorAll('.fileira .cartao-filme:not(.vaga)')) {
      const c = card.getBoundingClientRect();
      const titulo = card.querySelector('.cf-titulo');
      const nome = titulo?.textContent ?? card.getAttribute('aria-label');
      for (const el of card.querySelectorAll('.cf-sessao, .cf-capa, .cf-titulo, .cf-nota, .cf-linha, .cf-inedito, .rubrica')) {
        const e = el.getBoundingClientRect();
        if (!e.width || !e.height) continue;
        if (!dentro(e, c)) problemas.push(`"${el.textContent}" vaza do cartão ${nome}`);
      }
      // o pôster na largura do card
      const poster = card.querySelector('.cf-poster')?.getBoundingClientRect();
      if (!poster?.width || !poster.height) problemas.push(`o cartão ${nome} está sem o pôster`);
      else if (poster.width < c.width - 20) problemas.push(`o pôster de ${nome} não vai na largura do card (${Math.round(poster.width)} de ${Math.round(c.width)})`);
      if (titulo) {
        // o título corta em linhas inteiras: a altura é um número inteiro de linhas
        const e = titulo.getBoundingClientRect();
        const linhas = e.height / parseFloat(getComputedStyle(titulo).lineHeight);
        if (Math.abs(linhas - Math.round(linhas)) > 0.08) problemas.push(`o título de ${nome} é cortado no meio da linha (${linhas.toFixed(2)} linhas)`);
        // o ano aparece inteiro: no título ou, com o título cortado, na linha da data
        const ano = titulo.classList.contains('cortado') ? card.querySelector('.cf-linha .cf-ano') : titulo.querySelector('.cf-ano');
        const a = ano?.getBoundingClientRect();
        if (ano && !card.matches('.atencao:has(.cf-nota)') && (!a.width || !dentro(a, titulo.classList.contains('cortado') ? c : e))) problemas.push(`o ano de ${nome} não aparece inteiro`);
        const texto = card.querySelector('.cf-grifo')?.firstChild;
        if (texto?.nodeType === 3)
          for (const m of texto.textContent.matchAll(/\S+/g)) {
            const intervalo = document.createRange();
            intervalo.setStart(texto, m.index);
            intervalo.setEnd(texto, m.index + m[0].length);
            const partes = [...intervalo.getClientRects()];
            const linhasDaPalavra = new Set(partes.map((q) => Math.round(q.top)));
            // a palavra maior que a largura do card só cabe partida
            const larguraDaPalavra = partes.reduce((t, q) => t + q.width, 0);
            if (linhasDaPalavra.size > 1 && larguraDaPalavra <= e.width) problemas.push(`"${m[0]}" quebra no meio em ${nome}`);
          }
      }
      // a pílula do inédito aparece inteira no pé do pôster, e o lápis não a cobre
      const inedito = card.querySelector('.cf-inedito')?.getBoundingClientRect();
      const lapis = card.querySelector('.cf-corrigir')?.getBoundingClientRect();
      if (inedito && poster && (!inedito.width || !dentro(inedito, poster))) problemas.push(`a pílula do inédito sai do pôster de ${nome}`);
      if (inedito && lapis && inedito.right > lapis.left && inedito.left < lapis.right && inedito.bottom > lapis.top && inedito.top < lapis.bottom) problemas.push(`o lápis cobre o inédito em ${nome}`);
    }
    return problemas;
  });
  assert.deepEqual(r, [], `em ${largura}px`);
  const pilulas = await p.locator('.fileira .cartao-filme .cf-capa .cf-inedito').count();
  assert.ok(pilulas > 0, `em ${largura}px: a pílula do inédito aparece`);
}

/** O menor contraste do texto dentro de cada elemento (A2, A3), pela cor que chega à tela: a cor do texto, o fundo do
    elemento de fundo mais perto e a opacidade de toda a linhagem somadas sobre o fundo da página. Devolve o pior texto
    de cada um, com o contraste. */
async function piorContraste(locator) {
  return locator.evaluateAll((raizes) => {
    const tela = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (cor) => {
      tela.clearRect(0, 0, 1, 1);
      tela.fillStyle = '#000';
      tela.fillStyle = cor;
      tela.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = tela.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const sobre = ([r, g, b], [r2, g2, b2], a) => [r * a + r2 * (1 - a), g * a + g2 * (1 - a), b * a + b2 * (1 - a)];
    const luz = (c) => {
      const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const razao = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
    const pagina = rgba(getComputedStyle(document.body).backgroundColor);
    const opacidade = (el, ate) => {
      let o = 1;
      for (let e = el; e && e !== ate; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o;
    };
    return raizes.map((raiz) => {
      let pior = { contraste: Infinity, texto: '' };
      for (const el of [raiz, ...raiz.querySelectorAll('*')]) {
        const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        if (!texto || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        let fundo = el;
        while (fundo && rgba(getComputedStyle(fundo).backgroundColor)[3] === 0) fundo = fundo.parentElement;
        const [fr, fg, fb, fa] = fundo ? rgba(getComputedStyle(fundo).backgroundColor) : [...pagina];
        const corDoFundo = sobre([fr, fg, fb], pagina, fa);
        const [r, g, b, a] = rgba(getComputedStyle(el).color);
        // a opacidade entre o texto e o fundo esmaece o texto sobre o fundo; a de cima esmaece os dois sobre a página
        const deFora = fundo ? opacidade(fundo, null) : 1;
        const textoNaTela = sobre(sobre([r, g, b], corDoFundo, a * (opacidade(el, null) / deFora)), pagina, deFora);
        const c = razao(textoNaTela, sobre(corDoFundo, pagina, deFora));
        if (c < pior.contraste) pior = { contraste: Math.round(c * 100) / 100, texto };
      }
      return pior;
    });
  });
}

/** A fileira da vez inteira à vista acima da barra, com os cards e a faixa dela na página (A7): espera a rolagem
    mínima assentar e confere. */
async function fileiraAVista(p, quando) {
  const medir = () =>
    p.evaluate(() => {
      const l = document.querySelector('.previa-pagina')?.dataset.vez;
      const f = document.querySelector(`.fileira.${l}`)?.getBoundingClientRect();
      const barra = document.querySelector('.barra-da-fileira')?.getBoundingClientRect();
      const veu = document.querySelector(`.veu-da-fileira[data-fileira="${l === 'cima' ? 'baixo' : 'cima'}"]`)?.getBoundingClientRect();
      const faixa = veu ? (l === 'cima' ? veu.top : veu.bottom) : null;
      const ok = !!f && !!barra && f.top >= 0 && f.bottom <= barra.top && (faixa === null || (faixa >= 0 && faixa <= barra.top));
      return { ok, lado: l, topo: f?.top, pe: f?.bottom, faixa, barra: barra?.top, rolagem: scrollY };
    });
  await p.waitForFunction(() => document.querySelector('.folha-dentro img')?.complete, null, { timeout: 30000 });
  // a rolagem anima: espera assentar
  for (let i = 0; i < 20 && !(await medir()).ok; i++) await p.waitForTimeout(150);
  const r = await medir();
  assert.ok(r.ok, `${quando}, a fileira da vez inteira à vista acima da barra: ${JSON.stringify(r)}`);
}

/** O texto dos cards à vista com contraste de 4,5:1 ou mais, no claro e no escuro. */
async function conferirContraste(p, locator, nome) {
  for (const tema of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: tema });
    await p.waitForTimeout(450);
    for (const pior of await piorContraste(locator)) assert.ok(pior.contraste >= 4.5, `${nome} (${tema}): "${pior.texto}" com ${pior.contraste}:1`);
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

/** A barra da fileira: o "Próxima ›" e o "‹ Anterior". */
const proximaFileira = (p) => p.locator('.barra-da-fileira .seta').last().click();
const fileiraAnterior = (p) => p.locator('.barra-da-fileira .seta').first().click();
// a página à vista, pelo rótulo da barra da fileira ("Página 2 · em cima")
const paginaDaBarra = async (p) => Number(/^Página (\d+)/.exec(await p.locator('.barra-da-fileira-rotulo').textContent())?.[1]);
// pula para a página n só com a barra do pé: Próxima ou Anterior até a página chegar (o rótulo diz qual)
async function irParaPagina(p, n) {
  for (let passo = 0; passo < 40 && (await paginaDaBarra(p)) !== n; passo++) {
    const antes = await p.locator('.barra-da-fileira-rotulo').textContent();
    const vai = (await paginaDaBarra(p)) < n ? proximaFileira : fileiraAnterior;
    await vai(p);
    await p.waitForFunction((t) => document.querySelector('.barra-da-fileira-rotulo')?.textContent !== t, antes, { timeout: 10000 });
  }
  assert.equal(await paginaDaBarra(p), n, `a barra chegou à página ${n}`);
}
/** A data do card (sem o ano, que só aparece na linha quando o título é cortado). */
const DATA = '.cf-linha > span:not(.cf-ano)';

/** Uma fileira por vez: o "Próxima ›" clicado sempre no mesmo ponto passa as fileiras (a de cima, a de baixo, a página
    seguinte) e, na última, vira "Resumo ›" e abre o resumo. O botão não sai do lugar; a fileira da vez fica inteira à
    vista acima da barra, e a outra não responde. */
async function fileiraPorFileira(p) {
  const botao = p.locator('.barra-da-fileira .seta').last();
  const rotulo = p.locator('.barra-da-fileira-rotulo');
  const caixa = await botao.boundingBox();
  const ponto = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
  const vistos = [];
  for (let i = 0; i < 10; i++) {
    // a troca de fileira (e de página) anima: espera assentar
    await p.waitForTimeout(700);
    vistos.push((await rotulo.textContent()).replace(/\s+/g, ' ').trim());
    const agora = await botao.boundingBox();
    assert.deepEqual([agora.x, agora.y, agora.width], [caixa.x, caixa.y, caixa.width], `o botão não sai do lugar (${vistos.at(-1)})`);
    const lado = await p.locator('.previa-pagina').getAttribute('data-vez');
    // a fileira da vez inteira acima da barra; a outra, inerte
    const r = await p.evaluate((l) => {
      const f = document.querySelector(`.fileira.${l}`).getBoundingClientRect();
      const barra = document.querySelector('.barra-da-fileira').getBoundingClientRect();
      const outra = document.querySelector(`.fileira.${l === 'cima' ? 'baixo' : 'cima'}`);
      // a faixa da fileira na página vai até o véu da outra (R12): ele começa (ou acaba) à vista
      const veu = document.querySelector(`.veu-da-fileira[data-fileira="${l === 'cima' ? 'baixo' : 'cima'}"]`)?.getBoundingClientRect();
      const faixa = veu ? (l === 'cima' ? veu.top : veu.bottom) : null;
      return { topo: f.top, pe: f.bottom, barra: barra.top, faixa, outraInerte: outra ? outra.inert : true };
    }, lado);
    assert.ok(r.topo >= 0 && r.pe <= r.barra, `a fileira ${lado} à vista acima da barra: ${JSON.stringify(r)}`);
    assert.ok(r.faixa === null || (r.faixa >= 0 && r.faixa <= r.barra), `a faixa da fileira ${lado} à vista: ${JSON.stringify(r)}`);
    assert.ok(r.outraInerte, 'a outra fileira não responde');
    if ((await botao.textContent()).includes('Resumo')) break;
    await p.mouse.click(ponto.x, ponto.y);
  }
  assert.deepEqual(vistos, ['Página 1 · em cimafileira 1/3', 'Página 1 · embaixofileira 2/3', 'Página 2 · em cimafileira 3/3']);
  await capturar(p, 'fileira-ultima');
  // R7: com a página rolada até o pé, o resumo abre à vista (a página sobe até o "Criar cards")
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(300);
  await p.mouse.click(ponto.x, ponto.y);
  await p.locator('.balao-do-envio').waitFor();
  await p.waitForTimeout(400);
  const resumo = await p.locator('.balao-do-envio').boundingBox();
  assert.ok(resumo.y >= 0 && resumo.y + resumo.height <= 900, `o resumo abre à vista: ${JSON.stringify(resumo)}`);
  await p.keyboard.press('Escape');
  await p.locator('.balao-do-envio').waitFor({ state: 'detached' });
  // de volta à primeira página, pela barra do pé
  await irParaPagina(p, 1);
  await p.locator('.fileira.cima .cartao-filme', { hasText: 'TITANIC' }).waitFor();
}

/** Onde a lista da Sessão abre na ficha (A4): logo embaixo da pílula, alinhada pela esquerda dela e dentro da ficha,
    sem cobrir a Data nem o card do filme. O foco da opção fica inteiro à vista, dentro da área que rola (A5). */
async function conferirAListaNaFicha(p, largura) {
  const r = await p.evaluate(() => {
    const caixa = (el) => el.getBoundingClientRect();
    const lista = caixa(document.querySelector('.escolha-no-balao-lista'));
    const ficha = caixa(document.querySelector('.balao-da-ficha'));
    const pilula = caixa(document.querySelector('.balao-da-ficha .escolha-no-balao'));
    const data = caixa([...document.querySelectorAll('.balao-da-ficha .ficha-filme-campo')].find((c) => c.querySelector(':scope > span')?.textContent === 'Data'));
    const card = caixa(document.querySelector('.cartao-filme.aberto'));
    const cobre = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    const foco = document.activeElement;
    const op = foco?.closest('.escolha-no-balao-lista li') ? foco : null;
    let focoInteiro = null;
    if (op) {
      const c = getComputedStyle(op);
      const o = c.outlineStyle === 'none' ? 0 : parseFloat(c.outlineOffset) + parseFloat(c.outlineWidth);
      const b = caixa(op);
      const area = caixa(op.closest('ul'));
      focoInteiro = b.left - o >= area.left - 0.5 && b.right + o <= area.right + 0.5 && b.top - o >= area.top - 0.5 && b.bottom + o <= area.bottom + 0.5;
    }
    return {
      dentro: lista.left >= ficha.left - 0.5 && lista.right <= ficha.right + 0.5 && lista.top >= ficha.top - 0.5 && lista.bottom <= ficha.bottom + 0.5,
      embaixo: lista.top >= pilula.bottom && lista.top - pilula.bottom <= 12,
      pelaEsquerda: Math.abs(lista.left - pilula.left) <= 1,
      cobreAData: cobre(lista, data),
      cobreOCard: cobre(lista, card),
      focoInteiro,
    };
  });
  assert.deepEqual(r, { dentro: true, embaixo: true, pelaEsquerda: true, cobreAData: false, cobreOCard: false, focoInteiro: true }, `a lista da Sessão em ${largura}px`);
}

/** A "qual sessão?" na ficha, pelo mouse e pelo teclado (A1, A4, A5, A10): a lista abre dentro da ficha em 1440, 1024
    e 820; o primeiro Esc fecha só a lista e devolve o foco à pílula, o segundo fecha a ficha e o foco volta ao lápis; o
    Tab sai da lista para a Data, sem escolher, e alcança os outros campos da ficha. */
async function listaDaSessaoNaFicha(p, titanic) {
  const lista = p.locator('.escolha-no-balao-lista');
  const ficha = p.locator('.balao-da-ficha:not([inert])');
  const foco = () =>
    p.evaluate(() => {
      const el = document.activeElement;
      const campo = el?.tagName === 'INPUT' ? el.closest('.ficha-filme-campo')?.querySelector(':scope > span')?.textContent : null;
      return el?.getAttribute('aria-label') ?? campo ?? el?.textContent?.trim() ?? el?.tagName;
    });
  for (const largura of [1440, 1024, 820]) {
    if (largura !== 1440) {
      await p.setViewportSize({ width: largura, height: 900 });
      await p.waitForTimeout(400);
      await titanic.locator('.cf-titulo').click();
      await lista.waitFor();
    }
    await p.waitForTimeout(400);
    await conferirAListaNaFicha(p, largura);
    if (largura === 820) await capturar(p, 'ficha-com-pergunta-820');
    // o primeiro Esc fecha só a lista, com o foco na pílula; o segundo fecha a ficha, com o foco no lápis do card
    await p.keyboard.press('Escape');
    await lista.waitFor({ state: 'detached' });
    assert.equal(await ficha.count(), 1, `em ${largura}px, o primeiro Esc deixa a ficha aberta`);
    await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Sessão');
    // na última largura, o relógio parado: o Enter que reabre a ficha chega logo depois de o Esc fechar
    if (largura === 820) await p.evaluate(() => { const agora = performance.now(); performance.now = () => agora; });
    await p.keyboard.press('Escape');
    await ficha.waitFor({ state: 'detached' });
    assert.equal(await foco(), 'Corrigir TITANIC', `em ${largura}px, fechada a ficha aberta pelo clique, o foco vai ao lápis`);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(400);
  // pelo teclado: o lápis abre a ficha com a lista; o Tab sai dela para a Data, e a lista fecha sem escolher
  await p.keyboard.press('Enter');
  await lista.waitFor();
  await p.evaluate(() => delete performance.now);
  assert.equal(await p.evaluate(() => !!document.activeElement?.closest('.escolha-no-balao-lista')), true, 'o foco abre na lista');
  assert.equal(await p.evaluate(() => document.activeElement.matches(':focus-visible')), true, 'pelo teclado, o foco da opção à vista');
  await p.waitForTimeout(400);
  await conferirAListaNaFicha(p, 'teclado');
  await p.keyboard.press('Tab');
  await lista.waitFor({ state: 'detached' });
  assert.equal(await foco(), 'Data', 'o Tab vai da lista para a Data');
  assert.equal(await p.locator('.balao-da-ficha .escolha-no-balao').getAttribute('data-valor'), '', 'a lista fechou sem escolher');
  const vistos = new Set();
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press('Tab');
    vistos.add(await foco());
  }
  for (const campo of ['Ano', 'Título', 'Sessão']) assert.ok(vistos.has(campo), `o Tab alcança ${campo} na ficha: ${[...vistos].join(', ')}`);
  assert.ok([...vistos].some((v) => /Tirar da página/.test(v)), `o Tab alcança o Tirar da página: ${[...vistos].join(', ')}`);
  assert.equal(await p.evaluate(() => !!document.activeElement?.closest('.balao-da-ficha')), true, 'o foco fica na ficha');
  // de volta à pílula: Enter abre a lista, Esc fecha só ela, e o Esc de fora de um campo fecha a ficha
  await p.locator('.balao-da-ficha .escolha-no-balao').focus();
  await p.keyboard.press('Enter');
  await lista.waitFor();
  await p.keyboard.press('Escape');
  await lista.waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await ficha.waitFor({ state: 'detached' });
  assert.equal(await foco(), 'Corrigir TITANIC', 'fechada pelo teclado, o foco volta ao lápis');
}

/** O Enter segurado no lápis: a ficha abre no Título e as repetições da tecla não tiram o cursor dele. */
async function enterSegurado(p) {
  const noTitulo = () => document.activeElement?.closest('.balao-da-ficha label')?.textContent === 'Título';
  await p.locator('.fileira.cima .cartao-filme[data-estado="pronto"] .cf-corrigir').first().focus();
  await p.keyboard.down('Enter');
  await p.waitForFunction(noTitulo);
  for (let i = 0; i < 3; i++) await p.keyboard.down('Enter');
  await p.keyboard.up('Enter');
  assert.equal(await p.evaluate(noTitulo), true, 'o cursor fica no Título');
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Escape');
  await p.locator('.balao-da-ficha').waitFor({ state: 'detached' });
}

/** V3/V4: a ficha do filme na prévia aberta (já enviada uma vez): corrige a data do sem data, tira o TITANIC (com o
    desfazer) e acrescenta o filme que a leitura não achou; o resumo e o Criar cards seguem a página corrigida. */
/** O card com problema fica destacado inteiro (fundo tingido e contorno nos quatro lados na cor de aviso, nada na
    quina); o card certo fica com o fundo e o contorno de sempre e nenhuma marca. */
async function conferirDestaque(card, pede) {
  const r = await card.evaluate((el) => {
    const c = getComputedStyle(el);
    return { fundo: c.backgroundColor, lados: [c.borderTopColor, c.borderRightColor, c.borderBottomColor, c.borderLeftColor], larguras: [c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth], marcas: el.querySelectorAll('.ficha-marca, .bolinha-estado').length };
  });
  assert.equal(r.marcas, 0, 'nenhuma marca no card');
  assert.equal(new Set(r.lados).size, 1, `o contorno é inteiro, na mesma cor: ${r.lados}`);
  assert.equal(new Set(r.larguras).size, 1, `o contorno tem a mesma largura nos quatro lados: ${r.larguras}`);
  const tingido = await card.evaluate((el) => el.classList.contains('pede') || el.classList.contains('atencao'));
  assert.equal(tingido, pede, pede ? 'o card com problema é destacado' : 'o card certo não é destacado');
}

async function fichaDoFilme(p, trello) {
  await p.locator('.fileira.baixo .cartao-filme', { hasText: 'TARDE SEM DATA' }).waitFor({ timeout: 30000 });
  await proximaFileira(p);
  // V3: a ficha do filme. A data do sem data se corrige no balão preso ao cartão, e ele fica pronto
  const semData = p.locator('.fileira.baixo .cartao-filme', { hasText: 'TARDE SEM DATA' });
  await semData.hover();
  await semData.getByRole('button', { name: /^Corrigir/ }).click();
  const fichaAberta = p.locator('.balao-da-ficha:not([inert])');
  await fichaAberta.waitFor();
  assert.equal(await fichaAberta.getByRole('textbox', { name: 'Título' }).inputValue(), 'TARDE SEM DATA');
  await capturar(p, 'ficha-do-filme');
  await fichaAberta.getByRole('textbox', { name: 'Data' }).fill('06/01');
  await fichaAberta.getByRole('textbox', { name: 'Data' }).press('Enter');
  await semData.locator('xpath=self::*[@data-estado="pronto"]').waitFor({ timeout: 10000 });
  assert.equal(await semData.locator(DATA).textContent(), '06/01');
  await p.keyboard.press('Escape');
  await fichaAberta.waitFor({ state: 'detached' });
  // F12: fechada pelo Esc, o foco volta ao lápis do cartão
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Corrigir TARDE SEM DATA');
  await fileiraAnterior(p);
  // V3: tirar da página, pelo lápis do cartão; o desfazer o põe de volta, e tirado de novo ele não ganha card
  const titanicDeNovo = () => p.locator('.fileira.cima .cartao-filme', { hasText: 'TITANIC' });
  const tirarOTitanic = async () => {
    await titanicDeNovo().hover();
    await titanicDeNovo().getByRole('button', { name: 'Corrigir TITANIC' }).click();
    await capturar(p, 'ficha-ao-lado');
    // R12: a ficha não cobre o cartão nem o pôster do filme
    const cobertos = await p.evaluate(() => {
      const b = document.querySelector('.balao-da-ficha').getBoundingClientRect();
      const cobre = (e) => { const r = e.getBoundingClientRect(); return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; };
      return [...document.querySelectorAll('.cartao-filme.aberto, .caixa-poster.destaque')].filter(cobre).map((e) => e.className);
    });
    assert.deepEqual(cobertos, [], 'a ficha ao lado do filme');
    await fichaAberta.getByRole('button', { name: 'Tirar da página' }).click();
    await titanicDeNovo().waitFor({ state: 'detached', timeout: 10000 });
    await p.locator('.desfazer', { hasText: 'TITANIC saiu da página' }).waitFor();
    // F4: a caixinha do desfazer fica acima da barra da fileira, sem cobrir os botões
    await acimaDaBarra(p, '.barra-da-fileira', 'a barra da fileira');
  };
  await tirarOTitanic();
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await titanicDeNovo().waitFor({ timeout: 10000 });
  await tirarOTitanic();
  // F13: a data não fica vazia: apagada, volta à data da coluna no PDF ao sair do campo, e o cartão volta com ela
  // o Kong que ainda se corrige (o outro já tem card)
  const kong = p.locator('.fileira.cima .cartao-filme').filter({ has: p.getByRole('button', { name: 'Corrigir KONG: ILHA DA CAVEIRA' }) }).first();
  await kong.hover();
  await kong.getByRole('button', { name: 'Corrigir KONG: ILHA DA CAVEIRA' }).click();
  await fichaAberta.waitFor();
  const dataDaFicha = fichaAberta.getByRole('textbox', { name: 'Data' });
  const dataDoCartao = () => p.locator(`.fileira.cima .cartao-filme.aberto ${DATA}`).textContent();
  await dataDaFicha.fill('07/01');
  await dataDaFicha.press('Enter');
  await p.waitForFunction((d) => document.querySelector(`.fileira.cima .cartao-filme.aberto ${d}`)?.textContent === '07/01', DATA, { timeout: 10000 });
  await dataDaFicha.fill('');
  await dataDaFicha.press('Tab');
  assert.equal(await dataDaFicha.inputValue(), '09/01', 'a data apagada volta à do PDF');
  await p.waitForFunction((d) => document.querySelector(`.fileira.cima .cartao-filme.aberto ${d}`)?.textContent === '09/01', DATA, { timeout: 10000 });
  assert.equal(await dataDoCartao(), '09/01');
  // o Tab levou o foco ao Ano, onde o Esc só desfaz o campo: sai dele antes de fechar
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('Escape');
  await fichaAberta.waitFor({ state: 'detached' });
  // V4: acrescentar o filme que a leitura não achou: a ficha vazia pede o título, a sessão e a data
  await p.getByRole('button', { name: '+ filme' }).click();
  await fichaAberta.waitFor();
  const por = fichaAberta.getByRole('button', { name: 'Pôr na página' });
  assert.ok(await por.isDisabled(), 'sem o título, a sessão e a data, não põe');
  await fichaAberta.getByRole('textbox', { name: 'Título' }).fill('FILME QUE FALTOU');
  await fichaAberta.getByRole('textbox', { name: 'Título' }).press('Enter');
  await fichaAberta.getByRole('button', { name: 'Sessão' }).click();
  await p.locator('.cfg-escolher button', { hasText: 'SUPERCINE' }).click();
  await fichaAberta.getByRole('textbox', { name: 'Data' }).fill('10/01');
  await fichaAberta.getByRole('textbox', { name: 'Data' }).press('Enter');
  await fichaAberta.getByRole('textbox', { name: 'Ano' }).fill('2021');
  await fichaAberta.getByRole('textbox', { name: 'Ano' }).press('Enter');
  await capturar(p, 'acrescentar-filme');
  await por.click();
  const faltou = p.locator('.fileira.cima .cartao-filme', { hasText: 'FILME QUE FALTOU' });
  await faltou.locator('xpath=self::*[@data-estado="pronto"]').waitFor({ timeout: 10000 });
  assert.equal(await faltou.locator('.cf-sessao').textContent(), 'SUPERCINE');
  assert.equal(await fichaAberta.count(), 0, 'posto o filme, a ficha fecha');
  for (const largura of [1440, 1024]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await capturar(p, `acrescentado-${largura}`);
    await conferirOCartao(p, largura);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  // o corrigido e o acrescentado entram no resumo como os outros; o tirado sai dele e não ganha card
  await p.locator('.enviar-previa').click();
  const balao = p.locator('.balao-do-envio');
  await balao.waitFor();
  // o CAMPEOES, que deu erro no Criar cards, vai de novo
  assert.equal(await balao.locator('.sf-conta').textContent(), '2 cards prontos · 0 filmes com pergunta');
  assert.equal(await balao.locator('.sf-enviar .botao.primario').textContent(), 'Criar 2 cards', 'o topo e o botão contam cards');
  // C1: só o pôster sem filme fica de fora (ele não conta nos cards)
  assert.deepEqual(await balao.locator('.sf-pendencias li').evaluateAll((ls) => ls.map((l) => [l.querySelector('.sf-titulo').textContent, l.querySelector('.sf-nota').textContent])), [['sem título', 'pôster sem filme']]);
  const antesDoEnvio = trello.cards.length;
  await balao.getByRole('button', { name: /^Criar \d+ cards?$/ }).click();
  await p.locator('.cdc-voltar').click({ timeout: 30000 });
  await faltou.locator('xpath=self::*[@data-estado="criado"]').waitFor({ timeout: 30000 });
  assert.equal(await faltou.locator('.bolinha-estado').count(), 0, 'o card criado não leva bolinha');
  assert.equal(await faltou.getByRole('link', { name: 'Abrir o card' }).count(), 1, 'o Abrir o card continua no card criado');
  const novos = trello.cards.slice(antesDoEnvio).map((c) => c.nome);
  assert.ok(novos.some((n) => n.endsWith('FILME QUE FALTOU (2021)')), `o acrescentado ganha card: ${novos.join(' | ')}`);
  assert.ok(trello.cards.every((c) => !c.nome.includes('TITANIC')), 'o tirado não ganha card');
}

/**
 * O Criar cards com o Trello falso lento: a prévia sai de cena e a tela fica só com os 8 cards que vão nascer, que
 * passam de esmaecidos a inteiros um por um, com a conta "N de 8" no topo; o do CAMPEOES (inédito) o Trello recusa, e o erro
 * fica no card. Recarregar no meio volta à mesma tela. No fim, o fecho e a volta para a prévia. Em 1440 e 390.
 */
async function criarAosPoucos(p, trello) {
  const balao = p.locator('.balao-do-envio');
  trello.aosPoucos();
  trello.recusar('CAMPEOES');
  await balao.getByRole('button', { name: 'Criar 8 cards' }).click();
  const tela = p.locator('.criacao-dos-cards');
  const conta = tela.locator('.cdc-conta');
  const estados = () => tela.locator('.cdc-card').evaluateAll((c) => c.map((x) => x.dataset.estado));
  const ate = (texto) =>
    p.waitForFunction((t) => document.querySelector('.cdc-conta')?.textContent === t, texto, { timeout: 30000 }).catch(async (e) => {
      throw new Error(`a conta não chegou a "${texto}": ${await conta.textContent().catch(() => '(sem a tela)')} · ${await estados().catch(() => '')}`, { cause: e });
    });
  await ate('Criando cards · 0 de 8');
  assert.equal(await p.locator('.previa').count(), 0, 'a prévia sai de cena');
  assert.deepEqual(await estados(), Array(8).fill('esperando'));
  assert.deepEqual(await tela.locator('.cdc-card .prod-claquete-texto').allTextContents(), [
    'PANTERA NEGRA 2: WAKANDA PARA SEMPRE (2022)',
    'RYE LANE: UM AMOR INESPERADO (2023)',
    'MISSAO IMPOSSIVEL: ACERTO DE CONTAS (2023)',
    'GUARDIOES DA GALAXIA VOL. 3 (2023)',
    'CAMPEOES (2023)',
    'Kong - A Ilha da Caveira (2017)',
    'FILME DA SEGUNDA PAGINA (2020)',
    'SESSÃO DA TARDE 05/01 - TÍTULOS',
  ]);
  assert.equal(await tela.locator('.cdc-card img').count(), 7, 'a capa com o pôster nos cards de filme');
  // A2: o card que espera esmaece só a capa; o título, a sessão e o dia ficam legíveis
  await conferirContraste(p, tela.locator('.cdc-card[data-estado="esperando"]'), 'o card que espera');
  await capturarNasDuas(p, 'criacao-comeco');
  trello.deixar(3);
  await ate('Criando cards · 3 de 8');
  assert.deepEqual(await estados(), ['criado', 'criado', 'criado', ...Array(5).fill('esperando')]);
  // recarregar no meio: a tela volta como estava
  await p.reload();
  await ate('Criando cards · 3 de 8');
  assert.deepEqual(await estados(), ['criado', 'criado', 'criado', ...Array(5).fill('esperando')]);
  await capturarNasDuas(p, 'criacao-meio');
  trello.deixar(2);
  await ate('Criando cards · 5 de 8');
  const comErro = tela.locator('.cdc-card[data-estado="erro"]');
  // a frase curta, sem o Trello; o motivo técnico só no title
  assert.equal(await comErro.locator('.cdc-erro').textContent(), 'O card não foi criado. Vai de novo no próximo Criar cards.');
  assert.match(await comErro.locator('.cdc-erro').evaluate((e) => e.getAttribute('data-dica') ?? e.getAttribute('title')), /401/);
  assert.equal(await comErro.locator('.prod-claquete-texto').textContent(), 'CAMPEOES (2023)');
  await capturarNasDuas(p, 'criacao-com-erro');
  trello.deixar(Infinity);
  await ate('7 cards criados · 1 com erro');
  // A10: no fim, o foco vai ao "Voltar para a prévia", não fica solto no corpo da página
  await p.waitForFunction(() => document.activeElement?.classList.contains('cdc-voltar'), null, { timeout: 5000 });
  assert.deepEqual(await estados(), ['criado', 'criado', 'criado', 'criado', 'erro', 'criado', 'criado', 'criado']);
  assert.equal(await tela.locator('a.cdc-abrir').first().getAttribute('href'), `https://trello.com/c/${trello.cards[0].id}`);
  // nem o erro fala do Trello: o motivo técnico fica no title
  assert.doesNotMatch(await tela.locator('.cdc-topo, .cdc-cards').allTextContents().then((t) => t.join(' ')), /trello/i, 'nenhuma menção ao Trello na criação');
  await capturarNasDuas(p, 'criacao-fim');
  await tela.getByRole('button', { name: 'Voltar para a prévia' }).click();
  await p.locator('.previa .fileira.cima .cartao-filme').first().waitFor({ timeout: 30000 });
  assert.equal(await tela.count(), 0);
  await p.evaluate(() => window.scrollTo(0, 0));
  await capturarNasDuas(p, 'previa-depois-da-criacao');
  // o card que deu erro: o clique abre a ficha, com o aviso no topo
  await p.locator('.fileira.cima .cartao-filme[data-estado="erro"]').first().locator('.cf-titulo').click();
  await p.locator('.balao-da-ficha .pergunta-do-filme', { hasText: 'O card não foi criado' }).waitFor();
  await capturar(p, 'ficha-com-erro-v2-1440');
  await p.keyboard.press('Escape');
}

/** A captura em 1440 e em 390 (no celular, a mesma tela numa coluna), no claro e no escuro. */
async function capturarNasDuas(p, nome) {
  for (const largura of [1440, 1024]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.waitForTimeout(400);
    const larga = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.ok(!larga, `${nome} em ${largura}: a página não rola de lado`);
    await capturar(p, `${nome}-${largura}`);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
}

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const tema of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: tema });
    await p.waitForTimeout(250);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema === 'light' ? 'claro' : 'escuro'}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

/** O servidor com a leitura, o Trello e o Teable falsos (também para o `quem-esta-junto`). */
async function subirComAPrevia() {
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-previa-pc-'));
  const { criarFilmes } = await import(join(RAIZ, 'servidor', 'filmes.mjs'));
  const { teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const trello = trelloFalso();
  const s = await subir({
    env: ENV_TRELLO,
    trello: { env: ENV_TRELLO, buscar: trello.buscar, consultar },
    teable: teableFalso(NO_POSTGRES, { base: 'bse_teste' }),
    filmes: (env, deps) => criarFilmes(env, { ...deps, pasta, buscar: leitura, consultar }),
  });
  return { s, trello };
}

/** Sobe a prévia fictícia pela tela dos Filmes e espera a leitura da primeira página. */
async function subirOPdf(p, url) {
  const pdf = await pdfDaPrevia();
  await p.goto(`${url}#/filmes`);
  await p.getByRole('button', { name: 'Escolher arquivo' }).waitFor({ timeout: 30000 });
  await p.locator('input[type=file]').first().setInputFiles({ name: 'PREVIA_FICTICIA_COMPUTADOR.pdf', mimeType: 'application/pdf', buffer: pdf });
  await p.waitForFunction(() => /^#\/filmes\/.+/.test(location.hash), null, { timeout: 30000 });
  await p.locator('.fileira.cima .cartao-filme').first().waitFor({ timeout: 30000 });
  await p.waitForFunction(() => document.querySelectorAll('.fileira.cima .cartao-filme[data-estado]').length === 8, null, { timeout: 30000 });
  return pdf;
}

async function principal() {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const { s, trello } = await subirComAPrevia();
  const navegador = await chromium.launch();
  try {
    const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(e.message));
    const pdf = await subirOPdf(p, s.url);
    // A7: em 1440 x 900, a fileira de cima abre inteira à vista acima da barra, também ao recarregar
    await fileiraAVista(p, 'ao abrir');
    await p.reload();
    await p.waitForFunction(() => document.querySelectorAll('.fileira.cima .cartao-filme[data-estado]').length === 8, null, { timeout: 30000 });
    await fileiraAVista(p, 'ao recarregar');
    // aberta pelo endereço, numa aba nova
    const outraAba = await ctx.newPage();
    await outraAba.goto(p.url());
    await outraAba.waitForFunction(() => document.querySelectorAll('.fileira.cima .cartao-filme[data-estado]').length === 8, null, { timeout: 30000 });
    await fileiraAVista(outraAba, 'aberta numa aba nova');
    await outraAba.close();
    await capturar(p, 'abertura-1440');

    await capturarNasDuas(p, 'topo-v2');
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator('.fileira.cima .cartao-filme[data-estado]').first().waitFor();
    // V1: a data AAAA-MM-DD da leitura aparece como DD/MM
    const datas = await p.locator(`.fileira.cima .cartao-filme:not(.vaga-do-poster) ${DATA}`).allTextContents();
    assert.deepEqual(datas, ['01/01', '02/01', '03/01', '04/01', '05/01', '08/01', '09/01', '09/01']);
    // o pôster que a leitura não ligou a filme nenhum ganha o card da vaga, com o cabeçalho da coluna; o do Kong
    // repetido, que o título não pegou (o primeiro Kong ficou com o outro), é dele pela data da coluna. A sessão é um
    // logotipo que nenhuma sessão da página explica (F2): "sem sessão", e a ficha pede a escolha
    const vaga = p.locator('.fileira.cima .vaga-do-poster');
    assert.deepEqual(await vaga.evaluateAll((v) => v.map((x) => [x.querySelector('.cf-sessao')?.textContent, x.querySelector('.cf-nota')?.textContent, x.querySelector('.cf-linha')?.textContent])), [['sem sessão', 'sem título', '10/01']]);
    await vaga.click();
    const novo = p.locator('.cfg-escolher', { hasText: 'Acrescentar filme' });
    await novo.waitFor();
    assert.equal(await novo.getByRole('textbox', { name: 'Data' }).inputValue(), '10/01');
    assert.equal((await novo.getByRole('button', { name: 'Sessão' }).textContent()).trim(), 'Escolha…');
    await capturar(p, 'vaga-do-poster');
    await p.keyboard.press('Escape');
    await novo.waitFor({ state: 'detached' });
    // V2: o "---" não vira sessão: o cartão fica sem sessão e pede "qual sessão?"
    const titanic = p.locator('.fileira.cima .cartao-filme', { hasText: 'TITANIC' });
    assert.equal(await titanic.locator('.cf-sessao').textContent(), 'sem sessão', 'TITANIC fica sem sessão');
    assert.equal(await titanic.locator('.cf-nota').count(), 0, 'o "sem sessão" não se repete na nota');
    assert.match(await titanic.getAttribute('aria-label'), /Qual sessão\?$/, 'TITANIC pede a sessão');
    // o clique no card com "qual sessão?" abre a ficha, com o campo Sessão em destaque e já aberto com as sessões; sem a
    // lista repetida no topo
    await titanic.locator('.cf-titulo').click();
    const lista = p.locator('.escolha-no-balao-lista');
    await lista.waitFor();
    assert.equal(await p.locator('.balao-da-ficha .pergunta-do-filme .balao-opcoes').count(), 0, 'a lista não se repete no topo da ficha');
    assert.equal(await p.locator('.balao-da-ficha .escolha-no-balao-caixa[data-atencao]').count(), 1, 'a Sessão está em destaque');
    assert.ok((await lista.getByRole('button').count()) >= 2, 'a Sessão abre com as sessões');
    await capturar(p, 'ficha-com-pergunta-v2-1440');
    await listaDaSessaoNaFicha(p, titanic);
    await conferirDestaque(titanic, true);
    await enterSegurado(p);
    assert.equal(await p.locator('.fileira.cima .cf-sessao', { hasText: '---' }).count(), 0);
    // V5: o segundo Kong fica marcado como repetido
    const kongs = p.locator('.fileira.cima .cartao-filme', { hasText: 'KONG' });
    assert.deepEqual(await kongs.evaluateAll((m) => m.map((x) => x.dataset.estado)), ['pronto', 'repetido']);
    await conferirDestaque(kongs.first(), false);
    assert.equal(await kongs.nth(1).locator('.cf-nota').textContent(), 'repetido');
    // A3: o repetido esmaece só o pôster; o texto dele fica legível
    await conferirContraste(p, kongs.nth(1), 'o card repetido');
    // A11: o deslize dos cards é o FLIP (transform), sem animar a posição e a largura pelo layout
    assert.doesNotMatch(await kongs.first().evaluate((c) => getComputedStyle(c).transitionProperty), /margin-left|width/, 'o card não anima margin-left nem width');
    // A12: a mono fica para claquete, caminho e código; a sessão do card e o contador da barra vão em Inter
    for (const seletor of ['.fileira.cima .cf-sessao', '.fileira.baixo .cf-linha', '.barra-da-fileira-rotulo small']) {
      assert.doesNotMatch(await p.locator(seletor).first().evaluate((x) => getComputedStyle(x).fontFamily), /Mono|monospace/, `${seletor} sem a mono`);
    }

    // V15: a Sessão da Tarde mostra a data; o filme sem data pede atenção antes do Enviar
    const deBaixo = p.locator('.fileira.baixo .cartao-filme');
    assert.deepEqual(await deBaixo.evaluateAll((c, d) => c.map((x) => x.querySelector(d)?.textContent ?? x.querySelector('.cf-nota')?.textContent), DATA), ['04/01', '05/01', 'sem data']);
    // o ano entre parênteses depois do título; o título não se edita no card
    assert.equal(await titanic.locator('.cf-titulo').textContent(), 'TITANIC (1997)');
    assert.equal(await p.locator('input.cf-titulo').count(), 0);
    await capturar(p, 'fileira-de-cima');
    await proximaFileira(p);
    await p.waitForTimeout(800);
    await capturar(p, 'fileira-de-baixo');
    assert.match(await deBaixo.nth(2).getAttribute('aria-label'), /Sem data$/, 'o sem data pede atenção');
    await conferirDestaque(deBaixo.nth(2), true);
    await deBaixo.nth(2).locator('.cf-titulo').click();
    // o clique no card com problema abre a ficha, com o aviso no topo
    await p.locator('.balao-da-ficha .pergunta-do-filme', { hasText: 'sem ela, o filme fica de fora dos cards' }).waitFor();
    // sem data: o campo Data em destaque (fundo e contorno de aviso) e com o foco
    const campoData = p.locator('.balao-da-ficha .ficha-filme-campo.pede');
    assert.equal(await campoData.locator('> span').first().textContent(), 'Data');
    assert.ok(await campoData.locator('input').evaluate((e) => e === document.activeElement), 'o foco vai para o campo da pergunta');
    await capturar(p, 'ficha-com-aviso-v2-1440');
    // A6: o campo em destaque mostra o foco (o anel por fora), e os campos comuns também
    const anel = (campo) => campo.evaluate((e) => getComputedStyle(e).boxShadow);
    assert.notEqual(await anel(campoData.locator('input')), 'none', 'o campo em destaque com o foco ganha o anel');
    const campoTitulo = p.locator('.balao-da-ficha').getByRole('textbox', { name: 'Título' });
    assert.equal(await anel(campoTitulo), 'none', 'sem o foco, sem o anel');
    await campoTitulo.focus();
    assert.notEqual(await anel(campoTitulo), 'none', 'o campo comum com o foco ganha o anel');
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('Escape');
    await p.locator('.balao-da-ficha').waitFor({ state: 'detached' });
    // A13: em 820, a ficha do filme da fileira de baixo para acima da barra da fileira
    await p.setViewportSize({ width: 820, height: 900 });
    await p.waitForTimeout(500);
    await deBaixo.nth(2).locator('.cf-titulo').click();
    await p.locator('.balao-da-ficha').waitFor();
    await p.waitForTimeout(300);
    const [fichaEm820, barraEm820] = await Promise.all([p.locator('.balao-da-ficha').boundingBox(), p.locator('.barra-da-fileira').boundingBox()]);
    assert.ok(fichaEm820.y + fichaEm820.height <= barraEm820.y - 7.5, `em 820, a ficha para acima da barra: ${JSON.stringify({ fichaEm820, barraEm820 })}`);
    await capturar(p, 'ficha-acima-da-barra-820');
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('Escape');
    await p.locator('.balao-da-ficha').waitFor({ state: 'detached' });
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.waitForTimeout(400);
    await fileiraAnterior(p);

    // V18: a semana que não precisou de card não diz "já tem card": a bolinha do pronto e a nota, sem o logo do Trello
    const semCard = deBaixo.nth(0);
    assert.match(await semCard.getAttribute('aria-label'), /Sem card: nada a produzir$/);
    assert.equal(await semCard.locator('.bolinha-estado').count(), 0, 'sem bolinha');
    assert.equal(await semCard.locator('.cf-nota.neutra').textContent(), 'sem card');
    assert.match(await semCard.locator('.cf-nota.neutra').getAttribute('data-dica'), /Nada a produzir/);
    assert.equal(await semCard.locator('.bolinha-estado.card').count(), 0);

    // sem o indicador de páginas no topo: a barra da fileira, no pé, é o único
    assert.equal(await p.locator('.previa-paginas, .previa-cab .bolinha').count(), 0, 'o topo não tem o indicador de páginas');

    await fileiraPorFileira(p);

    // V21: trocar de página (pela barra do pé ou pelo teclado) passa pela transição da página
    await p.evaluate(() => {
      window.__trocas = 0;
      const original = document.startViewTransition?.bind(document);
      document.startViewTransition = (f) => {
        window.__trocas++;
        return original ? original(f) : f();
      };
    });
    await irParaPagina(p, 2);
    await p.locator('.fileira.cima .cartao-filme', { hasText: 'FILME DA SEGUNDA PAGINA' }).waitFor({ timeout: 30000 });
    await p.keyboard.press('ArrowLeft');
    await p.locator('.fileira.cima .cartao-filme', { hasText: 'TITANIC' }).waitFor();
    assert.equal(await p.evaluate(() => window.__trocas), 2, 'a troca de página anima');

    // V6: nada vaza, sem rolagem de lado, sem palavra partida
    for (const largura of [1440, 1280, 1024, 820]) {
      await p.setViewportSize({ width: largura, height: 900 });
      await capturar(p, `previa-${largura}`);
      await conferirOCartao(p, largura);
    }
    await p.setViewportSize({ width: 1440, height: 900 });

    // o Criar cards: um card por filme pronto; o "---" e o repetido não vão
    // V10: o Criar cards mostra antes o resumo: quantos cards nascem e o que fica de fora; o toque leva ao filme
    await irParaPagina(p, 2);
    await p.locator('.fileira.cima .cartao-filme', { hasText: 'FILME DA SEGUNDA PAGINA' }).waitFor({ timeout: 30000 });
    await p.locator('.enviar-previa').click();
    const balao = p.locator('.balao-do-envio:not([inert])');
    await balao.waitFor();
    assert.equal(await balao.locator('.sf-conta').textContent(), '8 cards prontos · 2 filmes com pergunta');
    // cada parte do título fica inteira: nenhuma linha começa por "filmes" nem termina num número solto
    for (const largura of [1440, 1024]) {
      await p.setViewportSize({ width: largura, height: 900 });
      const linhas = await balao.locator('.sf-conta').evaluate((h) => {
        const t = h.firstChild.parentNode, out = [];
        const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          for (let i = 0; i < n.length; i++) {
            const r = document.createRange();
            r.setStart(n, i);
            r.setEnd(n, i + 1);
            const rc = r.getClientRects()[0];
            if (!rc || !n.data[i].trim()) continue;
            const y = Math.round(rc.top);
            if (!out.length || Math.abs(out[out.length - 1].y - y) > 4) out.push({ y, t: '' });
            out[out.length - 1].t += n.data[i];
          }
        }
        return t ? out.map((l) => l.t) : [];
      });
      for (const l of linhas) {
        assert.ok(!/^filmes?\b/.test(l), `o título não quebra o número do texto (${largura}): ${JSON.stringify(linhas)}`);
        assert.ok(!/\d$/.test(l), `a linha do título não termina num número solto (${largura}): ${JSON.stringify(linhas)}`);
      }
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    assert.equal(await balao.locator('.sf-nascem').textContent(), '7 cards de filme e 1 da semana da Sessão da Tarde');
    assert.deepEqual(await balao.locator('.sf-pendencias .sf-titulo').allTextContents(), ['TITANIC', 'sem título', 'TARDE SEM DATA']);
    assert.equal(await balao.locator('.sf-dica').textContent(), 'Os filmes com pergunta ficam para o próximo Criar cards.');
    // C1: o pôster sem filme fica de fora com a nota dele
    assert.equal(await balao.locator('.sf-pendencias li', { hasText: 'sem título' }).locator('.sf-nota').textContent(), 'pôster sem filme');
    assert.equal(trello.cards.length, 0, 'abrir o resumo não cria card');
    assert.doesNotMatch(await balao.locator('.sf-pendencias .sf-titulo').first().evaluate((x) => getComputedStyle(x).fontFamily), /Mono|monospace/, 'o título do que fica de fora sem a mono');
    await capturar(p, 'resumo-dos-cards');
    await balao.locator('.sf-pendencias button', { hasText: 'TITANIC' }).click();
    await p.locator('.fileira.cima .cartao-filme.destaque', { hasText: 'TITANIC' }).waitFor({ timeout: 10000 });
    assert.equal(await balao.count(), 0, 'o toque fecha o resumo');
    await p.locator('.enviar-previa').click();
    // a única exibição que já existe é a da semana sem card (card_ID nulo): nenhum card foi criado (R1)
    assert.equal(await balao.locator('.sf-trello').textContent(), 'nenhum criado ainda');
    await criarAosPoucos(p, trello);
    // os 5 prontos de cima que ganharam card mostram a bolinha do card, sem o logo do Trello
    await p.waitForFunction(() => document.querySelectorAll('.fileira.cima .cartao-filme[data-estado="criado"]').length === 5, null, { timeout: 30000 });
    assert.equal(await p.locator('.previa :is(.cartao-filme, .caixa-poster) :is(.ficha-marca, .bolinha-estado, .logo-do-trello)').count(), 0, 'nenhuma marca nem logo do Trello na prévia: o card certo não mostra nada');
    assert.equal(await p.locator('.caixa-poster .visto').count(), 0, 'nenhuma bolinha na quina do pôster');
    // A3: o card criado esmaece só o pôster
    await conferirContraste(p, p.locator('.fileira.cima .cartao-filme.enviado'), 'o card criado');
    const nomes = trello.cards.map((c) => c.nome).filter((n) => !/^SESSÃO DA TARDE/.test(n));
    assert.deepEqual(
      nomes.map((n) => n.replace(/^.*? \d\d\/\d\d - /, '')),
      ['PANTERA NEGRA 2: WAKANDA PARA SEMPRE (2022) INÉDITO', 'RYE LANE: UM AMOR INESPERADO (2023) INÉDITO', 'MISSAO IMPOSSIVEL: ACERTO DE CONTAS (2023) INÉDITO', 'GUARDIOES DA GALAXIA VOL. 3 (2023)', 'KONG - A ILHA DA CAVEIRA (2017)', 'FILME DA SEGUNDA PAGINA (2020)'],
    );
    assert.ok(nomes.every((n) => !n.startsWith('---')), 'nenhum card com "---"');
    // V19: o enviado não abre a ficha (o card já nasceu)
    const enviado = p.locator('.fileira.cima .cartao-filme', { hasText: 'GUARDIOES' });
    await enviado.locator('.cf-titulo').click();
    await p.waitForTimeout(200);
    assert.equal(await p.locator('.balao-da-ficha').count(), 0, 'o enviado não abre a ficha');
    await capturar(p, 'previa-enviada');

    // C2/C6/C8: a página com erro de leitura. O topo fica igual (o "+ filme" desligado, com o motivo; o "Ler página de
    // novo" relê a página), o aviso não fala do n8n e a barra não conta uma fileira que a página não tem
    segundaComErro = true;
    await irParaPagina(p, 2);
    await p.getByRole('button', { name: 'Ler página de novo' }).click();
    const aviso = p.locator('.pagina-erro');
    await aviso.waitFor({ timeout: 30000 });
    assert.match(await aviso.textContent(), /^Não deu para ler esta página\. Vale tentar de novo\./);
    assert.doesNotMatch(await aviso.textContent(), /n8n/);
    const mais = p.locator('.acrescentar-filme');
    assert.ok(await mais.isDisabled(), 'na página com erro, o "+ filme" fica desligado');
    assert.match((await mais.getAttribute('data-dica')) ?? (await mais.getAttribute('title')), /leia a página de novo/, 'com o motivo');
    assert.ok(!(await p.locator('.reler-pagina').isDisabled()), 'o "Ler página de novo" relê a página com erro');
    assert.equal(await p.locator('.barra-da-fileira-rotulo small').textContent(), 'sem fileira');
    await capturar(p, 'pagina-com-erro');
    segundaComErro = false;
    await p.locator('.reler-pagina').click();
    await p.locator('.fileira.cima .cartao-filme', { hasText: 'FILME DA SEGUNDA PAGINA' }).waitFor({ timeout: 30000 });

    // V20: o nome da prévia é o mesmo na lista e na tela, na mesma letra
    const naTela = await p.locator('.previa-cab h1').textContent();
    await p.goto(`${s.url}#/filmes`);
    const ficha = p.locator('.ficha-previa').first();
    await ficha.waitFor({ timeout: 30000 });
    assert.equal(await ficha.locator('b').textContent(), naTela);
    const letra = async (l) => l.evaluate((e) => getComputedStyle(e).fontFamily);
    assert.equal(await letra(ficha.locator('b')), await letra(p.locator('.titulo-serifa').first()), 'o nome na serifa dos títulos');
    await capturar(p, 'lista-de-previas');

    assert.deepEqual(erros, [], 'erros na página');
    const idDaPrevia = await p.evaluate(async () => (await (await fetch('/api/filmes/previas')).json())[0].id);
    await ctx.close();

    // V23: quem não tem "Revisar e enviar filmes" vê a prévia, mas não corrige nem envia
    const so = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': BRUNO } });
    const b = await so.newPage();
    b.on('pageerror', (e) => erros.push(e.message));
    await b.goto(s.url);
    await b.waitForLoadState('networkidle');
    s.db.prepare(`INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('so-ver-ficticio', 'Só vê', 99, '["ver"]', ?)`).run(new Date().toISOString());
    s.db.prepare(`UPDATE usuarios SET papel = 'so-ver-ficticio', ok_em = ? WHERE email = ?`).run(new Date().toISOString(), BRUNO);
    await b.goto(`${s.url}#/filmes/${encodeURIComponent(idDaPrevia)}`);
    await b.reload();
    await b.waitForFunction(() => document.querySelectorAll('.fileira.cima .cartao-filme[data-estado]').length === 8, null, { timeout: 30000 });
    const motivo = /Revisar e enviar filmes/;
    for (const botao of [b.locator('.enviar-previa'), b.locator('.reler-pagina')]) {
      assert.ok(await botao.isDisabled(), 'sem a permissão, desligado');
      assert.match(await botao.getAttribute('data-dica'), motivo);
    }
    const titulo = b.locator('.fileira.cima .cartao-filme', { hasText: 'TITANIC' }).locator('.cf-titulo');
    await titulo.click();
    await b.waitForTimeout(200);
    assert.equal(await b.locator('.balao-da-ficha').count(), 0, 'sem a permissão, o card não abre a ficha');
    assert.equal(await b.locator('.pergunta-do-filme').count(), 0, 'sem a permissão, nenhuma pergunta aberta');
    await capturar(b, 'previa-so-ver');
    assert.deepEqual(erros, [], 'erros na página');
    await so.close();

    // V11: o mesmo PDF de novo avisa e abre a que já existe; outro PDF com o mesmo nome é a correção
    const de_novo = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const d = await de_novo.newPage();
    d.on('pageerror', (e) => erros.push(e.message));
    const subirNaLista = async (buffer) => {
      await d.goto(`${s.url}#/filmes`);
      await d.getByRole('button', { name: 'Escolher arquivo' }).waitFor({ timeout: 30000 });
      await d.locator('input[type=file]').first().setInputFiles({ name: 'PREVIA_FICTICIA_COMPUTADOR.pdf', mimeType: 'application/pdf', buffer });
      await d.waitForFunction(() => /^#\/filmes\/.+/.test(location.hash), null, { timeout: 30000 });
      return d.evaluate(() => decodeURIComponent(location.hash.replace('#/filmes/', '')));
    };
    assert.equal(await subirNaLista(pdf), idDaPrevia, 'o mesmo PDF abre a prévia que já existe');
    await d.getByText('Esta prévia já estava aqui: abri a que já existe.').waitFor({ timeout: 10000 });
    const corrigida = await subirNaLista(await pdfDaPrevia('FIM DA CORRECAO'));
    assert.notEqual(corrigida, idDaPrevia);
    await d.goto(`${s.url}#/filmes`);
    const fichas = d.locator('.ficha-previa');
    await d.waitForFunction(() => document.querySelectorAll('.ficha-previa').length === 2, null, { timeout: 30000 });
    assert.deepEqual(await fichas.evaluateAll((f) => f.map((x) => !!x.querySelector('.etiqueta-email')?.textContent?.includes('correção'))), [true, false]);
    await capturar(d, 'lista-com-correcao');
    assert.deepEqual(erros, [], 'erros na página');
    await de_novo.close();

    // V3/V4: a ficha do filme, no computador
    const comFicha = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const f = await comFicha.newPage();
    f.on('pageerror', (e) => erros.push(e.message));
    await f.goto(`${s.url}#/filmes/${encodeURIComponent(idDaPrevia)}`);
    await fichaDoFilme(f, trello);
    // no tablet, a mesma ficha, presa ao cartão
    await f.setViewportSize({ width: 820, height: 1180 });
    await f.waitForTimeout(500);
    await capturar(f, 'previa-820');
    await f.getByRole('button', { name: 'Corrigir KONG: ILHA DA CAVEIRA' }).click();
    await f.locator('.balao-da-ficha').waitFor();
    const fora = await f.evaluate(() => {
      const r = [...document.querySelectorAll('.balao-da-ficha, .previa-pagina .cartao-filme')].map((e) => e.getBoundingClientRect());
      return r.filter((x) => x.left < 0 || x.right > window.innerWidth).length;
    });
    assert.equal(fora, 0, 'no tablet, a ficha e os cartões ficam na tela');
    await capturar(f, 'ficha-no-tablet');
    assert.deepEqual(erros, [], 'erros na página');
    await comFicha.close();

    // no celular, o card de cada filme da sequência tem o Corrigir e o Acrescentar filme, com a mesma ficha
    const celular = await navegador.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const c = await celular.newPage();
    c.on('pageerror', (e) => erros.push(e.message));
    await c.goto(`${s.url}#/filmes/${encodeURIComponent(idDaPrevia)}`);
    await c.locator('.sequencia-item .card-celular').first().waitFor({ timeout: 30000 });
    // a página ampliada na coluna do filme: o cabeçalho (a data e a sessão), o pôster e a legenda
    await c.waitForTimeout(800);
    await capturar(c, 'sequencia-no-celular');
    // o primeiro filme que ainda se corrige (os enviados não têm o Corrigir)
    const cardAtual = c.locator('.card-celular').filter({ has: c.getByRole('button', { name: 'Corrigir' }) }).first();
    await cardAtual.scrollIntoViewIfNeeded();
    await c.waitForTimeout(400);
    await cardAtual.getByRole('button', { name: 'Corrigir' }).click();
    const fichaNoCelular = c.locator('.balao-da-ficha');
    await fichaNoCelular.waitFor();
    assert.equal(await fichaNoCelular.getByRole('textbox', { name: 'Título' }).inputValue(), (await cardAtual.locator('.cc-titulo .cf-grifo').textContent()).trim());
    const cabe = () => c.evaluate(() => {
      const b = document.querySelector('.balao-da-ficha').getBoundingClientRect();
      return document.documentElement.scrollWidth <= window.innerWidth && b.left >= 0 && b.right <= window.innerWidth && b.bottom <= window.innerHeight;
    });
    assert.ok(await cabe(), 'no celular, a ficha cabe na tela');
    // A14: no celular, a pílula da Sessão tem a altura dos campos em volta (44px)
    assert.ok((await fichaNoCelular.getByRole('button', { name: 'Sessão' }).boundingBox()).height >= 44, 'a Sessão com 44px no toque');
    await capturar(c, 'ficha-no-celular');
    await c.keyboard.press('Escape');
    await fichaNoCelular.waitFor({ state: 'detached' });
    await cardAtual.getByRole('button', { name: '+ filme' }).click();
    await fichaNoCelular.waitFor();
    assert.ok(await fichaNoCelular.getByRole('button', { name: 'Pôr na página' }).isDisabled());
    assert.ok(await cabe(), 'no celular, a ficha vazia cabe na tela');
    await capturar(c, 'acrescentar-no-celular');
    await c.keyboard.press('Escape');
    await fichaNoCelular.waitFor({ state: 'detached' });
    // A9: no iPhone com as barras do Safari (390 x 664), o Corrigir e o "+ filme" do card ficam à vista
    await c.setViewportSize({ width: 390, height: 664 });
    await c.waitForTimeout(600);
    const acoes = await c.evaluate(() => {
      const card = [...document.querySelectorAll('.card-celular')].find((k) => k.querySelector('.cc-corrigir'));
      card.scrollIntoView({ block: 'nearest' });
      const k = card.getBoundingClientRect();
      return [...card.querySelectorAll('.cc-corrigir, .cc-acrescentar')].map((b) => {
        const r = b.getBoundingClientRect();
        return { botao: b.textContent.trim(), aVista: r.top >= Math.max(0, k.top) && r.bottom <= Math.min(window.innerHeight, k.bottom) + 0.5 };
      });
    });
    assert.deepEqual(acoes.map((a) => a.aVista), [true, true], `no iPhone, as ações do card à vista: ${JSON.stringify(acoes)}`);
    await capturar(c, 'iphone-664');
    // #645: na tela estreita, a caixinha não cobre as ações do card
    await c.setViewportSize({ width: 360, height: 740 });
    await caberiaACaixinha(c, '.cc-ficha', 'a prévia a 360');
    assert.deepEqual(erros, [], 'erros na página');
    await celular.close();

    // A8: com 200% de zoom (1440 x 900 vira 720 x 450), os cards da fileira abrem inteiros acima da barra
    const ampliada = await navegador.newContext({ viewport: { width: 720, height: 450 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const z = await ampliada.newPage();
    z.on('pageerror', (e) => erros.push(e.message));
    await z.goto(`${s.url}#/filmes/${encodeURIComponent(idDaPrevia)}`);
    await z.locator('.fileira.cima .cartao-filme').first().waitFor({ timeout: 30000 });
    await z.waitForTimeout(1500);
    const comZoom = await z.evaluate(() => {
      const barra = document.querySelector('.barra-da-fileira').getBoundingClientRect();
      const cards = [...document.querySelectorAll('.fileira.cima .cartao-filme')].map((c) => c.getBoundingClientRect());
      return { sobABarra: cards.filter((c) => c.bottom > barra.top || c.top < 0).length, largura: document.documentElement.scrollWidth <= window.innerWidth };
    });
    await capturar(z, 'zoom-200');
    assert.deepEqual(comZoom, { sobABarra: 0, largura: true }, 'com o zoom, os cards inteiros acima da barra e sem rolagem de lado');
    await capturar(z, 'zoom-200');
    assert.deepEqual(erros, [], 'erros na página');
    await ampliada.close();
    console.log('ok: a prévia no computador: a data, a sessão desconhecida, o repetido, o cartão que não vaza, uma fileira por vez e o Criar cards');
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
module.exports = { subirComAPrevia, subirOPdf, LIA };
