// A pilha das recolhidas, as colunas e os tamanhos dos cards.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { checksVerdes, movimentoDaVaga, rolagemNosCantos, vagaSemSalto } = require('../coerencia.cjs');
const { CHEFE, COMPUTADOR, DIA, EDU, LIA, abrir, abrirAsPracas, agora, artesDoCard, assentou, cardDe, coluna, contasRecolhido, devices, dm, gravarMovimento, ha, ladoALado, movimento, passamDaBorda, prazo, quieta, semRolagemDeLado, textos } = require('./comum.cjs');

/**
 * #284: as praças recolhidas empilhadas numa coluna só, à esquerda, na ordem das praças (os Filmes e os VTs no fim), sem
 * rolar de lado e sem vazar; a vazia (sem Produção) não abre; as alças da recolhida e da aberta na mesma altura; abrir
 * leva a praça, deslizando, para a primeira posição das abertas (as outras deslizam para a direita) e fechar a leva de
 * volta à pilha; a ordem fica lembrada por pessoa. As divisórias de data em todas as colunas (a Entrada pelo dia em que
 * entrou, a Produzindo pelo prazo ou pela exibição, o Entregue com 7 dias e os mais antigos recolhidos), recolhíveis com
 * as Vagas e lembradas por pessoa; a contagem curta ("2/2 artes"). As capturas (computador e celular, claro e escuro, a
 * designer e o editor, os 5 estilos e os quadros do abrir) vão para CAPTURAS_284.
 */
