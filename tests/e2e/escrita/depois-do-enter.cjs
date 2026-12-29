// Ponta a ponta do texto digitado logo depois do Enter no Novo roteiro: nenhuma tecla se perde nem cai no lugar errado.
// Rodado à parte do vitest: `PARTE=depois-do-enter npm run e2e:escrita`.
//
// A Marina escreve a claquete na linha, aperta Enter e segue digitando sem olhar a tela, a 15, 60 e 120 ms por tecla, com
// o servidor normal, 3 s atrasado, fora do ar e recusando, no computador e no celular (390 px, com toque). O texto tem de
// ficar inteiro na folha e no servidor, num roteiro só, com a primeira versão no histórico. Também: o acento em
// composição, o colar, o desfazer, o colega que abre o roteiro logo que ele nasce, a volta à claquete com o servidor fora
// do ar, o Enter segurado (no botão, na linha e no Título) e a letra logo depois do Enter no Título.
//
// `SO=trecho` roda só os casos com o trecho no nome. Nomes e e-mails fictícios. Precisa do Playwright com o Chromium,
// instalado globalmente: NODE_PATH=$(npm root -g) PARTE=depois-do-enter npm run e2e:escrita
const assert = require('node:assert/strict');
const { LIA, MARINA, TECLA, semEsperar, subirEscrita } = require('./comum.cjs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=depois-do-enter npm run e2e:escrita');
  process.exit(2);
}

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }, { id: 'recR2', fields: { redator: 'Lia Moraes', email: LIA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const VOCAB = { programas: [{ nome: 'Flor de Sal', chaves: ['FLOR DE SAL'], categoria: 'Novelas' }], redatores: [], editores: [], pauta: [] };
const RITMOS = [15, 60, 120];
const APARELHOS = {
  computador: { viewport: { width: 1440, height: 900 } },
  celular: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
};
const PEDIDO_DE_CRIAR = (u) => u.pathname === '/api/roteiros-escritos';

/** O texto como as teclas dele (o acento já composto, como no teclado do celular). */
const letras = (texto) => [...texto].map((c) => ({ key: c, text: c, windowsVirtualKeyCode: /[a-z0-9 ]/i.test(c) ? c.toUpperCase().charCodeAt(0) : 0 }));
// o Backspace e o Enter no meio: os dois também têm de chegar na ordem
const TECLAS = [TECLA.enter, ...letras('HOJE TEM ESTREIA NA CIDADEX'), TECLA.apagar, TECLA.enter, ...letras('amanhã é outro dia, à noite')];
const TEXTO = ['HOJE TEM ESTREIA NA CIDADE', 'amanhã é outro dia, à noite'];

/** Como o servidor responde ao criar. `volta`: o que põe o servidor no lugar, depois de o teste conferir a falha. */
const SERVIDORES = {
  normal: async () => null,
  'com 3 s de atraso': async (p) => {
    await p.route((u) => u.pathname.startsWith('/api/roteiros'), async (r) => {
      await new Promise((ok) => setTimeout(ok, 3000));
      await r.continue().catch(() => {});
    });
    return null;
  },
  'fora do ar': async (p) => {
    await p.route(PEDIDO_DE_CRIAR, (r) => (r.request().method() === 'POST' ? r.abort('connectionrefused') : r.continue()));
    return () => p.unroute(PEDIDO_DE_CRIAR);
  },
  recusando: async (p) => {
    await p.route(PEDIDO_DE_CRIAR, (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ erro: 'Quem começa um roteiro é quem tem a permissão de escrever roteiros.' }) }) : r.continue()));
    return () => p.unroute(PEDIDO_DE_CRIAR);
  },
};

