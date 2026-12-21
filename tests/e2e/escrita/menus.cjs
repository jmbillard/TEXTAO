// Os dois menus da folha com a mesma cara (#460), rodado à parte do vitest: `PARTE=menus npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede); a Marina é redatora. Textos
// fictícios.
//
// No computador: o clique direito na folha abre o menu do PROMeiro (não o do navegador). De cima para baixo: Recortar,
// Copiar, Colar e Colar sem formatação; o grupo "Marcar o selecionado" (ou "No texto"); o tipo do trecho, um tipo por
// linha, com a linha que diz o que ele faz; e Selecionar tudo. Sem seleção, Recortar e Copiar ficam apagados, e o
// Comentar comenta o trecho do cursor (P32).
// O tipo escolhido no menu vale para todos os trechos que a seleção toca. O menu do "/" é a mesma peça: a mesma caixa,
// a mesma linha (o ladrilho do ícone, o nome e o atalho na ponta) e os títulos de grupo, com a busca no topo e a dica no
// pé. Sem lugar embaixo do cursor, o do "/" abre para cima. Claro e escuro, sem "unha" e sem ✓ verde.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2) a 1440 e a 390 px.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=menus npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde, semUnha } = require('../coerencia.cjs');
const { novoRoteiroNaEscrita, subirEscrita, LIA, MARINA } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=menus npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const TABELAS = {
  tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }],
  tblKeyRed: [],
  tblEdi: [],
  tblKeyEdi: [],
};
const devagar = { delay: 8 };

