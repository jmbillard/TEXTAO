// Ponta a ponta do texto largo no card aberto (#417, `npm run e2e:texto-largo`), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/texto-largo-no-card.e2e.cjs`.
//
// O defeito: no celular, o texto do roteiro no card aberto (#408) deixava o card mais largo que a tela (o título, os
// botões e o pé cortados), com as linhas e a imagem vazando. Aqui, um roteiro FICTÍCIO montado na hora em .docx (a
// biblioteca `docx`), com o que o roteiro de verdade tinha: duas colunas, a fonte grande no documento (28 pt), caminhos
// de arquivo, uma linha longa sem espaço e uma imagem larga. Ele entra pelo importador de verdade (o da Entrada, no
// navegador), vira o roteiro ligado a uma Produção fictícia e o card é aberto no celular e no computador. Confere:
// 1. nada rola de lado: a página, o card e a área que rola do card cabem na tela;
// 2. nada vaza do texto: as linhas, a palavra longa e a imagem ficam dentro da caixa do texto (e da coluna da grade);
// 3. o texto tem o tratamento da revisão: a letra da folha (a fonte do documento não passa), a quebra até no meio da
//    palavra e a imagem limitada à largura;
// 4. a revisão do mesmo roteiro, como referência: também sem rolar de lado.
// Servidor, banco, Vite e portas próprios (os do `subir`: pasta temporária e portas livres). Com CAPTURAS=<pasta>,
// guarda as capturas. Nomes, e-mails, caminhos e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/texto-largo-no-card.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';

const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-maratona-largo';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'MARATONA 9/12 RJ';
const ARTE = [{ id: 'recArteMaratona', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Lia Moraes"]', artes: 'LARGADA NO DOMINGO', praca: null, filme: null, data_entrada: sp(mais(hoje, -2), '10:05') } }];
const DESIGNERS = [{ id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } }];

/* ---------- o roteiro fictício em .docx ---------- */

// a linha longa sem espaço e os caminhos de arquivo (inventados)
const SEM_ESPACO = `REFERENCIA_${'MARATONA_DO_RIO_CLIPE_DA_LARGADA_'.repeat(7)}FINAL.MXF`;
// o comentário (a etiqueta tingida): longo, para quebrar linhas na coluna
const COMENTARIO = 'Comentário da redação: conferir com a produção se as imagens da orla e da subida do morro já estão liberadas para a chamada de domingo';
const CAMINHOS = ['ACERVO > CANAL FICTICIO > CLIPE_DA_LARGADA_NA_ORLA_(VERSAO_LONGA_SEM_CORTE).MXF', 'ACERVO > TV EXEMPLO SUL > IMAGENS_DOS_CORREDORES_NA_SUBIDA_DO_MORRO_2026.MP4', '\\\\servidor-ficticio\\promo\\maratona\\artes\\abertura\\referencias_de_logo_e_tipografia_final.psd'];

/** Um PNG largo (1600 × 320), desenhado no navegador (o canvas), para a imagem do roteiro. */
const pngLargo = (p) =>
  p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1600;
    c.height = 320;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 1600, 320);
    grad.addColorStop(0, '#1d2b64');
    grad.addColorStop(1, '#3a6073');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1600, 320);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) g.fillRect(60 + i * 128, 120, 80, 80);
    return c.toDataURL('image/png').split(',')[1];
  });

