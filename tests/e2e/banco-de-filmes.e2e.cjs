// Ponta a ponta do banco de filmes (#420), rodado à parte do vitest: `npm run e2e:banco-de-filmes`.
//
// Sobe o servidor e o Vite como o e2e da agenda de filmes (banco temporário, dados fictícios), com o Postgres do Teable
// falso: nada sai para a rede. Confere o banco como a terceira forma da agenda dos Filmes ("por data · por sessão ·
// banco", a escolha lembrada depois de recarregar), a grade compacta agrupada pela pasta do caminho gravado (a "O" do
// "O Último Trem", o "0–9" da pasta # e o "Sem pasta" no fim; a ordem pelo título), as pastas que recolhem, a lupa do
// topo que busca no banco inteiro, a ficha na janela (o CardAberto que cresce do pôster, com as exibições e o "Copiar
// caminho") e a capa reserva na ficha do celular (#420: a `.ficha-filme-capa` com 0 px de largura). No computador, no
// tablet e no celular: nada vaza, a página não rola de lado, sem unha e sem check verde.
// Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-filmes
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const zlib = require('node:zlib');
const { subir } = require('./tour.e2e.cjs');
const { rolagemNosCantos, semCheckVerde } = require('./coerencia.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-filmes');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const BIA = 'bia.acervo@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const PG = { TEABLE_PG_URL: 'postgres://teste', TEABLE_PG_ESQUEMA: 'bse_teste', TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'token-falso' };
const NO_POSTGRES = { filmes: 'filmes_teste', exibicoes: 'exibicoes_teste' };
const ENV = { N8N_FILMES_LER: 'http://n8n.falso/webhook/ler-pagina', FILMES_INTERVALO_MS: '0', ...PG };

/** O dia de Brasília daqui a `n` dias (AAAA-MM-DD). */
const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));
const quando = (n, hora = '00:00') => new Date(`${dia(n)}T${hora}:00-03:00`).toISOString();

/** O cadastro fictício: os caminhos em X:\EXEMPLO\…, gravados na pasta da letra (`pasta` null: sem caminho). */
const nomeDePasta = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const filme = (id, titulo, ano, pasta, poster = null) => ({
  __id: id,
  titulo,
  ano_de_producao: ano,
  nome_da_pasta: nomeDePasta(titulo),
  projeto_win: pasta === null ? '' : `X:\\EXEMPLO\\FILMES\\TITULOS\\_${pasta}_\\${nomeDePasta(titulo)}`,
  projeto_mac: '',
  output_win: pasta === null ? '' : `Y:\\EXEMPLO\\OUTPUT\\FILMES\\_${pasta}_\\${nomeDePasta(titulo)}`,
  output_mac: '',
  poster,
});
const TITULOS = {
  A: ['Abismo Azul', 'Ária do Mar', 'A Ave Noturna', 'Asas de Papel', 'Atalho', 'Areia Fina', 'Amanhã Talvez', 'Alvorada', 'Arquipélago', 'Antes da Chuva', 'Âncora'],
  C: ['Corrida no Gelo', 'A Casa de Vidro', 'Cidade Baixa', 'Cais Antigo', 'Cometa'],
  F: ['Viagem ao Farol'],
  M: ['Mar Aberto', 'Os Meninos da Rua', 'Meia-Noite em Ponto'],
  O: ['O Último Trem', 'Onda Alta', 'Os Outros Dias'],
  S: ['A Sala Escura', 'Os Delírios de Consumo de Uma Senhora Muito Distraída', 'Sombra'],
  '#': ['12 Horas', '3 Irmãos'],
};
let n = 0;
const FILMES = [];
for (const [pasta, titulos] of Object.entries(TITULOS)) for (const t of titulos) FILMES.push(filme(`recBanco${String(++n).padStart(3, '0')}`, t, 1990 + ((n * 7) % 34), pasta));
FILMES.push(filme('recBancoSem1', 'Noite Antiga', null, null), filme('recBancoSem2', 'Zepelim', 2003, null));
const id = (titulo) => FILMES.find((f) => f.titulo === titulo).__id;
const sessao = (title) => ({ id: `recSes${title.replace(/\W/g, '').slice(0, 8)}`, title });
const exibicao = (eid, titulo, d, s, o = {}) => ({ __id: eid, filme: { id: id(titulo), title: titulo }, data_de_exibicao: quando(d, o.hora), sessao: sessao(s), inedito: !!o.inedito, link: o.link ?? '', card_ID: o.card ?? '', labels: null });
const EXIBICOES = [
  exibicao('recBEx01', 'O Último Trem', 0, 'Sessão da Tarde', { card: 'cardFicTrem01', link: 'https://trello.com/c/cardFicTrem01' }),
  exibicao('recBEx02', 'O Último Trem', 5, 'Corujão', { hora: '01:40' }),
  exibicao('recBEx03', 'Corrida no Gelo', 1, 'Tela Quente', { inedito: true, hora: '22:30' }),
  exibicao('recBEx04', 'Viagem ao Farol', -3, 'Corujão', { hora: '02:10' }),
  exibicao('recBEx05', 'Noite Antiga', 2, 'Supercine'),
  // fora da janela da agenda: o histórico que só o "ver todas" lê (#420)
  exibicao('recBEx06', 'O Último Trem', -40, 'Sessão de Sábado'),
  exibicao('recBEx07', 'O Último Trem', -400, 'Temperatura Máxima', { hora: '15:10' }),
  exibicao('recBEx08', 'Cometa', -100, 'Corujão', { hora: '02:30' }),
];
const REGISTROS = { filmes: FILMES.map(({ __id, ...fields }) => ({ id: __id, fields })), exibicoes: EXIBICOES.map(({ __id, ...fields }) => ({ id: __id, fields })) };

