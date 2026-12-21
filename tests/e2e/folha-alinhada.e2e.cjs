// Ponta a ponta do layout da folha de escrita (#435), rodado à parte do vitest: `npm run e2e:folha-alinhada`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede). Mede,
// no navegador de verdade:
//  1. a faixa da página (a `FaixaDaAprovacao` e as outras `escrita-so-lendo`): as bordas esquerda e direita coincidem
//     com as do conteúdo abaixo dela (a folha e os cartões da lateral), com 1 px de tolerância, em todos os estados (em
//     aprovação, com e sem os botões; para corrigir; aprovado; a pergunta da liberação; só lendo), em três larguras do
//     computador; com a barra de rolagem que ocupa lugar (a do Windows e do Linux), com a lateral alta, que anda com a página; no celular,
//     com as dos cartões abaixo da folha;
//  2. a praça da folha é o `SeletorDePraca`, o mesmo da claquete preta da revisão: as mesmas medidas (altura, borda,
//     letra, recuo), só a tinta muda com o fundo; o estado que pede atenção (o Mandar barrado) não tem contorno;
//  3. a etiqueta do cursor do colega (o nome, na escrita e na revisão) é um retângulo de cantos pequenos, colado ao
//     cursor, na cor da pessoa, que não cobre as letras da linha de cima e não vaza da folha nem da tela.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:folha-alinhada
// Com CAPTURAS=pasta, grava as capturas (densidade 2), no escuro.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { escolherNoBalao, valorDoBalao } = require('./coerencia.cjs');
const { pracaDaClaquete } = require('./escrita/comum.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
let devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:folha-alinhada');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const BIA = 'bia.prado@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }], redatores: ['Redator Fictício'], editores: ['Editor Fictício'], pauta: [] };
const ID = 'folha-alinhada-1';
const ID_CELULAR = 'folha-alinhada-2';
const ID_REVISAO = 'folha-alinhada-revisao';

const ENV_CADASTROS = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi' };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
}

/** As conferências que não passaram: o teste segue até o fim (as capturas saem todas) e falha com a lista inteira. */
const falhas = [];
function confere(passou, texto) {
  if (passou) return;
  falhas.push(texto);
  console.log(`  FALHOU: ${texto}`);
}

