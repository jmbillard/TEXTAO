// Ponta a ponta do Roteiro sendo escrito em "Roteiros" (#189), rodado à parte do vitest: `PARTE=roteiros npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com os Cadastros sobre um Teable
// falso (a Marina é redatora pelo e-mail; o Davi, designer, não tem cadastro; a Bia é da coordenação; a Lia, a
// administradora). Nomes e e-mails fictícios.
//
// No computador (claro): a Marina entra no Redator, que é "Roteiros" — o título, o Novo roteiro e a lupa na linha do
// título; sem a permissão de ver os de todos, a aba Meus só (sem a barra de abas, #231). O Novo roteiro abre a folha com o cursor no texto e o
// título no topo, sem claquete; ela digita o texto e o título, a bolinha verde diz "salvo" (nunca um ✓ verde) e, ao
// recarregar, está tudo lá. Na lista, o roteiro aparece em Meus (no Escrevendo), o filtro discreto dos escritos no
// PROMeiro o mantém, e a busca acha pelo título. Ela fecha o roteiro (só ela e convidados): o Davi não abre mais; reaberto, ele abre de novo.
//
// A Lia (administradora, #231): as duas abas, Meus e Todos; Meus conta só os dela, Todos traz os de todo mundo, com o
// "de quem" (que Meus não tem).
//
// O Davi (designer, escuro): o caminho "Roteiros" está na linha do logo da fila; sem os de todos, ele vê Meus (vazio) e
// abre o roteiro da Marina pelo link e vê que está só lendo (a faixa, o texto que não aceita digitar). O roteiro sendo escrito não está
// na fila dele. A Bia (coordenação) escreve no roteiro visível, sem a faixa.
//
// No celular (claro e escuro): a lista e a folha cabem, sem rolar para o lado.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e os vídeos do Novo roteiro (no computador, claro, e no celular,
// escuro).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=roteiros npm run e2e:escrita
const assert = require('node:assert/strict');
const { paresDaRodada } = require('../variantes.cjs');
const { mkdirSync, readdirSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, semUnha, semRolagemDeLado, contrasteNoPixel } = require('../coerencia.cjs');

const { novoRoteiroNaEscrita, subirEscrita, LIA, MARINA } = require('./comum.cjs');
let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=roteiros npm run e2e:escrita');
  process.exit(2);
}

const DAVI = 'davi.rocha@exemplo.com';
const BIA = 'bia.coord@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const TABELAS = {
  tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }],
  tblKeyRed: [],
  tblEdi: [{ id: 'recE1', fields: { editor: 'Caio Brandão' } }],
  tblKeyEdi: [],
};
async function entrar(navegador, url, hash, email, opcoes = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  // a folha se salva pela sala ao vivo (#191), e o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê
  // o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
/** Nenhum item com faixa colorida na borda esquerda (a "unha"). */
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });

