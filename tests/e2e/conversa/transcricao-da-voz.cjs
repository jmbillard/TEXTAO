// #531: a transcrição da mensagem de voz na conversa do card, com o n8n falso (nada sai para a rede) e o microfone falso do
// Chromium. Grava e manda a voz: enquanto o n8n não devolve, a mensagem mostra "Transcrição a caminho…" embaixo do player
// (sem refazer o player: o mesmo elemento, sem piscar); quando o texto volta, aparece no lugar, sem recarregar a conversa.
// Com o n8n fora, a linha recolhe e a voz fica sem transcrição e sem erro na página. O aviso da menção no Hoje mostra o
// começo da transcrição. No computador e no celular em pé, no claro e no escuro; nada vaza de lado.
// `NODE_PATH=$(npm root -g) PARTE=transcricao-da-voz npm run -s e2e:conversa`; com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, assentou, LIA, CHEFE } = require('../producoes/comum.cjs');
const { abrirCard } = require('../chegar.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');
const CAPTURAS = process.env.CAPTURAS || '';
const MICROFONE_FALSO = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
const FLUXO = 'http://n8n.falso/webhook/transcrever';
const TEXTO = 'Oi Lia, preciso que você confira o chroma da abertura e me diga se o selo ficou no lugar certo antes de mandar para a produção.';

/** O n8n falso: segura a resposta até o teste soltar, e anota quantos pedidos chegaram. */
function n8nFalso() {
  const estado = { pedidos: 0, soltar: null, resposta: () => Response.json({ texto: TEXTO }) };
  const buscar = async (endereco, init = {}) => {
    assert.equal(endereco, FLUXO);
    assert.equal(init.method, 'POST');
    assert.ok(init.body.get('audio'), 'o áudio vai no campo `audio`');
    estado.pedidos++;
    await new Promise((ok) => (estado.soltar = ok));
    return estado.resposta();
  };
  return { estado, buscar };
}

async function abrirAConversa(c, viewport, colorScheme) {
  const aberto = await abrir(c.navegador, c.url, { viewport, colorScheme, permissions: ['microphone'] }, 'producoes', { email: LIA });
  const { p } = aberto;
  await abrirCard(p, { claquete: 'Festa na Praça' });
  await p.getByRole('dialog').locator('.cu-area').waitFor();
  await p.locator('.conversa-do-card').waitFor({ timeout: 2000 }).catch(() => p.locator('.cu-conversa').click());
  await p.locator('.conversa-pe textarea').waitFor();
  await assentou(p);
  return aberto;
}

/** Grava 2 s pelo microfone falso, para e manda. */
async function gravarEMandar(p) {
  const pe = p.locator('.conversa-pe');
  await pe.getByRole('button', { name: 'Gravar uma mensagem de voz' }).click();
  await p.waitForFunction(() => {
    const t = document.querySelector('.gravador-de-voz-tempo')?.firstChild?.textContent ?? '';
    const [m, s] = t.trim().split(':').map(Number);
    return m * 60 + s >= 2;
  });
  await pe.getByRole('button', { name: 'Parar a gravação' }).click();
  await pe.locator('.conversa-para-mandar li.audio:not(.subindo)').waitFor();
  const antes = await p.locator('.conversa-lista .conversa-voz').count();
  await pe.getByRole('button', { name: 'Comentar' }).click();
  await p.waitForFunction((n) => document.querySelectorAll('.conversa-lista .conversa-voz').length > n, antes);
  return p.locator('.conversa-lista .conversa-voz').last();
}

const visivel = async (l) => l.isVisible();
/** O elemento tem altura de verdade (a dobra terminou de abrir ou de fechar)? */
const altura = (l) => l.evaluate((e) => e.getBoundingClientRect().height);