/** O .docx fictício: duas colunas, fonte de 28 pt, os caminhos, a linha sem espaço e a imagem larga (600 pt). */
async function docxLargo(png) {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun } = require('docx');
  const GRANDE = 56; // em meio-ponto: 28 pt
  const t = (text, extra = {}) => new TextRun({ text, size: GRANDE, font: 'Times New Roman', ...extra });
  const celula = (...pars) => new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: pars });
  const linha = (e, d) => new TableRow({ children: [celula(...e), celula(...d)] });
  const p = (...runs) => new Paragraph({ children: runs });
  const doc = new Document({
    creator: 'Redação fictícia',
    sections: [
      {
        children: [
          p(t('LOCUTOR: TIAGO')),
          p(t("DURAÇÃO: 30''")),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              linha([p(t('Ilustrar com a largada na orla', { italics: true }))], [p(t('LOC: '), t('LARGADA NO DOMINGO', { underline: {} }))]),
              ...CAMINHOS.map((c) => linha([p(t(c, { italics: true, color: 'C55A11' }))], [p(t('A CIDADE INTEIRA CORRE JUNTO, DO COMEÇO AO FIM DA PROVA.'))])),
              linha([p(t(SEM_ESPACO, { italics: true }))], [p(t('QUEM CHEGA PRIMEIRO? ACOMPANHE AO VIVO.'))]),
              linha([p(t('Ilustrar com a chegada'))], [p(t('ESTREIA NO DOMINGO. '), t(COMENTARIO, { highlight: 'lightGray' }), t(' E A CIDADE CORRE.')), p(t('LOC: '), t(COMENTARIO.toUpperCase(), { highlight: 'lightGray' }))]),
              linha([p(new ImageRun({ type: 'png', data: Buffer.from(png, 'base64'), transformation: { width: 800, height: 160 } }))], [p(t('NA TELA FINAL, TODAS AS LOGOS DOS PARCEIROS FICTÍCIOS.'))]),
            ],
          }),
        ],
      },
    ],
  });
  return (await Packer.toBuffer(doc)).toString('base64');
}

/** Importa o .docx pelo importador de verdade (o módulo da Entrada, servido pelo Vite) e liga o roteiro à Produção. */
async function semear(nav, s) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  const ctx = await nav.newContext();
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/designer/producoes`);
  const docx = await docxLargo(await pngLargo(p));
  const { meta, doc } = await p.evaluate(async (b64) => {
    const { lerArquivo, interpretar, montarDoc } = await import('/src/importar/index.ts');
    const dados = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const imp = interpretar(await lerArquivo(dados, 'MARATONA_09_12.docx'), { anoPadrao: 2026 });
    // as cores perguntadas viram "produção", e o marca-texto cinza, "comentário", como a equipe responde na Entrada
    const respostas = Object.fromEntries(imp.perguntas.map((q) => [q.id, q.estilo === 'marca-texto' ? 'comentario' : 'producao']));
    return { meta: imp.meta, doc: montarDoc(imp, respostas) };
  }, docx);
  await ctx.close();
  const texto = JSON.stringify(doc);
  assert.match(texto, /"type":"linha"/, 'o roteiro fictício em duas colunas');
  assert.match(texto, /"type":"imagem"/, 'com a imagem larga');
  assert.ok(texto.includes(SEM_ESPACO), 'com a linha longa sem espaço');
  assert.match(texto, /"tipo":"comentario"/, 'com o comentário tingido');
  // nenhum atributo de letra no documento (o schema do roteiro não guarda a fonte nem o tamanho do Word)
  const chaves = new Set();
  JSON.stringify(doc, (k, v) => (chaves.add(k), v));
  assert.deepEqual([...chaves].filter((k) => /font|size|style/i.test(k)), [], 'a fonte do documento não entra no texto');
  const m = { ...meta, claquete: CLAQUETE, titulo: 'Maratona', redator: 'Bia Nunes', editor: 'Eva Manhã', dataExibicao: mais(hoje, 3), status: 'rascunho' };
  const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta: m, doc, revisao: 1, criadoEm: sp(mais(hoje, -2), '09:48'), atualizadoEm: new Date().toISOString() }, nArtes: 1, marco: 'exportou' }) });
  if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
}

/* ---------- as medidas ---------- */

/** As etiquetas (o fundo tingido do comentário, com o recuo dele) que passam da borda do texto, na tela. */
const etiquetasFora = (raiz) =>
  [...document.querySelectorAll(`${raiz} .texto`)].flatMap((t) => {
    const r = t.getBoundingClientRect();
    return [...t.querySelectorAll('.etq')].filter((e) => [...e.getClientRects()].some((b) => b.width > 0 && (b.right > r.right + 0.5 || b.left < r.left - 0.5))).map((e) => `etq[${e.dataset.tipo}]`);
  });

/** O que passa da tela, do card ou da caixa do texto (e, na grade das colunas, da célula). */
const medir = (p) =>
  p.evaluate(() => {
    const largura = innerWidth;
    const fora = (e, r) => {
      const b = e.getBoundingClientRect();
      return b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1);
    };
    const card = document.querySelector('.card-aberto');
    const caixa = document.querySelector('.cu-texto-caixa');
    const rc = card.getBoundingClientRect();
    const rx = caixa.getBoundingClientRect();
    const nome = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`;
    return {
      pagina: document.documentElement.scrollWidth - largura,
      card: { esq: Math.round(rc.left), dir: Math.round(rc.right), largura },
      rolam: [...document.querySelectorAll('.card-aberto-rolar, .card-aberto, .cu, .cu-texto-rolar')].filter((e) => e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)).map((e) => `${nome(e)} ${e.scrollWidth}>${e.clientWidth}`),
      foraDaCaixa: [...caixa.querySelectorAll('*')].filter((e) => fora(e, rx)).map(nome),
      foraDaCelula: [...caixa.querySelectorAll('.celula')].flatMap((c) => [...c.querySelectorAll('img, p')].filter((e) => fora(e, c.getBoundingClientRect())).map(nome)),
      imagens: [...caixa.querySelectorAll('img.imagem-roteiro')].map((i) => ({ img: Math.round(i.getBoundingClientRect().width), celula: Math.round((i.closest('.celula') ?? i.parentElement).getBoundingClientRect().width) })),
    };
  });
