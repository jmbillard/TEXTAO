// O card aberto: a Produção e a revisão.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { areaDeToque, contrasteNoFundo, letraAMao, textosInclinados, riscosRetos, rolagemNosCantos, sobreposicoes, semCheckVerde } = require('../coerencia.cjs');
const { montar, CAPTURAS, COMPUTADOR, DEDO, DIA, EDU, LIA, PDF_DE_MENTIRA, VIDEO, VOCAB, abrir, abrirOTempo, agora, RUI, coluna, comAColunaAberta, assentou, calmo, capturar, designersDe, INDO, capturarOCardEm, card, cardDe, devices, dm, frasesDoTempo, ladoALado, nomeDoDia, semRolagemDeLado, textos } = require('./comum.cjs');
const { esquemasDaRodada, temasDaRodada } = require('../variantes.cjs');
const { claqueteParada } = require('../chegar.cjs');

/**
 * A vaga do item passa pelo `estado` (`saindo` ou `entrando`) durante a `acao` (#307). O estado dura o tempo da
 * animação: esperar por ele depois da ação perdia a vaga quando a página ocupada a terminava antes da primeira olhada
 * (o "card aberto" que às vezes parava 30 s). O observador entra antes da ação e anota a vaga no instante em que ela
 * aparece no diálogo.
 */
async function passaPelaVaga(p, estado, item, texto, acao) {
  await p.evaluate(([estado, item, texto]) => {
    window.__vagaPassou = false;
    const olhar = () => {
      if ([...document.querySelectorAll(`[role="dialog"] .vaga-y.${estado} ${item}`)].some((e) => e.textContent.includes(texto))) window.__vagaPassou = true;
    };
    window.__olhoDaVaga = new MutationObserver(olhar);
    window.__olhoDaVaga.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }, [estado, item, texto]);
  await acao();
  await p.waitForFunction(() => window.__vagaPassou);
  await p.evaluate(() => window.__olhoDaVaga.disconnect());
}

/** Espera a contagem das artes do card. */
const esperarAsArtes = (c, texto) =>
  c
    .locator('.prod-artes', { hasText: texto })
    // #520: no card leve, a conta da barra ("1 de 2", #569)
    .or(c.locator('.barra-das-artes-conta', { hasText: new RegExp(`^${texto.replace(/ artes?$/, '')}$`) }))
    .waitFor();