async function aPilhaEAsDivisorias(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_284 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(200), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  const amanha = new Date(agora + DIA).toISOString();
  // a Produção com as artes todas prontas (Produzindo, com prazo) e uma entregue há 6 dias no SP
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, card_id, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f284-pronta', `Ponto Final ${dm(2)} SP`, 'SP', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['HOJE', 'AMANHÃ']), null, ha(2), null, amanha, agoraIso, agoraIso);
  inserir.run('f284-antiga', `Bloco Antigo ${dm(-6)} SP`, 'SP', 'entregue', JSON.stringify(['Enzo Prado']), JSON.stringify(['HOJE']), JSON.stringify(['HOJE']), null, ha(9), ha(6), null, agoraIso, agoraIso);
  // o palco de sempre: só as Produções do começo (as que os passos de antes criaram ficam arquivadas até o fim deste), nas
  // etapas do começo
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Jogo Antigo', 'Filme da Tarde', 'Ponto Final', 'Bloco Antigo'];
  const escondidas = db.prepare('SELECT id, claquete FROM producoes WHERE arquivada = 0').all().filter((l) => !DO_COMECO.some((c) => l.claquete.startsWith(c))).map((l) => l.id);
  const arquivar = db.prepare('UPDATE producoes SET arquivada = ? WHERE id = ?');
  for (const id of escondidas) arquivar.run(1, id);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ?, prazo_em = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha deste cenário conta com eles)
  const limpo = { 'producoes.recolhidos': ['FILMES', 'VTS'], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhosPorPraca': {} };
  const preferir = (prefs, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  for (const email of [LIA, EDU]) assert.equal((await preferir(limpo, email)).status, 200, 'as preferências limpas');
  const pilha = (p) => p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const abertas = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  try {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    // a pilha: as recolhidas numa coluna só, na ordem das praças, os Filmes e os VTs no fim; o RJ e o IN (vazios) nela
    assert.deepEqual(await abertas(p), ['G5', 'SP'], 'a 1600 px, as duas que cabem abertas');
    assert.deepEqual(await pilha(p), ['RJ', 'IN', 'FILMES', 'VTS'], 'a pilha na ordem das praças, os Filmes e os VTs no fim');
    const forma = await p.locator('.prod-blocos').evaluate((a) => {
      const pi = a.querySelector('.prod-pilha');
      const bs = [...pi.children].map((b) => b.getBoundingClientRect());
      const primeiraAberta = a.querySelector(':scope > .prod-bloco').getBoundingClientRect();
      return { umaColuna: new Set(bs.map((r) => Math.round(r.left))).size === 1, empilhadas: bs.every((r, i) => !i || r.top >= bs[i - 1].bottom), aEsquerda: bs[0].right <= primeiraAberta.left, vaza: pi.scrollWidth > pi.clientWidth, rolaDeLado: a.scrollWidth - a.clientWidth, larguraDaPilha: pi.getBoundingClientRect().width };
    });
    assert.ok(forma.umaColuna && forma.empilhadas && forma.aEsquerda && !forma.vaza && forma.rolaDeLado <= 1, `as recolhidas numa coluna à esquerda, sem rolar de lado nem vazar (${JSON.stringify(forma)})`);
    // #284 reaberto: na pilha, cada recolhida é a tira de sempre (a de antes do #284): a alça e a seta no topo, uma embaixo
    // da outra, o nome na vertical (16 px) e as contagens com as bolinhas embaixo, tudo à vista, também na vazia
    const tiras = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) =>
      bs.map((b) => {
        const [alca, seta, sigla, contas] = ['.prod-alca', '.prod-mostrar', '.prod-sigla', '.prod-contas-recolhido'].map((q) => b.querySelector(q));
        const r = [alca, seta, sigla, contas].map((e) => e.getBoundingClientRect());
        const centro = (x) => x.left + x.width / 2;
        return {
          praca: b.dataset.praca,
          emOrdem: r.every((x, i) => !i || x.top >= r[i - 1].bottom - 7),
          // o nome na vertical, lido de baixo para cima (o giro do nome da coluna fina)
          vertical: getComputedStyle(sigla.parentElement).writingMode === 'vertical-rl' && /rotate|matrix\(-1/.test(getComputedStyle(sigla.parentElement).transform) && r[2].height > r[2].width,
          centradas: r.every((x) => Math.abs(centro(x) - centro(r[0])) <= 2),
          aVista: [alca, seta].every((e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity !== '0'),
          sigla: parseFloat(getComputedStyle(sigla).fontSize),
          bolinhas: contas.querySelectorAll('li > i').length,
          largura: Math.round(b.getBoundingClientRect().width),
        };
      }),
    );
    assert.ok(tiras.every((t) => t.emOrdem && t.vertical && t.centradas && t.aVista && t.sigla === 16 && t.bolinhas === 3 && t.largura === 64), `as recolhidas com o visual de sempre (${JSON.stringify(tiras)})`);
    // as alças da recolhida e da aberta na mesma altura (o meio de cada uma)
    const alcas = await p.locator('.prod-alca').evaluateAll((as) => as.map((a) => { const r = a.getBoundingClientRect(); return { praca: a.closest('.prod-bloco').dataset.praca, meio: r.top + r.height / 2, visivel: getComputedStyle(a).visibility }; }));
    const daPilha = alcas.find((a) => a.praca === 'RJ');
    const daAberta = alcas.find((a) => a.praca === 'G5');
    assert.ok(Math.abs(daPilha.meio - daAberta.meio) <= 1, `a alça da recolhida e a da aberta na mesma altura (${JSON.stringify(alcas)})`);
    // a vazia não abre: o clique e a seta não fazem nada
    await p.locator('.prod-bloco[data-praca="RJ"]').click();
    await assentou(p);
    assert.deepEqual(await abertas(p), ['G5', 'SP'], 'a praça vazia não abre');
    assert.ok(await p.locator('.prod-bloco[data-praca="RJ"] .prod-mostrar').isDisabled(), 'a seta da vazia não abre');
    assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0], 'a vazia com as contagens em zero');
    // a contagem curta das artes
    assert.equal(await artesDoCard(cardDe(p, 'Ponto Final')), '2/2 artes', 'a contagem curta: "2/2 artes"');
    // as colunas mais largas (#284): a coluna com card na largura de leitura nova
    // (#412: a compacta, a Entregue de início, tem a largura mínima dela, --coluna-compacta)
    const larguras = await p.locator('.prod-blocos > .prod-bloco .prod-coluna:not(.fina):not(.compacta)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width));
    const compactas = await p.locator('.prod-blocos > .prod-bloco .prod-coluna.compacta:not(.fina)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width));
    assert.ok(compactas.every((w) => w >= 169), `as compactas na largura mínima delas (${compactas})`);
    // #402 (a C3): o bloco guarda o mínimo de 3 colunas de leitura (3 × 260 px), repartido 1 : 1,5 : 1; a Entrada e a
    // Entregue ficam com no mínimo 3/3,5 dele (~223 px), a Produzindo com 1,5 vez isso
    // #412: com a Entregue compacta, o mínimo é de 2 colunas de leitura repartidas 1 : 1,5 (a Entrada com ~207 px)
    assert.ok(larguras.every((w) => w >= (259 * 2) / 2.5), `as colunas com card na largura mínima (${larguras})`);
    assert.deepEqual(await passamDaBorda(p), [], 'nada passa da borda do card');
    await foto(p, 'computador-claro-pracas-recolhidas');

    // abrir uma recolhida: ela vai para a primeira posição das abertas, deslizando; as outras deslizam para a direita
    const quadros = () =>
      p.evaluate(
        () =>
          new Promise((ok) => {
            const q = [];
            const inicio = performance.now();
            const medir = () => {
              const x = (s) => document.querySelector(`.prod-bloco[data-praca="${s}"]`)?.getBoundingClientRect().left ?? null;
              q.push({ ms: Math.round(performance.now() - inicio), filmes: x('FILMES'), g5: x('G5') });
              if (performance.now() - inicio < 700) requestAnimationFrame(medir);
              else ok(q);
            };
            requestAnimationFrame(medir);
          }),
      );
    const deslizou = (q, k, onde) => {
      const xs = q.map((f) => f[k]).filter((x) => x !== null);
      const [de, para] = [xs[0], xs.at(-1)];
      const meio = xs.filter((x) => Math.abs(x - de) > 2 && Math.abs(x - para) > 2);
      assert.ok(Math.abs(para - de) > 20 && meio.length >= 2, `${onde}: desliza de ${de?.toFixed(0)} a ${para?.toFixed(0)} (${meio.length} quadros no meio)`);
      return { de, para };
    };
    const antesDeAbrir = await p.locator('.prod-bloco[data-praca="FILMES"]').evaluate((b) => b.getBoundingClientRect().left);
    const medindo = quadros();
    if (PASTA) {
      // os quadros da animação de abrir, devagar (a 1/8 da velocidade)
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Animation.enable');
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.125 });
      const lendo = medindo.catch(() => {});
      await lendo;
      await p.reload();
      await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
      await p.waitForTimeout(600);
      const devagar = p.locator('.prod-bloco[data-praca="FILMES"]').click();
      await devagar;
      for (const [i, ms] of [0, 300, 700, 1200, 2200].entries()) {
        await p.waitForTimeout(i ? ms - [0, 300, 700, 1200, 2200][i - 1] : 30);
        await p.screenshot({ path: join(PASTA, `abrir-quadro-${i + 1}.png`) });
      }
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
      await p.waitForTimeout(600);
      // de volta ao começo, para a medida em tempo real
      await p.locator('.prod-bloco[data-praca="FILMES"] .prod-recolher').click();
      await quieta(p);
    }
    await gravarMovimento(p);
    const medida = quadros();
    await p.locator('.prod-bloco[data-praca="FILMES"]').click();
    const q = await medida;
    await quieta(p);
    assert.deepEqual(await abertas(p), ['FILMES', 'G5', 'SP'], 'a que abriu na primeira posição das abertas');
    assert.deepEqual(await pilha(p), ['RJ', 'IN', 'VTS'], 'e saiu da pilha');
    const filmes = deslizou(q, 'filmes', 'a praça que abre');
    assert.ok(Math.abs(filmes.de - antesDeAbrir) < 4, `a praça sai de onde estava na pilha (${filmes.de} · ${antesDeAbrir})`);
    const g5 = deslizou(q, 'g5', 'a aberta vizinha');
    assert.ok(g5.para > g5.de, 'a vizinha desliza para a direita');
    const houve = await movimento(p);
    assert.ok(houve.includes('deslize bloco FILMES') && houve.includes('deslize bloco G5') && houve.includes('deslize bloco SP'), `as praças deslizam (${houve})`);
    await foto(p, 'computador-claro-pracas-abertas');
    // lembrada por pessoa: depois de recarregar, a ordem e a aberta ficam
    await p.reload();
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    // (#412: todas as que ela deixou abertas, na ordem dela)
    assert.deepEqual(await abertas(p), ['FILMES', 'G5', 'SP'], 'a ordem e as abertas lembradas');
    // fechar: volta à pilha, no lugar dela, deslizando
    await gravarMovimento(p);
    const fechando = quadros();
    await p.locator('.prod-bloco[data-praca="FILMES"] .prod-recolher').click();
    const qf = await fechando;
    await quieta(p);
    assert.deepEqual(await pilha(p), ['RJ', 'IN', 'FILMES', 'VTS'], 'fechada, volta ao lugar dela na pilha');
    await abrirAsPracas(p, ['SP']);
    await quieta(p);
    deslizou(qf, 'filmes', 'a praça que fecha');
    deslizou(qf, 'g5', 'a aberta que ocupa o lugar');

    // as divisórias de data em todas as colunas
    const dias = (praca, k) => coluna(p, praca, k).locator('.prod-dia:not(.prod-secao)').evaluateAll((ds) => ds.map((d) => `${d.querySelector('.prod-dia-botao > span').textContent}${d.hasAttribute('data-recolhido') ? ` (recolhida, ${d.querySelector('.prod-conta')?.textContent})` : ''}`));
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem', prazo(-2)], 'a Entrada pelo dia em que o card entrou');
    // #402: o Ponto Final (as artes todas prontas) está "Em aprovação": vai para a seção no topo, sem a divisória do dia
    assert.deepEqual(await dias('SP', 'produzindo'), [], 'a Produzindo só com o card em aprovação: sem divisória');
    assert.deepEqual(await textos(coluna(p, 'SP', 'produzindo').locator('.prod-secao')), ['Em aprovação'], 'o card em aprovação na seção (aberta: a conta só na recolhida, como os dias)');
    // #408: o fio depois da data na mesma cor do texto da data
    const fios = await p.locator('.prod-dia-nome').evaluateAll((ns) => ns.map((n) => [getComputedStyle(n).color, getComputedStyle(n, '::after').backgroundColor]));
    assert.ok(fios.length && fios.every(([cor, fio]) => cor === fio), `o fio na cor da data (${JSON.stringify(fios)})`);
    assert.deepEqual(await dias('G5', 'produzindo'), [prazo(2)], 'a Produzindo sem prazo, pela exibição');
    assert.deepEqual(await dias('G5', 'entregue'), ['ontem', `${prazo(-5)} (recolhida, 1)`], 'o Entregue com 7 dias, os mais antigos recolhidos');
    assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0, 'o card do dia recolhido fora da tela');
    // abrir a recolhida: o card abre a vaga
    await coluna(p, 'G5', 'entregue').locator('.prod-dia[data-recolhido] .prod-dia-botao').click();
    await cardDe(p, 'Jogo Antigo').waitFor();
    await quieta(p);
    // recolher a do Entrada (ontem): o card fecha a vaga, e a divisória mostra o dia e a contagem
    await coluna(p, 'SP', 'entrada').locator('.prod-dia').first().locator('.prod-dia-botao').click();
    await cardDe(p, 'Festa na Praça').waitFor({ state: 'detached' });
    await quieta(p);
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem (recolhida, 2)', prazo(-2)], 'a recolhida mostra o dia e a contagem');
    await foto(p, 'computador-claro-divisorias');
    // lembradas por pessoa
    await p.reload();
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem (recolhida, 2)', prazo(-2)], 'a divisória recolhida lembrada');
    assert.deepEqual(await dias('G5', 'entregue'), ['ontem', prazo(-5)], 'a aberta pela pessoa lembrada');
    // a outra pessoa vê como começa
    const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: EDU });
    await outra.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(outra.p);
    assert.deepEqual(await outra.p.locator('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entregue"] .prod-dia[data-recolhido]').count(), 1, 'a outra pessoa vê o Entregue como começa');
    await outra.ctx.close();
    // o vaivém das divisórias pelas Vagas
    await coluna(p, 'SP', 'entrada').locator('.prod-dia').nth(1).evaluate((d) => d.setAttribute('data-medir', 'vizinho'));
    const vaga = await movimentoDaVaga(p, { item: '.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="entrada"] .prod-card[data-producao]', vizinho: '[data-medir="vizinho"]', acao: () => coluna(p, 'SP', 'entrada').locator('.prod-dia').first().locator('.prod-dia-botao').click(), ms: 500 });
    assert.deepEqual(vagaSemSalto(vaga), [], 'a divisória abre a vaga dos cards, sem salto');
    await quieta(p);
    // devolve como estava
    await coluna(p, 'G5', 'entregue').locator('.prod-dia').nth(1).locator('.prod-dia-botao').click();
    await quieta(p);
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();

    // as capturas: a designer e o editor, computador e celular, claro e escuro
    if (PASTA) {
      for (const email of [LIA, EDU]) assert.equal((await preferir({ 'producoes.dias': { 'G5/entregue/x': true } }, email)).status, 200);
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
        for (const [aparelho, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', { ...devices['iPhone 13'] }]])
          for (const tema of ['light', 'dark']) {
            const nome = `${funcao}-${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
            const a = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes', { email });
            await a.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
            await quieta(a.p);
            if (aparelho === 'celular') await a.p.screenshot({ path: join(PASTA, `${nome}.png`), fullPage: true });
            else await foto(a.p, nome);
            assert.deepEqual(await rolagemNosCantos(a.p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
            assert.deepEqual(await checksVerdes(a.p), [], `${nome}: nenhum check verde`);
            await semRolagemDeLado(a.p, nome);
            assert.deepEqual(a.erros, [], `${nome}: sem erro na página`);
            await a.ctx.close();
          }
      await ladoALado(navegador, PASTA, 'computador-claro', ['designer-computador-claro', 'editor-computador-claro']);
      // os 5 estilos, claro e escuro
      for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
        for (const tema of ['light', 'dark']) {
          assert.equal((await preferir({ 'tema.estilo': e })).status, 200);
          const a = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 });
          await a.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          await foto(a.p, `estilo-${e}-${tema === 'dark' ? 'escuro' : 'claro'}`);
          assert.deepEqual(await rolagemNosCantos(a.p), [], `${e}: nenhuma barra de rolagem sobre canto arredondado`);
          await a.ctx.close();
        }
      // as Produções da edição
      for (const tema of ['light', 'dark']) {
        const a = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 }, '#/editor/producoes', { email: EDU });
        await a.p.locator('.prod-bloco, .prod-lendo, .prod-falha').first().waitFor();
        await foto(a.p, `edicao-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
        await a.ctx.close();
      }
    }
  } finally {
    db.prepare("DELETE FROM producoes WHERE id IN ('f284-pronta', 'f284-antiga')").run();
    for (const id of escondidas) arquivar.run(0, id);
    for (const email of [LIA, EDU]) await preferir(limpo, email);
  }
  console.log('ok: #284: as recolhidas numa pilha à esquerda, com o visual de sempre (a vazia não abre, as alças na mesma altura), o abrir e o fechar deslizando, as divisórias de data recolhíveis e lembradas, e "2/2 artes"');
}

