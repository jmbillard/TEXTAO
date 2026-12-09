// #526: a imagem na conversa do card. Cola uma imagem (Ctrl+V) no campo de comentar, espera ela subir, manda sem texto e
// confere a miniatura no comentário (carregada do servidor), também na tela de quem já estava com a conversa aberta, sem
// recarregar. Solta outra na conversa, com o "Pode soltar" dela, e ela espera em cima do campo. No computador e no celular
// em pé, no claro e no escuro; nada vaza de lado.
// #528: manda a solta também e abre a penúltima imagem em tela cheia. A seta do teclado passa para a seguinte e para na
// última; a seta da tela volta. A imagem cabe na janela (no celular, em pé e deitado). O Esc fecha e devolve o foco à
// miniatura, com a conversa no mesmo lugar; o toque fora da imagem também fecha.
// #527: solta um PDF de nome longo, que espera em cima do campo no cartão pequeno, e manda: o cartão no comentário, com o
// nome quebrado dentro dele, e o PDF abre numa aba nova, como nos anexos do card. O SVG mandado na conversa só baixa: o endereço dele não
// roda nada na página.
// #530: põe a imagem colada no card (a ação na miniatura, a marca "no card", o anexo na lista do card, tirar e pôr de
// novo sem duplicar); quem não tem a permissão dos anexos do card (o editor) vê a marca, mas não a ação.
// `NODE_PATH=$(npm root -g) npm run -s e2e:imagem-na-conversa`; com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, cardDe, assentou, LIA, CHEFE, EDU } = require('./producoes/comum.cjs');
const { porNoCard } = require('./producoes/por-no-card.cjs');
const CAPTURAS = process.env.CAPTURAS || '';

/** Abre o card da Festa na Praça com a conversa aberta. */
async function abrirAConversa(c, viewport, colorScheme, email) {
  const aberto = await abrir(c.navegador, c.url, { viewport, colorScheme }, '#/designer/producoes', { email });
  const { p } = aberto;
  const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
  await p.locator('.prod-bloco').first().waitFor();
  if (await sp.count()) await sp.click();
  const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
  await festa.scrollIntoViewIfNeeded();
  await festa.click();
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  // com novidade, a conversa abre sozinha depois da leitura: espera um pouco antes de abrir à mão (senão o clique fecha)
  await p.locator('.conversa-do-card').waitFor({ timeout: 2000 }).catch(() => p.locator('.cu-conversa').click());
  await p.locator('.conversa-pe textarea').waitFor();
  await assentou(p);
  return aberto;
}

/** Uma imagem PNG de verdade, desenhada no navegador, como um `File` (o print colado chega como "image.png"). */
const IMAGEM = `(async (cor) => {
  const tela = document.createElement('canvas');
  tela.width = 320;
  tela.height = 200;
  const g = tela.getContext('2d');
  g.fillStyle = cor;
  g.fillRect(0, 0, 320, 200);
  g.fillStyle = '#ffffff';
  g.fillRect(40, 40, 120, 80);
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
  return dt;
})`;

/** Um arquivo qualquer (o nome, o tipo e o conteúdo em texto) como o `DataTransfer` do soltar. */
const ARQUIVO = `((nome, tipo, conteudo) => {
  const dt = new DataTransfer();
  dt.items.add(new File([conteudo], nome, { type: tipo }));
  return dt;
})`;

const PDF_LONGO = 'roteiro-da-chamada-especial-de-fim-de-ano-versao-final-revisada-pela-equipe-de-arte.pdf';

/** Solta o arquivo na conversa e espera ele subir, em cima do campo. */
async function soltarNaConversa(p, ...arquivo) {
  const dt = await p.evaluateHandle(([fazer, ...a]) => eval(fazer)(...a), [ARQUIVO, ...arquivo]);
  await p.locator('.conversa-lista').dispatchEvent('dragenter', { dataTransfer: dt });
  await p.locator('.soltar').waitFor();
  await p.locator('.conversa-lista').dispatchEvent('drop', { dataTransfer: dt });
  await p.locator('.soltar').waitFor({ state: 'detached' });
  await p.locator('.conversa-pe .conversa-para-mandar li.arquivo:not(.subindo)').waitFor();
}

/** Manda o que espera e devolve o cartão do arquivo no comentário novo. */
async function mandarOArquivo(p, enviar) {
  const cartoes = p.locator('.conversa-lista .conversa-arquivo');
  const jaHavia = await cartoes.count();
  await enviar.click();
  await p.waitForFunction((n) => document.querySelectorAll('.conversa-lista .conversa-arquivo').length > n, jaHavia);
  await p.locator('.conversa-pe .conversa-para-mandar').waitFor({ state: 'detached' });
  return cartoes.last();
}

