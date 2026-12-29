// Ponta a ponta do texto digitado logo depois do Enter no Novo roteiro: nenhuma tecla se perde nem cai no lugar errado.
// Rodado à parte do vitest: `PARTE=depois-do-enter npm run e2e:escrita`.
//
// A Marina escreve a claquete na linha, aperta Enter e segue digitando sem olhar a tela, a 15, 60 e 120 ms por tecla, com
// o servidor normal, 3 s atrasado, fora do ar e recusando, no computador e no celular (390 px, com toque). O texto tem de
// ficar inteiro na folha e no servidor, num roteiro só, com a primeira versão no histórico. Também: o acento em
// composição, o colar, o desfazer, o colega que abre o roteiro logo que ele nasce, a volta à claquete com o servidor fora
// do ar, o Enter segurado (no botão, na linha e no Título), o Enter duplo, a letra logo depois do Enter no Título, o clique
// e o toque durante o véu, a sala que não conecta, o Enter antes de o módulo da folha baixar, a resposta que se perde, a
// recusa, a outra pessoa na sessão, e o texto do campo da etapa ao recarregar e ao fechar a aba.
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

const RECUSA = 'Quem começa um roteiro é quem tem a permissão de escrever roteiros.';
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
    await p.route(PEDIDO_DE_CRIAR, (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ erro: RECUSA }) }) : r.continue()));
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

/** @param comAFolha com o módulo da folha já baixado; sem ele, o Enter abre o campo da etapa até ele chegar */
async function naEtapa(p, s, linha, { comAFolha = true } = {}) {
  await p.goto(`${s.url}#/roteiros/novo`);
  await p.waitForSelector('.etapa-linha-campo');
  await p.keyboard.type(linha);
  await p.waitForFunction((l) => document.querySelector('.etapa-linha-campo').value === l, linha);
  if (comAFolha) await p.evaluate(() => import('/src/ui/telasDaEscrita.ts').then(() => {}));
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
        const aviso = servidor === 'fora do ar' && p.locator('.aviso').first().waitFor();
        await semEsperar(cdp, TECLAS, ritmo);
        await p.waitForFunction((n) => document.querySelector('.texto-escrita')?.editor?.getText().length >= n, TEXTO.join('').length, { timeout: 5000 }).catch(() => {});
        assert.deepEqual(await trechos(p), TEXTO, 'o texto na folha');
        if (volta) {
          await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]');
          if (servidor === 'recusando') {
            // o motivo fica à vista, e só a pessoa tenta de novo
            await p.getByText(RECUSA).waitFor();
            await volta();
            await p.getByRole('button', { name: 'Tentar de novo' }).click();
            await p.getByText(RECUSA).waitFor({ state: 'detached' });
          } else {
            await aviso;
            await volta();
          }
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

caso('o Enter duas vezes rápido na linha: a folha abre sem trecho vazio', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await semEsperar(cdp, [TECLA.enter, TECLA.enter, ...letras('HOJE'), TECLA.enter, ...letras('amanhã')], 100);
  await conferir(p, s, linha, ['HOJE', 'amanhã']);
  await ctx.close();
});

/* o clique durante o véu: o foco fica na folha, e nada nela recebe o clique */
const SEGUIR = { name: 'Seguir para a decupagem' };
const NO_VEU = {
  'o clique duplo no Seguir': (p) => p.getByRole('button', SEGUIR).dblclick(),
  'dois cliques no Seguir a 150 ms': async (p) => {
    const b = await p.getByRole('button', SEGUIR).boundingBox();
    await p.mouse.click(b.x + 20, b.y + 10);
    await p.waitForTimeout(150);
    await p.mouse.click(b.x + 20, b.y + 10);
  },
  'o clique em outra parte da tela durante o véu': async (p) => {
    await p.getByRole('button', SEGUIR).click();
    await p.waitForTimeout(200);
    for (const [x, y] of [[200, 60], [720, 500], [1300, 800]]) await p.mouse.click(x, y);
  },
};
for (const [nome, clicar] of Object.entries(NO_VEU))
  for (const menosMovimento of [false, true]) {
    // sem o véu à vista, o clique em outra parte da tela é na folha mesmo
    if (menosMovimento && nome.includes('outra parte')) continue;
    caso(`${nome}${menosMovimento ? ', com menos movimento' : ''}`, async (navegador, s) => {
      const { ctx, p, cdp } = await pagina(navegador, s);
      if (menosMovimento) await p.emulateMedia({ reducedMotion: 'reduce' });
      const linha = claqueteNova();
      await naEtapa(p, s, linha);
      await clicar(p);
      await semEsperar(cdp, TECLAS.slice(1), 100);
      await conferir(p, s, linha, TEXTO);
      await ctx.close();
    });
  }

