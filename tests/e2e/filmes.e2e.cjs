// Ponta a ponta da aba Filmes no computador e no celular (#169), rodado à parte do vitest: `npm run e2e:filmes-agenda`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios), com o Postgres do Teable falso: nada
// sai para a rede. Confere a área de soltar a prévia, a faixa da Fila (#415: o ConviteCompacto, sem o risco à mão (#635), o seletor,
// a camada "Pode soltar" ao arrastar um arquivo pela janela, sem a camada dos roteiros), a agenda de filmes com os
// pôsteres (parados, #304; o hover da agenda, a semana por data com as setas e o "voltar para hoje", #182, a busca na lupa,
// por sessão, a escolha lembrada depois de recarregar), o filme sem
// pôster e o de pôster quebrado (a capa só com o ícone, #635, nunca a imagem quebrada), o card aberto no centro que cresce do
// pôster (as exibições, a Produção ligada, o copiar do caminho) e o movimento reduzido. No celular, a página não rola
// para o lado e os alvos têm 44px. O pôster na agenda (#264, #304): parado, sem moldura, com o raio do tema, os cards
// do mesmo tamanho (o título em até duas linhas, o nome inteiro no title) e a etiqueta "inédito", sem a parede, a fita,
// o rasgo, a tarja e a Bebas Neue; por sessão, a data na linha embaixo do título; o título "Agenda". A ficha do título
// longo: o título uma vez só, com o ano, quebrando dentro da caixa.
// Editar o filme pela ficha (#216): o título ali mesmo, o Editar com o ano, o título original, o pôster colado e o
// arrastado (o "Pode soltar" da ficha, sem o da prévia), a troca do filme da exibição pela busca no cadastro, o
// desfazer de cada um e o histórico, no computador e no celular; as escritas vão ao Teable falso. Os caminhos do filme
// (#518): o automático segue o título, o Projeto e o Output à mão na ficha, apagar volta ao automático, e a pasta
// mantida do título antigo leva o asterisco até alguém mexer no caminho.
// Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro, e um vídeo curto.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:filmes-agenda
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, renameSync, readdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const zlib = require('node:zlib');
const { subir } = require('./tour.e2e.cjs');
const { assentou } = require('./chegar.cjs');
const { letraAMao, textosInclinados, gestoDeLado, gestoVertical, centroDe, dedoDeLado, semCheckVerde } = require('./coerencia.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:filmes-agenda');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const LIA = 'lia.moraes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const PG = { TEABLE_PG_URL: 'postgres://teste', TEABLE_PG_ESQUEMA: 'bse_teste', TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'token-falso' };
const NO_POSTGRES = { filmes: 'filmes_teste', exibicoes: 'exibicoes_teste' };
const ENV = { N8N_FILMES_LER: 'http://n8n.falso/webhook/ler-pagina', FILMES_INTERVALO_MS: '0', ...PG };

/** O dia de Brasília daqui a `n` dias (AAAA-MM-DD). */
const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));
const quando = (n, hora = '00:00') => new Date(`${dia(n)}T${hora}:00-03:00`).toISOString();

/** O cadastro de filmes fictício: o Farol e o Gelo com pôster guardado, a Noite sem pôster, o Vidro com o pôster do
    Teable que não vem (a capa só com o ícone, nunca a imagem quebrada). */
const filme = (id, titulo, ano, poster = null) => ({
  __id: id,
  titulo,
  ano_de_producao: ano,
  nome_da_pasta: titulo.toUpperCase(),
  projeto_win: `P:\\FILMES\\${titulo.toUpperCase()}`,
  projeto_mac: `/Volumes/P/FILMES/${titulo.toUpperCase()}`,
  output_win: `O:\\OUTPUT\\${titulo.toUpperCase()}`,
  output_mac: `/Volumes/O/OUTPUT/${titulo.toUpperCase()}`,
  poster,
});
const FILMES = [
  filme('recFarolFic1', 'Viagem ao Farol', 2021),
  filme('recGeloFic01', 'Corrida no Gelo', 2019),
  filme('recNoiteFic1', 'Noite Antiga', null),
  filme('recVidroFic1', 'A Casa de Vidro', 2016, [{ name: 'vidro.jpg', token: 'x' }]),
  // #304: o título longo (quebra em duas linhas no card e dentro da caixa na ficha)
  filme('recPonteFic1', 'Os Delírios de Consumo de Becky Bloom', 2009),
  filme('recSalaFic01', 'A Sala Escura', 2018),
];
const sessao = (title) => ({ id: `recSes${title.replace(/\W/g, '').slice(0, 8)}`, title });
const exibicao = (id, filmeId, n, s, o = {}) => ({ __id: id, filme: { id: filmeId, title: filmeId }, data_de_exibicao: quando(n, o.hora), sessao: sessao(s), inedito: !!o.inedito, link: o.link ?? '', card_ID: o.card ?? '', labels: null });
const EXIBICOES = [
  exibicao('recEx01', 'recFarolFic1', 0, 'Sessão da Tarde', { card: 'cardFicFarol1', link: 'https://trello.com/c/cardFicFarol1' }),
  exibicao('recEx02', 'recFarolFic1', 6, 'Corujão', { hora: '01:40' }),
  exibicao('recEx03', 'recGeloFic01', 0, 'Tela Quente', { inedito: true, hora: '22:30', card: 'cardFicGelo01' }),
  exibicao('recEx04', 'recNoiteFic1', 1, 'Corujão', { hora: '02:10' }),
  exibicao('recEx05', 'recVidroFic1', 2, 'Temperatura Máxima'),
  exibicao('recEx06', 'recPonteFic1', 2, 'Sessão da Tarde', { inedito: true, card: 'cardFicPonte1' }),
  exibicao('recEx07', 'recSalaFic01', 3, 'Supercine'),
  exibicao('recEx08', 'recGeloFic01', 4, 'Sessão da Tarde'),
  exibicao('recEx09', 'recSalaFic01', -1, 'Corujão'),
];
// o Corrida no Gelo tem o título original no cadastro (a coluna, quando o cadastro tem, #216)
FILMES[1].titulo_original = 'Ice Race';
/** As linhas como registros do Teable falso: a ficha (#216) escreve nelas pela API, e o Postgres de mentira lê delas. */
const REGISTROS = { filmes: FILMES.map(({ __id, ...fields }) => ({ id: __id, fields })), exibicoes: EXIBICOES.map(({ __id, ...fields }) => ({ id: __id, fields })) };
const doTeable = (tabela, id) => REGISTROS[tabela].find((r) => r.id === id).fields;