/** #527: o PDF de nome longo espera no cartão pequeno, vira o cartão no comentário e abre numa aba nova. */
async function verOPdf(p, enviar, nome, tela, modo) {
  await soltarNaConversa(p, PDF_LONGO, 'application/pdf', '%PDF-1.4\n%fictício\n');
  const esperando = p.locator('.conversa-pe .conversa-para-mandar li.arquivo');
  assert.match(await esperando.textContent(), /roteiro-da-chamada/, `${nome}: o PDF espera com o nome`);
  assert.ok(await esperando.getByRole('button', { name: `Tirar ${PDF_LONGO}` }).isVisible(), `${nome}: o × do PDF que espera`);
  const pe = await p.locator('.conversa-pe').boundingBox();
  const caixa = await esperando.boundingBox();
  assert.ok(caixa.x >= pe.x && caixa.x + caixa.width <= pe.x + pe.width + 0.5, `${nome}: o cartão que espera dentro do pé (${JSON.stringify([caixa, pe])})`);
  if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `pdf-esperando-${tela}-${modo}.png`) });
  const cartao = await mandarOArquivo(p, enviar);
  assert.match(await cartao.textContent(), /roteiro-da-chamada/, `${nome}: o cartão com o nome`);
  assert.equal(await cartao.getAttribute('download'), null, `${nome}: o PDF não baixa`);
  assert.equal(await cartao.getAttribute('target'), '_blank', `${nome}: o PDF abre numa aba nova, como nos anexos do card`);
  assert.ok(await cartao.evaluate((a) => a.scrollWidth <= a.clientWidth + 1), `${nome}: o nome longo quebra dentro do cartão`);
  const doCartao = await cartao.boundingBox();
  const lista = await p.locator('.conversa-lista').boundingBox();
  assert.ok(doCartao.x >= lista.x && doCartao.x + doCartao.width <= lista.x + lista.width + 0.5, `${nome}: o cartão dentro da conversa`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado com o PDF`);
  const cabecalhos = await p.evaluate(async (c) => Object.fromEntries((await fetch(c)).headers), await cartao.getAttribute('href'));
  assert.equal(cabecalhos['content-type'], 'application/pdf', `${nome}: o PDF vai como PDF`);
  assert.match(cabecalhos['content-disposition'], /^inline; /, `${nome}: o PDF abre na página`);
  assert.ok(cabecalhos['content-disposition'].includes(`filename="${PDF_LONGO}"`), `${nome}: com o nome original`);
  assert.equal(cabecalhos['x-content-type-options'], 'nosniff', `${nome}: sem o navegador adivinhar o tipo`);
  await cartao.scrollIntoViewIfNeeded();
  if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `conversa-com-pdf-${tela}-${modo}.png`) });
}

/** #527: o SVG com script vai na conversa como arquivo; o endereço dele só baixa e não roda nada. */
async function verOSvg(p, ctx, enviar, nome) {
  await soltarNaConversa(p, 'desenho.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>');
  const cartao = await mandarOArquivo(p, enviar);
  const caminho = await cartao.getAttribute('href');
  const cabecalhos = await p.evaluate(async (c) => Object.fromEntries((await fetch(c)).headers), caminho);
  assert.equal(cabecalhos['content-type'], 'application/octet-stream', `${nome}: o SVG vai num tipo que não roda`);
  assert.match(cabecalhos['content-disposition'], /^attachment/, `${nome}: o SVG só baixa`);
  assert.equal(cabecalhos['x-content-type-options'], 'nosniff', `${nome}: sem o navegador adivinhar o tipo`);
  const aba = await ctx.newPage();
  let rodou = false;
  aba.on('dialog', (d) => {
    rodou = true;
    return d.dismiss();
  });
  await aba.goto(new URL(caminho, p.url()).href).catch(() => {});
  await aba.waitForTimeout(500);
  assert.equal(rodou, false, `${nome}: abrir o endereço do SVG não roda o script`);
  assert.notEqual(await aba.evaluate(() => document.contentType).catch(() => ''), 'image/svg+xml', `${nome}: o SVG não abre como página`);
  await aba.close();
}

/** A imagem da tela cheia inteira dentro da janela. */
async function cabeNaJanela(p, nome) {
  const img = p.locator('.imagem-tela-cheia-palco img');
  await p.waitForFunction(() => {
    const i = document.querySelector('.imagem-tela-cheia-palco img');
    return i && i.complete && i.naturalWidth > 0;
  });
  const r = await img.boundingBox();
  const v = p.viewportSize();
  assert.ok(r.width > 0 && r.x >= 0 && r.y >= 0 && r.x + r.width <= v.width + 0.5 && r.y + r.height <= v.height + 0.5, `${nome}: a imagem cabe na janela (${JSON.stringify([r, v])})`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado na tela cheia`);
}

