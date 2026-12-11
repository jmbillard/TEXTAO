// A lista de atrações por cima e o cadastrar do card.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { checksVerdes, rolagemNosCantos } = require('../coerencia.cjs');
const { visualizacao, CAPTURAS, CHEFE, COMPUTADOR, LIA, abrir, abrirAsPracas, assentou, cardDe, coluna, devices, ladoALado } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/**
 * #246, a conversa do card aberto universal: a designer (a Lia) e o editor (o Edu) conversam no mesmo card. O balão do
 * cabeçalho abre o painel ao lado do card (360 px no computador, a metade direita no tablet, a tela toda no celular,
 * com o voltar). A Lia chama o Edu com @ (o autocompletar); o Edu ganha a bolinha nas Produções do topo, que leva ao
 * card com a conversa aberta, e o comentário dela destacado; ele responde. A Lia, com o painel fechado, vê o balão
 * sacudir e a etiqueta "1 novo" (não a bolinha da etapa); abre, edita o dela ("editado"), apaga e desfaz. O Edu não
 * edita nem apaga o da Lia. Com o movimento reduzido, não sacode. Nada vai ao Trello, nem do navegador nem do servidor.
 */
/* ---------- #281: a lista de atrações por cima, e o cadastrar do card ---------- */
/**
 * No card aberto, o "ligar uma atração" abre a lista flutuando por cima: nenhuma seção do card se move (a posição de
 * cada uma, antes e depois de abrir), a lista não passa da janela nem do card, no computador e no celular, claro e
 * escuro, nas visões da designer e do editor (a Lia administradora, que mexe nas Produções, na área da edição). Sem
 * resultado na busca, "Cadastrar «nome»": a atração nova nasce no Teable de mentira, fica ligada ao card e aparece na
 * lista das outras telas (o pedido avulso); o Desfazer da caixinha volta a atração de antes e tira o cadastro. O mesmo
 * no Pedido avulso. Com ANTES=1, só as capturas (o código de antes não tem o cadastrar). Capturas em CAPTURAS.
 */