async function oCardAberto(navegador, url, chamadasAoTrello, db) {
  // #222: a Lia define o prazo como Produtora do design (o Designer não tem a permissão do prazo)
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  // o palco: a Festa e a Novela com as artes de sempre, sem prazo mudado, sem atração escolhida, sem designer
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[]', artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]', fogo_das_artes = '{}', ia_das_artes = '{}', atracao = NULL, prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Novela Sinfonia%'").run();
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    // a volta escura herdava os eventos da clara: o palco começa com a Festa sem linha do tempo
    db.prepare("DELETE FROM eventos WHERE producao_id IN (SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%')").run();
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    const doCard = await festa.boundingBox();
    // o painel cresce do card (FLIP): a animação dele começa no tamanho do card e termina no dele
    await p.evaluate(() => {
      window.__flip = [];
      const animar = Element.prototype.animate;
      Element.prototype.animate = function (quadros, op) {
        if (this.classList.contains('card-aberto')) window.__flip.push(quadros.map((q) => q.transform ?? ''));
        return animar.call(this, quadros, op);
      };
    });
    await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
    const painel = p.getByRole('dialog');
    await painel.waitFor();
    // (no modo estrito do React o efeito roda duas vezes: vale a última animação, a que fica)
    const flip = await p.evaluate(() => window.__flip);
    const abriu = flip.length;
    const escala = Number(/scale\(([\d.]+)/.exec(flip.at(-1)?.[0] ?? '')?.[1]);
    assert.ok(Math.abs(escala - doCard.width / Math.min(1180, COMPUTADOR - 48)) < 0.02 && flip.at(-1)[1] === 'none', `o painel nasce do card (${JSON.stringify(flip)}; o card tem ${doCard.width}px)`);
    await painel.locator('.pa-arte').first().waitFor();
    await painel.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));
    const caixa = await painel.boundingBox();
    // #408 (a C do #409): o card com o texto do roteiro (a Festa tem o Roteiro ligado) abre com 1180 px, já na largura certa
    assert.ok(Math.abs(caixa.width - Math.min(1180, COMPUTADOR - 48)) <= 1 && Math.abs(caixa.x + caixa.width / 2 - COMPUTADOR / 2) <= 1, `${nome}: o card universal (#233) com o texto, de 1180 px, no centro (${JSON.stringify(caixa)})`);
    // #233: a V1 não aparece; o clique no título edita o apelido (o Esc desiste sem fechar o card); "dar as versões" escondido
    assert.equal(await painel.locator('.pa-versao').count(), 0, 'a V1 não aparece');
    assert.ok(!(await painel.locator('h2').textContent()).includes('V1'), 'a versão não vai para o título');
    assert.equal(await painel.getByRole('button', { name: /dar as versões/ }).count(), 0, '"dar as versões" escondido');
    await painel.locator('button.cu-titulo').click();
    await painel.getByRole('textbox', { name: 'Apelido da claquete' }).press('Escape');
    await painel.locator('#prod-aberta-titulo').waitFor();
    // as artes: a bolinha laranja numerada e o fogo (o Roteiro ligado)
    assert.deepEqual(await textos(painel.locator('.pa-arte .num')), ['1']);
    const bolinha = await painel.locator('.pa-arte .b').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    // o destaque puxado 8% para a tinta (auditoria do card, 12/12/2026, F7): o número branco passa de 4,5:1 no claro
    const laranja = await p.evaluate(() => { const d = document.createElement('i'); d.style.backgroundColor = 'color-mix(in srgb, var(--ultra) 92%, var(--tinta))'; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
    assert.equal(bolinha, laranja, 'a bolinha é laranja');
    const numero = await contrasteNoFundo(painel.locator('.pa-arte .b .num').first(), { contra: '.b' });
    assert.ok(numero >= 4.5, `o número da bolinha com ${numero}:1`);
    await painel.locator('.pa-arte .cx').first().waitFor();
    // a Festa ainda não tem evento: o rótulo fica e não abre
    await painel.locator('.cu-pe-tempo .lt-sem-abrir').waitFor();
    assert.equal(await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).count(), 0, 'sem evento, a linha do tempo não abre');
    // 19/12/2026: os títulos das seções um pouco maiores (14,5 px), sem quebrar a linha
    const titulosDasSecoes = await painel.locator('.cu-rotulo h3 button[aria-expanded]').evaluateAll((bs) => bs.map((b) => ({ tam: getComputedStyle(b).fontSize, alto: b.getBoundingClientRect().height })));
    assert.ok(titulosDasSecoes.length && titulosDasSecoes.every((t) => t.tam === '14.5px' && t.alto < 36), `os títulos das seções com 14,5 px, numa linha (${JSON.stringify(titulosDasSecoes)})`);
    // 12/12: os títulos que abrem e fecham as seções (ícone, texto e setinha) na cor de destaque, 4,5:1 sobre o fundo do card
    const contrasteDosTitulos = await painel.locator('.cu-rotulo h3 button[aria-expanded]').evaluateAll((botoes) => {
      const ler = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = (rgb) => rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const fundo = ler(getComputedStyle(document.querySelector('.card-aberto')).backgroundColor);
      const ultra = getComputedStyle(document.documentElement).getPropertyValue('--ultra').trim();
      return botoes.map((b) => {
        const cor = getComputedStyle(b).color;
        const [x, y] = [lum(ler(cor)), lum(fundo)].sort((m, n) => n - m);
        return { nome: b.textContent.trim(), cor, ratio: (x + 0.05) / (y + 0.05), ultra };
      });
    });
    assert.ok(contrasteDosTitulos.length >= 3, `${nome}: os títulos das seções estão na tela`);
    for (const t of contrasteDosTitulos) assert.ok(t.ratio >= 4.5, `${nome}: o título "${t.nome}" na cor de destaque com 4,5:1 (deu ${t.ratio.toFixed(2)}, ${t.cor})`);
    assert.equal(new Set(contrasteDosTitulos.map((t) => t.cor)).size, 1, `${nome}: todos os títulos na mesma cor`);
    const tituloCaminhos = painel.getByRole('button', { name: 'Caminhos', exact: true });
    await tituloCaminhos.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    assert.equal(await tituloCaminhos.evaluate((b) => getComputedStyle(b).textDecorationLine), 'underline', `${nome}: o título sublinha no foco do teclado`);
    await p.mouse.move(0, 0);
    await p.evaluate(() => document.activeElement?.blur());
    assert.equal(await tituloCaminhos.evaluate((b) => getComputedStyle(b).textDecorationLine), 'none', `${nome}: sem sublinhado parado`);
    if (tema === 'light') {
      // a atração: a busca do cadastro
      await painel.getByRole('button', { name: 'Atração' }).click();
      await painel.getByRole('textbox', { name: 'Buscar atração' }).fill('dom');
      await painel.getByRole('option', { name: 'Domingo Show' }).click();
      await painel.locator('.pa-valor', { hasText: 'Domingo Show' }).waitFor();
      await festa.locator('.prod-atracao, .prod-leve-atracao', { hasText: 'Domingo Show' }).waitFor();
      // o prazo (#222): o balão do prazo (o mesmo do card), o quinto dia, às 18h; #293: com o histórico, o balão abre
      // pelo calendário ao lado da sugestão, que fica no topo da lista (os dias são os botões com o dia no valor)
      await painel.getByRole('button', { name: /^(sem prazo|definir o prazo|outro dia)$/ }).click();
      const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
      const dia = balao.locator('li button[data-valor^="20"]').nth(4);
      const rotulo = `${await nomeDoDia(dia)} · 18h`;
      await dia.click();
      await painel.locator('.cu-linha .prod-prazo', { hasText: rotulo }).waitFor();
      await festa.locator('.prod-prazo', { hasText: rotulo }).waitFor();
      // o designer: atribuir o Caio e tirar de novo
      await painel.getByRole('button', { name: 'Atribuir um designer' }).click();
      await p.locator('.cu-balao-designer li button', { hasText: 'Caio Prates' }).click();
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).waitFor();
      // 10/12: o balão fica aberto, com a bolinha da pessoa (sem caixa de marcar) e o escolhido tingido; outro toque tira
      const caio = p.locator('.cu-balao-designer li button', { hasText: 'Caio Prates' });
      await caio.and(p.locator('[aria-pressed="true"].escolhida')).waitFor({ timeout: 3000 });
      assert.equal(await p.locator('.cu-balao-designer .cfg-marcar').count(), 0, 'sem caixa de marcar no balão do +');
      assert.ok(await caio.locator('.cu-bolinha').count(), 'a bolinha da pessoa na linha');
      await p.keyboard.press('Escape');
      await p.locator('.cu-balao-designer').waitFor({ state: 'detached' });
      await assentou(p);
      await capturar(p, `20-card-aberto-${nome}-campos`);
      // #233: o clique no designer abre o balão da pessoa, com o "Tirar da Produção"
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).click();
      await p.locator('.cu-balao-pessoa', { hasText: 'a foto virá do Microsoft 365' }).waitFor();
      await p.getByRole('button', { name: 'Tirar Caio Prates' }).click();
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).waitFor({ state: 'detached' });
      // o fogo sobe um nível
      await painel.locator('.pa-arte .cx').first().click();
      await painel.locator('.pa-arte .cx .fogo.n2').first().waitFor();
      // a linha do tempo abre (deslizando) com o que a Lia fez
      await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
      // #465: a caixa da linha do tempo sobe do pé, por cima do corpo (a `CaixaQueSobe`), esmaecendo e deslizando
      const tempo = painel.locator('.cu-gaveta');
      assert.match(await tempo.evaluate((e) => getComputedStyle(e).transitionProperty), /transform/, 'a linha do tempo abre deslizando');
      await painel.locator('.cu-tempo-caixa .lt-lista li').first().waitFor();
      const frases = await frasesDoTempo(painel);
      for (const f of ['Lia Moraes ligou a atração Domingo Show', 'Lia Moraes atribuiu Caio Prates', 'Lia Moraes tirou Caio Prates']) assert.ok(frases.includes(f), `a linha do tempo diz "${f}" (${frases.join(' · ')})`);
      assert.ok(frases.some((f) => f.startsWith('Lia Moraes definiu o prazo: ')) && frases.some((f) => /^Lia Moraes mudou o fogo de HOJE para média$/.test(f)), `o prazo e o fogo na linha do tempo (${frases.join(' · ')})`);
      await assentou(p);
      await capturar(p, `21-card-aberto-${nome}-linha-do-tempo`);
      await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
      await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
      const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
      // o prazo (#222): o PROMeiro é o dono, e o due do card recebe o dia e a hora (18h de São Paulo é 21h UTC)
      assert.ok(escritas.some((c) => c.startsWith(`PUT /cards/${card(2)} ?due=`) && c.endsWith('T21:00:00.000Z')), `o prazo vai ao due do Trello (${escritas.join(' | ')})`);
      assert.ok(escritas.includes(`POST /cards/${card(2)}/idMembers ?value=membroCaio`) && escritas.includes(`DELETE /cards/${card(2)}/idMembers/membroCaio`), `o Caio entra e sai do card (${escritas.join(' | ')})`);
    }
    await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
    // volta para o card: a animação ao contrário, que termina no tamanho do card
    await p.waitForFunction((n) => window.__flip.length > n, abriu);
    const volta = await p.evaluate(() => window.__flip.at(-1));
    assert.ok(volta[0] === 'none' && /scale/.test(volta[1]), `o painel volta para o card (${JSON.stringify(volta)})`);
    await painel.waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.activeElement?.matches('.prod-card') && document.activeElement.textContent.includes('Festa na Praça'));

    // a Novela: marcar, apagar, desfazer e "+ arte", com o checklist do card espelhando
    chamadasAoTrello.splice(0);
    const novela = cardDe(p, 'Novela Sinfonia');
    await novela.locator('.prod-atracao, .prod-claquete-texto').first().click();
    await painel.locator('.pa-arte').first().waitFor();
    assert.deepEqual(await textos(painel.locator('.pa-arte .txt')), tema === 'light' ? ['HOJE', 'AMANHÃ'] : ['HOJE', 'AMANHÃ', 'VINHETA 5"']);
    // #174: a Novela não tem Roteiro, e toda arte tem o fogo do mesmo jeito (começa na vela)
    const fogos = () => painel.locator('.pa-arte').evaluateAll((l) => l.map((e) => e.querySelector('.cx .fogo')?.getAttribute('class') ?? 'sem fogo'));
    assert.deepEqual(await fogos(), tema === 'light' ? ['fogo n1', 'fogo n1'] : ['fogo n1', 'fogo n2', 'fogo n1'], `${nome}: o fogo em todas as artes da Novela, sem Roteiro`);
    await asColunasDasArtes(painel, nome, chamadasAoTrello, db, () => novela.locator('.prod-atracao, .prod-claquete-texto').first().click());
    if (tema === 'light') {
      await painel.locator('.pa-arte', { hasText: 'HOJE' }).locator('button.b').click();
      await painel.locator('.pa-arte.marcada .riscado-mao').waitFor();
      // #565: marcar a arte tem a caixinha do desfazer, como a alteração
      await p.locator('.desfazer', { hasText: 'Pronta: HOJE' }).waitFor();
      assert.equal((await painel.locator('.cu-secao[data-secao="artes"] .cu-rotulo .cu-conta').textContent()).trim(), '1 de 2');
      await esperarAsArtes(novela, '1 de 2 artes');
      // apagar: a linha recolhe; o "Desfazer" traz de volta
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).hover();
      await passaPelaVaga(p, 'saindo', '.pa-arte', 'AMANHÃ', () => painel.getByRole('button', { name: 'Apagar AMANHÃ' }).click());
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).waitFor({ state: 'detached' });
      await p.locator('.desfazer', { hasText: 'Apagou AMANHÃ' }).waitFor();
      // #171: a caixinha do apagar é a mesma das outras, no mesmo lugar: embaixo, no meio da janela, fora do card
      const lugar = await p.locator('.desfazer').evaluate((c) => ({ dentro: !!c.closest('[role="dialog"]'), meio: Math.abs(c.getBoundingClientRect().left + c.getBoundingClientRect().width / 2 - innerWidth / 2), baixo: innerHeight - c.getBoundingClientRect().bottom }));
      assert.ok(!lugar.dentro && lugar.meio < 2 && lugar.baixo >= 14 && lugar.baixo <= 26, `a caixinha do apagar no lugar das outras (${JSON.stringify(lugar)})`);
      await capturar(p, `22-card-aberto-${nome}-apagou`);
      await passaPelaVaga(p, 'entrando', '.pa-arte', 'AMANHÃ', () => p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click());
      await esperarAsArtes(novela, '1 de 2 artes');
      // "+ arte"
      await painel.getByRole('button', { name: '+ arte' }).click();
      await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta 5"');
      await p.keyboard.press('Enter');
      await painel.locator('.pa-arte', { hasText: 'VINHETA 5"' }).waitFor();
      await esperarAsArtes(novela, '1 de 3 artes');
      // #174: a arte nova também tem fogo; o clique no da AMANHÃ sobe um nível, guardado na Produção
      await painel.locator('.pa-arte', { hasText: 'VINHETA 5"' }).locator('.cx .fogo.n1').waitFor();
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('.cx').click();
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('.cx .fogo.n2').waitFor();
      await p.waitForTimeout(300);
      assert.deepEqual(JSON.parse(db.prepare("SELECT fogo_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get().fogo_das_artes), { AMANHA: 2 }, 'o fogo da Novela fica na Produção');
      // (as etiquetas automáticas do card, #237, também vão ao Trello quando as artes mudam: o espelho delas tem os testes dele)
      const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET') && !c.includes('/idLabels'));
      assert.deepEqual(
        escritas.map((c) => c.replace(/item\d+/, 'item')),
        [`PUT /cards/${card(4)}/checkItem/item ?state=complete`, `DELETE /checklists/lista-${card(4)}/checkItems/item`, `POST /checklists/lista-${card(4)}/checkItems ?name=AMANHÃ&pos=bottom`, `POST /checklists/lista-${card(4)}/checkItems ?name=VINHETA 5"&pos=bottom`],
        'o checklist do card espelha: marcar, apagar, desfazer e incluir',
      );
      assert.ok(chamadasAoTrello.filter((c) => c.startsWith('GET')).every((c) => [`/1/cards/${card(4)}`, `/1/cards/${card(4)}/checklists`].includes(new URL(c.slice(4)).pathname)), 'a única leitura é o checklist do card que muda');
    }
    await capturar(p, `23-card-aberto-${nome}-artes`);
    // nada de unha nem de check verde
    const unhas = await painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(getComputedStyle(e).boxShadow)).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    const verdes = await painel.evaluate((raiz) =>
      // a BolinhaDeEstado do entregue (#403: na linha do tempo, a etapa Entregue e o "entregou") é o estado, não um check
      [...raiz.querySelectorAll('*:not(.bolinha-estado)')].filter((e) => {
        const [r, g, b] = (getComputedStyle(e).backgroundColor.match(/\d+(\.\d+)?/g) ?? [0, 0, 0]).map(Number);
        const [cr, cg, cb] = (getComputedStyle(e).color.match(/\d+(\.\d+)?/g) ?? [0, 0, 0]).map(Number);
        return (g > r + 40 && g > b + 40) || (e.closest('.b') && cg > cr + 40 && cg > cb + 40);
      }).map((e) => e.className),
    );
    assert.deepEqual(verdes, [], 'nada de check verde');
    await p.keyboard.press('Escape');
    await painel.waitFor({ state: 'detached' });
    await semRolagemDeLado(p, `card aberto ${nome}`);
    assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // o celular: a tela toda, claro e escuro
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').locator('.prod-claquete').tap();
    const painel = cel.p.getByRole('dialog');
    await painel.locator('.pa-arte').first().waitFor();
    await painel.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const caixa = await painel.boundingBox();
    assert.ok(caixa.x <= 1 && Math.abs(caixa.width - 390) <= 1, `celular ${nome}: a tela toda (${JSON.stringify(caixa)})`);
    await semRolagemDeLado(cel.p, `celular ${nome} com o card aberto`);
    // F8: no toque, os alvos do card aberto têm 44 px (a margem negativa guarda a altura das linhas)
    const alturaAntes = await painel.locator('.card-aberto-rolar').evaluate((e) => e.scrollHeight).catch(() => 0);
    for (const [seletor, o] of [['.cdc-acao', 'o copiar, o lápis e o "+" dos caminhos'], ['.cu-rotulo h3 button', 'o título da seção'], ['.botao-de-incluir', 'o "+ arte" e o "+ alteração"'], ['button.cu-descricao-titulo', 'o "Descrição +"']]) {
      const caixas = await painel.locator(seletor).evaluateAll((es) => es.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
      assert.ok(caixas.length > 0 && caixas.every(([w, h]) => w >= DEDO && h >= DEDO), `celular ${nome}: ${o} com 44px (${JSON.stringify(caixas)})`);
    }
    // a bolinha da arte continua de 22 px, e a área de toque em volta dela chega a 44 px
    const bolinha = await painel.locator('.pa-arte button.b').first().evaluate((e) => {
      const r = e.getBoundingClientRect();
      const acerta = (dx, dy) => document.elementFromPoint(r.x + r.width / 2 + dx, r.y + r.height / 2 + dy) === e;
      return { lado: r.width, cantos: [acerta(-20, -20), acerta(20, -20), acerta(-20, 20), acerta(20, 20)] };
    });
    assert.ok(bolinha.lado <= 24, `celular ${nome}: o desenho da bolinha da arte não cresce (${bolinha.lado})`);
    assert.deepEqual(bolinha.cantos, [true, true, true, true], `celular ${nome}: a bolinha da arte toca num quadrado de 44px`);
    // a auditoria do card (12/12/2026, F1): a área de toque de verdade (o elementFromPoint, com o ::after e sem o vizinho
    // que fica por cima) do menu da etapa, dos "+ …", da bolinha de marcar e, em cada arte, da pessoa, da complexidade e
    // da IA. O desenho fica o mesmo: a pessoa continua no círculo de 28 px
    const alvosDoToque = [['.cu-status', 'o menu da etapa'], ['.botao-de-incluir', 'os "+ …"'], ['.pa-arte button.b', 'a bolinha de marcar'], ['button.pa-bolinhas-da-arte', 'a pessoa da arte'], ['.pa-arte .cx', 'a complexidade'], ['.pa-arte .pa-ia', 'a IA'], ['.cu-caminhos-vazio .botao-texto', 'o "digitar à mão"']];
    const curtos = [];
    for (const [seletor, o] of alvosDoToque) {
      const ls = (await painel.locator(seletor).all()).filter(Boolean);
      if (!ls.length && seletor !== '.cu-caminhos-vazio .botao-texto') curtos.push(`${o}: nenhum`);
      for (const l of ls) {
        if (!(await l.isVisible())) continue;
        const a = await areaDeToque(l);
        if (a.w < DEDO || a.h < DEDO) curtos.push(`${o}: ${a.w}x${a.h}`);
      }
    }
    assert.deepEqual(curtos, [], `celular ${nome}: os alvos do card aberto com 44 px de área de verdade`);
    const pessoaDaArte = await painel.locator('button.pa-bolinhas-da-arte').first().evaluate((e) => { const cs = getComputedStyle(e); return { clip: cs.backgroundClip, dentro: e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }; });
    assert.deepEqual(pessoaDaArte, { clip: 'content-box', dentro: 28 }, `celular ${nome}: o fundo da pessoa da arte no círculo de 28 px`);
    assert.ok(Math.abs((await painel.locator('.card-aberto-rolar').evaluate((e) => e.scrollHeight).catch(() => 0)) - alturaAntes) <= 1, `celular ${nome}: a altura do card não muda com os alvos`);
    // #565: tocar na bolinha marca com a caixinha do desfazer, e a complexidade, a IA e o lápis ficam onde estavam
    const linhaDaArte = painel.locator('.cu-artes:not(.cu-alteracoes) li.pa-arte').first();
    const colunas = () => linhaDaArte.evaluate((l) => ['.cx', '.pa-ia', '.tirar-arte'].map((s) => Math.round(l.querySelector(s)?.getBoundingClientRect().left ?? -1)));
    const [antesDeMarcar, marcadaAntes] = [await colunas(), await linhaDaArte.evaluate((l) => l.classList.contains('marcada'))];
    await linhaDaArte.locator('button.b').tap();
    await cel.p.locator('.desfazer', { hasText: marcadaAntes ? 'Voltou a fazer:' : 'Pronta:' }).waitFor();
    await assentou(cel.p);
    assert.deepEqual(await colunas(), antesDeMarcar, `celular ${nome}: ao marcar, a complexidade, a IA e o lápis não mudam de lugar`);
    await cel.p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).tap();
    await cel.p.waitForFunction(([s, m]) => document.querySelector(s)?.classList.contains('marcada') === m, ['[role="dialog"] .cu-artes:not(.cu-alteracoes) li.pa-arte', marcadaAntes]);
    const fechar = await painel.getByRole('button', { name: 'Fechar a Produção' }).boundingBox();
    assert.ok(fechar.width >= DEDO && fechar.height >= DEDO, 'o X no tamanho do dedo');
    await abrirOTempo(painel, true);
    await painel.locator('.cu-tempo-caixa .lt-lista li').first().waitFor();
    await assentou(cel.p);
    if (CAPTURAS) await painel.screenshot({ path: join(CAPTURAS, `24-card-aberto-celular-${nome}.png`) });
    await painel.getByRole('button', { name: 'Fechar a Produção' }).tap();
    await painel.waitFor({ state: 'detached' });
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  console.log('ok: o card aberto (#160): no centro, crescendo do card e voltando; a versão no detalhe; a linha do tempo fechada; atração, prazo (com a hora, #222) e designers vão ao Trello e à linha do tempo; marcar, apagar, desfazer e "+ arte" no checklist; o fogo; sem unha e sem verde; no celular, a tela toda');
}

/** #160: o vídeo do card aberto (VIDEO=pasta): abrir crescendo do card, a linha do tempo abrindo, riscar, apagar e
    desfazer, o fogo, e a volta para o card. */
async function filmarOCardAberto(navegador, url, db) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  db.prepare("UPDATE producoes SET artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]' WHERE claquete LIKE 'Novela Sinfonia%'").run();
  const ctx = await navegador.newContext({
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
    viewport: { width: COMPUTADOR, height: 860 },
    recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 860 } },
    colorScheme: 'light',
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  await p.goto(`${url}#/designer/producoes`);
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await p.waitForTimeout(1200);
  const painel = p.getByRole('dialog');
  // abrir a Festa (cresce do card), o fogo, a linha do tempo, fechar (volta para o card)
  await cardDe(p, 'Festa na Praça').locator('.prod-atracao, .prod-claquete-texto').first().click();
  await p.waitForTimeout(900);
  await painel.locator('.pa-arte .cx').first().click();
  await p.waitForTimeout(900);
  await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
  await p.waitForTimeout(1100);
  await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
  await p.waitForTimeout(900);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
  // a Novela: riscar, apagar, desfazer, voltar a fazer
  await cardDe(p, 'Novela Sinfonia').locator('.prod-atracao, .prod-claquete-texto').first().click();
  await p.waitForTimeout(900);
  await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('button.b').click();
  await p.waitForTimeout(1200);
  await painel.locator('.pa-arte', { hasText: 'HOJE' }).hover();
  await p.waitForTimeout(300);
  await painel.getByRole('button', { name: 'Apagar HOJE' }).click();
  await p.waitForTimeout(1200);
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForTimeout(1200);
  await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('button.b').click();
  await p.waitForTimeout(900);
  await painel.getByRole('button', { name: /prazo/ }).first().click();
  await p.waitForTimeout(700);
  await p.getByRole('dialog', { name: /^Prazo de / }).locator('li button').nth(3).click();
  await p.waitForTimeout(900);
  await p.mouse.click(60, 600);
  await p.waitForTimeout(1200);
  const video = p.video();
  await ctx.close();
  renameSync(await video.path(), join(VIDEO, 'card-aberto.webm'));
  console.log(`ok: o vídeo do card aberto em ${VIDEO}`);
}