/** Um PNG de pôster fictício: um degradê vertical de uma cor, com uma faixa clara (a "cara" de pôster). */
function png(w, h, [r, g, b]) {
  const pedaco = (tipo, dados) => {
    const tam = Buffer.alloc(4);
    tam.writeUInt32BE(dados.length);
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(corpo));
    return Buffer.concat([tam, corpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const linhas = Array.from({ length: h }, (_, y) => {
    const k = 0.55 + 0.45 * (1 - y / h);
    const faixa = y > h * 0.62 && y < h * 0.7;
    const px = faixa ? [235, 230, 220] : [r * k, g * k, b * k].map(Math.round);
    return Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => px).flat())]);
  });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pedaco('IHDR', ihdr), pedaco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), pedaco('IEND', Buffer.alloc(0))]);
}
const POSTERES = { recFarolFic1: [32, 92, 150], recGeloFic01: [176, 52, 40], recPonteFic1: [60, 120, 70], recSalaFic01: [120, 70, 140] };

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const [tema, esquema] of [['claro', 'light'], ['escuro', 'dark']]) {
    await p.emulateMedia({ colorScheme: esquema });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

/** #304: os pôsteres (e os cards deles) com animação ou com transform: nenhum, sempre. */
const pôsteresQueSeMexem = (p, onde) =>
  p.evaluate(
    (onde) =>
      [...document.querySelectorAll(`${onde} .poster-filme, ${onde} .poster-filme-capa, ${onde} .poster-filme-lugar`)]
        .filter((e) => getComputedStyle(e).animationName !== 'none' || getComputedStyle(e).transform !== 'none' || e.getAnimations().some((a) => a.effect && JSON.stringify(a.effect.getKeyframes()).includes('transform')))
        .map((e) => `${e.className}: ${getComputedStyle(e).animationName} ${getComputedStyle(e).transform}`),
    onde,
  );
/** #304: em cada fila (a coluna do dia ou a faixa da sessão), os cards da mesma altura (uma altura só na tela toda) e,
    numa faixa de sessão, alinhados pelo topo; `topos` traz as filas desalinhadas. */
const cardsDoMesmoTamanho = (p, filas) =>
  p.evaluate((filas) => {
    const alturas = new Set();
    const topos = [];
    const listas = [...document.querySelectorAll(filas)];
    for (const l of listas) {
      const cards = [...l.querySelectorAll('.poster-filme')].map((c) => c.getBoundingClientRect());
      cards.forEach((r) => alturas.add(Math.round(r.height)));
      if (l.matches('.faixa-sessao ul') && new Set(cards.map((r) => Math.round(r.top))).size > 1) topos.push(l.closest('section').getAttribute('aria-label'));
    }
    // por data, o primeiro card de cada coluna no mesmo topo
    const primeiros = listas.filter((l) => l.matches('.coluna-corpo')).map((l) => l.querySelector('.poster-filme')).filter(Boolean);
    if (new Set(primeiros.map((c) => Math.round(c.getBoundingClientRect().top))).size > 1) topos.push('as colunas dos dias');
    return { alturas: alturas.size, topos };
  }, filas);
/** #304: o título longo em até duas linhas no card (o "…" na segunda), com o nome inteiro no `title`. */
async function tituloEmDuasLinhas(p, onde) {
  const t = await p.locator('.poster-filme', { hasText: 'Becky Bloom' }).first().locator('.poster-filme-titulo').evaluate((e) => {
    const cs = getComputedStyle(e);
    return { title: e.getAttribute('data-dica'), altura: Math.round(e.getBoundingClientRect().height), linhas: Math.round(e.getBoundingClientRect().height / parseFloat(cs.lineHeight)), corte: cs.webkitLineClamp };
  });
  assert.equal(t.title, 'Os Delírios de Consumo de Becky Bloom', `${onde}: o nome inteiro no title`);
  assert.deepEqual([t.linhas, t.corte], [2, '2'], `${onde}: o título em até duas linhas (${JSON.stringify(t)})`);
  // o título curto ocupa a mesma área (a altura fixa)
  const curto = await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('.poster-filme-titulo').evaluate((e) => Math.round(e.getBoundingClientRect().height));
  assert.equal(curto, t.altura, `${onde}: o título curto na mesma altura`);
}
/** #304: a ficha do título longo: o título uma vez só, com o ano, quebrando dentro da caixa (nada passa da borda). */
async function fichaDoTituloLongo(p, onde) {
  const painel = p.locator('.card-aberto[role=dialog]');
  await p.locator('.poster-filme', { hasText: 'Becky Bloom' }).first().locator('.poster-filme-capa').click();
  await painel.waitFor();
  await p.waitForTimeout(700);
  const f = await painel.evaluate((d) => {
    const titulo = d.querySelector('#ficha-filme-titulo');
    const caixa = d.querySelector('.ficha-filme-dados') ?? d;
    const limite = d.getBoundingClientRect().right;
    const fora = [...titulo.querySelectorAll('*'), titulo].filter((e) => e.getBoundingClientRect().right > limite + 0.5 || e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName);
    return {
      texto: titulo.textContent.replace(/\s+/g, ' ').trim(),
      vezes: (caixa.textContent.match(/delírios de consumo/gi) || []).length,
      maiusculas: /OS DELÍRIOS DE CONSUMO/.test(caixa.textContent),
      linhas: Math.round(titulo.getBoundingClientRect().height / parseFloat(getComputedStyle(titulo.querySelector('.cu-titulo') ?? titulo).lineHeight)),
      fora,
    };
  });
  assert.match(f.texto, /^Os Delírios de Consumo de Becky Bloom\s*2009$/, `${onde}: o título com o ano (${f.texto})`);
  assert.deepEqual([f.vezes, f.maiusculas], [1, false], `${onde}: o título uma vez só, sem o nome da pasta`);
  assert.deepEqual(f.fora, [], `${onde}: o título quebra dentro da caixa, sem vazar`);
  await capturar(p, `filmes-04b-${onde}-titulo-longo`);
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
}

async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/** O resumo da agenda por sessão (#314): "N exibições · M inéditas · K sem card daqui em diante", com o espaço, e dentro da tela (a
    linha quebra na caixa, nada passa da borda nem fica cortado). */
async function resumoDentroDaTela(p, onde, tela) {
  const r = await p.evaluate(() => {
    const conta = document.querySelector('.agenda-filmes-conta');
    const caixa = conta.getBoundingClientRect();
    const pedacos = [...conta.querySelectorAll('*')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
    // o espaço que aparece: entre o fim de "inéditas" e o "d" do "daqui", na mesma linha, a largura de um espaço
    const daqui = conta.querySelector('.agenda-filmes-daqui').firstChild;
    const d = document.createRange();
    const i = daqui.textContent.indexOf('d');
    d.setStart(daqui, i);
    d.setEnd(daqui, i + 1);
    const antes = [...conta.querySelectorAll('.ct-item, .ct-entregues, .ct-sem-card')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0).at(-1);
    const rd = d.getBoundingClientRect();
    return {
      texto: conta.textContent.replace(/\s+/g, ' ').trim(),
      espaco: Math.abs(rd.top - antes.top) < 4 ? rd.left - antes.right : null,
      direita: Math.max(caixa.right, ...pedacos.map((b) => b.right)),
      cortado: conta.scrollWidth > conta.clientWidth + 0.5,
      janela: innerWidth,
    };
  });
  assert.match(r.texto, /^\d+ exibiç(ão|ões) · \d+ inédita(s)?( · \d+ sem card)? daqui em diante$/, `${onde}: o texto do resumo ("${r.texto}")`);
  assert.ok(r.espaco === null || r.espaco >= 2, `${onde}: falta o espaço antes do "daqui em diante" (${r.espaco} px)`);
  // o celular afasta a página quando algo passa da tela: a janela fica mais larga que a tela
  assert.ok(r.janela <= tela, `${onde}: a página ficou mais larga que a tela (${r.janela} > ${tela})`);
  assert.ok(r.direita <= tela - 15.5, `${onde}: o resumo passa da borda (${Math.round(r.direita)} de ${tela})`);
  assert.ok(!r.cortado, `${onde}: o resumo fica cortado na caixa`);
}

/** Os alvos de toque da agenda e do card aberto, à vista, têm pelo menos 44px. */
async function alvosDe44(p, onde, seletor) {
  const pequenos = await p.evaluate(
    (s) =>
      [...document.querySelectorAll(s)]
        .map((b) => ({ r: b.getBoundingClientRect(), t: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40) }))
        .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.top < innerHeight && (r.width < 44 || r.height < 44))
        .map(({ r, t }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
    seletor,
  );
  assert.deepEqual(pequenos, [], `${onde}: alvos menores que 44px`);
}

/** Nenhuma imagem quebrada na página: toda <img> da agenda e do card carregou, e o pôster que não veio virou a capa reserva. */
async function semImagemQuebrada(p, onde) {
  // o pôster é carregado só perto da vista (loading="lazy"): o que está na semana fora da tela, ao lado, nunca chegaria;
  // pede todos agora, para conferir cada um
  await p.evaluate(() => document.querySelectorAll('.agenda-filmes img[loading="lazy"], .card-aberto img[loading="lazy"]').forEach((i) => (i.loading = 'eager')));
  await p.waitForFunction(() => [...document.querySelectorAll('.agenda-filmes img, .card-aberto img')].every((i) => i.complete), null, { timeout: 10000 });
  const quebradas = await p.evaluate(() => [...document.querySelectorAll('.agenda-filmes img, .card-aberto img')].filter((i) => !i.naturalWidth).length);
  assert.equal(quebradas, 0, `${onde}: imagem quebrada`);
}

/** Arrasta um arquivo pela janela (o dragenter do sistema), sem soltar. */
const arrastarArquivo = (p, tipo) =>
  p.evaluate((t) => {
    const dt = new DataTransfer();
    dt.items.add(new File(['%PDF-1.4'], 'previa.pdf', { type: 'application/pdf' }));
    window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true }));
  }, tipo);