/** A letra e a quebra do texto, nos mesmos parágrafos (o da esquerda, a instrução; o da direita, o texto). */
const letra = (p, raiz) =>
  p.evaluate((raiz) => {
    const achar = (t) => [...document.querySelectorAll(`${raiz} .texto .celula p`)].find((e) => e.textContent.includes(t));
    const de = (el) => {
      const c = getComputedStyle(el);
      return `${c.fontFamily} ${c.fontSize}/${c.lineHeight}`;
    };
    const esq = achar('Ilustrar com a largada');
    const dir = achar('A CIDADE INTEIRA');
    return { familia: getComputedStyle(dir).fontFamily, tamanho: getComputedStyle(dir).fontSize, esquerda: de(esq), direita: de(dir), quebra: getComputedStyle(dir).overflowWrap };
  }, raiz);

async function abrirCard(nav, s, { largura, tema = 'claro', email = LIA }) {
  const celular = largura < 600;
  const ctx = await nav.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, colorScheme: tema === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  const c = p.locator('.prod-card', { hasText: 'MARATONA' }).first();
  await c.waitFor({ timeout: 30000 });
  await c.click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cu').waitFor();
  if (celular) {
    const secao = painel.locator('.cu-secao[data-secao="texto"]');
    await secao.waitFor();
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo h3 button').tap();
    await secao.locator('.cu-dobra:not(.fechada) .texto .celula').first().waitFor();
  } else await painel.locator('.cu-texto-caixa .texto .celula').first().waitFor();
  await painel.locator('.cu-texto-caixa img.imagem-roteiro').evaluate((i) => i.decode().catch(() => {}));
  await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  await p.waitForTimeout(200);
  return { ctx, p, painel, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** A revisão do mesmo roteiro, como referência: a letra e a quebra da folha. */
async function naRevisao(nav, s, largura) {
  const celular = largura < 600;
  // pelo "abrir a revisão" do próprio card
  const { ctx, p } = await abrirCard(nav, s, { largura });
  await p.goto(new URL(await p.locator('.cu-texto-revisao').getAttribute('href'), p.url()).href);
  await p.locator('.corpo .texto .celula p').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(300);
  const l = await letra(p, '.corpo');
  const etiquetas = await p.evaluate(etiquetasFora, '.corpo');
  const pagina = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await capturar(p, `revisao-${celular ? 'celular' : 'computador'}`);
  await ctx.close();
  return { letra: l, pagina, etiquetas };
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  const nav = await chromium.launch();
  let falhou = false;
  try {
    await semear(nav, s);
    for (const largura of [390, 1440]) {
      const lugar = largura < 600 ? 'celular' : 'computador';
      const revisao = await naRevisao(nav, s, largura);
      assert.ok(revisao.pagina <= 0, `${lugar}: a revisão não rola de lado (referência)`);
      assert.deepEqual(revisao.etiquetas, [], `${lugar}: na revisão, nenhuma etiqueta passa da borda do texto`);
      for (const [visao, email] of [['designer', LIA], ['editor', EDU]])
        for (const tema of temasDaRodada()) {
          const nome = `${visao}-${lugar}-${tema}`;
          const { ctx, p, painel, erros } = await abrirCard(nav, s, { largura, tema, email });
          // as capturas antes das medidas: quando falha, mostram o que falhou
          await capturar(p, `card-${nome}`);
          if (lugar === 'celular') {
            // o fim do texto (a imagem e a linha sem espaço)
            await painel.locator('.cu-texto-caixa img.imagem-roteiro').scrollIntoViewIfNeeded();
            await capturar(p, `card-imagem-${nome}`);
          }
          const m = await medir(p);
          // 1. nada rola de lado: a página, o card e o que rola dentro dele
          assert.ok(m.pagina <= 0, `${nome}: a página não rola de lado (${m.pagina} px a mais)`);
          assert.ok(m.card.esq >= 0 && m.card.dir <= m.card.largura, `${nome}: o card cabe na tela (${JSON.stringify(m.card)})`);
          assert.deepEqual(m.rolam, [], `${nome}: nada do card rola de lado`);
          // 2. nada vaza da caixa do texto nem da célula; a imagem cabe na coluna
          assert.deepEqual(m.foraDaCaixa, [], `${nome}: nada vaza da caixa do texto`);
          assert.deepEqual(m.foraDaCelula, [], `${nome}: nada vaza da coluna`);
          assert.deepEqual(await p.evaluate(etiquetasFora, '.cu-texto-caixa'), [], `${nome}: nenhuma etiqueta (o comentário tingido) passa da borda do texto`);
          assert.ok(m.imagens.length === 1 && m.imagens.every((i) => i.img <= i.celula), `${nome}: a imagem cabe na coluna (${JSON.stringify(m.imagens)})`);
          // 3. a largura do card não depende da largura mínima do texto. O Chromium do teste deixa a palavra longa
          //    quebrar já na conta da largura mínima (o `break-word`); o Safari do iPhone segue a regra do CSS e conta a
          //    palavra inteira, e era isso que alargava o card (#417). Uma peça inquebrável de 1200 px no texto faz o
          //    papel da palavra longa do Safari: a caixa do texto e o card continuam na largura da tela ou da coluna.
          const antes = await painel.locator('.cu-texto-caixa').boundingBox();
          const largo = await p.evaluate(() => {
            const peca = document.createElement('span');
            peca.style.cssText = 'display:inline-block;width:1200px;height:1px';
            peca.dataset.teste = 'inquebravel';
            document.querySelector('.cu-texto-caixa .texto').append(peca);
            const caixa = document.querySelector('.cu-texto-caixa').getBoundingClientRect();
            const card = document.querySelector('.card-aberto').getBoundingClientRect();
            return { caixa: Math.round(caixa.width), card: Math.round(card.width), tela: innerWidth };
          });
          // a captura com a peça: o card como o Safari do iPhone o desenha com a palavra longa
          if (lugar === 'celular') {
            await painel.locator('.cu-texto-caixa .texto .celula').first().scrollIntoViewIfNeeded();
            await capturar(p, `card-como-no-safari-${nome}`);
          }
          await p.evaluate(() => document.querySelector('[data-teste="inquebravel"]').remove());
          assert.ok(Math.abs(largo.caixa - Math.round(antes.width)) <= 1 && largo.card <= largo.tela, `${nome}: a largura mínima do texto não alarga o card (${JSON.stringify(largo)}, antes ${Math.round(antes.width)})`);
          // 4. a letra da folha (não a do documento) e a quebra até no meio da palavra, como na revisão
          const l = await letra(p, '.cu-texto-caixa');
          assert.equal(l.familia, revisao.letra.familia, `${nome}: a letra da revisão`);
          assert.doesNotMatch(l.familia, /Times/i, `${nome}: a fonte do documento não passa`);
          // no celular, o mesmo tamanho da revisão; no computador, a coluna do card usa a letra um pouco menor (#408)
          if (lugar === 'celular') assert.deepEqual([l.esquerda, l.direita], [revisao.letra.esquerda, revisao.letra.direita], `${nome}: a letra da revisão, nas duas colunas`);
          else assert.ok(parseFloat(l.tamanho) <= parseFloat(revisao.letra.tamanho), `${nome}: a letra não maior que a da revisão (${l.tamanho} × ${revisao.letra.tamanho})`);
          assert.equal(l.quebra, 'anywhere', `${nome}: a quebra até no meio da palavra`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
    }
    console.log('ok: o texto largo no card aberto (#417): no celular e no computador, nada rola de lado nem vaza; a letra e a quebra da revisão; a imagem cabe na coluna');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
principal();