async function oDaMarina(navegador, url) {
  const video = CAPTURAS ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 1280, height: 800 } } } : {};
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light', ...video });
  await p.waitForSelector('.roteiros-escritos');
  assert.equal((await p.locator('.meus-roteiros h1').innerText()).trim(), 'Roteiros');
  // a redatora não vê os de todos: só os dela, sem a barra de abas (#231)
  assert.equal(await p.locator('.abas-roteiros').count(), 0, 'sem a aba Todos, nenhuma barra de abas');
  assert.ok(await p.locator('.caminhos-do-topo a.topo-roteiros[aria-current="page"]').count(), 'no Redator, "Roteiros" é o caminho da tela');
  await capturar(p, '01-roteiros-vazio-claro');

  // o Novo roteiro: a folha com o cursor no texto, o título no topo, sem claquete
  await p.click('.novo-roteiro');
  await novoRoteiroNaEscrita(p);
  await p.waitForSelector('.folha-escrita');
  assert.match(p.url(), /#\/roteiros\/[\w-]+$/);
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  // na folha, só a barra fina do preenchimento da claquete (a claquete mora na lateral)
  assert.equal(await p.locator('.folha-escrita .claquete, .folha-escrita [class*="claquete"]:not([class^="progresso-da-claquete"])').count(), 0, 'sem claquete');
  assert.equal(await p.locator('.folha-escrita .progresso-da-claquete').count(), 1, 'a barra do preenchimento da claquete');
  // #625: pelo teclado, o progresso leva o contorno de foco da base (2 px)
  const progresso = p.locator('button.progresso-da-claquete');
  await p.keyboard.press('Shift');
  await progresso.focus();
  assert.deepEqual(await progresso.evaluate((x) => [getComputedStyle(x).outlineStyle, getComputedStyle(x).outlineWidth]), ['solid', '2px'], 'o foco à vista no progresso');
  // o cursor volta ao texto, para a digitação abaixo
  await p.locator('.folha-escrita .texto-escrita').focus();
  assert.equal(await p.locator('.folha-escrita-titulo').getAttribute('placeholder'), 'Claquete (ex.: NOVELA 11/4)');
  await p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 12 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa.', { delay: 8 });
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('Desafio da Brasa, a final', { delay: 15 });
  await salvou(p);
  assert.equal((await p.locator('.escrita-salvo').innerText()).trim(), 'salvo');
  // a bolinha troca de cor numa transição (0.3s): a cor é a do fim dela
  await p.waitForTimeout(450);
  const cor = await p.locator('.escrita-salvo .bolinha-estado').evaluate((e) => getComputedStyle(e).backgroundColor);
  const verde = await p.evaluate(() => {
    const i = document.createElement('i');
    i.style.color = 'var(--ok)';
    document.body.append(i);
    const c = getComputedStyle(i).color;
    i.remove();
    return c;
  });
  assert.equal(cor, verde, 'a marca de salvo é a bolinha verde (--ok), desde o #345');
  await semCheckVerde(p, 'a folha');
  await semUnha(p, 'a folha', '.folha-escrita *, .roteiros-escritos *, .escrita-so-lendo, .folha-escrita');
  await capturar(p, '02-folha-claro');
  const id = /#\/roteiros\/([\w-]+)$/.exec(p.url())[1];

  // recarregar: o texto e o título voltam
  await p.reload();
  await p.waitForSelector('.folha-escrita .texto-escrita p');
  assert.equal(await p.locator('.folha-escrita-titulo').inputValue(), 'Desafio da Brasa, a final');
  const paragrafos = await p.locator('.texto-escrita p').allInnerTexts();
  assert.deepEqual(paragrafos, ['NESTE SÁBADO, A BRASA DECIDE.', 'Dona Zélia, de Pelotas: aqui ninguém leva carne crua pra casa.']);
  // #625: o nome do tipo na margem se lê, com o cursor no trecho e fora dele: sem opacidade em nenhum pai e 4,5:1 no pixel
  await p.locator('.texto-escrita p').nth(1).click();
  await p.waitForFunction(() => document.querySelectorAll('.tipo-na-margem')[1]?.classList.contains('no-cursor'));
  await p.mouse.move(0, 0);
  for (const [i, onde] of ['fora do cursor', 'no cursor'].entries()) {
    const visto = await contrasteNoPixel(p, p.locator('.tipo-na-margem').nth(i));
    assert.equal(visto.opacidade, 1, `o tipo na margem sem opacidade, ${onde}`);
    assert.ok(visto.contraste >= 4.5, `o tipo na margem a ${visto.contraste.toFixed(2)}:1, ${onde}`);
  }

  // de volta à lista: em Meus (no Escrevendo); o filtro discreto dos escritos no PROMeiro o mantém; a busca acha pelo título
  await p.click('.escrita-voltar');
  await p.waitForSelector('.roteiros-escritos .ficha');
  assert.match(await p.locator('.roteiros-escritos .ficha').first().innerText(), /Desafio da Brasa, a final[\s\S]*Escrevendo/);
  await p.click('.filtro-escritos');
  assert.equal(await p.locator('.filtro-escritos').getAttribute('aria-pressed'), 'true');
  assert.match(await p.locator('.roteiros-escritos .ficha').first().innerText(), /Desafio da Brasa, a final/);
  await p.click('.filtro-escritos');
  // #626: sem artes e sem editor, o cartão não diz "0 artes" nem "edição: —"
  assert.doesNotMatch(await p.locator('.roteiros-escritos .ficha').first().innerText(), /0 artes|edição|—/);
  // #638: nem "sem atração", em nenhuma das três exibições
  for (const ex of ['quadro', 'estado', 'dia']) {
    await p.locator(`.exibir [data-exibir="${ex}"]`).click();
    await p.waitForSelector('.roteiros-escritos :is(.ficha, .cartao-meu, .linha-meu)');
    assert.doesNotMatch(await p.locator('.exibicao-dos-meus').innerText(), /sem atração/, `sem "sem atração" na exibição ${ex}`);
    if (ex !== 'quadro') continue;
    // #638 (B-F8): a 1024, o quadro rola de borda a borda da janela, e a ponta com mais colunas esmaece
    const antes = p.viewportSize();
    await p.setViewportSize({ width: 1024, height: 768 });
    await p.waitForFunction(() => document.querySelector('.quadro-rolar')?.hasAttribute('data-mais-depois'), null, { timeout: 5000 });
    const q = await p.evaluate(() => { const r = document.querySelector('.quadro-rolar').getBoundingClientRect(); return { esq: r.left, dir: r.right, l: innerWidth, mascara: getComputedStyle(document.querySelector('.quadro-rolar')).maskImage }; });
    assert.ok(q.esq <= 0.5 && Math.abs(q.dir - q.l) <= 0.5, `o quadro de borda a borda a 1024: ${q.esq}–${q.dir} de ${q.l}`);
    assert.match(q.mascara, /gradient/, 'a ponta com mais colunas esmaece');
    await p.setViewportSize(antes);
  }
  await p.keyboard.press('/');
  await p.keyboard.type('brasa final');
  await p.waitForFunction(() => document.querySelectorAll('.roteiros-escritos .ficha').length === 1);
  await p.keyboard.type(' xyz');
  await p.waitForSelector('.nada-na-busca');
  // #626: no quadro, a busca sem resultado deixa só a frase, sem as colunas "nenhum"
  await p.locator('.exibir [data-exibir="quadro"]').click();
  await p.waitForFunction(() => !document.querySelector('.coluna-meus') && document.querySelector('.nada-na-busca'));
  await p.keyboard.press('/');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.coluna-meus');
  await p.locator('.exibir [data-exibir="dia"]').click();
  await p.waitForSelector('.roteiros-escritos .ficha');
  await capturar(p, '03-meus-claro');
  await semCheckVerde(p, 'a lista');
  await semUnha(p, 'a lista', '.folha-escrita *, .roteiros-escritos *, .escrita-so-lendo, .folha-escrita');
  assert.deepEqual(erros, []);

  // o vídeo do Novo roteiro
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho) renameSync(caminho, join(CAPTURAS, 'novo-roteiro-computador-claro.webm'));
  return id;
}