async function noComputador(navegador, s, video) {
  const ctx = await navegador.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
    permissions: ['clipboard-read', 'clipboard-write'],
    ...(video ? { recordVideo: { dir: video, size: { width: 1440, height: 900 } } } : {}),
  });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);

  // #415: a área de soltar é a faixa da Fila (o ConviteCompacto): o ícone, o título, a ajuda sem risco à mão (#635) e o
  // "Escolher arquivo" à direita, compacta e na largura toda do conteúdo
  const zona = p.locator('.filmes-inicio .convite-compacto');
  await zona.waitFor({ timeout: 30000 });
  assert.equal(await zona.getAttribute('data-soltar-aqui'), '', 'a área de soltar é dela: o soltar da janela (roteiros) fica de fora');
  assert.equal(await zona.getAttribute('aria-label'), 'Subir a prévia de filmes');
  assert.equal(await zona.locator('.riscado-mao, svg.risco, .formatos-riscados').count(), 0, '#635: o rabisco só no topo');
  assert.equal(await zona.locator('.convite-compacto-texto .suave').textContent(), 'o PDF da prévia, a do mês ou a correção.');
  assert.equal(await zona.locator('.titulo-serifa').textContent(), 'Solte aqui a prévia');
  assert.equal(await zona.evaluate((z) => getComputedStyle(z).borderTopStyle), 'dashed', 'a borda tracejada da fila');
  const medidas = await zona.evaluate((z) => {
    const pai = z.parentElement;
    const st = getComputedStyle(pai);
    return { altura: z.getBoundingClientRect().height, largura: z.getBoundingClientRect().width, doConteudo: pai.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) };
  });
  assert.ok(medidas.altura < 110, `a faixa compacta, como a da Fila (${medidas.altura}px)`);
  // #634: uma margem esquerda só (o título, o convite e a agenda), com o convite na largura de leitura
  assert.ok(Math.abs(medidas.largura - Math.min(medidas.doConteudo, 1004)) < 1, `na largura de leitura (${medidas.largura}px)`);
  const margens = await p.evaluate(() => ['.filmes-inicio h1', '.filmes-inicio .convite-compacto', '.agenda-filmes'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().left)));
  assert.deepEqual(margens, [32, 32, 32], 'o título, o convite e a agenda na mesma margem');
  assert.equal(await p.locator('h1').count(), 1, 'um h1 só');
  // o botão e o clique em qualquer ponto da faixa abrem o seletor de um PDF só
  const [seletor] = await Promise.all([p.waitForEvent('filechooser'), zona.getByRole('button', { name: 'Escolher arquivo' }).click()]);
  assert.equal(seletor.isMultiple(), false, 'uma prévia por vez');
  assert.equal(await seletor.element().getAttribute('accept'), '.pdf,application/pdf');
  const [peloFundo] = await Promise.all([p.waitForEvent('filechooser'), zona.locator('.convite-compacto-texto .titulo-serifa').click()]);
  assert.equal(peloFundo.isMultiple(), false);

  // #304: os pôsteres chegam parados (sem a colagem do lambe nem a cascata que sobe): nada se move na entrada
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  assert.deepEqual(await pôsteresQueSeMexem(p, '.filmes-dias'), [], 'nenhum pôster se move na entrada (por data)');
  // #635: o título é a peça dos títulos de bloco (o TituloDaAgenda), com o vão entre o ícone e o nome
  const vao = await p.locator('.agenda-filmes h2.titulo-da-agenda').evaluate((h) => {
    const r = document.createRange();
    r.selectNodeContents(h.lastChild);
    return r.getBoundingClientRect().left - h.querySelector('svg').getBoundingClientRect().right;
  });
  assert.ok(vao >= 8, `o ícone solto do título (${vao}px)`);
  // por data (#182): a semana da Agenda, sete colunas a partir de ontem; ontem, com o que passou esmaecido; hoje
  // em destaque (#264: sem o círculo à caneta), com o que passa hoje em destaque
  const colunas = p.locator('.filmes-dias .coluna');
  assert.equal(await colunas.count(), 7, 'a semana: sete dias, de ontem a daqui a 5 dias');
  const pes = await p.locator('.filmes-dias .coluna-corpo').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));
  assert.equal(new Set(pes).size, 1, `os dias na mesma altura (${pes})`);
  assert.match(await colunas.nth(0).textContent(), /ontem/);
  assert.match(await colunas.nth(1).textContent(), /hoje/);
  await colunas.nth(1).locator('.dia-rel', { hasText: 'hoje' }).waitFor();
  assert.equal(await colunas.nth(1).locator('.dia-num svg').count(), 0, '#264: o hoje sem o círculo à caneta');
  assert.equal(await colunas.nth(0).getAttribute('class').then((c) => c.includes('passou')), true, 'ontem já passou');
  const passou = colunas.nth(0).locator('.poster-filme', { hasText: 'A Sala Escura' });
  assert.equal(await passou.getAttribute('data-quando'), 'passou');
  assert.ok(Number(await passou.locator('.poster-filme-capa img').evaluate((c) => getComputedStyle(c).opacity)) < 0.8, 'o que passou fica esmaecido');
  assert.equal(await colunas.nth(1).locator('.poster-filme.hoje').count(), 2, 'o que passa hoje, em destaque');
  // o topo da agenda: o período e o resumo que contam, sem o "voltar para hoje" na semana de agora
  assert.match(await p.locator('.agenda-filmes .semana-nav b').textContent(), /\d+.*–.*\d+/);
  assert.match(await p.locator('.agenda-filmes .secao-trello-conta').textContent(), /8 exibições · 2 inéditas · 4 sem card/);
  // o estado do card de cada exibição, na bolinha com o nome no title; o sem card que ainda vai passar, na falta
  const estadoDoCard = (titulo, n = 0) => p.locator('.filmes-dias .poster-filme', { hasText: titulo }).nth(n).locator('.poster-filme-card');
  assert.deepEqual(
    await Promise.all(['Viagem ao Farol', 'Corrida no Gelo', 'Becky Bloom', 'Noite Antiga', 'A Sala Escura'].map((t) => estadoDoCard(t).evaluate((b) => [b.dataset.estado, b.getAttribute('data-dica') ?? b.getAttribute('title'), b.getAttribute('aria-label')]))),
    [
      ['produzindo', 'Produzindo', 'Produzindo'],
      ['entregue', 'Entregue', 'Entregue'],
      ['entrada', 'Entrada', 'Entrada'],
      ['falta', 'Sem card', 'Sem card'],
      ['sem-card', 'Sem card', 'Sem card'],
    ],
    'a bolinha do estado do card, com o nome na Dica: a etapa da Produção; sem card, a falta (a que já passou, não)',
  );
  assert.equal(await p.locator('.filmes-dias .poster-filme[data-card=falta]').count(), 4, 'os sem card que ainda vão passar');
  assert.notEqual(
    await p.locator('.filmes-dias .poster-filme[data-card=falta] .poster-filme-linha').first().evaluate((l) => getComputedStyle(l).color),
    await p.locator('.filmes-dias .poster-filme[data-card=produzindo] .poster-filme-linha').first().evaluate((l) => getComputedStyle(l).color),
    'a linha do sem card na cor da falta',
  );
  assert.equal(await p.locator('.agenda-filmes .voltar-hoje:not(.fora)').count(), 0);
  // o Vidro (pôster do Teable que não vem) e a Noite (sem pôster): a capa só com o ícone e o nome na legenda (#635: a
  // capa não repete o nome nem corta o acento), nunca a imagem quebrada
  await p.waitForTimeout(1500);
  await semImagemQuebrada(p, 'computador');
  assert.deepEqual(await p.locator('.poster-filme', { hasText: 'A Casa de Vidro' }).first().evaluate((c) => [c.querySelector('.capa-sem-poster').textContent, !!c.querySelector('.capa-sem-poster svg'), c.querySelector('.poster-filme-titulo').textContent]), ['', true, 'A Casa de Vidro']);
  assert.deepEqual(await p.locator('.poster-filme', { hasText: 'Noite Antiga' }).first().evaluate((c) => [c.querySelector('.capa-sem-poster').textContent, !!c.querySelector('.capa-sem-poster svg'), c.querySelector('.poster-filme-titulo').textContent]), ['', true, 'Noite Antiga']);
  assert.equal(await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('img.carregou').count(), 1, 'o pôster guardado carrega');
  // #514: a capa do filme é a CapaDoBanco (a mesma das atrações), na proporção de pôster (2:3), em cover centralizado
  const capaDoPoster = await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('.poster-filme-capa').evaluate((c) => {
    const r = c.getBoundingClientRect();
    const cs = getComputedStyle(c.querySelector('img'));
    return [Math.round((r.height / r.width) * 100) / 100, cs.objectFit, cs.objectPosition];
  });
  assert.deepEqual(capaDoPoster, [1.5, 'cover', '50% 50%'], '#514: o pôster em 2:3, em cover centralizado');
  assert.equal(await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('.etiqueta-inedito').count(), 1, 'o inédito na etiqueta do app (#264)');
  await capturar(p, 'filmes-01-computador');

  // a troca de semana (as setas), como a Agenda: a semana que sai some, a nova chega e os números contam; o
  // "voltar para hoje" aparece no lugar guardado e traz de volta
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).waitFor();
  await p.waitForTimeout(900);
  assert.equal(await colunas.count(), 7);
  assert.equal(await p.locator('.filmes-dias .coluna.hoje').count(), 0, 'outra semana, sem o hoje');
  assert.match(await colunas.nth(0).textContent(), /Viagem ao Farol/);
  assert.match(await p.locator('.agenda-filmes .secao-trello-conta').textContent(), /1 exibição/);
  await capturar(p, 'filmes-01b-proxima-semana');
  await p.getByRole('button', { name: 'voltar para hoje' }).click();
  await p.locator('.filmes-dias .coluna.hoje').waitFor();
  await p.waitForTimeout(900);
  assert.match(await colunas.nth(1).textContent(), /hoje/);

  // a busca (#182): a lupa acha pelo sessão, sem acento, em outras semanas também, e mostra como a busca de Produções
  // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
  {
    await semCheckVerde(p, 'a agenda de filmes');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'a agenda de filmes: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
  }
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('corujao');
  const achados = p.locator('.filmes-busca .prod-achado');
  await achados.first().waitFor();
  await p.waitForTimeout(700);
  assert.match(await p.locator('.filmes-busca h2').textContent(), /3 exibições com.*corujao/);
  assert.deepEqual(await achados.evaluateAll((ls) => ls.map((l) => l.getAttribute('data-quando'))), ['passou', 'vai-passar', 'vai-passar']);
  assert.match(await achados.nth(2).textContent(), /Viagem ao Farol.*2021.*Corujão.*1h40.*vai passar/);
  assert.equal(await p.locator('.agenda-filmes-corpo').isHidden(), true, 'os achados no lugar da agenda');
  await capturar(p, 'filmes-01c-busca');
  // pelo título e pelo ano, sem caixa nem acento
  await p.locator('.lupa-do-topo .busca input').fill('GELO 2019');
  await p.waitForTimeout(500);
  assert.equal(await achados.count(), 2);
  // um clique abre o card do filme
  await achados.first().locator('button').click();
  await p.locator('.card-aberto[role=dialog] #ficha-filme-titulo', { hasText: 'Corrida no Gelo' }).waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto[role=dialog]').waitFor({ state: 'detached' });
  // o Esc no campo limpa e a agenda volta
  await p.locator('.lupa-do-topo .busca input').focus();
  await p.keyboard.press('Escape');
  await p.locator('.filmes-busca').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.agenda-filmes-corpo').isVisible(), true);
  await p.waitForTimeout(500);

  // o título é só "Agenda", igual à agenda da Fila (#208)
  assert.equal(await p.getByRole('region', { name: 'Agenda', exact: true }).locator('h2').textContent(), 'Agenda');

  // o pôster na agenda (#264): um eco do lambe-lambe (#184, #208). O pôster no card do app (a borda fina), sem a parede,
  // o papel rasgado, a fita, o amassado, a silhueta, a tarja e o selo próprio; nenhuma sombra no cartaz; e a Bebas Neue
  // saiu (a agenda usa as fontes do app)
  const eco = await p.evaluate(() => {
    const corpo = document.querySelector('.agenda-filmes-corpo');
    const cartaz = document.querySelector('.filmes-dias .coluna.hoje .poster-filme-capa');
    const card = cartaz.closest('.poster-filme');
    return {
      semParede: !corpo.classList.contains('muro') && getComputedStyle(corpo).backgroundImage === 'none',
      colunaDaAgenda: getComputedStyle(cartaz.closest('.coluna-corpo')).backgroundColor !== 'rgba(0, 0, 0, 0)',
      clip: getComputedStyle(cartaz).clipPath,
      borda: getComputedStyle(card).borderTopWidth,
      fundo: getComputedStyle(card).backgroundColor,
      folga: getComputedStyle(card).paddingTop,
      raio: parseFloat(getComputedStyle(cartaz).borderTopLeftRadius),
      sombras: [...document.querySelectorAll('.filmes-dias .poster-filme-capa, .filmes-dias .poster-filme')].filter((e) => getComputedStyle(e).boxShadow !== 'none' || getComputedStyle(e).filter !== 'none').length,
      restos: document.querySelectorAll('.lambe, .fita, .tarja, .selo, .amassado, .fibras, .silhueta, .papel, .resto, .orelha, .cola').length,
      bebas: [...document.fonts].some((f) => /bebas/i.test(f.family)) || [...document.querySelectorAll('.agenda-filmes *')].some((e) => /bebas/i.test(getComputedStyle(e).fontFamily)),
    };
  });
  assert.ok(eco.semParede && eco.colunaDaAgenda, 'por data, o fundo da Agenda, sem a parede');
  assert.equal(eco.clip, 'none', 'sem o papel rasgado');
  // #304: sem a moldura branca: o card não tem borda, fundo nem folga; o pôster leva o raio do tema
  assert.deepEqual([eco.borda, eco.fundo, eco.folga], ['0px', 'rgba(0, 0, 0, 0)', '0px'], 'o pôster sem a moldura');
  assert.ok(eco.raio > 0, `o pôster com o raio do tema (${eco.raio})`);
  assert.deepEqual(await cardsDoMesmoTamanho(p, '.filmes-dias .coluna-corpo'), { alturas: 1, topos: [] }, 'por data: os cards do mesmo tamanho, alinhados pelo topo');
  await tituloEmDuasLinhas(p, 'por data');
  assert.equal(eco.sombras, 0, 'nenhuma sombra no cartaz nem no card');
  assert.equal(eco.restos, 0, 'sem a fita, a tarja, o selo próprio, o amassado, a silhueta e os restos do lambe');
  assert.equal(eco.bebas, false, 'sem a Bebas Neue');
  // nenhum pôster escondido: cada pôster à vista na semana tem o centro dele por cima de tudo
  const escondidos = await p.evaluate(() =>
    [...document.querySelectorAll('.filmes-dias .poster-filme-capa')]
      .filter((l) => {
        const r = l.getBoundingClientRect();
        // o centro fora da janela não se mede (o elementFromPoint só vê o que está à vista)
        if (r.top + r.height / 2 > innerHeight || r.top + r.height / 2 < 0) return false;
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !l.contains(e);
      })
      .map((l) => l.getAttribute('aria-label')),
  );
  assert.deepEqual(escondidos, [], 'nenhum pôster escondido');

  // o hover (#304): o contorno do pôster acende, e nada se move (nem o card nem o pôster)
  const card = p.locator('.poster-filme', { hasText: 'Becky Bloom' });
  const estado = () =>
    card.evaluate((c) => {
      const capa = c.querySelector('.poster-filme-capa');
      const r = capa.getBoundingClientRect();
      return { contorno: getComputedStyle(capa).outlineColor + ' ' + getComputedStyle(capa).outlineStyle, transform: [getComputedStyle(c).transform, getComputedStyle(capa).transform], lugar: [r.x, r.y, r.width, r.height].map(Math.round) };
    });
  await p.mouse.move(5, 5);
  await p.waitForTimeout(300);
  const antes = await estado();
  await card.hover();
  await p.waitForTimeout(500);
  const durante = await estado();
  assert.notEqual(durante.contorno, antes.contorno, 'o hover acende o contorno do pôster');
  assert.deepEqual([antes.transform, durante.transform], [['none', 'none'], ['none', 'none']], 'o hover não move o pôster');
  assert.deepEqual(durante.lugar, antes.lugar, 'o pôster fica no lugar no hover');
  // o foco do teclado (#304): visível, sem mover o card
  await p.mouse.move(5, 5);
  await card.locator('.poster-filme-capa').focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  await p.waitForTimeout(400);
  const focado = await card.evaluate((c) => {
    const capa = c.querySelector('.poster-filme-capa');
    const r = capa.getBoundingClientRect();
    return { foco: capa.matches(':focus-visible'), contorno: getComputedStyle(capa).outlineStyle, largura: parseFloat(getComputedStyle(capa).outlineWidth), transform: [getComputedStyle(c).transform, getComputedStyle(capa).transform], lugar: [r.x, r.y, r.width, r.height].map(Math.round) };
  });
  assert.ok(focado.foco && focado.contorno === 'solid' && focado.largura >= 2, `o foco do teclado visível (${JSON.stringify(focado)})`);
  assert.deepEqual([focado.transform, focado.lugar], [['none', 'none'], antes.lugar], 'o foco não move o pôster');
  await p.locator('body').evaluate((b) => document.activeElement?.blur());

  // arrastar um arquivo pela janela: o AvisoDeSoltar (#419, a peça da fila), para a prévia (e não o dos roteiros)
  await arrastarArquivo(p, 'dragenter');
  await p.locator('.soltar').waitFor({ timeout: 3000 });
  assert.equal(await p.locator('.soltar').count(), 1, 'a camada dos roteiros fica de fora');
  assert.match(await p.locator('.soltar').textContent(), /Pode soltar.*PDF da prévia/);
  await p.waitForTimeout(700);
  await capturar(p, 'filmes-02-arrastando');
  await arrastarArquivo(p, 'dragleave');
  await p.locator('.soltar').waitFor({ state: 'detached', timeout: 3000 });

  // por sessão: uma faixa por sessão; a escolha fica lembrada (no servidor, por pessoa)
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.locator('.faixa-sessao').first().waitFor();
  const faixas = await p.locator('.faixa-sessao h3').evaluateAll((hs) => hs.map((h) => h.firstChild.textContent));
  assert.deepEqual(faixas, ['Sessão da Tarde', 'Tela Quente', 'Corujão', 'Temperatura Máxima', 'Supercine']);
  // #304: sem a colagem do lambe (o tema do papel e do muro saiu): por sessão, os pôsteres também chegam parados, do
  // mesmo tamanho e alinhados pelo topo em cada faixa
  assert.deepEqual(await pôsteresQueSeMexem(p, '.filmes-sessoes'), [], 'nenhum pôster se move na entrada (por sessão)');
  // por sessão, a mesma bolinha do estado do card e o resumo dos sem card daqui em diante
  await p.waitForFunction(() => /· 5 sem card daqui em diante/.test(document.querySelector('.agenda-filmes .secao-trello-conta').textContent), null, { timeout: 3000 });
  assert.equal(await p.locator('.filmes-sessoes .poster-filme', { hasText: 'Viagem ao Farol' }).first().locator('.poster-filme-card').getAttribute('aria-label'), 'Produzindo');
  assert.equal(await p.locator('.filmes-sessoes .poster-filme[data-card=falta]').count(), 5);
  assert.deepEqual(await cardsDoMesmoTamanho(p, '.faixa-sessao ul'), { alturas: 1, topos: [] }, 'por sessão: os cards do mesmo tamanho, alinhados pelo topo');
  await tituloEmDuasLinhas(p, 'por sessão');
  // por sessão (#264): sem a parede; a sessão é o título na serifa do app, sem sombra; a data vai na linha embaixo do
  // título ("hoje · 22h30"), no lugar da tarja no cartaz, e a de hoje no tom de destaque
  const sessoes = await p.evaluate(() => {
    const corpo = document.querySelector('.agenda-filmes-corpo');
    return {
      semParede: !corpo.classList.contains('muro') && getComputedStyle(corpo, '::before').backgroundImage === 'none',
      linhas: document.querySelectorAll('.faixa-sessao .poster-filme-linha.data').length,
      tarjas: document.querySelectorAll('.faixa-sessao .tarja').length,
      cartazes: document.querySelectorAll('.faixa-sessao .poster-filme-capa').length,
      hoje: [...document.querySelectorAll('.faixa-sessao .poster-filme.hoje .poster-filme-linha.data')].map((t) => [t.textContent, getComputedStyle(t).color]),
      comum: getComputedStyle(document.querySelector('.faixa-sessao .poster-filme:not(.hoje) .poster-filme-linha.data')).color,
      letraDoNome: [...document.querySelectorAll('.faixa-sessao h3')].map((h) => getComputedStyle(h).fontFamily),
      sombraNoNome: [...document.querySelectorAll('.faixa-sessao h3')].some((h) => getComputedStyle(h).textShadow !== 'none'),
    };
  });
  assert.ok(sessoes.semParede, 'por sessão, sem a parede');
  assert.equal(sessoes.tarjas, 0, 'sem a tarja no cartaz');
  assert.equal(sessoes.linhas, sessoes.cartazes, 'por sessão, a data na linha de cada pôster');
  assert.ok(sessoes.hoje.some(([t, cor]) => t === 'hoje · 22h30' && cor !== sessoes.comum), `a data de hoje na linha, em destaque (${JSON.stringify(sessoes.hoje)})`);
  assert.ok(sessoes.letraDoNome.every((f) => /Newsreader/.test(f)), `a sessão na serifa dos títulos (${sessoes.letraDoNome[0]})`);
  assert.equal(sessoes.sombraNoNome, false, 'nada de sombra no nome da sessão');
  await capturar(p, 'filmes-03-por-sessao');
  await p.waitForTimeout(400);
  await p.reload();
  await p.locator('.faixa-sessao').first().waitFor({ timeout: 15000 });
  assert.equal(await p.getByRole('tab', { name: 'por sessão' }).getAttribute('aria-selected'), 'true', 'a escolha lembrada depois de recarregar');
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.locator('.filmes-dias').waitFor();
  await p.waitForTimeout(300);

  // o clique abre o card no centro, que cresce do pôster: as exibições, a Produção ligada e o copiar do caminho
  const farol = p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).first();
  const doPoster = await farol.locator('.poster-filme-capa').boundingBox();
  await farol.locator('.poster-filme-capa').click();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.waitFor();
  // a animação de abrir (FLIP) começa do retângulo do pôster: a escala de partida é a do pôster no painel
  const escala = await painel.evaluate((el) => {
    const a = el.getAnimations().find((x) => /scale/.test(String(x.effect.getKeyframes()[0]?.transform ?? '')));
    return a ? Number(/scale\(([\d.]+)/.exec(a.effect.getKeyframes()[0].transform)[1]) : null;
  });
  assert.ok(escala !== null && Math.abs(escala - doPoster.width / 720) < 0.02, `o card cresce a partir do pôster (escala ${escala}, pôster ${Math.round(doPoster.width)}px)`);
  await p.waitForTimeout(500);
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Viagem ao Farol\s*2021/);
  // #304: o título uma vez só (o nome da pasta, em maiúsculas, fica nos caminhos)
  assert.equal(await painel.locator('.ficha-filme-pasta').count(), 0, 'sem o nome da pasta embaixo do título');
  assert.equal(await painel.locator('.ficha-filme-dados').evaluate((d) => (d.textContent.match(/viagem ao farol/gi) || []).length), 1, 'o título uma vez só');
  // no card aberto, o pôster normal: sem papel, sem fita, sem rasgo (#208)
  assert.deepEqual(await painel.locator('.ficha-filme-capa').evaluate((c) => [c.querySelectorAll('.lambe, .cartaz, .fita, .papel, .grao').length, !!c.querySelector('img')]), [0, true]);
  const linhas = painel.locator('.ficha-filme-exibicoes li');
  assert.equal(await linhas.count(), 2);
  assert.match(await linhas.nth(0).textContent(), /hoje.*Sessão da Tarde.*Produzindo.*Rita Campos.*Trello/);
  assert.match(await linhas.nth(1).textContent(), /1h40.*Corujão.*Sem card/);
  await painel.getByRole('button', { name: /Copiar o caminho do projeto/ }).click();
  await painel.locator('.copiar-caminho-icone.copiado').waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /FILMES[\\/]VIAGEM AO FAROL \(2021\)$/);
  await semImagemQuebrada(p, 'o card aberto');
  await capturar(p, 'filmes-04-card-aberto');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });

  // #304: o título longo na ficha, com o ano, quebra dentro da caixa (no computador)
  await fichaDoTituloLongo(p, 'computador');

  // o filme sem pôster, no card aberto: a capa grande só com o ícone
  await p.locator('.filmes-dias .poster-filme', { hasText: 'A Casa de Vidro' }).locator('.poster-filme-capa').click();
  await painel.locator('.ficha-filme-capa .capa-sem-poster').waitFor();
  await p.waitForTimeout(500);
  await capturar(p, 'filmes-05-sem-poster');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });

  // o movimento reduzido: nada se move (e o card só esmaece, no CardAberto)
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.reload();
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  assert.equal(await p.locator('.poster-filme').first().evaluate((l) => getComputedStyle(l).animationName), 'none', 'nada se move no movimento reduzido');
  // nada se mexe
  assert.deepEqual(await pôsteresQueSeMexem(p, '.agenda-filmes-corpo'), [], 'nenhum pôster se move no movimento reduzido');
  await capturar(p, 'filmes-09-reduzido');
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  assert.deepEqual(erros, [], 'sem erros na página');
  await ctx.close();
}