caso('o toque na tela do celular durante o véu', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s, 'celular');
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await p.getByRole('button', SEGUIR).tap();
  for (const [x, y] of [[200, 500], [60, 30], [300, 700]]) {
    await p.waitForTimeout(150);
    await p.touchscreen.tap(x, y);
  }
  await semEsperar(cdp, TECLAS.slice(1), 100);
  await conferir(p, s, linha, TEXTO);
  await ctx.close();
});

caso('nasceu e a sala não conecta: a marca diz, fechar pergunta, e o texto chega depois', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  let fora = true;
  await p.routeWebSocket(/\/colab\//, (ws) => (fora ? ws.close({ code: 1011 }) : void ws.connectToServer()));
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await semEsperar(cdp, TECLAS, 15);
  await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]', { timeout: 15_000 });
  const perguntou = p.waitForEvent('dialog');
  await p.close({ runBeforeUnload: true });
  const pergunta = await perguntou;
  assert.equal(pergunta.type(), 'beforeunload');
  await pergunta.dismiss();
  fora = false;
  await conferir(p, s, linha, TEXTO);
  await ctx.close();
});

/** Segura o módulo da folha; `soltar` o deixa passar, e `falhar` o derruba dali em diante. */
async function segurarAFolha(p) {
  let soltar;
  let falhando = false;
  const presa = new Promise((ok) => (soltar = ok));
  await p.route(/telasDaEscrita/, async (r) => {
    await presa;
    return falhando ? r.abort('connectionrefused') : r.continue();
  });
  return { soltar, falhar: () => ((falhando = true), soltar()), voltar: () => (falhando = false) };
}
const noCampo = (p) => p.locator('.etapa-texto').inputValue();

for (const aparelho of Object.keys(APARELHOS))
  caso(`o Enter antes de o módulo da folha baixar, no ${aparelho}`, async (navegador, s) => {
    const { ctx, p, erros, cdp } = await pagina(navegador, s, aparelho);
    const folha = await segurarAFolha(p);
    const linha = claqueteNova();
    await naEtapa(p, s, linha, { comAFolha: false });
    // o texto passa do campo para a folha no meio da digitação
    const digitando = semEsperar(cdp, TECLAS, 60);
    await p.waitForFunction(() => document.querySelector('.etapa-texto')?.value.length > 10);
    await p.getByRole('button', { name: 'Abrindo…' }).waitFor();
    assert.equal(await p.locator('.etapa-linha-campo').inputValue(), linha);
    folha.soltar();
    await digitando;
    await conferir(p, s, linha, TEXTO);
    assert.deepEqual(erros, []);
    await ctx.close();
  });

caso('o Enter antes de o módulo baixar: o acento aberto, e o cursor no meio do texto', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const folha = await segurarAFolha(p);
  const linha = claqueteNova();
  await naEtapa(p, s, linha, { comAFolha: false });
  await semEsperar(cdp, [TECLA.enter, ...letras('AB'), TECLA.enter, ...letras('CD')], 30);
  await p.keyboard.press('ArrowLeft');
  await cdp.send('Input.imeSetComposition', { text: '´', selectionStart: 1, selectionEnd: 1 });
  folha.soltar();
  await p.waitForTimeout(600);
  assert.equal(await p.locator('.texto-escrita').count(), 0, 'a folha espera o acento');
  await cdp.send('Input.insertText', { text: 'é' });
  await p.waitForSelector('.texto-escrita');
  await semEsperar(cdp, letras('xy'), 30);
  await conferir(p, s, linha, ['AB', 'CéxyD']);
  await ctx.close();
});

