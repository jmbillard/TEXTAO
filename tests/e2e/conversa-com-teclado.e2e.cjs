// A conversa do card com o teclado do celular aberto: o campo de escrever e a barra dele (o clipe, o microfone e o
// enviar) ficam logo acima do teclado, e a última mensagem logo acima do campo. Ao abrir a conversa (o campo já vem com
// o foco), ao tocar no campo depois de fechar o teclado e ao girar o aparelho. No iPhone e no Pixel emulados pelo
// Chromium; o teclado é imitado pelo visualViewport, que encolhe pelo que ele cobre (e, no iPhone, a página pode ser
// empurrada para cima: o offsetTop). Nada disso é um iPhone de verdade.
// `NODE_PATH=$(npm root -g) npm run -s e2e:conversa-com-teclado`; com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, cardDe, assentou, devices, LIA } = require('./producoes/comum.cjs');
const CAPTURAS = process.env.CAPTURAS || '';

/** O teclado imitado: window.__teclado(px, empurrou) encolhe o visualViewport pelo que ele cobre; 0 fecha. */
function imitarTeclado() {
  const vv = new EventTarget();
  let coberto = 0;
  let empurrou = 0;
  Object.defineProperties(vv, {
    height: { get: () => innerHeight - coberto - empurrou },
    width: { get: () => innerWidth },
    offsetTop: { get: () => empurrou },
    offsetLeft: { get: () => 0 },
    pageTop: { get: () => empurrou },
    pageLeft: { get: () => 0 },
    scale: { get: () => 1 },
  });
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  // o desenho do teclado, para as capturas (não recebe toque)
  const desenho = document.createElement('div');
  desenho.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;pointer-events:none;background:#8e8e93e6;color:#fff;font:600 15px system-ui;display:grid;place-items:center';
  desenho.textContent = 'teclado';
  window.__teclado = (px, emp = 0) => {
    coberto = px;
    empurrou = px ? emp : 0;
    desenho.style.height = `${px}px`;
    if (px && !desenho.isConnected) document.documentElement.append(desenho);
    if (!px) desenho.remove();
    vv.dispatchEvent(new Event('resize'));
    vv.dispatchEvent(new Event('scroll'));
  };
}

async function abrirAConversa(c, aparelho) {
  const { isMobile, hasTouch, viewport, deviceScaleFactor, userAgent } = devices[aparelho];
  const aberto = await abrir(c.navegador, c.url, { isMobile, hasTouch, viewport, deviceScaleFactor: CAPTURAS ? 2 : deviceScaleFactor, userAgent }, '#/designer/producoes', { email: LIA });
  const { p, ctx } = aberto;
  await ctx.addInitScript(imitarTeclado);
  await p.reload();
  const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
  await p.locator('.prod-bloco').first().waitFor();
  if (await sp.count()) await sp.click();
  const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
  await festa.scrollIntoViewIfNeeded();
  await festa.click();
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  await p.locator('.conversa-do-card').waitFor({ timeout: 2000 }).catch(() => p.locator('.cu-conversa').click());
  await p.locator('.conversa-pe textarea').waitFor();
  await assentou(p);
  return aberto;
}

/** Abre o teclado imitado e espera o painel assentar. */
async function teclado(p, px, empurrou = 0) {
  await p.evaluate(([a, b]) => window.__teclado(a, b), [px, empurrou]);
  await assentou(p);
}

/** O campo, o clipe, o microfone e o enviar na parte que o teclado deixa, colados no teclado; a última mensagem logo
    acima do campo, à vista. */
