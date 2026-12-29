// Ponta a ponta do lugar da barra de rolagem, rodado à parte do vitest: `npm run e2e:recuo-da-barra`.
//
// Acima de 600 px, a página tem a mesma largura com e sem a barra de rolagem da janela, em toda tela: nada anda de lado
// quando ela aparece ou some, nem de uma tela para a outra, e nada rola de lado. Quem muda o zoom (ou liga um mouse no
// Mac) com a tela aberta muda a largura da barra, e o recuo acompanha. Na impressão não há recuo.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:recuo-da-barra
const assert = require('node:assert/strict');
const { montar, lembrar, abrir, quieta, CHEFE, LIA, RITA, ROTEIRO } = require('./temas.cjs');
const { noMenuDoCard } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:recuo-da-barra');
  process.exit(2);
}

const LARGURAS = [601, 768, 1024, 1280, 1440, 1920];
const [BAIXA, ALTA] = [300, 5000];
const DO_CHEFE = [
  ['Hoje', '#/', '.hoje-arranjo'],
  ['Fila', '#/designer', '.barra-topo'],
  ['Produções', '#/designer/producoes', '.prod-card'],
  ['Filmes', '#/filmes', '.barra-topo'],
  ['Pauta', '#/pauta', '.pauta-cabeca'],
  ['Montar a pauta', '#/pauta/montar', '.montar-pagina'],
  ['Roteiros', '#/roteiros', '.barra-topo'],
  ['Campanhas', '#/campanhas', '.barra-topo'],
  ['Pendências', '#/pendencias', '.barra-topo'],
  ['Configuração', '#/configuracao', '.cfg'],
];
const DA_RITA = [
  ['Roteiros da redatora', '#/roteiros', '.meus-roteiros'],
  ['Escrita', `#/roteiros/${ROTEIRO}`, '.folha-escrita'],
];

/** Onde está, de lado, cada coisa do topo e cada bloco da página; e se há barra ou rolagem de lado. */
const medir = (p) =>
  p.evaluate(() => {
    const lados = {};
    document.querySelectorAll('.barra-topo, .barra-topo a, .barra-topo button, .pagina > :not(.ponteiros, .estatisticas), .estatisticas > *, .escrita > *').forEach((e, i) => {
      const r = e.getBoundingClientRect();
      if (r.width) lados[`${i} ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`] = [Math.round(r.left * 10) / 10, Math.round(r.right * 10) / 10];
    });
    const raiz = document.documentElement;
    const lupa = document.querySelector('.lupa-da-barra');
    return { lados, lupa: lupa && Math.round(lupa.getBoundingClientRect().left * 10) / 10, barra: innerWidth - raiz.clientWidth, deLado: raiz.scrollWidth - raiz.clientWidth, recuo: getComputedStyle(document.body).paddingRight };
  });