caso('o clique duplo no Seguir antes de o módulo baixar', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const folha = await segurarAFolha(p);
  const linha = claqueteNova();
  await naEtapa(p, s, linha, { comAFolha: false });
  await p.getByRole('button', SEGUIR).dblclick();
  await semEsperar(cdp, letras('HOJE'), 60);
  assert.equal(await noCampo(p), 'HOJE');
  folha.soltar();
  await p.waitForSelector('.texto-escrita');
  await semEsperar(cdp, letras(' TEM'), 60);
  await conferir(p, s, linha, ['HOJE TEM']);
  await ctx.close();
});

caso('o módulo da folha não baixa: a etapa diz, o texto fica, e dá para tentar de novo', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const folha = await segurarAFolha(p);
  const linha = claqueteNova();
  await naEtapa(p, s, linha, { comAFolha: false });
  await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], 30);
  folha.falhar();
  await p.locator('.etapa-falha').waitFor();
  await semEsperar(cdp, letras(' TEM'), 30);
  assert.equal(await noCampo(p), 'HOJE TEM');
  // quem sai da etapa e volta acha o texto
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await p.waitForSelector('.etapa-texto', { state: 'detached' });
  await p.evaluate(() => void (location.hash = '#/roteiros/novo'));
  await p.waitForSelector('.etapa-texto');
  assert.equal(await noCampo(p), 'HOJE TEM');
  await p.getByRole('button', SEGUIR).click();
  await p.locator('.etapa-falha').waitFor();
  folha.voltar();
  await p.getByRole('button', { name: 'Tentar de novo' }).click();
  await p.waitForSelector('.texto-escrita');
  await semEsperar(cdp, letras(' ESTREIA'), 30);
  await conferir(p, s, linha, ['HOJE TEM ESTREIA']);
  await ctx.close();
});

/** Recarrega a página, dizendo que sim se o navegador perguntar, e abre o Novo. */
async function recarregarNoNovo(p, s) {
  p.once('dialog', (d) => d.accept());
  await p.goto(`${s.url}?de-novo#/roteiros/novo`);
  await p.waitForSelector('.etapa-linha-campo');
}

caso('a folha não baixa: o texto do campo e a linha voltam ao recarregar, e nasce um roteiro só', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const folha = await segurarAFolha(p);
  const linha = claqueteNova();
  await naEtapa(p, s, linha, { comAFolha: false });
  await semEsperar(cdp, [TECLA.enter, ...letras('HOJE'), TECLA.enter, ...letras('amanhã')], 30);
  folha.falhar();
  await p.locator('.etapa-falha').waitFor();
  await recarregarNoNovo(p, s);
  assert.equal(await noCampo(p), 'HOJE\namanhã');
  assert.equal(await p.locator('.etapa-linha-campo').inputValue(), linha);
  // fechar a aba depois de ir para Roteiros também não o perde
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await p.waitForSelector('.etapa-texto', { state: 'detached' });
  await p.close();
  const outra = await ctx.newPage();
  await outra.goto(`${s.url}#/roteiros/novo`);
  await outra.waitForSelector('.etapa-texto');
  assert.equal(await noCampo(outra), 'HOJE\namanhã');
  await outra.locator('.etapa-linha-campo').press('Enter');
  await conferir(outra, s, linha, ['HOJE', 'amanhã']);
  await recarregarNoNovo(outra, s);
  await outra.waitForTimeout(1000);
  assert.equal(await outra.locator('.etapa-texto').count(), 0, 'o texto que está no servidor não volta ao campo');
  assert.equal(await outra.locator('.etapa-linha-campo').inputValue(), '');
  await ctx.close();
});