async function acimaDoTeclado(p, nome) {
  const m = await p.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect().toJSON();
    const vv = window.visualViewport;
    const lista = document.querySelector('.conversa-lista');
    const fios = lista.querySelectorAll('.conversa-fio');
    return {
      topo: vv.offsetTop,
      fundo: vv.offsetTop + vv.height,
      foco: document.activeElement?.matches('.conversa-pe textarea') ?? false,
      pe: r('.conversa-pe'),
      campo: r('.conversa-pe textarea'),
      clipe: r('.conversa-pe .caixa-de-comentario-clipe'),
      voz: r('.conversa-pe [aria-label="Gravar uma mensagem de voz"]'),
      enviar: r('.conversa-pe .caixa-de-comentario-campo > :last-child'),
      lista: lista.getBoundingClientRect().toJSON(),
      falta: lista.scrollHeight - lista.clientHeight - lista.scrollTop,
      ultima: fios[fios.length - 1]?.getBoundingClientRect().toJSON(),
    };
  });
  const sit = JSON.stringify({ topo: m.topo, fundo: m.fundo, pe: m.pe, campo: m.campo, lista: m.lista, falta: m.falta });
  for (const [qual, c] of [['o campo', m.campo], ['o clipe', m.clipe], ['o microfone', m.voz], ['o enviar', m.enviar]]) {
    assert.ok(c, `${nome}: ${qual} existe`);
    assert.ok(c.top >= m.topo - 0.5 && c.bottom <= m.fundo + 0.5, `${nome}: ${qual} à vista, acima do teclado (${JSON.stringify(c)}; ${sit})`);
  }
  assert.ok(m.pe.bottom <= m.fundo + 0.5 && m.pe.bottom >= m.fundo - 40, `${nome}: o pé colado no teclado (${sit})`);
  assert.ok(m.lista.top >= m.topo - 0.5, `${nome}: o topo da conversa à vista (${sit})`);
  assert.ok(m.falta <= 2, `${nome}: a conversa no fim, a última mensagem logo acima do campo (${sit})`);
  assert.ok(m.ultima, `${nome}: há mensagens`);
  assert.ok(m.ultima.bottom <= m.pe.top + 0.5 && m.ultima.bottom > m.lista.top, `${nome}: a última mensagem à vista acima do campo (${JSON.stringify(m.ultima)}; ${sit})`);
  return m;
}

/** #547: o que está escrito no campo (o texto, o cursor) e o arquivo que espera para ir junto continuam depois de girar
    o aparelho, em pé, deitado e em pé de novo; o campo é o mesmo, não um criado de novo. */
async function rascunhoAoGirar(p, aparelho, deitado, campo) {
  const texto = 'Um rascunho que não pode sumir';
  const cursor = 11;
  await campo.fill(texto);
  await campo.evaluate((el, k) => el.setSelectionRange(k, k), cursor);
  await p.locator('.conversa-pe input[type="file"]').setInputFiles({ name: 'rascunho.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%fictício\n') });
  await p.locator('.conversa-pe .conversa-para-mandar li.arquivo:not(.subindo)').waitFor();
  await campo.evaluate((el) => (el.dataset.mesmo = 'sim'));
  const conferir = async (onde) => {
    const m = await campo.evaluate((el) => ({ valor: el.value, cursor: el.selectionStart, fim: el.selectionEnd, mesmo: el.dataset.mesmo }));
    assert.equal(m.valor, texto, `${aparelho} ${onde}: o texto do campo continua`);
    assert.deepEqual([m.cursor, m.fim], [cursor, cursor], `${aparelho} ${onde}: o cursor continua`);
    assert.equal(m.mesmo, 'sim', `${aparelho} ${onde}: o campo é o mesmo, não um criado de novo`);
    assert.equal(await p.locator('.conversa-pe .conversa-para-mandar li.arquivo').count(), 1, `${aparelho} ${onde}: o arquivo espera para ir junto`);
    assert.match(await p.locator('.conversa-pe .conversa-para-mandar').textContent(), /rascunho\.pdf/, `${aparelho} ${onde}: o arquivo é o mesmo`);
  };
  await p.setViewportSize(devices[deitado].viewport);
  await assentou(p);
  await conferir('deitado');
  await p.setViewportSize(devices[aparelho].viewport);
  await assentou(p);
  await conferir('em pé de novo');
}

