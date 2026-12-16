// Ponta a ponta da Decupagem ao lado da folha (a C do protótipo do editor, #460), na folha de escrita e na tela do
// roteiro, rodado à parte do vitest: `PARTE=decupagem npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede) e abre roteiros fictícios com
// TCs de fala e de imagem. No computador (1440 e 1024), a folha e a lista ficam lado a lado: o divisor arrasta sem
// passar dos mínimos (a folha 440 px, a lista 300 px), anda pelas setas, Home e End, o aria diz a faixa de verdade e a
// posição volta depois de recarregar; o clique num TC leva ao trecho. Só vira TC o que tem forma de TC e está onde o TC
// vai (E2); o mesmo TC de materiais diferentes fica em duas linhas, com a origem (A3); o fim da lista fica acima do
// rodapé e do "?" (E1). Sem TC, a coluna fica lá e diz que não há TC; o primeiro TC e o apagar do último não mexem na
// folha, quadro a quadro (D3), e o TC entra numa vaga que abre (E4). Nas Colunas, a lista continua ao lado e a folha
// fica no mínimo dela (D4). O minimapa fica à esquerda da folha a partir de 1360 px, com ou sem TC (D5). Na tela do
// roteiro, a mesma lista ao lado, o mesmo divisor e a mesma posição guardada, sem a tabela das sonoras (D1, D6). No
// tablet em pé (820) e no celular (390), a lista abre na folha que sobe pelo "···". No claro e no escuro, sem unha,
// sem ✓ verde, sem rolagem de lado e sem barra de rolagem sobre canto arredondado.
//
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { movimentoDaVaga, rolagemNosCantos, semCheckVerde, semRolagemDeLado, semUnha, vagaSemSalto } = require('../coerencia.cjs');
const { LIA, MARINA, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=decupagem npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: ['Marina Teles'], editores: [], pauta: [] };
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const ID = 'decupagem-ao-lado-1';
const ID_DO_ROTEIRO = 'decupagem-ao-lado-r1';

const p = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
/** O roteiro fictício: a locução, as imagens com o TC e as sonoras com quem fala. */
const DOC = {
  type: 'doc',
  content: [
    p('locacao', 'Galpão da final'),
    p('locucao', 'NESTE SÁBADO, A BRASA DECIDE.'),
    p('edicao', '00:02 Fogo acendendo na churrasqueira'),
    p('sonora', '03:00 Dona Zélia: Aqui ninguém leva carne crua para casa.'),
    p('edicao', '04:39 Close na faca cortando a picanha'),
    p('locucao', 'OITO CHURRASQUEIROS. UM SÓ TÍTULO.'),
    p('edicao', '03:43 Plateia aplaudindo de pé'),
    p('sonora', '01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final, com a família toda torcendo.'),
    p('edicao', '06:28 Jurados provando o corte'),
    p('locucao', 'E A FINAL TEM JURADO NOVO NA BANCADA.'),
    p('edicao', '02:59 Bancada dos jurados'),
    p('sonora', '05:30 Jurado: O ponto da carne diz tudo.'),
    p('edicao', '07:12 Troféu em cima da mesa'),
    p('locucao', 'A GRANDE FINAL DO DESAFIO DA BRASA. SÁBADO, DEPOIS DO JORNAL.'),
    p('edicao', '08:05 Público cantando junto com a banda'),
    p('edicao', 'de novo, 02:59 Bancada dos jurados no fim'),
    // E2: o número no começo da locução e da arte não é TC; a linha do bloco é um TC só, com a saída
    p('locucao', '10.000 PESSOAS NA ARQUIBANCADA.'),
    p('arte', '20.50 REAIS O QUILO'),
    p('edicao', 'BL 01 - 00:08:23:18 - 00:08:29:20 no palco'),
    // A3: o mesmo TC em outro material é outra linha
    p('sonora', '(Cap. 78) 02:59 Jurado: Bancada cheia hoje.'),
    // o "aos 1'20''" do texto é um TC: entra na lista como foi escrito, na ordem do tempo
    p('edicao', "Brasa no ponto aos 1'20''"),
  ],
};
const TCS = 13;
/** Um texto sem TC nenhum (a coluna fica, vazia). */
const SEM_TC = { type: 'doc', content: [p('locucao', 'NESTE SÁBADO, A BRASA DECIDE.'), p('edicao', 'Fogo acendendo na churrasqueira'), p('locucao', 'OITO CHURRASQUEIROS.')] };
/** Um texto com TCs que não cabem na coluna (o fim da lista). */
const LONGO = {
  type: 'doc',
  content: Array.from({ length: 50 }, (_, i) => p('edicao', `${String(10 + Math.floor(i / 2)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')} Imagem ${i} do material bruto`)),
};