async function fecharEReabrir(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await p.waitForSelector('.folha-escrita');
  await p.click('.escrita-visibilidade .visibilidade');
  await p.waitForSelector('.painel-compartilhar');
  assert.match(await p.locator('.painel-compartilhar').innerText(), /Fechado[\s\S]*Visível para a equipe/);
  await capturar(p, '04-quem-ve-claro');
  await p.click('.painel-compartilhar .modo:has-text("Fechado")');
  await salvou(p);
  assert.match(await p.locator('.escrita-visibilidade').innerText(), /Fechado/);
  await semCheckVerde(p, 'o painel de quem vê');

  const davi = await entrar(navegador, url, `#/roteiros/${id}`, DAVI, { viewport: { width: 1280, height: 800 } });
  await davi.p.waitForSelector('.lq[data-caso="sem-permissao"]');
  assert.equal(await davi.p.locator('.folha-escrita').count(), 0, 'fechado, o designer não abre');
  await davi.ctx.close();

  await p.click('.painel-compartilhar .modo:has-text("Visível para a equipe")');
  await salvou(p);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function oDoDavi(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, '#/designer', DAVI, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await p.waitForSelector('.caminhos-do-topo a.topo-roteiros');
  // o roteiro sendo escrito não está na fila
  await p.waitForTimeout(600);
  assert.ok(!(await p.locator('main').innerText()).includes('Desafio da Brasa'), 'o sendo escrito fora da fila');
  await p.click('.caminhos-do-topo a.topo-roteiros');
  // o designer lê os roteiros de todos: sem roteiro seu, entra direto na aba Todos, depois de a lista carregar (#583)
  await p.waitForSelector('.abas-roteiros .aba-todos[aria-selected="true"]');
  await p.waitForSelector('.meus-roteiros[aria-busy="false"]');
  assert.match(p.url(), /#\/roteiros$/);
  assert.equal(await p.locator('.meus-vazio').count(), 0, 'o designer não cai na Meus vazia');
  assert.match(await p.locator('.abas-roteiros .aba-meus').getAttribute('aria-label'), /^Meus 0$/);
  // e só lê: não começa roteiro
  assert.equal(await p.locator('.novo-roteiro').count(), 0, 'o designer não começa roteiro');
  await capturar(p, '05-roteiros-designer-escuro');
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.escrita-so-lendo');
  assert.match(await p.locator('.escrita-so-lendo').innerText(), /só lendo[\s\S]*Marina Teles/);
  assert.equal(await p.locator('.texto-escrita').getAttribute('contenteditable'), 'false');
  await p.click('.texto-escrita');
  await p.keyboard.type('POR CIMA');
  assert.ok(!(await p.locator('.texto-escrita').innerText()).includes('POR CIMA'), 'o texto não aceita digitar');
  await semCheckVerde(p, 'só lendo');
  await semUnha(p, 'só lendo', '.folha-escrita *, .roteiros-escritos *, .escrita-so-lendo, .folha-escrita');
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, '06-so-lendo-escuro');
  assert.equal(p.url().endsWith(`#/roteiros/${id}`), true);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function asAbasDaLia(navegador, url) {
  // um roteiro da Lia: Meus conta só ele; Todos traz também o da Marina, com o "de quem"
  const r = await fetch(`${url.replace(/\/$/, '')}/api/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'da-lia-1', titulo: 'Recado da administração' }) });
  assert.equal(r.status, 201);
  // o computador no claro e o celular no escuro (no visual); na conferência, o celular também no claro
  for (const [tema, sufixo, opcoes] of [['light', 'claro', { viewport: { width: 1280, height: 800 } }], [...paresDaRodada().at(-1), devices['iPhone 13']]]) {
    const { ctx, p, erros } = await entrar(navegador, url, '#/roteiros', LIA, { ...opcoes, colorScheme: tema });
    await p.waitForSelector('.abas-roteiros [role="tab"]');
    const abas = () => p.locator('.abas-roteiros [role="tab"]').evaluateAll((as) => as.map((a) => ({ classe: a.className, ativa: a.getAttribute('aria-selected') === 'true', texto: a.textContent.trim(), dica: a.getAttribute('data-dica'), total: Number(a.querySelector('.prod-conta')?.textContent) })));
    const antes = await abas();
    assert.deepEqual(antes.map((a) => a.classe), ['aba-meus', 'aba-todos'], 'duas abas só: Meus e Todos');
    // a regra do ícone: a fechada só com o ícone e o número (o nome na dica); a ativa com o nome
    assert.deepEqual(antes.map((a) => [a.ativa, a.texto.replace(/\d+/g, '').trim(), a.dica]), [[true, 'Meus', null], [false, '', 'Todos']]);
    await p.waitForSelector('.roteiros-escritos .ficha');
    assert.equal(antes[0].total, 1, 'Meus conta só os da pessoa');
    assert.deepEqual(await p.locator('.roteiros-escritos .ficha .ficha-claquete b').allInnerTexts(), ['Recado da administração']);
    assert.equal(await p.locator('.de-quem').count(), 0, 'Meus sem o "de quem"');
    if (opcoes.isMobile) {
      // #626: no celular, o filtro dos escritos na mesma linha das abas
      const meio = (s) => p.locator(s).first().evaluate((e) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2);
      assert.ok(Math.abs((await meio('.abas-roteiros .aba-meus')) - (await meio('.filtro-escritos'))) < 8, 'o filtro na linha das abas');
    }
    await semRolagemDeLado(p, `as abas (${sufixo})`);
    await capturar(p, `11-abas-meus-${sufixo}`);
    await p.click('.abas-roteiros .aba-todos');
    await p.waitForSelector('.de-quem');
    await p.waitForFunction(() => [...document.querySelectorAll('.roteiros-escritos .ficha .ficha-claquete b')].some((b) => b.textContent.includes('Desafio da Brasa')));
    const depois = await abas();
    assert.ok(depois[1].ativa && depois[1].total >= 2, `Todos traz os de todo mundo (${depois[1].total})`);
    assert.equal(depois[0].total, 1, 'Meus continua contando só os dela');
    await semCheckVerde(p, `as abas (${sufixo})`);
    await semRolagemDeLado(p, `Todos (${sufixo})`);
    await capturar(p, `12-abas-todos-${sufixo}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

async function aDaBia(navegador, url, id) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, BIA, { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await p.waitForSelector('.folha-escrita');
  assert.equal(await p.locator('.escrita-so-lendo:not(.linha-dos-palpites)').count(), 0, 'a coordenação escreve');
  await p.click('.texto-escrita p >> nth=-1');
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  await p.keyboard.type('TRILHA: sobe a batida.');
  await salvou(p);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #588: na folha, o clique em Roteiros, no topo, leva à lista e muda o endereço; na lista, clicar nele de novo não recarrega.
    A lista é a do papel (#587, a barra do papel): o redator vai ao Redator, a coordenação da edição ao Editor. */
async function oTopoDaFolha(navegador, url, id, email, onde, lista) {
  const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, email, { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await p.waitForSelector('.folha-escrita .texto-escrita p');
  const caminho = p.locator('.barra-topo a.topo-roteiros');
  await caminho.click();
  await p.waitForFunction((h) => location.hash === h, lista);
  await p.waitForSelector('.meus-roteiros');
  assert.ok(!p.url().includes(`/roteiros/${id}`), `${onde}: o endereço saiu da folha (${p.url()})`);
  assert.equal(await p.locator('.folha-escrita').count(), 0, `${onde}: a folha fechou`);
  const antes = await p.evaluate(() => (window.__marca = 1));
  await caminho.click();
  assert.equal(await p.evaluate(() => window.__marca), antes, `${onde}: clicar no caminho da tela atual não recarrega`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function noCelular(navegador, url, id) {
  for (const [tema, sufixo] of paresDaRodada()) {
    const video = CAPTURAS && tema === 'dark' ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: { width: 390, height: 844 } } } : {};
    const { ctx, p, erros } = await entrar(navegador, url, '#/redator', MARINA, { ...devices['iPhone 13'], colorScheme: tema, ...video });
    await p.waitForSelector('.roteiros-escritos .ficha');
    await semRolagemDeLado(p, `a lista no celular (${sufixo})`);
    // #639: o título na mesma altura que nas outras telas (o Hoje de referência)
    const alturaDoTitulo = () => p.locator('h1:visible').first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
    const nosRoteiros = await alturaDoTitulo();
    await p.goto(`${url}#/`);
    await p.waitForSelector('.hoje-arranjo');
    await p.waitForTimeout(600);
    const noHoje = await alturaDoTitulo();
    assert.ok(Math.abs(nosRoteiros - noHoje) <= 1, `o título dos Roteiros na altura do Hoje (${nosRoteiros} e ${noHoje}, ${sufixo})`);
    await p.goto(`${url}#/redator`);
    await p.waitForSelector('.roteiros-escritos .ficha');
    // #626: a exibição ao lado do título; no quadro, as colunas na largura toda, o número afastado do nome
    const meio = (s) => p.locator(s).first().evaluate((e) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2);
    assert.ok(Math.abs((await meio('.fila-titulo :is(h1, h2)')) - (await meio('.fila-topo .exibir'))) < 8, `a exibição na linha do título (${sufixo})`);
    // #638: o subtítulo em até duas linhas; o filtro dos escritos divide a linha com outro controle
    const sub = await p.locator('.fila-conta').first().evaluate((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return new Set([...r.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top))).size;
    });
    assert.ok(sub <= 2, `o subtítulo em até duas linhas (${sub}, ${sufixo})`);
    const naLinha = await p.locator('.filtro-escritos').evaluate((f) => {
      const r = f.getBoundingClientRect();
      const meioF = r.top + r.height / 2;
      return [...document.querySelectorAll('.meus-roteiros button, .meus-roteiros [role="tab"]')].filter((b) => b !== f && b.offsetParent && !f.contains(b) && Math.abs(b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2 - meioF) < 8).length;
    });
    assert.ok(naLinha > 0, `o filtro dos escritos não fica sozinho numa linha (${sufixo})`);
    // #638: a faixa dos estados não encosta no título do primeiro grupo, e não há frase explicando a tela
    await p.locator('.exibir [data-exibir="estado"]').click();
    await p.waitForSelector('.grupo-estado');
    const vao = await p.evaluate(() => document.querySelector('.grupo-estado h3').getBoundingClientRect().top - document.querySelector('.faixa-ciclo').getBoundingClientRect().bottom);
    assert.ok(vao >= 12, `a faixa afastada do título do grupo (${vao}px, ${sufixo})`);
    assert.equal(await p.getByText('O ciclo de um roteiro').count(), 0, 'sem a frase que explica a tela');
    await p.locator('.exibir [data-exibir="quadro"]').click();
    await p.waitForSelector('.coluna-meus');
    const colunas = await p.locator('.coluna-meus').evaluateAll((cs) =>
      cs.map((c) => {
        const h = c.querySelector('h4');
        const n = h.querySelector('span').getBoundingClientRect();
        const r = document.createRange();
        r.selectNodeContents(h.firstChild);
        return { largura: Math.round(c.getBoundingClientRect().width), folga: n.left - r.getBoundingClientRect().right };
      }),
    );
    assert.equal(new Set(colunas.map((c) => c.largura)).size, 1, `as colunas na mesma largura (${sufixo})`);
    assert.ok(colunas.every((c) => c.folga >= 8), `o número afastado do nome da coluna (${sufixo})`);
    await p.locator('.exibir [data-exibir="dia"]').click();
    await p.waitForSelector('.roteiros-escritos .ficha');
    await capturar(p, `07-roteiros-celular-${sufixo}`);
    if (tema === paresDaRodada().at(-1)[0]) {
      // o Novo roteiro no celular (na última volta: no escuro no visual, no claro na conferência): a folha com o cursor, salva sozinha
      await p.click('.novo-roteiro');
      await novoRoteiroNaEscrita(p);
      await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
      await p.keyboard.type('LOC: a brasa no celular.', { delay: 20 });
      await salvou(p);
      await semRolagemDeLado(p, 'o Novo roteiro no celular');
      await capturar(p, '07b-novo-roteiro-celular-escuro');
      // o voltar do navegador leva à etapa da claquete do roteiro (a Rodada 8, 19/12); o voltar dela, à lista
      await p.goBack();
      await p.locator('.etapa-voltar').click();
      await p.waitForSelector('.roteiros-escritos .ficha');
    }
    await p.goto(`${url}#/roteiros/${id}`);
    await p.waitForSelector('.folha-escrita .texto-escrita p');
    await semRolagemDeLado(p, `a folha no celular (${sufixo})`);
    await semCheckVerde(p, `a folha no celular (${sufixo})`);
    await capturar(p, `08-folha-celular-${sufixo}`);
    assert.deepEqual(erros, []);
    const caminho = await p.video()?.path();
    await ctx.close();
    if (caminho) renameSync(caminho, join(CAPTURAS, 'novo-roteiro-celular-escuro.webm'));
  }
}

async function noComputadorEscuro(navegador, url, id) {
  // o link da revisão de um roteiro sendo escrito leva à folha de escrita, sem ficar no histórico
  const { ctx, p } = await entrar(navegador, url, `#/r/${id}`, MARINA, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await p.waitForSelector('.folha-escrita .texto-escrita p');
  assert.ok(p.url().endsWith(`#/roteiros/${id}`), 'da revisão para a folha de escrita');
  assert.equal(await p.locator('.cadeado-do-texto').count(), 0, 'sem o cadeado da revisão');
  await semCheckVerde(p, 'a folha no escuro');
  await capturar(p, '09-folha-escuro');
  await p.goto(`${url}#/redator`);
  await p.waitForSelector('.roteiros-escritos .ficha');
  await capturar(p, '10-roteiros-meus-escuro');
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    const r = await fetch(`${s.api}/cadastros/coordenacao`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ email: BIA }) });
    assert.equal(r.status, 200);
    // o tour da revisão já visto: o convite não cobre a fila
    for (const email of [LIA, MARINA, DAVI, BIA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    const id = await oDaMarina(navegador, s.url);
    console.log('✔ o Novo roteiro abre a folha com o cursor, salva sozinho (bolinha verde) e volta ao recarregar; a lista com abas e busca');
    await fecharEReabrir(navegador, s.url, id);
    console.log('✔ fechado, o designer não abre; reaberto, abre');
    await oDoDavi(navegador, s.url, id);
    console.log('✔ o designer vê "Roteiros" no topo, só lê, e o sendo escrito não está na fila');
    await asAbasDaLia(navegador, s.url);
    console.log('✔ as duas abas: Meus só com os da pessoa, Todos com os de todo mundo e o "de quem"');
    await aDaBia(navegador, s.url, id);
    console.log('✔ a coordenação escreve no roteiro visível');
    await oTopoDaFolha(navegador, s.url, id, MARINA, 'o redator', '#/redator');
    await oTopoDaFolha(navegador, s.url, id, BIA, 'a coordenação', '#/editor');
    console.log('✔ na folha, o clique em Roteiros, no topo, leva à lista');
    await noCelular(navegador, s.url, id);
    console.log('✔ no celular, claro e escuro, sem rolar para o lado');
    await noComputadorEscuro(navegador, s.url, id);
    console.log('✔ no escuro, no computador; o link da revisão leva à folha de escrita');
    if (CAPTURAS) for (const f of readdirSync(join(CAPTURAS, 'video'), { withFileTypes: true }).filter((f) => f.isFile())) console.log(`vídeo: ${f.name}`);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