async function principal() {
  const s = await montar();
  // com a barra que ocupa lugar, como no Windows e no Linux
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const falhas = [];
  const conferir = (ok, o) => (ok ? console.log(`ok · ${o}`) : (falhas.push(o), console.log(`FALHOU · ${o}`)));
  let falhou = false;
  try {
    for (const [pessoa, telas] of [[CHEFE, DO_CHEFE], [RITA, DA_RITA]]) {
      const { ctx, p, erros } = await abrir(b, s, pessoa, telas[0][1], { modo: 'claro' });
      const lupas = new Map();
      for (const [tela, endereco, pronto] of telas) {
        await p.setViewportSize({ width: 1440, height: 900 });
        await p.evaluate((h) => (location.hash = h), endereco);
        await p.locator(pronto).first().waitFor({ timeout: 20000 });
        await p.waitForTimeout(1200);
        const parou = await p.evaluate(() => location.hash);
        assert.ok(parou.startsWith(endereco), `${tela}: abriu ${parou} no lugar de ${endereco}`);
        for (const largura of LARGURAS) {
          const vistas = [];
          for (const altura of [BAIXA, ALTA]) {
            await p.setViewportSize({ width: largura, height: altura });
            await p.waitForTimeout(500);
            await quieta(p);
            vistas.push(await medir(p));
          }
          const [com, sem] = vistas;
          const andou = Object.keys(com.lados).filter((k) => sem.lados[k] && com.lados[k].some((x, i) => Math.abs(x - sem.lados[k][i]) > 0.5));
          conferir(!andou.length, `${tela} ${largura}: com barra (${com.barra}) e sem (${sem.barra}), nada anda de lado${andou.length ? `: ${andou.slice(0, 3).map((k) => `${k} ${com.lados[k]} → ${sem.lados[k]}`).join('; ')}` : ''}`);
          conferir(com.deLado <= 0 && sem.deLado <= 0, `${tela} ${largura}: nada rola de lado (${com.deLado}, ${sem.deLado})`);
          for (const v of vistas) if (v.lupa !== null) lupas.set(largura, [...(lupas.get(largura) ?? []), [tela, v.lupa]]);
        }
      }
      for (const [largura, vistas] of lupas) {
        const xs = vistas.map(([, x]) => x);
        conferir(Math.max(...xs) - Math.min(...xs) <= 0.5, `${pessoa} ${largura}: a lupa no mesmo lugar em toda tela, com e sem barra (${[...new Set(xs)].join(', ')})`);
      }
      assert.deepEqual(erros, [], 'sem erro na página');
      await ctx.close();
    }

    // o que fica no meio da janela, com a página rolando e com a barra fora (o card aberto a tira)
    {
      const { ctx, p } = await abrir(b, s, LIA, '#/designer/producoes', { modo: 'claro' });
      await p.setViewportSize({ width: 1440, height: BAIXA });
      const abrirOCard = async () => {
        await p.locator('.prod-card .prod-claquete').first().click();
        await p.locator('section.card-aberto').waitFor();
        await quieta(p);
      };
      const ondeEsta = (sel) => p.locator(sel).first().evaluate((e) => [e.getBoundingClientRect().left, innerWidth - document.documentElement.clientWidth]);
      await p.locator('.prod-card').first().waitFor();
      await abrirOCard();
      await noMenuDoCard(p.locator('section.card-aberto'), 'Apagar');
      await p.locator('.cu-apagar-sim').click();
      await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
      await p.locator('.desfazer', { hasText: 'Apagou' }).waitFor();
      await quieta(p);
      const [antes, barra] = await ondeEsta('.desfazer');
      await abrirOCard();
      const [depois, semBarra] = await ondeEsta('.desfazer');
      conferir(barra > 0 && semBarra === 0 && Math.abs(antes - depois) <= 0.5, `o Desfazer não anda quando um card abre (${antes} com barra de ${barra}, ${depois} com ${semBarra})`);
      await ctx.close();
    }

    // o Comparar rola por dentro: o miolo tem a mesma largura com e sem a barra dele
    {
      const { ctx, p } = await abrir(b, s, LIA, '#/designer', { modo: 'claro' });
      await p.evaluate(() => (location.hash = '#/comparar/cardficticio0'));
      await p.locator('.comparar-corpo').waitFor();
      const miolo = async (altura) => {
        await p.setViewportSize({ width: 1440, height: altura });
        await quieta(p);
        return p.locator('.comparar-corpo').evaluate((e) => [e.getBoundingClientRect().right, e.closest('.comparar').scrollHeight > innerHeight]);
      };
      const [baixa, alta] = [await miolo(150), await miolo(ALTA)];
      conferir(baixa[1] && !alta[1] && baixa[0] === alta[0], `o miolo do Comparar não anda com a barra dele (${baixa}, ${alta})`);
      await ctx.close();
    }

    // a pergunta do Comparar fica do mesmo lado dos botões dela, quebrem eles ou não (com o retrô, de letra mais larga)
    for (const estilo of ['classico', 'retro']) {
      await lembrar(s, LIA, estilo);
      const { ctx, p } = await abrir(b, s, LIA, '#/designer', { modo: 'claro' });
      const meta = { claquete: 'CHAMADA_DOMINGO_30/12', titulo: 'CHAMADA_DOMINGO', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: '2026-12-30', capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: '', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
      for (const [id, extra] of [['roteiroCmpA', {}], ['roteiroCmpB', { substitui: 'roteiroCmpA' }]]) {
        const roteiro = { id, meta: { ...meta, ...extra }, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: `LOC: ${id}` }] }] }, revisao: 1, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), publico: true };
        await p.evaluate(([i, r]) => fetch(`/api/roteiros/${i}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roteiro: r, nArtes: 0 }) }), [id, roteiro]);
      }
      await p.evaluate(() => (location.hash = '#/comparar/roteiroCmpB'));
      await p.locator('.comparar-cabeca h1').waitFor();
      for (const largura of [390, 820, 1440, 2200]) {
        await p.setViewportSize({ width: largura, height: 900 });
        await quieta(p);
        // o desenho da seta, que começa para dentro da caixa do ícone
        const [volta, titulo] = await p.evaluate(() => ['.comparar .voltar-cad svg path', '.comparar-cabeca h1'].map((s) => document.querySelector(s).getBoundingClientRect().left));
        conferir(Math.abs(volta - titulo) <= 1.5, `${largura}, Comparar: o voltar começa com o corpo (${volta}, ${titulo})`);
      }
      await p.getByRole('button', { name: /^Substituir/ }).click();
      await p.locator('.comparar-pergunta').waitFor();
      for (const largura of [1040, 1062, 1070, 1077, 1200]) {
        await p.setViewportSize({ width: largura, height: 500 });
        await p.waitForTimeout(400);
        const [botoes, pergunta] = await p.evaluate(() => {
          const corpo = document.querySelector('.comparar-corpo');
          const meio = corpo.getBoundingClientRect().width / 2;
          const lado = (es) => (Math.min(...es.map((e) => e.getBoundingClientRect().left)) + Math.max(...es.map((e) => e.getBoundingClientRect().right)) > meio * 2 ? 'direita' : 'esquerda');
          return [lado([...document.querySelectorAll('.comparar-decisao > .botao')]), lado([...document.querySelector('.comparar-pergunta .pergunta-liberacao').children])];
        });
        conferir(botoes === pergunta, `${estilo} ${largura}, Comparar: botões à ${botoes} e pergunta à ${pergunta}`);
      }
      await ctx.close();
    }
    await lembrar(s, LIA, 'classico');

    // a folha da Decupagem, abaixo de 1000 px, acompanha a página
    {
      const { ctx, p } = await abrir(b, s, RITA, `#/roteiros/${ROTEIRO}`, { modo: 'claro' });
      await p.locator('.folha-escrita').waitFor();
      const direita = async (altura) => {
        await p.setViewportSize({ width: 900, height: altura });
        await quieta(p);
        return p.locator('.folha-da-decupagem .caixa-que-sobe').evaluate((e) => e.offsetLeft + e.offsetWidth);
      };
      const [baixa, alta] = [await direita(BAIXA), await direita(ALTA)];
      conferir(baixa === alta, `a folha da Decupagem não anda com a barra (${baixa}, ${alta})`);
      await ctx.close();
    }

    // o retrô tem a letra mais larga: no tablet em pé com a barra de rolagem, o topo ainda cabe
    await lembrar(s, CHEFE, 'retro');
    {
      const { ctx, p } = await abrir(b, s, CHEFE, '#/designer/producoes', { modo: 'claro' });
      await p.addStyleTag({ content: '.pagina { min-height: 2000px !important; }' });
      for (const [tela, endereco] of [['Produções', '#/designer/producoes'], ['a campanha', `#/campanhas/${s.campanha}`]]) {
        await p.evaluate((h) => (location.hash = h), endereco);
        await p.waitForTimeout(1200);
        for (const largura of [768, 780, 790, 791, 800, 820]) {
          await p.setViewportSize({ width: largura, height: BAIXA });
          await p.waitForTimeout(500);
          await quieta(p);
          const v = await medir(p);
          const sobra = await p.evaluate(() => document.documentElement.clientWidth - document.querySelector('.barra-topo .perfil-botao').getBoundingClientRect().right);
          conferir(v.barra > 0 && v.deLado <= 0 && sobra >= 2, `retrô ${largura}, ${tela}: nada rola de lado (${v.deLado}), e o perfil cabe (sobram ${sobra} px)`);
        }
      }
      await ctx.close();
    }
    await lembrar(s, CHEFE, 'classico');

    // a barra muda de largura com a tela aberta, como no zoom
    const { ctx, p } = await abrir(b, s, CHEFE, '#/pauta', { modo: 'claro' });
    await p.locator('.pauta-cabeca').waitFor();
    for (const largura of [12, 19]) {
      await p.addStyleTag({ content: `::-webkit-scrollbar { width: ${largura}px; }` });
      await p.setViewportSize({ width: 1440, height: BAIXA });
      await p.waitForTimeout(450);
      const com = await medir(p);
      await p.setViewportSize({ width: 1440, height: ALTA });
      await p.waitForTimeout(450);
      const sem = await medir(p);
      conferir(com.barra === largura && com.lupa === sem.lupa, `a barra passa a ${com.barra} px com a tela aberta: a lupa fica (${com.lupa}, ${sem.lupa})`);
    }
    await p.emulateMedia({ media: 'print' });
    conferir((await medir(p)).recuo === '0px', `na impressão, sem recuo (${(await medir(p)).recuo})`);
    await ctx.close();
    assert.deepEqual(falhas, []);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