/**
 * #419: arrastar um arquivo pela janela mostra o mesmo destaque na Fila e nos Filmes, com a mesma peça (o
 * `AvisoDeSoltar`): o cartão, a borda que marcha e o ícone que chama; só o texto muda. Sai com o arquivo indo embora.
 */
async function oMesmoAvisoDeSoltar(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  const forma = () =>
    p.locator('.soltar').evaluate((camada) => {
      const cartao = camada.querySelector('.soltar-cartao');
      const icone = cartao.querySelector('.fila-vazia-icone');
      const formiga = cartao.querySelector('.soltar-formiga rect');
      const c = getComputedStyle(cartao);
      const dentro = cartao.getBoundingClientRect();
      const linha = cartao.lastElementChild.getBoundingClientRect();
      return {
        pecas: [...cartao.children].map((e) => e.className.baseVal ?? e.className),
        titulo: cartao.querySelector('.soltar-titulo').textContent,
        cartao: [c.borderRadius, c.padding, c.backgroundColor, c.animationName],
        formiga: [getComputedStyle(formiga).animationName, getComputedStyle(formiga).stroke, getComputedStyle(formiga).strokeDasharray],
        icone: [getComputedStyle(icone).animationName, getComputedStyle(icone).backgroundColor, icone.offsetWidth],
        cabe: linha.left >= dentro.left && linha.right <= dentro.right && dentro.left >= 0 && dentro.right <= innerWidth,
        unha: parseFloat(c.borderLeftWidth) > 2 || /inset/.test(c.boxShadow),
      };
    });
  const formas = {};
  for (const [tela, hash, espera, texto] of [['fila', '#/designer', '.convite-compacto, .fila-vazia', /^Pode soltarQuantos roteiros quiser/], ['filmes', '#/filmes', '.filmes-inicio .convite-compacto', /^Pode soltarO PDF da prévia de filmes$/]]) {
    await p.goto(`${s.url}${hash}`);
    await p.locator(espera).first().waitFor({ timeout: 30000 });
    await arrastarArquivo(p, 'dragenter');
    await p.locator('.soltar').waitFor({ timeout: 3000 });
    assert.equal(await p.locator('.soltar').count(), 1, `${tela}: uma camada de soltar só`);
    assert.match(await p.locator('.soltar .soltar-cartao').textContent(), texto, `${tela}: o texto da tela`);
    formas[tela] = await forma();
    assert.deepEqual(formas[tela].pecas, ['soltar-formiga', 'fila-vazia-icone', 'soltar-titulo', ''], `${tela}: a borda que marcha, o ícone, o "Pode soltar" e o texto`);
    assert.deepEqual([formas[tela].formiga[0], formas[tela].icone[0]], ['marchar', 'chamar-icone'], `${tela}: a borda marcha e o ícone chama`);
    assert.ok(formas[tela].cabe && !formas[tela].unha, `${tela}: o texto dentro do cartão, o cartão dentro da tela, sem unha`);
    await p.waitForTimeout(500);
    if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `soltar-${tela}-escuro.png`) });
    await arrastarArquivo(p, 'dragleave');
    await p.locator('.soltar').waitFor({ state: 'detached', timeout: 3000 });
  }
  assert.deepEqual(formas.fila, formas.filmes, 'o mesmo destaque nas duas telas (a mesma peça)');
  // com o movimento reduzido, nada anima
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await arrastarArquivo(p, 'dragenter');
  await p.locator('.soltar').waitFor({ timeout: 3000 });
  const parado = await forma();
  assert.deepEqual([parado.cartao[3], parado.formiga[0], parado.icone[0]], ['none', 'none', 'none'], 'com o movimento reduzido, nada anima');
  assert.deepEqual(erros, [], 'o aviso de soltar: erros na página');
  await ctx.close();
  console.log('ok: #419: o mesmo AvisoDeSoltar na Fila e nos Filmes (a borda que marcha, o ícone que chama), cada tela com o seu texto');
}