async function abrir(navegador, url, opcoes, hash = `#/roteiros/${ID}`) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push(String(e)));
  await pg.goto(`${url}${hash}`);
  await (hash.startsWith('#/roteiros/') ? liberada(pg) : pg.waitForSelector('article.folha .texto', { timeout: 15000 }));
  return { ctx, p: pg, erros };
}
const liberada = (pg) => pg.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
async function capturar(pg, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}
/** As larguras da folha, da lista e da grade (o espaço das duas, sem o vão). */
const larguras = (pg) =>
  pg.evaluate(() => {
    const g = document.querySelector('.escrita');
    const cs = getComputedStyle(g);
    const folha = document.querySelector('.folha-escrita').getBoundingClientRect();
    const lado = document.querySelector('.escrita-lado').getBoundingClientRect();
    const r = g.getBoundingClientRect();
    const util = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.columnGap);
    return { folha: Math.round(folha.width), lista: Math.round(lado.width), util: Math.round(util), ladoDireita: Math.round(lado.right), folhaDireita: Math.round(folha.right) };
  });
/** Arrasta o divisor até o x pedido. */
async function arrastar(pg, x) {
  const d = await pg.locator('.divisor-da-decupagem > span').boundingBox();
  await pg.mouse.move(d.x + d.width / 2, d.y + d.height / 2);
  await pg.mouse.down();
  await pg.mouse.move(x, d.y + d.height / 2, { steps: 8 });
  await pg.mouse.up();
  await pg.waitForTimeout(100);
}
async function coerente(pg, onde) {
  await semCheckVerde(pg, onde);
  await semUnha(pg, onde);
  await semRolagemDeLado(pg, onde);
  assert.deepEqual(await rolagemNosCantos(pg), [], `${onde}: nenhuma barra de rolagem sobre canto arredondado`);
}
/** O minimapa está à vista (o trilho desenhado), e o recuo da grade à esquerda. */
const minimapa = (pg) =>
  pg.evaluate(() => {
    const t = document.querySelector('.minimapa-trilho');
    return { aVista: !!t && getComputedStyle(t).display !== 'none', recuo: parseFloat(getComputedStyle(document.querySelector('.escrita')).paddingLeft) };
  });