/** #528: manda a imagem que espera, abre a penúltima em tela cheia, passa, volta e fecha (Esc e toque fora). */
async function verATelaCheia(p, enviar, nome, tela, modo) {
  const miniaturas = p.locator('.conversa-lista .conversa-arquivos img');
  const jaHavia = await miniaturas.count();
  await enviar.click();
  await p.waitForFunction((n) => {
    const is = [...document.querySelectorAll('.conversa-lista .conversa-arquivos img')];
    return is.length > n && is.every((i) => i.complete && i.naturalWidth > 0);
  }, jaHavia);
  const n = await miniaturas.count();
  const penultima = miniaturas.nth(n - 2);
  const caminhoDe = (img) => img.evaluate((i) => i.getAttribute('src'));
  const [dela, daUltima] = [await caminhoDe(penultima), await caminhoDe(miniaturas.nth(n - 1))];
  await penultima.scrollIntoViewIfNeeded();
  const lista = p.locator('.conversa-lista');
  const rolagem = await lista.evaluate((e) => e.scrollTop);
  await penultima.click();
  const cheia = p.locator('.imagem-tela-cheia');
  await cheia.waitFor();
  const naTela = () => caminhoDe(cheia.locator('.imagem-tela-cheia-palco img'));
  assert.equal(await naTela(), dela, `${nome}: abre a imagem tocada`);
  assert.ok(await p.evaluate(() => !!document.activeElement?.closest('.imagem-tela-cheia')), `${nome}: o foco vai para a tela cheia`);
  await cabeNaJanela(p, nome);
  const seguinte = cheia.getByRole('button', { name: 'Imagem seguinte' });
  assert.equal(await seguinte.getAttribute('aria-disabled'), null, `${nome}: a seta da seguinte ligada`);
  await p.keyboard.press('ArrowRight');
  assert.equal(await naTela(), daUltima, `${nome}: a seta do teclado passa para a seguinte`);
  assert.equal(await seguinte.getAttribute('aria-disabled'), 'true', `${nome}: na última, a seta da seguinte apagada`);
  await p.keyboard.press('ArrowRight');
  assert.equal(await naTela(), daUltima, `${nome}: para na última`);
  assert.match(await cheia.textContent(), new RegExp(`${n} de ${n}`), `${nome}: o "N de N" na última`);
  const baixar = cheia.getByRole('link', { name: /^Baixar/ });
  assert.equal(await baixar.getAttribute('href'), daUltima, `${nome}: o baixar leva a imagem à vista`);
  assert.notEqual(await baixar.getAttribute('download'), null, `${nome}: o baixar baixa`);
  await cheia.getByRole('button', { name: 'Imagem anterior' }).click();
  assert.equal(await naTela(), dela, `${nome}: a seta da tela volta para a anterior`);
  await cabeNaJanela(p, nome);
  if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `tela-cheia-${tela}-${modo}.png`) });
  await p.keyboard.press('Escape');
  await cheia.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.conversa-do-card').isVisible(), `${nome}: o Esc fecha só a tela cheia, a conversa continua`);
  assert.ok(await penultima.evaluate((i) => document.activeElement === i.closest('a')), `${nome}: o foco volta para a miniatura`);
  assert.equal(await lista.evaluate((e) => e.scrollTop), rolagem, `${nome}: a conversa no mesmo lugar`);
  // o celular deitado: a imagem continua cabendo (a conversa vira a gaveta, e a tela cheia fica aberta ao girar)
  const emPe = p.viewportSize();
  if (tela === 'celular') {
    await penultima.click();
    await cheia.waitFor();
    await p.setViewportSize({ width: emPe.height, height: emPe.width });
    await p.waitForTimeout(300);
    assert.equal(await naTela(), dela, `${nome}: girar o celular não fecha a tela cheia`);
    await cabeNaJanela(p, `${nome} deitado`);
    if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `tela-cheia-celular-deitado-${modo}.png`) });
  } else {
    await penultima.click();
    await cheia.waitFor();
  }
  // o toque fora da imagem também fecha
  await cheia.locator('.imagem-tela-cheia-palco').click({ position: { x: 4, y: 4 } });
  await cheia.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.conversa-do-card').isVisible(), `${nome}: o toque fora fecha só a tela cheia`);
  if (tela === 'celular') await p.setViewportSize(emPe);
}