(async () => {
  const c = await montar();
  let falhou = false;
  try {
    for (const [aparelho, deitado, px, pxDeitado] of [
      ['iPhone 13', 'iPhone 13 landscape', 336, 200],
      ['Pixel 7', 'Pixel 7 landscape', 330, 190],
    ]) {
      const capturar = CAPTURAS
        ? async (o) => {
            mkdirSync(CAPTURAS, { recursive: true });
            await p.screenshot({ path: join(CAPTURAS, `${o}-${aparelho.replace(/ /g, '-').toLowerCase()}.png`) });
          }
        : null;
      const { ctx, p, erros } = await abrirAConversa(c, aparelho);
      // uma conversa mais alta que a tela (a cada aparelho, mais seis)
      const campo = p.locator('.conversa-pe textarea');
      for (let i = 1; i <= 6; i++) {
        const n = await p.locator('.conversa-lista .conversa-fio').count();
        await campo.fill(`${aparelho}: o comentário ${i}, com texto bastante para ocupar duas linhas na conversa`);
        await p.locator('.conversa-pe').getByRole('button', { name: 'Comentar' }).click();
        await p.waitForFunction((k) => document.querySelectorAll('.conversa-lista .conversa-fio').length > k, n);
      }
      // fecha e abre de novo a conversa, agora comprida: ao abrir, o campo vem com o foco e o teclado sobe
      await p.locator('.conversa-voltar').click();
      await p.locator('.conversa-do-card').waitFor({ state: 'detached' });
      await p.locator('.cu-conversa').click();
      await campo.waitFor();
      await assentou(p);
      const aoAbrir = await acimaDoTeclado(p, `${aparelho} sem teclado`);
      assert.ok(aoAbrir.foco, `${aparelho}: o campo abre com o foco`);
      await teclado(p, px);
      if (capturar) await capturar('teclado-ao-abrir');
      await acimaDoTeclado(p, `${aparelho} com o teclado ao abrir`);
      // o que se digita fica à vista
      await campo.fill('Uma linha\noutra linha\ne mais uma, para crescer o campo');
      await assentou(p);
      await acimaDoTeclado(p, `${aparelho} digitando`);
      // o iPhone empurra a página para cima ao focar: a conversa acompanha a parte visível
      if (aparelho.startsWith('iPhone')) {
        await teclado(p, px, 120);
        await acimaDoTeclado(p, `${aparelho} com a página empurrada`);
      }
      // fecha o teclado: o pé volta para o fundo da tela; tocar no campo abre de novo
      await teclado(p, 0);
      const fechado = await acimaDoTeclado(p, `${aparelho} sem teclado de novo`);
      assert.ok(Math.abs(fechado.fundo - (await p.evaluate(() => innerHeight))) < 1, `${aparelho}: sem teclado, a tela toda`);
      await campo.tap();
      await teclado(p, px);
      await acimaDoTeclado(p, `${aparelho} tocando no campo`);
      // gira o aparelho com o teclado aberto
      // (girar troca o painel pela gaveta do tablet e o campo nasce de novo, sem o foco: a pessoa toca nele)
      await p.setViewportSize(devices[deitado].viewport);
      await assentou(p);
      await teclado(p, 0);
      await campo.tap();
      await teclado(p, pxDeitado);
      if (capturar) await capturar('teclado-deitado');
      await acimaDoTeclado(p, `${aparelho} deitado`);
      await p.setViewportSize(devices[aparelho].viewport);
      await teclado(p, 0);
      await campo.tap();
      await teclado(p, px);
      await acimaDoTeclado(p, `${aparelho} em pé de novo`);
      await rascunhoAoGirar(p, aparelho, deitado, campo);
      assert.deepEqual(erros, [], `${aparelho}: sem erro na página`);
      await ctx.close();
      console.log(`ok ${aparelho}`);
    }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