async function aAtracaoPorCima(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  // a Lia ligada ao designer dela (a verificação das pessoas, que a partida faz sozinha mais tarde)
  assert.equal((await fetch(`${api}/configuracao/pessoas`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).status, 200, 'a verificação das pessoas');
  /** A visão de quem olha: a designer é a Lia; o editor também é a Lia, administradora (mexe nas Produções e edita), na
      área da edição. */
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  /** O lugar de cada seção e da ficha, em px da página do card (o que a lista não pode mover). */
  const lugares = (painel) =>
    painel.evaluate((raiz) => [...raiz.querySelectorAll('.cu-secao, .cu-ficha > dt, .cu-pe')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className.split(' ')[0]}:${Math.round(r.top)}:${Math.round(r.left)}:${Math.round(r.height)}`; }));
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  /** A lista inteira dentro da janela e dentro do card. */
  const dentro = async (p, nome) => {
    const lista = p.locator('.menu-ligar').first();
    const [r, card] = await Promise.all([lista.boundingBox(), p.locator('.card-aberto').boundingBox()]);
    const { width, height } = p.viewportSize();
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width + 0.5 && r.y + r.height <= height + 0.5, `${nome}: a lista dentro da janela (${JSON.stringify(r)})`);
    assert.ok(r.x >= card.x - 0.5 && r.x + r.width <= card.x + card.width + 0.5, `${nome}: a lista dentro do card (${JSON.stringify({ r, card })})`);
  };
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const falhas = [];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        await visao(funcao);
        const nome = `${ANTES ? 'antes' : 'depois'}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        db.prepare("UPDATE producoes SET atracao = 'Festa na Praça' WHERE id = ?").run(festaId);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes');
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await tocar(festa);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.caminhos-do-card .cda-caminho').first().waitFor({ state: 'attached' });
        await parar(p);
        await assentou(p);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const botao = painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first();
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        // o botão no meio do card à vista (no celular, longe do pé fixo), como quem vai tocar nele
        await botao.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await assentou(p);
        const antes = await lugares(painel);
        await tocar(botao);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        await foto(p, `${nome}-lista`);
        try {
          assert.deepEqual(await lugares(painel), antes, `${nome}: abrir a lista não move nada no card`);
          await dentro(p, nome);
        } catch (e) {
          falhas.push(e.message);
        }
        const novo = `Arraial ${funcao === 'designer' ? 'da Vila' : 'do Morro'} ${tela === 'celular' ? 'Celular' : 'Mesa'} ${tema === 'dark' ? 'Noite' : 'Dia'}`;
        await p.locator('.menu-ligar input').fill(novo);
        await foto(p, `${nome}-cadastrar`);
        if (!ANTES) {
          const cadastrar = p.getByRole('option', { name: `Cadastrar «${novo}»` });
          await cadastrar.waitFor();
          try {
            assert.deepEqual(await lugares(painel), antes, `${nome}: a busca não move nada no card`);
            await dentro(p, `${nome} (cadastrar)`);
            // (as colunas das Produções atrás do card, com os cards que os outros testes deixaram, não são do card)
            assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
            assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
          } catch (e) {
            falhas.push(e.message);
          }
          // o cadastro pelo card: uma vez por visão, no computador claro (e o desfazer, no do editor)
          if (tela === 'computador' && tema === 'light') {
            await cadastrar.click();
            // #351: o miniformulário, com o nome da busca
            await p.getByRole('button', { name: 'Cadastrar e ligar' }).click();
            await painel.locator('.pa-valor', { hasText: novo }).waitFor();
            await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
            await foto(p, `${nome}-cadastrada`);
            const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json()).atracoes.map((a) => a.nome);
            assert.ok((await cadastro()).includes(novo), `${nome}: a atração nova no Teable`);
            assert.equal(db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(festaId).atracao, novo, `${nome}: ligada ao card`);
            // a atração nova já está na lista do próprio card, sem reabrir
            await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
            await p.locator('.menu-ligar input').fill(novo.split(' ').slice(0, 2).join(' '));
            await p.getByRole('option', { name: novo, exact: true }).waitFor();
            await p.keyboard.press('Escape');
            await p.locator('.menu-ligar').waitFor({ state: 'detached' });
            if (funcao === 'editor') {
              await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
              await painel.locator('.pa-valor', { hasText: 'Festa na Praça' }).waitFor();
              await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
              assert.equal(db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(festaId).atracao, 'Festa na Praça', `${nome}: o desfazer volta a atração de antes`);
              assert.ok(!(await cadastro()).includes(novo), `${nome}: o desfazer tira o cadastro`);
            }
          } else await p.keyboard.press('Escape');
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA && !ANTES) await ladoALado(navegador, PASTA, 'computador-claro-lista', ['designer-computador-claro-lista', 'editor-computador-claro-lista'].map((n) => `depois-${n}`)).catch(() => {});
  if (PASTA) await ladoALado(navegador, PASTA, `${ANTES ? 'antes' : 'depois'}-computador-claro`, [`${ANTES ? 'antes' : 'depois'}-designer-computador-claro-cadastrar`, `${ANTES ? 'antes' : 'depois'}-editor-computador-claro-cadastrar`]);

  await visao('designer');
  // os cinco estilos, claro e escuro: a lista por cima com o "Cadastrar «nome»", sem vazar e sem rolagem no canto
  if (!ANTES) {
    const estilo = (e) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'tema.estilo': e }) });
    for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
      for (const tema of esquemasDaRodada()) {
        const nome = `depois-estilo-${e}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        assert.equal((await estilo(e)).status, 200, `${nome}: o estilo guardado`);
        const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema, deviceScaleFactor: 2 });
        await abrirAsPracas(p, ['SP']);
        await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        await parar(p);
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
        await p.locator('.menu-ligar input').fill('Arraial dos Estilos');
        await p.getByRole('option', { name: 'Cadastrar «Arraial dos Estilos»' }).waitFor();
        await parar(p);
        await foto(p, nome);
        try {
          await dentro(p, nome);
          assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
        } catch (err) {
          falhas.push(err.message);
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
    await estilo('classico');
  }
  // o Pedido avulso: o mesmo seletor, por cima, e o mesmo cadastrar (a atração nova sugere a claquete)
  for (const tema of esquemasDaRodada()) {
    const nome = `${ANTES ? 'antes' : 'depois'}-pedido-avulso-${tema === 'dark' ? 'escuro' : 'claro'}`;
    if (!ANTES) db.prepare('DELETE FROM rascunhos_do_pedido').run();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 });
    await abrirAsPracas(p, ['SP']);
    const kanban = visualizacao(p, 'kanban');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    await p.waitForLoadState('networkidle');
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso .cu-pracas').waitFor();
    await parar(p);
    await p.waitForLoadState('networkidle');
    const antes = await lugares(painel);
    await painel.getByRole('button', { name: /Atração/ }).click();
    await p.locator('.menu-ligar input').waitFor();
    await parar(p);
    await foto(p, `${nome}-lista`);
    const novo = `Quermesse ${tema === 'dark' ? 'da Noite' : 'do Dia'}`;
    // a atração cadastrada pelo card (a da designer, que ficou) já está na lista do pedido
    if (!ANTES) {
      await p.locator('.menu-ligar input').fill('Arraial da Vila');
      await p.getByRole('option', { name: 'Arraial da Vila Mesa Dia', exact: true }).waitFor();
    }
    await p.locator('.menu-ligar input').fill(novo);
    await foto(p, `${nome}-cadastrar`);
    if (!ANTES) {
      try {
        assert.deepEqual(await lugares(painel), antes, `${nome}: a lista não move nada no pedido`);
        await dentro(p, nome);
      } catch (e) {
        falhas.push(e.message);
      }
      await p.getByRole('option', { name: `Cadastrar «${novo}»` }).click();
      await p.getByRole('button', { name: 'Cadastrar e ligar' }).click();
      await painel.locator('.pa-valor', { hasText: novo }).waitFor();
      await p.waitForFunction((n) => (document.querySelector('.pedido-claquete')?.value ?? '').startsWith(n), novo.toUpperCase());
      await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
      // na lista do próprio rascunho, sem reabrir
      await painel.getByRole('button', { name: /Atração/ }).click();
      await p.locator('.menu-ligar input').fill('Quermesse');
      await p.getByRole('option', { name: novo, exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.menu-ligar').waitFor({ state: 'detached' });
      // a atração nova está na lista do card aberto (as outras telas)
      await p.keyboard.press('Escape');
      await painel.waitFor({ state: 'detached' });
      await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
      const card = p.getByRole('dialog');
      await card.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
      await p.locator('.menu-ligar input').fill(novo.split(' ')[0]);
      await p.getByRole('option', { name: novo, exact: true }).waitFor();
      await p.keyboard.press('Escape');
    }
    assert.deepEqual(erros, [], `${nome}: sem erro na página`);
    await ctx.close();
  }
  db.prepare("UPDATE producoes SET atracao = 'Festa na Praça' WHERE id = ?").run(festaId);
  assert.deepEqual(falhas, [], 'a lista por cima em todas as telas');
  console.log('ok: a lista de atrações por cima e o cadastrar do card (#281)');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['aAtracaoPorCima', (c) => aAtracaoPorCima(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { aAtracaoPorCima } };