async function principal() {
  const n8n = n8nFalso();
  const c = await montar({ args: MICROFONE_FALSO, env: { N8N_VOZ_TRANSCREVER: FLUXO }, n8n: n8n.buscar });
  let falhou = false;
  try {
    for (const [tela, viewport] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]])
      for (const esquema of esquemasDaRodada()) {
        const nome = `${tela} ${esquema}`;
        const modo = esquema === 'light' ? 'claro' : 'escuro';
        const { ctx, p, erros } = await abrirAConversa(c, viewport, esquema);
        const capturar = CAPTURAS
          ? async (o) => {
              mkdirSync(CAPTURAS, { recursive: true });
              await p.screenshot({ path: join(CAPTURAS, `${o}-${tela}-${modo}.png`) });
            }
          : null;

        // a voz vai; o n8n ainda não devolveu: "a caminho", embaixo do player
        const antes = n8n.estado.pedidos;
        n8n.estado.soltar = null;
        const voz = await gravarEMandar(p);
        await voz.scrollIntoViewIfNeeded();
        const caminho = voz.locator('.conversa-transcricao-caminho');
        await caminho.waitFor({ state: 'visible' });
        assert.match(await caminho.textContent(), /Transcrição a caminho/, `${nome}: a mensagem diz que a transcrição está a caminho`);
        assert.equal(await visivel(voz.locator('.conversa-transcricao-texto')), false, `${nome}: sem texto ainda`);
        const aoLadoDoPlayer = await voz.evaluate((e) => {
          const player = e.querySelector('.player-de-voz').getBoundingClientRect();
          const linha = e.querySelector('.conversa-transcricao-caminho').getBoundingClientRect();
          return linha.top >= player.bottom - 0.5;
        });
        assert.ok(aoLadoDoPlayer, `${nome}: a linha fica embaixo do player`);
        assert.equal(n8n.estado.pedidos, antes + 1, `${nome}: o áudio foi ao n8n uma vez`);
        // o player que está na tela é marcado: depois do texto, é o mesmo elemento (a conversa não foi refeita nem piscou)
        await voz.locator('.player-de-voz').evaluate((e) => (e.dataset.meu = 'este'));
        if (capturar) await capturar('transcricao-a-caminho');

        // o texto volta, sem recarregar: aparece no lugar
        while (!n8n.estado.soltar) await new Promise((ok) => setTimeout(ok, 20));
        n8n.estado.soltar();
        const texto = voz.locator('.conversa-transcricao-texto');
        // nesta mensagem: a do aparelho anterior, no mesmo card, já tem este texto
        await p.waitForFunction(([e, t]) => e.textContent.trim() === t && e.closest('.artes-dobra').getBoundingClientRect().height > 10, [await texto.elementHandle(), TEXTO]);
        await assentou(p);
        assert.equal((await texto.textContent()).trim(), TEXTO, `${nome}: o texto da transcrição`);
        assert.equal(await visivel(caminho), false, `${nome}: o "a caminho" saiu`);
        assert.equal(await altura(caminho.locator('xpath=ancestor::div[contains(@class,"artes-dobra")]')), 0, `${nome}: a linha "a caminho" recolheu`);
        assert.equal(await voz.locator('.player-de-voz[data-meu="este"]').count(), 1, `${nome}: o player é o mesmo, sem refazer`);
        const caixa = await texto.boundingBox();
        const lista = await p.locator('.conversa-lista').boundingBox();
        assert.ok(caixa.x >= lista.x && caixa.x + caixa.width <= lista.x + lista.width + 0.5, `${nome}: o texto dentro da conversa`);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola de lado`);
        if (capturar) await capturar('transcricao-pronta');
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }

    // o n8n fora: a linha "a caminho" recolhe, a voz fica sem transcrição e sem erro
    {
      const { ctx, p, erros } = await abrirAConversa(c, { width: 1440, height: 900 }, 'light');
      n8n.estado.resposta = () => new Response('quebrou', { status: 500 });
      n8n.estado.soltar = null;
      const voz = await gravarEMandar(p);
      await voz.locator('.conversa-transcricao-caminho').waitFor({ state: 'visible' });
      while (!n8n.estado.soltar) await new Promise((ok) => setTimeout(ok, 20));
      n8n.estado.soltar();
      await p.waitForFunction(() => {
        const l = [...document.querySelectorAll('.conversa-lista .conversa-voz')].at(-1)?.querySelector('.conversa-transcricao-caminho')?.closest('.artes-dobra');
        return l && l.getBoundingClientRect().height === 0;
      });
      assert.equal(await voz.locator('.conversa-transcricao-texto').evaluate((e) => e.textContent), '', 'n8n fora: sem texto');
      assert.equal(await voz.locator('.player-de-voz').isVisible(), true, 'n8n fora: a voz continua tocando');
      assert.deepEqual(erros, [], 'n8n fora: sem erro na página');
      console.log('ok n8n fora');
      await ctx.close();
    }

    // o aviso da menção no Hoje mostra o começo da transcrição
    {
      n8n.estado.resposta = () => Response.json({ texto: TEXTO });
      n8n.estado.soltar = null;
      const id = c.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Festa na Praça%').id;
      const h = { 'cf-access-authenticated-user-email': CHEFE };
      const subida = await fetch(`${c.api}/producoes/${encodeURIComponent(id)}/conversa/arquivo`, { method: 'POST', body: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]), headers: { ...h, 'content-type': 'application/octet-stream', 'x-arquivo': 'voz-08-12-14h05.weba', 'x-duracao': '42300' } });
      assert.equal(subida.status, 201);
      const { arquivo } = await subida.json();
      while (!n8n.estado.soltar) await new Promise((ok) => setTimeout(ok, 20));
      n8n.estado.soltar();
      const cm = await fetch(`${c.api}/producoes/${encodeURIComponent(id)}/conversa`, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ texto: '@Lia Moraes ouve esta', arquivos: [arquivo.id] }) });
      assert.equal(cm.status, 201);
      for (const esquema of esquemasDaRodada()) {
        const modo = esquema === 'light' ? 'claro' : 'escuro';
        const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 1440, height: 900 }, colorScheme: esquema }, 'hoje', { email: LIA });
        const aviso = p.locator('.hoje-aviso[data-tipo="mencao"], .aviso-curto[data-tipo="mencao"]', { hasText: 'ouve esta' });
        await aviso.waitFor();
        await assentou(p);
        const frase = (await aviso.locator('.hoje-aviso-frase, .aviso-curto-frase').textContent()).replace(/\s+/g, ' ').trim();
        assert.match(frase, /mensagem de voz, 0:42: “Oi Lia, preciso que você confira o chroma da abertura/, `hoje ${modo}: o aviso mostra o começo da transcrição (${frase})`);
        assert.ok(!frase.includes('produção.'), `hoje ${modo}: só o começo, não o texto inteiro`);
        if (CAPTURAS) {
          mkdirSync(CAPTURAS, { recursive: true });
          await aviso.screenshot({ path: join(CAPTURAS, `aviso-da-mencao-${modo}.png`) });
        }
        assert.deepEqual(erros, [], `hoje ${modo}: sem erro na página`);
        await ctx.close();
      }
      console.log('ok aviso da menção');
    }
    console.log('ok transcrição da voz');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
}

module.exports = { rodar: principal };