/**
 * #240, a revisão informativa como o card: o roteiro (fictício) da Festa na Praça, que veio da redação (a praça travada),
 * já no Trello e com a Produção. O topo: o voltar com o destino (a Fila, pelo link direto), o título que dá o apelido
 * ali mesmo (como o card aberto) e o botão do Trello, a peça única no azul do Trello. A claquete preta: sem o "?" no fim,
 * a prioridade logo depois do nome, sem a linha do apelido, com o redator (a bolinha e o balão) e sem o editor e o
 * designer (a revisão não pede). As informações: o status (a etapa) e o andamento. A alteração incluída
 * na revisão vai para a lista própria e para o checklist do Trello com "ALTERAÇÃO: ". O Marcações | Original e o cadeado no
 * canto da folha não se sobrepõem, nada se cruza e nenhum risco é reto. No computador e no celular, no claro e no escuro,
 * com as capturas.
 */
async function aRevisaoInformativa(navegador, url, db, api, chamadasAoTrello, itensDe = null) {
  const ID = 'roteiro-festa-e2e';
  const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })) });
  const doc = { type: 'doc', content: [P('LOC: A FESTA ESTÁ CHEGANDO.'), P({ a: 'HOJE', id: 'f1' }), P('LOC: NA PRAÇA, COM A BANDA.'), P({ a: 'SÁBADO, DEPOIS DO JORNAL', id: 'f2' })] };
  const dia = new Date(agora + 3 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const meta = { claquete: `Festa na Praça ${dm(3)} SP`, titulo: 'Festa na Praça', programa: 'Festa na Praça', tipoPrograma: 'shows', dataExibicao: dia, capitulo: null, edicao: '', praca: 'SP', redator: 'Rita Sousa', editor: 'Edu Lopes', locutor: 'Locutor Fictício', selo: 'A12', duracaoAlvoSeg: 30, duracaoModo: 'max', layout: 'padrao', status: 'rascunho', usoDeIa: { HOJE: 3 } };
  // veio da redação (o escrito de onde saiu) e do Word (o original, para o Marcações | Original no canto da folha)
  // a Lia (a designer, ligada ao cadastro) revisa o roteiro dela
  db.prepare('UPDATE roteiros SET meta = ?, doc = ?, escrito_de = ?, dono_email = ?, dono_nome = ?, ydoc = NULL WHERE id = ?').run(JSON.stringify(meta), JSON.stringify(doc), 'escrito-ficticio-e2e', LIA, 'Lia Moraes', ID);
  db.prepare("INSERT OR REPLACE INTO originais (roteiro_id, nome, tipo, dados, em) VALUES (?, 'festa-na-praca.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ?, ?)").run(ID, Buffer.from('docx fictício'), new Date().toISOString());
  db.prepare("UPDATE envios SET estado = 'enviado', url = ? WHERE roteiro_id = ?").run(`https://trello.com/c/${card(2).slice(0, 8)}`, ID);
  db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]' WHERE claquete LIKE 'Festa na Praça%'").run();
  const producao = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;

  const regras = [
    { onde: 'o canto da folha', filhos: '.canto-da-folha' },
    // o Marcações | Original e o cadeado não ficam por cima do texto
    // (o minimapa, #257, fica no recuo da direita do corpo, ao lado do texto: o e2e dele confere que não cobre o texto)
    { onde: 'a folha', filhos: 'article.folha', exceto: ['camada-riscos', 'minimapa-trilho'] },
    { onde: 'o topo', filhos: '.topo-esq' },
    { onde: 'o lado', filhos: 'aside.lado' },
    { onde: 'as informações', itens: '.ir-status > *', bloco: '.info-da-revisao' },
    { onde: 'o redator', filhos: '.claquete .ir-redator' },
    { onde: 'a claquete', filhos: '.claquete .claquete-campos' },
  ];
  for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', { ...devices['iPhone 13'], deviceScaleFactor: undefined }]]) {
    for (const tema of esquemasDaRodada()) {
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, `#/r/${ID}`, { email: LIA });
      // a Festa na lista de prioridade (a lista é do Postgres do Teable, que este teste não tem): o andamento diz
      await ctx.route('**/api/andamento', async (r) => {
        const j = await (await r.fetch()).json();
        j[ID] = { status: [], designers: [], entregue: false, entrega: null, ...j[ID], prioridade: true };
        await r.fulfill({ json: j });
      });
      await p.reload();
      await p.locator('.info-da-revisao .ir-status').waitFor({ timeout: 30000 });
      await p.waitForFunction(() => /Entrada|Produzindo|Entregue/.test(document.querySelector('.ir-status')?.textContent ?? ''), null, { timeout: 15000 });
      const celular = onde === 'celular';
      // o voltar: a mesma peça do roteiro aberto, com o destino; pelo link direto, a Fila
      assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Fila', `${onde}: o voltar diz o destino`);
      // a claquete sem o "?" no fim; a prioridade dentro da claquete preta, logo depois do nome
      const titulo = (await p.locator('.topo .trilha').innerText()).trim();
      assert.ok(!titulo.endsWith('?'), `${onde}: o título sem o "?" (${titulo})`);
      assert.ok(!/prioridade/.test(titulo), `${onde}: a prioridade saiu do topo`);
      // a claquete começa aberta no computador e recolhida no celular, onde um toque abre
      assert.equal(await p.locator('.claquete-cabeca').getAttribute('aria-expanded'), String(!celular), `${onde}: a claquete começa ${celular ? 'recolhida' : 'aberta'}`);
      if (celular) {
        await p.locator('.claquete-cabeca').tap();
        await claqueteParada(p, { aberta: true });
      }
      // a prioridade (#247): só o grifo no título do topo; nenhuma palavra de prioridade na claquete preta
      await p.locator('.topo .trilha .grifo-prioridade[data-prioridade="com"] .marca-texto').waitFor({ timeout: 5000 });
      assert.equal(await p.locator('.prio-nota, .cu-prioridade').count(), 0, `${onde}: nenhum texto de prioridade, só o grifo`);
      // sem a linha do apelido na claquete
      assert.equal(await p.locator('.claquete .apelido-claquete').count(), 0, `${onde}: a claquete sem o apelido`);
      // a praça veio com o roteiro da redação: o seletor compacto (#343) travado, com o porquê
      const praca = p.locator('.claquete .praca-c .escolha-no-balao');
      assert.equal(await praca.count(), 1, `${onde}: a praça`);
      assert.ok(await praca.isDisabled(), `${onde}: a praça da redação fica travada`);
      assert.match((await praca.getAttribute('data-dica')) ?? '', /redação/, `${onde}: o porquê da praça travada`);
      // as informações (#343): o estado no topo e a linha do tempo do card
      const info = p.locator('.info-da-revisao');
      assert.match(await info.locator('.ir-status').innerText(), /no Trello/i, `${onde}: o status da Produção`);
      // (#371: no celular, a linha do tempo é a seção do card aberto, fechada, com o último evento)
      assert.equal(await info.locator('.ir-status + .ir-tempo-recolhe').count(), 1, `${onde}: o andamento embaixo do estado, na linha do tempo (sem evento, o lugar vazio do card)`);
      // só o redator com a bolinha, na claquete (o editor e o designer não entram na revisão); o balão dele tem a troca
      // (o palpite e a lista)
      assert.equal(await p.locator('.claquete .cu-pessoa').count(), 1, `${onde}: só o redator com a bolinha`);
      await p.locator('.claquete .ir-redator .cu-pessoa').click();
      await p.locator('.cu-balao-pessoa').waitFor({ timeout: 5000 });
      assert.match(await p.locator('.cu-balao-pessoa').innerText(), /Rita Sousa[\s\S]*Redator/, `${onde}: o balão do redator com o nome completo`);
      await p.locator('.cu-balao-pessoa').getByRole('button', { name: 'Trocar o redator' }).click();
      await p.locator('.ir-redator .escolha-nome-menu').waitFor({ timeout: 5000 });
      await capturar(p, `revisao-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-trocar-o-redator`);
      await p.keyboard.press('Escape');
      await p.mouse.click(5, 5);
      assert.equal(await p.getByText(/incluir editor/i).count(), 0, `${onde}: sem o "incluir editor"`);
      // o "Para revisar" não pede o editor: ele é da Pauta, não de quem revisa (decisão do usuário)
      assert.equal(await p.locator(':is(.pendencias-editor, .pendencias-celular)', { hasText: 'Sem editor' }).count(), 0, `${onde}: sem o "Sem editor" na revisão`);
      // o botão do Trello: a peça única, no azul do Trello
      const trello = p.locator('.botao-do-trello').first();
      assert.equal(await trello.getAttribute('aria-label'), 'Abrir no Trello', `${onde}: o botão do Trello`);
      assert.ok((await trello.getAttribute('href'))?.startsWith('https://trello.com/'), `${onde}: o link do card`);
      const [cor, azul] = await trello.evaluate((e) => {
        const a = document.createElement('i');
        a.style.color = 'var(--trello)';
        document.body.appendChild(a);
        const c = getComputedStyle(a).color;
        a.remove();
        return [getComputedStyle(e).color, c];
      });
      assert.equal(cor, azul, `${onde}: o Trello no azul do Trello`);
      // nada se sobrepõe, nenhum risco reto, nada de check verde, sem rolar para o lado
      assert.deepEqual(await sobreposicoes(p, regras), [], `${onde} (${tema}): nada se sobrepõe`);
      assert.deepEqual(await riscosRetos(p), [], `${onde} (${tema}): os riscos à mão`);
      await semCheckVerde(p, `${onde} (${tema})`);
      assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${onde} (${tema}): nada de check verde · sem letra à mão nem texto torto (#262)`);
      assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${onde} (${tema}): nada de check verde`}`);
      await semRolagemDeLado(p, `${onde} (${tema})`);
      // #548: o uso de IA da arte (o do Roteiro) na revisão, com o número, só para ler
      const iaNaRevisao = p.locator('.pa-arte', { hasText: 'HOJE' }).first().locator('.pa-ia');
      assert.equal(await iaNaRevisao.getAttribute('aria-label'), 'uso de IA: nível 3 de 4', `${onde} (${tema}): o uso de IA na revisão`);
      assert.ok(await iaNaRevisao.isDisabled(), `${onde} (${tema}): na revisão, a IA só para ler`);
      assert.equal(await iaNaRevisao.locator('svg.ia.n3').count(), 1, `${onde} (${tema}): a estrela do nível 3`);
      assert.equal(await iaNaRevisao.evaluate((b) => getComputedStyle(b.querySelector('svg')).opacity), '1', `${onde} (${tema}): sem clique, o nível na cor`);
      if (!celular) {
        // o canto da folha (#279): o cadeado (só o ícone), o Coluna | Página e o Marcações | Original, com ícones (a não
        // escolhida só com o ícone), todos na mesma altura e no mesmo centro
        assert.deepEqual(await p.locator('.canto-da-folha > *').evaluateAll((es) => es.map((e) => (e.classList.contains('cadeado-do-texto') ? 'cadeado' : e.classList.contains('vista-folha') ? 'seletor' : e.classList.contains('folha-do-texto') ? 'folha' : e.className))), ['cadeado', 'folha', 'seletor'], 'o cadeado, a folha (#257) e o seletor da vista');
        assert.deepEqual(await p.locator('.canto-da-folha [role="radio"]').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label'))), ['Coluna', 'Página', 'Marcações', 'Original'], 'os nomes do canto da folha (#279)');
        const caixas = await p.locator('.canto-da-folha > *').evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).map((b) => ({ altura: b.height, centro: b.top + b.height / 2 })));
        for (const c of caixas.slice(1)) {
          assert.ok(Math.abs(c.altura - caixas[0].altura) < 0.5, `o cadeado na altura dos seletores (${JSON.stringify(caixas)})`);
          assert.ok(Math.abs(c.centro - caixas[0].centro) < 0.5, `o cadeado no centro dos seletores (${JSON.stringify(caixas)})`);
        }
        assert.equal(await p.locator('.canto-da-folha .vista-folha button[aria-checked="false"] .seletor-com-icones-nome').isVisible(), false, 'o Original não escolhido só com o ícone');
        const cadeado = p.locator('.canto-da-folha .cadeado-do-texto');
        const fechado = (await cadeado.boundingBox()).width;
        assert.ok(fechado < 40, `o cadeado só com o ícone (${fechado} px)`);
        await cadeado.hover();
        await p.waitForFunction(() => document.querySelector('.canto-da-folha .cadeado-do-texto .botao-que-se-expande-texto')?.getBoundingClientRect().width > 40, null, { timeout: 3000 });
        assert.equal(await cadeado.getAttribute('aria-label'), 'Texto travado', 'no hover, o estado do cadeado');
        assert.deepEqual(await sobreposicoes(p, regras), [], `${onde} (${tema}): nada se sobrepõe com o cadeado aberto no hover`);
        if (tema === 'light') await capturar(p, 'revisao-computador-claro-cadeado-no-hover');
        await p.mouse.move(5, 500);
      }
      await p.evaluate(() => (document.activeElement instanceof HTMLElement && document.activeElement.blur(), scrollTo(0, 0)));
      await capturar(p, `revisao-${onde}-${tema === 'light' ? 'claro' : 'escuro'}`);
      assert.deepEqual(erros, [], `${onde} (${tema}): erros na página`);
      await ctx.close();
    }
  }

  // o apelido no título, como no card aberto; o vazio volta ao original
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, `#/r/${ID}`, { email: LIA });
  await p.locator('.topo .cu-titulo').waitFor({ timeout: 30000 });
  // o botão do Trello se expande no hover, como as setas das Produções
  await p.locator('.topo .botao-do-trello').hover();
  await p.waitForFunction(() => document.querySelector('.topo .botao-do-trello .botao-que-se-expande-texto')?.getBoundingClientRect().width > 40, null, { timeout: 3000 });
  // o logo do Trello antes do "Abrir no Trello" (19/12/2026: "coloca o icone antes do texto")
  const ordemDoTrello = await p.locator('.topo .botao-do-trello').evaluate((b) => ({ logo: b.querySelector('svg').getBoundingClientRect().left, texto: b.querySelector('.botao-que-se-expande-texto').getBoundingClientRect().left }));
  assert.ok(ordemDoTrello.logo < ordemDoTrello.texto, `o logo do Trello antes do texto (logo ${ordemDoTrello.logo}, texto ${ordemDoTrello.texto})`);
  await capturar(p, 'revisao-computador-claro-trello-no-hover');
  await p.mouse.move(5, 500);
  await p.locator('.topo .cu-titulo').click();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('A FESTA DA PRAÇA');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.topo .trilha')?.textContent?.includes('A FESTA DA PRAÇA'), null, { timeout: 5000 });
  assert.match((await p.locator('.topo .cu-titulo').getAttribute('data-dica')) ?? '', /^Claquete: Festa na Praça/, 'a original na dica');
  await p.locator('.topo .cu-titulo').click();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !document.querySelector('.topo .trilha')?.textContent?.includes('A FESTA DA PRAÇA'), null, { timeout: 5000 });

  // #248: as Artes num bloco só, "Do pedido" e "Alterações", a pronta riscada e o contador de todas ("N de M", #569)
  const blocoDasArtes = p.locator('aside.lado .artes-da-revisao');
  await blocoDasArtes.waitFor({ timeout: 5000 });
  assert.deepEqual((await blocoDasArtes.locator('.ar-cab > b').allTextContents()).map((t) => t.trim()), ['Do pedido', 'Alterações'], 'Do pedido e Alterações');
  assert.match(await blocoDasArtes.locator('.ar-conta').innerText(), /^\d+ de \d+$/, 'o contador de todas');
  assert.equal(await p.locator('.info-da-revisao .ir-alteracoes').count(), 0, 'sai o bloco Alterações separado');
  // a alteração na revisão: a lista própria e o checklist do Trello com "ALTERAÇÃO: "
  const antes = chamadasAoTrello.length;
  // na rodada inteira, o card aberto universal já deixou alterações na Festa: a conta cresce uma
  const alteracoes = blocoDasArtes.locator('[data-parte="alteracoes"]');
  const jaTinha = await alteracoes.locator('.cu-alteracoes li').count();
  // #255: sem alteração, só o "+ alteração" (sai o "nenhuma alteração"); #391: o "N no texto" só no title do contador
  if (!jaTinha) assert.doesNotMatch(await alteracoes.innerText(), /nenhuma altera/, 'sem o "nenhuma alteração"');
  assert.doesNotMatch(await blocoDasArtes.innerText(), /\d+ no texto/, '#391: o "N no texto" não fica à vista');
  assert.match(await blocoDasArtes.locator('.ar-conta').getAttribute('data-dica'), /^\d+ no texto · (\d+|nenhuma) a produzir$/, '#391: o "N no texto · M a produzir" no title');
  await alteracoes.getByRole('button', { name: '+ alteração' }).click();
  await p.getByRole('textbox', { name: 'O texto da alteração nova' }).fill('placa do patrocinador');
  await p.keyboard.press('Enter');
  // #605: a alteração fica na caixa em que foi escrita
  await alteracoes.locator('.cu-alteracoes li', { hasText: 'placa do patrocinador' }).waitFor({ timeout: 5000 });
  await p.waitForFunction((n) => new RegExp(`de ${n}\\b`).test(document.querySelector('.artes-da-revisao [data-parte="alteracoes"] .cu-conta')?.textContent ?? ''), jaTinha + 1, { timeout: 5000 }).catch(async (e) => {
    throw new Error(`a alteração não ficou: ${await blocoDasArtes.innerText()}`, { cause: e });
  });
  assert.ok(chamadasAoTrello.slice(antes).some((c) => /ALTERA%C3%87%C3%83O%3A%20placa|ALTERAÇÃO: placa/.test(c)), `o checklist do Trello recebe a alteração: ${chamadasAoTrello.slice(antes).join(' | ')}`);
  const lida = await (await fetch(`${api}/producoes/aberta?producao=${producao}`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  assert.ok(lida.artesDoCard.some((a) => a.nome === 'ALTERAÇÃO: placa do patrocinador'), 'a alteração na Produção');
  await capturar(p, 'revisao-computador-claro-alteracao');
  if (itensDe) await oChecklistEOTexto({ p, db, api, chamadasAoTrello, itensDe, ID, producao, blocoDasArtes });
  assert.deepEqual(erros, [], 'a revisão: erros na página');
  await ctx.close();
  console.log('ok: a revisão informativa (#240)');
}

/**
 * #255, na revisão da Festa: as artes seguem o checklist do card no Trello (o nome corrigido e a marca, lidos ao abrir);
 * a arte mudada no texto do roteiro renomeia no card e no item do checklist, a nova entra nos dois, e a apagada do
 * texto pergunta antes de sair ("manter" fica); o "N no texto"; e entregar (#382) não marca nada no Trello: a revisão
 * mostra tudo riscado e sem a contagem, e a volta para a Entrada traz a contagem real de novo.
 */
async function oChecklistEOTexto({ p, db, api, chamadasAoTrello, itensDe, ID, producao, blocoDasArtes }) {
  const lerAberta = async () => (await fetch(`${api}/producoes/aberta?producao=${producao}`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  const doPedido = () => blocoDasArtes.locator('[data-parte="pedido"] .pa-artes li');
  const semAlteracoes = (l) => l.artesDoCard.filter((a) => !a.nome.startsWith('ALTERAÇÃO')).map((a) => [a.nome, a.feita]);
  const recarregar = async () => {
    await p.reload();
    await blocoDasArtes.waitFor({ timeout: 30000 });
  };
  const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })) });
  const comTexto = (...artes) => db.prepare('UPDATE roteiros SET doc = ?, ydoc = NULL WHERE id = ?').run(JSON.stringify({ type: 'doc', content: [P('LOC: A FESTA ESTÁ CHEGANDO.'), ...artes.map(([a, id]) => P({ a, id }))] }), ID);

  // o texto do roteiro muda depois do envio (a leitura de antes guardou as artes do texto como estavam): a primeira
  // arte cresce e entra uma arte nova; o card e o checklist do Trello acompanham
  // #457: as artes do card antes da mudança (sozinho, só a HOJE; na bateria, os passos de antes da parte deixam outras no
  // checklist da Festa, que ficam como estão)
  const deAntes = semAlteracoes(await lerAberta());
  assert.ok(deAntes.some(([n]) => n === 'HOJE'), `a HOJE no card antes da mudança (${JSON.stringify(deAntes)})`);
  const comAHoje = (nome, feita) => deAntes.map(([n, f]) => (n === 'HOJE' ? [nome, feita] : [n, f]));
  comTexto(['HOJE NA PRAÇA', 'f1'], ['SÁBADO, DEPOIS DO JORNAL', 'f2'], ['O CORAL', 'f3']);
  let antes = chamadasAoTrello.length;
  const depoisDoTexto = await lerAberta();
  const escritas = chamadasAoTrello.slice(antes).filter((c) => !c.startsWith('GET')).map((c) => decodeURIComponent(c));
  assert.ok(escritas.some((c) => /checkItem\/\S+ \?name=HOJE NA PRAÇA$/.test(c)), `o item do checklist renomeado: ${escritas.join(' | ')}`);
  assert.ok(escritas.some((c) => c.includes('name=O CORAL')), `a arte nova no checklist: ${escritas.join(' | ')}`);
  assert.deepEqual(semAlteracoes(depoisDoTexto), [...comAHoje('HOJE NA PRAÇA', false), ['O CORAL', false]], 'renomeada e a nova');
  assert.ok(depoisDoTexto.eventos.some((e) => e.tipo === 'arte-renomeada' && e.antes === 'HOJE' && e.depois === 'HOJE NA PRAÇA'), 'a renomeada na linha do tempo');

  // no Trello, a equipe corrige o nome e marca (o caso do usuário: "ON SECADA" virou "JON SECADA", 100%); o card lido
  // há pouco espera a vez de ler o Trello de novo
  await p.waitForTimeout(10_500);
  const item = itensDe(card(2)).find((i) => i.name === 'HOJE NA PRAÇA');
  assert.ok(item, `o item no checklist da Festa (${itensDe(card(2)).map((i) => i.name).join(', ')})`);
  item.name = 'HOJE NA PRAÇA DA MATRIZ';
  item.state = 'complete';
  await recarregar();
  await blocoDasArtes.locator('[data-parte="pedido"] li', { hasText: 'HOJE NA PRAÇA DA MATRIZ' }).waitFor({ timeout: 10000 });
  const lida = await lerAberta();
  assert.deepEqual(semAlteracoes(lida), [...comAHoje('HOJE NA PRAÇA DA MATRIZ', true), ['O CORAL', false]], 'o nome e a marca do Trello');
  assert.ok(lida.eventos.some((e) => e.tipo === 'arte-renomeada' && e.origem === 'Trello'), 'a linha do tempo diz que veio do Trello');
  assert.match(await blocoDasArtes.locator('.ar-conta').getAttribute('data-dica'), /^\d+ no texto · /);
  await capturar(p, 'revisao-255-checklist-do-trello');

  // #414, #487 (ca7f4bb): a regra da descida do roteiro para o card (ADR 0014): a arte feita que saiu do texto fica no
  // card, sem marca, sem riscado e sem pergunta; a não feita some do card (nem o servidor guarda a lista "fora do texto", #418)
  comTexto(['SÁBADO, DEPOIS DO JORNAL', 'f2']);
  assert.equal((await lerAberta()).foraDoTexto, undefined, 'sem a lista "fora do texto"');
  await recarregar();
  const matriz = doPedido().filter({ hasText: 'HOJE NA PRAÇA DA MATRIZ' });
  await matriz.waitFor({ timeout: 10000 });
  assert.equal(await doPedido().filter({ hasText: 'O CORAL' }).count(), 0, 'a não feita que saiu do texto some do card');
  assert.equal(await blocoDasArtes.locator('.cu-fora-item').count(), 0, 'sem o aviso "saiu do texto"');
  assert.doesNotMatch(await blocoDasArtes.innerText(), /saiu do texto|tirar do card|fora do texto/, 'nem a pergunta, nem a etiqueta');
  // o riscado que fica é o da arte pronta (a feita), não uma marca de "saiu do texto"
  assert.equal(await matriz.locator('.riscado-mao').count(), 1, 'a feita riscada só por estar pronta');
  await capturar(p, 'revisao-414-saiu-do-texto-sem-marca');

  // #382: Entregue vale como pronto só na leitura: entregar não marca nada no checklist do Trello; a revisão mostra a
  // lista toda riscada, sem a contagem
  const antesDaEntrega = itensDe(card(2)).map((i) => `${i.name}=${i.state}`);
  const contaAntes = (await blocoDasArtes.locator('.ar-conta').innerText()).trim();
  assert.match(contaAntes, /^\d+ de \d+$/);
  antes = chamadasAoTrello.length;
  const r = await fetch(`${api}/producoes/etapa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ producao, etapa: 'entregue' }) });
  assert.equal(r.status, 200, `entregar: ${await r.text()}`);
  assert.deepEqual(itensDe(card(2)).map((i) => `${i.name}=${i.state}`), antesDaEntrega, 'o checklist do Trello fica como estava');
  assert.deepEqual(chamadasAoTrello.slice(antes).filter((c) => c.includes('checkItem')), [], 'nada escrito no checklist');
  await recarregar();
  await p.waitForFunction(() => document.querySelectorAll('.artes-da-revisao [data-parte="pedido"] li').length > 0 && !document.querySelector('.artes-da-revisao .ar-conta'), null, { timeout: 10000 });
  assert.equal(await blocoDasArtes.locator('.ar-cab .cu-conta').count(), 0, 'nem a contagem das partes');
  assert.ok((await lerAberta()).artesDoCard.every((a) => a.feita), 'todas prontas na leitura');
  await capturar(p, 'revisao-382-entregue-sem-contagem');
  // #382: de volta a Produzindo, a contagem real reaparece
  const volta = await fetch(`${api}/producoes/etapa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ producao, etapa: 'entrada' }) });
  assert.equal(volta.status, 200, `voltar: ${await volta.text()}`);
  await recarregar();
  await p.waitForFunction(() => /^(\d+) de (\d+)$/.test(document.querySelector('.artes-da-revisao .ar-conta')?.textContent?.trim() ?? ''), null, { timeout: 10000 });
  assert.equal((await blocoDasArtes.locator('.ar-conta').innerText()).trim(), contaAntes, 'a mesma contagem de antes da entrega');
  await capturar(p, 'revisao-382-de-volta-com-a-contagem');
}