const trechos = (p) => p.evaluate(() => (document.querySelector('.texto-escrita')?.editor?.getJSON().content ?? []).map((t) => (t.content ?? []).map((x) => x.text ?? '').join('')));
const cabecalhos = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });
const noServidor = async (s, caminho, email = MARINA) => (await fetch(`${s.api}/${caminho}`, { headers: cabecalhos(email) })).json();
const idAberto = (p) => p.evaluate(() => decodeURIComponent(/#\/roteiros\/([^/]+)/.exec(location.hash)?.[1] ?? ''));

async function pagina(navegador, s, aparelho = 'computador', email = MARINA) {
  const ctx = await navegador.newContext({ ...APARELHOS[aparelho], extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, permissions: ['clipboard-read', 'clipboard-write'] });
  // o WebSocket do navegador não leva o cabeçalho: o servidor do teste lê o e-mail do cookie
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  // com a máquina cheia de testes, a primeira tela demora
  ctx.setDefaultTimeout(90_000);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  return { ctx, p, erros, cdp: await ctx.newCDPSession(p) };
}

async function naEtapa(p, s, linha) {
  await p.goto(`${s.url}#/roteiros/novo`);
  await p.waitForSelector('.etapa-linha-campo');
  await p.keyboard.type(linha);
  await p.waitForFunction((l) => document.querySelector('.etapa-linha-campo').value === l, linha);
}

const salvo = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 60_000 });

/** O texto está inteiro na folha e no servidor, num roteiro só, com a primeira versão no histórico. */
async function conferir(p, s, linha, esperado) {
  await salvo(p);
  assert.deepEqual(await trechos(p), esperado);
  const id = await idAberto(p);
  const guardado = await noServidor(s, `roteiros/${id}`);
  assert.deepEqual(guardado.doc.content.map((t) => (t.content ?? []).map((x) => x.text ?? '').join('')), esperado);
  const nome = `(${/CASO\d+/.exec(linha)[0]})`;
  assert.ok(guardado.meta.titulo.includes(nome), `o título com a claquete: ${guardado.meta.titulo}`);
  const lista = (await noServidor(s, 'roteiros-escritos')).roteiros.filter((r) => r.meta.titulo.includes(nome));
  assert.deepEqual(lista.map((r) => r.id), [id], 'um roteiro só com esta claquete');
  const versoes = await noServidor(s, `roteiros/${id}/versoes`);
  assert.equal(versoes.at(-1).motivo, 'começou', 'a primeira versão ficou no histórico');
  assert.equal((await p.evaluate(() => document.querySelector('.folha-escrita-titulo').value)), guardado.meta.titulo);
}

let conta = 0;
/** Uma claquete só deste caso, para achar o roteiro dele na lista. */
const claqueteNova = () => `FLOR DE SAL CASO${++conta} 7/1 30s RJ`;

const casos = [];
const caso = (nome, rodar) => casos.push({ nome, rodar });

for (const aparelho of Object.keys(APARELHOS))
  for (const [servidor, armar] of Object.entries(SERVIDORES))
    for (const ritmo of RITMOS)
      caso(`${aparelho}, servidor ${servidor}, ${ritmo} ms por tecla`, async (navegador, s) => {
        const { ctx, p, erros, cdp } = await pagina(navegador, s, aparelho);
        const linha = claqueteNova();
        await naEtapa(p, s, linha);
        const volta = await armar(p);
        // o aviso sai sozinho antes de quem digita devagar terminar: espera por ele desde já
        const aviso = volta && p.locator('.aviso').first().waitFor();
        await semEsperar(cdp, TECLAS, ritmo);
        await p.waitForFunction((n) => document.querySelector('.texto-escrita')?.editor?.getText().length >= n, TEXTO.join('').length, { timeout: 5000 }).catch(() => {});
        assert.deepEqual(await trechos(p), TEXTO, 'o texto na folha');
        if (volta) {
          await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]');
          await aviso;
          await volta();
        }
        await conferir(p, s, linha, TEXTO);
        assert.deepEqual(erros, []);
        await ctx.close();
      });

caso('o toque no Seguir', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s, 'celular');
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await p.getByRole('button', { name: 'Seguir para a decupagem' }).tap();
  await semEsperar(cdp, TECLAS.slice(1), 15);
  await conferir(p, s, linha, TEXTO);
  await ctx.close();
});