/**
 * #412, as praças todas abertas e as colunas que expandem e contraem: no computador, sem o limite de 3 (abrir mais uma
 * não fecha nenhuma), lado a lado com a área rolando para o lado e a barra fora dos cantos arredondados dos blocos. Cada
 * coluna tem o botão no canto do topo (só o ícone, com o nome no title e no aria-label) que a alterna entre grande e
 * compacta, em todas as praças de uma vez, lembrado depois de recarregar (a preferência `producoes.compactas`); na
 * primeira vez, a Entregue compacta. O card compacto: o título numa linha (cortado no fim), a atração embaixo e as
 * bolinhas, sem a lista das artes e sem o redator. O título no Entregue nunca passa de uma linha, também com a coluna
 * grande. O celular continua como está: até 3 praças abertas, sem o botão, o Entregue de uma linha.
 */
async function asColunasDo412(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_412 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(300), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  // o palco: Produções fictícias no RJ e no IN (as praças sem nenhuma não abrem), e no Entregue do G5 uma claquete
  // longa, que antes quebrava em várias linhas
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c412-rj', `RIO Manhã ${dm(3)}`, 'RJ', 'entrada', '[]', '["HOJE"]', 'Manhã no Rio', ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-rj2', `RIO Tarde ${dm(2)}`, 'RJ', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ"]', 'Tarde no Rio', ha(2), null, agoraIso, agoraIso);
  inserir.run('c412-inter', `IN Jogo ${dm(4)}`, 'IN', 'entrada', '[]', '["HOJE"]', 'Jogo Internacional', ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-g5', `Viagem Curta ${dm(3)}`, 'G5', 'entrada', '[]', '["HOJE"]', 'Viagem Curta', ha(0), null, agoraIso, agoraIso);
  // #419: um VT (o filme vem do palco de sempre): os Filmes e os VTs abrem junto com as praças
  inserir.run('c412-vt', `VT Chamada ${dm(5)}`, 'G5', 'entrada', '[]', '["HOJE"]', null, ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-longa', `PRAIA LONGA(CURTA)19/1 / 2 (DP) ESPECIAL DE VERÃO`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Praia Longa', ha(3), ha(0), agoraIso, agoraIso);
  const preferir = (corpo, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhosPorPraca': {} };
  assert.equal((await preferir(limpo)).status, 200, 'as preferências limpas');
  const abertas = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const compactasNaTela = (p, praca = '') => p.locator(`.prod-bloco:not(.recolhido)${praca ? `[data-praca="${praca}"]` : ''} .prod-coluna:not(.fina)`).evaluateAll((cs) => [...new Set(cs.filter((c) => c.classList.contains('compacta')).map((c) => c.dataset.coluna))]);
  /** #457: os tamanhos das colunas de cada praça aberta fora a G5 (a que a pessoa mexe; também as finas, que guardam o
      tamanho para quando abrem), cada um uma vez */
  const tamanhosDasOutras = (p) => p.locator('.prod-blocos > .prod-bloco:not([data-praca="G5"]) .prod-coluna').evaluateAll((cs) => [...new Set(cs.map((c) => `${c.dataset.coluna}:${c.dataset.tamanho}`))].sort());
  const COMO_COMECAM = ['entrada:medio', 'entregue:compacto', 'produzindo:completo'];
  try {
    if (process.env.ANTES) {
      // o código de antes: só as capturas, no escuro, com o que abre sozinho
      const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await foto(p, 'computador-escuro-antes');
      await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: a.scrollWidth }));
      await foto(p, 'computador-escuro-antes-rolado');
      await ctx.close();
      return;
    }
    // a primeira vez (sem a preferência): a Entregue compacta, a Entrada e a Produzindo grandes (#440: a Entrada no
    // médio, a Produzindo no completo e a Entregue no compacto)
    const eu = await (await fetch(`${api}/eu`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    assert.ok(!('producoes.compactas' in (eu.preferencias ?? {})) && !('producoes.tamanhos' in (eu.preferencias ?? {})) && !Object.keys(eu.preferencias?.['producoes.tamanhosPorPraca'] ?? {}).length, 'a Lia ainda não escolheu os tamanhos');
    for (const tema of ['light', 'dark']) {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema, deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      // todas as praças com Produção abertas, lado a lado, com a área rolando para o lado; #419: os Filmes e os VTs
      // junto com elas, na ordem da Configuração (sem esperar sobrar lugar), e nenhum na pilha
      const lado = await abertas(p);
      assert.deepEqual(lado, ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN'], `${tema}: todas as praças com Produção abertas, os Filmes e os VTs com elas (${lado})`);
      assert.equal(await p.locator('.prod-pilha > .prod-bloco').count(), 0, `${tema}: nada na pilha`);
      // e continuam recolhíveis como qualquer bloco: o recolher manda para a pilha, e o clique nela abre de novo
      if (tema === 'dark') {
        await p.getByRole('button', { name: 'Recolher o bloco VTs' }).click();
        await p.locator('.prod-pilha > .prod-bloco[data-praca="VTS"]').waitFor();
        assert.ok(!(await abertas(p)).includes('VTS'), 'os VTs recolhidos saem das abertas');
        await p.locator('.prod-pilha > .prod-bloco[data-praca="VTS"]').click();
        await p.locator('.prod-blocos > .prod-bloco[data-praca="VTS"]').waitFor();
        await preferir(limpo);
        await p.reload();
        await cardDe(p, 'Novela Sinfonia').waitFor();
        await quieta(p);
      }
      const area = await p.locator('.prod-blocos').evaluate((a) => {
        const r = a.getBoundingClientRect();
        const barra = a.offsetHeight - a.clientHeight;
        const fundoDosBlocos = Math.max(...[...a.querySelectorAll(':scope > .prod-bloco')].map((b) => b.getBoundingClientRect().bottom));
        return { rola: a.scrollWidth > a.clientWidth + 1, foraDosCantos: fundoDosBlocos <= r.bottom - barra + 0.5, barra };
      });
      assert.ok(area.rola && area.foraDosCantos, `${tema}: a área rola para o lado, e a barra fica embaixo dos blocos, fora dos cantos (${JSON.stringify(area)})`);
      await semRolagemDeLado(p, `computador ${tema}`);
      // na primeira vez, a Entregue compacta em todas as praças
      assert.deepEqual(await compactasNaTela(p), ['entregue'], `${tema}: na primeira vez, só a Entregue compacta`);
      // o botão no canto direito do topo de cada coluna: só o ícone, com o nome no title e no aria-label (#440: o
      // tamanho de agora e o próximo)
      const botoes = await p.locator('.prod-bloco[data-praca="G5"] .prod-tamanho').evaluateAll((bs) => bs.map((b) => ({ nome: b.getAttribute('aria-label'), title: b.dataset.dica, texto: b.textContent.trim(), aDireita: b.getBoundingClientRect().right >= b.closest('h3').getBoundingClientRect().right - 12 })));
      assert.deepEqual(botoes.map((b) => b.nome), ['Cards da Entrada: médio. Passar para completo', 'Cards da Produzindo: completo. Passar para compacto', 'Cards da Entregue: compacto. Passar para médio'], `${tema}: o botão em cada coluna (${JSON.stringify(botoes)})`);
      assert.ok(botoes.every((b) => b.title === b.nome && !b.texto && b.aDireita), `${tema}: só o ícone, no canto direito, com o nome no title (${JSON.stringify(botoes)})`);
      // a compacta é mais estreita que a grande
      const l = await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna').evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.getBoundingClientRect().width])));
      assert.ok(l.entregue >= 169 && l.entregue < l.entrada - 20, `${tema}: a Entregue compacta mais estreita, sem passar do mínimo dela (${JSON.stringify(l)})`);
      // o título no Entregue numa linha, cortado no fim, com o inteiro no title
      const longa = cardDe(p, 'PRAIA LONGA');
      const titulo = await longa.locator('.prod-claquete').evaluate((e) => ({ linhas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), corta: e.scrollWidth > e.clientWidth, fim: getComputedStyle(e).textOverflow, title: e.dataset.dica }));
      assert.ok(titulo.linhas === 1 && titulo.corta && titulo.fim === 'ellipsis' && titulo.title.startsWith('PRAIA LONGA'), `${tema}: o título no Entregue numa linha, com reticências (${JSON.stringify(titulo)})`);
      await foto(p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-depois`);
      if (tema === 'dark') {
        await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: a.scrollWidth }));
        await assentou(p);
        await foto(p, 'computador-escuro-depois-rolado');
        await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: 0 }));
      }
      assert.deepEqual(erros, [], 'sem erros na página');
      await ctx.close();
    }

    // ---------- expandir e contrair: só na praça (#457; antes, em todas de uma vez), lembrado depois de recarregar ----------
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    // sem o limite de 3: recolher o RJ e abrir de novo não fecha nenhuma
    const antes = await abertas(p);
    assert.ok(antes.length > 3, `mais de 3 abertas no computador (${antes})`);
    await p.locator('.prod-bloco[data-praca="RJ"] .prod-recolher').click();
    await p.locator('.prod-bloco.recolhido[data-praca="RJ"]').waitFor();
    await abrirAsPracas(p, ['RJ']);
    await quieta(p);
    assert.deepEqual([...(await abertas(p))].sort(), [...antes].sort(), 'abrir mais uma não fecha nenhuma');
    // contrair a Entrada (no G5): vale só na G5 (#457; o botão gira, do médio ao completo e ao compacto, #440)
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entrada: médio. Passar para completo' }).click();
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entrada: completo. Passar para compacto' }).click();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p, 'G5'), ['entrada', 'entregue'], 'a Entrada compacta na G5');
    assert.deepEqual(await tamanhosDasOutras(p), COMO_COMECAM, 'nas outras praças, a Entrada como estava');
    assert.equal(await p.locator('.prod-bloco[data-praca="SP"]').getByRole('button', { name: 'Cards da Entrada: médio. Passar para completo' }).count(), 1, 'o botão da outra praça continua no tamanho dela');
    // o card compacto: o título numa linha, a atração embaixo e as bolinhas (com o "+"), sem as artes e sem o redator
    // #457: um card da Entrada da G5 (a Festa é do SP, que fica como estava)
    const festa = cardDe(p, 'Viagem Curta');
    const compacto = await festa.evaluate((c) => ({ uma: c.classList.contains('uma'), linhas: Math.round(c.querySelector('.prod-claquete').getBoundingClientRect().height / parseFloat(getComputedStyle(c.querySelector('.prod-claquete')).lineHeight)), atracaoEmbaixo: c.querySelector('.prod-atracao').getBoundingClientRect().top >= c.querySelector('.prod-claquete').getBoundingClientRect().bottom - 1, gente: !!c.querySelector('.prod-gente'), artes: !!c.querySelector('.prod-lista-artes, .prod-artes'), redator: !!c.querySelector('.prod-redator') }));
    assert.ok(compacto.uma && compacto.linhas === 1 && compacto.atracaoEmbaixo && compacto.gente && !compacto.artes && !compacto.redator, `o card compacto: o título numa linha, a atração e as bolinhas (${JSON.stringify(compacto)})`);
    // expandir a Entregue (#440: o médio): o card inteiro, com o título ainda numa linha
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entregue: compacto. Passar para médio' }).click();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p, 'G5'), ['entrada'], 'a Entregue grande na G5');
    assert.deepEqual(await tamanhosDasOutras(p), COMO_COMECAM, 'nas outras praças, a Entregue compacta como estava');
    const grande = await cardDe(p, 'PRAIA LONGA').evaluate((c) => ({ uma: c.classList.contains('uma'), linhas: Math.round(c.querySelector('.prod-claquete').getBoundingClientRect().height / parseFloat(getComputedStyle(c.querySelector('.prod-claquete')).lineHeight)) }));
    assert.ok(!grande.uma && grande.linhas === 1, `na Entregue grande, o card inteiro e o título numa linha (${JSON.stringify(grande)})`);
    await foto(p, 'computador-escuro-entrada-compacta-entregue-grande');
    // nada vaza, nada de unha
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], 'nada vaza do card');
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    // lembrado: no servidor e depois de recarregar
    await p.waitForFunction(async () => JSON.stringify((await (await fetch('/api/eu')).json()).preferencias?.['producoes.tamanhosPorPraca']) === JSON.stringify({ G5: { entrada: 'compacto', produzindo: 'completo', entregue: 'medio' } }));
    await p.reload();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p, 'G5'), ['entrada'], 'depois de recarregar, a G5 como a pessoa deixou');
    assert.deepEqual(await tamanhosDasOutras(p), COMO_COMECAM, 'depois de recarregar, as outras como estavam');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    // a outra pessoa, sem escolha: a Entregue compacta
    const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
    await cardDe(outra.p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(await compactasNaTela(outra.p), ['entregue'], 'a outra pessoa, como começa');
    await outra.ctx.close();

    // ---------- o celular continua como está ----------
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await cardDe(cel.p, 'Novela Sinfonia').waitFor();
    await quieta(cel.p);
    assert.ok((await abertas(cel.p)).length <= 3, `no celular, até 3 abertas (${await abertas(cel.p)})`);
    assert.equal(await cel.p.locator('.prod-tamanho').count(), 0, 'no celular, sem o botão');
    assert.equal(await cel.p.locator('.prod-coluna[data-coluna="entrada"] .prod-card.uma').count(), 0, 'no celular, a Entrada com o card de sempre (a escolha do computador não vale)');
    assert.ok((await cel.p.locator('.prod-coluna[data-coluna="entregue"] .prod-card').count()) === (await cel.p.locator('.prod-coluna[data-coluna="entregue"] .prod-card.uma').count()), 'no celular, o Entregue de uma linha');
    await semRolagemDeLado(cel.p, 'celular');
    await cel.ctx.close();
    console.log('ok: #412: todas as praças abertas no computador, com a área rolando para o lado; as colunas grandes e compactas por praça (#457), lembradas; o título do Entregue numa linha; o celular como antes');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c412-%'").run();
    await preferir({ ...limpo, 'producoes.tamanhos': { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' } });
  }
}

/** #454: cada coluna tem uma largura fixa pelo tamanho dos cards; a praça é a soma das colunas; sem esticar; trocar o
    tamanho mexe só na praça dela. Medições (e as capturas, em CAPTURAS_454). */
async function aLarguraFixaDoTamanhoDo454(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_454 || '';
  const ROTULO = process.env.ROTULO_454 || 'depois';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const preferir = (t) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhos': t, 'producoes.tamanhosPorPraca': {} }) });
  const medidas = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.prod-bloco:not(.recolhido)')].map((b) => [b.dataset.praca, { bloco: Math.round(b.getBoundingClientRect().width * 10) / 10, esq: Math.round(b.getBoundingClientRect().left * 10) / 10, colunas: Object.fromEntries([...b.querySelectorAll('.prod-coluna')].map((c) => [c.dataset.coluna + (c.classList.contains('fina') ? '(fina)' : '') + ':' + c.dataset.tamanho, Math.round(c.getBoundingClientRect().width * 10) / 10])) }])));
  // a troca da Produzindo da G5 (completo para médio), em quadros, com as outras praças à vista (as animações pausadas e andadas)
  const trocaEmQuadros = async (p) => {
    await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="produzindo"] .prod-tamanho').click();
    await p.evaluate(() => document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.pause()));
    for (const t of [0, 60, 120, 240]) {
      await p.evaluate((t) => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => { a.currentTime = t; }); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }, t);
      if (PASTA) await p.screenshot({ path: join(PASTA, `${ROTULO}-troca-${String(t).padStart(3, '0')}.png`) });
    }
    await p.evaluate(() => document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.finish()));
  };
  const COMPACTO = 170, MEDIO = 260, COMPLETO = 340, FINA = 34, POR_DENTRO = 22;
  const lar = { compacto: COMPACTO, medio: MEDIO, completo: COMPLETO };
  let g5Larg1440 = 0;
  const INICIO = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
  // o palco: a Entrada da G5 com um card (abre na largura do tamanho dela); as outras praças como estão
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const agoraIso = new Date().toISOString();
  inserir.run('c454-entrada', `Viagem Sonora ${dm(2)}`, 'G5', 'entrada', '[]', '["HOJE 23H"]', 'Domingo de Festa', ha(0), null, null, agoraIso, agoraIso);
  const pesos = (m) => Object.fromEntries(Object.entries(m).map(([praca, b]) => [praca, JSON.stringify(Object.entries(b.colunas).map(([n, w]) => [n.split(':')[0], w])) + `|${b.bloco}`]));
  for (const [largura, rot] of [[1440, '1440'], [1920, '1920']]) {
    await preferir(INICIO);
    // TEMA_454=dark para as capturas no escuro
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: largura, height: 900 }, colorScheme: process.env.TEMA_454 || 'light' });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    const m = await medidas(p);
    console.log('MEDIDAS454', rot, JSON.stringify(m));
    if (PASTA) await p.screenshot({ path: join(PASTA, `${ROTULO}-${rot}.png`) });
    if (ROTULO !== 'depois') { if (largura === 1440) await trocaEmQuadros(p); await ctx.close(); continue; }
    // as larguras fixas pelo tamanho: a Produzindo no completo, a Entregue no compacto, a Entrada no médio (a G5 abre a Entrada que ganhou card)
    const g5 = m.G5.colunas;
    assert.equal(g5['entrada:medio'], MEDIO, `${rot}: a Entrada com card abre na largura do médio (${JSON.stringify(g5)})`);
    assert.equal(g5['produzindo:completo'], COMPLETO, `${rot}: a Produzindo no completo`);
    assert.equal(g5['entregue:compacto'], COMPACTO, `${rot}: a Entregue no compacto`);
    for (const [praca, b] of Object.entries(m)) {
      const soma = Object.values(b.colunas).reduce((t, w) => t + w, 0);
      assert.ok(Math.abs(b.bloco - (soma + POR_DENTRO)) <= 1, `${rot}: a praça ${praca} tem a largura da soma das colunas (${b.bloco} x ${soma + POR_DENTRO})`);
      for (const [n, w] of Object.entries(b.colunas)) assert.equal(w, n.includes('(fina)') ? FINA : lar[n.split(':')[1]], `${rot}: ${praca} ${n}`);
    }
    // a G5 tem a mesma largura nas duas telas: nada estica
    if (largura === 1440) { assert.ok(await p.evaluate(() => { const a = document.querySelector('.prod-blocos'); return a.scrollWidth > a.clientWidth; }), '1440: as praças não cabem e a área rola para o lado'); g5Larg1440 = m.G5.bloco; }
    else {
      assert.equal(m.G5.bloco, g5Larg1440, '1920: a G5 não esticou');
      // a sobra: na rodada inteira, os passos de antes deixam mais praças abertas do que cabem em 1920; a janela cresce até
      // caberem todas com folga, e as praças ficam com as mesmas larguras, a sobra à direita, sem rolar
      const precisa = await p.evaluate(() => document.querySelector('.prod-blocos').scrollWidth);
      if (precisa + 200 > largura) {
        await p.setViewportSize({ width: precisa + 300, height: 900 });
        await quieta(p);
      }
      const larga = await medidas(p);
      assert.deepEqual(pesos(larga), pesos(m), '1920 e mais: as praças não esticam com a janela');
      const sobra = await p.evaluate(() => { const a = document.querySelector('.prod-blocos'); const ultimo = [...a.querySelectorAll('.prod-bloco')].pop().getBoundingClientRect(); return { direita: Math.round(innerWidth - ultimo.right), rola: a.scrollWidth > a.clientWidth + 1 }; });
      assert.ok(sobra.direita > 40 && !sobra.rola, `1920: a sobra fica à direita, sem esticar nem rolar (${JSON.stringify(sobra)})`);
    }
    // trocar o tamanho de uma coluna da G5 mexe só nela e na praça dela: as outras praças ficam com as mesmas colunas e largura
    const antes = await medidas(p);
    const bloco = p.locator('.prod-bloco[data-praca="G5"]');
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click(); // completo -> compacto
    await quieta(p);
    await assentou(p);
    const depois = await medidas(p);
    assert.equal(depois.G5.colunas['produzindo:compacto'], COMPACTO, `${rot}: a Produzindo da G5 no compacto`);
    assert.equal(depois.G5.bloco, antes.G5.bloco - (COMPLETO - COMPACTO), `${rot}: a G5 encolheu só o que a coluna encolheu`);
    for (const praca of Object.keys(antes).filter((x) => x !== 'G5')) assert.equal(pesos(depois)[praca], pesos(antes)[praca], `${rot}: a praça ${praca} não mudou de colunas nem de largura`);
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click();
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click(); // volta ao completo
    await quieta(p);
    if (PASTA && largura === 1440) { await preferir(INICIO); await p.reload(); await cardDe(p, 'Novela Sinfonia').waitFor(); await quieta(p); await trocaEmQuadros(p); }
    await ctx.close();
  }
  // #450 (levado para cá no #457): com a coluna rolada, nada passa por cima do topo dela (a pílula do designer, o "+", o
  // marca-texto) nos três tamanhos, a fenda aparece, nada vaza das colunas e o celular não rola para o lado
  if (ROTULO === 'depois') {
    const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
    const bloco = (p) => p.locator('.prod-bloco[data-praca="G5"]');
    await preferir(INICIO);
    {
      const ins = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, prioridade, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (let i = 0; i < 24; i++) {
        ins.run(`c450-p${i}`, `Encontro Praças ${dm(4 + (i % 3))} (${i})`, 'G5', 'produzindo', i % 2 ? '["Dora Lima","Enzo Prado"]' : '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(0), null, emDias(3 + (i % 4)), agoraIso, agoraIso);
        ins.run(`c450-e${i}`, `Encontro Praças ${dm(-1 - (i % 3))} (${i})`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(2), ha(0), null, agoraIso, agoraIso);
      }
      const rolada = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } });
      const q = rolada.p;
      await cardDe(q, 'Novela Sinfonia').waitFor();
      await quieta(q);
      const mexer = async (k, t) => { while ((await bloco(q).locator(`.prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho')) !== t) { await bloco(q).locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click(); await quieta(q); } };
      const sobrepoe = () => q.locator('.prod-bloco[data-praca="G5"] .prod-colunas').evaluate(async (area) => {
        const falhas = [];
        for (const k of ['entrada', 'produzindo', 'entregue']) {
          const col = area.querySelector(`.prod-coluna[data-coluna="${k}"]`);
          const h = col.querySelector('h3');
          for (const y of [200, 400, 800, 1200]) {
            area.scrollTop = y;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const r = h.getBoundingClientRect();
            for (let fx = 0.05; fx < 1; fx += 0.1) for (let fy = 0.1; fy < 1; fy += 0.2) {
              const x = r.left + r.width * fx; const yy = r.top + r.height * fy;
              const topo = document.elementsFromPoint(x, yy)[0];
              if (topo && !h.contains(topo) && !col.contains(topo) === false && topo !== col) falhas.push(`${k}@${y}: ${topo.className?.baseVal ?? topo.className}`);
            }
          }
          area.scrollTop = 0;
        }
        return [...new Set(falhas)];
      });
      for (const t of ['completo', 'medio', 'compacto']) {
        await mexer('produzindo', t); await mexer('entregue', t); await mexer('entrada', t);
        const falhas = await sobrepoe();
        assert.deepEqual(falhas, [], `com os cards ${t}, nada passa por cima do topo da coluna rolada`);
        if (t === 'completo') {
          await bloco(q).locator('.prod-colunas').evaluate((a) => { a.scrollTop = 500; });
          // a espera: a fenda assenta (a coberta em 1, as outras em 0) depois da rolagem e da transição
          await q.waitForFunction(() => {
            const cs = [...document.querySelectorAll('.prod-bloco[data-praca="G5"] .prod-coluna')];
            return cs.some((c) => 'coberta' in c.dataset) && cs.every((c) => Math.abs(Number(getComputedStyle(c.querySelector('h3'), '::after').opacity) - ('coberta' in c.dataset ? 1 : 0)) < 0.001);
          });
          const fenda = await bloco(q).locator('.prod-coluna').evaluateAll((cs) => cs.map((c) => [c.dataset.coluna, 'coberta' in c.dataset, getComputedStyle(c.querySelector('h3'), '::after').opacity]));
          assert.ok(fenda.filter(([, c]) => c).every(([, , o]) => Number(o) > 0.99) && fenda.some(([, c]) => c), `a fenda aparece nas colunas com card por baixo (${JSON.stringify(fenda)})`);
        }
      }
      // nada vaza das colunas, em nenhum tamanho
      const vaza = await q.locator('.prod-coluna').evaluateAll((cs) => cs.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.dataset.coluna));
      assert.deepEqual(vaza, [], 'nada vaza das colunas');
      assert.deepEqual(rolada.erros, [], 'sem erros na página');
      await rolada.ctx.close();
      db.prepare("DELETE FROM producoes WHERE id LIKE 'c450-%'").run();
    }
    // o celular: uma coluna embaixo da outra, sem rolar para o lado
    {
      const cel = await abrir(navegador, url, { viewport: { width: 390, height: 844 } });
      await cardDe(cel.p, 'Novela Sinfonia').waitFor();
      await quieta(cel.p);
      const lado = await cel.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(lado <= 1, `no celular, sem rolar para o lado (${lado})`);
      await cel.ctx.close();
    }
  }
  await preferir(INICIO);
  console.log('ok: #454 larguras fixas (e, do #450, a coluna rolada sem nada por cima do topo nos três tamanhos)');
}

/** #452: a troca de tamanho dos cards de uma coluna, medida quadro a quadro: a largura das colunas, o card que estava à
    vista e a rolagem. Com CAPTURAS_452, também os quadros em PNG (as animações pausadas e andadas à mão). */
async function aTrocaDeTamanhoDo452(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_452 || '';
  const ROTULO = process.env.ROTULO_452 || 'depois';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  const ins = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, prioridade, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < 24; i++) {
    ins.run(`c452-p${i}`, `Encontro Praças ${dm(4 + (i % 3))} (${i})`, 'G5', 'produzindo', i % 2 ? '["Dora Lima","Enzo Prado"]' : '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(0), null, emDias(3 + (i % 4)), agoraIso, agoraIso);
    ins.run(`c452-e${i}`, `Encontro Praças ${dm(-1 - (i % 3))} (${i})`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', null, ha(2), ha(0), null, agoraIso, agoraIso);
    if (i < 10) ins.run(`c452-n${i}`, `Viagem Sonora ${dm(2 + i)} (${i})`, 'G5', 'entrada', '[]', '["HOJE 23H"]', 'Domingo de Festa', null, ha(0), null, null, agoraIso, agoraIso);
  }
  const base = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhosPorPraca': {} };
  const preferir = (t) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ ...base, 'producoes.tamanhos': t }) });
  await preferir({ entrada: 'medio', produzindo: 'completo', entregue: 'medio' });
  const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await quieta(p);
  const bloco = p.locator('.prod-bloco[data-praca="G5"]');
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  // rola a praça até o meio e anota o card que está à vista no alto da coluna Entregue
  await bloco.locator('.prod-colunas, .prod-coluna .prod-cards').evaluateAll((ls) => ls.forEach((l) => { if (getComputedStyle(l).overflowY === 'auto') l.scrollTop = 700; }));
  await assentou(p);
  await p.evaluate(() => {
    window.__q = [];
    const b = document.querySelector('.prod-bloco[data-praca="G5"]');
    const ancora = (k) => { const h = b.querySelector(`.prod-coluna[data-coluna="${k}"] h3`).getBoundingClientRect().bottom; return [...b.querySelectorAll(`.prod-coluna[data-coluna="${k}"] .prod-card`)].find((c) => c.getBoundingClientRect().bottom > h + 4); };
    window.__ancora = { entrada: ancora('entrada')?.dataset.producao, entregue: ancora('entregue')?.dataset.producao };
    window.__grava = (ms) => new Promise((ok) => {
      const t0 = performance.now();
      const quadro = () => {
        const t = performance.now() - t0;
        const col = (k) => b.querySelector(`.prod-coluna[data-coluna="${k}"]`).getBoundingClientRect().width;
        const top = (id) => document.querySelector(`.prod-card[data-producao="${id}"]`)?.getBoundingClientRect().top ?? null;
        const alt = (id) => document.querySelector(`.prod-card[data-producao="${id}"]`)?.getBoundingClientRect().height ?? null;
        const rolas = [...b.querySelectorAll('.prod-colunas, .prod-coluna .prod-cards')].filter((l) => getComputedStyle(l).overflowY === 'auto').map((l) => l.scrollTop);
        window.__q.push({ t: Math.round(t), larg: [col('entrada'), col('produzindo'), col('entregue')].map(Math.round), topoEntrada: top(window.__ancora.entrada), altEntrada: alt(window.__ancora.entrada), topoEntregue: top(window.__ancora.entregue), altEntregue: alt(window.__ancora.entregue), rolas, min: getComputedStyle(b.querySelector('.prod-colunas')).minWidth });
        if (t < ms) requestAnimationFrame(quadro); else ok();
      };
      requestAnimationFrame(quadro);
    });
  });
  // a troca andada à mão: as animações pausadas e levadas de 20 em 20 ms (o quadro de verdade é lento aqui). Mede o card à
  // vista da coluna que mudou (a âncora) e o de baixo dele (o vizinho), as larguras e a rolagem, antes do clique e a cada passo
  const medir = (k) => p.evaluate((k) => {
    const b = document.querySelector('.prod-bloco[data-praca="G5"]');
    const col = (c) => Math.round(b.querySelector(`.prod-coluna[data-coluna="${c}"]`).getBoundingClientRect().width * 10) / 10;
    const ancora = document.querySelector(`.prod-card[data-producao="${window.__ancora[k]}"]`);
    const viz = ancora?.closest('li')?.nextElementSibling?.querySelector('.prod-card') ?? ancora?.closest('.vaga-y')?.nextElementSibling?.querySelector('.prod-card');
    const rolas = [...b.querySelectorAll('.prod-colunas, .prod-coluna .prod-cards')].filter((l) => getComputedStyle(l).overflowY === 'auto');
    return { larg: [col('entrada'), col('produzindo'), col('entregue')], ancora: ancora?.getBoundingClientRect().top ?? null, vizinho: viz?.getBoundingClientRect().top ?? null, altAncora: ancora?.getBoundingClientRect().height ?? null, rolagem: rolas.map((l) => Math.round(l.scrollTop)), min: getComputedStyle(b.querySelector('.prod-colunas')).minWidth };
  }, k);
  const trocar = async (k) => {
    await p.evaluate((k) => {
      const b = document.querySelector('.prod-bloco[data-praca="G5"]');
      const h = b.querySelector(`.prod-coluna[data-coluna="${k}"] h3`).getBoundingClientRect().bottom;
      window.__ancora[k] = [...b.querySelectorAll(`.prod-coluna[data-coluna="${k}"] .prod-card`)].find((c) => c.getBoundingClientRect().bottom > h + 4)?.dataset.producao;
    }, k);
    const antes = await medir(k);
    const tamanhoAntes = await bloco.locator(`.prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho');
    // #454: o relógio das animações parado antes do clique (a máquina lenta não deixa a troca andar sozinha até a pausa)
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
    await bloco.locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click();
    await p.waitForFunction(([k, t]) => document.querySelector(`.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="${k}"]`).dataset.tamanho !== t, [k, tamanhoAntes]);
    const passos = await p.evaluate(async () => {
      const anims = document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime));
      anims.forEach((a) => a.pause());
      window.__n = anims.length;
      if (window.DEBUG) console.log('x');
      return anims.length;
    });
    if (process.env.DEBUG_452) console.log('DBG', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('.prod-bloco[data-praca="G5"] .prod-colunas'); return { tp: getComputedStyle(c).transitionProperty, troca: document.querySelector('.prod-blocos').hasAttribute('data-troca'), tipos: [...new Set(document.getAnimations().map((a) => a.constructor.name + ':' + (a.transitionProperty ?? '')))] }; })));
    const q = [];
    for (let t = 0; t <= 260; t += 20) {
      await p.evaluate((t) => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => { a.currentTime = t; }); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }, t);
      q.push({ t, ...(await medir(k)) });
      if (PASTA && ROTULO_QUADROS.includes(`${k}`)) await bloco.screenshot({ path: join(PASTA, `${ROTULO}-${k}-${String(t).padStart(3, '0')}.png`) });
    }
    await p.evaluate(() => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.finish()); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); });
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
    return { antes, q, animacoes: passos };
  };
  const resumo = (nome, { antes, q, animacoes }) => {
    const todos = [antes, ...q];
    const salto = (f) => Math.round(Math.max(...todos.slice(1).map((x, i) => Math.abs((f(x) ?? 0) - (f(todos[i]) ?? 0)))));
    const r = { nome, animacoes, saltoAncora: salto((x) => x.ancora), saltoVizinho: salto((x) => x.vizinho), saltoRolagem: salto((x) => x.rolagem[0]), saltoLarguraEntrada: salto((x) => x.larg[0]), saltoLarguraEntregue: salto((x) => x.larg[2]), saltoMin: salto((x) => parseFloat(x.min) || 0), saltoDoClique: Math.round(Math.abs((q[0].ancora ?? 0) - (antes.ancora ?? 0))), larguraAntes: antes.larg, larguraDepois: q[q.length - 1].larg };
    console.log('TROCA452', JSON.stringify(r)); if (process.env.DEBUG_452) console.log('PASSOS', JSON.stringify(todos.map((x) => [x.min, x.larg[0], Math.round(x.ancora), Math.round(x.vizinho)])));
    return r;
  };
  const rs = [];
  const ROTULO_QUADROS = process.env.QUADROS_452 || '';
  rs.push(resumo('entrada medio->completo', await trocar('entrada')));
  rs.push(resumo('entrada completo->compacto', await trocar('entrada')));
  rs.push(resumo('entregue medio->completo', await trocar('entregue')));
  rs.push(resumo('entregue completo->compacto', await trocar('entregue')));
  // o que se mede: a rolagem presa ao card à vista, as larguras e o mínimo deslizando, os cards sem salto de uma vez
  for (const r of rs) {
    assert.ok(r.saltoDoClique <= 2 && r.saltoAncora <= 2, `${r.nome}: o card à vista não se mexe na tela (${JSON.stringify(r)})`);
    assert.ok(r.saltoVizinho <= 40, `${r.nome}: o card de baixo desliza, sem salto (${r.saltoVizinho}px num quadro)`);
    assert.ok(r.saltoMin < 90, `${r.nome}: o mínimo do bloco desliza (${r.saltoMin}px num quadro)`);
  }
  // a mesma duração para as larguras e para os cards (uma só: a do deslize)
  const duracoes = await p.evaluate(async () => {
    document.querySelector('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entrada"] .prod-tamanho').click();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return [...new Set(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime) && (a.transitionProperty === 'grid-template-columns' || a.transitionProperty === 'min-width' || (a.effect.target?.classList?.contains('prod-card') && !a.transitionProperty))).map((a) => Math.round(a.effect.getComputedTiming().duration)))];
  });
  assert.deepEqual(duracoes, [240], 'as larguras, o mínimo e os cards trocam na mesma duração');
  // movimento reduzido: troca direta (nenhum deslize dos cards, a largura sem transição)
  const reduz = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await cardDe(reduz.p, 'Novela Sinfonia').waitFor();
  await quieta(reduz.p);
  const direta = await reduz.p.evaluate(async () => {
    document.querySelector('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entrada"] .prod-tamanho').click();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const transicoes = document.getAnimations().filter((a) => a.transitionProperty === 'grid-template-columns' || a.transitionProperty === 'min-width');
    return { cards: document.querySelectorAll('.prod-card.deslizando').length, troca: document.querySelector('.prod-blocos').hasAttribute('data-troca'), transicoes: transicoes.length, alvos: transicoes.map((a) => `${a.transitionProperty} ${a.effect.target.className}`) };
  });
  assert.deepEqual(direta, { cards: 0, troca: false, transicoes: 0, alvos: [] }, 'com o movimento reduzido, a troca é direta');
  await reduz.ctx.close();
  if (process.env.SAIDA_452) writeFileSync(process.env.SAIDA_452, JSON.stringify(rs, null, 1));
  await ctx.close();
  await preferir({ entrada: 'medio', produzindo: 'completo', entregue: 'compacto' });
  console.log('ok: #452 medição');
}

/**
 * #440, os três tamanhos de card: o botão no canto do topo de cada coluna gira o tamanho dos cards dela, compacto →
 * médio → completo, só naquela praça (#457; antes, em todas de uma vez), lembrado por pessoa (a preferência
 * `producoes.tamanhosPorPraca`; a `producoes.tamanhos` de antes é o tamanho inicial de toda praça). Na primeira
 * vez, a Entrada no médio, a Produzindo no completo e a Entregue no compacto; quem já tinha escolhido as compactas
 * (#412) fica com o que via. O compacto é o card de uma linha (as bolinhas, o título e a atração embaixo); o médio, o
 * card sem a lista das artes (a conta e o prazo); o completo, com a lista das artes e o prazo embaixo dela. Em todos, a
 * atração logo embaixo do título. O título curto ("ALTAS 5/12") fica numa linha em todos os tamanhos e colunas; o longo
 * quebra dentro do card, sem vazar.
 */
async function osTamanhosDo440(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_440 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome, alvo) => PASTA && (await quieta(p), await p.waitForTimeout(300), await (alvo ?? p).screenshot({ path: join(PASTA, `${ANTES ? 'antes' : 'depois'}-${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  // o palco: no G5, um "ALTAS" curto em cada coluna (com a lista das artes e o prazo) e um título longo na Entrada
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c440-entrada', `ALTAS ${dm(2)}`, 'G5', 'entrada', '[]', '["ALTAS DO DOMINGO","SÓ AQUI"]', 'Domingo de Festa', ha(0), null, emDias(2), agoraIso, agoraIso);
  inserir.run('c440-produzindo', `ALTAS ${dm(3)}`, 'G5', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', ha(0), null, emDias(3), agoraIso, agoraIso);
  inserir.run('c440-entregue', `ALTAS ${dm(-1)}`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', ha(2), ha(0), null, agoraIso, agoraIso);
  inserir.run('c440-longa', 'CHAMADA DO ESPECIAL DE FIM DE ANO COM TODOS OS ARTISTAS DA CASA 31/12', 'G5', 'entrada', '[]', '["HOJE"]', 'Especial de Fim de Ano', ha(0), null, null, agoraIso, agoraIso);
  const preferir = (corpo, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const INICIO = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhosPorPraca': {} };
  const tamanhosNaTela = (p) => p.locator('.prod-bloco[data-praca="G5"] .prod-coluna:not(.fina)').evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.dataset.tamanho])));
  const bloco = (p) => p.locator('.prod-bloco[data-praca="G5"]');
  /** O card na tela: o tamanho que ele mostra, as linhas do título e onde fica a atração. */
  const comoEsta = (p, id) =>
    p.locator(`.prod-card[data-producao="${id}"]`).evaluate((c) => {
      const t = c.querySelector('.prod-claquete');
      const a = c.querySelector('.prod-atracao');
      const lista = c.querySelector('.prod-lista-artes');
      const rt = t.getBoundingClientRect();
      const ra = a.getBoundingClientRect();
      // o que fica entre o título e a atração (a atração vem logo embaixo do título, nada no meio)
      const noMeio = [...c.querySelectorAll('.prod-lista-artes, .prod-linha, .campanhas, .prod-pe')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= rt.bottom - 1 && r.bottom <= ra.top + 1; }).map((e) => e.className);
      return {
        tamanho: c.classList.contains('uma') ? 'compacto' : lista ? 'completo' : 'medio',
        linhas: Math.round(rt.height / parseFloat(getComputedStyle(t).lineHeight)),
        atracaoEmbaixo: ra.top >= rt.bottom - 1 && Math.abs(ra.left - rt.left) < 6,
        noMeio,
        listaDepoisDaAtracao: !lista || lista.getBoundingClientRect().top >= ra.bottom - 1,
        conta: !!c.querySelector('.prod-artes'),
      };
    });
  try {
    await preferir(limpo);
    if (ANTES) {
      // o código de antes: só as capturas, no escuro
      const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await foto(p, 'computador-escuro');
      await foto(p, 'g5-escuro', bloco(p));
      await ctx.close();
      return;
    }
    // quem já tinha escolhido as compactas (#412) fica com o que via: a Produzindo compacta, a Entrada e a Entregue grandes
    assert.equal((await preferir({ 'producoes.compactas': ['produzindo'] }, CHEFE)).status, 200, 'a escolha antiga da outra pessoa');
    const antiga = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
    await cardDe(antiga.p, 'Novela Sinfonia').waitFor();
    await quieta(antiga.p);
    assert.deepEqual(await tamanhosNaTela(antiga.p), { entrada: 'medio', produzindo: 'compacto', entregue: 'medio' }, 'a escolha antiga vira os tamanhos');
    await antiga.ctx.close();

    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    // a primeira vez: cada coluna no tamanho de antes
    assert.deepEqual(await tamanhosNaTela(p), INICIO, 'na primeira vez, a Entrada no médio, a Produzindo no completo e a Entregue no compacto');
    await foto(p, 'computador-escuro');
    await foto(p, 'g5-escuro-inicio', bloco(p));
    const confere = async (k, tamanho, onde) => {
      const id = `c440-${k}`;
      const c = await comoEsta(p, id);
      assert.equal(c.tamanho, tamanho, `${onde}: o card da ${k} no ${tamanho} (${JSON.stringify(c)})`);
      // o título curto numa linha, em todos os tamanhos
      assert.equal(c.linhas, 1, `${onde}: "ALTAS" numa linha na ${k} (${JSON.stringify(c)})`);
      // a atração logo embaixo do título, em todos os tamanhos; a lista, embaixo dela
      assert.ok(c.atracaoEmbaixo && !c.noMeio.length && c.listaDepoisDaAtracao, `${onde}: a atração embaixo do título na ${k} (${JSON.stringify(c)})`);
      // o médio tem a conta das artes; o compacto e o completo, não
      assert.equal(c.conta, tamanho === 'medio', `${onde}: a conta das artes só no médio (${JSON.stringify(c)})`);
    };
    for (const [k, t] of Object.entries(INICIO)) await confere(k, t, 'de início');
    // o título longo quebra dentro do card, sem vazar
    const longa = await p.locator('.prod-card[data-producao="c440-longa"]').evaluate((c) => {
      const t = c.querySelector('.prod-claquete');
      const r = c.getBoundingClientRect();
      const rt = t.getBoundingClientRect();
      return { linhas: Math.round(rt.height / parseFloat(getComputedStyle(t).lineHeight)), dentro: rt.right <= r.right + 0.5 && t.scrollWidth <= t.clientWidth + 1 };
    });
    assert.ok(longa.linhas > 1 && longa.dentro, `o título longo quebra dentro do card (${JSON.stringify(longa)})`);

    // ---------- o botão gira compacto → médio → completo, em cada coluna, só na praça (#457) ----------
    const ROTULO = { entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Entregue' };
    const NOME = { compacto: 'compacto', medio: 'médio', completo: 'completo' };
    const PROXIMO = { compacto: 'medio', medio: 'completo', completo: 'compacto' };
    let agora = { ...INICIO };
    for (const k of ['entrada', 'produzindo', 'entregue']) {
      for (let i = 0; i < 3; i++) {
        const t = agora[k];
        const botao = bloco(p).getByRole('button', { name: `Cards da ${ROTULO[k]}: ${NOME[t]}. Passar para ${NOME[PROXIMO[t]]}` });
        assert.equal(await botao.textContent(), '', `o botão da ${k} é só o ícone`);
        await botao.click();
        agora = { ...agora, [k]: PROXIMO[t] };
        await quieta(p);
        assert.deepEqual(await tamanhosNaTela(p), agora, `a ${k} girou para o ${PROXIMO[t]}`);
        // #457: só nesta praça: a coluna do SP fica no tamanho dela (antes, valia em todas as praças)
        assert.equal(await p.locator(`.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho'), INICIO[k], `a ${k} do SP fica no ${INICIO[k]}`);
        await confere(k, PROXIMO[t], `a ${k} no ${PROXIMO[t]}`);
      }
    }
    // os três tamanhos lado a lado, para a captura: a Entrada no compacto, a Produzindo no médio e a Entregue no completo
    const girarAte = async (k, alvo) => {
      while (agora[k] !== alvo) {
        await bloco(p).locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click();
        agora = { ...agora, [k]: PROXIMO[agora[k]] };
      }
    };
    await girarAte('entrada', 'compacto');
    await girarAte('produzindo', 'medio');
    await girarAte('entregue', 'completo');
    await quieta(p);
    assert.deepEqual(await tamanhosNaTela(p), { entrada: 'compacto', produzindo: 'medio', entregue: 'completo' }, 'os três tamanhos lado a lado');
    await foto(p, 'g5-escuro-os-tres', bloco(p));
    // nada vaza, nada de unha
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], 'nada vaza do card');
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    // lembrado: no servidor e depois de recarregar
    const esperado = { entrada: 'compacto', produzindo: 'medio', entregue: 'completo' };
    await p.waitForFunction((e) => fetch('/api/eu').then((r) => r.json()).then((j) => JSON.stringify(j.preferencias?.['producoes.tamanhosPorPraca']?.G5) === e), JSON.stringify(esperado));
    await p.reload();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    assert.deepEqual(await tamanhosNaTela(p), esperado, 'depois de recarregar, como a pessoa deixou');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    // no claro, os três tamanhos (a captura)
    if (PASTA) {
      const claro = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light', deviceScaleFactor: 1 });
      await cardDe(claro.p, 'Novela Sinfonia').waitFor();
      await foto(claro.p, 'g5-claro-os-tres', bloco(claro.p));
      await claro.ctx.close();
    }
    console.log('ok: #440: os três tamanhos de card giram pelo botão da coluna, só na praça (#457), lembrados (e a escolha antiga convertida); a atração embaixo do título em todos; o título curto numa linha, o longo quebra dentro');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c440-%'").run();
    await preferir({ ...limpo, 'producoes.tamanhos': INICIO });
  }
}

/**
 * #457: o tamanho dos cards é por praça. O tamanho guardado antes (o global, `producoes.tamanhos`) vira o inicial de todas
 * as praças; o botão de uma coluna muda só aquela coluna daquela praça: as outras praças, também as que têm cards na mesma
 * coluna, não mudam de tamanho nem de largura (nem os cards delas); a escolha fica guardada por praça
 * (`producoes.tamanhosPorPraca`) e volta depois de recarregar. Com CAPTURAS_457, a G5 e o SP lado a lado antes e depois da
 * troca, em 1440, no claro e no escuro.
 */
async function osTamanhosPorPracaDo457(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_457 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  // o palco: um card na Produzindo de cada uma das três praças (a mesma coluna com cards em todas)
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c457-g5', `Festival de Verão ${dm(3)}`, 'G5', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ"]', 'Festival de Verão', ha(0), null, emDias(3), agoraIso, agoraIso);
  inserir.run('c457-sp', `Festival de Verão ${dm(3)} SP`, 'SP', 'produzindo', '["Enzo Prado"]', '["HOJE","AMANHÃ"]', 'Festival de Verão', ha(0), null, emDias(3), agoraIso, agoraIso);
  inserir.run('c457-rj', `RIO Festival de Verão ${dm(3)}`, 'RJ', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ"]', 'Festival de Verão', ha(0), null, emDias(3), agoraIso, agoraIso);
  const preferir = (corpo) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const INICIO = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
  // o global de antes do #457, com a Produzindo no médio; só as três praças abertas, a G5 e o SP lado a lado
  const GLOBAL = { entrada: 'medio', produzindo: 'medio', entregue: 'compacto' };
  const limpo = { 'producoes.recolhidos': ['FILMES', 'VTS', 'IN'], 'producoes.ordem': ['G5', 'SP', 'RJ', 'IN', 'FILMES', 'VTS'], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhos': GLOBAL, 'producoes.tamanhosPorPraca': {} };
  const LARGURA = { compacto: 170, medio: 260, completo: 340 };
  /** A Produzindo de cada praça aberta: o tamanho, a largura, a da praça e como o card dela está (de uma linha, com a lista). */
  const produzindo = (p) =>
    p.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll('.prod-blocos > .prod-bloco')].map((b) => {
          const c = b.querySelector('.prod-coluna[data-coluna="produzindo"]');
          const card = c.querySelector('.prod-card[data-producao^="c457-"]');
          const forma = !card ? null : card.classList.contains('uma') ? 'compacto' : card.querySelector('.prod-lista-artes') ? 'completo' : 'medio';
          return [b.dataset.praca, { tamanho: c.dataset.tamanho, fina: c.classList.contains('fina'), coluna: Math.round(c.getBoundingClientRect().width), praca: Math.round(b.getBoundingClientRect().width), card: forma, larguraDoCard: card && Math.round(card.getBoundingClientRect().width) }];
        }),
      ),
    );
  const botao = (p, praca) => p.locator(`.prod-bloco[data-praca="${praca}"] .prod-coluna[data-coluna="produzindo"] .prod-tamanho`);
  /** A G5 e o SP, lado a lado (o recorte das duas praças). */
  const foto = async (p, nome) => {
    if (!PASTA) return;
    await quieta(p);
    await assentou(p);
    await p.evaluate(() => { const a = document.querySelector('.prod-blocos'); a.scrollLeft += document.querySelector('.prod-bloco[data-praca="G5"]').getBoundingClientRect().left - a.getBoundingClientRect().left - 8; });
    await assentou(p);
    const r = await p.evaluate(() => {
      const [a, b] = ['G5', 'SP'].map((x) => document.querySelector(`.prod-bloco[data-praca="${x}"]`).getBoundingClientRect());
      return { x: Math.max(0, a.left - 8), y: Math.max(0, a.top - 8), width: b.right - a.left + 16, height: Math.min(Math.max(a.height, b.height), 620) + 16 };
    });
    await p.screenshot({ path: join(PASTA, `${nome}.png`), clip: r });
  };
  try {
    assert.equal((await preferir(limpo)).status, 200, 'as preferências: o global de antes, sem nada por praça');
    for (const tema of ['light', 'dark']) {
      if (tema === 'dark') assert.equal((await preferir(limpo)).status, 200);
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      // o global de antes vira o inicial de todas as praças
      const inicial = await produzindo(p);
      for (const praca of ['G5', 'SP', 'RJ']) {
        assert.ok(inicial[praca] && !inicial[praca].fina, `${tema}: a Produzindo do ${praca} aberta, com card (${JSON.stringify(inicial)})`);
        assert.equal(inicial[praca].tamanho, 'medio', `${tema}: o global de antes (médio) é o inicial do ${praca}`);
        assert.equal(inicial[praca].card, 'medio', `${tema}: o card do ${praca} no médio`);
      }
      // o SP no compacto: a G5 e o RJ ficam no médio
      await botao(p, 'SP').click(); // médio -> completo
      await botao(p, 'SP').click(); // completo -> compacto
      await quieta(p);
      await assentou(p);
      const antes = await produzindo(p);
      assert.equal(antes.SP.tamanho, 'compacto', `${tema}: o SP no compacto`);
      assert.equal(antes.SP.coluna, LARGURA.compacto, `${tema}: a Produzindo do SP na largura do compacto`);
      assert.equal(antes.SP.card, 'compacto', `${tema}: o card do SP compacto`);
      for (const praca of ['G5', 'RJ']) assert.deepEqual(antes[praca], inicial[praca], `${tema}: girar no SP não mexe no ${praca}`);
      await foto(p, `antes-1440-${tema === 'light' ? 'claro' : 'escuro'}`);
      // a troca na G5 (médio para completo): o SP e o RJ, com cards na mesma coluna, ficam como estavam
      await botao(p, 'G5').click();
      await quieta(p);
      await assentou(p);
      const depois = await produzindo(p);
      assert.equal(depois.G5.tamanho, 'completo', `${tema}: a G5 no completo`);
      assert.equal(depois.G5.coluna, LARGURA.completo, `${tema}: a Produzindo da G5 na largura do completo`);
      assert.equal(depois.G5.card, 'completo', `${tema}: o card da G5 completo`);
      assert.equal(depois.G5.praca, antes.G5.praca + (LARGURA.completo - LARGURA.medio), `${tema}: a G5 cresceu só o que a coluna cresceu`);
      for (const praca of ['SP', 'RJ']) assert.deepEqual(depois[praca], antes[praca], `${tema}: girar na G5 não mexe no ${praca} (${JSON.stringify(depois[praca])})`);
      await foto(p, `depois-1440-${tema === 'light' ? 'claro' : 'escuro'}`);
      // guardado por praça: só as que a pessoa girou, cada uma com as três colunas
      const guardado = { G5: { ...GLOBAL, produzindo: 'completo' }, SP: { ...GLOBAL, produzindo: 'compacto' } };
      await p.waitForFunction((e) => fetch('/api/eu').then((r) => r.json()).then((j) => JSON.stringify(j.preferencias?.['producoes.tamanhosPorPraca']) === e), JSON.stringify(guardado));
      await p.reload();
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      const lembrado = await produzindo(p);
      assert.deepEqual([lembrado.G5.tamanho, lembrado.SP.tamanho, lembrado.RJ.tamanho], ['completo', 'compacto', 'medio'], `${tema}: depois de recarregar, cada praça como a pessoa deixou (${JSON.stringify(lembrado)})`);
      assert.deepEqual(erros, [], `${tema}: sem erros na página`);
      await ctx.close();
    }
    console.log('ok: #457: o tamanho dos cards por praça: o global de antes é o inicial de todas; girar numa praça não mexe nas outras (nem nas que têm cards na mesma coluna); guardado por praça');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c457-%'").run();
    await preferir({ ...limpo, 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.tamanhos': INICIO });
  }
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['aPilhaEAsDivisorias', (c) => aPilhaEAsDivisorias(c.navegador, c.url, c.db, c.api)],
  ['asColunasDo412', (c) => asColunasDo412(c.navegador, c.url, c.db, c.api)],
  ['osTamanhosDo440', (c) => osTamanhosDo440(c.navegador, c.url, c.db, c.api)],
  ['aTrocaDeTamanhoDo452', (c) => aTrocaDeTamanhoDo452(c.navegador, c.url, c.db, c.api)],
  ['aLarguraFixaDoTamanhoDo454', (c) => aLarguraFixaDoTamanhoDo454(c.navegador, c.url, c.db, c.api)],
  ['osTamanhosPorPracaDo457', (c) => osTamanhosPorPracaDo457(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { aPilhaEAsDivisorias, asColunasDo412, aLarguraFixaDoTamanhoDo454, aTrocaDeTamanhoDo452, osTamanhosDo440, osTamanhosPorPracaDo457 } };