/**
 * #260, o jogo único das capturas do card aberto: o mesmo card (a Festa na Praça), completo e mínimo, nas visões da
 * designer e do editor, no computador e no celular, no claro e no escuro, e as imagens lado a lado (a designer à
 * esquerda, o editor à direita). Em cada uma, as regras do card: nada vaza nem rola para o lado, nenhuma barra de
 * rolagem sobre canto arredondado, nenhum check verde, nenhuma unha, nenhum texto explicativo (a zona de soltar é só o
 * ícone), os valores da ficha no mesmo x, a divisória antes da ficha no celular e nenhuma linha solta no pé. As capturas
 * vão para FOTOS (ou CAPTURAS); sem nenhuma das duas, só as conferências.
 */
async function oJogoDeFotos(navegador, url, db, api, itensDe) {
  const PASTA = process.env.FOTOS || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  // o Edu é da edição (o papel): o card dele é o do editor
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  // a saída ajustada à mão, longa e sem separador (o truncamento), e duas subpastas
  const ajusteLongo = JSON.stringify({ saida: '/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}', subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'CRÉDITOS FINAIS', caminho: '{ano}\\CRÉDITOS FINAIS' }] });
  const lista = itensDe(card(2));
  // o checklist do card é relido no máximo a cada 10 s: espera antes de abrir de novo
  const esperarAReleitura = () => new Promise((ok) => setTimeout(ok, 11_000));
  const enviarAnexo = async (nome, mime, buffer) => {
    const r = await fetch(`${api}/producoes/anexo?producao=${festaId}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': mime, 'x-arquivo': encodeURIComponent(nome) }, body: buffer });
    assert.equal(r.status, 200, `o anexo ${nome}`);
  };
  const estados = {
    async minimo() {
      db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', designers = '[]', descricao = '', caminhos_a_mao = NULL WHERE id = ?").run(festaId);
      const hoje = lista.find((i) => i.name === 'HOJE') ?? { id: 'itM1', name: 'HOJE' };
      lista.splice(0, lista.length, { ...hoje, state: 'incomplete' });
      db.prepare("UPDATE producoes SET artes = '[\"HOJE\"]', artes_marcadas = '[]', artes_novas = '[]', artes_apagadas = '[]', artes_renomeadas = '{}' WHERE id = ?").run(festaId);
      for (const a of db.prepare("SELECT id FROM anexos WHERE tipo = 'card'").all()) db.prepare('DELETE FROM anexos WHERE id = ?').run(a.id);
      await esperarAReleitura();
    },
    async completo() {
      db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', designers = '[\"Lia Moraes\"]', descricao = ?, caminhos_a_mao = ? WHERE id = ?").run(
        'Atenção ao **logo novo** da festa: usar a versão _2026_ que veio por e-mail.\n\nA locução fecha em 30 segundos; o selo A12 entra no fim.',
        ajusteLongo,
        festaId,
      );
      lista.splice(0, lista.length,
        { ...(lista.find((i) => i.name === 'HOJE') ?? { id: 'itF1', name: 'HOJE' }), state: 'complete' },
        { id: 'itF2', name: 'AMANHÃ', state: 'incomplete' },
        { id: 'itF3', name: 'DOMINGO', state: 'incomplete' },
        // #605: o texto da alteração na caixa em que foi escrito
        { id: 'itF4', name: 'ALTERAÇÃO: sorteio dia 13', state: 'incomplete' },
        { id: 'itF5', name: 'ALTERAÇÃO: Trocar o selo para A12', state: 'complete' },
      );
      // #605: o fogo e a IA com e sem valor, nas feitas e nas que faltam (a HOJE e o selo estão feitos)
      db.prepare('UPDATE producoes SET fogo_das_artes = ?, ia_das_artes = ? WHERE id = ?').run(
        JSON.stringify({ HOJE: 3, AMANHA: 2, 'ALTERACAO TROCAR O SELO PARA A12': 2 }),
        JSON.stringify({ HOJE: 2, DOMINGO: 4, 'ALTERACAO TROCAR O SELO PARA A12': 1 }),
        festaId,
      );
      await esperarAReleitura();
      // #605: o editor incluiu o selo pelo PROMeiro (edita o texto dele); o sorteio veio do Trello (só vê)
      const agoraIso = new Date().toISOString();
      db.prepare("INSERT INTO eventos (id, producao_id, tipo, depois, quem_id, quem_nome, quando, origem, anotado_em) VALUES ('ev-e2e-605', ?, 'arte-incluida', 'ALTERAÇÃO: Trocar o selo para A12', ?, 'Edu Lopes', ?, 'PROMeiro', ?) ON CONFLICT (id) DO NOTHING").run(festaId, EDU, agoraIso, agoraIso);
      await enviarAnexo('roteiro-festa-na-praca-versao-final.pdf', 'application/pdf', PDF_DE_MENTIRA);
      await enviarAnexo('logo-novo-2026.pdf', 'application/pdf', PDF_DE_MENTIRA);
    },
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
    ['celular', { ...devices['iPhone 13'], deviceScaleFactor: 2 }],
  ];
  const tirou = new Map();
  const falhas = [];
  for (const estado of ['minimo', 'completo']) {
    await estados[estado]();
    for (const funcao of ['designer', 'editor'])
      for (const [tela, opcoes] of TELAS)
        for (const tema of esquemasDaRodada()) {
          const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}-${estado}`;
          const celular = tela === 'celular';
          const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
          const tocar = (l) => (celular ? l.tap() : l.click());
          // nada espera para sempre: a regra que falha diz onde
          p.setDefaultTimeout(15_000);
          await p.locator('.quadro-coluna').first().waitFor();
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await tocar(festa);
          const painel = p.getByRole('dialog');
          await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await painel.locator('.caminhos-do-card .cda-caminho').first().waitFor({ state: 'attached' });
          if (estado === 'completo') await painel.locator('.cu-anexo:not(.roteiro)').first().waitFor({ state: 'attached' });
          // o card cresce do card clicado: as medidas depois do movimento (a animação cancelada também conta como fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
          await assentou(p);
          await p.mouse.move(2, 2);
          // a captura sai mesmo com uma regra quebrada (para ver), e a falha conta no fim
          assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
          await conferirOCard({ p, painel, nome, funcao, estado, celular }).catch((e) => falhas.push(e.message));
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}.png`));
          tirou.set(nome, true);
          // #605: a designer editando a alteração no item (no toque, pelo lápis), o texto em minúsculas
          if (funcao === 'designer' && estado === 'completo') {
            const alteracao = painel.locator('.cu-alteracoes li.alteracao', { hasText: 'sorteio dia 13' });
            await tocar(alteracao.getByRole('button', { name: /^Mudar o texto da alteração/ }).first());
            const campo = painel.locator('.cu-alteracoes').getByRole('textbox', { name: /^Texto da alteração/ });
            assert.equal(await campo.inputValue(), 'sorteio dia 13', `${nome}: o campo da alteração com o texto como foi escrito`);
            await campo.press('End');
            await campo.pressSequentially(' e do dia 14');
            assert.equal(await campo.inputValue(), 'sorteio dia 13 e do dia 14', `${nome}: o campo não vira maiúsculas`);
            // #605: a borda do campo inteira: nada entre ele e o item recorta (sem depender do overflow-clip-margin, que o
            // WebKit do iPhone não tem)
            const recortam = await campo.evaluate((c) => {
              const r = c.getBoundingClientRect();
              const fora = [];
              for (let e = c.parentElement; e && !e.matches('ol'); e = e.parentElement) {
                const s = getComputedStyle(e);
                if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
                const a = e.getBoundingClientRect();
                if (r.left < a.left || r.right > a.right || r.top < a.top || r.bottom > a.bottom) fora.push(`${e.tagName.toLowerCase()}.${e.className}`);
              }
              return fora;
            });
            assert.deepEqual(recortam, [], `${nome}: a borda do campo inteira`);
            if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-editando.png`));
            await campo.press('Escape');
          }
          // #605: o editor edita o texto da alteração que ele incluiu (o selo); a do Trello (o sorteio), só vê
          if (funcao === 'editor' && estado === 'completo') {
            const mudar = (texto) => painel.locator('.cu-alteracoes li.alteracao', { hasText: texto }).getByRole('button', { name: /^Mudar o texto da alteração/ });
            assert.equal(await mudar('sorteio dia 13').count(), 0, `${nome}: sem o lápis na alteração dos outros`);
            await tocar(mudar('Trocar o selo').first());
            const campo = painel.locator('.cu-alteracoes').getByRole('textbox', { name: /^Texto da alteração/ });
            assert.equal(await campo.inputValue(), 'Trocar o selo para A12', `${nome}: o campo com o texto como foi escrito`);
            await campo.press('End');
            await campo.pressSequentially(' da grade');
            if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-editando.png`));
            await campo.press('Escape');
          }
          assert.deepEqual(erros, [], `${nome}: sem erro na página`);
          await ctx.close();
        }
  }
  if (PASTA)
    for (const estado of ['completo', 'minimo'])
      for (const tela of ['computador', 'celular'])
        for (const tema of temasDaRodada())
          await ladoALado(navegador, PASTA, `${tela}-${tema}-${estado}`, [`designer-${tela}-${tema}-${estado}`, `editor-${tela}-${tema}-${estado}`]);
  assert.deepEqual(falhas, [], 'as regras do card em todas as capturas');
  console.log(`ok: o jogo único das capturas do card (${tirou.size}${PASTA ? `, e os lados a lados, em ${PASTA}` : ''})`);
}

/**
 * #301: a linha dos títulos das colunas das artes ("cpx", #501, e "I.A."), alinhada às colunas, sem o "arte" sobre o nome;
 * sem alterações, a lista delas não tem títulos. #548: a IA de cada arte com o número do nível; o clique sobe um nível (do 4 volta a sem
 * IA), fica na Produção sem Roteiro, não chama o Trello e volta igual depois de recarregar (`abrirDeNovo` reabre o card).
 */
async function asColunasDasArtes(painel, nome, chamadasAoTrello, db, abrirDeNovo) {
  const secao = painel.locator('.cu-secao[data-secao="artes"]');
  const titulos = secao.locator('.pa-titulos');
  assert.equal(await titulos.count(), 1, `${nome}: a linha dos títulos das artes`);
  assert.deepEqual((await titulos.locator('.pa-titulo').allInnerTexts()).map((t) => t.trim().toLowerCase()), ['cpx', 'i.a.'], `${nome}: os títulos das colunas, sem o "arte"`);
  assert.equal(await painel.locator('.cu-sub-alteracoes .pa-titulos').count(), 0, `${nome}: sem alterações, sem títulos`);
  const ias = secao.locator('.pa-arte .pa-ia');
  assert.equal(await ias.count(), await secao.locator('.pa-arte').count(), `${nome}: a IA em cada arte`);
  for (const ia of await ias.all()) {
    assert.ok(!(await ia.isDisabled()), `${nome}: a designer muda a IA`);
    assert.equal(await ia.getAttribute('data-dica'), 'Uso de IA: sem IA');
    assert.equal(await ia.getAttribute('aria-label'), 'uso de IA: sem IA');
    assert.equal(await ia.locator('svg.ia.n0').count(), 1, `${nome}: sem IA, o brilho apagado`);
    assert.equal((await ia.locator('.numero-do-nivel').innerText()).trim(), '0', `${nome}: o número do nível da IA`);
  }
  // o número do fogo ao lado dele (a arte sem marcação é BAIXA, 1), e o nível no aria-label
  const fogos = await secao.locator('.pa-arte .cx').evaluateAll((l) => l.map((b) => [b.getAttribute('aria-label'), b.querySelector('.numero-do-nivel')?.textContent]));
  assert.ok(fogos.every(([rotulo, numero]) => rotulo === `complexidade: ${numero} de 3`), `${nome}: o número do fogo (${JSON.stringify(fogos)})`);
  // alinhados às colunas (#441): na grade, o "cpx" e o "I.A." centrados sobre o fogo e o brilho.
  // A medida espera o fim do movimento do card (#307): o card que ainda cresce do card da lista (a escala) desalinhava
  // as medidas em até 2 px, conforme o instante (as animações sem fim, como o fogo, não contam)
  await painel.evaluate(() => Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
  const linha = secao.locator('.pa-arte').first();
  const [cx, ia, fogo, brilho] = await Promise.all([titulos.locator('.pa-titulo-cx'), titulos.locator('.pa-titulo-ia'), linha.locator('.cx'), linha.locator('.pa-ia')].map((l) => l.boundingBox()));
  assert.ok(Math.abs(cx.x + cx.width / 2 - (fogo.x + fogo.width / 2)) <= 1, `${nome}: "complexidade" sobre o fogo (${cx.x + cx.width / 2}, ${fogo.x + fogo.width / 2})`);
  assert.ok(Math.abs(ia.x + ia.width / 2 - (brilho.x + brilho.width / 2)) <= 1, `${nome}: "I.A." sobre o brilho`);
  // os títulos não se encostam: o texto do "cpx" termina antes do "I.A."
  const [txtCx, txtIa] = await titulos.locator('.pa-titulo').evaluateAll((l) => l.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const c = r.getBoundingClientRect(); return { x: c.left, fim: c.right }; }));
  assert.ok(txtCx.fim < txtIa.x, `${nome}: os títulos sem encostar (${JSON.stringify([txtCx, txtIa])})`);
  // no celular: a linha cabe na largura do card (nada passa da borda nem rola para o lado) e a primeira começa no x do "+ arte"
  if (painel.page().viewportSize().width <= 600) {
    const cel = await painel.evaluate((c) => {
      const caixa = c.getBoundingClientRect();
      const sec = c.querySelector('.cu-secao[data-secao="artes"]');
      const mais = [...sec.querySelectorAll('button')].find((b) => /^\s*\+\s*arte\s*$/.test(b.textContent));
      const linhas = [...sec.querySelectorAll('.pa-arte')];
      const fora = linhas.flatMap((l) => [l, ...l.querySelectorAll('.b, .txt, .cx, .pa-ia, .tirar-arte')]).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < caixa.left - 0.5 || r.right > caixa.right + 0.5); }).length;
      const rolar = [c, ...c.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)).length;
      return { fora, rolar, bolinha: linhas[0].querySelector('.b').getBoundingClientRect().left, mais: mais.getBoundingClientRect().left, doc: document.documentElement.scrollWidth - innerWidth };
    });
    assert.ok(cel.fora === 0 && cel.rolar === 0 && cel.doc <= 0, `${nome}: a linha da arte cabe no card, sem rolar para o lado (${JSON.stringify(cel)})`);
    assert.ok(Math.abs(cel.bolinha - cel.mais) <= 1, `${nome}: a primeira linha começa no x do "+ arte" (${JSON.stringify(cel)})`);
  }
  // o brilho e o número dentro do botão, lado a lado, na mesma altura (#548)
  const dentro = await secao.locator('.pa-arte .pa-ia').first().evaluate((bt) => {
    const r = bt.getBoundingClientRect();
    const [s, n] = [bt.querySelector('svg'), bt.querySelector('.numero-do-nivel')].map((e) => e.getBoundingClientRect());
    return { cabe: [s, n].every((c) => c.left >= r.left - 0.5 && c.right <= r.right + 0.5 && c.top >= r.top - 0.5 && c.bottom <= r.bottom + 0.5), lado: n.left >= s.right - 0.5 };
  });
  assert.deepEqual(dentro, { cabe: true, lado: true }, `${nome}: o brilho e o número no botão`);
  // os números do fogo e da IA na mesma altura: o centro vertical de um a até 1 px do outro, em cada arte
  const centros = await secao.locator('.pa-arte').evaluateAll((l) => l.map((a) => ['.cx .numero-do-nivel', '.pa-ia .numero-do-nivel'].map((s) => { const r = a.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; })));
  assert.ok(centros.length > 0 && centros.every(([f, i]) => Math.abs(f - i) <= 1), `${nome}: o número do fogo e o da IA na mesma altura (${JSON.stringify(centros)})`);
  // #441: na grade, os títulos sempre por extenso (a coluna tem a largura do maior entre o título e o ícone), com o nome
  // no title
  const estreito = await titulos.evaluate(async (t) => {
    t.style.width = '200px';
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const ve = (s) => [...t.querySelectorAll(s)].map((e) => getComputedStyle(e).display !== 'none');
    const r = { textos: ve('.pa-titulo-cx .pa-titulo-texto, .pa-titulo-ia .pa-titulo-texto'), icones: ve('.pa-titulo-cx .pa-titulo-icone, .pa-titulo-ia .pa-titulo-icone'), titles: [...t.querySelectorAll('.pa-titulo-cx, .pa-titulo-ia')].map((e) => e.dataset.dica) };
    t.style.width = '';
    return r;
  });
  assert.deepEqual(estreito, { textos: [true, true], icones: [false, false], titles: ['complexidade', 'uso de IA'] }, `${nome}: os títulos por extenso`);
  // #548: o clique sobe um nível, com a troca animada; fica na Produção (a Novela não tem Roteiro) e não vai ao Trello
  // (o card leva o maior nível só no envio e na versão nova)
  const iaDaNovela = () => JSON.parse(db.prepare("SELECT ia_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get().ia_das_artes);
  const chamadas = chamadasAoTrello.length;
  const primeira = () => secao.locator('.pa-arte').first().locator('.pa-ia');
  const chave = (await secao.locator('.pa-arte').first().getAttribute('data-arte')).toUpperCase();
  await primeira().click();
  await primeira().locator('.entra svg.ia.n1').waitFor();
  assert.equal(await primeira().getAttribute('aria-label'), 'uso de IA: nível 1 de 4');
  assert.equal((await primeira().locator('.numero-do-nivel').innerText()).trim(), '1', `${nome}: o número muda com o clique`);
  await primeira().click();
  await painel.page().waitForFunction(() => document.querySelector('[role="dialog"] .pa-arte .pa-ia')?.getAttribute('aria-label') === 'uso de IA: nível 2 de 4');
  await painel.page().waitForTimeout(300);
  assert.deepEqual(iaDaNovela(), { [chave]: 2 }, `${nome}: o uso de IA da Novela fica na Produção`);
  assert.equal(chamadasAoTrello.length, chamadas, `${nome}: o clique na IA não chama o Trello`);
  // recarregar: o nível volta igual
  const p = painel.page();
  const antesDeRecarregar = chamadasAoTrello.length;
  await p.reload();
  await abrirDeNovo();
  await primeira().waitFor();
  chamadasAoTrello.splice(antesDeRecarregar);
  assert.equal(await primeira().getAttribute('aria-label'), 'uso de IA: nível 2 de 4', `${nome}: o uso de IA depois de recarregar`);
  assert.equal(await primeira().locator('svg.ia.n2').count(), 1);
  // até o 4 e, depois dele, de volta a sem IA (nada fica guardado)
  for (const n of [3, 4, 0]) {
    await primeira().click();
    await p.waitForFunction((r) => document.querySelector('[role="dialog"] .pa-arte .pa-ia')?.getAttribute('aria-label') === r, n ? `uso de IA: nível ${n} de 4` : 'uso de IA: sem IA');
  }
  await p.waitForTimeout(300);
  assert.deepEqual(iaDaNovela(), {}, `${nome}: depois do 4, sem IA`);
}

/** As regras do card numa captura (#260). */
async function conferirOCard({ p, painel, nome, funcao, estado, celular }) {
  assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
  await semCheckVerde(p, `${nome}`);
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nenhum check verde · sem letra à mão nem texto torto (#262)`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
  const unhas = await painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  assert.deepEqual(unhas, [], `${nome}: nenhuma unha`);
  // #301: os títulos das colunas e a IA só para quem tem o fogo (a designer), um por lista com itens; dentro do card
  // (#459: as artes e as alterações, duas listas dentro do Design)
  const listas = await painel.locator('.cu-secao[data-secao="artes"] ol.pa-artes').evaluateAll((l) => l.filter((s) => s.querySelector('.pa-arte')).length);
  assert.equal(await painel.locator('.pa-titulos').count(), funcao === 'designer' ? listas : 0, `${nome}: os títulos das colunas`);
  assert.equal(await painel.locator('.pa-ia').count(), funcao === 'designer' ? await painel.locator('.pa-arte').count() : 0, `${nome}: a IA em cada arte`);
  for (const t of await painel.locator('.pa-titulos').all()) {
    const fora = await t.evaluate((e) => { const c = e.getBoundingClientRect(); return [...e.querySelectorAll('.pa-titulo > *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.left < c.left - 0.5 || r.right > c.right + 0.5); }).map((x) => x.textContent); });
    assert.deepEqual(fora, [], `${nome}: os títulos das colunas não vazam`);
    // nem "arte" nem "alteração" sobre a coluna do nome: o rótulo da lista já diz
    assert.deepEqual((await t.locator('.pa-titulo').allInnerTexts()).map((x) => x.trim().toLowerCase()), ['cpx', 'i.a.'], `${nome}: só "cpx" e "I.A." nos títulos das colunas`);
  }
  // #441: as seções numa coluna só (a da direita, ou a rolagem do celular), na ordem de cada função; Anexos em lista
  const ordem = await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao[data-secao]').evaluateAll((l) => l.map((e) => e.dataset.secao));
  assert.deepEqual(ordem.filter((s) => !['descricao', 'texto', 'edicao', 'roteiro'].includes(s)), funcao === 'designer' ? ['artes', 'caminhos', 'anexos'] : ['caminhos', 'artes', 'anexos'], `${nome}: a ordem das seções (${ordem})`);
  const anexos = painel.locator('.cu-secao[data-secao="anexos"]');
  if (!(await anexos.evaluate((e) => e.classList.contains('fechada')))) {
    assert.equal(await anexos.locator('.cu-anexos.lista').count(), 1, `${nome}: os anexos em lista`);
    const ordem = await anexos.locator('.cu-anexos > *').evaluateAll((l) => l.map((e) => (e.classList.contains('cu-soltar') ? 'soltar' : e.querySelector('.cu-anexo, [data-anexo]') || e.classList.contains('cu-anexo') ? (e.matches('.roteiro') || e.querySelector('.roteiro') ? 'roteiro' : 'anexo') : '?')));
    // #349: o roteiro não entra nos anexos (abre pelo "Ver" da seção Roteiro)
    assert.ok(!ordem.includes('roteiro'), `${nome}: sem o roteiro nos anexos (${ordem})`);
    if (funcao === 'designer') assert.equal(ordem.at(-1), 'soltar', `${nome}: a zona de soltar no fim`);
  }
  // nenhum texto explicativo: a zona de soltar só com o ícone; nada de "nenhuma", "ninguém" e "fora da Pauta"
  for (const t of await painel.locator('.cu-soltar').allInnerTexts()) assert.equal(t.trim(), '', `${nome}: a zona de soltar só com o ícone`);
  assert.doesNotMatch(await painel.innerText(), /\bnenhuma\b|\bningu[eé]m\b|fora da Pauta|Cole uma imagem|Escolher um arquivo/, `${nome}: sem texto explicativo`);
  // #565: a alteração numa linha só, como a arte: a bolinha, o texto, o balão da nota, o fogo e a IA centrados na mesma
  // linha, e a alteração curta na altura da arte
  const alteracoes = await painel.locator('.cu-alteracoes li.pa-arte.alteracao').evaluateAll((ls) =>
    ls.map((l) => {
      const r = l.getBoundingClientRect();
      const fora = ['.b', '.txt', '.cu-nota', '.cx', '.pa-ia'].filter((s) => { const e = l.querySelector(s); if (!e) return false; const c = e.getBoundingClientRect(); return Math.abs(c.top + c.height / 2 - (r.top + r.height / 2)) > 2; });
      const linhas = Math.round(l.querySelector('.txt b').getBoundingClientRect().height / parseFloat(getComputedStyle(l.querySelector('.txt b')).lineHeight));
      return { arte: l.dataset.arte, altura: Math.round(r.height), fora, linhas };
    }),
  );
  const alturaDaArte = await painel.locator('.cu-artes:not(.cu-alteracoes) li.pa-arte').evaluateAll((ls) => (ls.length ? Math.round(ls[0].getBoundingClientRect().height) : null));
  for (const a of alteracoes) {
    assert.deepEqual(a.fora, [], `${nome}: a alteração ${a.arte} numa linha só`);
    if (a.linhas === 1 && alturaDaArte) assert.ok(Math.abs(a.altura - alturaDaArte) <= 1, `${nome}: a alteração ${a.arte} na altura da arte (${a.altura}, ${alturaDaArte})`);
  }
  // #605: o fogo segue a IA: com valor, na cor do nível, feito ou não; sem valor, no cinza. Nas artes e nas alterações
  if (funcao === 'designer') {
    const cores = await painel.evaluate((raiz) => {
      const cor = (v) => {
        const e = document.createElement('i');
        e.style.color = `var(${v})`;
        raiz.append(e);
        const c = getComputedStyle(e).color;
        e.remove();
        return c;
      };
      const esperada = { fogo: (n) => (n > 1 ? cor('--ultra') : cor('--tinta3')), ia: (n) => (n > 0 ? cor('--ia') : cor('--tinta3')) };
      return [...raiz.querySelectorAll('li.pa-arte')].flatMap((l) =>
        [
          ['fogo', l.querySelector('.cx .fogo'), l.querySelector('.cx .numero-do-nivel')],
          ['ia', l.querySelector('.pa-ia .ia'), l.querySelector('.pa-ia .numero-do-nivel')],
        ]
          .filter(([, icone]) => icone)
          .map(([de, icone, numero]) => {
            const n = Number(numero.textContent);
            return { arte: l.dataset.arte, feita: l.classList.contains('marcada'), de, n, icone: getComputedStyle(icone).color, numero: getComputedStyle(numero).color, esperada: esperada[de](n) };
          }),
      );
    });
    const fora = cores.filter((c) => c.icone !== c.esperada || c.numero !== c.esperada);
    assert.deepEqual(fora, [], `${nome}: o fogo e a IA na cor do nível, feitos ou não`);
    if (estado === 'completo') assert.ok(cores.some((c) => c.de === 'fogo' && c.feita && c.n > 1) && cores.some((c) => c.de === 'fogo' && !c.feita && c.n > 1), `${nome}: o fogo com valor nas feitas e nas que faltam (${JSON.stringify(cores)})`);
  }
  // o risco da arte feita cobre o texto inteiro
  for (const b of await painel.locator('li.pa-arte.marcada .riscado-mao').all()) {
    const [texto, risco] = await b.evaluate((e) => [e.firstElementChild.getBoundingClientRect(), e.querySelector('path')?.getBBox()].map((r) => (r ? { x: r.x, width: r.width } : null)));
    assert.ok(risco && risco.width >= texto.width - 1, `${nome}: o risco cobre o texto (${JSON.stringify({ texto, risco })})`);
  }
  // os valores da ficha começam no mesmo x (o texto da Atração, a bolinha da pessoa, o "+")
  const xs = await painel.locator('.cu-ficha dd').evaluateAll((l) =>
    l.map((dd) => {
      const alvo = dd.querySelector('.cu-valor > span, .campanha, .cu-bolinha, .cu-mais svg');
      if (!alvo) return null;
      const r = alvo.getBoundingClientRect();
      // o "+" desenha o traço a 5/24 do ícone
      return Math.round((alvo.tagName === 'svg' ? r.left + (r.width * 5) / 24 : r.left) * 2) / 2;
    }),
  );
  const valores = xs.filter((x) => x !== null);
  assert.ok(Math.max(...valores) - Math.min(...valores) <= 3.5, `${nome}: os valores da ficha no mesmo x (${xs})`);
  // a Descrição alinhada com o conteúdo das outras seções
  const desc = painel.locator('.cu-secao[data-secao="descricao"] .cu-descricao-texto, .cu-mais-descricao button').first();
  if (await desc.count()) {
    const x = (await desc.boundingBox()).x;
    const corpo = (await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao:not([data-secao="descricao"]):not([data-secao="texto"]):not(.fechada) > .cu-corpo').first().boundingBox()).x;
    assert.ok(Math.abs(x - corpo) <= 1, `${nome}: a Descrição alinhada com o conteúdo (${x}, ${corpo})`);
  }
  // #441: a ficha na cabeça (no celular também, sem a seção da ficha); o pé sempre com a linha do tempo
  assert.equal(await painel.locator('.cu-secao-ficha').count(), 0, `${nome}: a ficha na cabeça`);
  assert.equal(await painel.locator('.cu-pe .cu-pe-tempo').count(), 1, `${nome}: a linha do tempo no pé`);
  // o selo junto do tempo (na linha da versão do texto, ou na linha do texto recolhido)
  const [tempo, selo] = await Promise.all(['.cu-tempo-da-chamada', '.cu-selo'].map((s) => painel.locator(`.cu-corpo-do-card ${s}`).first().boundingBox()));
  if (tempo && selo) assert.ok(Math.abs(tempo.y - selo.y) <= 4, `${nome}: o selo na linha do tempo`);
  // na linha PRAZO, cada item começa depois do "·"; nada para fora da linha
  const comeco = await painel.locator('.cu-linha-prazo').evaluate((l) => { const x0 = l.getBoundingClientRect().left; return [...l.children].map((e) => e.getBoundingClientRect().left - x0); });
  for (const x of comeco) assert.ok(x >= -1, `${nome}: nada para fora na linha PRAZO (${comeco})`);
  // os caminhos: o "…" só quando falta espaço (a raiz é a primeira a sair, inteira), e todos com o copiar
  for (const c of await painel.locator('.caminhos-do-card .cda-caminho').all()) {
    const texto = c.locator('.cdc-texto');
    const visivel = (await c.locator('.cdc-linha').innerText()).trim();
    const cortado = (await texto.getAttribute('data-cortado')) !== null;
    assert.equal(visivel.startsWith('…'), cortado, `${nome}: o "…" só quando não cabe (${visivel})`);
    // cortado só porque o caminho inteiro (a cópia que mede, sem o "…") não cabe na largura de verdade
    const [inteiro, largura, n] = await texto.evaluate((e) => { const l = [...e.querySelectorAll('.cdc-medida [data-parte]')]; return [l.reduce((t, p) => t + p.offsetWidth, 0), e.clientWidth, l.length]; });
    // (a conta arredonda 1px por parte)
    assert.ok(cortado ? inteiro + 2 * n > largura - 1 : inteiro <= largura, `${nome}: o corte pela largura (${visivel}: ${inteiro} em ${largura})`);
    assert.equal(await c.locator('.copiar-caminho-icone').count(), 1, `${nome}: o copiar em todos os caminhos`);
  }
  // no card mínimo, no computador, o Output cabe: aparece inteiro, com a raiz
  if (estado === 'minimo' && !celular) {
    const saida = await painel.locator('.cda-saida .cdc-linha').textContent();
    assert.equal(saida, '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA', `${nome}: o Output inteiro, com a raiz`);
    assert.equal(saida, await painel.locator('.cda-saida .cdc-texto').getAttribute('aria-label'), `${nome}: o Output à vista é o caminho inteiro`);
  }
  assert.equal(await painel.locator('.cda-base .cdc-falta').count(), 0, `${nome}: a categoria das bases, do cadastro`);
  if (estado === 'completo') {
    // a "Alteração" automática na primeira abertura depois da mudança no checklist
    assert.equal(await painel.locator('.cu-sobre .etiqueta-do-card', { hasText: 'Alteração' }).count(), 1, `${nome}: a etiqueta "Alteração"`);
    // #391: o "N no texto · M a produzir" só no title do contador
    assert.equal(await painel.locator('.cu-secao[data-secao="artes"] .cu-no-texto').count(), 0, `${nome}: sem o "N no texto" à vista`);
    assert.match(await painel.locator('.cu-secao[data-secao="artes"] .cu-contas').getAttribute('data-dica'), /^\d+ no texto · 1 a produzir$/, `${nome}: as artes do texto`);
  }
}

/**
 * Renomear o card aberto pelo título: o Enter guarda o apelido (a tela muda na hora, o pedido vai ao servidor, fica
 * depois de recarregar e vale no quadro), o Esc desiste e o clicar fora guarda. Com o acesso privado, e o roteiro da
 * Festa de outra pessoa: o servidor devolvia a lista sem o apelido de quem não lê o roteiro, e o nome nunca mudava.
 */
async function oTituloDoCardAberto(navegador, url, db) {
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("UPDATE roteiros SET dono_email = 'outra.pessoa@exemplo.com', publico = 0 WHERE id IN (SELECT roteiro_id FROM producoes WHERE claquete LIKE 'Festa na Praça%')").run();
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  const festa = cardDe(p, 'Festa na Praça');
  await festa.waitFor();
  await calmo(p);
  const gravacoes = [];
  p.on('request', (r) => r.method() !== 'GET' && /apelido/i.test(r.url()) && gravacoes.push(r.postData()));
  const abrirOCard = async () => {
    await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
    const painel = p.getByRole('dialog');
    await painel.waitFor();
    return painel;
  };
  const campo = (painel) => painel.getByRole('textbox', { name: 'Apelido da claquete' });
  let painel = await abrirOCard();
  // Esc: desiste, o nome fica
  await painel.locator('button.cu-titulo').click();
  await campo(painel).fill('NOME QUE DESISTE');
  await campo(painel).press('Escape');
  await painel.locator('#prod-aberta-titulo').waitFor();
  assert.ok(!(await painel.locator('#prod-aberta-titulo').textContent()).includes('NOME QUE DESISTE'), 'o Esc desiste do nome');
  assert.equal(gravacoes.length, 0, 'o Esc não manda pedido');
  // Enter: guarda
  await painel.locator('button.cu-titulo').click();
  await campo(painel).fill('A FESTA RENOMEADA');
  await campo(painel).press('Enter');
  await painel.locator('#prod-aberta-titulo', { hasText: 'A FESTA RENOMEADA' }).waitFor({ timeout: 5000 });
  assert.equal(gravacoes.length, 1, 'o Enter manda um pedido ao servidor');
  assert.equal(await campo(painel).count(), 0, 'o campo se fecha');
  await p.getByRole('button', { name: /fechar/i }).first().click().catch(() => p.keyboard.press('Escape'));
  await painel.waitFor({ state: 'detached' });
  await cardDe(p, 'A FESTA RENOMEADA').waitFor({ timeout: 5000 });
  // depois de recarregar, continua
  await p.reload();
  await cardDe(p, 'A FESTA RENOMEADA').waitFor({ timeout: 15000 });
  // clicar fora guarda
  painel = await (async () => {
    await cardDe(p, 'A FESTA RENOMEADA').locator('.prod-atracao, .prod-claquete-texto').first().click();
    const d = p.getByRole('dialog');
    await d.waitFor();
    return d;
  })();
  await painel.locator('button.cu-titulo').click();
  await campo(painel).fill('A FESTA DE FORA');
  await painel.locator('.cu-sobre').click({ position: { x: 2, y: 2 } });
  await painel.locator('#prod-aberta-titulo', { hasText: 'A FESTA DE FORA' }).waitFor({ timeout: 5000 });
  // 19/12/2026: o clique num canto vazio da cabeça (que leva o foco ao card) também guarda, pelo mesmo caminho do Enter
  const antes = gravacoes.length;
  await painel.locator('button.cu-titulo').click();
  await campo(painel).fill('RETROSPECTIVA 30/12');
  const cabeca = await painel.locator('.cu-cabeca').boundingBox();
  await p.mouse.click(cabeca.x + 4, cabeca.y + cabeca.height - 4);
  await painel.locator('#prod-aberta-titulo', { hasText: 'RETROSPECTIVA 30/12' }).waitFor({ timeout: 5000 });
  assert.equal(await campo(painel).count(), 0, 'o clique no canto vazio fecha o campo');
  assert.equal(gravacoes.length, antes + 1, 'o clique no canto vazio manda um pedido, como o Enter');
  // o nome que cabe fica numa linha só (19/12/2026: "o nome cabe todo, pq está quebrando a linha?")
  const linhas = await painel.locator('button.cu-titulo').evaluate((b) => {
    const r = document.createRange();
    r.selectNodeContents(b);
    return new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.top))).size;
  });
  assert.equal(linhas, 1, `o título "RETROSPECTIVA 30/12" numa linha só (${linhas} linhas)`);
  // vazio e clique fora: o vazio volta à claquete original, como o Enter
  await painel.locator('button.cu-titulo').click();
  await campo(painel).fill('');
  await p.mouse.click(cabeca.x + 4, cabeca.y + cabeca.height - 4);
  await painel.locator('#prod-aberta-titulo', { hasText: 'Festa na Praça' }).waitFor({ timeout: 5000 });
  assert.deepEqual(erros, [], 'erros na página');
  await ctx.close();
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
/** #562: a cabeça do card aberto nas Produções acompanha o Entregar, o Sair do card e o Reabrir feitos nele, e os
    desfazer, sem reabrir o card aberto. #567: o pé do card em produção tem o Sair do card e o Entregar; o Sair do card
    tira só a Lia (a Dora fica, e o card continua em Produzindo); o do entregue, só o Reabrir, que volta o card à Entrada
    com os dois designers. */
async function aCabecaAcompanhaAEtapa(navegador, url, db) {
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[\"Lia Moraes\",\"Dora Lima\"]', artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]' WHERE claquete LIKE 'Festa na Praça%'").run();
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  const festa = cardDe(p, 'Festa na Praça');
  await festa.waitFor();
  await calmo(p);
  await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.pa-arte').first().waitFor();
  const esperarNaCabeca = (etapa) => p.waitForFunction((e) => document.querySelector('[role="dialog"] .cu-cabeca .cu-sobre')?.getAttribute('data-etapa') === e, etapa);
  const sobre = painel.locator('.cu-cabeca .cu-sobre');
  const noPe = () => painel.locator('.pa-acoes button').evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
  const caixinha = (texto) => p.locator('.desfazer', { hasText: texto });
  await esperarNaCabeca('produzindo');
  assert.deepEqual(await noPe(), ['Sair do card', 'Entregar'], 'no card em produção, o Sair do card e o Entregar');
  // o Sair do card tira só a Lia: a Dora fica, e o card continua em Produzindo
  await painel.locator('.pa-sair-do-card').click();
  await caixinha('Você saiu de Festa na Praça').waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Dora Lima');
  assert.equal(await sobre.getAttribute('data-etapa'), 'produzindo');
  assert.deepEqual(await noPe(), ['Entregar'], 'sem a Lia no card, sem o Sair do card');
  await caixinha('Você saiu de Festa na Praça').getByRole('button', { name: 'Desfazer' }).click();
  await painel.locator('.pa-sair-do-card').waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Lia Moraes, Dora Lima');
  // o Entregar: no entregue, só o Reabrir
  await painel.locator('.prod-mudar.entregar').click();
  await p.locator('.desfazer').waitFor();
  await esperarNaCabeca('entregue');
  assert.equal(await sobre.getAttribute('data-etapa'), 'entregue');
  assert.doesNotMatch(await sobre.innerText(), /Produzindo|Em aprovação/);
  assert.deepEqual(await noPe(), ['Reabrir'], 'no entregue, só o Reabrir');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await esperarNaCabeca('produzindo');
  await painel.locator('.prod-mudar.entregar').waitFor();
  // o Reabrir: o card vai para a Entrada com os dois designers; o desfazer o devolve à Entregue
  await painel.locator('.prod-mudar.entregar').click();
  await esperarNaCabeca('entregue');
  await painel.locator('.prod-mudar.reabrir').click();
  await esperarNaCabeca('entrada');
  await caixinha('Você reabriu Festa na Praça').waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.doesNotMatch(await sobre.innerText(), /Produzindo/);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Lia Moraes, Dora Lima', 'o Reabrir deixa os designers');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await esperarNaCabeca('entregue');
  assert.deepEqual(erros, []);
  await ctx.close();
  // no celular, o Sair do card fica na outra ponta do pé, como texto, longe do Entregar (não parece o "cancelar" dele)
  db.prepare("UPDATE producoes SET etapa = 'produzindo' WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const tema of CAPTURAS ? ['light', 'dark'] : ['light']) {
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').locator('.prod-claquete').tap();
    const pe = cel.p.getByRole('dialog').locator('.pa-acoes');
    await pe.locator('.pa-sair-do-card').waitFor();
    await cel.p.getByRole('dialog').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const [sair, entregar] = await Promise.all(['.pa-sair-do-card', '.prod-mudar.entregar'].map((x) => pe.locator(x).boundingBox()));
    assert.ok(sair.height >= DEDO && sair.x < 40 && entregar.x - (sair.x + sair.width) >= 24, `celular: o Sair do card na ponta esquerda do pé, longe do Entregar (${JSON.stringify({ sair, entregar })})`);
    if (CAPTURAS) {
      mkdirSync(CAPTURAS, { recursive: true });
      await cel.p.screenshot({ path: join(CAPTURAS, `567-pe-celular-${tema === 'dark' ? 'escuro' : 'claro'}.png`) });
    }
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  if (CAPTURAS)
    for (const tema of ['light']) {
      const pc = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
      await cardDe(pc.p, 'Festa na Praça').locator('.prod-atracao, .prod-claquete-texto').first().click();
      await pc.p.getByRole('dialog').locator('.pa-sair-do-card').waitFor();
      await pc.p.getByRole('dialog').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
      await pc.p.screenshot({ path: join(CAPTURAS, `567-pe-computador-${tema === 'dark' ? 'escuro' : 'claro'}.png`) });
      await pc.ctx.close();
    }
  console.log('ok: nas Produções, o pé do card aberto tem o Sair do card e o Entregar, ou só o Reabrir; a cabeça acompanha cada um e os desfazer, sem reabrir o card aberto (#562, #567)');
}

/** #568: a alteração nova no card entregue o volta para a Entrada pela regra do Reabrir: os dois designers ficam, a
    alteração fica aberta (sem riscar) e a conta das artes volta ao card (#382: só o entregue fica sem ela). */
async function aAlteracaoReabre(navegador, url, db) {
  for (const tema of CAPTURAS ? ['light', 'dark'] : ['light']) {
    db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[\"Lia Moraes\",\"Dora Lima\"]', artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]' WHERE claquete LIKE 'Festa na Praça%'").run();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pa-arte').first().waitFor();
    const naColuna = (k) => p.locator(`.quadro-coluna[data-alvo$="/${k}"] .prod-card`, { hasText: 'Festa na Praça' });
    const naCabeca = (etapa) => p.waitForFunction((e) => document.querySelector('[role="dialog"] .cu-cabeca .cu-sobre')?.getAttribute('data-etapa') === e, etapa, { timeout: 5000 });
    await painel.locator('.prod-mudar.entregar').click();
    await naCabeca('entregue');
    await naColuna('entregue').waitFor({ state: 'attached', timeout: 5000 });
    assert.equal(await naColuna('entregue').locator('.barra-das-artes-conta').count(), 0, 'entregue, o card fica sem a conta (#382)');
    const alteracoes = painel.locator('.cu-sub-alteracoes');
    const texto = tema === 'dark' ? 'troca a data' : 'troca o horario';
    await alteracoes.getByRole('button', { name: '+ alteração' }).click();
    await p.getByRole('textbox', { name: 'O texto da alteração nova' }).fill(texto);
    await p.keyboard.press('Enter');
    await naCabeca('entrada');
    const nova = alteracoes.locator('.cu-alteracoes li', { hasText: texto.toUpperCase() });
    await nova.waitFor();
    assert.equal(await nova.locator('.riscado-mao').count(), 0, 'a alteração nova fica aberta, sem riscar');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await naColuna('entrada').waitFor({ state: 'attached', timeout: 5000 });
    assert.equal(await designersDe(naColuna('entrada')), 'Lia Moraes, Dora Lima', 'os designers ficam no card');
    assert.match(await naColuna('entrada').locator('.barra-das-artes-conta').innerText(), /^\d+ de \d+$/, 'fora da Entregue, a conta volta ao card');
    if (CAPTURAS) {
      await p.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
      mkdirSync(CAPTURAS, { recursive: true });
      await p.screenshot({ path: join(CAPTURAS, `568-alteracao-reabre-computador-${tema === 'dark' ? 'escuro' : 'claro'}.png`) });
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: a alteração nova no card entregue o volta para a Entrada com os designers, aberta, e a conta volta ao card (#568)');
}

/** A complexidade e o uso de IA das artes na Produção Entregue: quem pode clica como antes da entrega, no computador e no
    celular; o card segue Entregue, as marcas ficam depois de recarregar e vão à linha do tempo. O editor só lê. Com
    CAPTURAS_MARCAS=pasta, grava o card antes e depois dos cliques. */
async function asMarcasNoEntregue(navegador, url, db, chamadasAoTrello) {
  const pasta = process.env.CAPTURAS_MARCAS;
  const novela = () => db.prepare("SELECT etapa, entrega_em, designers, ia_das_artes, fogo_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get();
  const abrirANovela = async (p) => {
    await cardDe(p, 'Festa na Praça').waitFor({ state: 'attached' });
    await comAColunaAberta(p, 'SP', 'entregue', () => coluna(p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Novela Sinfonia' }).locator('.prod-claquete').evaluate((e) => e.click()));
    const painel = p.getByRole('dialog');
    await painel.locator('.pa-arte .pa-ia').first().waitFor();
    await painel.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));
    return painel;
  };
  const rotulos = (painel) => painel.locator('.pa-arte').first().locator('.cx, .pa-ia').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
  const temas = pasta ? ['light', 'dark'] : ['light'];
  for (const [largura, aparelho] of [[1440, { viewport: { width: 1440, height: 900 } }], [390, devices['iPhone 13']]]) {
    for (const tema of temas) {
      const onde = `entregue a ${largura} (${tema})`;
      db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ?, designers = '[\"Dora Lima\"]', artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]', fogo_das_artes = '{}', ia_das_artes = '{}' WHERE claquete LIKE 'Novela Sinfonia%'").run(new Date().toISOString());
      const antes = novela();
      const { ctx, p, erros } = await abrir(navegador, url, { ...aparelho, deviceScaleFactor: 2, colorScheme: tema });
      let painel = await abrirANovela(p);
      const foto = async (quando) => {
        if (!pasta) return;
        mkdirSync(pasta, { recursive: true });
        await p.waitForTimeout(500);
        await p.screenshot({ path: join(pasta, `${quando}-${largura}-${tema === 'dark' ? 'escuro' : 'claro'}.png`) });
      };
      assert.deepEqual(await rotulos(painel), ['complexidade: 1 de 3', 'uso de IA: sem IA'], onde);
      await foto('antes');
      // em duas artes, um clique atrás do outro, sem esperar a resposta: nenhum se perde nem volta
      for (const [i, alvo] of [[0, '.cx'], [1, '.cx'], [0, '.pa-ia'], [1, '.pa-ia']]) await painel.locator('.pa-arte').nth(i).locator(alvo).click();
      await p.waitForFunction((s) => !document.querySelector(s), INDO);
      const mudadas = ['complexidade: 2 de 3', 'uso de IA: nível 1 de 4'];
      const segunda = () => painel.locator('.pa-arte').nth(1).locator('.cx, .pa-ia').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
      assert.deepEqual([await rotulos(painel), await segunda()], [mudadas, mudadas], onde);
      await foto('depois');
      const depois = novela();
      assert.deepEqual([depois.etapa, depois.entrega_em, depois.designers], [antes.etapa, antes.entrega_em, antes.designers], `${onde}: o card segue Entregue, igual`);
      await p.reload();
      painel = await abrirANovela(p);
      assert.deepEqual([await rotulos(painel), await segunda()], [mudadas, mudadas], `${onde}: depois de recarregar`);
      await abrirOTempo(painel, largura === 390);
      const frases = await frasesDoTempo(painel);
      assert.ok(frases.some((f) => /mudou o fogo de HOJE para média/.test(f)) && frases.some((f) => /uso de IA de HOJE/.test(f)), `${onde}: as duas marcas na linha do tempo (${frases.join(' · ')})`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  const edu = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, 'producoes', { email: EDU });
  await cardDe(edu.p, 'Festa na Praça').waitFor({ state: 'attached' });
  await comAColunaAberta(edu.p, 'SP', 'entregue', () => coluna(edu.p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Novela Sinfonia' }).locator('.prod-claquete').evaluate((e) => e.click()));
  await edu.p.getByRole('dialog').locator('.pa-arte').first().waitFor({ state: 'attached' });
  assert.equal(await edu.p.getByRole('dialog').locator('.pa-arte').locator('.cx:enabled, .pa-ia:enabled').count(), 0, 'o editor não muda as marcas');
  await edu.ctx.close();
  console.log('ok: a complexidade e o uso de IA mudam na Produção Entregue, no computador e no celular, e o editor só lê');
}

/** Onde está o card aberto: a linha de cima de cada seção, o vão entre o "+ descrição" e a seção de baixo, e a linha de
    base e a borda direita dos rótulos do Design e dos "+" deles. */
const medidasDoCard = (painel) =>
  painel.evaluate((raiz) => {
    const corpo = raiz.querySelector('.cu-corpo-do-card');
    const linhas = [...corpo.querySelectorAll('.cu-secao')].map((s) => [s.dataset.secao, getComputedStyle(s).borderTopWidth]);
    const texto = (e) => {
      if (!e) return null;
      const no = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)).nextNode();
      const caixa = document.createElement('span');
      no.replaceWith(caixa);
      caixa.append(no);
      const marca = document.createElement('i');
      marca.style.cssText = 'display:inline-block;width:0;height:0';
      caixa.append(marca);
      const base = marca.getBoundingClientRect().bottom;
      marca.remove();
      const direita = caixa.getBoundingClientRect().right;
      caixa.replaceWith(no);
      return { base, direita };
    };
    const [artes, alteracoes] = [...corpo.querySelectorAll('.cu-secao[data-secao="artes"] .cu-sub-rotulo')].filter((h) => /^(Artes|Alterações)/.test(h.textContent.trim()));
    const descricao = corpo.querySelector('.cu-mais-descricao button');
    const design = corpo.querySelector('.cu-mais-descricao + .cu-secao h3 button');
    const meio = (e) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2;
    return {
      linhas,
      vao: descricao && design ? meio(design) - meio(descricao) : null,
      artes: texto(artes),
      maisArte: texto(corpo.querySelector('.pa-nova-arte:not(.cu-nova-alteracao)')),
      alteracoes: texto(alteracoes),
      maisAlteracao: texto(corpo.querySelector('.cu-nova-alteracao')),
    };
  });

/** O card aberto no celular igual ao do computador: a linha de cima das seções (a que vem depois do "+ descrição" ou da
    descrição não tem) e o "+ arte" e o "+ alteração" na linha de base dos rótulos, um embaixo do outro. */
async function oCardIgualNoCelular(navegador, url, db) {
  const pasta = process.env.CAPTURAS_IGUAL;
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  for (const [email, papel, nome] of [[EDU, 'editor', 'Edu Lopes'], [RUI, 'redator', 'Rui']])
    db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(email, nome, papel, new Date().toISOString());
  const palco = (descricao, comItens) =>
    db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[\"Lia Moraes\"]', descricao = ?, artes_marcadas = '[]', artes_apagadas = ?, artes_novas = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(descricao, comItens ? '[]' : '["HOJE","AMANHÃ"]', comItens ? '["ALTERAÇÃO: trocar o selo"]' : '[]');
  const abrirONovela = async (largura, tema, quem = LIA, claquete = 'Novela Sinfonia') => {
    const aparelho = largura < 1000 ? { ...devices['iPhone 13'], viewport: { width: largura, height: largura > 600 ? 1180 : 844 } } : { viewport: { width: largura, height: 900 } };
    const tela = await abrir(navegador, url, { ...aparelho, deviceScaleFactor: 2, colorScheme: tema }, 'producoes', { email: quem });
    await tela.p.locator('.prod-card').first().waitFor({ state: 'attached' });
    await cardDe(tela.p, claquete).locator('.prod-claquete').evaluate((e) => e.click());
    const painel = tela.p.getByRole('dialog');
    await painel.locator('.cu-secao').first().waitFor();
    await assentou(tela.p);
    await painel.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));
    await tela.p.waitForTimeout(500);
    return { ...tela, painel };
  };
  const problemas = [];
  for (const [descricao, comItens] of [['', true], ['', false], ['Fundo **azul**', true]]) {
    for (const quem of [LIA, EDU, RUI]) {
      palco(descricao, comItens);
      let doComputador = null;
      for (const largura of [1440, 820, 412, 390, 360]) {
        const onde = `${quem.split('@')[0]}, ${largura}, ${descricao ? 'com' : 'sem'} descrição, ${comItens ? 'com' : 'sem'} itens`;
        const tela = await abrirONovela(largura, 'light', quem);
        const m = await medidasDoCard(tela.painel);
        doComputador ??= m.linhas;
        if (JSON.stringify(m.linhas) !== JSON.stringify(doComputador)) problemas.push(`${onde}: linhas ${JSON.stringify(m.linhas)}, no computador ${JSON.stringify(doComputador)}`);
        if (largura <= 600) {
          if (m.vao !== null && m.vao < DEDO) problemas.push(`${onde}: ${m.vao} px entre o "+ descrição" e o Design`);
          for (const [rotulo, mais] of [[m.artes, m.maisArte], [m.alteracoes, m.maisAlteracao]]) if (rotulo && mais && Math.abs(rotulo.base - mais.base) > 0.6) problemas.push(`${onde}: o "+" a ${mais.base - rotulo.base} px da linha de base do rótulo`);
          if (m.maisArte && m.maisAlteracao && Math.abs(m.maisArte.direita - m.maisAlteracao.direita) > 0.6) problemas.push(`${onde}: o "+ alteração" a ${m.maisAlteracao.direita - m.maisArte.direita} px à direita do "+ arte"`);
        }
        if (pasta && quem === LIA && comItens && [1440, 390].includes(largura)) {
          for (const tema of ['light']) {
            const foto = tema === 'light' ? tela : await abrirONovela(largura, tema, quem);
            mkdirSync(pasta, { recursive: true });
            await foto.p.screenshot({ path: join(pasta, `${descricao ? 'com' : 'sem'}-descricao-${largura}-${tema === 'dark' ? 'escuro' : 'claro'}.png`) });
            if (foto !== tela) await foto.ctx.close();
          }
        }
        assert.deepEqual(tela.erros, []);
        await tela.ctx.close();
      }
    }
  }
  // com o roteiro, a descrição vem depois dele no celular: a seção de baixo dela não tem linha, como no computador
  db.prepare("UPDATE producoes SET descricao = 'Fundo azul' WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const largura of [1440, 390]) {
    const tela = await abrirONovela(largura, 'light', LIA, 'Festa na Praça');
    const linha = await tela.painel.locator('.cu-descricao-destaque + .cu-secao').evaluate((s) => getComputedStyle(s).borderTopWidth);
    if (linha !== '0px') problemas.push(`com roteiro, ${largura}: linha embaixo da descrição`);
    await tela.ctx.close();
  }
  db.prepare("UPDATE producoes SET descricao = '' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Novela Sinfonia%'").run();
  assert.deepEqual(problemas, []);
  console.log('ok: o card aberto no celular igual ao do computador: as linhas das seções e os "+" do Design');
}

const passos = [
  ['oCardIgualNoCelular', (c) => oCardIgualNoCelular(c.navegador, c.url, c.db)],
  ['asMarcasNoEntregue', (c) => asMarcasNoEntregue(c.navegador, c.url, c.db, c.chamadasAoTrello)],
  ['oCardAberto', (c) => oCardAberto(c.navegador, c.url, c.chamadasAoTrello, c.db)],
  ['aCabecaAcompanhaAEtapa', (c) => aCabecaAcompanhaAEtapa(c.navegador, c.url, c.db)],
  ['aAlteracaoReabre', (c) => aAlteracaoReabre(c.navegador, c.url, c.db)],
  [
    'oTituloDoCardAberto',
    async () => {
      const c = await montar({ env: { ACESSO: 'privado' } });
      try {
        await oTituloDoCardAberto(c.navegador, c.url, c.db);
      } finally {
        await c.descer();
      }
    },
    { servidorProprio: true },
  ],
  ['filmarOCardAberto', (c) => filmarOCardAberto(c.navegador, c.url, c.db)],
  // #457: com o `itensDe`, também o checklist e o texto (oChecklistEOTexto), não só no SO=revisao
  ['aRevisaoInformativa', (c) => aRevisaoInformativa(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello, c.itensDe)],
];

module.exports = { passos, funcoes: { asMarcasNoEntregue, oCardIgualNoCelular, passaPelaVaga, oCardAberto, aCabecaAcompanhaAEtapa, aAlteracaoReabre, oTituloDoCardAberto, filmarOCardAberto, aRevisaoInformativa, oChecklistEOTexto, oJogoDeFotos, asColunasDasArtes, conferirOCard } };