async function noComputador(navegador, url, largura, altura, tema) {
  const sufixo = `${largura}x${altura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: largura, height: altura }, colorScheme: tema });
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  // os outros cartões saem esmaecendo
  await pg.waitForTimeout(600);
  await listaCerta(pg, '.decupagem-ao-lado', sufixo);
  assert.equal(await pg.locator('.escrita-item-decupagem').count(), 0, `${sufixo}: ao lado, o "···" não tem a decupagem`);
  // os outros cartões ficam atrás do botão
  assert.equal(await pg.locator('.escrita-lado .artes-escrita, .escrita-lado > section:not(.decupagem-ao-lado)').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).length), 0, `${sufixo}: as artes atrás do botão`);
  // a folha sem a margem dos balões
  assert.equal(await pg.locator('.folha-escrita-corpo').evaluate((e) => getComputedStyle(e).paddingRight), '0px', `${sufixo}: sem a margem dos balões`);
  const mapa = await minimapa(pg);
  if (largura >= 1360) {
    assert.ok(mapa.aVista, `${sufixo}: o minimapa à esquerda da folha`);
    const m = await pg.locator('.minimapa-roteiro').boundingBox();
    const f = await pg.locator('.folha-escrita').boundingBox();
    assert.ok(m.x >= 0 && m.x + m.width <= f.x, `${sufixo}: o minimapa fora da folha, à esquerda (${m.x}+${m.width} ≤ ${f.x})`);
  } else {
    assert.ok(!mapa.aVista, `${sufixo}: entre 1000 e 1359, sem o minimapa`);
    assert.equal(mapa.recuo, 32, `${sufixo}: sem o minimapa, o recuo volta ao de sempre`);
  }
  const l0 = await larguras(pg);
  assert.ok(l0.ladoDireita <= largura, `${sufixo}: a lista dentro da tela (${l0.ladoDireita})`);
  assert.ok(l0.folha >= 440 && l0.lista >= 300, `${sufixo}: os mínimos de partida (${JSON.stringify(l0)})`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo}`);

  // o divisor: todo à esquerda, 30% (ou o mínimo da folha); todo à direita, 70% (ou o mínimo da lista)
  await arrastar(pg, 0);
  const esq = await larguras(pg);
  const minFolha = Math.max(440, Math.round(esq.util * 0.3));
  assert.ok(Math.abs(esq.folha - minFolha) <= 3, `${sufixo}: à esquerda, a folha em ${minFolha} (${JSON.stringify(esq)})`);
  assert.ok(esq.lista >= 300, `${sufixo}: a lista nunca abaixo de 300`);
  await pg.waitForTimeout(150);
  assert.ok(await pg.locator('.folha-escrita-titulo').evaluate((t) => t.scrollHeight <= t.clientHeight + 1), `${sufixo}: na folha estreita, o título inteiro (quebra, não corta)`);
  await capturar(pg, `decupagem-${sufixo}-divisor-30`);
  await arrastar(pg, largura);
  const dir = await larguras(pg);
  assert.ok(dir.lista >= 300 && dir.folha >= 440, `${sufixo}: à direita, os mínimos (${JSON.stringify(dir)})`);
  assert.ok(dir.folha <= Math.round(dir.util * 0.7) + 3, `${sufixo}: a folha até 70% (${JSON.stringify(dir)})`);
  assert.ok(dir.folha > esq.folha, `${sufixo}: o divisor andou`);
  assert.ok(dir.ladoDireita <= largura, `${sufixo}: nada vaza à direita`);
  await capturar(pg, `decupagem-${sufixo}-divisor-70`);
  // o teclado: a seta para a esquerda tira 5%
  await pg.locator('.divisor-da-decupagem').focus();
  const antes = Number(await pg.locator('.divisor-da-decupagem').getAttribute('aria-valuenow'));
  await pg.keyboard.press('ArrowLeft');
  assert.equal(Number(await pg.locator('.divisor-da-decupagem').getAttribute('aria-valuenow')), antes - 5, `${sufixo}: a seta move o divisor`);
  await pg.waitForTimeout(600);
  const guardada = await larguras(pg);
  // a posição fica neste navegador
  await pg.reload();
  await liberada(pg);
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  await pg.waitForTimeout(400);
  const depois = await larguras(pg);
  assert.ok(Math.abs(depois.folha - guardada.folha) <= 2, `${sufixo}: depois de recarregar, o divisor no mesmo lugar (${guardada.folha} → ${depois.folha})`);
  await pg.evaluate(() => localStorage.removeItem('promeiro.decupagem.divisor'));

  // o clique no TC leva ao trecho e o realça
  await pg.locator('.decupagem-ao-lado [data-tc="00:08:05:00"]').click();
  await pg.waitForSelector('.folha-escrita > .linha-realcada');
  await pg.waitForTimeout(700);
  const alvo = await pg.locator('.texto-escrita > p', { hasText: 'Público cantando' }).boundingBox();
  assert.ok(alvo.y > 0 && alvo.y + alvo.height < altura, `${sufixo}: o trecho à vista depois do clique`);

  // o botão mostra e esconde as artes
  await pg.locator('.decupagem-cartoes').click();
  await pg.waitForSelector('.pagina-escrita.com-cartoes');
  await pg.waitForTimeout(400);
  assert.ok(await pg.locator('.escrita-lado .artes-que-recolhem:not(.decupagem-ao-lado)').evaluate((e) => e.getBoundingClientRect().height > 0), `${sufixo}: as artes à vista`);
  assert.equal(await pg.locator('.decupagem-cartoes').innerText(), 'Esconder as artes');
  await coerente(pg, `${sufixo}, com os cartões`);
  await pg.locator('.decupagem-cartoes').click();

  // o balão de comentário abre por cima da folha, dentro dela
  await selecionar(pg, 'UM SÓ TÍTULO');
  await pg.keyboard.press('Control+Alt+KeyM');
  await pg.waitForSelector('.balao-comentario.escrevendo textarea');
  await pg.waitForTimeout(400);
  const b = await pg.locator('.balao-comentario').boundingBox();
  const f = await pg.locator('.folha-escrita').boundingBox();
  const lado = await pg.locator('.escrita-lado').boundingBox();
  assert.ok(b.x >= f.x - 1 && b.x + b.width <= f.x + f.width + 1, `${sufixo}: o balão dentro da folha (${b.x}..${b.x + b.width} em ${f.x}..${f.x + f.width})`);
  assert.ok(b.x + b.width <= lado.x, `${sufixo}: o balão não cobre a lista`);
  await capturar(pg, `decupagem-${sufixo}-comentario`);
  await pg.keyboard.press('Escape');
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

