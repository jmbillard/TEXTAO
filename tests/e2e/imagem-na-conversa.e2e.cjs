// #526: a imagem na conversa do card. Cola uma imagem (Ctrl+V) no campo de comentar, espera ela subir, manda sem texto e
// confere a miniatura no comentário (carregada do servidor), também na tela de quem já estava com a conversa aberta, sem
// recarregar. Solta outra na conversa, com o "Pode soltar" dela, e ela espera em cima do campo. No computador e no celular
// em pé, no claro e no escuro; nada vaza de lado.
// `NODE_PATH=$(npm root -g) npm run -s e2e:imagem-na-conversa`; com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, cardDe, assentou, LIA, CHEFE } = require('./producoes/comum.cjs');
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
  if (!(await p.locator('.conversa-do-card').count())) await p.locator('.cu-conversa').click();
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
      assert.ok(await pe.getByRole('button', { name: 'Mandar uma imagem' }).isVisible(), `${nome}: o clipe ao lado do campo`);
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
      assert.deepEqual(erros, [], `${nome}: sem erro na página`);
      console.log(`ok ${nome}`);
      await ctx.close();
    }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