/** Um PNG de pôster fictício: um degradê vertical de uma cor, com uma faixa clara. */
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
const CORES = [[32, 92, 150], [176, 52, 40], [60, 120, 70], [120, 70, 140], [190, 140, 40], [40, 130, 140]];
/** Os pôsteres guardados pelo PROMeiro: dois em cada três filmes (os outros ficam com a capa reserva). */
const COM_POSTER = FILMES.filter((f, i) => i % 3 !== 2 && f.titulo !== 'Noite Antiga').map((f, i) => [f.__id, CORES[i % CORES.length]]);

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const [tema, esquema] of [['claro', 'light'], ['escuro', 'dark']]) {
    await p.emulateMedia({ colorScheme: esquema });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/** Nada vaza do banco: cada título e cada linha ficam dentro do cartão do pôster, e cada pôster dentro da tela. */
async function nadaVaza(p, onde) {
  const fora = await p.evaluate(() => {
    const r = [];
    for (const c of document.querySelectorAll('.banco-grade .poster-filme')) {
      const caixa = c.getBoundingClientRect();
      if (!caixa.width) continue;
      if (caixa.right > innerWidth + 0.5) r.push(`fora da tela: ${c.textContent.slice(0, 30)}`);
      for (const e of c.querySelectorAll('.poster-filme-titulo, .poster-filme-linha')) {
        const b = e.getBoundingClientRect();
        if (b.right > caixa.right + 0.5 || b.left < caixa.left - 0.5) r.push(`${e.className}: ${e.textContent.slice(0, 30)}`);
      }
    }
    for (const h of document.querySelectorAll('.banco-pasta .hoje-bloco-cabeca')) if (h.scrollWidth > h.clientWidth + 1) r.push(`a cabeça da pasta ${h.textContent}`);
    return r;
  });
  assert.deepEqual(fora, [], `${onde}: nada vaza`);
}

/** Sem unha (#CLAUDE.md): nenhum item, cartão, linha ou bloco do banco ou da ficha com a faixa colorida na borda esquerda. */
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.agenda-filmes *, .card-aberto *')]
      .filter((e) => {
        const cs = getComputedStyle(e);
        const borda = parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && parseFloat(cs.borderRightWidth) < 1;
        const sombra = cs.boxShadow
          .replace(/rgba?\([^)]*\)/g, '')
          .split(',')
          .filter((x) => /inset/.test(x))
          .some((x) => {
            const [dx, dy, borrao] = (x.match(/-?[\d.]+px/g) ?? []).map(parseFloat);
            return dx >= 3 && dy === 0 && !borrao;
          });
        return borda || sombra;
      })
      .map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: sem unha`);
}

/** As pastas à vista, na ordem: [nome, quantos]. */
const pastasNaTela = (p) => p.locator('.banco-pasta').evaluateAll((ss) => ss.map((s) => [s.querySelector('h2').textContent, Number(s.querySelector('.prod-conta').textContent)]));
/** Os títulos de uma pasta, na ordem da grade. */
const titulosDaPasta = (p, nome) => p.locator(`.banco-pasta[data-pasta="${nome}"] .poster-filme-titulo`).allTextContents();
/** Quantos pôsteres na primeira linha da grade de uma pasta, e a largura deles. */
const primeiraLinha = (p, nome) =>
  p.locator(`.banco-pasta[data-pasta="${nome}"] .poster-filme-capa`).evaluateAll((cs) => {
    const topo = Math.round(cs[0].getBoundingClientRect().top);
    const linha = cs.filter((c) => Math.round(c.getBoundingClientRect().top) === topo);
    return { n: linha.length, largura: Math.round(linha[0].getBoundingClientRect().width) };
  });

/** A ficha de um filme da grade: abre na janela (o CardAberto) e espera o título. */
async function abrirFicha(p, titulo, tocar = false) {
  const capa = p.locator('.banco-grade .poster-filme', { hasText: titulo }).first().locator('.poster-filme-capa');
  await capa.scrollIntoViewIfNeeded();
  if (tocar) await capa.tap();
  else await capa.click();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.locator('#ficha-filme-titulo', { hasText: titulo }).waitFor();
  await p.waitForTimeout(700);
  return painel;
}
async function fecharFicha(p) {
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto[role=dialog]').waitFor({ state: 'detached' });
}

async function escolherOBanco(p) {
  await p.locator('.poster-filme').first().waitFor({ timeout: 30000 });
  await p.getByRole('tab', { name: 'banco' }).click();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(800);
}

async function noComputador(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': BIA }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.poster-filme').first().waitFor({ timeout: 30000 });
  // o seletor da agenda: "por data · por sessão · banco"
  assert.deepEqual(await p.locator('.agenda-filmes .abas-criterio [role=tab]').allTextContents(), ['por data', 'por sessão', 'banco']);
  await escolherOBanco(p);
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  assert.equal(await p.locator('.agenda-filmes-topo h2').textContent(), 'Banco de filmes');
  assert.match(await p.locator('.agenda-filmes-conta').textContent(), new RegExp(`^${FILMES.length} filmes$`));
  // as pastas do caminho gravado: as letras, o "0–9" (a pasta #) e o "Sem pasta" no fim; o "O Último Trem" na O
  assert.deepEqual(await pastasNaTela(p), [['A', 11], ['C', 5], ['F', 1], ['M', 3], ['O', 3], ['S', 3], ['0–9', 2], ['Sem pasta', 2]]);
  assert.deepEqual(await titulosDaPasta(p, 'O'), ['Onda Alta', 'Os Outros Dias', 'O Último Trem'], 'na pasta, pelo título sem o artigo');
  assert.deepEqual(await titulosDaPasta(p, 'C'), ['Cais Antigo', 'A Casa de Vidro', 'Cidade Baixa', 'Cometa', 'Corrida no Gelo']);
  // o "Viagem ao Farol" fica na pasta gravada (F), não na letra do título (V)
  assert.deepEqual(await titulosDaPasta(p, 'F'), ['Viagem ao Farol']);
  // a grade compacta: o pôster de ~115 px, de 8 a 10 por linha no computador
  const linha = await primeiraLinha(p, 'A');
  assert.ok(linha.largura >= 110 && linha.largura <= 140, `o pôster compacto (${linha.largura} px)`);
  assert.ok(linha.n >= 8 && linha.n <= 11, `de 8 a 10 pôsteres por linha (${linha.n})`);
  // cada filme: o pôster, o título e o ano; o sem pôster, a capa reserva só com o ícone (#635)
  assert.equal(await p.locator('.banco-grade .poster-filme', { hasText: 'Noite Antiga' }).locator('.capa-sem-poster').textContent(), '');
  assert.equal(await p.locator('.banco-grade .poster-filme', { hasText: 'Zepelim' }).locator('.poster-filme-linha').textContent(), '2003');
  // os pôsteres carregam ao chegar perto da tela: passa por cada um e volta ao topo
  await p.evaluate(async () => {
    for (const li of document.querySelectorAll('.banco-grade > li')) {
      li.scrollIntoView({ block: 'center' });
      await new Promise(requestAnimationFrame);
    }
    scrollTo(0, 0);
  });
  await p.waitForFunction(() => [...document.querySelectorAll('.banco-grade img')].every((i) => i.complete), null, { timeout: 10000 });
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('.banco-grade img')].filter((i) => !i.naturalWidth).length), 0, 'nenhuma imagem quebrada');
  await semRolagemDeLado(p, 'computador, o banco');
  await nadaVaza(p, 'computador, o banco');
  await semUnha(p, 'computador, o banco');
  await semCheckVerde(p, 'o banco');
  assert.deepEqual(await rolagemNosCantos(p), [], 'o banco: nenhuma rolagem no canto');
  await capturar(p, 'banco-01-computador');

  // as pastas recolhem: a cabeça toda (o mouse) e a seta (o teclado, com o aria-expanded)
  const cabecaA = p.locator('.banco-pasta[data-pasta="A"] .hoje-bloco-cabeca');
  await cabecaA.click();
  await p.locator('.banco-pasta[data-pasta="A"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  assert.equal(await cabecaA.locator('button').getAttribute('aria-expanded'), 'false');
  await p.locator('.banco-pasta[data-pasta="C"] .prod-grupo-chev').focus();
  await p.keyboard.press('Enter');
  await p.locator('.banco-pasta[data-pasta="C"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  await p.waitForTimeout(500);
  await capturar(p, 'banco-02-pastas-recolhidas');
  await cabecaA.click();
  await p.locator('.banco-pasta[data-pasta="C"] .hoje-bloco-cabeca').click();
  await p.waitForFunction(() => !document.querySelector('.banco-pasta .artes-dobra[data-dobrada]'));

  // a ficha na janela: o CardAberto cresce do pôster, com as exibições, a Produção ligada e o copiar do caminho
  let painel = await abrirFicha(p, 'O Último Trem');
  assert.match(await painel.locator('.ficha-filme .rotulo').textContent(), /^Filme$/, 'do banco, sem a sessão no rótulo');
  const linhas = painel.locator('.ficha-filme-exibicoes li');
  assert.equal(await linhas.count(), 2);
  assert.match(await linhas.nth(0).textContent(), /hoje.*Sessão da Tarde.*Produzindo.*Rita Campos.*Trello/);
  await painel.getByRole('button', { name: /Copiar o caminho do projeto/ }).click();
  await painel.locator('.copiar-caminho-icone.copiado').waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /\\_O_\\ULTIMO TREM|\\_O_\\O ULTIMO TREM/);
  await semUnha(p, 'computador, a ficha');
  await semCheckVerde(p, 'a ficha');
  await capturar(p, 'banco-03-computador-ficha');
  // o "ver todas" (#420): o histórico inteiro, lido só quando a pessoa pede, abre no lugar (o MaisQueAbre)
  const verTodas = painel.locator('.ficha-filme-todas .prod-mais');
  assert.equal(await verTodas.textContent(), 'ver todas as exibições');
  assert.equal(await verTodas.getAttribute('aria-expanded'), 'false');
  const pedidos = [];
  p.on('request', (r) => r.url().includes('/api/filmes/todas-as-exibicoes/') && pedidos.push(r.url()));
  await verTodas.click();
  await painel.locator('.ficha-filme-todas .prod-mais', { hasText: '+ 2 exibições' }).waitFor();
  assert.equal(pedidos.length, 1, 'o histórico é lido só no clique');
  assert.equal(await verTodas.getAttribute('aria-expanded'), 'true');
  await p.waitForTimeout(600);
  const outras = painel.locator('.ficha-filme-todas .ficha-filme-exibicoes li');
  assert.equal(await outras.count(), 2);
  assert.match(await outras.nth(0).textContent(), /\/20\d\d.*15:10.*Temperatura Máxima.*Sem card/);
  assert.match(await outras.nth(1).textContent(), /Sessão de Sábado/);
  assert.ok(await outras.nth(1).isVisible(), 'as outras abrem no lugar');
  await semUnha(p, 'computador, o ver todas');
  await semCheckVerde(p, 'o ver todas');
  await outras.nth(1).scrollIntoViewIfNeeded();
  await capturar(p, 'banco-10-computador-ver-todas');
  // recolhe e abre de novo sem ler outra vez
  await verTodas.click();
  await painel.locator('.ficha-filme-todas .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  await verTodas.click();
  await painel.locator('.ficha-filme-todas .artes-dobra:not([data-dobrada])').waitFor({ state: 'attached' });
  assert.equal(pedidos.length, 1, 'abrir de novo não relê');
  await fecharFicha(p);
  // o filme sem exibição perto de hoje: o "ver todas" acha a de meses atrás
  painel = await abrirFicha(p, 'Cometa');
  await painel.locator('.ficha-filme-sem-exibicao', { hasText: 'nenhuma exibição perto de hoje' }).waitFor();
  await painel.locator('.ficha-filme-todas .prod-mais').click();
  await painel.locator('.ficha-filme-todas .prod-mais', { hasText: '+ 1 exibição' }).waitFor();
  assert.match(await painel.locator('.ficha-filme-todas .ficha-filme-exibicoes li').textContent(), /02:30.*Corujão/);
  await fecharFicha(p);
  // o filme sem outra exibição
  painel = await abrirFicha(p, 'Corrida no Gelo');
  await painel.locator('.ficha-filme-todas .prod-mais').click();
  await painel.locator('.ficha-filme-todas .prod-mais', { hasText: 'nenhuma outra exibição' }).waitFor();
  await fecharFicha(p);

  // a lupa do topo busca no banco inteiro: o título, o ano e a sessão; o clique abre a ficha; o Esc limpa
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('trem');
  const achados = p.locator('.filmes-busca .prod-achado');
  await achados.first().waitFor();
  await p.waitForTimeout(700);
  assert.match(await p.locator('.filmes-busca h2').textContent(), /1 filme com.*trem/);
  assert.match(await p.locator('.filmes-busca .prod-busca-dica').textContent(), /no banco inteiro/);
  assert.match(await achados.first().textContent(), /O Último Trem.*Sessão da Tarde.*hoje.*hoje/);
  await p.locator('.lupa-do-topo .busca input').fill('corujao');
  await p.waitForTimeout(600);
  assert.deepEqual(await achados.locator('.filme-achado-titulo').evaluateAll((ts) => ts.map((t) => t.firstChild.textContent)), ['O Último Trem', 'Viagem ao Farol']);
  assert.deepEqual(await achados.evaluateAll((ls) => ls.map((l) => l.getAttribute('data-quando'))), ['vai-passar', 'passou'], 'a exibição da sessão buscada');
  await p.locator('.lupa-do-topo .busca input').fill('cidade');
  await p.waitForTimeout(600);
  assert.match(await achados.first().textContent(), /Cidade Baixa.*sem exibição/);
  await capturar(p, 'banco-04-busca');
  await achados.first().locator('button').click();
  await p.locator('.card-aberto[role=dialog] #ficha-filme-titulo', { hasText: 'Cidade Baixa' }).waitFor();
  await fecharFicha(p);
  await p.locator('.lupa-do-topo .busca input').focus();
  await p.keyboard.press('Escape');
  await p.locator('.filmes-busca').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.banco-filmes').isVisible(), true);

  // #514: a pasta recolhida fica lembrada por pessoa (a mesma GradeDoBanco do banco de atrações)
  await p.locator('.banco-pasta[data-pasta="M"] .hoje-bloco-cabeca').click();
  await p.locator('.banco-pasta[data-pasta="M"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  await p.waitForTimeout(400);
  // a escolha fica lembrada: recarregar volta ao banco
  await p.reload();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  await p.locator('.banco-pasta[data-pasta="M"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  assert.equal(await p.locator('.banco-pasta[data-pasta="M"] .hoje-bloco-cabeca button').getAttribute('aria-expanded'), 'false', '#514: a pasta recolhida volta recolhida');
  assert.equal(await p.locator('.banco-pasta .artes-dobra[data-dobrada]').count(), 1, '#514: só a que a pessoa recolheu');
  // #514: o pôster continua em pé (2:3): a proporção quadrada é só a das atrações
  const proporcao = await p.locator('.banco-pasta[data-pasta="A"] .poster-filme-capa').first().evaluate((c) => c.getBoundingClientRect().height / c.getBoundingClientRect().width);
  assert.ok(Math.abs(proporcao - 1.5) < 0.02, `o pôster em 2:3 (${proporcao})`);
  await p.locator('.banco-pasta[data-pasta="M"] .hoje-bloco-cabeca').click();
  await p.waitForFunction(() => !document.querySelector('.banco-pasta .artes-dobra[data-dobrada]'));
  await p.waitForTimeout(400);
  assert.deepEqual(erros, [], 'sem erros na página (computador)');
  await ctx.close();
  console.log('ok   o banco de filmes no computador');
}

async function noTablet(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, extraHTTPHeaders: { 'cf-access-authenticated-user-email': BIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.locator('.agenda-filmes').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1000);
  await semRolagemDeLado(p, 'tablet, o banco');
  await nadaVaza(p, 'tablet, o banco');
  await semUnha(p, 'tablet, o banco');
  const linha = await primeiraLinha(p, 'A');
  assert.ok(linha.n >= 4 && linha.largura <= 140, `tablet: a grade compacta (${JSON.stringify(linha)})`);
  await capturar(p, 'banco-05-tablet');
  const painel = await abrirFicha(p, 'Corrida no Gelo', true);
  assert.equal(await painel.locator('.ficha-filme-exibicoes li').count(), 1);
  await semRolagemDeLado(p, 'tablet, a ficha');
  await capturar(p, 'banco-06-tablet-ficha');
  await fecharFicha(p);
  assert.deepEqual(erros, [], 'sem erros na página (tablet)');
  await ctx.close();
  console.log('ok   o banco de filmes no tablet');
}

async function noCelular(navegador, s) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': BIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.locator('.agenda-filmes').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1000);
  // 3 colunas no celular
  const linha = await primeiraLinha(p, 'A');
  assert.equal(linha.n, 3, 'celular: 3 colunas');
  await semRolagemDeLado(p, 'celular, o banco');
  await nadaVaza(p, 'celular, o banco');
  await semUnha(p, 'celular, o banco');
  // os alvos de toque: as abas e as cabeças das pastas com 44px de altura
  const pequenos = await p.evaluate(() =>
    [...document.querySelectorAll('.agenda-filmes .abas-criterio button, .banco-pasta .hoje-bloco-cabeca')]
      .map((b) => ({ r: b.getBoundingClientRect(), t: b.textContent.trim().slice(0, 20) }))
      .filter(({ r }) => r.width > 0 && r.height < 44)
      .map(({ r, t }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
  );
  assert.deepEqual(pequenos, [], 'celular: alvos menores que 44px');
  await capturar(p, 'banco-07-celular');
  // #420: a ficha do filme sem pôster mostra a capa reserva (a .ficha-filme-capa tinha 0 px de largura)
  const painel = await abrirFicha(p, 'Noite Antiga', true);
  const capa = await painel.locator('.ficha-filme-capa').boundingBox();
  assert.ok(capa.width >= 90 && capa.height >= 130, `celular: a capa reserva na ficha (${Math.round(capa.width)}×${Math.round(capa.height)})`);
  assert.equal(await painel.locator('.ficha-filme-capa .capa-sem-poster').textContent(), '');
  const r = await painel.boundingBox();
  assert.ok(r.width >= 389, 'no celular, a ficha ocupa a tela toda');
  await semRolagemDeLado(p, 'celular, a ficha');
  await semUnha(p, 'celular, a ficha');
  await capturar(p, 'banco-08-celular-ficha-sem-poster');
  await fecharFicha(p);
  // a ficha com pôster, no celular
  const doTrem = await abrirFicha(p, 'O Último Trem', true);
  await capturar(p, 'banco-09-celular-ficha');
  // o "ver todas" no celular (#420): o toque de 44 px, as outras no lugar, sem rolar para o lado
  const verTodas = doTrem.locator('.ficha-filme-todas .prod-mais');
  assert.ok((await verTodas.boundingBox()).height >= 44, 'celular: o ver todas com 44 px');
  await verTodas.tap();
  await doTrem.locator('.ficha-filme-todas .prod-mais', { hasText: '+ 2 exibições' }).waitFor();
  await p.waitForTimeout(600);
  await semRolagemDeLado(p, 'celular, o ver todas');
  await semUnha(p, 'celular, o ver todas');
  await doTrem.locator('.ficha-filme-todas .ficha-filme-exibicoes li').nth(1).scrollIntoViewIfNeeded();
  await capturar(p, 'banco-11-celular-ver-todas');
  await fecharFicha(p);
  assert.deepEqual(erros, [], 'sem erros na página (celular)');
  await ctx.close();
  console.log('ok   o banco de filmes no celular');
}

(async () => {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-banco-de-filmes-'));
  const { criarFilmes } = await import(join(RAIZ, 'servidor', 'filmes.mjs'));
  const { teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const teable = teableFalso(NO_POSTGRES, { base: 'bse_teste', registros: REGISTROS });
  const consultar = teable.consultar;
  const buscar = async (url, init) => (String(url).startsWith(PG.TEABLE_URL) ? teable(url, init) : Promise.reject(new Error(`sem rede no e2e: ${url}`)));
  const s = await subir({ env: ENV, trello: { viva: true, env: ENV, consultar, buscar }, teable, pg: teable.abrirPg, filmes: (env, deps) => criarFilmes(env, { ...deps, pasta, consultar }) });
  const agora = new Date().toISOString();
  for (const [rec, cor] of COM_POSTER)
    s.db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES (?, 'poster', ?, ?, 'image/png', ?, 'previa', ?, ?)").run(`poster-${rec}`, rec, `${rec}.png`, png(120, 180, cor), agora, agora);
  s.db
    .prepare("INSERT INTO producoes (id, claquete, etapa, designers, card_id, entrada_em, arquivada, criada_em, atualizada_em) VALUES ('prod-trem', 'FILME O ULTIMO TREM', 'produzindo', ?, 'cardFicTrem01', ?, 0, ?, ?)")
    .run(JSON.stringify(['Rita Campos']), agora, agora, agora);
  const navegador = await chromium.launch();
  try {
    await noComputador(navegador, s);
    await noTablet(navegador, s);
    await noCelular(navegador, s);
    console.log('ok: o banco de filmes (#420), no computador, no tablet e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