caso('o acento em composição logo depois do Enter', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await SERVIDORES['com 3 s de atraso'](p);
  const criou = p.waitForResponse((r) => PEDIDO_DE_CRIAR(new URL(r.url())) && r.request().method() === 'POST');
  const enviadas = [];
  const mandar = (metodo, dados) => enviadas.push(cdp.send(metodo, dados));
  mandar('Input.dispatchKeyEvent', { type: 'keyDown', ...TECLA.enter });
  mandar('Input.dispatchKeyEvent', { type: 'keyUp', ...TECLA.enter });
  // o acento e a letra: ´ a, ~ a, ' c
  for (const [acento, letra] of [['´', 'á'], ['~', 'ã'], ['´', 'ç']]) {
    mandar('Input.imeSetComposition', { text: acento, selectionStart: 1, selectionEnd: 1 });
    await new Promise((ok) => setTimeout(ok, 60));
    mandar('Input.insertText', { text: letra });
    await new Promise((ok) => setTimeout(ok, 60));
  }
  await Promise.all(enviadas);
  assert.deepEqual(await trechos(p), ['áãç']);
  // a composição que ainda está aberta quando o roteiro nasce e a sala entra
  await cdp.send('Input.imeSetComposition', { text: '´', selectionStart: 1, selectionEnd: 1 });
  await criou;
  await p.waitForTimeout(300);
  await cdp.send('Input.insertText', { text: 'é' });
  await conferir(p, s, linha, ['áãçé']);
  await ctx.close();
});

caso('o colar logo depois do Enter, e o desfazer', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await p.evaluate(() => navigator.clipboard.writeText('A ESTREIA É HOJE'));
  await semEsperar(cdp, [TECLA.enter], 15);
  const colando = cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...TECLA.ctrl('v'), commands: ['paste'] });
  await colando;
  await semEsperar(cdp, letras(' sim'), 15);
  await conferir(p, s, linha, ['A ESTREIA É HOJE sim']);
  // o desfazer tira o que se escreveu e para na folha em branco; o refazer devolve
  for (let i = 0; i < 6; i++) await p.keyboard.press('Control+z');
  assert.deepEqual(await trechos(p), ['']);
  for (let i = 0; i < 6; i++) await p.keyboard.press('Control+Shift+z');
  await conferir(p, s, linha, ['A ESTREIA É HOJE sim']);
  await ctx.close();
});

caso('o colega que abre o roteiro logo que ele nasce', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const lia = await pagina(navegador, s, 'computador', LIA);
  await lia.p.goto(`${s.url}#/roteiros`);
  await lia.p.waitForSelector('.barra-topo');
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  // o roteiro nasce, mas a sala da Marina demora: a Lia chega antes do texto dela
  let soltar;
  const presa = new Promise((ok) => (soltar = ok));
  await p.route(PEDIDO_DE_CRIAR, async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    const resposta = await r.fetch();
    await presa;
    await r.fulfill({ response: resposta });
  });
  await semEsperar(cdp, TECLAS, 15);
  assert.deepEqual(await trechos(p), TEXTO);
  const id = await idAberto(p);
  await lia.p.goto(`${s.url}#/roteiros/${id}`);
  await lia.p.waitForSelector('.folha-escrita');
  await lia.p.waitForTimeout(1500);
  soltar();
  await conferir(p, s, linha, TEXTO);
  await lia.p.waitForFunction(() => document.querySelector('.texto-escrita')?.editor?.getText().includes('outro dia'));
  assert.deepEqual(await trechos(lia.p), TEXTO);
  // os dois escrevem
  await lia.p.waitForSelector('.folha-escrita:not(.chegando)');
  await lia.p.evaluate(() => document.querySelector('.texto-escrita').editor.commands.focus('end'));
  await lia.p.keyboard.type(' da Lia');
  await p.waitForFunction(() => document.querySelector('.texto-escrita').editor.getText().endsWith('da Lia'));
  await lia.ctx.close();
  await ctx.close();
});

caso('a volta à claquete com o servidor fora do ar', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  const volta = await SERVIDORES['fora do ar'](p);
  await semEsperar(cdp, TECLAS, 15);
  await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]');
  await p.waitForSelector('.etapa-veu', { state: 'detached' });
  await p.locator('.escrita-voltar').click();
  await p.waitForSelector('.etapa-linha-campo');
  await volta();
  await p.locator('.etapa-linha-campo').focus();
  // o Seguir tenta de novo, com o mesmo texto na folha
  await semEsperar(cdp, [TECLA.enter, ...letras(' sim')], 15);
  await conferir(p, s, linha, [TEXTO[0], `${TEXTO[1]} sim`]);
  await ctx.close();
});