/** #638: a aba desligada diz uma vez só, sem o subir prévia e sem o aviso flutuante; a leitura das prévias que falha
    por outro motivo aparece como falha, com o Tentar de novo, no lugar da lista (e o subir fica). No computador e no
    celular, com as respostas do servidor desligado imitadas. */
async function aAbaDesligada(navegador, s) {
  const FRASE = 'A aba Filmes ainda não está ligada. Fale com o administrador.';
  for (const celular of [false, true]) {
    const onde = celular ? 'celular' : 'computador';
    for (const caso of ['desligada', 'falha']) {
      const ctx = await navegador.newContext({ ...(celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } }), extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      // a resposta fica presa: antes dela, nem a faixa nem o Subir prévia aparecem (R635-3), para não sumirem depois
      let soltar;
      const presa = new Promise((ok) => (soltar = ok));
      await ctx.route((u) => u.pathname === '/api/filmes/previas', async (r) => {
        await presa;
        await r.fulfill(caso === 'desligada' ? { status: 503, json: { erro: FRASE, desligada: true } } : { status: 500, json: { erro: 'Falha fictícia.' } }).catch(() => {});
      });
      if (caso === 'desligada') await ctx.route((u) => /^\/api\/filmes\/(agenda|banco)$/.test(u.pathname), (r) => r.fulfill({ status: 503, json: { erro: 'A agenda de filmes ainda não está ligada. Fale com o administrador.', desligada: true } }));
      const p = await ctx.newPage();
      const erros = [];
      p.on('pageerror', (e) => erros.push(String(e)));
      const agenda = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/filmes/agenda', { timeout: 30000 });
      await p.goto(`${s.url}#/filmes`);
      await p.locator('.titulo-da-pagina').first().waitFor({ timeout: 30000 });
      await assentou(p);
      assert.equal(await p.locator('.filmes-inicio .convite-compacto, .subir-previa').count(), 0, `${onde}, ${caso}: antes da leitura, sem o subir`);
      soltar();
      await p.locator('.falha-da-leitura', { hasText: caso === 'desligada' ? FRASE : 'Não deu para ler as prévias' }).waitFor({ timeout: 30000 });
      // a agenda tem a leitura dela, que não pode repetir a frase nem abrir o aviso
      await (await agenda).finished();
      await assentou(p);
      const alertas = await p.locator('[role="alert"]').allInnerTexts();
      assert.equal(await p.locator('.aviso').count(), 0, `${onde}, ${caso}: sem o aviso flutuante`);
      const subir = await p.locator('.filmes-inicio .convite-compacto, .subir-previa').count();
      if (caso === 'desligada') {
        assert.deepEqual(alertas.map((t) => t.trim()), [FRASE], `${onde}: a aba desligada diz uma vez só`);
        assert.equal(subir, 0, `${onde}: desligada, sem o subir prévia`);
        assert.equal(await p.getByRole('button', { name: 'Tentar de novo' }).count(), 0, `${onde}: desligada, tentar de novo não adianta`);
        if (!celular) {
          // R635-1: desligada, o PDF solto nos Filmes não vai para a Fila: a tela fica nos Filmes, a Fila não muda e o
          // aviso diz por quê
          const naFila = () => p.evaluate(() => fetch('/api/roteiros').then((r) => r.json()).then((j) => JSON.stringify(j).length));
          const antes = await naFila();
          for (const tipo of ['dragenter', 'dragover', 'drop']) await arrastarArquivo(p, tipo);
          await p.locator('.aviso', { hasText: 'A aba Filmes está desligada' }).waitFor({ timeout: 5000 });
          // o tempo é o assunto: não há estado para o que não pode acontecer (o PDF virar roteiro na Fila)
          await p.waitForTimeout(1500);
          assert.match(new URL(p.url()).hash, /^#\/filmes/, 'desligada: o PDF solto não leva à Fila');
          assert.equal(await naFila(), antes, 'desligada: a Fila não mudou');
          assert.equal(await p.locator('.ficha.lendo, .ficha.erro').count(), 0, 'desligada: nenhum roteiro lendo nem falho');
        }
      } else {
        assert.ok(alertas.some((t) => /Não deu para ler as prévias/.test(t)), `${onde}: a falha das prévias diz que falhou (${alertas})`);
        assert.equal(subir, 1, `${onde}: a falha da leitura deixa o subir prévia`);
        assert.ok(await p.locator('.falha-da-leitura').getByRole('button', { name: 'Tentar de novo' }).count(), `${onde}: o Tentar de novo`);
      }
      assert.deepEqual(erros, [], `${onde}, ${caso}: erros na página`);
      await ctx.close();
    }
  }
  console.log('ok: #638: a aba Filmes desligada diz uma vez só, sem o subir (nem antes da leitura) e sem mandar o PDF solto para a Fila; a falha das prévias aparece como falha');
}

/** O vídeo curto: a área de soltar reagindo, os pôsteres parados, o hover, a troca de forma e o card crescendo do pôster. */
async function gravarVideo(navegador, s) {
  const pasta = join(CAPTURAS, 'video-tmp');
  mkdirSync(pasta, { recursive: true });
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, recordVideo: { dir: pasta, size: { width: 1280, height: 800 } } });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.poster-filme').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1800);
  await p.mouse.move(640, 200);
  await arrastarArquivo(p, 'dragenter');
  await p.waitForTimeout(1600);
  await arrastarArquivo(p, 'dragleave');
  await p.waitForTimeout(500);
  for (const t of ['Corrida no Gelo', 'Becky Bloom', 'A Sala Escura']) {
    await p.locator('.poster-filme', { hasText: t }).first().hover();
    await p.waitForTimeout(450);
  }
  await p.locator('.agenda-filmes').evaluate((a) => a.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  await p.waitForTimeout(900);
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'voltar para hoje' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'Semana anterior' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.waitForTimeout(1300);
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('corujao', { delay: 110 });
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1000);
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.waitForTimeout(1600);
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.waitForTimeout(1400);
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).first().locator('.poster-filme-capa').click();
  await p.waitForTimeout(1800);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Noite Antiga' }).locator('.poster-filme-capa').click();
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  await ctx.close();
  const [arquivo] = readdirSync(pasta);
  if (arquivo) renameSync(join(pasta, arquivo), join(CAPTURAS, 'filmes-video.webm'));
}