(async () => {
  const c = await montar();
  let falhou = false;
  try {
    for (const [tela, viewport] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]])
    for (const esquema of ['light', 'dark']) {
      const nome = `${tela} ${esquema}`;
      const modo = esquema === 'light' ? 'claro' : 'escuro';
      // quem já está com a conversa aberta (a chefe), para ver a imagem chegar ao vivo
      const outra = await abrirAConversa(c, { width: 1440, height: 900 }, esquema, CHEFE);
      const antes = await outra.p.locator('.conversa-arquivos img').count();
      const { ctx, p, erros } = await abrirAConversa(c, viewport, esquema, LIA);
      const pe = p.locator('.conversa-pe');
      const enviar = pe.getByRole('button', { name: 'Comentar' });
      assert.ok(await pe.getByRole('button', { name: 'Mandar um arquivo' }).isVisible(), `${nome}: o clipe ao lado do campo`);
      // o Ctrl+V no campo de comentar
      await pe.locator('textarea').focus();
      await p.evaluate(async (fazer) => {
        const dt = await eval(fazer)('#3a6ea5');
        document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      }, IMAGEM);
      await pe.locator('.conversa-para-mandar li:not(.subindo)').waitFor();
      assert.equal(await pe.locator('textarea').inputValue(), '', `${nome}: o colar não escreve no campo`);
      assert.ok(await enviar.isEnabled(), `${nome}: com a imagem, o enviar liga sem texto`);
      const miniaturas = p.locator('.conversa-lista .conversa-arquivos img');
      const jaHavia = await miniaturas.count();
      await enviar.click();
      await p.waitForFunction((n) => {
        const is = [...document.querySelectorAll('.conversa-lista .conversa-arquivos img')];
        return is.length > n && is.every((i) => i.complete && i.naturalWidth > 0);
      }, jaHavia);
      const miniatura = miniaturas.last();
      await pe.locator('.conversa-para-mandar').waitFor({ state: 'detached' });
      const caixa = await miniatura.boundingBox();
      const lista = await p.locator('.conversa-lista').boundingBox();
      assert.ok(caixa.x >= lista.x && caixa.x + caixa.width <= lista.x + lista.width + 0.5, `${nome}: a miniatura dentro da conversa (${JSON.stringify([caixa, lista])})`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado`);
      // quem estava com a conversa aberta vê a imagem sem recarregar
      await outra.p.waitForFunction((n) => document.querySelectorAll('.conversa-arquivos img').length > n, antes);
      await outra.ctx.close();
      await miniatura.scrollIntoViewIfNeeded();
      if (CAPTURAS) {
        mkdirSync(CAPTURAS, { recursive: true });
        await p.screenshot({ path: join(CAPTURAS, `conversa-com-imagem-${tela}-${modo}.png`) });
      }
      await porNoCard(p, () => p.locator('.conversa-lista .conversa-imagem-caixa').last(), nome, CAPTURAS ? (o) => p.screenshot({ path: join(CAPTURAS, `${o}-imagem-${tela}-${modo}.png`) }) : null);
      // o soltar na conversa: o "Pode soltar" dela; a imagem espera em cima do campo
      const dt = await p.evaluateHandle((fazer) => eval(fazer)('#c0392b'), IMAGEM);
      await p.locator('.conversa-lista').dispatchEvent('dragenter', { dataTransfer: dt });
      const aviso = p.locator('.soltar');
      await aviso.waitFor();
      assert.match(await aviso.textContent(), /Vai para a conversa do card/);
      await p.waitForTimeout(500);
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `aviso-de-soltar-${tela}-${modo}.png`) });
      await p.locator('.conversa-lista').dispatchEvent('drop', { dataTransfer: dt });
      await aviso.waitFor({ state: 'detached' });
      await pe.locator('.conversa-para-mandar li:not(.subindo)').waitFor();
      assert.equal(await p.locator('.cu-anexo.subindo').count(), 0, `${nome}: o solto na conversa não vai para os anexos do card`);
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `imagem-esperando-${tela}-${modo}.png`) });
      await verATelaCheia(p, enviar, nome, tela, modo);
      await verOPdf(p, enviar, nome, tela, modo);
      if (tela === 'computador' && esquema === 'light') await verOSvg(p, ctx, enviar, nome);
      assert.deepEqual(erros, [], `${nome}: sem erro na página`);
      console.log(`ok ${nome}`);
      await ctx.close();
    }
    // #530: o editor não mexe nos anexos do card: vê a marca "no card" nas imagens postas, mas não a ação
    const editor = await abrirAConversa(c, { width: 1440, height: 900 }, 'light', EDU);
    await editor.p.locator('.conversa-lista .conversa-no-card.posto').first().waitFor();
    assert.equal(await editor.p.locator('.conversa-lista').getByRole('button', { name: /no card$/ }).count(), 0, 'o editor não vê o "pôr no card"');
    await editor.ctx.close();
    console.log('ok o editor sem o "pôr no card"');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