caso('quem sai da folha com o servidor fora do ar: o texto chega quando ele volta', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  const volta = await SERVIDORES['fora do ar'](p);
  await semEsperar(cdp, TECLAS, 15);
  await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]');
  const id = await idAberto(p);
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await p.waitForSelector('.novo-roteiro');
  await volta();
  await p.waitForFunction(async ({ url, texto }) => {
    const r = await fetch(url);
    return r.ok && JSON.stringify(await r.json()).includes(texto);
  }, { url: `/api/roteiros/${id}`, texto: TEXTO[1] }, { timeout: 30_000, polling: 500 });
  await p.evaluate((i) => void (location.hash = `#/roteiros/${i}`), id);
  await p.waitForSelector('.folha-escrita:not(.chegando)');
  await conferir(p, s, linha, TEXTO);
  await ctx.close();
});

/** O Enter segurado: a primeira tecla e as repetições que o sistema manda até a pessoa soltar. */
async function segurarOEnter(cdp, vezes = 20) {
  const enviadas = [cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...TECLA.enter })];
  for (let i = 0; i < vezes; i++) {
    await new Promise((ok) => setTimeout(ok, 30));
    enviadas.push(cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...TECLA.enter }));
  }
  enviadas.push(cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...TECLA.enter }));
  await Promise.all(enviadas);
}

caso('o Enter segurado no botão Novo roteiro', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  // a etapa já aberta uma vez: as telas da escrita estão baixadas, como em quem está com o app aberto
  await naEtapa(p, s, '');
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await p.locator('.novo-roteiro').focus();
  const antes = (await noServidor(s, 'roteiros-escritos')).roteiros.length;
  await segurarOEnter(cdp);
  await semEsperar(cdp, letras('FLOR DE SAL'), 15);
  assert.equal(await p.locator('.etapa-linha-campo').inputValue(), 'FLOR DE SAL');
  assert.equal((await noServidor(s, 'roteiros-escritos')).roteiros.length, antes, 'nenhum roteiro sem título');
  await ctx.close();
});

caso('o Enter segurado na linha: a folha abre sem trecho vazio', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await segurarOEnter(cdp);
  await semEsperar(cdp, letras('HOJE'), 15);
  await conferir(p, s, linha, ['HOJE']);
  await ctx.close();
});

for (const ritmo of RITMOS)
  caso(`o Título: a letra logo depois do Enter, a ${ritmo} ms por tecla`, async (navegador, s) => {
    const { ctx, p, cdp } = await pagina(navegador, s);
    const linha = claqueteNova();
    await naEtapa(p, s, linha);
    await p.keyboard.press('Enter');
    await salvo(p);
    await p.waitForSelector('.etapa-veu', { state: 'detached' });
    await p.locator('.folha-escrita-titulo').click();
    await p.keyboard.press('End');
    const titulo = await p.locator('.folha-escrita-titulo').inputValue();
    await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], ritmo);
    assert.equal(await p.locator('.folha-escrita-titulo').inputValue(), titulo);
    assert.deepEqual(await trechos(p), ['HOJE']);
    // o Enter segurado no Título não abre trechos vazios no texto
    await p.locator('.folha-escrita-titulo').click();
    await p.keyboard.press('End');
    await segurarOEnter(cdp);
    await conferir(p, s, linha, ['HOJE']);
    await ctx.close();
  });

async function principal() {
  const s = await subirEscrita(TABELAS);
  for (const email of [MARINA, LIA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: cabecalhos(email) });
  const navegador = await chromium.launch();
  const escolhidos = casos.filter((c) => c.nome.includes(process.env.SO ?? ''));
  const falhas = [];
  try {
    for (const { nome, rodar } of escolhidos)
      try {
        await rodar(navegador, s);
        console.log(`  ok: ${nome}`);
      } catch (e) {
        falhas.push(nome);
        console.error(`  FALHOU: ${nome}\n${e.stack}`);
      }
  } finally {
    await navegador.close();
    await s.descer();
  }
  assert.equal(falhas.length, 0, `${falhas.length} de ${escolhidos.length} casos falharam:\n${falhas.join('\n')}`);
  console.log(`ok: ${escolhidos.length} casos do texto digitado logo depois do Enter`);
}

module.exports = { rodar: principal };