async function noCelular(navegador, s) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  await p.getByRole('button', { name: 'Subir prévia' }).waitFor({ timeout: 30000 });
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  await p.locator('.agenda-filmes').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  await semRolagemDeLado(p, 'celular, a agenda por data');
  await alvosDe44(p, 'celular, a agenda', '.agenda-filmes button');
  await semImagemQuebrada(p, 'celular');
  await capturar(p, 'filmes-06-celular');
  await p.getByRole('tab', { name: 'por sessão' }).tap();
  await p.locator('.faixa-sessao').first().waitFor();
  await p.waitForTimeout(1000);
  await semRolagemDeLado(p, 'celular, a agenda por sessão');
  await resumoDentroDaTela(p, 'celular (390 px), por sessão', 390);
  await capturar(p, 'filmes-07-celular-por-sessao');
  // #314: num Android estreito (360 px), o resumo também quebra dentro da tela
  await p.setViewportSize({ width: 360, height: 780 });
  await p.waitForTimeout(500);
  await semRolagemDeLado(p, 'celular (360 px), a agenda por sessão');
  await resumoDentroDaTela(p, 'celular (360 px), por sessão', 360);
  await capturar(p, 'filmes-07b-celular-360-por-sessao');
  await p.setViewportSize(devices['iPhone 13'].viewport);
  await p.waitForTimeout(500);
  // #304: no celular também, parados, do mesmo tamanho, o título em duas linhas e a ficha do título longo sem vazar
  assert.deepEqual(await pôsteresQueSeMexem(p, '.filmes-sessoes'), [], 'celular: nenhum pôster se move');
  assert.deepEqual(await cardsDoMesmoTamanho(p, '.faixa-sessao ul'), { alturas: 1, topos: [] }, 'celular: os cards do mesmo tamanho');
  await tituloEmDuasLinhas(p, 'celular, por sessão');
  await fichaDoTituloLongo(p, 'celular');
  await p.locator('.faixa-sessao .poster-filme', { hasText: 'Viagem ao Farol' }).first().locator('.poster-filme-capa').tap();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.waitFor();
  await p.waitForTimeout(600);
  const r = await painel.boundingBox();
  assert.ok(r.width >= 389 && r.height >= 600, 'no celular, o card aberto ocupa a tela toda');
  await alvosDe44(p, 'celular, o card aberto', '.card-aberto button');
  await capturar(p, 'filmes-08-celular-card');
  // volta a forma por data para a próxima vez
  await painel.getByRole('button', { name: 'Fechar o filme' }).tap();
  await painel.waitFor({ state: 'detached' });
  await p.getByRole('tab', { name: 'por data' }).tap();
  await p.waitForTimeout(400);
  assert.deepEqual(erros, [], 'sem erros na página (celular)');
  await ctx.close();
}

/** O gesto de lado passa a semana, como as setas (#230): dois dedos no trackpad, uma semana só, com a inércia; o de cima
    para baixo não passa; no celular, o dedo. */
async function oGestoDeLado(navegador, s) {
  for (const celular of [false, true]) {
    const ctx = await navegador.newContext({ ...(celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } }), extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${s.url}#/filmes`);
    await p.locator('.filmes-dias .poster-filme').first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(1200);
    const periodo = () => p.locator('.agenda-filmes .semana-nav b').textContent();
    const deAgora = await periodo();
    const proxima = async (alvo) => {
      for (let i = 0; i < 40 && !(await p.locator('.filmes-dias .coluna').first().textContent()).includes(alvo); i++) await p.waitForTimeout(100);
      await p.waitForTimeout(900);
    };
    const onde = celular ? 'celular' : 'computador';
    if (celular) {
      const c = await centroDe(p, '.agenda-filmes-topo h2');
      await dedoDeLado(p, { x: 320, y: c.y }, { x: 80, y: c.y + 4 });
    } else await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), 1);
    await proxima('Viagem ao Farol');
    assert.match(await p.locator('.filmes-dias .coluna').first().textContent(), /Viagem ao Farol/, `gesto (${onde}): a próxima semana`);
    const depois = await periodo();
    assert.notEqual(depois, deAgora, `gesto (${onde}): o período mudou`);
    if (!celular) {
      // uma semana só: a seta ‹ uma vez volta para a de agora
      await p.getByRole('button', { name: 'Semana anterior' }).click();
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): passou uma semana só`);
      await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), 1);
      await proxima('Viagem ao Farol');
      await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), -1);
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): para a esquerda, volta`);
      await p.waitForTimeout(800);
      await gestoVertical(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'));
      await p.waitForTimeout(800);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): de cima para baixo, a semana fica`);
    } else {
      const c = await centroDe(p, '.agenda-filmes-topo h2');
      await dedoDeLado(p, { x: 80, y: c.y }, { x: 320, y: c.y + 4 });
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): o dedo para a direita volta`);
    }
    assert.deepEqual(erros, [], `sem erros na página (gesto, ${onde})`);
    await ctx.close();
  }
  console.log('ok   o gesto de lado passa a semana (#230)');
}

/** Espera a caixinha do desfazer com o texto, e devolve ela. */
async function caixinhaCom(p, texto) {
  const c = p.locator('.desfazer:not(.saindo)', { hasText: texto });
  await c.waitFor({ timeout: 8000 }).catch(async (e) => {
    // o que a tela disse no lugar (o aviso), para saber por que a caixinha não veio
    throw new Error(`${e.message}\nna tela: ${(await p.locator('[role="status"], [role="alert"]').allTextContents()).join(' | ')}`);
  });
  return c;
}
/** Espera o Teable falso chegar ao valor. */
async function noTeable(ler, esperado, onde) {
  for (let i = 0; i < 50 && JSON.stringify(ler()) !== JSON.stringify(esperado); i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.deepEqual(ler(), esperado, onde);
}
/** Um PNG colado na janela (o Ctrl+V de uma imagem copiada). */
const colarImagem = (p, base64) =>
  p.evaluate((b) => {
    const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'poster.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, base64);
/** Arrasta uma imagem pela janela, sem soltar (o tipo do evento: dragenter, dragleave). */
const arrastarImagem = (p, tipo) =>
  p.evaluate((t) => {
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'poster.png', { type: 'image/png' }));
    window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true }));
  }, tipo);

/** Editar o filme pela ficha (#216): o título, o ano, o título original, o pôster e o filme da exibição, cada um com o
    desfazer, e o histórico; no computador e no celular. */
async function aEdicaoDoFilme(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  const gelo = p.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await gelo.waitFor({ timeout: 15000 });
  await gelo.locator('.poster-filme-capa').click();
  const painel = p.locator('.card-aberto');
  const ficha = painel.locator('.ficha-filme');
  await ficha.waitFor();
  await p.waitForTimeout(600);
  // fora da edição: o pôster normal (#208), o título original embaixo do título e o Editar no topo
  assert.deepEqual(await painel.locator('.ficha-filme-capa').evaluate((c) => c.querySelectorAll('.lambe, .cartaz, .fita, .papel, .grao').length), 0, 'o pôster normal, sem o cartaz');
  await painel.locator('.ficha-filme-original', { hasText: 'Ice Race' }).waitFor();
  const editar = painel.getByRole('button', { name: 'Editar o filme' });
  await editar.waitFor();

  // o título ali mesmo, como no card universal: o clique abre o campo, o Enter guarda; o desfazer volta
  await painel.locator('button.cu-titulo').click();
  const campo = painel.getByRole('textbox', { name: 'Título do filme' });
  await campo.fill('Corrida no Gelo Fino');
  await campo.press('Enter');
  let c = await caixinhaCom(p, 'Título mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo, 'Corrida no Gelo Fino', 'o título novo no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Corrida no Gelo Fino/);
  await p.locator('.filmes-dias .poster-filme-titulo', { hasText: 'Corrida no Gelo Fino' }).first().waitFor();
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo, 'Corrida no Gelo', 'o desfazer do título');
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /^Corrida no Gelo\s*2019$/);

  // o Editar: o ano e o título original, o soltar do pôster, a troca do filme de cada exibição
  await editar.click();
  await painel.locator('.ficha-filme.editando').waitFor();
  assert.equal(await painel.getByRole('button', { name: 'Terminar a edição' }).getAttribute('aria-pressed'), 'true');
  await p.waitForTimeout(400);
  await capturar(p, 'filmes-20-editando');
  const ano = painel.getByRole('textbox', { name: 'Ano' });
  await ano.fill('2018');
  await ano.press('Enter');
  c = await caixinhaCom(p, 'Ano mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').ano_de_producao, 2018, 'o ano novo no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /2018/);
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('filmes', 'recGeloFic01').ano_de_producao, 2019, 'o desfazer do ano');
  const original = painel.getByRole('textbox', { name: 'Título original' });
  assert.equal(await original.inputValue(), 'Ice Race');
  await original.fill('Race on Ice');
  await original.press('Enter');
  await caixinhaCom(p, 'Título original mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo_original, 'Race on Ice', 'o título original no Teable');

  // o pôster: arrastar acende o "Pode soltar" da ficha (sem o da prévia); colar troca, nos dois lugares
  await arrastarImagem(p, 'dragenter');
  await p.locator('.soltar', { hasText: 'Vira o pôster do filme' }).waitFor();
  await p.waitForTimeout(500);
  assert.equal(await p.locator('.soltar', { hasText: 'prévia' }).count(), 0, 'com a ficha em edição, a prévia não pega o arquivo');
  await capturar(p, 'filmes-21-soltar-o-poster');
  await arrastarImagem(p, 'dragleave');
  await p.locator('.soltar').waitFor({ state: 'detached' });
  await colarImagem(p, png(200, 300, [200, 160, 40]).toString('base64'));
  c = await caixinhaCom(p, 'Pôster trocado');
  await noTeable(() => (doTeable('filmes', 'recGeloFic01').poster ?? []).map((a) => a.name), ['Corrida no Gelo.png'], 'o pôster novo no Teable, no lugar');
  await p.waitForFunction(() => /\?v=\d+$/.test(document.querySelector('.card-aberto .ficha-filme-capa img')?.getAttribute('src') ?? ''));
  await semImagemQuebrada(p, 'o pôster novo');
  await capturar(p, 'filmes-22-poster-trocado');
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  await semImagemQuebrada(p, 'o pôster de antes');

  // o filme da exibição: a busca no cadastro, sem acento; a ficha passa ao filme novo; o desfazer volta
  await painel.locator('.ficha-filme-exibicoes li', { hasText: 'Tela Quente' }).getByRole('button', { name: 'Trocar o filme desta exibição' }).click();
  const balao = p.getByRole('dialog', { name: /Ligar a exibição a outro filme/ });
  await balao.waitFor();
  await balao.getByRole('textbox', { name: 'Buscar' }).fill('viagem farol');
  await balao.getByRole('button', { name: /Viagem ao Farol/ }).waitFor();
  assert.equal(await balao.locator('li button').count(), 1, 'a busca acha o Farol pelas duas palavras');
  await capturar(p, 'filmes-23-trocar-o-filme');
  await balao.getByRole('button', { name: /Viagem ao Farol/ }).click();
  c = await caixinhaCom(p, 'foi para Viagem ao Farol (2021)');
  await noTeable(() => doTeable('exibicoes', 'recEx03').filme, { id: 'recFarolFic1' }, 'o vínculo novo da exibição no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Viagem ao Farol/);
  assert.equal(await painel.locator('.ficha-filme-exibicoes li', { hasText: 'Tela Quente' }).count(), 1, 'a exibição agora é do Farol');
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('exibicoes', 'recEx03').filme, { id: 'recGeloFic01' }, 'o desfazer da exibição');
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Corrida no Gelo/);

  // o histórico: cada mudança, com quem e quando
  await painel.locator('.ficha-filme-historico li').first().waitFor();
  assert.ok((await painel.locator('.ficha-filme-historico li').count()) >= 6, 'o histórico guarda cada mudança');
  assert.match(await painel.locator('.ficha-filme-historico').textContent(), /mudou o título original: Ice Race → Race on Ice/);
  await painel.locator('.ficha-filme-historico').scrollIntoViewIfNeeded();
  await capturar(p, 'filmes-24-historico');
  await semCheckVerde(p, 'a ficha em edição');
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'a ficha em edição: nenhum check verde · sem letra à mão nem texto torto (#262)');
  // o título original volta, para a próxima vez
  await original.fill('Ice Race');
  await original.press('Enter');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo_original, 'Ice Race', 'o título original de volta');
  assert.deepEqual(erros, [], 'sem erros na página (a edição do filme)');
  await ctx.close();

  // no celular: o Editar, os campos e o soltar com 44px, sem rolar para o lado
  const cel = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const q = await cel.newPage();
  q.on('pageerror', (e) => erros.push(String(e)));
  await q.goto(`${s.url}#/filmes`);
  const noCel = q.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await noCel.waitFor({ timeout: 15000 });
  await noCel.locator('.poster-filme-capa').tap();
  await q.locator('.card-aberto .ficha-filme').waitFor();
  await q.waitForTimeout(600);
  await q.getByRole('button', { name: 'Editar o filme' }).tap();
  await q.locator('.ficha-filme.editando').waitFor();
  await q.waitForTimeout(400);
  await semRolagemDeLado(q, 'celular, a ficha em edição');
  await alvosDe44(q, 'celular, a ficha em edição', '.card-aberto button, .card-aberto input');
  await capturar(q, 'filmes-25-celular-editando');
  assert.deepEqual(erros, [], 'sem erros na página (a edição no celular)');
  await cel.close();
  console.log('ok   editar o filme pela ficha (#216)');
}