async function abrir(navegador, url, caminho, email, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 820 }, colorScheme: 'dark', ...opcoes, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${caminho}`);
  return { ctx, p, erros };
}
const liberada = (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
const faixa = (p) => p.locator('.escrita-aprovacao');
/** #460: a praça mora na claquete, como no protótipo. */
const praca = pracaDaClaquete;
const esperarFaixa = (p, estado) => p.waitForSelector(`.escrita-aprovacao[data-aprovacao="${estado}"]`, { timeout: 10000 });
/** #460: quem aprova abre o roteiro em aprovação na Folha, com a faixa presa no alto, por cima da mesa. */
async function faixaNaFolha(p, onde) {
  await p.waitForSelector('.pagina-escrita.modo-folha > .escrita-aprovacao.na-folha', { timeout: 10000 });
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const f = document.querySelector('.escrita-aprovacao.na-folha').getBoundingClientRect();
    // #610: sai-se da Folha pelo expandir no canto da folha, que a faixa não pode cobrir
    const x = document.querySelector('.expandir-a-folha').getBoundingClientRect();
    const cobre = x.left < f.right && f.left < x.right && x.top < f.bottom && f.top < x.bottom;
    return { esquerda: f.left, direita: innerWidth - f.right, expandir: x.width > 0 && x.height > 0, cobre, rolaDeLado: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  confere(m.esquerda >= 11 && m.direita >= 11 && Math.abs(m.esquerda - m.direita) <= 1, `${onde}: a faixa na Folha, no meio e dentro da tela (${m.esquerda.toFixed(1)} e ${m.direita.toFixed(1)})`);
  confere(m.expandir && !m.cobre, `${onde}: o expandir que sai da Folha à vista, fora da faixa`);
  confere(!m.rolaDeLado, `${onde}: na Folha, a página não rola para o lado`);
}
/** Sai da Folha (o expandir no canto da folha), para conferir a faixa na escrita. */
async function sairDaFolha(p) {
  await p.locator('.expandir-a-folha[aria-pressed="true"]').click();
  await p.waitForSelector('.pagina-escrita:not(.modo-folha)');
  await p.waitForTimeout(400);
}
const capturar = async (p, nome, opcoes = {}) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes });
};

/** As bordas de cada faixa da página e as do conteúdo abaixo dela (os filhos à vista da `.escrita`). */
const bordas = (p) =>
  p.evaluate(() => {
    // da lateral valem os cartões: de 1180 px para cima ela rola por dentro e a caixa dela leva, à direita, a faixa da barra
    const filhos = [...document.querySelectorAll('.escrita > *')].flatMap((e) => (e.matches('.escrita-lado') ? [...e.children] : [e])).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    // no celular, a folha sangra até as bordas da tela: valem os cartões abaixo dela
    const caixas = innerWidth <= 600 ? filhos.filter((r) => r.left > 0.5) : filhos;
    return {
      esquerda: Math.min(...caixas.map((r) => r.left)),
      direita: Math.max(...caixas.map((r) => r.right)),
      faixas: [...document.querySelectorAll('.escrita-so-lendo')].map((e) => ({ nome: e.getAttribute('data-aprovacao') ?? 'so-lendo', esquerda: e.getBoundingClientRect().left, direita: e.getBoundingClientRect().right })),
      rolaDeLado: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
/** A faixa alinhada com o conteúdo abaixo dela, nas larguras pedidas (a página volta à largura de antes). */
async function faixaAlinhada(p, onde, { larguras = [1280, 1440, 1100], minimo = 1 } = {}) {
  const antes = p.viewportSize();
  for (const largura of larguras) {
    if (largura !== antes.width) await p.setViewportSize({ width: largura, height: antes.height });
    await p.waitForTimeout(largura === antes.width ? 350 : 500);
    const b = await bordas(p);
    confere(b.faixas.length >= minimo, `${onde}, ${largura} px: a faixa à vista`);
    for (const f of b.faixas) {
      confere(Math.abs(f.esquerda - b.esquerda) <= 1, `${onde}, ${largura} px: a borda esquerda da faixa (${f.nome}) em ${f.esquerda.toFixed(1)}, a do conteúdo em ${b.esquerda.toFixed(1)}`);
      confere(Math.abs(f.direita - b.direita) <= 1, `${onde}, ${largura} px: a borda direita da faixa (${f.nome}) em ${f.direita.toFixed(1)}, a do conteúdo em ${b.direita.toFixed(1)}`);
    }
    confere(!b.rolaDeLado, `${onde}, ${largura} px: a página não rola para o lado`);
  }
  if (p.viewportSize().width !== antes.width) await p.setViewportSize(antes);
  await p.waitForTimeout(300);
}

/** As medidas do seletor de praça que não dependem do fundo (a tinta muda com o papel ou com a claquete preta). */
const MEDIDAS = ['height', 'minWidth', 'paddingLeft', 'paddingRight', 'borderTopWidth', 'borderTopStyle', 'borderTopLeftRadius', 'fontSize', 'fontWeight', 'fontFamily', 'letterSpacing', 'justifyContent', 'columnGap', 'backgroundColor'];
/** A lista das praças que o "Falta a praça" abriu: confere que abriu e fecha com o Esc. O botão ignora o clique em até
    250 ms depois de fechar o balão (#509): quem abre de novo espera passar. */
async function fecharAListaDasPracas(p) {
  await p.waitForSelector('.escolha-no-balao-lista', { timeout: 3000 });
  await p.keyboard.press('Escape');
  await p.waitForSelector('.escolha-no-balao-lista', { state: 'detached' });
  await p.waitForTimeout(300);
}
const medidasDaPraca = (alvo) =>
  alvo.locator('.escolha-no-balao').evaluate((b, medidas) => {
    const cs = getComputedStyle(b);
    return { peca: !!b.closest('.seletor-de-praca'), medidas: Object.fromEntries(medidas.map((m) => [m, cs[m]])), contorno: `${cs.outlineStyle} ${cs.outlineWidth}`, corDaBorda: cs.borderTopColor, cor: cs.color, sombra: cs.boxShadow };
  }, MEDIDAS);

/** O cursor do colega com o nome: a etiqueta, a barra e as letras da linha de cima. */
const cursorDe = (p, nome, textoDaPagina) =>
  p.evaluate(
    ([quem, seletor]) => {
      const etiqueta = [...document.querySelectorAll('.collaboration-cursor__label')].find((e) => e.textContent.trim() === quem);
      if (!etiqueta) return null;
      const barra = etiqueta.closest('.collaboration-cursor__caret');
      const cs = getComputedStyle(etiqueta);
      const r = etiqueta.getBoundingClientRect();
      const b = barra.getBoundingClientRect();
      const folha = (etiqueta.closest('.folha-escrita, .folha') ?? document.body).getBoundingClientRect();
      // as letras da linha de cima: o parágrafo anterior, até a linha de base (o texto do roteiro é em maiúsculas)
      const p = barra.closest('p');
      const acima = p?.previousElementSibling;
      let linhaDeBase = null;
      if (acima) {
        const marca = document.createElement('span');
        marca.style.cssText = 'display:inline-block;width:0;height:0';
        acima.appendChild(marca);
        linhaDeBase = marca.getBoundingClientRect().bottom;
        marca.remove();
      }
      return {
        raios: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(parseFloat),
        fundo: cs.backgroundColor,
        corDaBarra: getComputedStyle(barra).borderLeftColor,
        etiqueta: { esquerda: r.left, direita: r.right, topo: r.top, base: r.bottom, altura: r.height },
        barra: { esquerda: b.left, direita: b.right, topo: b.top },
        folha: { esquerda: folha.left, direita: folha.right, topo: folha.top },
        tela: innerWidth,
        linhaDeBase,
        seletor,
      };
    },
    [nome, textoDaPagina],
  );
function etiquetaRetangular(c, onde) {
  confere(!!c, `${onde}: a etiqueta do cursor à vista`);
  if (!c) return;
  confere(c.raios.every((r) => r <= 3), `${onde}: a etiqueta é um retângulo de cantos pequenos (os raios: ${c.raios.join(', ')} px)`);
  confere(c.fundo === c.corDaBarra, `${onde}: a etiqueta na cor da pessoa (${c.fundo}), a mesma da barra (${c.corDaBarra})`);
  // colada à barra: abre para a direita dela ou, perto da borda direita da folha, para a esquerda
  confere(Math.abs(c.etiqueta.esquerda - c.barra.esquerda) <= 1 || Math.abs(c.etiqueta.direita - c.barra.direita) <= 1, `${onde}: a etiqueta colada à barra do cursor (${c.etiqueta.esquerda.toFixed(1)} a ${c.etiqueta.direita.toFixed(1)}; a barra, ${c.barra.esquerda.toFixed(1)} a ${c.barra.direita.toFixed(1)})`);
  confere(Math.abs(c.etiqueta.base - c.barra.topo) <= 1.5, `${onde}: a etiqueta termina onde a barra começa (${c.etiqueta.base.toFixed(1)} e ${c.barra.topo.toFixed(1)})`);
  if (c.linhaDeBase !== null) confere(c.etiqueta.topo >= c.linhaDeBase - 0.5, `${onde}: a etiqueta não cobre as letras da linha de cima (o topo em ${c.etiqueta.topo.toFixed(1)}, a linha de base de cima em ${c.linhaDeBase.toFixed(1)})`);
  confere(c.etiqueta.esquerda >= c.folha.esquerda - 0.5 && c.etiqueta.direita <= c.folha.direita + 0.5, `${onde}: a etiqueta não vaza da folha (${c.etiqueta.esquerda.toFixed(1)} a ${c.etiqueta.direita.toFixed(1)}; a folha, ${c.folha.esquerda.toFixed(1)} a ${c.folha.direita.toFixed(1)})`);
  confere(c.etiqueta.esquerda >= 0 && c.etiqueta.direita <= c.tela + 0.5, `${onde}: a etiqueta não vaza da tela`);
}

/** O roteiro da revisão (fictício), da Lia, que a Bia edita junto. */
const P = (texto) => ({ type: 'paragraph', content: [{ type: 'text', text: texto }] });
async function semearRevisao(api) {
  const h = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4);
  const iso = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
  const claquete = `CHAMADA_FESTIVAL_${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
  const meta = { claquete, titulo: 'Festival', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: iso, capitulo: null, edicao: '', praca: '', redator: 'Redator Fictício', editor: 'Editor Fictício', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const agora = new Date().toISOString();
  const doc = { type: 'doc', content: [P('TÉC: abre na plateia lotada, as luzes do palco acendendo.'), P('LOC: NESTE SÁBADO, O PALCO É DE QUEM CANTA.'), P('LOC: DOZE VOZES, UMA SÓ FINAL, E O PÚBLICO DECIDE QUEM LEVA O TROFÉU PARA CASA NESTE SÁBADO.')] };
  const roteiro = { id: ID_REVISAO, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, compartilhadoCom: [{ email: BIA, editar: true }] };
  const r = await fetch(`${api}/roteiros/${ID_REVISAO}`, { method: 'PUT', headers: h(LIA), body: JSON.stringify({ roteiro, nArtes: 0 }) });
  if (!r.ok) throw new Error(`semear a revisão: ${r.status} ${await r.text()}`);
}

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarNoTeable });
  const s = await subir({ cadastros, env: { CADASTRO_ADMINS: LIA } });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(LIA)('/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: BIA }) })).status, 200);
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Brasa na Panela · sábado' }) })).status, 201);
  await semearRevisao(s.api);

  const navegador = await chromium.launch();
  try {
    // ---- a escrita a várias mãos: a Marina escreve, a Bia chega e põe o cursor no fim da segunda linha ----
    const marina = await abrir(navegador, s.url, `#/roteiros/${ID}`, MARINA);
    await liberada(marina.p);
    await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await marina.p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 6 });
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('OITO CHURRASQUEIROS, UM SÓ TÍTULO.', { delay: 6 });
    await salvou(marina.p);
    const bia = await abrir(navegador, s.url, `#/roteiros/${ID}`, BIA);
    await liberada(bia.p);
    await bia.p.locator('.texto-escrita > p').nth(1).click();
    await bia.p.keyboard.press('End');
    await marina.p.locator('.collaboration-cursor__label', { hasText: 'Bia Prado' }).waitFor({ timeout: 10000 });
    await marina.p.waitForTimeout(400);
    etiquetaRetangular(await cursorDe(marina.p, 'Bia Prado'), 'a escrita no computador');
    await capturar(marina.p, 'cursor-escrita-computador', { clip: await marina.p.locator('.texto-escrita').boundingBox().then((b) => ({ x: b.x - 110, y: b.y - 20, width: 640, height: 150 })) });
    console.log('ok: a etiqueta do cursor na escrita, no computador');

    // ---- a praça da folha: sem ela, o Mandar barrado pede atenção, sem contorno ----
    confere((await valorDoBalao(await praca(bia.p))) === 'praça?', 'a folha nasce sem a praça');
    const vazia = await medidasDaPraca(await praca(bia.p));
    confere(vazia.peca, 'a praça da claquete é o SeletorDePraca (a classe da peça)');
    await bia.p.waitForSelector('.escrita-mandar:not([disabled])');
    await bia.p.click('.escrita-mandar');
    // #460: o resumo do Mandar diz o que falta; a linha da praça leva a ela
    await bia.p.locator('.resumo-do-mandar [data-linha="praca"]').click();
    await bia.p.waitForSelector('.resumo-do-mandar', { state: 'detached' });
    // o "Falta a praça" abre a lista das praças da claquete (o protótipo); o Esc fecha e o foco volta à praça
    await fecharAListaDasPracas(bia.p);
    const pedindo = await medidasDaPraca(await praca(bia.p));
    confere(await bia.p.evaluate(() => document.activeElement?.closest('.claquete-praca') !== null), 'o foco vai para a praça que falta');
    confere(/^none|0px$/.test(pedindo.contorno), `a praça que pede atenção não tem contorno (${pedindo.contorno})`);
    confere((await (await praca(bia.p)).getAttribute('data-atencao')) !== null, 'a praça que falta fica marcada (data-atencao)');
    confere(pedindo.medidas.backgroundColor !== vazia.medidas.backgroundColor, `a atenção vai no fundo levemente tingido (${pedindo.medidas.backgroundColor})`);
    confere(pedindo.sombra === 'none', 'a atenção sem "unha" nem sombra de contorno');
    await capturar(bia.p, 'praca-barrada-computador');
    await escolherNoBalao(await praca(bia.p), 'RJ');
    confere((await (await praca(bia.p)).getAttribute('data-atencao')) === null, 'escolhida a praça, a atenção sai');
    // (o fundo do toque some no tempo da transição)
    await bia.p.mouse.move(5, 400);
    await bia.p.waitForTimeout(500);
    const naFolha = await medidasDaPraca(await praca(bia.p));

    // ---- a mesma peça na claquete preta da revisão: as mesmas medidas ----
    // (o texto da revisão não tem TC: a Decupagem não ocupa o lado e a claquete fica à vista, como no #248)
    const liaRevisa = await abrir(navegador, s.url, `#/r/${ID_REVISAO}`, LIA, { viewport: { width: 1440, height: 900 } });
    await liaRevisa.p.waitForSelector('.claquete .praca-c .escolha-no-balao', { timeout: 45000 });
    const naClaquete = await medidasDaPraca(liaRevisa.p.locator('.claquete .praca-c'));
    confere(naClaquete.peca, 'a praça da claquete é o SeletorDePraca (a classe da peça)');
    confere((await valorDoBalao(liaRevisa.p.locator('.claquete .praca-c'))) === 'praça?', 'a claquete sem a praça diz "praça?"');
    for (const m of MEDIDAS) {
      confere(vazia.medidas[m] === naClaquete.medidas[m], `a praça vazia da folha igual à da claquete em ${m} (${vazia.medidas[m]} e ${naClaquete.medidas[m]})`);
      confere(naFolha.medidas[m] === naClaquete.medidas[m], `a praça escolhida da folha igual à da claquete em ${m} (${naFolha.medidas[m]} e ${naClaquete.medidas[m]})`);
    }
    await capturar(liaRevisa.p, 'praca-claquete-computador', { clip: await liaRevisa.p.locator('.claquete').boundingBox().then((b) => ({ x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 })) });
    await capturar(bia.p, 'praca-escolhida-computador');
    console.log('ok: a praça da folha e a da claquete, a mesma peça, com as mesmas medidas');

    // ---- o cursor com nome na revisão ----
    const biaRevisa = await abrir(navegador, s.url, `#/r/${ID_REVISAO}`, BIA, { viewport: { width: 1440, height: 900 } });
    await biaRevisa.p.waitForSelector('.texto p:nth-of-type(3)', { timeout: 45000 });
    // o texto da revisão nasce travado (#188): o cursor só vai aos colegas com o cadeado aberto
    await liaRevisa.p.locator('.cadeado-do-texto').click();
    await liaRevisa.p.locator('.texto p').nth(1).click();
    await liaRevisa.p.keyboard.press('End');
    await biaRevisa.p.locator('.collaboration-cursor__label', { hasText: 'Lia Moraes' }).waitFor({ timeout: 10000 });
    await biaRevisa.p.waitForTimeout(400);
    etiquetaRetangular(await cursorDe(biaRevisa.p, 'Lia Moraes'), 'a revisão no computador');
    await capturar(biaRevisa.p, 'cursor-revisao-computador', { clip: await biaRevisa.p.locator('.texto').boundingBox().then((b) => ({ x: b.x - 40, y: b.y - 20, width: 700, height: 190 })) });
    await biaRevisa.ctx.close();
    await liaRevisa.ctx.close();
    console.log('ok: a etiqueta do cursor na revisão');

    // ---- a faixa: em aprovação (quem escreve, sem os botões; quem aprova, com eles) ----
    await salvou(bia.p);
    await bia.p.waitForSelector('.escrita-mandar:not([data-falta]):not([disabled])');
    await bia.p.click('.escrita-mandar');
    await bia.p.click('.resumo-do-mandar .resumo-do-mandar-mandar:not([disabled])');
    await esperarFaixa(bia.p, 'em-aprovacao');
    await esperarFaixa(marina.p, 'em-aprovacao');
    await bia.ctx.close();
    await faixaAlinhada(marina.p, 'em aprovação, para quem escreve');
    const lia = await abrir(navegador, s.url, `#/roteiros/${ID}`, LIA);
    await liberada(lia.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    await faixa(lia.p).locator('.escrita-aprovar').waitFor();
    await faixaNaFolha(lia.p, 'em aprovação, para quem aprova');
    await capturar(lia.p, 'faixa-em-aprovacao-na-folha-computador');
    await sairDaFolha(lia.p);
    await faixaAlinhada(lia.p, 'em aprovação, para quem aprova');
    await capturar(lia.p, 'faixa-em-aprovacao-computador');
    // para corrigir, com o motivo
    await lia.p.click('.escrita-reprovar');
    await lia.p.fill('.escrita-balao-reprovar textarea', 'Falta dizer o horário no fim.');
    await lia.p.click('.escrita-reprovar-confirmar');
    await esperarFaixa(lia.p, 'para-corrigir');
    await esperarFaixa(marina.p, 'para-corrigir');
    await faixaAlinhada(lia.p, 'para corrigir, para quem aprova');
    await faixaAlinhada(marina.p, 'para corrigir, para quem escreve');
    await capturar(marina.p, 'faixa-para-corrigir-computador');
    // corrigido, volta; aprovado
    await marina.p.locator('.texto-escrita > p').last().click();
    await marina.p.keyboard.press('End');
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('SÁBADO, 22H.', { delay: 6 });
    await salvou(marina.p);
    await marina.p.waitForSelector('.escrita-mandar:not([disabled])');
    await marina.p.click('.escrita-mandar');
    await marina.p.click('.resumo-do-mandar .resumo-do-mandar-mandar:not([disabled])');
    await esperarFaixa(lia.p, 'em-aprovacao');
    await lia.p.click('.escrita-aprovar');
    await esperarFaixa(lia.p, 'aprovado');
    await esperarFaixa(marina.p, 'aprovado');
    await faixaAlinhada(lia.p, 'aprovado, para quem aprova');
    await faixaAlinhada(marina.p, 'aprovado, para quem escreve');
    await capturar(marina.p, 'faixa-aprovado-computador');
    // a reaprovação: a pergunta da liberação, no lugar dos botões
    await marina.p.locator('.texto-escrita > p').first().click({ position: { x: 4, y: 8 } });
    await marina.p.keyboard.press('ControlOrMeta+End');
    await marina.p.keyboard.type(' SÓ NA TV.', { delay: 6 });
    await salvou(marina.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    await lia.p.click('.escrita-aprovar');
    await lia.p.waitForSelector('.escrita-aprovacao .pergunta-liberacao');
    await faixaAlinhada(lia.p, 'a pergunta da liberação');
    await capturar(lia.p, 'faixa-pergunta-computador');
    confere(marina.erros.length === 0 && lia.erros.length === 0, `sem erros na página (${[...marina.erros, ...lia.erros].join(' | ')})`);
    await lia.ctx.close();
    await marina.ctx.close();
    console.log('ok: a faixa, em todos os estados, com as bordas do conteúdo abaixo dela (computador, três larguras)');

    // ---- a barra que ocupa lugar: o Playwright esconde as barras; sem isso, a barra estreitava os cartões ----
    const comBarra = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
    try {
      const baixa = await abrir(comBarra, s.url, `#/roteiros/${ID}`, MARINA, { viewport: { width: 1280, height: 420 } });
      await liberada(baixa.p);
      await faixa(baixa.p).waitFor();
      await baixa.p.waitForTimeout(400);
      // 19/12 (#610): mais alta que a janela, a lateral não rola por dentro; anda com a página, e a barra que ocupa
      // lugar é a da página
      const lado = await baixa.p.locator('.escrita-lado').evaluate((e) => ({ maisAlta: e.hasAttribute('data-mais-alta'), rolaPorDentro: e.scrollHeight > e.clientHeight + 1, barraDaPagina: innerWidth - document.documentElement.clientWidth }));
      confere(lado.maisAlta && !lado.rolaPorDentro && lado.barraDaPagina > 0, `com a barra à vista, a lateral alta anda com a página e a barra da página ocupa lugar (${JSON.stringify(lado)})`);
      await faixaAlinhada(baixa.p, 'com a barra à vista, a lateral alta', { larguras: [1280] });
      await baixa.ctx.close();
    } finally {
      await comBarra.close();
    }
    console.log('ok: com a barra à vista, os cartões da lateral alta alinhados com a faixa');

    // ---- o celular: a faixa do aprovador, a praça que pede atenção e o cursor ----
    const celL = await abrir(navegador, s.url, `#/roteiros/${ID}`, LIA, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await liberada(celL.p);
    await esperarFaixa(celL.p, 'em-aprovacao');
    await faixaNaFolha(celL.p, 'em aprovação, no celular');
    // #460: no celular, o Reprovar e o Aprovar na barra do polegar, encostada no pé
    const polegar = await celL.p.locator('.polegar-do-aprovador').boundingBox();
    confere(!!polegar && Math.abs(polegar.y + polegar.height - celL.p.viewportSize().height) <= 1, `no celular, a barra do aprovador encostada no pé (${JSON.stringify(polegar)})`);
    confere((await faixa(celL.p).locator('.escrita-aprovar').count()) === 0, 'no celular, os botões saem da faixa');
    await capturar(celL.p, 'faixa-em-aprovacao-na-folha-celular');
    await celL.p.locator('.expandir-a-folha[aria-pressed="true"]').tap();
    await celL.p.waitForSelector('.pagina-escrita:not(.modo-folha)');
    await celL.p.waitForTimeout(400);
    await faixaAlinhada(celL.p, 'em aprovação, no celular', { larguras: [celL.p.viewportSize().width] });
    await capturar(celL.p, 'faixa-em-aprovacao-celular');
    await celL.ctx.close();

    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID_CELULAR, titulo: 'Programa Fictício · sexta' }) })).status, 201);
    const celM = await abrir(navegador, s.url, `#/roteiros/${ID_CELULAR}`, MARINA, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await liberada(celM.p);
    await celM.p.locator('.texto-escrita').click({ position: { x: 12, y: 12 } });
    await celM.p.keyboard.type('SEXTA, O PROGRAMA VOLTA.', { delay: 6 });
    await celM.p.keyboard.press('Enter');
    await celM.p.keyboard.type('E A PLATEIA INTEIRA CANTA JUNTO, ATÉ O FIM DA NOITE.', { delay: 6 });
    await salvou(celM.p);
    // no celular, a praça é uma linha da claquete: a linha inteira é o alvo do dedo (o ::after do botão cobre a linha)
    const alvoNoCelular = await (await praca(celM.p)).locator('.escolha-no-balao').evaluate((b) => {
      const linha = b.closest('.campo-c').getBoundingClientRect();
      const tocado = (x, y) => document.elementFromPoint(x, y)?.closest('.escolha-no-balao') === b;
      return { altura: Math.round(linha.height), cobre: tocado(linha.left + 4, linha.top + 4) && tocado(linha.right - 4, linha.bottom - 4) };
    });
    confere(alvoNoCelular.altura >= 44 && alvoNoCelular.cobre, `no celular, a praça é um alvo de dedo (${JSON.stringify(alvoNoCelular)})`);
    await celM.p.tap('.polegar-enviar');
    // #460: o resumo do Mandar diz o que falta; a linha da praça leva a ela
    await celM.p.locator('.resumo-do-mandar [data-linha="praca"]').tap();
    await celM.p.waitForSelector('.resumo-do-mandar', { state: 'detached' });
    await fecharAListaDasPracas(celM.p);
    const pedindoNoCelular = await medidasDaPraca(await praca(celM.p));
    confere(/^none|0px$/.test(pedindoNoCelular.contorno), `no celular, a praça que pede atenção não tem contorno (${pedindoNoCelular.contorno})`);
    confere((await (await praca(celM.p)).getAttribute('data-atencao')) !== null, 'no celular, a praça que falta fica marcada');
    await capturar(celM.p, 'praca-barrada-celular');
    // a Bia (que escreve junto) chega pelo computador e põe o cursor na ponta direita da linha cheia: a etiqueta não vaza
    const biaNoComputador = await abrir(navegador, s.url, `#/roteiros/${ID_CELULAR}`, BIA);
    await liberada(biaNoComputador.p);
    for (const [linha, onde] of [[0, 'a escrita no celular, no meio da linha'], [1, 'a escrita no celular, na ponta direita da linha cheia']]) {
      await biaNoComputador.p.locator('.texto-escrita > p').nth(linha).click();
      await biaNoComputador.p.keyboard.press('End');
      // na linha cheia, o cursor anda para trás até ficar na ponta direita da primeira linha do celular
      for (let vez = 0; vez < 40; vez++) {
        await celM.p.waitForFunction((n) => !!document.querySelectorAll('.texto-escrita > p')[n]?.querySelector('.collaboration-cursor__label'), linha, { timeout: 10000 });
        await celM.p.waitForTimeout(120);
        const lugar = await celM.p.evaluate((n) => {
          const par = document.querySelectorAll('.texto-escrita > p')[n];
          const b = par.querySelector('.collaboration-cursor__caret').getBoundingClientRect();
          return { naPrimeira: b.top - par.getBoundingClientRect().top < 24, sobra: par.getBoundingClientRect().right - b.left };
        }, linha);
        if (linha === 0 || lugar.naPrimeira) {
          if (linha === 1) confere(lugar.sobra < 60, `o cursor do teste na ponta direita da linha (sobram ${lugar.sobra.toFixed(0)} px)`);
          break;
        }
        await biaNoComputador.p.keyboard.press('ArrowLeft');
      }
      await celM.p.waitForTimeout(400);
      const c = await cursorDe(celM.p, 'Bia Prado');
      // a primeira linha do texto não tem linha de cima no texto
      etiquetaRetangular(c && linha === 0 ? { ...c, linhaDeBase: null } : c, onde);
      confere(!(await bordas(celM.p)).rolaDeLado, `${onde}: a página não rola para o lado`);
      await capturar(celM.p, `cursor-escrita-celular-${linha + 1}`);
    }
    // a praça no celular, a mesma da claquete do celular
    await celM.p.locator('.avisos .aviso').first().waitFor({ state: 'detached', timeout: 12000 }).catch(() => {});
    await (await praca(celM.p)).locator('.escolha-no-balao').tap();
    await celM.p.locator('.escolha-no-balao-lista li button', { hasText: 'IN' }).tap();
    await celM.p.waitForFunction(() => document.querySelector('.claquete-praca .escolha-no-balao-valor')?.textContent?.trim() === 'IN');
    await celM.p.waitForTimeout(500);
    const naFolhaDoCelular = await medidasDaPraca(await praca(celM.p));
    await capturar(celM.p, 'praca-escolhida-celular');
    const celR = await abrir(navegador, s.url, `#/r/${ID_REVISAO}`, LIA, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await celR.p.waitForSelector('.claquete-cabeca', { timeout: 45000 });
    if ((await celR.p.locator('.claquete-cabeca').getAttribute('aria-expanded')) === 'false') await celR.p.locator('.claquete-cabeca').tap();
    await celR.p.locator('.claquete .praca-c .escolha-no-balao').waitFor({ timeout: 8000 });
    await celR.p.waitForTimeout(500);
    const naClaqueteDoCelular = await medidasDaPraca(celR.p.locator('.claquete .praca-c'));
    // #460: na claquete do celular, a da escrita e a da revisão, a praça é uma linha de toque, sem a pílula (os
    // protótipos); as duas são o SeletorDePraca
    confere(naFolhaDoCelular.peca && naClaqueteDoCelular.peca, 'no celular, as duas praças são o SeletorDePraca');
    for (const [onde, m] of [['escrita', naFolhaDoCelular], ['revisão', naClaqueteDoCelular]]) confere(m.medidas.borderTopStyle === 'none' && m.medidas.backgroundColor === 'rgba(0, 0, 0, 0)', `no celular, a praça da ${onde} sem a pílula (${m.medidas.borderTopStyle}, ${m.medidas.backgroundColor})`);
    const linhaDaPraca = await celR.p.locator('.claquete .campo-c', { has: celR.p.locator('.praca-c') }).boundingBox();
    confere(linhaDaPraca.height >= 44, `no celular, a linha da praça da revisão com 44 px ou mais (${linhaDaPraca.height})`);
    await capturar(celR.p, 'praca-claquete-celular');
    confere(celM.erros.length === 0 && celR.erros.length === 0, `sem erros na página do celular (${[...celM.erros, ...celR.erros].join(' | ')})`);
    await celR.ctx.close();
    await biaNoComputador.ctx.close();
    await celM.ctx.close();
    console.log('ok: no celular, a faixa, a praça e a etiqueta do cursor');
  } finally {
    await navegador.close();
    await s.descer();
  }
  if (falhas.length) throw new Error(`${falhas.length} conferência(s) não passaram:\n - ${falhas.join('\n - ')}`);
}

principal().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