async function entrar(navegador, url, hash, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, deviceScaleFactor: CAPTURAS ? 2 : 1, ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const tipos = (p) => p.locator('.texto-escrita > p').evaluateAll((ps) => ps.map((x) => `${x.dataset.tipo}${x.dataset.confirmado === 'true' ? '' : '?'}`));

/** A cara de um menu: a caixa e cada linha (o que vem dentro dela e a medida), para comparar os dois menus. */
const caraDoMenu = (p, seletor) =>
  p.locator(seletor).evaluate((m) => {
    const cx = getComputedStyle(m);
    // a primeira linha solta: o tipo do trecho, no topo (P34), vem em ladrilhos, sem o ícone na caixa
    const linha = m.querySelector('.menu-rola > .menu-item');
    const cl = getComputedStyle(linha);
    const ico = getComputedStyle(linha.querySelector('.menu-ico'));
    return {
      caixa: { fundo: cx.backgroundColor, raio: cx.borderRadius, sombra: cx.boxShadow, padding: cx.padding },
      partes: [...linha.children].map((c) => c.className.split(' ')[0]),
      linha: { fonte: cl.font, padding: cl.padding, raio: cl.borderRadius, gap: cl.gap },
      ladrilho: { largura: ico.width, altura: ico.height, raio: ico.borderRadius },
      titulo: getComputedStyle(m.querySelector('.menu-titulo')).font,
      fio: !!m.querySelector('.menu-sep'),
    };
  });
const nomesDoMenu = (p) =>
  p.locator('.menu-da-folha').evaluate((m) =>
    [...m.querySelectorAll('.menu-titulo, .menu-sep, .menu-item')].map((e) => (e.classList.contains('menu-sep') ? '—' : e.classList.contains('menu-titulo') ? `# ${e.textContent}` : e.querySelector('.menu-texto').textContent.replace(/\s?\?$/, ''))),
  );

/** O cursor no fim do texto, pelo editor: o Playwright digita mais depressa do que o navegador avisa a seleção nova
    (o `selectionchange`), e o Enter logo depois de um clique ou do End partiria o trecho no lugar de antes. */
async function cursorNoFim(p) {
  await p.evaluate(() => document.querySelector('.texto-escrita').editor.commands.focus('end'));
  await p.waitForFunction(() => {
    const { selection, doc } = document.querySelector('.texto-escrita').editor.state;
    return selection.empty && selection.to === doc.content.size - 1;
  });
}

/** O clique direito no meio de um trecho (o n-ésimo), longe da seleção. */
async function cliqueDireito(p, n) {
  const caixa = await p.locator('.texto-escrita > p').nth(n).boundingBox();
  await p.mouse.click(caixa.x + 30, caixa.y + caixa.height / 2, { button: 'right' });
  await p.waitForSelector('.menu-da-folha');
  await p.waitForTimeout(200);
}

async function noComputador(navegador, url) {
  const { ctx, p, erros } = await entrar(navegador, url, '#/redator', { viewport: { width: 1440, height: 900 }, colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'] });
  await p.waitForSelector('.roteiros-escritos');
  await p.click('.novo-roteiro');
  await novoRoteiroNaEscrita(p);
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  const id = /#\/roteiros\/([\w-]+)$/.exec(p.url())[1];
  await p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', devagar);
  await p.keyboard.press('Enter');
  await p.keyboard.type('Dona Zélia, de Pelotas: aqui ninguém leva carne crua.', devagar);
  await p.keyboard.press('Enter');
  await p.keyboard.type('Plano aberto da cozinha, o fogo aceso.', devagar);

  // sem seleção: o clique direito põe o cursor ali e abre o menu com "No texto"; Recortar e Copiar apagados, e o Comentar
  // comenta o trecho do cursor (P32, teste de uso)
  await cliqueDireito(p, 0);
  assert.equal(await p.locator('.menu-da-folha').getAttribute('role'), 'menu');
  assert.deepEqual(await nomesDoMenu(p), [
    // P34 (teste de uso): o tipo do trecho no topo; "Marcar como arte" não repete o "Arte" do tipo; P12: subir e descer
    '# Tipo do trecho', 'Locução', 'Arte', 'Sonora', 'Edição', 'Trilha', 'Locutor', 'Produção', 'Locação', 'Design', 'Sem tipo',
    '—', 'Recortar', 'Copiar', 'Colar', 'Colar sem formatação', '—', '# No texto', 'Marcar como arte', 'Comentar', 'Timecode', 'Arquivo na rede',
    '—', 'Subir o trecho', 'Descer o trecho', '—', 'Selecionar tudo',
  ]);
  // o tipo do trecho em duas colunas, com o nome curto (a variante B); os atalhos na letra do texto, não na mono
  const tiposNaGrade = await p.locator('.menu-da-folha .menu-grade').evaluate((g) => ({ colunas: getComputedStyle(g).gridTemplateColumns.split(' ').length, itens: g.children.length }));
  assert.deepEqual(tiposNaGrade, { colunas: 2, itens: 10 });
  const letraDoAtalho = await p.locator('.menu-da-folha kbd.menu-atalho').first().evaluate((k) => getComputedStyle(k).fontFamily);
  assert.doesNotMatch(letraDoAtalho, /mono/i, `o atalho na letra do texto: ${letraDoAtalho}`);
  const apagados = await p.locator('.menu-da-folha .menu-item:disabled .menu-texto').allInnerTexts();
  assert.deepEqual(apagados, ['Recortar', 'Copiar']);
  assert.equal(await p.locator('.menu-da-folha .menu-item:has-text("Comentar")').getAttribute('data-dica'), 'A conversa no trecho todo; não vai no Enviar');
  assert.equal(await p.locator('.menu-da-folha .menu-item:disabled').first().getAttribute('data-dica'), 'Selecione o texto antes');
  // o tipo do trecho do cursor vem marcado (o palpite com o "?"), e a linha de baixo diz o que ele faz
  assert.equal(await p.locator('.menu-da-folha [aria-checked="true"]').getAttribute('data-escolha-tipo'), 'locucao');
  assert.match(await p.locator('.menu-da-folha .menu-explica').innerText(), /^Locução \(palpite\): caixa alta/);
  await p.locator('.menu-da-folha [data-escolha-tipo="sonora"]').hover();
  assert.match(await p.locator('.menu-da-folha .menu-explica').innerText(), /^Sonora: /);
  // o menu fica inteiro na janela e rola por dentro
  const caixa = await p.locator('.menu-da-folha').boundingBox();
  assert.ok(caixa.y >= 0 && caixa.y + caixa.height <= 900, `o menu na janela: ${JSON.stringify(caixa)}`);
  await semUnha(p, 'o menu da folha');
  await semCheckVerde(p, 'o menu da folha');
  // as setas andam pelos itens; o Esc fecha e devolve o foco ao texto
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement?.closest('.menu-da-folha') !== null), true);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.menu-da-folha', { state: 'detached' });
  assert.equal(await p.evaluate(() => document.activeElement?.closest('.texto-escrita') !== null), true, 'o Esc devolve o foco ao texto');

  // com seleção em dois trechos: "Marcar o selecionado", "Tipo dos 2 trechos", e o tipo vale para os dois
  const dois = await p.locator('.texto-escrita > p').nth(1).boundingBox();
  const um = await p.locator('.texto-escrita > p').nth(0).boundingBox();
  await p.mouse.move(um.x + 60, um.y + um.height / 2);
  await p.mouse.down();
  await p.mouse.move(dois.x + 120, dois.y + dois.height / 2, { steps: 6 });
  await p.mouse.up();
  await p.mouse.click(dois.x + 40, dois.y + dois.height / 2, { button: 'right' });
  await p.waitForSelector('.menu-da-folha');
  const nomes = await nomesDoMenu(p);
  assert.ok(nomes.includes('# Marcar o selecionado') && nomes.includes('# Tipo dos 2 trechos'), JSON.stringify(nomes));
  assert.equal(await p.locator('.menu-da-folha .menu-item:disabled').count(), 0, 'com seleção, nada apagado');
  await capturar(p, '01-menu-da-folha-1440-claro');
  const cara = await caraDoMenu(p, '.menu-da-folha');
  await p.locator('.menu-da-folha [data-escolha-tipo="sonora"]').click();
  await p.waitForSelector('.menu-da-folha', { state: 'detached' });
  assert.deepEqual((await tipos(p)).slice(0, 2), ['sonora', 'sonora'], 'o tipo do menu vale para os dois trechos');

  // o menu do "/": a mesma peça, com a busca no topo e a dica no pé
  await cursorNoFim(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/');
  await p.waitForSelector('.menu-da-barra');
  assert.equal(await p.locator('.menu-da-barra').getAttribute('role'), 'listbox');
  assert.match(await p.locator('.menu-da-barra .menu-busca').innerText(), /digite para filtrar/);
  assert.deepEqual(await p.locator('.menu-da-barra .menu-titulo').allInnerTexts(), ['Tipo do trecho', 'No texto']);
  assert.match(await p.locator('.menu-da-barra .menu-pe').innerText(), /↑↓ · Enter · Esc/);
  const caraDaBarra = await caraDoMenu(p, '.menu-da-barra');
  assert.deepEqual(caraDaBarra, cara, 'os dois menus com a mesma cara');
  await capturar(p, '02-menu-da-barra-1440-claro');
  await p.keyboard.type('so', devagar);
  assert.equal(await p.locator('.menu-da-barra .menu-titulo').count(), 0, 'filtrando, sem os títulos dos grupos');
  assert.match(await p.locator('.menu-da-barra .menu-busca').innerText(), /\/so\s+1 de 12/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.menu-da-barra', { state: 'detached' });
  assert.deepEqual(erros, []);
  await ctx.close();
  return id;
}

/** No escuro e no celular: os mesmos menus, para as capturas e para a regra (sem unha, sem ✓ verde). */
async function nasOutrasTelas(navegador, url, id) {
  for (const [nome, opcoes] of [
    ['1440-escuro', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }],
    ['390-claro', { ...devices['iPhone 13'], colorScheme: 'light' }],
    ['390-escuro', { ...devices['iPhone 13'], colorScheme: 'dark' }],
  ]) {
    const { ctx, p, erros } = await entrar(navegador, url, `#/roteiros/${id}`, opcoes);
    await p.waitForSelector('.folha-escrita .texto-escrita p');
    const celular = nome.startsWith('390');
    if (celular) {
      // no celular: a seleção troca a barra do polegar pela barra da seleção, e o "mais" abre o mesmo menu
      await p.locator('.texto-escrita > p').nth(0).tap();
      await p.evaluate(() => {
        const andar = document.createTreeWalker(document.querySelector('.texto-escrita'), NodeFilter.SHOW_TEXT);
        let texto = andar.nextNode();
        while (texto && !texto.data.includes('A BRASA DECIDE')) texto = andar.nextNode();
        const r = document.createRange();
        r.setStart(texto, texto.data.indexOf('A BRASA'));
        r.setEnd(texto, texto.data.indexOf('A BRASA') + 'A BRASA DECIDE'.length);
        getSelection().removeAllRanges();
        getSelection().addRange(r);
      });
      await p.waitForSelector('.barra-da-selecao');
      await capturar(p, `03-barra-da-selecao-${nome}`);
      await p.tap('.barra-da-selecao .polegar-mais');
    } else {
      await p.locator('.texto-escrita > p').nth(0).click({ clickCount: 3 });
      await cliqueDireito(p, 0);
    }
    await p.waitForSelector('.menu-da-folha');
    await p.waitForTimeout(250);
    const caixaDoMenu = await p.locator('.menu-da-folha').boundingBox();
    const largura = await p.evaluate(() => innerWidth);
    assert.ok(caixaDoMenu.x >= 0 && caixaDoMenu.x + caixaDoMenu.width <= largura, `o menu inteiro na largura da janela (${nome}): ${JSON.stringify({ caixaDoMenu, largura })}`);
    if (celular) {
      // no celular, a folha de baixo: de lado a lado, acima da barra, com os quatro botões grandes numa linha só
      assert.equal(await p.locator('.menu-da-folha').evaluate((m) => m.classList.contains('folha-de-baixo')), true, 'no celular, a folha de baixo');
      assert.ok(Math.abs(caixaDoMenu.x - 12) <= 1 && Math.abs(caixaDoMenu.x + caixaDoMenu.width - (largura - 12)) <= 1, `de lado a lado: ${JSON.stringify(caixaDoMenu)}`);
      const barra = await p.locator('.barra-do-polegar').boundingBox();
      assert.ok(caixaDoMenu.y + caixaDoMenu.height <= barra.y, `acima da barra: ${JSON.stringify({ caixaDoMenu, barra })}`);
      const botoes = await p.locator('.menu-da-folha .menu-basico .menu-item').evaluateAll((bs) => bs.map((b) => ({ nome: b.querySelector('.menu-texto').textContent, y: Math.round(b.getBoundingClientRect().top), h: b.getBoundingClientRect().height })));
      assert.deepEqual(botoes.map((b) => b.nome), ['Recortar', 'Copiar', 'Colar', 'Colar sem formatação']);
      assert.equal(new Set(botoes.map((b) => b.y)).size, 1, `os quatro numa linha: ${JSON.stringify(botoes)}`);
      assert.ok(botoes.every((b) => b.h >= 56), `botões grandes: ${JSON.stringify(botoes)}`);
      assert.equal(await p.locator('.menu-da-folha .menu-atalho').evaluateAll((ks) => ks.filter((k) => k.getBoundingClientRect().width > 0).length), 0, 'sem os atalhos de teclado');
    }
    await semUnha(p, `o menu da folha (${nome})`);
    await semCheckVerde(p, `o menu da folha (${nome})`);
    await capturar(p, `01-menu-da-folha-${nome}`);
    if (celular) {
      // sem a permissão de ler a área de transferência: o Colar do menu usa o que foi copiado no app
      await p.tap('.menu-da-folha .menu-basico [role="menuitem"]:has-text("Copiar")');
      await p.waitForSelector('.menu-da-folha', { state: 'detached' });
      await cursorNoFim(p);
      // o menu da folha no cursor, como o segurar no fim do texto (o clique direito põe o cursor onde ele foi)
      await p.evaluate(() => {
        const ultimo = document.querySelector('.texto-escrita > p:last-child');
        const r = document.createRange();
        r.selectNodeContents(ultimo);
        r.collapse(false);
        const b = r.getBoundingClientRect();
        ultimo.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.right, clientY: b.top + b.height / 2 }));
      });
      await p.waitForSelector('.menu-da-folha');
      await p.tap('.menu-da-folha .menu-basico [role="menuitem"]:has-text("Colar sem formatação")');
      await p.waitForFunction(() => document.querySelector('.texto-escrita > p:last-child')?.textContent.endsWith('A BRASA DECIDE'));
      await p.keyboard.press(`${process.platform === 'darwin' ? 'Meta' : 'Control'}+z`);
    } else {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.menu-da-folha', { state: 'detached' });
    }
    // o "/" no fim do texto: sem lugar embaixo, abre para cima do cursor
    await cursorNoFim(p);
    await p.keyboard.press('Enter');
    await p.keyboard.type('/');
    await p.waitForSelector('.menu-da-barra');
    await p.waitForTimeout(250);
    const menu = await p.locator('.menu-da-barra').boundingBox();
    const pe = await p.evaluate(() => Math.min(innerHeight, ...[...document.querySelectorAll('.rodape-da-escrita, .barra-do-polegar')].map((e) => e.getBoundingClientRect().top).filter((t) => t > 0)));
    assert.ok(menu.y >= 0 && menu.y + menu.height <= pe + 1, `o menu do "/" não some atrás do pé (${nome}): ${JSON.stringify({ menu, pe })}`);
    await capturar(p, `02-menu-da-barra-${nome}`);
    await p.keyboard.press('Escape');
    await p.keyboard.press('Backspace');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const navegador = await chromium.launch();
  try {
    for (const email of [LIA, MARINA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
    const id = await noComputador(navegador, s.url);
    console.log('✔ o clique direito abre o menu da folha (o tipo vale para a seleção), e o do "/" tem a mesma cara');
    await nasOutrasTelas(navegador, s.url, id);
    console.log('✔ no escuro e no celular (a barra da seleção e o "mais"); o "/" sem lugar embaixo abre para cima');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