/** #518: os caminhos do filme na ficha. O automático segue a regra pelo título (mudar o título muda o caminho na hora);
    o Projeto e o Output à mão, cada um por si, não mudam com o título; apagar (o vazio, ou o "voltar ao automático")
    volta ao automático, com o desfazer. No computador e no celular, nos temas claro e escuro. */
/** O `/Volumes/…` à mão no filme aparece, se copia e se edita como caminho de rede no Windows (o servidor do volume sai
    dos outros caminhos conhecidos), e o de rede sai em `/Volumes/…` no Mac. Ver não muda o gravado. */
async function oCaminhoDoFilmeNoSistema(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, permissions: ['clipboard-read', 'clipboard-write'] });
  const gravado = { projeto: '\\\\arte-ficticia\\ACERVO\\PROJETOS\\GELO', saida: '/Volumes/ACERVO/OUTPUT/GELO' };
  assert.equal((await ctx.request.put(`${s.url}api/filmes/pastas/recGeloFic01`, { data: gravado })).status(), 200);
  for (const [sistema, esperado] of [
    ['win', { projeto: gravado.projeto, saida: '\\\\arte-ficticia\\ACERVO\\OUTPUT\\GELO' }],
    ['mac', { projeto: '/Volumes/ACERVO/PROJETOS/GELO', saida: gravado.saida }],
  ]) {
    const p = await ctx.newPage();
    await p.goto(`${s.url}?sistema=${sistema}#/filmes`);
    await p.locator('.filmes-dias .poster-filme', { hasText: /Corrida n/ }).first().locator('.poster-filme-capa').click();
    const painel = p.locator('.card-aberto');
    await painel.locator('.ficha-filme').waitFor();
    for (const qual of ['projeto', 'saida']) {
      const caminho = painel.locator(`.caminhos-do-filme [data-caminho="${qual}"]`);
      const texto = () => caminho.locator('.cdc-texto').getAttribute('aria-label');
      for (let i = 0; i < 50 && (await texto()) !== esperado[qual]; i++) await p.waitForTimeout(100);
      assert.equal(await texto(), esperado[qual], `${sistema}: o ${qual} na tela`);
      await caminho.locator('.copiar-caminho-icone').click();
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), esperado[qual], `${sistema}: o ${qual} copiado`);
      await caminho.getByRole('button', { name: /^Editar o caminho/ }).click();
      const campo = caminho.getByRole('combobox');
      assert.equal(await campo.inputValue(), esperado[qual], `${sistema}: o campo do lápis`);
      await campo.press('Enter');
      await campo.waitFor({ state: 'detached' });
    }
    await p.close();
  }
  const noBanco = () => s.db.prepare("SELECT projeto_a_mao AS projeto, saida_a_mao AS saida FROM filmes_pastas WHERE filme = 'recGeloFic01'").all().map((l) => ({ ...l }));
  assert.deepEqual(noBanco(), [gravado], 'ver não muda o gravado');

  // o lápis aberto antes de a rede chegar: o Enter sem mudar não grava; a edição de verdade grava
  const p = await ctx.newPage();
  const gravacoes = [];
  p.on('request', (r) => r.method() === 'PUT' && r.url().includes('/api/filmes/pastas/') && gravacoes.push(r.postData()));
  await p.route('**/api/filmes/cadastro/recGeloFic01', async (r) => {
    await new Promise((pronto) => setTimeout(pronto, 3000));
    await r.continue();
  });
  await p.goto(`${s.url}?sistema=win#/filmes`);
  const chegou = p.waitForResponse((r) => r.url().endsWith('/api/filmes/cadastro/recGeloFic01'));
  await p.locator('.filmes-dias .poster-filme', { hasText: /Corrida n/ }).first().locator('.poster-filme-capa').click();
  const caminho = p.locator('.card-aberto .caminhos-do-filme [data-caminho="saida"]');
  await caminho.getByRole('button', { name: /^Editar o caminho/ }).click();
  const campo = caminho.getByRole('combobox');
  assert.equal(await campo.inputValue(), gravado.saida, 'antes da rede, o campo abre com o gravado');
  await chegou;
  await p.waitForTimeout(500);
  await campo.press('Enter');
  await campo.waitFor({ state: 'detached' });
  await p.waitForTimeout(1000);
  assert.deepEqual(gravacoes, [], 'sem mudar, nada se grava');
  await caminho.getByRole('button', { name: /^Editar o caminho/ }).click();
  await campo.fill('S:\\SAIDA\\OUTRA');
  const gravou = p.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/api/filmes/pastas/'));
  await campo.press('Enter');
  await gravou;
  assert.deepEqual(noBanco(), [{ ...gravado, saida: 'S:\\SAIDA\\OUTRA' }], 'a edição de verdade grava');
  await ctx.close();
}