async function selecionar(pg, trecho) {
  await pg.evaluate((t) => {
    const andar = document.createTreeWalker(document.querySelector('.texto-escrita'), NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const i = n.data.indexOf(t);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      return;
    }
  }, trecho);
  await pg.waitForTimeout(150);
}

/** No tablet em pé e no celular: nada ao lado; a lista na folha que sobe pelo "···". */
async function pelaFolhaQueSobe(navegador, url, nome, opcoes, tema) {
  const sufixo = `${nome}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
  await pg.waitForTimeout(400);
  assert.equal(await pg.locator('.pagina-escrita.com-decupagem').count(), 0, `${sufixo}: nada ao lado`);
  assert.equal(await pg.locator('.divisor-da-decupagem').count(), 0, `${sufixo}: sem o divisor`);
  await pg.locator('#escrita-mais').click();
  await pg.locator('.escrita-item-decupagem').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe.aberta');
  await pg.waitForTimeout(500);
  await listaCerta(pg, '.folha-da-decupagem', sufixo);
  const c = await pg.locator('.folha-da-decupagem .caixa-que-sobe-cartao').boundingBox();
  const vp = pg.viewportSize();
  assert.ok(c.x >= 0 && c.x + c.width <= vp.width && c.y >= 0 && c.y + c.height <= vp.height, `${sufixo}: a folha que sobe dentro da tela`);
  await coerente(pg, `${sufixo}, a folha que sobe`);
  await capturar(pg, `decupagem-${sufixo}-aberta`);
  await pg.locator('.folha-da-decupagem [data-tc="00:08:05:00"]').click();
  await pg.waitForSelector('.folha-da-decupagem .caixa-que-sobe:not(.aberta)');
  await pg.waitForSelector('.folha-escrita > .linha-realcada');
  await capturar(pg, `decupagem-${sufixo}-depois-do-tc`);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A lista com os TCs do DOC: um item por TC e material, na ordem, com a fala, o número no começo e o bloco certos. */
async function listaCerta(pg, onde, sufixo) {
  const lista = pg.locator(`${onde} .decupagem-tcs`);
  assert.equal(await lista.locator(':scope > li.vaga-y:not(.saindo)').count(), TCS, `${sufixo}: um item por TC e material, cada um na vaga dele (E4)`);
  assert.equal(await lista.locator('.decupagem-tc-tempo').nth(1).innerText(), `1'20''`, `${sufixo}: o "aos 1'20''" fica depois do 00:02, escrito como no texto, na ordem do material`);
  assert.equal(await lista.locator('.decupagem-tc-tempo').first().innerText(), '00:02', `${sufixo}: o primeiro do material`);
  assert.match(await lista.locator('[data-tc="00:01:20:00"]').innerText(), /Brasa no ponto\s*trecho 21 de 21/, `${sufixo}: o "aos 1'20''" com a imagem e o trecho de origem`);
  assert.match(await lista.locator('[data-tc="00:03:00:00"]').innerText(), /03:00\s*Aqui ninguém leva carne crua para casa\.\s*Dona Zélia\s*sonora 1 · trecho 4 de 21/, `${sufixo}: o TC, a fala, quem fala, a sonora e o trecho`);
  // E2: só vira TC o que tem forma de TC e está onde o TC vai
  const tcs = await lista.locator('[data-tc]').evaluateAll((bs) => bs.map((b) => b.dataset.tc));
  assert.ok(!tcs.some((t) => /^00:(10|20):/.test(t)), `${sufixo}: "10.000 PESSOAS" e "20.50 REAIS" não viram TC (${tcs.join(' ')})`);
  assert.deepEqual(tcs.filter((t) => t.startsWith('00:08:2')), ['00:08:23:18'], `${sufixo}: a linha do bloco é um TC só`);
  assert.match(await lista.locator('[data-origem="BL 01"]').innerText(), /no palco\s*BL 01 · até 00:08:29:20/, `${sufixo}: o bloco com a saída`);
  // A3: o mesmo TC de outro material é outra linha, com a origem
  const mesmo = lista.locator('[data-tc="00:02:59:00"]');
  assert.equal(await mesmo.count(), 2, `${sufixo}: o 02:59 do material e o do Cap. 78 em duas linhas`);
  assert.match(await mesmo.nth(0).innerText(), /2×/, `${sufixo}: o TC que se repete no mesmo material mostra as vezes`);
  assert.match(await lista.locator('[data-origem="Cap. 78"]').innerText(), /Bancada cheia hoje\.\s*Jurado\s*Cap\. 78/, `${sufixo}: a origem à vista`);
  assert.equal(await lista.locator('[title]').count(), 0, `${sufixo}: sem dica que repete o óbvio (A5)`);
}

