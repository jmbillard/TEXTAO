// Ponta a ponta do quadro das Produções (#520), rodado à parte do vitest: `npm run e2e:quadro-das-producoes`.
//
// A montagem é a da bateria das Produções (tests/e2e/producoes/comum.cjs): banco temporário, o Teable e o Trello
// falsos, as Produções fictícias. Quem abre é a Lia, designer. Confere:
// - a opção PROMeiro (a de fábrica): a coluna Filmes e a Praças, separada sozinha em Entrada, Produzindo e Entregue
//   (há card em Produzindo), com a Entregue recolhida, a etiqueta da praça no card e sem o título "Produções";
// - o menu ⋮: desligar "Separar em etapas automaticamente" junta a Praças numa coluna só, e ligar separa de novo; o
//   filtro de atrações da coluna põe o asterisco;
// - arrastar dentro da coluna (sem subgrupo): a ordem nova fica e volta depois de recarregar;
// - arrastar entre colunas: a Cozinha (sem card) vai para Produzindo sem ir ao Trello; a Festa, da Entrada direto para a
//   Entregue, risca a arte pendente, ganha a bolinha da Lia e o Trello falso recebe o checklist; o desfazer aparece;
// - a troca recusada: o filme largado na Praças volta, com o aviso;
// - sem o layout Trello: a Dock sem o seletor das colunas e o quadro sempre com as colunas do PROMeiro;
// - a Lista: as colunas uma embaixo da outra;
// - o celular em pé: as colunas empilhadas, sem rolar para o lado; na Lista, a linha compacta do card;
// - no dedo: o toque rápido abre o card, o dedo que desliza rola a página sem levantar o card, e segurar 400 ms levanta o
//   card, que muda de coluna sem a página rolar, com a regra do toque do WebKit (o iPhone e o iPad);
// - o card do filme (#522): "Título (ano)" com o ano do cadastro, o pôster pequeno ao lado do título (a imagem, ou a capa
//   reserva sem imagem), e na Lista do celular o pôster pequeno ou nenhum;
// - na Lista, arrastar de um grupo para outro muda a etapa;
// - no teclado, ← e → no card mudam a etapa e o foco fica no card; um clique na divisória do dia recolhe o subgrupo;
// - #521, a Dock: aberta, as duas seções (Layout e Filtros) sem título, o topo com o das colunas, o recolher sem cobrir
//   nada; as praças desligadas até não sobrar nada dão o aviso; recolher desliza a largura, com os mesmos separadores e
//   os filtros sem a contagem, e fica lembrada; no celular deitado, recolhida; no celular em pé, a faixa presa no topo,
//   só com os ícones e sem números, que troca com um toque. Nenhuma das três formas tem o subgrupo;
// - o subgrupo no menu ⋮ de cada coluna (pedido do usuário, 12/12/2026): a pílula com as opções no balão; trocar o de
//   uma coluna não mexe nas outras, anima e fica guardado; a Etapa aparece com o "Separar em etapas automaticamente"
//   desligado e some ao ligar, com a coluna de volta ao subgrupo padrão; a 390 px, sem rolar de lado; ao abrir o menu, a
//   seta do crescente já nasce virada para cima;
// - o subgrupo da atração (`oSubgrupoDaAtracao`): os grupos de A a Z, o "Sem atração" no fim, guardado.
// - o card largado que cai atrás da caixinha do desfazer vem à vista (`oLargadoVemAVista`, #645);
// - a Produzindo pela data (`aProduzindoPelaData`, #645): os vencidos na frente, os de mais de uma semana recolhidos nos
//   "dias anteriores", no Kanban e na Lista; no menu, a ordem de início é a crescente.
//   A busca abre os que a pessoa fechou e, limpa, devolve; o card largado neles os deixa abertos.
// - o card leve de perto (a resposta da API ajustada): o trilho da barra e a etiqueta da praça aparecem sobre o fundo
//   do card, no claro e no escuro; o selo da letra (o B) fica fora do grifo; a lista das artes é a numerada do protótipo,
//   com todas as artes, e a bolinha do designer em cada arte que tem (só para ler); o "+" no Entregue para quem não está
//   no card põe a pessoa, o card fica no Entregue e o "+" some; o card da sessão de filme fica com o título dele, e o
//   card de filme com o do filme.
// - a auditoria de 12/12/2026 (`aAuditoria`): o ⋮ pelo teclado (o foco entra, o Tab fica preso, o Esc devolve ao ⋮); o
//   card leve como botão com o nome "claquete · etapa · prazo"; o topo da coluna preso ao rolar; sem a faixa vazia
//   acima do quadro; a troca Kanban ↔ Lista animada (e direta com o movimento reduzido); a capa reserva enquanto o pôster
//   carrega; o card sem nada no pé sem o vão; o foco do "Recolher a Dock" inteiro; o aviso da recusa sem cobrir o card;
//   a bolinha da etapa só na coluna misturada; sem a linha "sem atração"; o esmaecer na borda que rola; o nome do status
//   na Dica da pílula; o "sem card" em ícone; a busca sem nada com o NadaNaBusca no lugar do quadro; o topo dos achados
//   abrindo a vaga; no toque, os alvos de 44 px no topo da coluna e na barra das artes.
// - a auditoria do card de 12/12/2026 (`aAuditoriaDoCard`): no toque, a sua bolinha e a barra das artes com 44 px de
//   área de verdade; na Lista do celular, as bolinhas de todas as linhas na mesma coluna, também a do entregue.
// - a auditoria do card de 12/12/2026 (`oArrastoDaAuditoria`): a 1440 px com a Dock aberta, todas as colunas inteiras; a
//   vaga abre na coluna de destino, a de origem fecha, e as duas trocam ao sair; largado, o card desce do ar até a vaga;
//   o Esc cancela o arrasto sem mudar nada; com o movimento reduzido, a vaga aparece direto; no dedo, o card continua
//   no dedo depois que a vaga de origem fecha.
// - o pouso entre colunas (`oPousoEntreColunas`, relato de 17/12/2026): da Entrada direto para a Entregue, a vaga de
//   chegada abre no topo do hoje (o entregue agora), onde o card fica depois de largado, e o card desliza do ar até
//   ela sem trocar de vaga no caminho; o mesmo da Entrada para a Produzindo, da Produzindo para a Entregue e da
//   Entregue de volta para a Entrada. Com QUADROS=pasta, a sequência de capturas do primeiro pouso.
// Com SO=nome (o nome de uma das funções abaixo, ou vários separados por vírgula), só elas.
// Com CAPTURAS=pasta, as capturas (claro e escuro, computador e celular em pé). Nenhum pedido ao Trello de verdade.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { mkdirSync } = require('node:fs');
const { montar, abrir, assentou, CHEFE } = require('./producoes/comum.cjs');
const { areaDeToque, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
const COMPUTADOR = { viewport: { width: 1440, height: 900 } };
const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const ok = (t) => console.log(`ok - ${t}`);
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await assentou(p);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};

const coluna = (p, alvo) => p.locator(`.quadro-coluna[data-alvo="${alvo}"]`);
const cardEm = (l, texto) => l.locator('.prod-card.leve', { hasText: texto });
const titulos = (l) => l.locator('.prod-card.leve .prod-leve-titulo').evaluateAll((es) => es.filter((e) => !e.closest('.saindo')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const alvos = (p) => p.locator('.quadro-coluna').evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => c.dataset.alvo));
/** Espera as colunas à vista ficarem `n` no conjunto (a troca anima). */
const colunasNoConjunto = (p, conjunto, n) => p.waitForFunction(([j, n]) => [...document.querySelectorAll('.quadro-coluna')].filter((c) => !c.closest('.saindo') && c.dataset.alvo.startsWith(`${j}/`)).length === n, [conjunto, n]);
/** Abre a Entregue se ela está recolhida (a escolha fica guardada por pessoa: uma tela anterior pode tê-la deixado aberta). */
const abrirAEntregue = async (p, { toque = false } = {}) => {
  const nome = coluna(p, 'promeiro:pracas/entregue');
  if ((await nome.getAttribute('data-recolhida')) === null) return;
  await (toque ? nome.locator('.quadro-coluna-nome').tap() : nome.locator('.quadro-coluna-nome').click());
};
/** Apaga as colunas recolhidas ou abertas que a pessoa deixou (cada coluna volta a como começa) e relê a tela. */
const esquecerAsColunas = async (p) => {
  assert.equal(await p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.colunasRecolhidas': {} }) })).status), 200);
  await p.reload();
  await pronto(p);
};
const pronto = async (p) => {
  await p.locator('.quadro-grade .quadro-coluna').first().waitFor({ timeout: 20000 });
  await assentou(p);
};

/** Arrasta com o mouse o card até o ponto (o meio do alvo, ou um pouco acima do card `antes`). */
async function arrastar(p, card, ate) {
  // (#521: com a Dock ao lado, o quadro rola de lado na tela de 1440: o card à vista antes de pegar)
  await card.locator('.prod-leve-titulo').scrollIntoViewIfNeeded();
  const b = await card.locator('.prod-leve-titulo').boundingBox();
  await p.mouse.move(b.x + 10, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + 24, b.y + b.height / 2 + 6, { steps: 3 });
  await assentou(p);
  const c = await ate();
  await p.mouse.move(c.x, c.y, { steps: 10 });
  await p.waitForTimeout(120);
  await p.mouse.move(c.x + 1, c.y + 1, { steps: 2 });
  // larga depois que a coluna embaixo marcou o alvo (como quem vê a marca antes de soltar)
  await p.waitForFunction(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-alvo]')?.hasAttribute('data-sobre'), { x: c.x + 1, y: c.y + 1 });
  await assentou(p);
  await p.mouse.up();
  await assentou(p);
}
const meioDe = (l) => async () => {
  const b = await l.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 80) };
};
const acimaDe = (l) => async () => {
  const b = await l.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + 6 };
};

async function noComputador(m) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: tema });
    await pronto(p);
    if (tema === 'dark') {
      await capturar(p, `computador-${tema}`);
      assert.deepEqual(erros, []);
      await ctx.close();
      continue;
    }
    // PROMeiro: a Filmes e a Praças separada nas três etapas, a Entregue recolhida (sem escolha guardada: as telas de antes
    // podem tê-la aberto)
    await esquecerAsColunas(p);
    assert.deepEqual(await alvos(p), ['promeiro:filmes/entrada', 'promeiro:pracas/entrada', 'promeiro:pracas/produzindo', 'promeiro:pracas/entregue']);
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').getAttribute('data-recolhida'), 'true');
    assert.equal(await coluna(p, 'promeiro:pracas/entrada').locator('.quadro-coluna-origem').count(), 1, 'o ícone da coluna de origem');
    assert.equal(await p.locator('h1.prod-titulo-leitor').evaluate((h) => h.getBoundingClientRect().height <= 1), true, 'sem o título à vista');
    // o card leve: a pílula, a claquete, a barra das artes, a etiqueta da praça (as praças misturadas)
    const festa = cardEm(coluna(p, 'promeiro:pracas/entrada'), 'Festa na Praça');
    assert.ok(await cardEm(coluna(p, 'promeiro:pracas/produzindo'), 'Novela Sinfonia').locator('.prod-leve-pilulas .etiqueta-do-card.so-cor').count(), 'a pílula do status');
    assert.match(await cardEm(coluna(p, 'promeiro:pracas/produzindo'), 'Novela Sinfonia').locator('.prod-leve-titulo').textContent(), /\(AH\)/);
    assert.match(await festa.locator('.barra-das-artes-conta, .prod-leve-conta').first().textContent(), /^0 de 1$/);
    assert.ok(await festa.locator('.prod-leve-sigla').count(), 'a etiqueta da praça');
    await festa.locator('.barra-das-artes-botao').click();
    await festa.locator('.prod-leve-artes .arte-do-card, .prod-leve-artes li').first().waitFor();
    await festa.locator('.barra-das-artes-botao').click();
    ok('PROMeiro: a Filmes e a Praças nas três etapas, a Entregue recolhida, o card leve com a barra das artes');
    await capturar(p, `computador-${tema}`);

    // o ⋮: desligar as etapas automáticas junta a Praças numa coluna só; ligar separa de novo
    await coluna(p, 'promeiro:pracas/entrada').getByRole('button', { name: 'Opções de Entrada' }).click();
    const separar = p.getByRole('switch', { name: /Separar em etapas automaticamente/ });
    await separar.click();
    await p.keyboard.press('Escape');
    await colunasNoConjunto(p, 'promeiro:pracas', 1);
    await assentou(p);
    const juntas = await alvos(p);
    assert.equal(juntas.filter((a) => a.startsWith('promeiro:pracas/')).length, 1, `a Praças numa coluna só: ${juntas}`);
    await capturar(p, 'computador-pracas-juntas');
    await p.getByRole('button', { name: 'Opções de Praças' }).click();
    await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
    await p.keyboard.press('Escape');
    await assentou(p);
    assert.deepEqual(await alvos(p), ['promeiro:filmes/entrada', 'promeiro:pracas/entrada', 'promeiro:pracas/produzindo', 'promeiro:pracas/entregue']);
    ok('o ⋮: "Separar em etapas automaticamente" junta e separa a Praças');

    // o filtro de atrações da coluna: o asterisco
    await coluna(p, 'promeiro:pracas/entrada').getByRole('button', { name: 'Opções de Entrada' }).click();
    await p.locator('.quadro-menu-da-coluna').getByText('Festa na Praça', { exact: true }).click();
    await p.keyboard.press('Escape');
    await assentou(p);
    assert.equal(await coluna(p, 'promeiro:pracas/entrada').locator('.quadro-coluna-asterisco').count(), 1, 'o asterisco');
    await p.waitForFunction(() => !document.querySelector('.quadro-grade .saindo'));
    assert.deepEqual((await titulos(coluna(p, 'promeiro:pracas/entrada'))).filter((x) => x.includes('Festa')), [], 'a Festa na Praça desmarcada sai da coluna');
    await coluna(p, 'promeiro:pracas/entrada').getByRole('button', { name: 'Opções de Entrada' }).click();
    await p.getByRole('button', { name: 'Todas as atrações' }).click();
    await p.keyboard.press('Escape');
    await assentou(p);
    assert.equal(await coluna(p, 'promeiro:pracas/entrada').locator('.quadro-coluna-asterisco').count(), 0);
    ok('o ⋮: o filtro de atrações da coluna marca o asterisco, e "Todas as atrações" tira');

    // sem subgrupo, arrastar dentro da coluna muda a ordem, guardada (o "Nenhum" do menu desliga)
    const entrada = coluna(p, 'promeiro:pracas/entrada');
    await entrada.getByRole('button', { name: 'Opções de Entrada' }).click();
    await escolherOSubgrupo(p, 'nenhum');
    await p.keyboard.press('Escape');
    await assentou(p);
    assert.equal(await entrada.locator('.quadro-subgrupo').count(), 0, 'sem subgrupo');
    const antes = await titulos(entrada);
    const ultimo = antes[antes.length - 1];
    await arrastar(p, cardEm(entrada, ultimo.split(' ').slice(0, 2).join(' ')), acimaDe(entrada.locator('.prod-card.leve').first()));
    const depois = await titulos(entrada);
    assert.equal(depois[0], ultimo, `o último foi para o topo: ${depois}`);
    await p.reload();
    await pronto(p);
    assert.deepEqual(await titulos(coluna(p, 'promeiro:pracas/entrada')), depois, 'a ordem volta depois de recarregar');
    ok('arrastar dentro da coluna: a ordem nova fica guardada');

    // a Entregue lembrada: aberta de volta como a pessoa deixou, já assentada na volta (sem animar de um estado ao outro)
    const entregueNome = () => coluna(p, 'promeiro:pracas/entregue').locator('.quadro-coluna-nome');
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').getAttribute('data-recolhida'), 'true', 'a Entregue começa recolhida');
    await entregueNome().click();
    await assentou(p);
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').getAttribute('data-recolhida'), null, 'aberta');
    await p.reload();
    await pronto(p);
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').getAttribute('data-recolhida'), null, 'a Entregue aberta volta aberta depois de recarregar');
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').evaluate((e) => e.getAnimations({ subtree: true }).length), 0, 'a coluna volta assentada, sem animar');
    await entregueNome().click();
    await assentou(p);
    await p.reload();
    await pronto(p);
    assert.equal(await coluna(p, 'promeiro:pracas/entregue').getAttribute('data-recolhida'), 'true', 'a Entregue recolhida volta recolhida');
    ok('a Entregue aberta ou recolhida fica guardada por pessoa e volta assentada');

    // entre colunas: a Cozinha (sem card) vai para Produzindo, sem o Trello
    const chamadas = m.chamadasAoTrello.length;
    await arrastar(p, cardEm(coluna(p, 'promeiro:pracas/entrada'), 'Cozinha de Vó'), meioDe(coluna(p, 'promeiro:pracas/produzindo')));
    await cardEm(coluna(p, 'promeiro:pracas/produzindo'), 'Cozinha de Vó').waitFor();
    await p.locator('.desfazer').first().waitFor();
    assert.equal(m.chamadasAoTrello.length, chamadas, 'a sem card não vai ao Trello');
    ok('arrastar entre colunas: a sem card vai para Produzindo, com o desfazer');

    // da Entrada direto para a Entregue (recolhida: abre com o card em cima): risca a arte e põe a bolinha da Lia
    await arrastar(p, cardEm(coluna(p, 'promeiro:pracas/entrada'), 'Festa na Praça'), async () => {
      const alvo = await meioDe(coluna(p, 'promeiro:pracas/entregue'))();
      await p.mouse.move(alvo.x, alvo.y, { steps: 6 });
      await p.waitForTimeout(500);
      await assentou(p);
      return meioDe(coluna(p, 'promeiro:pracas/entregue'))();
    });
    const entregue = cardEm(coluna(p, 'promeiro:pracas/entregue'), 'Festa na Praça');
    await entregue.waitFor();
    await p.waitForFunction(() => [...document.querySelectorAll('.quadro-coluna[data-alvo="promeiro:pracas/entregue"] .prod-card.leve')].some((c) => c.textContent.includes('Festa') && !!c.querySelector('.barra-das-artes-feito[data-cheia]')));
    assert.equal(await entregue.locator('.prod-sair').count(), 1, 'a bolinha da Lia, a primeira');
    assert.ok(m.chamadasAoTrello.some((u) => /checkItem/.test(String(u))), 'o checklist no Trello falso');
    await capturar(p, 'computador-entregue-pelo-arrasto');
    ok('da Entrada para a Entregue: a arte riscada, a bolinha da Lia, o checklist no Trello falso');

    // a recusa: o filme na Praças volta, com o aviso
    // (o aviso fecha sozinho em 5 s: a espera começa antes de largar)
    const avisou = p.locator('.quadro-aviso[role="alert"]').waitFor({ timeout: 60000 });
    // (se o arrasto falhar antes, o erro dele é o que conta)
    avisou.catch(() => {});
    await arrastar(p, cardEm(coluna(p, 'promeiro:filmes/entrada'), 'Filme da Tarde'), meioDe(coluna(p, 'promeiro:pracas/entrada')));
    await avisou;
    await cardEm(coluna(p, 'promeiro:filmes/entrada'), 'Filme da Tarde').waitFor();
    await capturar(p, 'computador-aviso-do-arrasto');
    ok('a troca recusada: o card volta ao lugar com o aviso');

    // sem o layout Trello: a Dock não tem o seletor das colunas, e o quadro é sempre o do PROMeiro (a Filmes e as Praças)
    assert.equal(await p.getByRole('radio', { name: 'Trello' }).count(), 0, 'sem a opção Trello');
    assert.equal(await p.locator('.dock-colunas').count(), 0, 'sem o seletor das colunas');
    assert.ok((await alvos(p)).every((a) => a.startsWith('promeiro:')), `só as colunas do PROMeiro: ${await alvos(p)}`);
    assert.equal(await p.locator('.quadro-conjunto[data-conjunto^="trello:"]').count(), 0, 'nenhuma praça por conjunto');
    ok('sem o layout Trello: o quadro só com as colunas do PROMeiro e sem o seletor das colunas');

    // a Lista: as colunas uma embaixo da outra
    await p.getByRole('radio', { name: 'Lista' }).click();
    await assentou(p);
    await p.locator('.quadro-caixa[data-linhas]').waitFor();
    const tops = await p.locator('.quadro-coluna').evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => { const r = c.getBoundingClientRect(); return { alvo: c.dataset.alvo, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left) }; }));
    for (let i = 1; i < tops.length; i++) assert.ok(tops[i].top >= tops[i - 1].bottom - 1, `a Lista empilha os grupos: ${JSON.stringify(tops)}`);
    await capturar(p, 'computador-lista');
    await p.getByRole('radio', { name: 'Kanban' }).click();
    ok('a Lista: o quadro em linhas, um grupo embaixo do outro');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
}