async function osCaminhosDoFilme(navegador, s) {
  const REGRA = { projeto: 'R:\\FILMES\\_{letra}_\\{atracao} ({ano_producao})', saida: 'S:\\SAIDA\\_{letra}_\\{atracao} ({ano_producao})' };
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const regra = await ctx.request.put(`${s.url}api/filmes/regra-dos-caminhos`, { data: REGRA });
  assert.equal(regra.status(), 200, 'a regra dos caminhos dos filmes');
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  const gelo = p.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await gelo.waitFor({ timeout: 15000 });
  await gelo.locator('.poster-filme-capa').click();
  const painel = p.locator('.card-aberto');
  await painel.locator('.ficha-filme').waitFor();
  await p.waitForTimeout(600);
  const caminho = (qual) => painel.locator(`.caminhos-do-filme [data-caminho="${qual}"]`);
  const texto = (qual) => caminho(qual).locator('.cdc-texto').getAttribute('aria-label');
  const espera = async (qual, esperado, onde) => {
    for (let i = 0; i < 50 && (await texto(qual).catch(() => null)) !== esperado; i++) await p.waitForTimeout(100);
    assert.equal(await texto(qual), esperado, onde);
  };
  const lapis = (qual) => caminho(qual).getByRole('button', { name: `Editar o caminho: ${qual === 'projeto' ? 'Projeto' : 'Output'} (neste filme)` });
  const voltar = painel.getByRole('button', { name: 'voltar ao automático' });

  // o filme gravado pelo cadastro antes da regra: os dois à mão (a pasta dele já existe); sem selo, só o "voltar"
  await espera('projeto', 'P:\\FILMES\\CORRIDA NO GELO (2019)', 'o Projeto à mão (o do cadastro)');

  // a pasta mantida do título antigo (a migração do #518): o asterisco depois do rótulo, com o porquê na Dica
  const ANTIGO = 'Corrida no Gelo Velho (2019)';
  assert.equal(s.db.prepare("UPDATE filmes_pastas SET projeto_titulo_antigo = ? WHERE filme = 'recGeloFic01'").run(ANTIGO).changes, 1, 'o Gelo na tabela dos filmes');
  await p.reload();
  await gelo.waitFor({ timeout: 15000 });
  await gelo.locator('.poster-filme-capa').click();
  await painel.locator('.ficha-filme').waitFor();
  await espera('projeto', 'P:\\FILMES\\CORRIDA NO GELO (2019)', 'o Projeto mantido do título antigo');
  const marca = caminho('projeto').locator('.cdc-marca');
  await marca.waitFor();
  assert.equal(await marca.getAttribute('data-dica'), `Pasta mantida do título antigo: ${ANTIGO}`, 'a Dica do asterisco');
  assert.equal(await caminho('saida').locator('.cdc-marca').count(), 0, 'o Output sem a marca');
  await caminho('projeto').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await capturar(p, 'filmes-29-pasta-do-titulo-antigo');
  await marca.hover();
  await p.locator('.dica-lugar .dica-texto', { hasText: 'Pasta mantida do título antigo' }).waitFor();
  await capturar(p, 'filmes-29-pasta-do-titulo-antigo-dica');
  await p.mouse.move(0, 0);
  await caminho('projeto').scrollIntoViewIfNeeded();
  await lapis('projeto').click();
  await voltar.waitFor();
  assert.equal(await painel.locator('.caminhos-do-filme .etiqueta, .caminhos-do-filme .selo').count(), 0, 'sem selo de "à mão"');
  await capturar(p, 'filmes-30-caminho-a-mao');
  // o "voltar ao automático": a regra pelo título e pelo ano; o desfazer põe o à mão de volta
  await voltar.click();
  let c = await caixinhaCom(p, 'Projeto de volta ao automático');
  await espera('projeto', 'R:\\FILMES\\_C_\\CORRIDA NO GELO (2019)', 'o Projeto automático');
  assert.equal(await marca.count(), 0, 'mexer no caminho tira o asterisco');
  await p.waitForTimeout(400);
  await capturar(p, 'filmes-31-depois-de-apagar');
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await espera('projeto', 'P:\\FILMES\\CORRIDA NO GELO (2019)', 'o desfazer põe o à mão de volta');
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  // apagar o campo (o vazio) também volta ao automático; no automático, o lápis não oferece o "voltar"
  await lapis('projeto').click();
  const campo = caminho('projeto').getByRole('combobox');
  await campo.fill('');
  await campo.press('Enter');
  await caixinhaCom(p, 'Projeto de volta ao automático');
  await espera('projeto', 'R:\\FILMES\\_C_\\CORRIDA NO GELO (2019)', 'o campo vazio volta ao automático');
  await lapis('projeto').click();
  await caminho('projeto').getByRole('combobox').waitFor();
  assert.equal(await voltar.count(), 0, 'o automático não tem o "voltar ao automático"');
  await caminho('projeto').getByRole('combobox').press('Escape');

  // o título muda: o Projeto automático acompanha na hora; o Output à mão fica
  await painel.locator('button.cu-titulo').click();
  const titulo = painel.getByRole('textbox', { name: 'Título do filme' });
  await titulo.fill('Corrida na Neve');
  await titulo.press('Enter');
  await caixinhaCom(p, 'Título mudado para');
  await espera('projeto', 'R:\\FILMES\\_C_\\CORRIDA NA NEVE (2019)', 'o automático segue o título');
  assert.equal(await texto('saida'), 'O:\\OUTPUT\\CORRIDA NO GELO (2019)', 'o Output à mão não muda com o título');
  await caminho('projeto').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await capturar(p, 'filmes-32-automatico-segue-o-titulo');

  // o Output à mão, por si: o texto digitado vale; apagar volta à regra, já com o título novo
  await lapis('saida').click();
  const saida = caminho('saida').getByRole('combobox');
  await saida.fill('S:\\OUTRA\\PASTA DE TESTE');
  await saida.press('Enter');
  await caixinhaCom(p, 'Output posto à mão');
  await espera('saida', 'S:\\OUTRA\\PASTA DE TESTE', 'o Output à mão');
  assert.equal(await texto('projeto'), 'R:\\FILMES\\_C_\\CORRIDA NA NEVE (2019)', 'o Projeto continua automático');
  await lapis('saida').click();
  await caminho('saida').getByRole('combobox').fill('');
  await caminho('saida').getByRole('combobox').press('Enter');
  await espera('saida', 'S:\\SAIDA\\_C_\\CORRIDA NA NEVE (2019)', 'o Output apagada volta à regra, pelo título novo');

  // o título de volta (para a próxima vez): o automático acompanha de novo
  await painel.locator('button.cu-titulo').click();
  await titulo.fill('Corrida no Gelo');
  await titulo.press('Enter');
  await espera('projeto', 'R:\\FILMES\\_C_\\CORRIDA NO GELO (2019)', 'o título de volta, o caminho de volta');
  await painel.locator('.ficha-filme-historico', { hasText: 'mudou o output: S:\\OUTRA\\PASTA DE TESTE → automático' }).waitFor();
  await semCheckVerde(p, 'os caminhos do filme');
  assert.deepEqual(erros, [], 'sem erros na página (os caminhos do filme)');
  await ctx.close();

  // no celular: os caminhos cabem (truncados no início, sem rolar para o lado), o automático e o à mão
  const cel = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const q = await cel.newPage();
  q.on('pageerror', (e) => erros.push(String(e)));
  await q.goto(`${s.url}#/filmes`);
  const noCel = q.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await noCel.waitFor({ timeout: 15000 });
  await noCel.locator('.poster-filme-capa').tap();
  const fichaCel = q.locator('.card-aberto .ficha-filme');
  await fichaCel.waitFor();
  await q.waitForTimeout(600);
  const noCelular = (qual) => q.locator(`.card-aberto .caminhos-do-filme [data-caminho="${qual}"]`);
  await noCelular('projeto').scrollIntoViewIfNeeded();
  await semRolagemDeLado(q, 'celular, os caminhos do filme');
  await capturar(q, 'filmes-33-celular-automatico');
  await noCelular('saida').getByRole('button', { name: 'Editar o caminho: Output (neste filme)' }).tap();
  await noCelular('saida').getByRole('combobox').fill('S:\\OUTRA\\PASTA DE TESTE NO CELULAR COM UM NOME BEM COMPRIDO');
  await noCelular('saida').getByRole('combobox').press('Enter');
  await caixinhaCom(q, 'Output posto à mão');
  await semRolagemDeLado(q, 'celular, o caminho à mão longo');
  await noCelular('saida').getByRole('button', { name: 'Editar o caminho: Output (neste filme)' }).tap();
  await q.getByRole('button', { name: 'voltar ao automático' }).waitFor();
  await q.waitForTimeout(300);
  await alvosDe44(q, 'celular, os caminhos do filme', '.caminhos-do-filme button');
  await semRolagemDeLado(q, 'celular, o caminho à mão em edição');
  await capturar(q, 'filmes-34-celular-a-mao');
  await q.getByRole('button', { name: 'voltar ao automático' }).tap();
  await caixinhaCom(q, 'Output de volta ao automático');
  await q.waitForTimeout(400);
  await capturar(q, 'filmes-35-celular-depois-de-apagar');
  assert.deepEqual(erros, [], 'sem erros na página (os caminhos do filme no celular)');
  await cel.close();

  // na janela estreita, com o toque e com o mouse: o copiar e o editar do caminho lado a lado
  for (const hasTouch of [true, false]) {
    const estreita = await navegador.newContext({ viewport: { width: 390, height: 844 }, hasTouch, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const e = await estreita.newPage();
    await e.goto(`${s.url}#/filmes`);
    const poster = e.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
    await poster.waitFor({ timeout: 15000 });
    await poster.locator('.poster-filme-capa').click();
    await e.locator('.card-aberto .caminhos-do-filme [data-caminho="projeto"] .cdc-acao').first().waitFor();
    await e.waitForTimeout(600);
    const caixas = await e.locator('.card-aberto .caminhos-do-filme [data-caminho="projeto"] .cdc-acao').evaluateAll((l) => l.map((b) => b.getBoundingClientRect()).map((c) => [c.left, c.right]));
    assert.ok(caixas.length === 2 && caixas[0][1] <= caixas[1][0] + 0.5, `390 px, ${hasTouch ? 'toque' : 'mouse'}: o copiar e o editar do caminho se sobrepõem (${JSON.stringify(caixas)})`);
    await estreita.close();
  }
  console.log('ok   os caminhos do filme seguem o título, com o à mão na ficha (#518)');
}

(async () => {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-agenda-de-filmes-'));
  const { criarFilmes } = await import(join(RAIZ, 'servidor', 'filmes.mjs'));
  const { teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const teable = teableFalso(NO_POSTGRES, { base: 'bse_teste', registros: REGISTROS, campos: { filmes: [{ name: 'titulo_original', type: 'singleLineText' }] } });
  const consultar = teable.consultar;
  const buscar = async (url, init) => (String(url).startsWith(PG.TEABLE_URL) ? teable(url, init) : Promise.reject(new Error(`sem rede no e2e: ${url}`)));
  const s = await subir({ env: ENV, trello: { viva: true, env: ENV, consultar, buscar }, teable, pg: teable.abrirPg, filmes: (env, deps) => criarFilmes(env, { ...deps, pasta, consultar }) });
  // os pôsteres guardados pelo PROMeiro (os da prévia) e a Produção do card do Farol
  const agora = new Date().toISOString();
  for (const [rec, cor] of Object.entries(POSTERES))
    s.db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES (?, 'poster', ?, ?, 'image/png', ?, 'previa', ?, ?)").run(`poster-${rec}`, rec, `${rec}.png`, png(200, 300, cor), agora, agora);
  // o estado do card na agenda: o Farol em Produzindo, o Gelo entregue, o Becky Bloom na Entrada; os outros sem card
  const producao = s.db.prepare('INSERT INTO producoes (id, claquete, etapa, designers, card_id, entrada_em, arquivada, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)');
  producao.run('prod-farol', 'FILME VIAGEM AO FAROL', 'produzindo', JSON.stringify(['Rita Campos']), 'cardFicFarol1', agora, agora, agora);
  producao.run('prod-gelo', 'FILME CORRIDA NO GELO', 'entregue', JSON.stringify(['Rita Campos']), 'cardFicGelo01', agora, agora, agora);
  producao.run('prod-ponte', 'FILME OS DELIRIOS DE CONSUMO DE BECKY BLOOM', 'entrada', '[]', 'cardFicPonte1', agora, agora, agora);
  const navegador = await chromium.launch();
  try {
    // SO=gesto roda só o gesto de lado que passa a semana (#230)
    if (process.env.SO === 'gesto') return void (await oGestoDeLado(navegador, s));
    // SO=editar roda só a edição do filme pela ficha (#216)
    if (process.env.SO === 'editar') return void (await aEdicaoDoFilme(navegador, s));
    // SO=soltar roda só o mesmo destaque de soltar na Fila e nos Filmes (#419)
    if (process.env.SO === 'soltar') return void (await oMesmoAvisoDeSoltar(navegador, s));
    // SO=caminhos roda só os caminhos do filme na ficha (#518)
    if (process.env.SO === 'caminhos') {
      await osCaminhosDoFilme(navegador, s);
      return void (await oCaminhoDoFilmeNoSistema(navegador, s));
    }
    // SO=desligada roda só a aba desligada e a falha das prévias (#638)
    if (process.env.SO === 'desligada') return void (await aAbaDesligada(navegador, s));
    await noComputador(navegador, s);
    await oMesmoAvisoDeSoltar(navegador, s);
    await oGestoDeLado(navegador, s);
    await noCelular(navegador, s);
    if (CAPTURAS) await gravarVideo(navegador, s);
    await aEdicaoDoFilme(navegador, s);
    await osCaminhosDoFilme(navegador, s);
    await oCaminhoDoFilmeNoSistema(navegador, s);
    await aAbaDesligada(navegador, s);
    console.log('ok: a aba Filmes (#169), no computador e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
