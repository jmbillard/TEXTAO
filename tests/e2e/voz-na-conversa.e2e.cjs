// #529: a mensagem de voz na conversa do card, com o microfone falso do Chromium. O toque no microfone começa a gravar,
// com a bolinha e o tempo correndo em cima do campo, e o enviar espera; outro toque para. A gravação espera em cima do
// campo com o player: ouve (o tempo vira o que falta) e manda. No comentário, o player toca a voz servida para tocar na
// página (inline, nosniff), com a duração gravada. O × descarta a gravação. Com o microfone negado, o aviso aparece ao
// lado do microfone e o campo continua mandando texto. No computador e no celular em pé (o campo com o clipe, o
// microfone e o enviar cabe em 390 px), no claro e no escuro; nada vaza de lado.
// #530: põe a mensagem de voz no card (a ação ao lado do player, a marca "no card", o anexo na lista do card, tirar e
// pôr de novo sem duplicar).
// `NODE_PATH=$(npm root -g) npm run -s e2e:voz-na-conversa`; com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, cardDe, assentou, LIA } = require('./producoes/comum.cjs');
const { porNoCard } = require('./producoes/por-no-card.cjs');
const CAPTURAS = process.env.CAPTURAS || '';
const MICROFONE_FALSO = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];

/** Abre o card da Festa na Praça com a conversa aberta. `negar`: o navegador recusa o microfone. */
async function abrirAConversa(c, viewport, colorScheme, { negar = false } = {}) {
  const aberto = await abrir(c.navegador, c.url, { viewport, colorScheme, ...(negar ? {} : { permissions: ['microphone'] }) }, '#/designer/producoes', { email: LIA });
  const { p, ctx } = aberto;
  if (negar) {
    await ctx.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await p.reload();
  }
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

const segundos = (t) => {
  const [m, s] = t.trim().split(':').map(Number);
  return m * 60 + s;
};

/** O clipe, o microfone, o campo e o enviar numa linha só, dentro do pé, sem nada rolando de lado. */
async function campoNumaLinha(p, nome) {
  const pe = await p.locator('.conversa-pe').boundingBox();
  const caixas = await p.locator('.conversa-pe .caixa-de-comentario-campo > *').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
  assert.equal(caixas.length, 4, `${nome}: o clipe, o microfone, o campo e o enviar`);
  const base = caixas[0].bottom;
  for (const c of caixas) {
    assert.ok(Math.abs(c.bottom - base) < 1, `${nome}: tudo na mesma linha (${JSON.stringify(caixas)})`);
    assert.ok(c.left >= pe.x - 0.5 && c.right <= pe.x + pe.width + 0.5, `${nome}: dentro do pé`);
  }
  assert.ok(caixas[2].width >= 120, `${nome}: o campo com lugar para escrever (${caixas[2].width} px)`);
  assert.ok(caixas[2].height <= 44, `${nome}: o campo vazio numa linha só (${caixas[2].height} px)`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado`);
}

/** Grava pelo microfone falso até o tempo correr `ate` segundos e para; devolve o que espera em cima do campo. */
async function gravar(p, nome, ate, capturar) {
  const pe = p.locator('.conversa-pe');
  await pe.getByRole('button', { name: 'Gravar uma mensagem de voz' }).click();
  const faixa = pe.locator('.gravador-de-voz');
  await faixa.waitFor();
  assert.ok(await faixa.locator('.bolinha-estado.gravando').isVisible(), `${nome}: a bolinha da gravação`);
  assert.match(await faixa.textContent(), /Gravando/, `${nome}: o "Gravando"`);
  assert.equal(await pe.getByRole('button', { name: 'Comentar' }).isDisabled(), true, `${nome}: gravando, o enviar espera`);
  await p.waitForFunction((s) => {
    const t = document.querySelector('.gravador-de-voz-tempo')?.firstChild?.textContent ?? '';
    const [m, ss] = t.trim().split(':').map(Number);
    return m * 60 + ss >= s;
  }, ate);
  assert.match(await faixa.textContent(), /de 5:00/, `${nome}: o limite à vista`);
  await campoNumaLinha(p, `${nome} gravando`);
  if (capturar) await capturar('gravando');
  await pe.getByRole('button', { name: 'Parar a gravação' }).click();
  await faixa.waitFor({ state: 'detached' });
  const esperando = pe.locator('.conversa-para-mandar li.audio:not(.subindo)');
  await esperando.waitFor();
  return esperando;
}

/** Toca o player até o áudio andar e confere que o tempo virou o que falta (menor que a duração). */
async function tocar(player, nome) {
  const total = segundos(await player.locator('.player-de-voz-tempo').textContent());
  await player.getByRole('button', { name: 'Tocar' }).click();
  await player.locator('audio').evaluate(
    (a) =>
      new Promise((ok) => {
        const andou = () => a.currentTime > 1.1 && (a.removeEventListener('timeupdate', andou), ok());
        if (!andou()) a.addEventListener('timeupdate', andou);
      }),
  );
  assert.ok(await player.evaluate((e) => e.classList.contains('tocando')), `${nome}: o player tocando`);
  assert.ok(await player.getByRole('button', { name: 'Pausar' }).isVisible(), `${nome}: tocando, o botão pausa`);
  const falta = segundos(await player.locator('.player-de-voz-tempo').textContent());
  assert.ok(falta < total, `${nome}: tocando, o tempo é o que falta (${falta} de ${total})`);
  const andou = await player.locator('.player-de-voz-barra').evaluate((b) => Number(b.value));
  assert.ok(andou > 0, `${nome}: a barra anda`);
  return total;
}

(async () => {
  const c = await montar({ args: MICROFONE_FALSO });
  let falhou = false;
  try {
    for (const [tela, viewport] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]])
      for (const esquema of ['light', 'dark']) {
        const nome = `${tela} ${esquema}`;
        const modo = esquema === 'light' ? 'claro' : 'escuro';
        const capturar = CAPTURAS
          ? async (o) => {
              mkdirSync(CAPTURAS, { recursive: true });
              await p.screenshot({ path: join(CAPTURAS, `${o}-${tela}-${modo}.png`) });
            }
          : null;
        const { ctx, p, erros } = await abrirAConversa(c, viewport, esquema);
        const pe = p.locator('.conversa-pe');
        await campoNumaLinha(p, nome);
        // o × descarta a gravação (uma vez basta)
        if (tela === 'computador' && esquema === 'light') {
          const descartada = await gravar(p, `${nome} descartar`, 1);
          await descartada.getByRole('button', { name: 'Descartar a mensagem de voz' }).click();
          await pe.locator('.conversa-para-mandar').waitFor({ state: 'detached' });
        }
        // grava, ouve antes de mandar e manda
        const esperando = await gravar(p, nome, 3, capturar);
        const total = await tocar(esperando.locator('.player-de-voz'), `${nome} antes de mandar`);
        assert.ok(total >= 3 && total <= 5, `${nome}: a duração da gravação (${total} s)`);
        if (capturar) await capturar('ouvindo-antes-de-mandar');
        await esperando.getByRole('button', { name: 'Pausar' }).click();
        const players = p.locator('.conversa-lista .conversa-audio');
        const jaHavia = await players.count();
        await pe.getByRole('button', { name: 'Comentar' }).click();
        await p.waitForFunction((n) => document.querySelectorAll('.conversa-lista .conversa-audio').length > n, jaHavia);
        await pe.locator('.conversa-para-mandar').waitFor({ state: 'detached' });
        const naConversa = players.last();
        await naConversa.scrollIntoViewIfNeeded();
        const player = naConversa.locator('.player-de-voz');
        assert.equal(segundos(await player.locator('.player-de-voz-tempo').textContent()), total, `${nome}: a duração gravada no comentário`);
        assert.equal(await naConversa.locator('audio[controls]').count(), 0, `${nome}: sem o player cru do navegador`);
        const caminho = await player.locator('audio').getAttribute('src');
        const cabecalhos = await p.evaluate(async (c) => Object.fromEntries((await fetch(c)).headers), caminho);
        assert.match(cabecalhos['content-type'], /^audio\//, `${nome}: a voz vai como áudio`);
        assert.match(cabecalhos['content-disposition'], /^inline; /, `${nome}: a voz toca na página`);
        assert.equal(cabecalhos['x-content-type-options'], 'nosniff', `${nome}: sem o navegador adivinhar o tipo`);
        const caixa = await player.boundingBox();
        const lista = await p.locator('.conversa-lista').boundingBox();
        assert.ok(caixa.x >= lista.x && caixa.x + caixa.width <= lista.x + lista.width + 0.5, `${nome}: o player dentro da conversa`);
        await tocar(player, `${nome} na conversa`);
        if (capturar) await capturar('mensagem-com-player');
        await player.getByRole('button', { name: 'Pausar' }).click();
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado com o player`);
        await porNoCard(p, () => p.locator('.conversa-lista .conversa-audio').last(), nome, capturar && ((o) => capturar(`${o}-voz`)));
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();

        // o microfone negado: o aviso ao lado do microfone, e o campo continua mandando
        const negado = await abrirAConversa(c, viewport, esquema, { negar: true });
        const peNegado = negado.p.locator('.conversa-pe');
        await peNegado.getByRole('button', { name: 'Gravar uma mensagem de voz' }).click();
        const aviso = peNegado.locator('.gravador-de-voz-aviso');
        await aviso.waitFor();
        assert.match(await aviso.textContent(), /Sem acesso ao microfone/, `${nome}: o aviso do microfone negado`);
        assert.ok(await aviso.isVisible(), `${nome}: o aviso à vista`);
        if (CAPTURAS) await negado.p.screenshot({ path: join(CAPTURAS, `microfone-negado-${tela}-${modo}.png`) });
        await peNegado.locator('textarea').fill('sem microfone, por escrito');
        await peNegado.getByRole('button', { name: 'Comentar' }).click();
        await negado.p.locator('.conversa-lista', { hasText: 'sem microfone, por escrito' }).waitFor();
        await aviso.getByRole('button', { name: 'Fechar o aviso' }).click();
        await aviso.waitFor({ state: 'detached' });
        assert.deepEqual(negado.erros, [], `${nome}: sem erro na página com o microfone negado`);
        await negado.ctx.close();
        console.log(`ok ${nome}`);
      }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