/** E1: com a página no alto e a lista rolada até o fim, o último TC à vista, acima do rodapé e longe do "?". */
async function fimDaLista(pg, sufixo) {
  await pg.evaluate(() => scrollTo(0, 0));
  await pg.locator('.decupagem-ao-lado .decupagem-tcs').evaluate((l) => (l.scrollTop = l.scrollHeight));
  await pg.waitForTimeout(300);
  const m = await pg.evaluate(() => {
    const r = (e) => e && e.getBoundingClientRect();
    const ultimo = r([...document.querySelectorAll('.decupagem-ao-lado .decupagem-tc')].pop());
    const cartao = r(document.querySelector('.decupagem-ao-lado'));
    const pe = r(document.querySelector('.estatisticas'));
    const ajuda = r(document.querySelector('.botao-atalhos'));
    const cruza = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return { ultimo: ultimo.bottom, cartao: cartao.bottom, pe: pe ? pe.top : innerHeight, altura: innerHeight, ajudaPorCima: cruza(ajuda, cartao) };
  });
  assert.ok(m.ultimo <= m.cartao + 1, `${sufixo}: o último TC dentro do cartão (${JSON.stringify(m)})`);
  assert.ok(m.cartao <= Math.min(m.pe, m.altura) + 1, `${sufixo}: o fim da lista acima do rodapé (${JSON.stringify(m)})`);
  assert.equal(m.ajudaPorCima, false, `${sufixo}: o "?" não fica por cima da lista`);
}

/** Os retângulos da folha e da coluna da lista a cada quadro, enquanto `acao` roda e mais `ms`. */
async function quadroAQuadro(pg, folha, coluna, acao, ms = 900) {
  await pg.evaluate(
    ({ folha, coluna }) => {
      const m = { quadros: [], ligado: true };
      window.__quadros = m;
      const passo = () => {
        if (!m.ligado) return;
        const f = document.querySelector(folha)?.getBoundingClientRect();
        const c = document.querySelector(coluna)?.getBoundingClientRect();
        m.quadros.push(f && c ? [f.left, f.width, c.left, c.width].map(Math.round).join(',') : 'sem');
        requestAnimationFrame(passo);
      };
      passo();
    },
    { folha, coluna },
  );
  await acao();
  await pg.waitForTimeout(ms);
  return pg.evaluate(() => {
    window.__quadros.ligado = false;
    return [...new Set(window.__quadros.quadros)];
  });
}