for (const chegou of [true, false])
  caso(`recarregar depois do Seguir, com o texto do campo, ${chegou ? 'e o pedido chegou ao servidor' : 'e o pedido não chegou'}`, async (navegador, s) => {
    const { ctx, p, cdp } = await pagina(navegador, s);
    const folha = await segurarAFolha(p);
    const linha = claqueteNova();
    await naEtapa(p, s, linha, { comAFolha: false });
    await p.route(PEDIDO_DE_CRIAR, async (r) => {
      if (r.request().method() !== 'POST') return r.continue();
      if (chegou) await r.fetch();
      await r.abort('connectionreset');
    });
    await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], 30);
    folha.soltar();
    await p.waitForSelector('.escrita-salvo[data-salvamento="erro"]');
    const id = await idAberto(p);
    await recarregarNoNovo(p, s);
    await p.unroute(PEDIDO_DE_CRIAR);
    if (chegou) {
      await p.waitForFunction(() => document.querySelector('.etapa-linha-campo').value === '');
      assert.equal(await p.locator('.etapa-texto').count(), 0);
      await p.evaluate((i) => void (location.hash = `#/roteiros/${i}`), id);
      await p.waitForSelector('.folha-escrita:not(.chegando)');
    } else {
      await p.waitForSelector('.etapa-texto');
      assert.equal(await noCampo(p), 'HOJE');
      await p.locator('.etapa-linha-campo').press('Enter');
      await p.waitForSelector('.texto-escrita');
    }
    await conferir(p, s, linha, ['HOJE']);
    assert.equal(await idAberto(p), id);
    await ctx.close();
  });

caso('sem armazenamento no navegador: fechar pergunta, mesmo fora da etapa', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  await p.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('cheio');
    };
  });
  const folha = await segurarAFolha(p);
  await naEtapa(p, s, claqueteNova(), { comAFolha: false });
  await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], 30);
  folha.falhar();
  await p.locator('.etapa-falha').waitFor();
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await p.waitForSelector('.etapa-texto', { state: 'detached' });
  const perguntou = p.waitForEvent('dialog');
  await p.close({ runBeforeUnload: true });
  await (await perguntou).dismiss();
  await ctx.close();
});

caso('no celular, o aviso da folha que não baixou aparece na tela, com o foco no campo', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s, 'celular');
  const folha = await segurarAFolha(p);
  await naEtapa(p, s, claqueteNova(), { comAFolha: false });
  await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], 30);
  folha.falhar();
  await p.waitForFunction(() => {
    const r = document.querySelector('.etapa-falha')?.getBoundingClientRect();
    return r && r.top >= 0 && r.bottom <= innerHeight;
  }, null, { timeout: 10_000 });
  assert.equal(await p.evaluate(() => document.activeElement.className), 'etapa-texto');
  await ctx.close();
});

caso('o Seguir com o mouse: o primeiro Enter na folha vale', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await p.getByRole('button', SEGUIR).click();
  await semEsperar(cdp, [TECLA.enter, ...letras('HOJE')], 60);
  await conferir(p, s, linha, ['', 'HOJE']);
  await ctx.close();
});

caso('em branco, com a resposta perdida: quem sai não deixa roteiro', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  await naEtapa(p, s, '');
  await p.route(PEDIDO_DE_CRIAR, async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    await r.fetch();
    await r.abort('connectionreset');
  });
  const perdida = p.waitForEvent('requestfailed', (r) => PEDIDO_DE_CRIAR(new URL(r.url())));
  await semEsperar(cdp, [TECLA.enter], 15);
  await perdida;
  const id = await idAberto(p);
  const existe = async () => (await fetch(`${s.api}/roteiros/${id}`, { headers: cabecalhos(MARINA) })).status;
  assert.equal(await existe(), 200);
  const apagou = p.waitForResponse((r) => r.request().method() === 'DELETE');
  await p.evaluate(() => void (location.hash = '#/roteiros'));
  await apagou;
  assert.equal(await existe(), 410);
  await ctx.close();
});

caso('outra pessoa na sessão antes de o roteiro nascer: não nasce no nome dela', async (navegador, s) => {
  const { ctx, p, cdp } = await pagina(navegador, s);
  const linha = claqueteNova();
  await naEtapa(p, s, linha);
  await ctx.setExtraHTTPHeaders({ 'cf-access-authenticated-user-email': LIA });
  await semEsperar(cdp, TECLAS, 15);
  await p.getByText('O roteiro ainda não foi salvo.').waitFor();
  assert.equal((await fetch(`${s.api}/roteiros/${await idAberto(p)}`, { headers: cabecalhos(LIA) })).status, 404);
  await ctx.setExtraHTTPHeaders({ 'cf-access-authenticated-user-email': MARINA });
  await p.getByRole('button', { name: 'Tentar de novo' }).click();
  await conferir(p, s, linha, TEXTO);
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