async function noCelular(m) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: tema });
    await pronto(p);
    const caixas = await p.locator('.quadro-coluna').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect()));
    for (let i = 1; i < caixas.length; i++) assert.ok(caixas[i].top >= caixas[i - 1].bottom - 1, 'as colunas empilhadas');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sem rolar para o lado');
    await capturar(p, `celular-${tema}`);
    await p.getByRole('radio', { name: 'Lista' }).tap();
    await assentou(p);
    assert.ok(await p.locator('.prod-card.leve[data-densidade="linha"]').count(), 'a linha compacta na Lista');
    await capturar(p, `celular-lista-${tema}`);
    await p.getByRole('radio', { name: 'Kanban' }).tap();
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  ok('o celular em pé: as colunas empilhadas, sem rolar para o lado; na Lista, a linha compacta');
}

/** O dedo pelo CDP: encosta em (x, y), espera `segurar` ms, anda até (x2, y2) em passos e, com `antes` (o que olhar com o
    dedo ainda na tela), solta. */
async function dedo(p, { x, y }, { segurar = 0, ate, antes } = {}) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  if (segurar) await p.waitForTimeout(segurar);
  if (ate) {
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((ate.x - x) * i) / 12, y: y + ((ate.y - y) * i) / 12 }] });
      await p.waitForTimeout(16);
    }
  }
  if (antes) await antes();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
const meioDoTexto = async (l) => {
  const b = await l.boundingBox();
  return { x: b.x + Math.min(b.width / 2, 40), y: b.y + b.height / 2 };
};
/** A Cozinha de Vó (sem card no Trello: a troca não vai ao Trello) de volta na Entrada de SP, antes de abrir a tela. */
const cozinhaNaEntrada = (m) => m.db.prepare("UPDATE producoes SET etapa = 'entrada' WHERE claquete LIKE 'Cozinha de Vó%'").run();
/** A Entrada e a Produzindo das Praças e o card da Cozinha de Vó (de SP) na Entrada. */
async function umaEntradaComCard(p) {
  const entrada = coluna(p, 'promeiro:pracas/entrada');
  const nome = 'Cozinha de Vó';
  const card = naColuna(entrada, nome);
  await card.waitFor();
  return { entrada, produzindo: coluna(p, 'promeiro:pracas/produzindo'), nome, card };
}
const naColuna = (col, nome) => col.locator('.prod-card.leve').filter({ has: col.page().locator('.prod-leve-titulo', { hasText: nome }) });

/* O toque do WebKit (iPhone e iPad, bug 184250 do WebKit) no Chromium: a página só impede a rolagem no touchmove quando,
   no touchstart, já havia um ouvinte de toque não passivo no caminho do dedo; o posto depois é ignorado, a página rola e
   o arrasto cai no pointercancel. Sem isto, o Chromium aceita o ouvinte tardio e o teste passa onde o iPhone falha. */
const TOQUE_DO_WEBKIT = `(() => {
  const bloqueantes = new WeakMap();
  const ouvir = EventTarget.prototype.addEventListener;
  const deixar = EventTarget.prototype.removeEventListener;
  const doToque = (tipo) => tipo === 'touchmove' || tipo === 'touchstart';
  const passivo = (alvo, o) => (typeof o === 'object' && o && 'passive' in o ? !!o.passive : alvo === window || alvo === document || alvo === document.documentElement || alvo === document.body);
  EventTarget.prototype.addEventListener = function (tipo, f, o) {
    // o ouvinte do próprio Playwright (o que confere o alvo do clique) não conta: no iPhone, ele não existe
    if (doToque(tipo) && !passivo(this, o) && !String(new Error().stack).includes('InjectedScript')) bloqueantes.set(this, (bloqueantes.get(this) || 0) + 1);
    return ouvir.call(this, tipo, f, o);
  };
  EventTarget.prototype.removeEventListener = function (tipo, f, o) {
    if (doToque(tipo) && bloqueantes.get(this)) bloqueantes.set(this, bloqueantes.get(this) - 1);
    return deixar.call(this, tipo, f, o);
  };
  let sincrono = false;
  ouvir.call(window, 'touchstart', (e) => { sincrono = e.composedPath().some((n) => bloqueantes.get(n) > 0); }, { capture: true, passive: true });
  ouvir.call(window, 'touchmove', (e) => { if (!sincrono) e.preventDefault = () => {}; }, { capture: true, passive: true });
})();`;

async function noDedo(m) {
  cozinhaNaEntrada(m);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' });
  await p.addInitScript(TOQUE_DO_WEBKIT);
  await p.reload();
  await pronto(p);
  const { entrada, produzindo, nome, card } = await umaEntradaComCard(p);
  await card.scrollIntoViewIfNeeded();
  await assentou(p);
  // o toque rápido abre o card
  await dedo(p, await meioDoTexto(card.locator('.prod-claquete-texto')));
  await p.getByRole('dialog').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('quadro-arrastando-toque')), false, 'o toque rápido não levanta o card');
  await p.keyboard.press('Escape');
  await p.getByRole('dialog').waitFor({ state: 'detached' });
  await assentou(p);
  ok('no dedo: o toque rápido abre o card');
  // o dedo que desliza rola a página, sem levantar o card
  await card.scrollIntoViewIfNeeded();
  await assentou(p);
  const antes = await p.evaluate(() => scrollY);
  const de = await meioDoTexto(card.locator('.prod-claquete-texto'));
  await dedo(p, de, { ate: { x: de.x, y: de.y - 200 }, antes: async () => assert.equal(await p.evaluate(() => document.documentElement.classList.contains('quadro-arrastando-toque')), false, 'deslizar não levanta') });
  await p.waitForFunction((a) => scrollY > a + 50, antes);
  assert.equal(await p.getByRole('dialog').count(), 0, 'deslizar não abre o card');
  assert.equal(await naColuna(entrada, nome).count(), 1, 'o card fica na Entrada');
  ok('no dedo: deslizar rola a página, sem levantar nem abrir o card');
  // segurar 400 ms levanta o card, que vai para Produzindo (pela folga do card, embaixo do título: segurar o título é o
  // menu da prioridade, e o card sem atração não tem a linha dela)
  await card.scrollIntoViewIfNeeded();
  await assentou(p);
  const caixaDoCard = await naColuna(entrada, nome).boundingBox();
  const ponto = { x: caixaDoCard.x + caixaDoCard.width - 24, y: caixaDoCard.y + caixaDoCard.height - 8 };
  const alvo = await produzindo.boundingBox();
  assert.ok(alvo.y + 40 < 844 - 40, 'a Produzindo à vista');
  const rolagem = await p.evaluate(() => scrollY);
  await dedo(p, ponto, {
    segurar: 550,
    ate: { x: alvo.x + alvo.width / 2, y: alvo.y + 40 },
    antes: async () => {
      assert.equal(await p.evaluate(() => document.documentElement.classList.contains('quadro-arrastando-toque')), true, 'segurar levanta o card, e ele fica no ar (no WebKit também)');
      assert.equal(await p.evaluate(() => scrollY), rolagem, 'com o card no ar, o dedo não rola a página');
      await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-sobre]')?.dataset.alvo?.endsWith('/produzindo'));
    },
  });
  await naColuna(produzindo, nome).waitFor();
  await assentou(p);
  assert.equal(await p.getByRole('dialog').count(), 0, 'o arrasto não abre o card');
  await capturar(p, 'celular-arrastou-no-dedo');
  ok('no dedo: segurar 400 ms levanta o card, que muda de coluna');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #645: no celular, o card largado na Produzindo que cai embaixo, atrás da caixinha do desfazer ou fora da janela, vem à
    vista: a tela rola até ele aparecer inteiro, livre da caixinha; com o movimento reduzido, direto. */