/** D3 e D5: sem TC, a coluna fica e diz que não há TC; o primeiro TC e o apagar dele não mexem na folha. */
async function semTc(navegador, url, largura, altura, tema) {
  const sufixo = `sem TC ${largura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: largura, height: altura }, colorScheme: tema }, '#/roteiros/decupagem-sem-tc-1');
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  assert.equal(await pg.locator('.decupagem-ao-lado .decupagem-vazia').innerText(), 'Ainda não há TC no texto.', `${sufixo}: a coluna diz que não há TC`);
  assert.ok(await pg.locator('.divisor-da-decupagem').isVisible(), `${sufixo}: o divisor também`);
  assert.equal((await minimapa(pg)).aVista, largura >= 1360, `${sufixo}: o minimapa de 1360 px para cima, com ou sem TC (D5)`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo.replace(/ /g, '-')}`);
  await pg.waitForTimeout(400);
  // o primeiro TC: a folha e a coluna no mesmo lugar em todos os quadros, e o TC entra abrindo a vaga
  await pg.locator('.texto-escrita > p', { hasText: 'Fogo acendendo' }).click();
  await pg.keyboard.press('Home');
  const entrar = await quadroAQuadro(pg, '.folha-escrita', '.escrita-lado', () => pg.keyboard.type('00:05 ', { delay: 30 }));
  assert.deepEqual(entrar.length, 1, `${sufixo}: nada salta ao digitar o primeiro TC (${entrar.join(' | ')})`);
  assert.equal(await pg.locator('.decupagem-ao-lado [data-tc="00:00:05:00"]').count(), 1, `${sufixo}: o TC entrou na lista`);
  // o apagar do último: a vaga fecha, e a folha continua parada
  const sair = await quadroAQuadro(pg, '.folha-escrita', '.escrita-lado', async () => {
    await pg.keyboard.press('Home');
    await pg.keyboard.press('Shift+End');
    await pg.keyboard.press('Backspace');
    await pg.waitForSelector('.decupagem-ao-lado .decupagem-vazia');
  });
  assert.deepEqual(sair.length, 1, `${sufixo}: nada salta ao apagar o último TC (${sair.join(' | ')})`);
  // de novo, medindo a vaga: o TC entra abrindo a vaga dele (E4)
  const vaga = await movimentoDaVaga(pg, { item: '.decupagem-ao-lado [data-tc="00:00:07:00"]', acao: () => pg.keyboard.type('00:07 ', { delay: 30 }) });
  assert.deepEqual(vagaSemSalto(vaga), [], `${sufixo}: o TC entra abrindo a vaga`);
  // o texto volta a ser sem TC (e é gravado) para a próxima largura
  await pg.keyboard.press('Home');
  await pg.keyboard.press('Shift+End');
  await pg.keyboard.type('Fogo acendendo na churrasqueira');
  await pg.waitForSelector('.decupagem-ao-lado .decupagem-vazia');
  await pg.waitForTimeout(1500);
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** A1 e D4: a 1000 px a faixa do divisor vem dos mínimos; nas Colunas, a lista continua ao lado e a folha no mínimo. */
async function aMil(navegador, url, tema) {
  const sufixo = `1000-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: 1000, height: 760 }, colorScheme: tema });
  await pg.waitForSelector('.pagina-escrita.com-decupagem .decupagem-ao-lado');
  const divisor = pg.locator('.divisor-da-decupagem');
  const aria = async () => Object.fromEntries(await Promise.all(['now', 'min', 'max'].map(async (k) => [k, Number(await divisor.getAttribute(`aria-value${k}`))])));
  await divisor.focus();
  await pg.keyboard.press('End');
  const fim = await aria();
  assert.equal(fim.now, fim.max, `${sufixo}: o End leva ao máximo de verdade (${JSON.stringify(fim)})`);
  assert.ok(fim.max < 70, `${sufixo}: a 1000 px, o máximo vem do mínimo da lista (${fim.max})`);
  const noFim = await larguras(pg);
  assert.ok(noFim.lista >= 300 && noFim.lista <= 304, `${sufixo}: no máximo, a lista no mínimo dela (${JSON.stringify(noFim)})`);
  await pg.keyboard.press('ArrowRight');
  assert.equal((await aria()).now, fim.max, `${sufixo}: a seta não passa do máximo`);
  await pg.keyboard.press('Home');
  const inicio = await aria();
  assert.equal(inicio.now, inicio.min, `${sufixo}: o Home leva ao mínimo de verdade`);
  assert.ok(inicio.min > 30, `${sufixo}: a 1000 px, o mínimo vem do mínimo da folha (${inicio.min})`);
  const noInicio = await larguras(pg);
  assert.ok(Math.abs(noInicio.folha - 440) <= 3, `${sufixo}: no mínimo, a folha em 440 (${JSON.stringify(noInicio)})`);
  await pg.keyboard.press('ArrowLeft');
  assert.equal((await aria()).now, inicio.min, `${sufixo}: a seta não passa do mínimo`);
  // as Colunas: a lista ao lado, a folha no mínimo dela (a coluna Áudio legível)
  await pg.click('.escrita-ver [data-ver="colunas"]');
  await pg.waitForTimeout(800);
  assert.ok(await pg.locator('.pagina-escrita.com-decupagem .decupagem-ao-lado').isVisible(), `${sufixo}: nas Colunas, a lista ao lado`);
  const col = await larguras(pg);
  assert.ok(col.lista >= 300 && col.folha >= 600, `${sufixo}: nas Colunas, a folha no mínimo (${JSON.stringify(col)})`);
  assert.ok(col.ladoDireita <= 1000, `${sufixo}: nada vaza à direita`);
  const c = await aria();
  assert.equal(c.min, c.max, `${sufixo}: nas Colunas a 1000 px, o divisor não tem para onde ir (${JSON.stringify(c)})`);
  await coerente(pg, `${sufixo}, nas Colunas`);
  await capturar(pg, `decupagem-${sufixo}-colunas`);
  await pg.click('.escrita-ver [data-ver="texto"]');
  await pg.evaluate(() => localStorage.removeItem('promeiro.decupagem.divisor'));
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

/** E1: o fim da lista com a página no alto, na escrita e na tela do roteiro. */
async function oFim(navegador, url, largura, altura, tema) {
  for (const [onde, hash] of [['escrita', '#/roteiros/decupagem-longa-1'], ['roteiro', '#/editor/r/decupagem-longa-r1']]) {
    const sufixo = `fim ${onde} ${largura}-${tema === 'light' ? 'claro' : 'escuro'}`;
    const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: largura, height: altura }, colorScheme: tema }, hash);
    await pg.waitForSelector('.decupagem-ao-lado .decupagem-tc');
    await pg.waitForTimeout(600);
    await fimDaLista(pg, sufixo);
    await capturar(pg, `decupagem-${sufixo.replace(/ /g, '-')}`);
    assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
    await ctx.close();
  }
}

/** D1 e D6: na tela do roteiro, a mesma lista ao lado, o mesmo divisor, a mesma posição guardada, sem a tabela. */
async function naTelaDoRoteiro(navegador, url, largura, altura, tema) {
  const sufixo = `roteiro ${largura}-${tema === 'light' ? 'claro' : 'escuro'}`;
  const { ctx, p: pg, erros } = await abrir(navegador, url, { viewport: { width: largura, height: altura }, colorScheme: tema }, `#/editor/r/${ID_DO_ROTEIRO}`);
  await pg.waitForSelector('.area.com-decupagem .decupagem-ao-lado .decupagem-tc');
  await pg.waitForTimeout(600);
  await listaCerta(pg, '.decupagem-ao-lado', sufixo);
  assert.equal(await pg.locator('section.decupagem, table.decupagem').count(), 0, `${sufixo}: sem a tabela das sonoras`);
  // #592: o "00:" do TC de saída ("BL 01 - 00:08:23:18 - 00:08:29:20") nunca é o negrito de quem fala
  const quem = await pg.locator('article.folha .quem').allInnerTexts();
  assert.ok(quem.length && !quem.some((q) => /^\s*\d/.test(q)), `${sufixo}: quem fala é nome, nunca o TC (${quem.join(' | ')})`);
  const f = await pg.locator('article.folha').boundingBox();
  const c = await pg.locator('.decupagem-coluna').boundingBox();
  assert.ok(c.x >= f.x + f.width && c.x + c.width <= largura, `${sufixo}: a lista à direita da folha, dentro da tela`);
  assert.ok(c.width >= 300, `${sufixo}: a lista no mínimo dela (${c.width})`);
  await coerente(pg, sufixo);
  await capturar(pg, `decupagem-${sufixo.replace(/ /g, '-')}`);
  // a posição do divisor é a mesma da escrita
  await pg.locator('.divisor-da-decupagem').focus();
  await pg.keyboard.press('Home');
  const aqui = Number(await pg.locator('.divisor-da-decupagem').getAttribute('aria-valuenow'));
  await pg.goto(`${url}#/roteiros/${ID}`);
  await liberada(pg);
  await pg.waitForSelector('.pagina-escrita.com-decupagem .divisor-da-decupagem');
  const la = await pg.locator('.divisor-da-decupagem');
  assert.equal(Math.max(aqui, Number(await la.getAttribute('aria-valuemin'))), Number(await la.getAttribute('aria-valuenow')), `${sufixo}: a posição guardada vale nas duas telas`);
  await pg.evaluate(() => localStorage.removeItem('promeiro.decupagem.divisor'));
  // o clique leva ao trecho
  await pg.goto(`${url}#/editor/r/${ID_DO_ROTEIRO}`);
  await pg.waitForSelector('.decupagem-ao-lado [data-tc="00:08:05:00"]');
  await pg.locator('.decupagem-ao-lado [data-tc="00:08:05:00"]').click();
  await pg.waitForSelector('.linha-realcada');
  assert.deepEqual(erros, [], `${sufixo}: sem erros na página`);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA]) await como(email)('/eu/tour', { method: 'POST' });
  for (const [id, doc] of [[ID, DOC], ['decupagem-sem-tc-1', SEM_TC], ['decupagem-longa-1', LONGO]]) {
    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Desafio da Brasa, a final', doc, meta: {}, nArtes: 0 }) })).status, 201);
  }
  // a tela do roteiro: o mesmo texto, como chega da escrita (com os tipos guardados)
  const agora = new Date().toISOString();
  const meta = { claquete: 'BRASA FICTICIA', titulo: '', programa: 'Desafio da Brasa', tipoPrograma: 'outro', dataExibicao: '2026-12-20', capitulo: null, edicao: '', praca: '', redator: 'Marina Teles', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, layout: 'padrao' };
  for (const [id, doc] of [[ID_DO_ROTEIRO, DOC], ['decupagem-longa-r1', LONGO]]) {
    const r = await como(MARINA)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
    assert.equal(r.status, 200);
  }
  const navegador = await chromium.launch();
  try {
    for (const tema of ['light', 'dark']) {
      await noComputador(navegador, s.url, 1440, 900, tema);
      await noComputador(navegador, s.url, 1024, 768, tema);
      await aMil(navegador, s.url, tema);
      await semTc(navegador, s.url, 1440, 900, tema);
      await semTc(navegador, s.url, 1024, 768, tema);
      await oFim(navegador, s.url, 1024, 768, tema);
      await naTelaDoRoteiro(navegador, s.url, 1440, 900, tema);
      await naTelaDoRoteiro(navegador, s.url, 1024, 768, tema);
      await pelaFolhaQueSobe(navegador, s.url, '820x1180', { viewport: { width: 820, height: 1180 }, hasTouch: true }, tema);
      await pelaFolhaQueSobe(navegador, s.url, '390', { ...devices['iPhone 13'] }, tema);
    }
    console.log('ok: a Decupagem ao lado da folha na escrita e na tela do roteiro, o divisor, o minimapa e a folha que sobe');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