async function oLargadoVemAVista(m) {
  const VO = "claquete LIKE 'Cozinha de Vó%'";
  const antes = m.db.prepare(`SELECT id, praca, etapa, prazo_em FROM producoes WHERE ${VO}`).all();
  const prazo = (n) => `${new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}T18:00:00-03:00`;
  const agoraIso = new Date().toISOString();
  // os mais antigos ficam na frente dele nos dias anteriores: a vaga abre lá embaixo
  for (const n of [1, 2, 3]) m.db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, 'produzindo', '[]', '[]', ?, ?, ?)").run(`f645-antigo-${n}`, `Antigo Fictício ${n} 20/12`, antes[0].praca, prazo(-30 + n), agoraIso, agoraIso);
  try {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      m.db.prepare(`UPDATE producoes SET etapa = 'entrada', prazo_em = ? WHERE ${VO}`).run(prazo(-9));
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light', reducedMotion });
      await pronto(p);
      const { entrada, produzindo, nome, card } = await umaEntradaComCard(p);
      await card.scrollIntoViewIfNeeded();
      // o começo da Produzindo fica na janela: o dedo não larga fora dela
      await produzindo.evaluate((e) => scrollBy(0, Math.max(0, e.getBoundingClientRect().top - innerHeight * 0.6)));
      await assentou(p);
      const caixa = await naColuna(entrada, nome).boundingBox();
      const alvo = await produzindo.boundingBox();
      await p.evaluate(() => {
        window.__rolagens = [];
        addEventListener('scroll', () => window.__rolagens.push(Math.round(scrollY)), true);
      });
      await dedo(p, { x: caixa.x + caixa.width - 24, y: caixa.y + caixa.height - 8 }, { segurar: 550, ate: { x: alvo.x + alvo.width / 2, y: alvo.y + 40 }, antes: () => p.evaluate(() => void (window.__rolagens.length = 0)) });
      await naColuna(produzindo, nome).waitFor();
      await p.locator('.desfazer').waitFor();
      // a descida, a vaga e a rolagem assentam
      await p.waitForTimeout(1500);
      const onde = await naColuna(produzindo, nome).evaluate((e) => {
        const c = e.getBoundingClientRect();
        return { topo: c.top, pe: c.bottom, barra: Math.max(0, ...[...document.querySelectorAll('.barra-topo, .dock-faixa-caixa')].map((b) => b.getBoundingClientRect().bottom)), caixinha: document.querySelector('.desfazer').getBoundingClientRect().top, rolagens: new Set(window.__rolagens).size };
      });
      assert.ok(onde.topo >= onde.barra && onde.pe <= onde.caixinha, `${reducedMotion}: o card largado inteiro à vista, entre o topo preso e a caixinha do desfazer (${JSON.stringify(onde)})`);
      if (reducedMotion === 'reduce') assert.equal(onde.rolagens, 1, `com o movimento reduzido, a tela vai direto (${onde.rolagens} passos)`);
      else assert.ok(onde.rolagens > 2, `a tela rola aos poucos (${onde.rolagens} passos)`);
      await capturar(p, `celular-largado-a-vista-${reducedMotion}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  } finally {
    m.db.prepare("DELETE FROM producoes WHERE id LIKE 'f645-antigo-%'").run();
    for (const a of antes) m.db.prepare('UPDATE producoes SET etapa = ?, prazo_em = ? WHERE id = ?').run(a.etapa, a.prazo_em, a.id);
  }
  ok('no celular, o card largado que cai atrás da caixinha do desfazer vem à vista; direto com o movimento reduzido');
}

async function naListaEntreGrupos(m) {
  cozinhaNaEntrada(m);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await pronto(p);
  await p.getByRole('radio', { name: 'Lista' }).click();
  await p.locator('.quadro-caixa[data-linhas]').waitFor();
  await assentou(p);
  const { entrada, produzindo, nome } = await umaEntradaComCard(p);
  await naColuna(entrada, nome).scrollIntoViewIfNeeded();
  await arrastar(p, naColuna(entrada, nome), meioDe(produzindo));
  await naColuna(produzindo, nome).waitFor();
  await naColuna(entrada, nome).waitFor({ state: 'detached' });
  assert.equal(await naColuna(entrada, nome).count(), 0, 'saiu do grupo da Entrada');
  await capturar(p, 'computador-lista-entre-grupos');
  await p.getByRole('radio', { name: 'Kanban' }).click();
  await assentou(p);
  ok('na Lista: arrastar de um grupo para o outro muda a etapa');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function asSetasEOSubgrupo(m) {
  cozinhaNaEntrada(m);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await pronto(p);
  const { entrada, produzindo, nome } = await umaEntradaComCard(p);
  await naColuna(entrada, nome).focus();
  await p.keyboard.press('ArrowRight');
  await naColuna(produzindo, nome).waitFor();
  await p.waitForFunction((n) => document.activeElement?.closest('.prod-card.leve')?.textContent.includes(n.split(' ')[0]) && document.activeElement.closest('[data-alvo]')?.dataset.alvo.endsWith('/produzindo'), nome);
  await assentou(p);
  await p.keyboard.press('ArrowLeft');
  await naColuna(entrada, nome).waitFor();
  await p.waitForFunction(() => document.activeElement?.closest('[data-alvo]')?.dataset.alvo.endsWith('/entrada'));
  await assentou(p);
  ok('no teclado: → e ← no card mudam a etapa, com o foco no card');
  // o subgrupo do dia: um clique na divisória recolhe, outro mostra
  const id = await entrada.locator('.quadro-subgrupo').filter({ has: p.locator('.prod-card.leve') }).first().getAttribute('data-sub');
  const sub = entrada.locator(`.quadro-subgrupo[data-sub="${id}"]`);
  const n = await sub.locator('.prod-card.leve').count();
  // (o recolhido fecha a dobra: os cards ficam cortados nela)
  const visiveis = () => sub.evaluate((s) => {
    const d = s.querySelector(':scope > .artes-dobra')?.getBoundingClientRect();
    return [...s.querySelectorAll('.prod-card.leve')].filter((c) => { const r = c.getBoundingClientRect(); return c.checkVisibility() && d && r.top < d.bottom - 1; }).length;
  });
  await sub.locator('.prod-dia-botao').click();
  await assentou(p);
  assert.equal(await sub.locator('.prod-dia-botao').getAttribute('aria-expanded'), 'false');
  assert.equal(await visiveis(), 0, 'o subgrupo recolhido esconde os cards');
  await sub.locator('.prod-dia-botao').click();
  await assentou(p);
  assert.equal(await sub.locator('.prod-dia-botao').getAttribute('aria-expanded'), 'true');
  assert.equal(await visiveis(), n, 'e mostra de novo');
  ok('o subgrupo do dia: um clique recolhe, outro mostra');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/* ---------- #521: a Dock (computador e celular deitado) e a faixa (celular em pé) ---------- */

/** #560: as letras à vista nas pílulas das praças da Dock (ou da faixa), na ordem. */
const letrasDasPracas = (p) => p.locator('.dock-pracas .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.querySelector('.dock-sigla')?.textContent.trim() ?? ''));
/** #560: a Configuração escolheu o ícone no filtro das Produções para os VTs e o Rio, e as letras para os Filmes (o /api/eu
    traz a escolha de cada praça, como o servidor manda): praças misturadas. */
async function comOIconeNoFiltro(ctx, p) {
  await ctx.route(
    (u) => u.pathname === '/api/eu',
    async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: (({ pracas, ...resto }) => ({ ...resto, pracas: pracas.map((x) => ({ ...x, noFiltro: ['VTS', 'RJ'].includes(x.sigla) ? 'icone' : 'letras' })) }))(await res.json()) });
    },
  );
  await p.reload();
  await pronto(p);
}

/** #560, claro e escuro, a 1440 e a 390 px: com o ícone escolhido na Configuração, cada praça do filtro mostra o ícone do
    selo, sem as letras à vista, com o nome e as letras no title e no aria-label; nada rola de lado. */
async function oIconeNoFiltro(m) {
  for (const tema of esquemasDaRodada()) {
    for (const [onde, contexto] of [['computador', COMPUTADOR], ['celular', CELULAR]]) {
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...contexto, colorScheme: tema });
      await pronto(p);
      if (onde === 'computador') await capturar(p, `filtro-com-letras-${onde}-${tema}`);
      else {
        assert.deepEqual(await letrasDasPracas(p), ['G5', '', 'VT', 'RJ', 'SP', 'IN'], 'a faixa de fábrica: as letras, e os Filmes no ícone');
        // a faixa rola de lado dentro dela: as praças ficam no fim
        await p.locator('.dock-faixa').evaluate((f) => (f.scrollLeft = f.scrollWidth));
        await capturar(p, `filtro-com-letras-${onde}-${tema}`);
      }
      await comOIconeNoFiltro(ctx, p);
      const pilulas = p.locator('.dock-pracas .cfg-filtro');
      assert.deepEqual(await letrasDasPracas(p), ['G5', 'FI', '', '', 'SP', 'IN'], 'misturadas: o ícone só nos VTs e no Rio');
      assert.equal(await pilulas.locator('svg').count(), 2, 'um ícone nas duas praças que escolheram o ícone');
      const vts = await pilulas.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? '').find((r) => r.startsWith('Praça VTs')));
      assert.match(vts, /^Praça VTs \(VT\)/, 'o nome e as letras no aria-label');
      const dica = await p.locator('.dock-pracas').evaluate((g) => [...g.querySelectorAll('[data-dica]')].map((e) => e.dataset.dica).find((d) => d.startsWith('Praça VTs')));
      assert.match(dica, /^Praça VTs \(VT\)/, 'e no title');
      const largura = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(largura <= 0, `${onde}: nada rola de lado (${largura})`);
      if (onde === 'celular') await p.locator('.dock-faixa').evaluate((f) => (f.scrollLeft = f.scrollWidth));
      await capturar(p, `filtro-com-icone-${onde}-${tema}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  ok('#560: o filtro das praças com as letras do selo (VT) ou, com a escolha da Configuração, o ícone, com o nome e as letras no title e no aria-label');
}
const dock = (p) => p.locator('aside.dock-das-producoes');
const rotulos = (p) => dock(p).locator('.dock-rotulo').evaluateAll((es) => es.map((e) => e.firstChild.textContent.trim()));

async function aDock(m) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: tema });
    await pronto(p);
    // aberta: o Layout e os Filtros, sem título, sem o seletor das colunas e sem o subgrupo (no menu ⋮ da coluna); o
    // recolher no fim da linha do LAYOUT
    assert.equal(await dock(p).getAttribute('data-forma'), 'aberta');
    assert.deepEqual(await rotulos(p), ['Layout', 'Filtros']);
    assert.equal(await dock(p).locator('[data-subgrupo]').count(), 0, 'sem o subgrupo');
    assert.equal(await dock(p).locator(':is(h1, h2, h3)').count(), 0, 'sem título');
    assert.equal(await dock(p).locator('.dock-colunas').count(), 0, 'sem o seletor das colunas');
    // o recolher não cobre nada: fica na linha do rótulo, acima do seletor, e a dica abre em cima
    const recolher = dock(p).getByRole('button', { name: 'Recolher a Dock' });
    const [caixaDoRecolher, layout] = await Promise.all([recolher.boundingBox(), dock(p).locator('.dock-visualizacao').boundingBox()]);
    assert.ok(caixaDoRecolher.y + caixaDoRecolher.height <= layout.y + 1, 'o recolher acima do seletor do LAYOUT');
    assert.equal(await recolher.getAttribute('data-dica-lado'), 'cima', 'a dica do recolher abre em cima');
    // o topo da Dock na altura do topo das colunas
    const [topoDaDock, topoDaColuna] = await Promise.all([dock(p).boundingBox(), p.locator('.quadro-coluna').first().boundingBox()]);
    assert.ok(Math.abs(topoDaDock.y - topoDaColuna.y) <= 1, `o topo da Dock (${topoDaDock.y}) com o das colunas (${topoDaColuna.y})`);
    // a contagem dos filtros fica na aberta; #560: cada praça com as letras do selo (VT, não o nome VTs; os Filmes, no ícone)
    assert.equal(await dock(p).locator('[aria-label="Filtrar as produções"] .cfg-filtro b').count(), 3, 'a contagem dos filtros na aberta');
    assert.deepEqual(await letrasDasPracas(p), ['G5', '', 'VT', 'RJ', 'SP', 'IN']);
    assert.equal(await dock(p).locator('.dock-pracas .cfg-filtro svg').count(), 1, 'de fábrica, só os Filmes no ícone');
    assert.equal(await dock(p).locator('.cfg-filtro', { has: p.locator('.dock-sigla', { hasText: /^VT$/ }) }).getAttribute('data-dica'), 'Praça VTs (VT)');
    if (tema === 'dark') {
      await capturar(p, 'dock-aberta-escuro');
      assert.deepEqual(erros, []);
      await ctx.close();
      continue;
    }
    await capturar(p, 'dock-aberta-claro');

    ok('a Dock aberta: o Layout e os Filtros (sem o seletor das colunas e sem o subgrupo), sem título, o topo com o das colunas');

    // as praças desligadas até não sobrar nada: o aviso no lugar do quadro; o desligar liga tudo de novo
    const ligada = dock(p).locator('.dock-pracas .cfg-filtro[aria-pressed="true"]');
    const n = await ligada.count();
    assert.ok(n > 1, 'com todas as praças no layout, todas ligadas');
    while (await ligada.count()) await ligada.first().click();
    const aviso = p.locator('.quadro-caixa .nada-no-filtro');
    await aviso.waitFor();
    assert.match(await aviso.innerText(), /^nenhum card nas praças ligadas/);
    await capturar(p, 'dock-nada-a-vista');
    await aviso.getByRole('button').click();
    await aviso.waitFor({ state: 'detached' });
    assert.equal(await ligada.count(), n, 'o desligar liga as praças de novo');
    ok('as praças da Dock: sem nada à vista, o aviso no lugar do quadro, com o desligar');

    // recolher: a largura desliza; recolhida, os mesmos separadores e os filtros sem a contagem; fica lembrada
    // o transitionrun anota a transição: ler a animação em curso depois do clique falhava com a máquina cheia, quando ela
    // já tinha terminado
    await dock(p).evaluate((d) => {
      d.transicoesVistas = [];
      d.addEventListener('transitionrun', (e) => e.target === d && d.transicoesVistas.push(e.propertyName));
    });
    await recolher.click();
    await p.waitForFunction(() => document.querySelector('aside.dock-das-producoes').getBoundingClientRect().width < 60);
    assert.ok((await dock(p).evaluate((d) => d.transicoesVistas)).includes('width'), 'a largura desliza');
    assert.equal(await dock(p).getAttribute('data-forma'), 'recolhida');
    assert.equal(await dock(p).locator('.dock-fio:not(.dock-fio-curto)').count(), 2, 'o fio depois do abrir e entre as duas seções');
    assert.equal(await dock(p).locator('[data-subgrupo]').count(), 0, 'recolhida, sem o subgrupo');
    assert.equal(await dock(p).locator('.seletor-com-icones-nome').count(), 0, 'só os ícones');
    const prio = dock(p).getByRole('button', { name: 'prioridades' });
    await prio.click();
    assert.equal(await prio.getAttribute('aria-pressed'), 'true');
    assert.equal(await dock(p).locator('.cfg-filtro b').count(), 0, 'recolhida, sem a contagem');
    await p.mouse.move(800, 600);
    await p.waitForTimeout(200);
    const [fundo, tinta] = await prio.evaluate((b) => [getComputedStyle(b).backgroundColor, getComputedStyle(document.body).color]);
    assert.equal(fundo, tinta, 'o filtro ligado é a pílula preta (a tinta)');
    await capturar(p, 'dock-recolhida');
    await prio.click();
    await p.reload();
    await pronto(p);
    assert.equal(await dock(p).getAttribute('data-forma'), 'recolhida', 'recolhida, fica lembrada');
    await dock(p).getByRole('button', { name: 'Abrir a Dock' }).click();
    await p.waitForFunction(() => document.querySelector('aside.dock-das-producoes').getBoundingClientRect().width > 240);
    ok('recolher e abrir a Dock: a largura desliza, os mesmos separadores, os filtros sem a contagem, lembrada');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, a Dock troca direto
  {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, reducedMotion: 'reduce' });
    await pronto(p);
    await dock(p).getByRole('button', { name: 'Recolher a Dock' }).click();
    assert.equal(await dock(p).evaluate((d) => d.getAnimations({ subtree: true }).filter((a) => Number(a.effect?.getTiming().duration) > 1).length), 0, 'nada anima');
    await dock(p).getByRole('button', { name: 'Abrir a Dock' }).click();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // o celular deitado: a Dock, começando recolhida
  {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    await pronto(p);
    assert.equal(await dock(p).getAttribute('data-forma'), 'recolhida');
    assert.equal(await dock(p).locator('[data-subgrupo]').count(), 0, 'sem o subgrupo');
    assert.equal(await p.locator('.dock-faixa').count(), 0);
    assert.equal(await dock(p).getByRole('button', { name: 'Abrir a Dock' }).count(), 0, 'sem o botão de abrir, que não faria nada');
    await capturar(p, 'celular-deitado');
    // sempre recolhida: nem a escolha "aberta" guardada abre, e a Dock não grava nada
    await ctx.addInitScript(() => localStorage.setItem('promeiro:producoes.dock', 'aberta'));
    await p.reload();
    await pronto(p);
    assert.equal(await dock(p).getAttribute('data-forma'), 'recolhida', 'a escolha guardada não abre a Dock no celular deitado');
    assert.equal(await dock(p).getByRole('button', { name: 'Abrir a Dock' }).count(), 0);
    await dock(p).getByRole('button', { name: 'prioridades' }).tap();
    await dock(p).getByRole('button', { name: 'prioridades' }).tap();
    assert.equal(await p.evaluate(() => localStorage.getItem('promeiro:producoes.dock')), 'aberta', 'a escolha guardada fica como estava');
    await capturar(p, 'celular-deitado-recolhida');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // o tablet continua como estava: começa recolhido e abre pelo botão
  {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });
    await pronto(p);
    assert.equal(await dock(p).getAttribute('data-forma'), 'recolhida');
    await dock(p).getByRole('button', { name: 'Abrir a Dock' }).tap();
    await p.waitForFunction(() => document.querySelector('aside.dock-das-producoes').getBoundingClientRect().width > 240);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  ok('o celular deitado: a Dock sempre recolhida, sem o botão de abrir e sem ler nem gravar a escolha; o tablet abre pelo botão');

  // o celular em pé: a faixa no topo do quadro, presa ao rolar, só com os ícones e sem números; um toque troca na hora
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: tema });
    await pronto(p);
    const faixa = p.locator('.dock-faixa');
    assert.equal(await dock(p).count(), 0, 'sem a Dock');
    assert.equal(await faixa.locator('[data-subgrupo]').count(), 0, 'a faixa sem o subgrupo');
    assert.equal(await faixa.locator('.seletor-com-icones-nome').count(), 0, 'só os ícones, também na escolhida');
    assert.equal(await faixa.locator('.cfg-filtro b').count(), 0, 'os filtros sem números');
    const alturas = await faixa.locator(':is([role="radio"], .cfg-filtro)').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    assert.ok(alturas.every((h) => h >= 43.99), `no tamanho do dedo (${alturas})`);
    assert.ok((await faixa.boundingBox()).y < (await p.locator('.quadro-caixa').boundingBox()).y, 'no topo do quadro');
    await capturar(p, `celular-faixa-${tema}`);
    // a forma do seletor padrão: a escolhida preenche a altura do trilho (menos o recuo), como nas outras telas, e as opções
    // de um seletor têm a mesma largura; os filtros quadrados na mesma altura e no mesmo raio
    const medidas = await faixa.locator('.seletor-com-icones').evaluateAll((gs) =>
      gs.map((g) => {
        const bs = [...g.querySelectorAll('[role="radio"]')].map((b) => b.getBoundingClientRect());
        const trilho = g.getBoundingClientRect();
        return { larguras: bs.map((r) => r.width), alturas: bs.map((r) => r.height), trilho: trilho.height };
      }));
    for (const m of medidas) {
      assert.ok(Math.max(...m.alturas) - Math.min(...m.alturas) < 1, `a escolhida com a altura das outras (${m.alturas})`);
      assert.ok(Math.max(...m.larguras) - Math.min(...m.larguras) < 1, `as opções com a mesma largura (${m.larguras})`);
      assert.ok(Math.abs(m.trilho - m.alturas[0] - 6) < 1, `a escolhida preenche o trilho (${m.trilho} / ${m.alturas[0]})`);
    }
    const forma = await faixa.locator(':is([role="radio"], .cfg-filtro.quadrado)').evaluateAll((bs) => bs.map((b) => [b.getBoundingClientRect().height, getComputedStyle(b).borderTopLeftRadius]));
    assert.ok(forma.every(([h, r]) => Math.abs(h - forma[0][0]) < 1 && r === forma[0][1]), `os botões com a mesma altura e o mesmo raio (${JSON.stringify(forma)})`);
    await p.evaluate(() => scrollTo(0, 700));
    await p.waitForFunction(() => Math.abs(document.querySelector('.dock-faixa-caixa').getBoundingClientRect().top) <= 1);
    // presa rolada, a faixa encosta no topo e nenhum card aparece entre o topo e ela
    const entre = await p.evaluate(() => {
      const topo = document.querySelector('.dock-faixa-caixa').getBoundingClientRect().top;
      const cards = [...document.querySelectorAll('.prod-card')].map((c) => c.getBoundingClientRect());
      // (o card que passa por baixo da faixa, cortado pela borda da tela, não aparece: conta só o pedaço à vista acima dela)
      return { topo, aparecem: cards.filter((r) => r.height > 0 && Math.min(r.bottom, topo) - Math.max(r.top, 0) > 1).length };
    });
    assert.ok(entre.topo <= 1, `a faixa encosta no topo (${entre.topo})`);
    assert.equal(entre.aparecem, 0, 'nenhum card entre o topo e a faixa');
    if (tema === 'light') {
      // um toque troca na hora, sem balão
      await faixa.getByRole('radio', { name: 'Lista' }).tap();
      await p.locator('.quadro-caixa[data-linhas]').waitFor();
      assert.equal(await faixa.getByRole('radio', { name: 'Lista' }).getAttribute('aria-checked'), 'true');
      assert.equal(await p.locator('.dica-lugar').count(), 0, 'sem balão');
      await faixa.getByRole('radio', { name: 'Kanban' }).tap();
      await p.locator('.quadro-caixa:not([data-linhas])').waitFor();
      // os filtros ligam e desligam com um toque
      const prio = faixa.getByRole('button', { name: 'prioridades' });
      await prio.tap();
      assert.equal(await prio.getAttribute('aria-pressed'), 'true');
      await prio.tap();
      assert.equal(await prio.getAttribute('aria-pressed'), 'false');
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  ok('o celular em pé: a faixa no topo do quadro, presa ao rolar, só os ícones, sem números; o toque troca na hora');
}

/* ---------- o subgrupo no menu ⋮ de cada coluna (pedido do usuário, 12/12/2026) ---------- */
const menuAberto = (p) => p.locator('.quadro-menu-da-coluna');
const subgrupoDoMenu = (p) => menuAberto(p).locator('.quadro-menu-subgrupo');
const pilulaDoSubgrupo = (p) => subgrupoDoMenu(p).locator('.escolha-no-balao');
const listaDoSubgrupo = (p) => p.locator('.escolha-no-balao-lista');
/** A `EscolhaNoBalao` não reabre no clique que vem logo depois de fechar (o clique que fecha não pode reabrir). */
const fechouOBalao = async (p) => {
  await listaDoSubgrupo(p).waitFor({ state: 'detached' });
  // o tempo é o assunto: a EscolhaNoBalao ignora o clique na pílula por 250 ms depois de fechar (BalaoDeEscolha.tsx)
  await p.waitForTimeout(300);
};
const escolherOSubgrupo = async (p, id) => {
  await pilulaDoSubgrupo(p).click();
  await listaDoSubgrupo(p).locator(`li button[data-valor="${id}"]`).click();
  await fechouOBalao(p);
};
/** Abre o balão do subgrupo, lê as opções e fecha (o menu ⋮ continua aberto). */
const opcoesDoSubgrupo = async (p) => {
  await pilulaDoSubgrupo(p).click();
  const opcoes = await listaDoSubgrupo(p).locator('li button').evaluateAll((bs) => bs.map((b) => ({ id: b.dataset.valor, escolhida: b.getAttribute('aria-current') === 'true', nome: b.querySelector('.n').textContent, icone: !!b.querySelector('svg') })));
  await p.keyboard.press('Escape');
  await fechouOBalao(p);
  return opcoes;
};
const subgrupoDe = (l) => l.getAttribute('data-subgrupo');
/** #607: o filtro de praças da Dock fica guardado por pessoa: a praça desligada continua desligada depois de recarregar. */
async function oFiltroDasPracasFicaGuardado(m) {
  const { ctx, p, erros } = await abrir(m.navegador, m.url, COMPUTADOR);
  await pronto(p);
  const pilulas = () => dock(p).locator('.dock-pracas .cfg-filtro');
  const ligadas = () => dock(p).locator('.dock-pracas .cfg-filtro[aria-pressed="true"]');
  const n = await pilulas().count();
  assert.ok(n > 2, 'com todas as praças no layout');
  assert.equal(await ligadas().count(), n, 'de início, todas ligadas');
  const letras = await letrasDasPracas(p);
  await pilulas().nth(1).click();
  assert.equal(await pilulas().nth(1).getAttribute('aria-pressed'), 'false', 'a praça desligada');
  await p.reload();
  await pronto(p);
  assert.equal(await pilulas().nth(1).getAttribute('aria-pressed'), 'false', 'a praça continua desligada depois de recarregar');
  assert.equal(await ligadas().count(), n - 1, 'só ela desligada');
  assert.deepEqual(await letrasDasPracas(p), letras, 'as outras praças como estavam');
  await pilulas().nth(1).click();
  await p.reload();
  await pronto(p);
  assert.equal(await ligadas().count(), n, 'ligada de novo, fica ligada depois de recarregar');
  assert.deepEqual(erros, []);
  await ctx.close();
  ok('a praça desligada no filtro da Dock fica guardada por pessoa e volta ao recarregar');
}

const abrirOMenu = async (p, l, nome) => {
  await l.getByRole('button', { name: `Opções de ${nome}` }).click();
  await subgrupoDoMenu(p).waitFor();
};
const fecharOMenu = async (p) => {
  await p.keyboard.press('Escape');
  await menuAberto(p).waitFor({ state: 'detached' });
  await assentou(p);
};
/** Conta, a cada quadro desde agora, os cards que deslizam ou abrem e fecham vaga (as animações que duram). */
const contarAnimacoes = (p) =>
  p.evaluate(() => {
    const visto = { n: 0, ligado: true };
    window.__animou = visto;
    const olhar = () => {
      if (!visto.ligado) return;
      const quantas = [...document.querySelectorAll('.quadro-grade .quadro-lugar, .quadro-grade .vaga-y')].reduce((n, el) => n + el.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 50).length, 0);
      visto.n = Math.max(visto.n, quantas);
      requestAnimationFrame(olhar);
    };
    olhar();
  });
const animacoesContadas = (p) => p.evaluate(() => ((window.__animou.ligado = false), window.__animou.n));

/** O subgrupo e a ordem pela data: cada um só na largura do que tem (sem vão esticado), a pílula na altura das opções da
    ordem, e essas na mesma altura e no mesmo recuo; `lado` confere se estão na mesma linha (computador) ou se quebraram em duas, sem vazar do menu. */
const osDoisSeletores = (p) =>
  menuAberto(p).evaluate(async (menu) => {
    await Promise.all(menu.getAnimations({ subtree: true }).map((a) => a.finished));
    const medir = (el) => {
      const bs = [...el.querySelectorAll('button')];
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      const ocupado = bs.reduce((t, b) => t + b.getBoundingClientRect().width, 0) + (bs.length - 1) * (parseFloat(st.columnGap) || 0);
      const formas = [...new Set(bs.map((b) => { const c = getComputedStyle(b); return `${b.getBoundingClientRect().height} ${c.paddingLeft} ${c.paddingRight}`; }))];
      return { sobra: Math.round(r.width - ocupado), formas: formas.length, alturas: bs.map((b) => b.getBoundingClientRect().height), r };
    };
    const a = medir(menu.querySelector('.quadro-menu-subgrupo'));
    const b = medir(menu.querySelector('.quadro-ordenar'));
    const m = menu.getBoundingClientRect();
    const pares = [...menu.querySelectorAll('.quadro-menu-par')].map((e) => e.getBoundingClientRect());
    return {
      sobraSubgrupo: a.sobra, sobraOrdem: b.sobra, formasOrdem: b.formas, mesmaAltura: a.alturas[0] === b.alturas[0],
      menu: Math.round(m.width), janela: innerWidth, pares: pares.map((r) => Math.round(r.width)),
      mesmaLinha: Math.abs(a.r.top - b.r.top) < 2,
      vaza: pares.some((r) => r.left < m.left - 1 || r.right > m.right + 1) || menu.scrollWidth > menu.clientWidth + 1,
      corCerta: getComputedStyle(menu.querySelector('.quadro-ordenar [aria-checked="true"]')).backgroundColor !== 'rgba(0, 0, 0, 0)',
    };
  });

async function oSubgrupoNoMenu(m) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: tema });
    await pronto(p);
    const entrada = coluna(p, 'promeiro:pracas/entrada');
    const produzindo = coluna(p, 'promeiro:pracas/produzindo');
    await capturar(p, `subgrupo-dock-1440-${tema}`);

    // o menu: o subgrupo na pílula, com o balão das opções (sem a Etapa: o automático ligado); a escolhida marcada
    await abrirOMenu(p, entrada, 'Entrada');
    if ((await subgrupoDe(entrada)) !== 'dia') await escolherOSubgrupo(p, 'dia');
    const opcoes = await opcoesDoSubgrupo(p);
    assert.deepEqual(opcoes.map((o) => o.id), ['nenhum', 'dia', 'status', 'atracao'], 'sem a Etapa com o automático ligado');
    assert.ok(opcoes.every((o) => o.icone && o.nome), 'todas com o ícone e o nome');
    assert.deepEqual(opcoes.filter((o) => o.escolhida).map((o) => o.id), ['dia']);
    assert.equal((await pilulaDoSubgrupo(p).innerText()).trim(), 'Dia', 'a pílula diz o escolhido');
    await capturar(p, `subgrupo-menu-1440-${tema}`);
    const dois = await osDoisSeletores(p);
    assert.ok(dois.mesmaLinha, 'o subgrupo e a ordem pela data na mesma linha a 1440');
    assert.ok(dois.sobraSubgrupo <= 1 && dois.sobraOrdem <= 1, `cada um só na largura do que tem (${dois.sobraSubgrupo}px, ${dois.sobraOrdem}px)`);
    assert.ok(dois.mesmaAltura, 'a pílula na altura das opções da ordem');
    assert.equal(dois.formasOrdem, 1, 'as opções da ordem do mesmo tamanho');
    assert.ok(!dois.vaza && dois.corCerta, 'nada vaza e a escolhida leva o fundo tingido');
    ok('o subgrupo e a ordem pela data lado a lado, cada um só na largura do que tem');
    if (tema === 'dark') {
      await fecharOMenu(p);
      // a coluna com a Etapa e com o Dia, no escuro
      await abrirOMenu(p, entrada, 'Entrada');
      await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
      await colunasNoConjunto(p, 'promeiro:pracas', 1);
      await escolherOSubgrupo(p, 'etapa');
      await fecharOMenu(p);
      await capturar(p, `subgrupo-coluna-etapa-1440-${tema}`);
      await abrirOMenu(p, entrada, 'Praças');
      await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
      await fecharOMenu(p);
      await colunasNoConjunto(p, 'promeiro:pracas', 3);
      await capturar(p, `subgrupo-coluna-dia-1440-${tema}`);
      assert.deepEqual(erros, []);
      await ctx.close();
      continue;
    }

    // a seta do crescente: escolhida a ordem crescente, o menu reabre com ela já virada para cima, sem esperar a animação
    await menuAberto(p).locator('.quadro-ordenar [data-sentido="cresc"]').click();
    await menuAberto(p).waitFor({ state: 'detached' });
    await assentou(p);
    const seta = await p.evaluate(
      () =>
        new Promise((pronta) => {
          document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entrada"] .quadro-coluna-menu').click();
          // o primeiro quadro desenhado depois do clique
          requestAnimationFrame(() => {
            const svg = document.querySelector('.quadro-menu-da-coluna .quadro-ordenar [data-sentido="cresc"] svg');
            const caixa = svg.closest('.quadro-ordenar-sobe');
            pronta({ caixa: caixa && getComputedStyle(caixa).transform, svg: getComputedStyle(svg).transform, anima: svg.getAnimations().length, escolhida: svg.closest('[role="radio"]').getAttribute('aria-checked') });
          });
        }),
    );
    assert.equal(seta.escolhida, 'true', 'o crescente escolhido');
    assert.match(seta.caixa ?? '', /^matrix\(-1, [-0-9.e]+, [-0-9.e]+, -1, 0, 0\)$/, `a caixa da seta virada (${seta.caixa})`);
    assert.equal(seta.svg, 'none', `o ícone sem transform próprio no primeiro quadro (${seta.svg})`);
    assert.equal(seta.anima, 0, 'o ícone que nasce escolhido não dá o pulinho');
    await menuAberto(p).locator('.quadro-ordenar [data-sentido="decresc"]').click();
    await menuAberto(p).waitFor({ state: 'detached' });
    await assentou(p);
    ok('ao abrir o menu, a seta do crescente já nasce virada, sem o pulinho');

    // trocar o subgrupo da Entrada para o Status: a Produzindo fica no Dia; os cards deslizam para o lugar novo
    await abrirOMenu(p, entrada, 'Entrada');
    if ((await subgrupoDe(produzindo)) !== 'dia') throw new Error(`a Produzindo começa no Dia: ${await subgrupoDe(produzindo)}`);
    await contarAnimacoes(p);
    await escolherOSubgrupo(p, 'status');
    await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entrada"]')?.dataset.subgrupo === 'status');
    await assentou(p);
    assert.ok((await animacoesContadas(p)) > 0, 'a troca anima (as vagas e o deslize)');
    assert.deepEqual((await opcoesDoSubgrupo(p)).filter((o) => o.escolhida).map((o) => o.id), ['status']);
    await fecharOMenu(p);
    assert.equal(await subgrupoDe(produzindo), 'dia', 'a outra coluna fica como estava');
    assert.ok((await entrada.locator('.quadro-subgrupo').evaluateAll((ss) => ss.map((s) => s.dataset.sub))).every((id) => id.startsWith('status:')), 'a Entrada pelo status');
    await p.reload();
    await pronto(p);
    assert.equal(await subgrupoDe(coluna(p, 'promeiro:pracas/entrada')), 'status', 'guardado por coluna');
    assert.equal(await subgrupoDe(coluna(p, 'promeiro:pracas/produzindo')), 'dia');
    ok('o subgrupo no menu ⋮: a pílula com as opções no balão; a troca vale só para a coluna, anima e fica guardada');

    // a Etapa: aparece com o automático desligado, agrupa os cards pela etapa e some ao ligar, de volta ao padrão (o Dia)
    await abrirOMenu(p, coluna(p, 'promeiro:pracas/entrada'), 'Entrada');
    await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
    await colunasNoConjunto(p, 'promeiro:pracas', 1);
    assert.deepEqual((await opcoesDoSubgrupo(p)).map((o) => o.id), ['nenhum', 'dia', 'status', 'etapa', 'atracao'], 'a Etapa com o automático desligado');
    await escolherOSubgrupo(p, 'etapa');
    const pracas = coluna(p, 'promeiro:pracas/entrada');
    await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entrada"]')?.dataset.subgrupo === 'etapa');
    await fecharOMenu(p);
    const etapas = await pracas.locator('.quadro-subgrupo').evaluateAll((ss) => ss.filter((s) => !s.closest('.saindo')).map((s) => s.dataset.sub));
    assert.ok(etapas.length > 1 && etapas.every((id) => id.startsWith('etapa:')), `os subgrupos da etapa: ${etapas}`);
    assert.deepEqual(etapas, ['etapa:entrada', 'etapa:produzindo', 'etapa:entregue'].filter((id) => etapas.includes(id)), 'na ordem das etapas');
    await capturar(p, `subgrupo-coluna-etapa-1440-${tema}`);
    await abrirOMenu(p, pracas, 'Praças');
    await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
    await colunasNoConjunto(p, 'promeiro:pracas', 3);
    assert.deepEqual((await opcoesDoSubgrupo(p)).map((o) => o.id), ['nenhum', 'dia', 'status', 'atracao'], 'ligado, a Etapa some');
    await fecharOMenu(p);
    await colunasNoConjunto(p, 'promeiro:pracas', 3);
    assert.equal(await subgrupoDe(coluna(p, 'promeiro:pracas/entrada')), 'dia', 'a coluna da Etapa volta ao subgrupo padrão');
    await capturar(p, `subgrupo-coluna-dia-1440-${tema}`);
    ok('a Etapa: só com o automático desligado, agrupa pela etapa; ligado, some e a coluna volta ao Dia');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // a 390 px: a faixa sem o subgrupo, o menu com ele, sem rolar de lado
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: tema });
    await pronto(p);
    const entrada = coluna(p, 'promeiro:pracas/entrada');
    assert.equal(await p.locator('.dock-faixa [data-subgrupo]').count(), 0, 'a faixa sem o subgrupo');
    await semRolagemDeLado(p, 'o quadro a 390 px');
    await capturar(p, `subgrupo-dock-390-${tema}`);
    await entrada.getByRole('button', { name: 'Opções de Entrada' }).tap();
    await subgrupoDoMenu(p).waitFor();
    assert.deepEqual((await opcoesDoSubgrupo(p)).map((o) => o.id), ['nenhum', 'dia', 'status', 'atracao']);
    const caixa = await menuAberto(p).boundingBox();
    assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= 390 + 1, `o menu cabe na tela (${caixa.x}, ${caixa.width})`);
    await semRolagemDeLado(p, 'o menu aberto a 390 px');
    const dois = await osDoisSeletores(p);
    assert.ok(!dois.vaza, 'a 390 px nada vaza do menu');
    assert.ok(dois.sobraSubgrupo <= 1 && dois.sobraOrdem <= 1, 'a 390 px também só na largura das opções');
    await capturar(p, `subgrupo-menu-390-${tema}`);
    // com o menu mais estreito que os dois lado a lado (o aparelho de 320 px), quebram em duas linhas, sem vazar nem cortar
    await menuAberto(p).evaluate((e) => { e.style.width = '250px'; });
    await assentou(p);
    const estreito = await osDoisSeletores(p);
    assert.ok(!estreito.mesmaLinha && !estreito.vaza, `no menu estreito os dois quebram em duas linhas, sem vazar (${JSON.stringify(estreito)})`);
    assert.ok(estreito.sobraSubgrupo <= 1 && estreito.sobraOrdem <= 1, 'no menu estreito cada um só na largura das opções');
    await capturar(p, `subgrupo-menu-estreito-${tema}`);
    await menuAberto(p).evaluate((e) => { e.style.width = ''; });
    await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).tap();
    await colunasNoConjunto(p, 'promeiro:pracas', 1);
    await pilulaDoSubgrupo(p).tap();
    await listaDoSubgrupo(p).locator('li button[data-valor="etapa"]').tap();
    await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entrada"]')?.dataset.subgrupo === 'etapa');
    await fecharOMenu(p);
    await semRolagemDeLado(p, 'a coluna pela etapa a 390 px');
    await capturar(p, `subgrupo-coluna-etapa-390-${tema}`);
    await entrada.getByRole('button', { name: 'Opções de Praças' }).tap();
    await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).tap();
    await fecharOMenu(p);
    await colunasNoConjunto(p, 'promeiro:pracas', 3);
    assert.equal(await subgrupoDe(entrada), 'dia');
    await semRolagemDeLado(p, 'a coluna pelo dia a 390 px');
    await capturar(p, `subgrupo-coluna-dia-390-${tema}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  ok('a 390 px: a faixa sem o subgrupo; o menu com ele, a Etapa e a volta ao Dia, sem rolar de lado');
}

/** O subgrupo da atração (pedido do usuário, 23/12/2026): os grupos de A a Z sem contar acento nem caixa, o "Sem
    atração" no fim, o sentido da data sem virar os grupos, a escolha guardada. As atrações são fictícias. */
async function oSubgrupoDaAtracao(m) {
  const antes = m.db.prepare("SELECT id, atracao, etapa FROM producoes WHERE claquete LIKE 'Show da Noite%' OR claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Novela Sinfonia%'").all();
  const atracao = m.db.prepare('UPDATE producoes SET atracao = ? WHERE claquete LIKE ?');
  atracao.run('Show da Noite', 'Show da Noite%');
  atracao.run('Águas da Praça', 'Festa na Praça%');
  atracao.run('   ', 'Cozinha de Vó%');
  // a mesma atração escrita de outro jeito: um grupo só
  atracao.run('SHOW DA NOITE ', 'Novela Sinfonia%');
  // todas na Entrada, mesmo que outra parte tenha mudado a etapa de alguma
  for (const a of antes) m.db.prepare("UPDATE producoes SET etapa = 'entrada' WHERE id = ?").run(a.id);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  try {
    await pronto(p);
    const entrada = coluna(p, 'promeiro:pracas/entrada');
    const grupos = () => entrada.locator('.quadro-subgrupo').evaluateAll((ss) => ss.filter((s) => !s.closest('.saindo')).map((s) => s.dataset.sub));
    const esperado = ['atracao:AGUAS DA PRACA', 'atracao:SHOW DA NOITE', 'atracao:'];
    await abrirOMenu(p, entrada, 'Entrada');
    await escolherOSubgrupo(p, 'atracao');
    await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entrada"]')?.dataset.subgrupo === 'atracao');
    await assentou(p);
    assert.deepEqual(await grupos(), esperado, 'de A a Z, o mesmo nome num grupo só, o sem atração no fim');
    assert.equal((await pilulaDoSubgrupo(p).innerText()).trim(), 'Atração');
    assert.equal(await pilulaDoSubgrupo(p).getAttribute('aria-label'), 'Subgrupo de Entrada: Atração', 'o leitor de tela ouve a escolhida');
    await menuAberto(p).locator('.quadro-ordenar [data-sentido="cresc"]').click();
    await menuAberto(p).waitFor({ state: 'detached' });
    await assentou(p);
    assert.deepEqual(await grupos(), esperado, 'o sentido da data não vira os grupos');
    await p.reload();
    await pronto(p);
    assert.deepEqual(await grupos(), esperado, 'a escolha guardada');
    // pelo título: o card da Novela tem a atração "Show da Noite" no texto
    const atracaoNoCard = (nome) => entrada.locator('.prod-card.leve', { has: p.locator('.prod-leve-titulo', { hasText: nome }) }).locator('.prod-leve-atracao').allInnerTexts();
    assert.deepEqual(await atracaoNoCard('Festa na Praça'), ['Águas da Praça'], 'a atração que a claquete não diz segue à vista');
    assert.deepEqual(await atracaoNoCard('Show da Noite'), [], 'a que ela diz não se repete');
    await capturar(p, 'subgrupo-coluna-atracao-1440-light');
    assert.deepEqual(erros, []);
  } finally {
    // o subgrupo e a ordem de fábrica, para as outras partes
    await p.evaluate(() => fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.quadro': { subgrupo: 'dia', subgrupos: {}, ordem: {}, semSeparar: [] }, 'producoes.ordemDosCards': {} }) }));
    await ctx.close();
    for (const a of antes) m.db.prepare('UPDATE producoes SET atracao = ?, etapa = ? WHERE id = ?').run(a.atracao, a.etapa, a.id);
  }
  ok('o subgrupo da atração: de A a Z, o "Sem atração" no fim, guardado');
}

/** #645: a Produzindo vai da data mais antiga para a mais nova; os dias de mais de uma semana, nos "dias anteriores". */
async function aProduzindoPelaData(m) {
  const NOMES = { 'Show da Noite%': -12, 'Festa na Praça%': -9, 'Cozinha de Vó%': -1, 'Novela Sinfonia%': 2 };
  const doBanco = (nome) => m.db.prepare('SELECT id, etapa, prazo_em FROM producoes WHERE claquete LIKE ?').all(nome);
  const antes = Object.keys(NOMES).flatMap(doBanco);
  const diaEm = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  for (const [nome, n] of Object.entries(NOMES)) for (const { id } of doBanco(nome)) m.db.prepare("UPDATE producoes SET etapa = 'produzindo', prazo_em = ? WHERE id = ?").run(`${diaEm(n)}T18:00:00-03:00`, id);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  try {
    await pronto(p);
    const produzindo = coluna(p, 'promeiro:pracas/produzindo');
    const grupos = () => produzindo.locator('.quadro-subgrupo').evaluateAll((ss) => ss.filter((s) => !s.closest('.saindo') && !s.parentElement.closest('.quadro-subgrupo')).map((s) => s.dataset.sub));
    const anteriores = produzindo.locator('.quadro-subgrupo[data-sub="anteriores"]');
    const conferir = async (onde) => {
      const dias = await grupos();
      const comData = dias.filter((d) => d !== 'anteriores' && d !== 'sem-data');
      assert.equal(dias[0], 'anteriores', `${onde}: os dias anteriores na frente (${dias})`);
      assert.deepEqual(comData, [...comData].sort(), `${onde}: da data mais antiga para a mais nova`);
      assert.ok(comData.includes(diaEm(-1)) && comData[0] >= diaEm(-7), `${onde}: ontem fora dos anteriores (${comData})`);
      assert.ok((await anteriores.locator(':scope > .prod-dia[data-recolhido]').count()) === 1, `${onde}: os anteriores começam recolhidos`);
    };
    await conferir('Kanban');
    await capturar(p, 'produzindo-pela-data-1440-light');
    await anteriores.locator(':scope > .prod-dia button').first().click();
    await assentou(p);
    assert.deepEqual(await anteriores.locator('.quadro-subgrupo').evaluateAll((ss) => ss.map((s) => s.dataset.sub)), [diaEm(-12), diaEm(-9)], 'os dias dentro dos anteriores');
    assert.ok(await anteriores.locator('.prod-card', { hasText: 'Show da Noite' }).first().isVisible(), 'aberta, os cards à vista');
    await capturar(p, 'produzindo-pela-data-aberta-1440-light');
    await abrirOMenu(p, produzindo, 'Produzindo');
    const escolhida = menuAberto(p).locator('.quadro-ordenar [aria-checked="true"]');
    assert.match(`${await escolhida.getAttribute('title')} ${await escolhida.getAttribute('aria-label')} ${await escolhida.innerText()}`, /Crescente/, 'a ordem de início é a crescente');
    await fecharOMenu(p);
    // na Lista, o mesmo; os anteriores que a pessoa abriu voltam recolhidos na próxima visita
    await p.getByRole('radio', { name: 'Lista' }).click();
    await assentou(p);
    await p.reload();
    await pronto(p);
    await conferir('Lista');
    await p.getByRole('radio', { name: 'Kanban' }).click();
    await assentou(p);
    // a busca mostra o que achou, também no que a pessoa fechou à mão; limpa, volta fechado
    const fechado = async () => (await anteriores.locator(':scope > .prod-dia[data-recolhido]').count()) === 1;
    const cabeca = anteriores.locator(':scope > .prod-dia button').first();
    await cabeca.click();
    await cabeca.click();
    await assentou(p);
    assert.ok(await fechado(), 'os dias anteriores fechados à mão');
    await p.locator('.lupa-do-topo .busca.lupa').click();
    await p.locator('.lupa-do-topo .busca input').fill('Show da Noite');
    await p.waitForFunction(() => document.querySelectorAll('.quadro-coluna .prod-card.leve').length === 1);
    await assentou(p);
    assert.ok(await cardEm(anteriores, 'Show da Noite').first().isVisible(), 'na busca, o achado à vista');
    await capturar(p, 'produzindo-na-busca-1440-light');
    await p.locator('.lupa-do-topo .busca input').fill('');
    await p.waitForFunction(() => document.querySelectorAll('.quadro-coluna .prod-card.leve').length > 1);
    await assentou(p);
    assert.ok(await fechado(), 'limpa a busca, os dias anteriores como a pessoa deixou');
    // o card largado na Produzindo com o prazo antigo cai nos dias anteriores: eles abrem para a vaga e ficam abertos
    m.db.prepare("UPDATE producoes SET etapa = 'entrada' WHERE claquete LIKE 'Festa na Praça%'").run();
    await p.reload();
    await pronto(p);
    assert.ok(await fechado(), 'antes do arrasto, os dias anteriores recolhidos');
    await arrastar(p, cardEm(coluna(p, 'promeiro:pracas/entrada'), 'Festa na Praça').first(), meioDe(produzindo));
    await p.waitForTimeout(600);
    const caiu = cardEm(anteriores, 'Festa na Praça').first();
    assert.ok(!(await fechado()) && (await caiu.isVisible()), 'largado, os dias anteriores ficam abertos, com o card à vista');
    await capturar(p, 'produzindo-largado-nos-anteriores-1440-light');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
    for (const a of antes) m.db.prepare('UPDATE producoes SET etapa = ?, prazo_em = ? WHERE id = ?').run(a.etapa, a.prazo_em, a.id);
  }
  ok('a Produzindo da data mais antiga para a mais nova, com os "dias anteriores" recolhidos, no Kanban e na Lista; abertos na busca e depois de receber o card largado');
}

/** #522: o card do filme: "Título (ano)", o pôster ao lado e, sem imagem, a capa reserva. Os filmes e o cadastro são fictícios. */
async function oCardDoFilme(m) {
  const agoraIso = new Date().toISOString();
  const ctxPoster = await m.navegador.newContext({ viewport: { width: 400, height: 500 } });
  const pp = await ctxPoster.newPage();
  await pp.setContent('<div id="poster" style="width:260px;height:380px;display:grid;place-items:end center;padding-bottom:40px;box-sizing:border-box;background:linear-gradient(160deg,#f4b740,#d9480f 55%,#3b1d5a);font:800 34px/1 system-ui,sans-serif;color:#fff;text-align:center">O GRANDE<br>FICTÍCIO</div>');
  const dados = await pp.locator('#poster').screenshot();
  await ctxPoster.close();
  // o pôster do Filme da Tarde (guardado no PROMeiro); o Filme Sem Capa, ligado a outro filme do cadastro, não tem imagem
  m.db.prepare("INSERT OR REPLACE INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES ('poster-522', 'poster', 'recFilmeE2e', 'recFilmeE2e.png', 'image/png', ?, 'previa', ?, ?)").run(dados, agoraIso, agoraIso);
  const base = m.db.prepare("SELECT praca FROM producoes WHERE id = (SELECT id FROM producoes WHERE filme_id = 'recFilmeE2e' LIMIT 1)").get();
  m.db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, atracao, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('f522-sem-capa', 'Filme Sem Capa 20/12', base.praca, 'entrada', '[]', '[]', null, 'recFilmeSemCapa', 'Filme Sem Capa', null, agoraIso, agoraIso);
  m.db.prepare('UPDATE producoes SET card_de_filme = 1 WHERE id = ?').run('f522-sem-capa');
  const cadastro = [{ id: 'recFilmeE2e', titulo: 'Filme da Tarde', ano: 2001 }, { id: 'recFilmeSemCapa', titulo: 'Filme Sem Capa', ano: null }];
  try {
    for (const tema of esquemasDaRodada()) {
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: tema });
      await ctx.route((u) => u.pathname === '/api/filmes/cadastro', (r) => r.fulfill({ json: cadastro }));
      await p.reload();
      await pronto(p);
      const filmes = coluna(p, 'promeiro:filmes/entrada');
      const comImagem = cardEm(filmes, 'Filme da Tarde');
      const semImagem = cardEm(filmes, 'Filme Sem Capa');
      await comImagem.locator('.prod-leve-titulo', { hasText: 'Filme da Tarde (2001)' }).waitFor();
      assert.equal(await semImagem.locator('.prod-leve-titulo').innerText(), 'Filme Sem Capa', 'sem o ano no cadastro, só o título');
      await p.waitForFunction(() => [...document.querySelectorAll('.prod-card.leve img.prod-poster')].every((i) => i.complete));
      for (const [nome, card] of [['com a imagem', comImagem], ['sem a imagem', semImagem]]) {
        const geo = await card.evaluate((e) => {
          const poster = e.querySelector('.prod-poster');
          const titulo = e.querySelector('.prod-claquete-texto');
          const a = poster.getBoundingClientRect();
          const t = titulo.getBoundingClientRect();
          const c = e.getBoundingClientRect();
          return { w: a.width, h: a.height, noTitulo: a.right <= t.left + 0.5, dentro: a.left >= c.left && a.right <= c.right, img: poster.tagName === 'IMG' ? poster.naturalWidth : 0, svg: poster.querySelectorAll('svg').length, pegar: e.querySelectorAll('.prod-pegar').length };
        });
        assert.ok(geo.w >= 40 && geo.h >= 60, `${nome}: o pôster pequeno (${geo.w}x${geo.h})`);
        assert.ok(geo.noTitulo && geo.dentro, `${nome}: o pôster ao lado do título, dentro do card`);
        assert.equal(geo.pegar, 1, `${nome}: o "+" como em qualquer card`);
        if (nome === 'com a imagem') assert.ok(geo.img > 0, 'a imagem do pôster carregou');
        else assert.equal(geo.svg, 1, 'a capa reserva com o ícone do filme, no lugar do quadrado vazio');
      }
      assert.equal(await comImagem.locator('.prod-poster.reserva').count(), 0, 'com a imagem, sem a capa reserva');
      assert.equal(await semImagem.locator('img.prod-poster').count(), 0, 'sem a imagem, sem a imagem quebrada');
      await capturar(p, `filme-no-card-${tema}`);
      if (tema === 'light') {
        // o card que não é do filme não ganha o pôster nem a capa reserva
        assert.equal(await cardEm(coluna(p, 'promeiro:pracas/entrada'), 'Show da Noite').locator('.prod-poster').count(), 0);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // a Lista no celular em pé: a linha leva o pôster pequeno, ou nenhum
    const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' });
    await ctx.route((u) => u.pathname === '/api/filmes/cadastro', (r) => r.fulfill({ json: cadastro }));
    await p.reload();
    await pronto(p);
    await p.getByRole('radio', { name: 'Lista' }).tap();
    await assentou(p);
    const linha = p.locator('.prod-card.leve[data-densidade="linha"]', { hasText: 'Filme da Tarde' });
    await linha.locator('img.prod-poster').waitFor();
    assert.ok((await linha.locator('img.prod-poster').boundingBox()).height <= 44, 'o pôster pequeno na linha');
    assert.equal(await p.locator('.prod-card.leve[data-densidade="linha"]', { hasText: 'Filme Sem Capa' }).locator('.prod-poster').count(), 0, 'sem imagem, nenhum pôster na linha');
    await capturar(p, 'filme-na-lista-celular');
    await p.getByRole('radio', { name: 'Kanban' }).tap();
    assert.deepEqual(erros, []);
    await ctx.close();
  } finally {
    m.db.prepare("DELETE FROM producoes WHERE id = 'f522-sem-capa'").run();
    m.db.prepare("DELETE FROM anexos WHERE id = 'poster-522'").run();
  }
  ok('o card do filme: "Título (ano)", o pôster ao lado, a capa reserva sem imagem; na Lista do celular, pequeno ou nenhum');
}

/** O contraste entre a cor (que pode ter transparência) sobre o fundo do card e o próprio fundo. */
const contrasteNoCard = (el) => {
  const card = el.closest('.prod-card');
  const ler = (cor) => {
    const n = cor.match(/[\d.]+/g).map(Number);
    if (cor.startsWith('color(')) return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n[3] ?? 1 };
    return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
  };
  const fundo = ler(getComputedStyle(card).backgroundColor);
  const cor = ler(getComputedStyle(el).backgroundColor);
  const junto = ['r', 'g', 'b'].map((k) => cor[k] * cor.a + fundo[k] * (1 - cor.a));
  const lum = (rgb) => rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [lum(junto), lum([fundo.r, fundo.g, fundo.b])].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

/** O card leve de perto, com a resposta da API ajustada (dados fictícios): a Festa ganha a letra B e oito artes; a
    Cozinha de Vó vira o card de uma sessão de filme, ligado ao filme pelo anexo (sem a etiqueta dos filmes). */
async function oCardLeveDePerto(m) {
  const ARTES = ['Chamada da estreia', 'Vinheta de abertura', 'Cartela do patrocínio', 'Assinatura curta', 'Selo da temporada', 'Cartão do intervalo', 'Abertura longa', 'Encerramento'];
  // #541: os designers de algumas artes (a resposta da API traz na lista); as outras ficam sem
  const DA_ARTE = { 0: ['Lia Moraes'], 2: ['Dora Lima', 'Lia Moraes'] };
  const ajustar = (j) => {
    for (const b of j.blocos ?? j)
      for (const k of ['entrada', 'produzindo', 'entregue'])
        for (const c of b.colunas?.[k] ?? []) {
          if (c.claquete.startsWith('Festa na Praça')) Object.assign(c, { letraEVersao: 'B', artes: { aProduzir: ARTES.length, entregues: 2, lista: ARTES.map((nome, i) => ({ nome, feita: i < 2, ...(DA_ARTE[i] ? { designers: DA_ARTE[i] } : {}) })) } });
          if (c.claquete.startsWith('Cozinha de Vó')) Object.assign(c, { claquete: 'Sessão Fictícia 14/12', atracao: 'Sessão Fictícia', filme: true, filmeId: 'recFilmeE2e', filmeTitulo: 'Filme da Tarde' });
        }
    return j;
  };
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: ajustar(await res.json()) });
  });
  await p.reload();
  await pronto(p);
  const entrada = coluna(p, 'promeiro:pracas/entrada');
  const festa = cardEm(entrada, 'Festa na Praça');
  const show = cardEm(entrada, 'Show da Noite');
  // o trilho da barra e a etiqueta da praça aparecem sobre o fundo do card (o comum e o prioritário), no claro e no escuro
  for (const tema of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: tema });
    for (const [nome, card] of [['comum', show], ['prioritário', festa]]) {
      const trilho = await card.locator('.barra-das-artes-trilho').evaluate(contrasteNoCard);
      const sigla = await card.locator('.prod-leve-sigla').evaluate(contrasteNoCard);
      assert.ok(trilho >= 1.4, `${tema}, card ${nome}: o trilho da barra aparece (contraste ${trilho.toFixed(2)})`);
      assert.ok(sigla >= 1.3, `${tema}, card ${nome}: a etiqueta da praça aparece (contraste ${sigla.toFixed(2)})`);
    }
  }
  await p.emulateMedia({ colorScheme: 'light' });
  ok('o trilho da barra e a etiqueta da praça aparecem sobre o card, no claro e no escuro');
  // o selo da letra fica fora do grifo da prioridade
  await festa.locator('.selo-da-versao', { hasText: 'B' }).waitFor();
  assert.equal(await festa.locator('.marca-texto').count(), 1, 'a Festa tem o grifo');
  assert.equal(await festa.locator('.marca-texto .selo-da-versao').count(), 0, 'o B fora do grifo');
  ok('o selo da letra fica fora do grifo');
  // a lista das artes: a numerada do protótipo, com todas as artes, sem o "+N"
  await festa.locator('.barra-das-artes-botao').click();
  const itens = festa.locator('.prod-leve-artes ol.pa-artes > li.pa-arte');
  await itens.first().waitFor();
  assert.equal(await itens.count(), ARTES.length, 'todas as artes na lista');
  assert.deepEqual(await itens.locator('.b .num').allTextContents(), ARTES.map((_, i) => String(i + 1)), 'cada arte com o número na bolinha');
  assert.equal(await itens.locator('.cx, .pa-ia').count(), 0, 'sem o fogo nem a IA');
  assert.equal(await festa.locator('.prod-leve-artes .riscado-mao').count(), 2, 'as feitas riscadas');
  assert.equal(await festa.locator('.prod-mais-artes').count(), 0, 'sem o "+N artes"');
  ok('a lista das artes do card é a numerada do protótipo, com todas as artes');
  // #541: a bolinha do designer em cada arte que tem, só para ler (sem o botão do balão); a arte sem ninguém fica sem
  const comDesigner = itens.filter({ has: p.locator('.pa-bolinhas-da-arte') });
  assert.deepEqual(await comDesigner.evaluateAll((ls) => ls.map((l) => l.dataset.arte)), [ARTES[0], ARTES[2]], 'a bolinha só nas artes com designer');
  assert.deepEqual(await comDesigner.locator('.cu-bolinha').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label'))), ['Lia Moraes (você)', 'Dora Lima', 'Lia Moraes (você)'], 'as bolinhas de cada arte, com o nome na dica');
  assert.equal(await festa.locator('.prod-leve-artes button.pa-bolinhas-da-arte').count(), 0, 'sem o balão: só para ler');
  ok('cada arte com designer mostra a bolinha dele, só para ler');
  for (const tema of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: tema });
    await capturar(p, `card-leve-lista-computador-${tema === 'light' ? 'claro' : 'escuro'}`);
  }
  await p.emulateMedia({ colorScheme: 'light' });
  // o "+" no Entregue: para quem não está no card, põe você e o card fica no Entregue; para quem está, some
  const entregue = coluna(p, 'promeiro:pracas/entregue');
  await abrirAEntregue(p);
  const jogo = cardEm(entregue, 'Jogo Final');
  await jogo.waitFor();
  await jogo.scrollIntoViewIfNeeded();
  await assentou(p);
  const mais = jogo.getByRole('button', { name: /^Entrar junto em Jogo Final/ });
  assert.equal(await mais.count(), 1, 'o "+" no Entregue para quem não está no card');
  for (const tema of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: tema });
    await capturar(p, `card-leve-entregue-computador-${tema === 'light' ? 'claro' : 'escuro'}`);
  }
  await p.emulateMedia({ colorScheme: 'light' });
  await mais.click();
  await jogo.locator('.prod-sair').waitFor();
  await p.waitForFunction(() => !document.querySelector('.prod-pegar:disabled, .prod-card[aria-busy="true"]'));
  assert.equal(await jogo.getByRole('button', { name: /^Entrar junto em Jogo Final/ }).count(), 0, 'o "+" some para quem já está');
  assert.equal(await jogo.getAttribute('data-etapa'), 'entregue', 'o card fica no Entregue');
  await p.reload();
  await pronto(p);
  await abrirAEntregue(p);
  const relido = cardEm(coluna(p, 'promeiro:pracas/entregue'), 'Jogo Final');
  await relido.locator('.prod-sair').waitFor();
  assert.equal(await relido.locator('.prod-pegar').count(), 0, 'depois de reler, sem o "+"');
  // a Lia sai pela bolinha (as outras partes contam com o Jogo Final só da Dora), e o "+" volta
  await relido.locator('.prod-sair').click();
  await relido.getByRole('button', { name: /^Entrar junto em Jogo Final/ }).waitFor();
  ok('o "+" no Entregue põe você no card, que fica no Entregue; com você no card, some');
  // a sessão de filme fica com o título dela; o card de filme, com o do filme
  const sessao = cardEm(entrada, 'Sessão Fictícia');
  await sessao.waitFor();
  assert.match(await sessao.locator('.prod-leve-titulo').innerText(), /^Sessão Fictícia 14\/12/);
  assert.match(await cardEm(coluna(p, 'promeiro:filmes/entrada'), 'Filme da Tarde').locator('.prod-leve-titulo').innerText(), /^Filme da Tarde/);
  ok('a sessão de filme fica com o título dela, e o card de filme com o do filme');
  assert.deepEqual(erros, []);
  await ctx.close();
  if (!CAPTURAS) return;
  // as capturas no celular em pé (390): a lista aberta e o card no Entregue
  const cel = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' }, undefined, { colunas: null });
  await cel.ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: ajustar(await res.json()) });
  });
  await cel.p.reload();
  await pronto(cel.p);
  const festaNoCelular = cardEm(coluna(cel.p, 'promeiro:pracas/entrada'), 'Festa na Praça');
  await festaNoCelular.locator('.barra-das-artes-botao').tap();
  await festaNoCelular.locator('.prod-leve-artes .pa-bolinhas-da-arte').first().waitFor();
  await abrirAEntregue(cel.p, { toque: true });
  await cardEm(coluna(cel.p, 'promeiro:pracas/entregue'), 'Jogo Final').waitFor();
  for (const tema of ['light', 'dark']) {
    await cel.p.emulateMedia({ colorScheme: tema });
    await capturar(cel.p, `card-leve-celular-${tema === 'light' ? 'claro' : 'escuro'}`);
  }
  await cel.ctx.close();
}

/** A auditoria da tela (12/12/2026): o quadro, a Dock, o card leve e a busca. */
async function aAuditoria(m) {
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await pronto(p);
  const entrada = coluna(p, 'promeiro:pracas/entrada');

  // F4: o quadro logo abaixo do topo, sem a faixa vazia
  const vao = await p.evaluate(() => document.querySelector('.quadro-grade').getBoundingClientRect().top - document.querySelector('.barra-topo').getBoundingClientRect().bottom);
  assert.ok(vao < 40, `sem a faixa vazia entre o topo e o quadro (${vao})`);
  ok('F4: o quadro começa logo abaixo do topo');

  // F1: o ⋮ pelo teclado
  const menu = entrada.getByRole('button', { name: 'Opções de Entrada' });
  assert.equal(await menu.getAttribute('aria-haspopup'), 'dialog');
  await menu.focus();
  await p.keyboard.press('Enter');
  await p.locator('.quadro-menu-da-coluna').waitFor();
  const dentro = () => p.evaluate(() => !!document.activeElement?.closest('.quadro-menu-da-coluna'));
  assert.ok(await dentro(), 'o Enter leva o foco para dentro do menu');
  for (let i = 0; i < 12; i++) {
    await p.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab');
    assert.ok(await dentro(), `o Tab fica no menu (${i + 1})`);
  }
  await p.keyboard.press('Escape');
  await p.locator('.quadro-menu-da-coluna').waitFor({ state: 'detached' });
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Opções de Entrada', 'o Esc devolve o foco ao ⋮');
  // aberto com o mouse, o Tab no ⋮ entra no menu
  await menu.click();
  await p.keyboard.press('Tab');
  assert.ok(await dentro(), 'aberto com o mouse, o Tab entra no menu');
  await p.keyboard.press('Escape');
  ok('F1: o ⋮ pelo teclado: o foco entra, o Tab fica preso, o Esc devolve ao ⋮');

  // F2: o card leve é um botão com nome e a dica do teclado
  const festa = cardEm(entrada, 'Festa na Praça');
  assert.equal(await festa.getAttribute('role'), 'button');
  assert.match(await festa.getAttribute('aria-label'), /^Festa na Praça \d+\/\d+.* · Entrada( · prazo .+)?$/);
  const dica = await festa.evaluate((c) => document.getElementById(c.getAttribute('aria-describedby'))?.textContent ?? '');
  assert.match(dica, /espaço.*setas/);
  ok('F2: o card leve: o papel de botão, o nome e a dica do teclado');

  // S2 e S5: sem a linha "sem atração"; o "sem card" em ícone, o pé numa linha
  assert.equal(await cardEm(entrada, 'Show da Noite').locator('.prod-leve-atracao').count(), 0, 'sem atração, sem a linha');
  assert.equal(await festa.locator('.prod-leve-atracao').count(), 0, 'a atração que a claquete já diz não se repete');
  assert.doesNotMatch(await p.locator('.quadro-grade').innerText(), /sem atração/);
  const cozinha = p.locator('.quadro-grade .prod-card.leve:has(.prod-leve-sem-card)').first();
  assert.equal(await cozinha.locator('.prod-leve-sem-card[aria-label="sem card no Trello"] svg').count(), 1, 'o "sem card" em ícone');
  assert.doesNotMatch(await p.locator('.quadro-grade').innerText(), /sem card/);
  assert.ok((await cozinha.locator('.prod-leve-pe').boundingBox()).height <= 46, 'o pé numa linha');
  ok('S2 e S5: sem a linha "sem atração"; o "sem card" em ícone com a dica');

  // S4: a pílula mostra o nome do status na Dica
  const pilula = cardEm(coluna(p, 'promeiro:pracas/produzindo'), 'Novela Sinfonia').locator('.prod-leve-pilulas .so-cor').first();
  const status = await pilula.getAttribute('aria-label');
  await pilula.hover();
  await p.locator('.dica-lugar', { hasText: status }).waitFor();
  await p.mouse.move(5, 5);
  ok('S4: o nome do status na Dica da pílula');

  // S1: a bolinha da etapa só na coluna que mistura as etapas
  assert.equal(await p.locator('.quadro-grade .prod-leve-etapa').count(), 0, 'nas colunas de uma etapa, sem a bolinha');
  await menu.click();
  await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
  await p.keyboard.press('Escape');
  await colunasNoConjunto(p, 'promeiro:pracas', 1);
  await assentou(p);
  const misturada = coluna(p, 'promeiro:pracas/entrada');
  await misturada.locator('.prod-leve-etapa .bolinha-estado.produzindo').first().waitFor();
  assert.ok(await misturada.locator('.prod-card.leve').evaluateAll((cs) => cs.every((c) => c.querySelector(`.prod-leve-etapa .bolinha-estado.${c.dataset.etapa}`))), 'cada card com a bolinha da etapa dele');
  await p.getByRole('button', { name: 'Opções de Praças' }).click();
  await p.getByRole('switch', { name: /Separar em etapas automaticamente/ }).click();
  await p.keyboard.press('Escape');
  await colunasNoConjunto(p, 'promeiro:pracas', 3);
  await assentou(p);
  assert.equal(await p.locator('.quadro-grade .prod-leve-etapa').count(), 0);
  ok('S1: a bolinha da etapa ao lado da claquete só na coluna misturada');

  // S3: o quadro mais largo que a tela esmaece a borda que ainda tem coluna (a 1100 px com a Dock aberta, nem com a
  // coluna na largura mínima as quatro cabem)
  const grade = p.locator('.quadro-grade');
  await p.setViewportSize({ width: 1100, height: 900 });
  await p.waitForFunction(() => document.querySelector('.quadro-grade').hasAttribute('data-mais-a-direita'));
  assert.ok(await grade.evaluate((g) => g.scrollWidth > g.clientWidth), 'a 1100 com a Dock aberta, o quadro rola de lado');
  assert.equal(await grade.getAttribute('data-mais-a-direita'), '');
  assert.notEqual(await grade.evaluate((g) => getComputedStyle(g).maskImage), 'none');
  await grade.evaluate((g) => (g.scrollLeft = g.scrollWidth));
  await p.waitForFunction(() => document.querySelector('.quadro-grade').hasAttribute('data-mais-a-esquerda') && !document.querySelector('.quadro-grade').hasAttribute('data-mais-a-direita'));
  await grade.evaluate((g) => (g.scrollLeft = 0));
  await p.setViewportSize(COMPUTADOR.viewport);
  await assentou(p);
  ok('S3: a borda do quadro que ainda tem coluna esmaece');

  // F13: o anel de foco do "Recolher a Dock" inteiro
  const recolher = p.getByRole('button', { name: 'Recolher a Dock' });
  await recolher.focus();
  const anel = await recolher.evaluate((b) => {
    const r = b.getBoundingClientRect();
    const c = b.closest('.dock-conteudo').getBoundingClientRect();
    return { direita: c.right - r.right, cima: r.top - c.top };
  });
  assert.ok(anel.direita >= 4 - 0.5 && anel.cima >= 4 - 0.5, `o anel cabe na Dock (${JSON.stringify(anel)})`);
  ok('F13: o foco do "Recolher a Dock" aparece inteiro');

  // F15: o aviso da recusa abaixo do card que voltou, sem cobri-lo
  const avisou = p.locator('.quadro-aviso[role="alert"]').waitFor({ timeout: 60000 });
  avisou.catch(() => {});
  const filme = cardEm(coluna(p, 'promeiro:filmes/entrada'), 'Filme da Tarde');
  await arrastar(p, filme, meioDe(entrada));
  await avisou;
  await p.waitForTimeout(400);
  const cobre = await p.evaluate(() => {
    const a = document.querySelector('.quadro-aviso .dica-balao').getBoundingClientRect();
    const c = [...document.querySelectorAll('.quadro-coluna[data-alvo="promeiro:filmes/entrada"] .prod-card.leve')].find((e) => e.textContent.includes('Filme da Tarde')).getBoundingClientRect();
    return a.top < c.bottom && a.bottom > c.top && a.left < c.right && a.right > c.left;
  });
  assert.equal(cobre, false, 'o aviso não cobre o card');
  ok('F15: o aviso da troca recusada não cobre o card');

  // F3: o topo da coluna preso ao rolar (no alto da grade, cobrindo também a folga de 4 px do anel)
  await p.setViewportSize({ width: 1440, height: 560 });
  await assentou(p);
  assert.ok(await grade.evaluate((g) => g.scrollHeight > g.clientHeight + 40), 'numa janela baixa, o quadro rola de pé por dentro');
  await grade.evaluate((g) => (g.scrollTop = 220));
  await p.waitForFunction(() => document.querySelector('.quadro-grade').hasAttribute('data-rolado'));
  const topo = await entrada.locator('.quadro-coluna-topo').evaluate((t) => {
    const g = document.querySelector('.quadro-grade').getBoundingClientRect();
    const r = t.getBoundingClientRect();
    return { topo: r.top - g.top, alto: r.bottom > 0 && r.top < innerHeight, fenda: getComputedStyle(t, '::after').opacity };
  });
  assert.ok(Math.abs(topo.topo) <= 1 && topo.alto, `o topo da Entrada preso no alto do quadro (${JSON.stringify(topo)})`);
  // o que passa por baixo do topo preso não aparece por cima dele: nem a bolinha da pessoa
  await p.setViewportSize({ width: 1440, height: 400 });
  await assentou(p);
  const porCima = await grade.evaluate(async (g) => {
    const fora = [];
    let passaram = 0;
    for (const coluna of g.querySelectorAll('.quadro-coluna')) {
      const topo = coluna.querySelector('.quadro-coluna-topo');
      for (const bolinha of coluna.querySelectorAll('.prod-card .cu-bolinha')) {
        g.scrollTop += bolinha.getBoundingClientRect().top - topo.getBoundingClientRect().top - 8;
        await new Promise((certo) => requestAnimationFrame(() => requestAnimationFrame(certo)));
        const [b, t] = [bolinha.getBoundingClientRect(), topo.getBoundingClientRect()];
        const y = b.top + b.height / 2;
        if (y < t.top || y > t.bottom) continue;
        passaram++;
        if (!topo.contains(document.elementFromPoint(b.left + b.width / 2, y))) fora.push(`${topo.innerText} / ${bolinha.textContent}`);
      }
    }
    return { passaram, fora };
  });
  assert.ok(porCima.passaram > 0, 'alguma bolinha passou por baixo do topo preso');
  assert.deepEqual(porCima.fora, [], 'nenhuma bolinha por cima do topo preso');
  await grade.evaluate((g) => (g.scrollTop = 0));
  await p.setViewportSize(COMPUTADOR.viewport);
  ok('F3: o topo da coluna fica preso ao rolar');

  // F5: a troca entre Kanban e Lista anima
  await p.getByRole('radio', { name: /^Lista/ }).click();
  const animou = await p.evaluate(() => [...document.querySelectorAll('.quadro-coluna')].some((c) => c.getAnimations().length > 0));
  assert.ok(animou, 'a troca para a Lista anima as colunas');
  await assentou(p);
  await p.getByRole('radio', { name: /^Kanban/ }).click();
  await assentou(p);
  ok('F5: a troca entre Kanban e Lista anima');

  // S10: o topo dos achados abre a vaga; S7: a busca sem nada mostra o NadaNaBusca no lugar do quadro
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.locator('.lupa-do-topo .busca input').fill('festa');
  await p.locator('.vaga-y.entrando > .vaga-dentro > .prod-na-busca').waitFor();
  await assentou(p);
  await p.locator('.lupa-do-topo .busca input').fill('zzzz');
  await p.locator('.dock-ao-lado .nada-na-busca', { hasText: 'zzzz' }).waitFor();
  await p.waitForFunction(() => !document.querySelector('.quadro-grade .quadro-coluna') && !document.querySelector('.prod-na-busca'));
  await p.locator('.lupa-do-topo .busca input').fill('');
  await pronto(p);
  ok('S10 e S7: o topo dos achados abre a vaga; a busca sem nada mostra o NadaNaBusca no lugar do quadro');
  assert.deepEqual(erros, []);
  await ctx.close();

  // F5 com o movimento reduzido: troca direto
  {
    const r = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light', reducedMotion: 'reduce' });
    await pronto(r.p);
    await r.p.getByRole('radio', { name: /^Lista/ }).click();
    assert.equal(await r.p.evaluate(() => [...document.querySelectorAll('.quadro-coluna')].some((c) => c.getAnimations().length > 0)), false, 'com o movimento reduzido, a troca é direta');
    await r.p.getByRole('radio', { name: /^Kanban/ }).click();
    await r.ctx.close();
    ok('F5: com o movimento reduzido, a troca é direta');
  }

  // F10: para quem não pega card (a Chefe), o card sem nada no pé não guarda o vão
  {
    const r = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' }, undefined, { email: CHEFE });
    await pronto(r.p);
    const show = cardEm(coluna(r.p, 'promeiro:pracas/entrada'), 'Show da Noite');
    await show.waitFor();
    assert.equal(await show.locator('.prod-leve-pe').count(), 0, 'sem o pé vazio');
    const folga = await show.evaluate((c) => c.getBoundingClientRect().bottom - Math.max(...[...c.querySelectorAll('.barra-das-artes, .prod-leve-cabeca')].map((e) => e.getBoundingClientRect().bottom)));
    assert.ok(folga <= 20, `sem o vão embaixo da barra (${folga})`);
    await r.ctx.close();
    ok('F10: o card sem ações perde o vão do pé');
  }

  // F6: enquanto o pôster carrega, a capa reserva (nunca a imagem quebrada), também na troca para a Lista
  const agoraIso = new Date().toISOString();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  m.db.prepare("INSERT OR REPLACE INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES ('poster-auditoria', 'poster', 'recFilmeE2e', 'recFilmeE2e.png', 'image/png', ?, 'previa', ?, ?)").run(png, agoraIso, agoraIso);
  try {
    const r = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
    let segurar = true;
    await r.ctx.route('**/*', async (rota) => {
      if (rota.request().resourceType() !== 'image') return rota.continue();
      while (segurar) await new Promise((ok) => setTimeout(ok, 50));
      await rota.continue();
    });
    await r.p.reload({ waitUntil: 'domcontentloaded' });
    await pronto(r.p);
    const doFilme = cardEm(coluna(r.p, 'promeiro:filmes/entrada'), 'Filme da Tarde');
    await doFilme.locator('.prod-poster.reserva').waitFor();
    assert.equal(await doFilme.locator('img.prod-poster').count(), 0, 'carregando, sem a imagem à vista');
    segurar = false;
    await doFilme.locator('img.prod-poster').waitFor();
    // de novo na tela (a troca para a Lista), a imagem que já carregou entra direto
    await r.p.getByRole('radio', { name: /^Lista/ }).click();
    assert.equal(await cardEm(r.p.locator('.quadro-grade'), 'Filme da Tarde').locator('.prod-poster.reserva').count(), 0, 'na troca, sem piscar a reserva');
    await r.p.getByRole('radio', { name: /^Kanban/ }).click();
    await r.ctx.close();
  } finally {
    m.db.prepare("DELETE FROM anexos WHERE id = 'poster-auditoria'").run();
  }
  ok('F6: a capa reserva enquanto o pôster carrega');

  // F8: no toque, o "+ pedido", a alça, o ⋮ e a barra das artes com 44 px, sem crescer o topo
  {
    const r = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' });
    await pronto(r.p);
    const col = coluna(r.p, 'promeiro:pracas/entrada');
    const alvosDoToque = await col.evaluate((c) => {
      const h = (s) => [...c.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).map((b) => Math.min(b.width, b.height));
      return { pedir: r1(c, '.quadro-pedir'), menu: h('.quadro-coluna-menu'), alca: h('.quadro-coluna-topo > .alca-da-ordem'), barra: [...c.querySelectorAll('.barra-das-artes-botao')].map((e) => e.getBoundingClientRect().height), topo: c.querySelector('.quadro-coluna-topo').getBoundingClientRect().height };
      function r1(c, s) {
        return [...c.querySelectorAll(s)].map((e) => e.getBoundingClientRect().height);
      }
    });
    for (const [k, v] of Object.entries(alvosDoToque)) if (k !== 'topo') assert.ok(v.length && v.every((x) => x >= 44 - 0.5), `${k} com 44 px (${v})`);
    assert.ok(alvosDoToque.topo <= 48, `o topo não cresce (${alvosDoToque.topo})`);
    assert.deepEqual(r.erros, []);
    await r.ctx.close();
    ok('F8: no toque, os alvos de 44 px no topo da coluna e na barra das artes');
  }
}

/** A auditoria do card (12/12/2026), no celular em pé: F5, no toque, a sua bolinha (a que tira você do card) e a barra
    das artes com 44 px de área de verdade (o `elementFromPoint`, com o `::after`), sem a bolinha crescer; S4, na Lista,
    as bolinhas de todas as linhas na mesma coluna, também a do entregue, que não tem a conta das artes. A Lia entra na
    Novela pela resposta da API ajustada (dados fictícios). */
async function aAuditoriaDoCard(m) {
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' });
  await ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
    const res = await r.fetch();
    const j = await res.json();
    for (const b of j.blocos ?? []) for (const c of b.colunas?.produzindo ?? []) if (c.claquete.startsWith('Novela Sinfonia')) c.designers = ['Lia Moraes', ...c.designers];
    await r.fulfill({ response: res, json: j });
  });
  await p.reload();
  await pronto(p);
  const novela = p.locator('.prod-card.leve', { hasText: 'Novela Sinfonia' }).first();
  const sair = novela.locator('.prod-sair');
  await sair.waitFor();
  for (const [o, l] of [['a sua bolinha', sair], ['a barra das artes', novela.locator('.barra-das-artes-botao')]]) {
    const a = await areaDeToque(l);
    assert.ok(a.w >= 44 && a.h >= 44, `F5: ${o} com 44 px de área no toque (${JSON.stringify(a)})`);
  }
  assert.ok((await sair.locator('.cu-bolinha').boundingBox()).width <= 26.5, 'F5: o desenho da bolinha não cresce');
  ok('F5: no toque, a sua bolinha e a barra das artes do card leve com 44 px de área');
  // S4: na Lista, a bolinha de cada linha na mesma coluna (com a Entregue aberta)
  await p.getByRole('radio', { name: 'Lista' }).tap();
  await assentou(p);
  const entregue = coluna(p, 'promeiro:pracas/entregue');
  if ((await entregue.getAttribute('data-recolhida')) !== null) {
    await entregue.locator('.quadro-coluna-nome').tap();
    await assentou(p);
  }
  await entregue.locator('.prod-card.leve[data-densidade="linha"] .prod-leve-gente').first().waitFor();
  const direitas = await p.locator('.prod-card.leve[data-densidade="linha"]').evaluateAll((cs) =>
    cs.filter((c) => !c.closest('.saindo') && c.querySelector('.prod-leve-gente')).map((c) => ({ etapa: c.dataset.etapa, conta: !!c.querySelector('.barra-das-artes-conta'), x: Math.round(c.querySelector('.prod-leve-gente').getBoundingClientRect().right - c.getBoundingClientRect().right) })),
  );
  assert.ok(direitas.some((d) => !d.conta) && direitas.some((d) => d.conta), `S4: linhas com e sem a conta (${JSON.stringify(direitas)})`);
  assert.equal(new Set(direitas.map((d) => d.x)).size, 1, `S4: as bolinhas na mesma coluna (${JSON.stringify(direitas)})`);
  await p.getByRole('radio', { name: 'Kanban' }).tap();
  assert.deepEqual(erros, []);
  await ctx.close();
  ok('S4: na Lista do celular, as bolinhas na mesma coluna, também a do entregue sem a conta');
}

/** A auditoria de UI de 22/12/2026 (#629), no quadro. A-F10: a coluna recolhida (a Entregue) mostra a seta dos
    subgrupos; aberta, a seta sai. A-S5: na busca, a coluna com tudo na Entrada leva o nome da etapa, e não "Praças".
    A-F8: com muitas Produções, a página não rola (o quadro cabe na janela) e o pé do quadro esmaece como a lateral. */
async function aAuditoriaDe22(m) {
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await pronto(p);
  await esquecerAsColunas(p);
  const entregue = coluna(p, 'promeiro:pracas/entregue');
  const seta = entregue.locator('.quadro-coluna-nome .quadro-coluna-seta');
  assert.notEqual(await entregue.getAttribute('data-recolhida'), null, 'a Entregue começa recolhida');
  const vista = () => seta.evaluate((s) => ({ largura: s.getBoundingClientRect().width, opacidade: getComputedStyle(s).opacity }));
  assert.deepEqual(await vista(), { largura: 12, opacidade: '1' }, 'A-F10: a Entregue recolhida com a seta');
  await entregue.locator('.quadro-coluna-nome').click();
  await assentou(p);
  assert.deepEqual(await vista(), { largura: 0, opacidade: '0' }, 'A-F10: aberta, sem a seta');
  await entregue.locator('.quadro-coluna-nome').click();
  await assentou(p);
  ok('A-F10: a coluna recolhida mostra a seta dos subgrupos');

  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.locator('.lupa-do-topo .busca input').fill('festa');
  await p.locator('.prod-na-busca[aria-busy="false"] q').waitFor(); // com o achado do servidor, não no "Buscando…"
  await assentou(p);
  const nomes = await p.locator('.quadro-coluna').evaluateAll((cs) => cs.filter((c) => !c.closest('.saindo')).map((c) => `${c.dataset.alvo}=${c.getAttribute('aria-label')}`));
  assert.deepEqual(nomes, ['promeiro:pracas/entrada=Entrada'], 'A-S5: na busca, a coluna diz a etapa');
  await p.locator('.lupa-do-topo .busca input').fill('');
  await p.keyboard.press('Escape');
  await pronto(p);
  ok('A-S5: na busca, a coluna com o achado diz a etapa, e não "Praças"');

  // A-F8: 30 cards a mais na Entrada (a resposta da API ajustada, dados fictícios)
  await ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
    const res = await r.fetch();
    const j = await res.json();
    const b = (j.blocos ?? []).find((x) => x.colunas?.entrada?.length);
    if (b) {
      const modelo = b.colunas.entrada[0];
      for (let i = 0; i < 30; i++) b.colunas.entrada.push({ ...modelo, id: `muitas-${i}`, claquete: `Atração Fictícia ${i + 1}` });
    }
    await r.fulfill({ response: res, json: j });
  });
  await p.reload();
  await pronto(p);
  const medida = await p.evaluate(() => {
    const g = document.querySelector('.quadro-grade');
    return { pagina: document.documentElement.scrollHeight - innerHeight, quadroRola: g.scrollHeight > g.clientHeight, embaixo: g.hasAttribute('data-mais-embaixo'), mascara: getComputedStyle(g).maskImage };
  });
  assert.ok(medida.quadroRola, `o quadro rola por dentro (${JSON.stringify(medida)})`);
  assert.equal(medida.pagina, 0, `A-F8: a página não rola (${JSON.stringify(medida)})`);
  assert.ok(medida.embaixo && /linear-gradient\(rgb\(0, 0, 0\) calc\(100% - 56px\), rgba\(0, 0, 0, 0\)\)/.test(medida.mascara), `A-F8: o pé esmaece (${JSON.stringify(medida)})`);
  await p.locator('.quadro-grade').evaluate((g) => (g.scrollTop = g.scrollHeight));
  await p.waitForFunction(() => !document.querySelector('.quadro-grade').hasAttribute('data-mais-embaixo'));
  assert.deepEqual(erros, []);
  await ctx.close();
  ok('A-F8: com muitas Produções, a página não rola e o pé do quadro esmaece; rolado até o fim, sem o esmaecer');
}

/** Os três do quadro na auditoria do card (12/12/2026): a última coluna inteira a 1440 px; o Esc cancela o arrasto; a
    vaga abre na coluna de destino, fecha ao sair, e a de origem fecha enquanto o card está sobre a outra. */
async function oArrastoDaAuditoria(m) {
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  await pronto(p);
  const pedidosDeEtapa = [];
  p.on('request', (r) => r.method() !== 'GET' && pedidosDeEtapa.push(`${r.method()} ${r.url()}`));

  // a 1440, com a Dock aberta, todas as colunas inteiras, sem rolar de lado (nem o quadro, nem a página)
  const medidas = await p.evaluate(() => {
    const g = document.querySelector('.quadro-grade').getBoundingClientRect();
    return {
      pagina: document.documentElement.scrollWidth - innerWidth,
      sobra: (({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)(document.querySelector('.quadro-grade')),
      cortadas: [...document.querySelectorAll('.quadro-coluna')].filter((c) => !c.closest('.saindo')).map((c) => [c.dataset.alvo, c.getBoundingClientRect()]).filter(([, r]) => r.left < g.left - 0.5 || r.right > g.right + 0.5).map(([a]) => a),
    };
  });
  assert.deepEqual(medidas.cortadas, [], `a 1440, nenhuma coluna cortada (${JSON.stringify(medidas)})`);
  assert.ok(medidas.pagina <= 0 && medidas.sobra <= 1, `a 1440, sem rolar de lado (${JSON.stringify(medidas)})`);
  assert.equal(await p.locator('.quadro-grade').getAttribute('data-mais-a-direita'), null, 'sem o esmaecer, que é o aviso de coluna fora');
  ok('a 1440 com a Dock aberta, a Entregue inteira, sem rolar de lado');

  const entrada = coluna(p, 'promeiro:pracas/entrada');
  const produzindo = coluna(p, 'promeiro:pracas/produzindo');
  // (a Cozinha, sem card no Trello: o Trello falso recusa o Show da Noite)
  const show = cardEm(entrada, 'Cozinha de Vó');
  const id = await show.getAttribute('data-producao');
  const lugarEm = (col) => col.locator(`.vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-de="${id}"]`);
  const chegadaEm = (col) => col.locator('.vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-chegada]');
  const pegar = async () => {
    await show.locator('.prod-leve-titulo').scrollIntoViewIfNeeded();
    const b = await show.locator('.prod-leve-titulo').boundingBox();
    await p.mouse.move(b.x + 10, b.y + b.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + 24, b.y + b.height / 2 + 6, { steps: 3 });
    await p.locator('.quadro-fantasma').waitFor();
  };
  const sobreProduzindo = async () => {
    const b = await produzindo.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + 60, { steps: 8 });
    await p.waitForFunction(() => document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/produzindo"]')?.getAttribute('data-sobre') === 'aceita');
  };

  // a vaga abre na coluna de destino (animando), e a de origem fecha; fora das colunas, a de destino fecha e a de origem
  // volta a ter a marca; de volta e largado, o card ocupa a vaga
  await pegar();
  await sobreProduzindo();
  await chegadaEm(produzindo).waitFor();
  assert.ok(await p.locator('.quadro-coluna[data-alvo="promeiro:pracas/produzindo"] .vaga-y.entrando .quadro-lugar[data-chegada]').count(), 'a vaga de chegada abre (a vaga dela, ou a do subgrupo novo, entrando)');
  await lugarEm(entrada).waitFor({ state: 'detached' });
  ok('sobre a Produzindo: a vaga de chegada abre nela, e a da Entrada fecha');
  await p.mouse.move(8, 880, { steps: 6 });
  await p.waitForFunction(() => !document.querySelector('[data-sobre]'));
  await chegadaEm(produzindo).waitFor({ state: 'detached' });
  await lugarEm(entrada).waitFor();
  assert.equal(await lugarEm(entrada).getAttribute('data-marca'), 'true', 'na Entrada, a marca de onde saiu');
  ok('fora das colunas: a vaga da Produzindo fecha, e a marca volta à Entrada');
  await sobreProduzindo();
  await chegadaEm(produzindo).waitFor();
  await assentou(p);
  const vaga = await chegadaEm(produzindo).boundingBox();
  const noAr = await p.locator('.quadro-fantasma').boundingBox();
  await p.mouse.up();
  // desce de onde estava no ar (não do lugar de onde saiu)
  const noComeco = await p.evaluate((id) => document.querySelector(`.quadro-coluna[data-alvo="promeiro:pracas/produzindo"] .quadro-lugar[data-de="${id}"]:not(.saindo *)`)?.getBoundingClientRect().top, id);
  assert.ok(Math.abs(noComeco - noAr.y) < 40, `o card desce de onde estava no ar (${noComeco}, ${noAr.y})`);
  await lugarEm(produzindo).waitFor();
  await assentou(p);
  const caiu = await lugarEm(produzindo).boundingBox();
  assert.ok(Math.abs(caiu.y - vaga.y) <= 2 && Math.abs(caiu.x - vaga.x) <= 2, `o card cai na vaga (${JSON.stringify({ vaga, caiu })})`);
  ok('largado: o card ocupa a vaga que abriu');
  // desfaz pela caixinha, para o Esc partir da Entrada
  await p.locator('.desfazer-botao').click();
  await lugarEm(entrada).waitFor();
  await assentou(p);

  // o Esc cancela: o card volta pelo ar ao lugar dele, nada muda nem vai ao servidor, e soltar depois não larga
  const antes = pedidosDeEtapa.length;
  const ordem = await titulos(entrada);
  await pegar();
  await sobreProduzindo();
  await p.keyboard.press('Escape');
  await p.locator('.quadro-fantasma-volta').waitFor();
  assert.equal(await p.locator('.quadro-fantasma:not(.quadro-fantasma-volta)').count(), 0, 'o card no ar desce');
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('quadro-arrastando')), false);
  await p.mouse.up();
  await p.locator('.quadro-fantasma-volta').waitFor({ state: 'detached' });
  await assentou(p);
  assert.equal(await lugarEm(entrada).count(), 1, 'o card continua na Entrada');
  assert.equal(await lugarEm(entrada).getAttribute('data-marca'), null);
  assert.equal(await lugarEm(entrada).getAttribute('data-voltando'), null);
  assert.equal(await chegadaEm(produzindo).count(), 0, 'sem a vaga na Produzindo');
  assert.deepEqual(await titulos(entrada), ordem, 'a ordem da Entrada não muda');
  await p.waitForTimeout(300);
  assert.equal(pedidosDeEtapa.length, antes, `nada vai ao servidor (${pedidosDeEtapa.slice(antes)})`);
  ok('o Esc cancela o arrasto: o card volta à Entrada, sem mudar nada');
  assert.deepEqual(erros, []);
  await ctx.close();

  // com o movimento reduzido, a vaga aparece direto
  {
    const r = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light', reducedMotion: 'reduce' });
    await pronto(r.p);
    const sh = cardEm(coluna(r.p, 'promeiro:pracas/entrada'), 'Cozinha de Vó');
    const b = await sh.locator('.prod-leve-titulo').boundingBox();
    await r.p.mouse.move(b.x + 10, b.y + b.height / 2);
    await r.p.mouse.down();
    await r.p.mouse.move(b.x + 24, b.y + b.height / 2 + 6, { steps: 3 });
    const alvo = await coluna(r.p, 'promeiro:pracas/produzindo').boundingBox();
    await r.p.mouse.move(alvo.x + alvo.width / 2, alvo.y + 60, { steps: 8 });
    const ch = coluna(r.p, 'promeiro:pracas/produzindo').locator('.quadro-lugar[data-chegada]');
    await ch.waitFor();
    assert.equal(await ch.evaluate((el) => el.closest('.vaga-y').getAnimations().filter((a) => a.playState === 'running').length), 0, 'a vaga sem animação');
    await r.p.keyboard.press('Escape');
    await r.p.mouse.up();
    await r.ctx.close();
    ok('com o movimento reduzido, a vaga aparece direto');
  }

  // no dedo (celular em pé): a vaga da Entrada fecha com o card sobre a Produzindo, e o dedo continua levando o card
  // (o toque mira o elemento que saiu da tela: sem a trava nele, o navegador rolava a página e cancelava o arrasto)
  {
    cozinhaNaEntrada(m);
    const r = await abrir(m.navegador, m.url, { ...CELULAR, colorScheme: 'light' });
    await pronto(r.p);
    const { produzindo, nome, card } = await umaEntradaComCard(r.p);
    await card.scrollIntoViewIfNeeded();
    await assentou(r.p);
    const cx = await card.boundingBox();
    const alvo = await produzindo.boundingBox();
    await dedo(r.p, { x: cx.x + cx.width - 24, y: cx.y + cx.height - 8 }, {
      segurar: 550,
      ate: { x: alvo.x + alvo.width / 2, y: Math.min(alvo.y + 220, 800) },
      antes: async () => {
        await r.p.waitForFunction(() => document.querySelector('.quadro-coluna[data-sobre]')?.dataset.alvo?.endsWith('/produzindo'));
        await produzindo.locator('.quadro-lugar[data-chegada]').waitFor();
      },
    });
    await naColuna(produzindo, nome).waitFor();
    assert.deepEqual(r.erros, []);
    await r.p.locator('.desfazer-botao').tap();
    await r.ctx.close();
    ok('no dedo: com a vaga de origem fechada, o card continua no dedo e cai na Produzindo');
  }
}

/** Arrasta o card `nome` da coluna `de` para a `para` (embaixo dela, longe do topo) e confere o pouso: a vaga de chegada
    abre onde o card fica depois de largado, e o card largado desliza de onde estava no ar até ali, por quadros
    intermediários, sem sumir e sem trocar de vaga no caminho. As animações a 1/8 da velocidade durante o pouso: a trilha tem quadros mesmo
    no navegador sem tela. Com `quadros` (uma pasta), a sequência de capturas do pouso. */
async function pousoNoQuadro(p, ctx, { nome, de, para, quadros = '' }) {
  const destino = coluna(p, `promeiro:pracas/${para}`);
  const card = cardEm(coluna(p, `promeiro:pracas/${de}`), nome);
  const id = await card.getAttribute('data-producao');
  await card.locator('.prod-leve-titulo').scrollIntoViewIfNeeded();
  const b = await card.locator('.prod-leve-titulo').boundingBox();
  await p.mouse.move(b.x + 10, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + 24, b.y + b.height / 2 + 6, { steps: 3 });
  await p.locator('.quadro-fantasma').waitFor();
  // sobre a coluna (a recolhida abre com o card em cima), e depois embaixo dela
  const alvo = await meioDe(destino)();
  await p.mouse.move(alvo.x, alvo.y, { steps: 8 });
  await p.waitForTimeout(500);
  await assentou(p);
  const col = await destino.boundingBox();
  await p.mouse.move(alvo.x, Math.min(col.y + col.height - 20, 860), { steps: 6 });
  const chegada = destino.locator('.vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-chegada]');
  await chegada.waitFor();
  await assentou(p);
  const vaga = await chegada.boundingBox();
  if (quadros) {
    mkdirSync(quadros, { recursive: true });
    await p.screenshot({ path: join(quadros, '00-no-ar.png') });
  }
  // de cada quadro, desde o soltar: o topo do card na coluna de destino; null, quando não está na tela
  await p.evaluate(
    ({ id, alvo }) => {
      window.__trilha = [];
      const t0 = performance.now();
      const ler = () => {
        const el = document.querySelector(`.quadro-coluna[data-alvo="${alvo}"] .vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-de="${id}"]`);
        // y: onde o card está na tela (com o deslize); lugar: o lugar dele no layout (a vaga, sem o deslize)
        window.__trilha.push({ t: performance.now() - t0, y: el ? Math.round(el.getBoundingClientRect().top) : null, lugar: el ? Math.round(el.parentElement.getBoundingClientRect().top) : null });
        if (performance.now() - t0 < 4000) requestAnimationFrame(ler);
      };
      addEventListener('pointerup', () => requestAnimationFrame(ler), { once: true, capture: true });
    },
    { id, alvo: `promeiro:pracas/${para}` },
  );
  const noAr = await p.locator('.quadro-fantasma').boundingBox();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.125 });
  await p.mouse.up();
  for (let i = 1; i <= 12; i++) {
    await p.waitForTimeout(300);
    if (quadros) await p.screenshot({ path: join(quadros, `${String(i).padStart(2, '0')}-pouso.png`) });
  }
  await p.waitForFunction(() => window.__trilha.at(-1)?.t >= 4000, null, { timeout: 15000 });
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
  await cdp.detach();
  await assentou(p);
  const caiu = await destino.locator(`.vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-de="${id}"]`).boundingBox();
  const onde = `${nome}, da ${de} para a ${para}`;
  assert.ok(Math.abs(caiu.y - vaga.y) <= 2 && Math.abs(caiu.x - vaga.x) <= 2, `${onde}: o card fica onde a vaga abriu (${JSON.stringify({ vaga, caiu })})`);
  const trilha = await p.evaluate(() => window.__trilha);
  const ys = trilha.map((q) => q.y);
  assert.ok(ys.length > 20, `${onde}: a trilha tem quadros (${ys.length})`);
  assert.ok(ys.every((y) => y !== null), `${onde}: o card não some no pouso (${ys})`);
  assert.ok(Math.abs(ys[0] - noAr.y) < 40, `${onde}: começa onde estava no ar (${ys[0]}, ${noAr.y})`);
  // o lugar do card não muda depois de largado: o card não salta de uma vaga para outra (o teletransporte); só o
  // deslize o leva de onde estava no ar até ali, sempre no mesmo sentido (o tempo da animação no navegador sem tela
  // anda aos saltos, então o passo entre quadros não diz nada)
  const lugares = trilha.map((q) => q.lugar);
  assert.ok(lugares.every((y) => Math.abs(y - caiu.y) <= 2), `${onde}: o lugar do card não muda depois de largado (${lugares})`);
  const sentido = Math.sign(caiu.y - ys[0]);
  assert.ok(ys.slice(1).every((y, i) => (y - ys[i]) * sentido >= -1), `${onde}: o card vai sempre na direção da vaga (${ys})`);
  const distancia = Math.abs(noAr.y - caiu.y);
  assert.ok(distancia < 12 || ys.filter((y) => Math.abs(y - caiu.y) > 4 && Math.abs(y - noAr.y) > 4).length >= 5, `${onde}: passa por posições intermediárias (${ys})`);
  assert.ok(Math.abs(ys.at(-1) - caiu.y) <= 2, `${onde}: termina na vaga (${ys.at(-1)}, ${caiu.y})`);
  // a mudança chegou ao servidor (o próximo arrasto do mesmo card não é recusado por "ainda está mudando")
  await p.waitForFunction((id) => !document.querySelector(`.prod-card[data-producao="${id}"][aria-busy="true"]`), id);
  ok(`${onde}: a vaga abre onde o card fica, e o card desliza até ela`);
}

/** O pouso nos arrastos entre colunas (relato de 17/12/2026: "da Entrada direto para a Entregue, a vaga abre no fim do
    hoje e o card cai no topo, com um teletransporte"). A Entregue tem o subgrupo do dia: o entregue agora vai ao topo
    do hoje. Também Entrada → Produzindo, Produzindo → Entregue e a volta da Entregue para a Entrada. Com
    QUADROS=pasta, a sequência de capturas do primeiro. */
async function oPousoEntreColunas(m) {
  // um entregue de hoje, de minutos atrás: o hoje da Entregue já tem card quando a Festa chega
  const jogo = m.db.prepare("SELECT id, entrega_em FROM producoes WHERE claquete LIKE 'Jogo Final%'").get();
  // (a Festa e a Cozinha voltam como estavam no fim, para as outras partes)
  const antes = m.db.prepare("SELECT id, etapa, designers, artes_marcadas, entrega_em FROM producoes WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Cozinha de Vó%'").all();
  m.db.prepare('UPDATE producoes SET entrega_em = ? WHERE id = ?').run(new Date(Date.now() - 60000).toISOString(), jogo.id);
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  try {
    await pronto(p);
    await pousoNoQuadro(p, ctx, { nome: 'Festa na Praça', de: 'entrada', para: 'entregue', quadros: process.env.QUADROS || '' });
    const hoje = await coluna(p, 'promeiro:pracas/entregue').locator('.quadro-subgrupo').first().locator('.prod-leve-titulo').allTextContents();
    assert.match(hoje[0] ?? '', /Festa na Praça/, `o entregue agora, no topo do hoje (${hoje})`);
    assert.equal(await cardEm(coluna(p, 'promeiro:pracas/entregue'), 'Festa na Praça').locator('.prod-sair').count(), 1, 'a bolinha da Lia, que arrastou');
    await pousoNoQuadro(p, ctx, { nome: 'Cozinha de Vó', de: 'entrada', para: 'produzindo' });
    await pousoNoQuadro(p, ctx, { nome: 'Cozinha de Vó', de: 'produzindo', para: 'entregue' });
    await pousoNoQuadro(p, ctx, { nome: 'Festa na Praça', de: 'entregue', para: 'entrada' });
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
    for (const a of antes) m.db.prepare('UPDATE producoes SET etapa = ?, designers = ?, artes_marcadas = ?, entrega_em = ? WHERE id = ?').run(a.etapa, a.designers, a.artes_marcadas, a.entrega_em, a.id);
    m.db.prepare('UPDATE producoes SET entrega_em = ? WHERE id = ?').run(jogo.entrega_em, jogo.id);
  }
}

/** O card largado na cabeça da Entregue recolhida, sem subgrupo: vai para o começo, largado antes de a coluna abrir ou
    depois de 1 s parado, e a ordem volta igual ao recarregar. */
async function oLargadoNaRecolhida(m) {
  const antes = m.db.prepare("SELECT id, etapa, designers, artes_marcadas, entrega_em FROM producoes WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Jogo Final%'").all();
  // os passos de antes podem ter levado os dois para outra coluna
  m.db.prepare("UPDATE producoes SET etapa = 'entrada', entrega_em = NULL WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Cozinha de Vó%'").run();
  // o Jogo Final já está na Entregue quando os outros chegam
  m.db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(new Date(Date.now() - 60000).toISOString());
  const { ctx, p, erros } = await abrir(m.navegador, m.url, { ...COMPUTADOR, colorScheme: 'light' });
  const entregue = coluna(p, 'promeiro:pracas/entregue');
  const recolher = async (sim) => {
    if (((await entregue.getAttribute('data-recolhida')) !== null) === sim) return;
    const guardou = p.waitForResponse((r) => r.request().method() !== 'GET' && r.url().includes('preferencia'));
    await entregue.locator('.quadro-coluna-nome').click();
    await guardou;
    await assentou(p);
  };
  const subgrupo = async (qual) => {
    await entregue.getByRole('button', { name: 'Opções de Entregue' }).click();
    await escolherOSubgrupo(p, qual);
    await p.keyboard.press('Escape');
    await assentou(p);
  };
  try {
    await pronto(p);
    await subgrupo('nenhum');
    for (const [nome, espera] of [
      ['Festa na Praça', 0],
      ['Cozinha de Vó', 1000],
    ]) {
      await recolher(true);
      await p.reload();
      await pronto(p);
      assert.equal(await entregue.locator('.prod-card').count(), 0, 'recolhida, sem os cards montados');
      const titulo = cardEm(coluna(p, 'promeiro:pracas/entrada'), nome).locator('.prod-leve-titulo');
      await titulo.scrollIntoViewIfNeeded();
      const de = await titulo.boundingBox();
      const ate = await entregue.locator('.quadro-coluna-nome').boundingBox();
      await p.mouse.move(de.x + 10, de.y + de.height / 2);
      await p.mouse.down();
      await p.mouse.move(de.x + 24, de.y + de.height / 2 + 6, { steps: 3 });
      await p.mouse.move(ate.x + ate.width / 2, ate.y + ate.height / 2);
      await p.waitForTimeout(espera);
      const guardou = p.waitForResponse((r) => r.request().method() !== 'GET' && r.url().includes('preferencia'));
      await p.mouse.up();
      await guardou;
      await assentou(p);
      await p.reload();
      await pronto(p);
      // a que abriu no arrasto abriu só de passagem
      await recolher(false);
      const lista = await titulos(entregue);
      assert.ok(lista.length > 1, `há outros cards na Entregue: ${lista}`);
      assert.ok(lista[0].includes(nome), `o largado depois de ${espera} ms, no começo: ${lista}`);
    }
    await subgrupo('dia');
    assert.deepEqual(erros, []);
    ok('largar na Entregue recolhida, sem subgrupo: o card vai para o começo e a ordem volta ao recarregar');
  } finally {
    await ctx.close();
    for (const a of antes) m.db.prepare('UPDATE producoes SET etapa = ?, designers = ?, artes_marcadas = ?, entrega_em = ? WHERE id = ?').run(a.etapa, a.designers, a.artes_marcadas, a.entrega_em, a.id);
  }
}

/* A passada de UI nas Produções e no card aberto: a bolinha de quem usa na linha da Lista do celular, a coluna do tablet
   sem nome cortado, o filme sem a atração repetida, os balões do card para dentro dele e os alinhamentos no toque. */
async function aPassada() {
  // um servidor só dela: as outras mexem na etapa e nas artes dos mesmos cards
  const m = await montar();
  try {
    await asTelasDaPassada(m);
  } finally {
    await m.descer();
  }
}

async function asTelasDaPassada(m) {
  const TABLET = { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true };
  const ajustar = (j) => {
    for (const b of j.blocos ?? j)
      for (const k of ['entrada', 'produzindo', 'entregue'])
        for (const c of b.colunas?.[k] ?? []) {
          if (c.claquete.startsWith('Festa na Praça')) Object.assign(c, { designers: ['Dora Lima', 'Enzo Prado', 'Caio Prates', 'Bia Queiroz', 'Lia Moraes'], prazo: null, prazoSugerido: new Date(Date.now() + 2 * 864e5).toISOString() });
          if (c.claquete.startsWith('Show da Noite')) Object.assign(c, { filme: true, atracao: 'Filme sem Sessão', atracaoDoFilme: true, filmeTitulo: 'Filme sem Sessão' });
        }
    return j;
  };
  const abrirAjustado = async (contexto, quem) => {
    const t = await abrir(m.navegador, m.url, { ...contexto, colorScheme: 'light' }, undefined, quem);
    await t.ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: ajustar(await res.json()) });
    });
    await t.ctx.route((u) => u.pathname === '/api/producoes/aberta', async (r) => {
      const res = await r.fetch();
      const sugerir = (v) => {
        if (!v || typeof v !== 'object') return v;
        if (v.claquete?.startsWith?.('Festa na Praça') && 'etapa' in v) Object.assign(v, { prazo: null, prazoSugerido: new Date(Date.now() + 2 * 864e5).toISOString() });
        Object.values(v).forEach(sugerir);
        return v;
      };
      await r.fulfill({ response: res, json: sugerir(await res.json()) });
    });
    await t.p.reload();
    await pronto(t.p);
    return t;
  };
  const meioDoTexto = (l) => l.evaluate((e) => { const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2 }; });
  const meio = async (l) => { const b = await l.boundingBox(); return b.y + b.height / 2; };
  {
    const { ctx, p, erros } = await abrirAjustado(CELULAR);
    await p.getByRole('radio', { name: 'Lista' }).tap();
    await assentou(p);
    const bolinhas = p.locator('.prod-card.leve', { hasText: 'Festa na Praça' }).locator('.prod-leve-gente');
    assert.match(await bolinhas.textContent(), /^LM.*\+3$/, 'na linha da Lista, quem usa primeiro e a conta do resto');
    assert.equal(await p.locator('.prod-card.leve', { hasText: 'Show da Noite' }).locator('.prod-leve-atracao').count(), 0, 'o filme sem sessão não repete o título');
    await p.locator('.prod-card', { hasText: 'Festa na Praça' }).locator('.prod-claquete').tap();
    const painel = p.getByRole('dialog');
    await painel.locator('.botao-de-incluir', { hasText: '+ arte' }).tap();
    await painel.locator('.pa-nova-arte-campo input').fill('VINHETA DE ABERTURA DA FESTA NA PRAÇA');
    await painel.locator('.pa-nova-arte-campo input').press('Enter');
    const nome = painel.locator('.pa-arte .txt b', { hasText: 'VINHETA DE ABERTURA' });
    await nome.waitFor();
    await assentou(p);
    const linhas = await nome.evaluate((e) => ({ n: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), corta: e.scrollWidth > e.clientWidth + 1 }));
    assert.ok(linhas.n >= 2 && !linhas.corta, `no celular, o nome da arte quebra (${JSON.stringify(linhas)})`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  {
    const { ctx, p, erros } = await abrirAjustado(TABLET);
    await p.getByRole('radio', { name: 'Kanban' }).first().tap();
    await assentou(p);
    const cortados = await p.locator('.quadro-coluna-texto').evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    assert.deepEqual(cortados, [], 'o nome das colunas inteiro no tablet');
    await p.locator('.prod-card', { hasText: 'Festa na Praça' }).locator('.prod-claquete').tap();
    const painel = p.getByRole('dialog');
    await painel.locator('.cu-texto-revisao').waitFor();
    await assentou(p);
    const revisao = await meioDoTexto(painel.locator('.cu-texto-revisao'));
    assert.ok(Math.abs(revisao.y - (await meio(painel.locator('.cu-texto-redator')))) <= 1.5, '"abrir a revisão" na linha do redator');
    const [arte, alteracao] = [await meioDoTexto(painel.locator('.botao-de-incluir', { hasText: '+ arte' })), await meioDoTexto(painel.locator('.botao-de-incluir', { hasText: '+ alteração' }))];
    assert.ok(Math.abs(arte.x - alteracao.x) <= 1, `"+ arte" e "+ alteração" na mesma borda (${arte.x} × ${alteracao.x})`);
    await painel.locator('.cu-pe').getByRole('button', { name: 'Produzir' }).tap();
    const entregar = painel.locator('.cu-pe').getByRole('button', { name: 'Entregar' });
    await entregar.waitFor();
    await assentou(p);
    assert.ok(Math.abs((await meio(entregar)) - (await meio(painel.locator('.pa-sair-do-card')))) <= 1, '"Sair do card" e "Entregar" na mesma linha');
    await painel.locator('.pa-sair-do-card').tap();
    await assentou(p);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  {
    // o prazo sugerido só aparece para quem define o prazo
    const { ctx, p, erros } = await abrirAjustado(TABLET, { email: CHEFE });
    await p.locator('.prod-card', { hasText: 'Festa na Praça' }).locator('.prod-claquete').tap();
    const painel = p.getByRole('dialog');
    await painel.locator('.prod-prazo.sugerido').waitFor();
    await assentou(p);
    assert.ok(Math.abs((await meio(painel.locator('.cu-cab-ficha dt', { hasText: 'Prazo' }))) - (await meio(painel.locator('.prod-prazo.sugerido')))) <= 1.5, 'PRAZO na linha do prazo sugerido');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  {
    const { ctx, p, erros } = await abrirAjustado(COMPUTADOR);
    await p.locator('.prod-card', { hasText: 'Festa na Praça' }).locator('.prod-claquete').click();
    const painel = p.getByRole('dialog');
    await painel.locator('.cu-texto-revisao').waitFor();
    await assentou(p);
    for (const [botao, balao] of [['.cu-status', '.cu-balao-status'], ['[aria-label="Status"]', '.cu-balao-etiquetas']]) {
      const b = await painel.locator(botao).boundingBox();
      await painel.locator(botao).click();
      await p.locator(balao).waitFor();
      await assentou(p);
      const x = (await p.locator(balao).boundingBox()).x;
      assert.ok(Math.abs(x - b.x) <= 1.5, `${balao}: alinhado à esquerda do botão, para dentro do card (${x} × ${b.x})`);
      assert.equal(await p.locator('.cu-balao-nota').count(), 0, 'sem a nota que explica');
      await p.keyboard.press('Escape');
      await p.locator(balao).waitFor({ state: 'detached' });
    }
    await p.keyboard.press('Escape');
    await painel.waitFor({ state: 'detached' });
    await p.getByRole('radio', { name: 'Lista' }).click();
    await assentou(p);
    const linha = p.locator('.prod-card.leve', { hasText: 'Festa na Praça' });
    assert.ok(Math.abs((await meio(linha.locator('.barra-das-artes-trilho'))) - (await meio(linha))) <= 1, 'na Lista, a barra das artes no centro da linha');
    await p.getByRole('radio', { name: 'Kanban' }).click();
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  ok('a passada de UI: a Lista do celular, a coluna do tablet, o filme, os balões do card e os alinhamentos');
}

/** Os acertos da revisão independente: a Lista (o selo, a claquete comprida, o esmaecido), o nome comprido da arte, o
    "+ pedido" junto do ⋮ e o balão da atração do filme sem sessão. */
async function osAcertosDaRevisao() {
  const m = await montar();
  try {
    const CLAQUETE = 'Copa dos Campeões de Bairro e Convidados Especiais 20/12';
    const ARTE = 'VINHETA DE ABERTURA DA GRANDE FINAL DA COPA DOS CAMPEÕES DE BAIRRO COM OS CONVIDADOS ESPECIAIS DA NOITE';
    // no quadro o Show leva o pôster (`filme`); no card aberto, não, para a atração seguir editável
    const ajustar = (v, comPoster) => {
      if (!v || typeof v !== 'object') return v;
      if (v.claquete?.startsWith?.('Festa na Praça')) v.claquete = CLAQUETE;
      if (v.claquete?.startsWith?.('Show da Noite') && 'etapa' in v) Object.assign(v, { filme: comPoster, atracao: 'O Farol', atracaoDoFilme: true });
      Object.values(v).forEach((x) => ajustar(x, comPoster));
      return v;
    };
    const abrirAjustado = async (contexto, quem) => {
      const t = await abrir(m.navegador, m.url, { colorScheme: 'light', ...contexto }, undefined, quem);
      await t.ctx.route((u) => u.pathname === '/api/producoes/por-praca' || u.pathname === '/api/producoes/aberta', async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: ajustar(await res.json(), r.request().url().includes('por-praca')) });
      });
      await t.p.reload();
      await pronto(t.p);
      return t;
    };
    const lista = async (p, clicar) => {
      await clicar(p.getByRole('radio', { name: 'Lista' }));
      await assentou(p);
      await p.locator('.quadro-caixa[data-linhas] .prod-card.leve').first().waitFor();
    };
    const linhasDaLista = (p) => p.locator('.prod-card.leve').evaluateAll((es) => es.filter((e) => e.getClientRects().length && e.querySelector('.prod-leve-sigla')).map((e) => {
      const meio = (q) => { const r = e.querySelector(q).getBoundingClientRect(); return r.top + r.height / 2; };
      const claq = e.querySelector('.prod-claquete');
      // no celular, a linha é o card inteiro; com a grade, é a fileira da claquete (e da barra, quando ela está ao lado)
      const fileira = (e.dataset.densidade === 'linha' ? e : e.querySelector('.prod-leve-cabeca')).getBoundingClientRect();
      const barra = e.querySelector('.barra-das-artes-trilho')?.getBoundingClientRect();
      const daBarra = barra && barra.top < fileira.bottom && barra.bottom > fileira.top ? +(meio('.prod-leve-sigla') - (barra.top + barra.height / 2)).toFixed(1) : 0;
      return { t: claq.textContent.slice(0, 20), selo: +(meio('.prod-leve-sigla') - (fileira.top + fileira.height / 2)).toFixed(1), daBarra, corta: claq.scrollWidth > claq.clientWidth + 1 };
    }));
    for (const [nome, contexto, clicar] of [['celular', CELULAR, (l) => l.tap()], ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, (l) => l.tap()], ['computador', COMPUTADOR, (l) => l.click()]]) {
      const { ctx, p, erros } = await abrirAjustado(contexto);
      await lista(p, clicar);
      const linhas = await linhasDaLista(p);
      assert.ok(linhas.length > 1, `${nome}: há linhas com o selo da praça`);
      assert.deepEqual(linhas.filter((l) => Math.abs(l.selo) > 1.5 || Math.abs(l.daBarra) > 1.5), [], `${nome}: o selo da praça no meio da linha`);
      assert.deepEqual(linhas.filter((l) => l.corta), [], `${nome}: a claquete inteira (a data não some)`);
      await p.evaluate(() => {
        for (const g of document.querySelectorAll('.quadro-grade > *')) g.style.minWidth = '3000px';
        window.dispatchEvent(new Event('resize'));
      });
      await p.waitForTimeout(300);
      assert.equal(await p.locator('[data-mais-a-direita], [data-mais-a-esquerda], [data-mais-embaixo]').count(), 0, `${nome}: a Lista não esmaece de lado`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrirAjustado(CELULAR);
      await p.locator('.prod-card', { hasText: 'Copa dos Campeões' }).locator('.prod-claquete').tap();
      const painel = p.getByRole('dialog');
      await painel.locator('.botao-de-incluir', { hasText: '+ arte' }).tap();
      await painel.locator('.pa-nova-arte-campo input').fill(ARTE);
      await painel.locator('.pa-nova-arte-campo input').press('Enter');
      const texto = painel.locator('.pa-arte .txt b', { hasText: 'GRANDE FINAL' });
      await texto.waitFor();
      await assentou(p);
      const medida = await texto.evaluate((e) => ({ inteiro: e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1, alvo: e.closest('li').getBoundingClientRect().height }));
      assert.ok(medida.inteiro && medida.alvo >= 44, `o nome comprido da arte inteiro no celular (${JSON.stringify(medida)})`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // a Lista com nome comprido, pôster e de nenhum a cinco designers por linha
    for (const [onde, contexto] of [['celular', CELULAR], ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }]]) {
      const { ctx, p, erros } = await abrirAjustado(contexto);
      const POSTER = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="46" height="69"/>';
      const GENTE = [[], ['Lia Motta', 'Bruno Reis'], ['Lia Motta', 'Bruno Reis', 'Caio Dias'], ['Lia Motta', 'Bruno Reis', 'Caio Dias', 'Duda Melo', 'Enzo Sá']];
      await ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
        const res = await r.fetch();
        const json = ajustar(await res.json(), true);
        const cards = json.blocos.flatMap((b) => Object.values(b.colunas).flat());
        cards.forEach((c, i) => Object.assign(c, { designers: GENTE[i % GENTE.length] }, c.claquete === CLAQUETE ? { poster: POSTER, filme: true } : {}));
        await r.fulfill({ response: res, json });
      });
      await p.reload();
      await pronto(p);
      await lista(p, (l) => l.tap());
      if (onde === 'celular') {
        const selos = await p.locator('.prod-card.leve .prod-leve-sigla').evaluateAll((es) => es.filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().right)));
        assert.ok(selos.length > 3 && Math.max(...selos) - Math.min(...selos) <= 1, `celular: o selo da praça na mesma coluna (${selos})`);
      } else {
        const { linhas, larguras } = await p.locator('.prod-card.leve', { hasText: 'Copa dos Campeões' }).evaluate((card) => {
          const e = card.querySelector('.prod-claquete');
          const larguras = [card, ...card.children, e].map((x) => `${x.classList[0]} ${Math.round(x.getBoundingClientRect().width)}`);
          return { linhas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), larguras };
        });
        assert.ok(linhas <= 3, `tablet: o nome comprido com pôster não passa de três linhas (${linhas}; ${larguras.join(', ')})`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // no tablet o nome vai até duas linhas, com o inteiro na dica; no computador ele quebra quanto precisar
    for (const [onde, contexto, clicar] of [['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, (l) => l.tap()], ['computador', COMPUTADOR, (l) => l.click()]]) {
      const { ctx, p, erros } = await abrirAjustado(contexto);
      await clicar(p.locator('.prod-card', { hasText: 'Copa dos Campeões' }).locator('.prod-claquete'));
      const painel = p.getByRole('dialog');
      if (onde === 'tablet') {
        await painel.locator('.botao-de-incluir', { hasText: '+ arte' }).tap();
        await painel.locator('.pa-nova-arte-campo input').fill('VINHETA DE ABERTURA');
        await painel.locator('.pa-nova-arte-campo input').press('Enter');
      }
      const medir = async (t) => {
        const b = painel.locator('.pa-arte .txt b').filter({ hasText: t }).first();
        await b.waitFor();
        await assentou(p);
        return b.evaluate((e) => ({ linhas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), corta: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1, dica: e.getAttribute('data-dica') ?? e.getAttribute('title') }));
      };
      const curto = await medir('VINHETA DE ABERTURA');
      const longo = await medir('GRANDE FINAL');
      if (onde === 'tablet') {
        const soOCurto = await medir(/^VINHETA DE ABERTURA$/);
        assert.ok(!soOCurto.corta && soOCurto.linhas <= 2, `tablet: o nome da arte aparece inteiro (${JSON.stringify(soOCurto)})`);
        assert.deepEqual({ linhas: longo.linhas, dica: longo.dica }, { linhas: 2, dica: ARTE }, `tablet: o nome comprido em duas linhas, com o inteiro na dica`);
      } else assert.ok(!longo.corta && !curto.corta, `computador: o nome da arte inteiro (${JSON.stringify({ curto, longo })})`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrirAjustado({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, { email: CHEFE });
      await p.getByRole('radio', { name: 'Kanban' }).first().tap();
      await assentou(p);
      const sobras = await p.locator('.quadro-coluna-menu').evaluateAll((es) => es.filter((e) => e.getClientRects().length).map((menu) => {
        const pedir = menu.parentElement.querySelector('.quadro-pedir');
        return pedir ? pedir.getBoundingClientRect().right - menu.getBoundingClientRect().left : null;
      }).filter((x) => x !== null));
      assert.ok(sobras.length, 'há coluna com o "+ pedido" e o ⋮');
      assert.ok(sobras.every((x) => x <= 0.5), `os toques do "+ pedido" e do ⋮ não se sobrepõem (${sobras})`);
      const cortados = await p.locator('.quadro-coluna-texto').evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      assert.deepEqual(cortados, [], 'o nome das colunas inteiro');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    {
      const { ctx, p, erros } = await abrirAjustado({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true });
      await p.locator('.prod-card', { hasText: 'Show da Noite' }).locator('.prod-claquete').tap();
      const painel = p.getByRole('dialog');
      await painel.locator('.cu-cab-atracao button:not([disabled])').first().waitFor();
      await assentou(p);
      await painel.locator('.cu-cab-atracao button').first().tap();
      await p.locator('input:focus, [role="listbox"]').first().waitFor();
      await assentou(p);
      assert.equal(await p.getByRole('button', { name: 'Desligar a atração' }).count() + (await p.getByText('Desligar a atração').count()), 0, 'o filme sem sessão não oferece desligar a atração que ele não tem');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // o desfazer do "Cadastrar «nome»" devolve o valor gravado antes: sem escolha (null) continua null, e não desligada ('')
    for (const gravada of [null, '']) {
      const show = () => m.db.prepare("SELECT atracao FROM producoes WHERE claquete LIKE 'Show da Noite%' AND apagada IS NULL").get().atracao;
      m.db.prepare("UPDATE producoes SET atracao = ? WHERE claquete LIKE 'Show da Noite%'").run(gravada);
      const { ctx, p, erros } = await abrirAjustado(COMPUTADOR);
      const pedidos = [];
      p.on('request', (r) => r.url().endsWith('/api/producoes/atracao') && pedidos.push(r.postDataJSON().atracao));
      await p.locator('.prod-card', { hasText: 'Show da Noite' }).locator('.prod-claquete').click();
      await p.getByRole('dialog').locator('.cu-cab-atracao button:not([disabled])').first().click();
      await p.locator('input:focus').fill('Farol Aceso');
      await p.getByRole('option', { name: 'Cadastrar «Farol Aceso»' }).click();
      await p.getByRole('button', { name: 'Cadastrar e ligar' }).click();
      await p.locator('.desfazer', { hasText: 'Farol Aceso cadastrada' }).getByRole('button', { name: 'Desfazer' }).click();
      await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
      for (let t = 0; show() !== gravada && t < 50; t++) await p.waitForTimeout(200);
      assert.deepEqual([pedidos, show()], [['Farol Aceso', gravada], gravada]);
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    ok('os acertos da revisão: a Lista, o nome da arte, a coluna no tablet e a atração do filme');
  } finally {
    await m.descer();
  }
}

(async () => {
  const m = await montar();
  try {
    const so = process.env.SO ? process.env.SO.split(',') : null;
    for (const f of [aAuditoriaDe22, oPousoEntreColunas, oFiltroDasPracasFicaGuardado, aAuditoria, oArrastoDaAuditoria, aAuditoriaDoCard, oCardDoFilme, oCardLeveDePerto, noComputador, aDock, oIconeNoFiltro, oSubgrupoNoMenu, oSubgrupoDaAtracao, aProduzindoPelaData, noCelular, noDedo, oLargadoVemAVista, naListaEntreGrupos, asSetasEOSubgrupo, oLargadoNaRecolhida, aPassada, osAcertosDaRevisao]) if (!so || so.includes(f.name)) await f(m);
  } finally {
    await m.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
