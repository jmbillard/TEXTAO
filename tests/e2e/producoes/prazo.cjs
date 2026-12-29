// O prazo e o prazo sugerido.
const { escolherNoBalao, valorDoBalao, opcoesDoBalao } = require('../coerencia.cjs');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { visualizacao, CAPTURAS, COMPUTADOR, DIA, EDU, LIA, abrir, assentou, calmo, capturarOCardEm, umCalendarioSoNaLinhaDoPrazo, card, cardDe, coluna, devices, dm, ladoALado, nomeDoDia, semRolagemDeLado, textos, pedirNaPraca } = require('./comum.cjs');
const { esquemasDaRodada, temasDaRodada } = require('../variantes.cjs');

/**
 * #222, o prazo da Produção: o deadline de verdade, com dia e hora, separado da exibição. #217: no card, o prazo só
 * aparece quando existe (sem o "sem prazo" e sem a exibição, que ficam no card aberto). A Lia, Designer, não define (o
 * prazo é texto, não botão). Como Produtora do design, abre o card e clica no prazo dele: o balão do prazo (o BalaoDeEscolha, sem a busca): as horas sugeridas e a outra, os próximos dias seguidos
 * (#293: com o domingo) e "outra data" e, no pé, a exibição. Escolhe 15h e um dia: o card mostra
 * "prazo <dia> · 15h" na hora, e a caixinha do desfazer volta ao "sem prazo". Define de novo (às 18h, a hora de
 * sempre), recarrega e o prazo fica; "Tirar o prazo" tira. O prazo que passou deixa o card atrasado (o prazo em
 * vermelho), e a exibição nunca atrasa nada. O Trello só recebe o due do card, com o dia e a hora (tirar limpa). A outra
 * hora é um campo de 24h ("16h30" vira "16:30"). No celular, o balão cabe na tela.
 */
async function oPrazo(navegador, url, chamadasAoTrello, db) {
  const CAP = process.env.CAPTURAS_DO_PRAZO || CAPTURAS;
  const foto = async (p, nome) => {
    if (!CAP) return;
    mkdirSync(CAP, { recursive: true });
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(CAP, `${nome}.png`) });
  };
  const papelDaLia = db.prepare('SELECT papel FROM usuarios WHERE email = ?').get(LIA)?.papel ?? 'designer';
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%'").run();
  // #293: o balão de sempre, sem o prazo sugerido (que tem o passo dele, oPrazoSugerido): as entregues saem do histórico
  // do prazo enquanto este passo roda (a etapa de mentira só aqui, e volta no fim)
  const historico = db.prepare("SELECT id FROM producoes WHERE etapa = 'entregue'").all().map((l) => l.id);
  for (const id of historico) db.prepare("UPDATE producoes SET etapa = 'arquivada' WHERE id = ?").run(id);
  // a Designer não define: o prazo é texto
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, o card não mostra prazo nem a exibição');
    assert.equal(await p.getByText('sem prazo').count(), 0, 'nada de "sem prazo" no card');
    db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Festa na Praça%'").run('2030-01-02T15:00:00.000Z');
    await p.reload();
    await festa.locator('.prod-prazo').waitFor();
    assert.equal(await festa.locator('button.prod-prazo').count(), 0, 'a Designer não define o prazo');
    db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
    await ctx.close();
  }
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, nada no card');
    // sem prazo, define-se no card aberto, onde a exibição fica à parte
    const abrirOCard = async () => {
      await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
      await p.locator('.card-aberto').waitFor();
      await calmo(p);
    };
    // pelo × (o Esc também fecharia a caixinha do desfazer)
    const fecharOCard = async () => {
      await p.locator('.card-aberto .card-aberto-fechar').click();
      await p.locator('.card-aberto').waitFor({ state: 'detached' });
    };
    await abrirOCard();
    const painel = p.locator('.card-aberto');
    // #441: a linha PRAZO da ficha, sem o "vai ao ar"; sem prazo, "sem prazo", que abre o balão para quem define
    assert.equal(await painel.locator('.prazo-exibe').count(), 0, 'sem o "vai ao ar" no card aberto');
    await painel.locator('.cu-linha-prazo').getByRole('button', { name: 'sem prazo' }).click();
    const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
    await balao.waitFor();
    assert.equal(await balao.locator('.cfg-escolher-busca').count(), 0, 'o balão do prazo não tem a busca');
    // a hora é uma escolha só, com o campo da outra hora embaixo das opções
    const hora = balao.locator('.prazo-horas');
    assert.equal(await valorDoBalao(hora), '18h', 'sem prazo, a hora de sempre');
    assert.deepEqual(await opcoesDoBalao(hora), ['12h', '15h', '18h', '20h']);
    assert.equal(await balao.count(), 1, 'o Esc fecha só o balão da hora');
    // #293: os sete dias seguidos (com o domingo) e "outra data", o calendário do mês
    assert.equal(await balao.locator('li button').count(), 8, 'os próximos sete dias e "outra data"');
    // no sábado e no domingo, o "hoje" leva a etiqueta "plantão" (#293): o teste vale em qualquer dia da semana
    assert.match((await balao.locator('li button .n').first().textContent()).trim(), /^hoje(plantão)?$/);
    assert.equal((await balao.locator('li button .n').last().textContent()).trim(), 'outra data');
    // #293: sem a frase de antes ("Sem prazo, o card não atrasa."); no pé, só a exibição
    assert.match(await balao.locator('.prazo-pe').textContent(), /^exibe/);
    // a outra hora em 24h, no padrão do app (nunca "06:00 PM", o seletor do navegador)
    const daHora = p.locator('.escolha-no-balao-lista');
    const outra = daHora.getByRole('textbox', { name: 'Outra hora' });
    const abrirAHora = async () => {
      await p.waitForTimeout(300);
      await hora.locator('.escolha-no-balao').click();
      await outra.waitFor();
    };
    await abrirAHora();
    assert.equal(await daHora.locator('.cfg-escolher-busca input').count(), 1, 'um campo só, sem a busca');
    assert.equal(await outra.evaluate((e) => e === document.activeElement), false, 'o campo não ganha o foco sozinho');
    // Enter: "1530" vale e fecha a lista; a inválida volta à anterior, com a lista aberta
    await outra.fill('1530');
    await outra.press('Enter');
    await daHora.waitFor({ state: 'detached' });
    assert.equal(await balao.count(), 1, 'o balão do prazo fica');
    assert.equal(await valorDoBalao(hora), '15h30');
    await abrirAHora();
    await outra.fill('99');
    await outra.press('Enter');
    assert.equal(await outra.inputValue(), '');
    assert.equal(await valorDoBalao(hora), '15h30');
    // Esc descarta e fecha só o balão da hora
    await outra.fill('20h');
    await outra.press('Escape');
    await daHora.waitFor({ state: 'detached' });
    assert.equal(await balao.count(), 1);
    assert.equal(await valorDoBalao(hora), '15h30');
    // o Tab e o clique fora (no título do balão do prazo) aplicam
    await abrirAHora();
    await outra.fill('16.45');
    await outra.press('Tab');
    assert.equal(await valorDoBalao(hora), '16h45');
    await outra.fill('9h');
    await balao.locator('.cfg-escolher-titulo').click();
    await daHora.waitFor({ state: 'detached' });
    assert.equal(await valorDoBalao(hora), '9h');
    await escolherNoBalao(hora, { label: '15h' });
    assert.equal(await valorDoBalao(hora), '15h');
    await foto(p, `09-prazo-${nome}`);
    const dia = balao.locator('li button').nth(2);
    const rotulo = `${await nomeDoDia(dia)} · 15h`;
    await dia.click();
    await balao.waitFor({ state: 'detached' });
    await festa.locator('.prod-prazo', { hasText: `prazo ${rotulo}` }).waitFor();
    await p.locator('.desfazer', { hasText: 'Prazo de' }).waitFor();
    await foto(p, `09-prazo-${nome}-definido`);
    // o desfazer tira o prazo: o card não mostra mais nada
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await festa.locator('.prod-prazo').waitFor({ state: 'detached' });
    // de novo, às 18h (a hora de sempre), no card aberto; recarregar mantém
    await painel.locator('.cu-linha-prazo').getByRole('button', { name: 'sem prazo' }).click();
    await abrirAHora();
    await outra.fill('1915');
    const semPrazo = await balao.locator('li button').nth(1).boundingBox();
    await p.mouse.click(semPrazo.x + semPrazo.width - 14, semPrazo.y + semPrazo.height / 2);
    await balao.waitFor({ state: 'detached' });
    await festa.locator('.prod-prazo', { hasText: '· 19h15' }).waitFor({ timeout: 5000 });
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await festa.locator('.prod-prazo').waitFor({ state: 'detached' });
    await painel.locator('.cu-linha-prazo').getByRole('button', { name: 'sem prazo' }).click();
    await balao.locator('li button').nth(1).click();
    await festa.locator('.prod-prazo', { hasText: '· 18h' }).waitFor();
    await fecharOCard();
    await assentou(p);
    await p.reload();
    await festa.locator('.prod-prazo', { hasText: '· 18h' }).waitFor();
    // a outra hora escrita ("16h30") muda o prazo que já existe, com o balão aberto
    await festa.locator('button.prod-prazo').click();
    await abrirAHora();
    await outra.fill('16h30');
    await outra.press('Enter');
    await festa.locator('.prod-prazo', { hasText: '· 16h30' }).waitFor();
    assert.equal(await valorDoBalao(hora), '16h30');
    // o escrito e o clique fora dos dois balões: vale
    await abrirAHora();
    await outra.fill('1715');
    await p.mouse.click(5, 5);
    await balao.waitFor({ state: 'detached' });
    await festa.locator('.prod-prazo', { hasText: '· 17h15' }).waitFor();
    await festa.locator('button.prod-prazo').click();
    // o escrito e um dia, apertando e soltando sem intervalo: o dia leva a hora escrita
    await abrirAHora();
    await outra.fill('1915');
    const terceiro = balao.locator('li button').nth(3);
    const comAHora = `${await nomeDoDia(terceiro)} · 19h15`;
    const caixaDoDia = await terceiro.boundingBox();
    await p.mouse.click(caixaDoDia.x + caixaDoDia.width - 14, caixaDoDia.y + caixaDoDia.height / 2);
    await balao.waitFor({ state: 'detached' });
    await p.waitForTimeout(1200);
    await festa.locator('.prod-prazo', { hasText: `prazo ${comAHora}` }).waitFor({ timeout: 5000 });
    await festa.locator('button.prod-prazo').click();
    // o escrito e, em seguida, uma opção: vale a opção, e a lista não muda no meio do toque
    await abrirAHora();
    await outra.fill('1015');
    await daHora.locator('li button[data-valor="18:00"]').click({ delay: 120 });
    await daHora.waitFor({ state: 'detached' });
    assert.equal(await valorDoBalao(hora), '18h');
    await festa.locator('.prod-prazo', { hasText: '· 18h' }).waitFor();
    // com prazo, o balão tem "Tirar o prazo"; sem ele, o card não mostra prazo
    await balao.getByRole('button', { name: 'Tirar o prazo' }).click();
    await festa.locator('.prod-prazo').waitFor({ state: 'detached' });
    // o prazo que passou: atrasou (em vermelho); a exibição, que é depois, não muda nada
    db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Show da Noite%'").run(new Date(Date.now() - 3_600_000).toISOString());
    await p.reload();
    const show = cardDe(p, 'Show da Noite');
    await show.locator('.prod-prazo.passou').waitFor();
    const [vermelho, falta] = await show.locator('.prod-prazo.passou b').evaluate((b) => [getComputedStyle(b).color, getComputedStyle(document.documentElement).getPropertyValue('--falta').trim()]);
    assert.ok(vermelho && falta, `o prazo atrasado em vermelho (${vermelho})`);
    assert.equal(await cardDe(p, 'Festa na Praça').locator('.prod-prazo.passou').count(), 0, 'sem prazo, nunca atrasa');
    await foto(p, `09-prazo-${nome}-atrasou`);
    db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Show da Noite%'").run();
    // o Trello só recebe: o due do card com o dia e a hora do prazo (15h de São Paulo é 18h UTC), e tirar limpa
    const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
    assert.ok(escritas.length && escritas.every((c) => c.startsWith(`PUT /cards/${card(2)} ?due=`)), `só o due da Festa vai ao Trello (${escritas.join(' | ')})`);
    assert.ok(escritas.some((c) => c.endsWith('T18:00:00.000Z')) && escritas.some((c) => c.endsWith('T19:30:00.000Z')) && escritas.at(-1).endsWith('due=null'), `o due com a hora, e limpo ao tirar (${escritas.join(' | ')})`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // no celular: o balão cabe na tela, sem rolar para o lado (no card com prazo, o prazo é o botão)
  db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Festa na Praça%'").run('2030-01-02T15:00:00.000Z');
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await festa.locator('button.prod-prazo').scrollIntoViewIfNeeded();
    await festa.locator('button.prod-prazo').click();
    const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
    await balao.waitFor();
    const caixa = await balao.boundingBox();
    assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= 390, `o balão cabe na tela (${caixa.x}, ${caixa.width})`);
    await semRolagemDeLado(p, 'o balão do prazo no celular');
    await foto(p, '09-prazo-celular');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const id of historico) db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE id = ?").run(id);
  db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(papelDaLia, LIA);
  console.log('ok: o prazo da Produção (#222): só quem define clica; o balão com as horas e os dias; na hora, com o desfazer; fica ao recarregar; tirar; o atrasou só do prazo; a exibição à parte; o due no Trello com a hora; a outra hora em 24h; no celular, cabe');
}

/** As telas de toque do balão do prazo: nas quatro primeiras ele cabe inteiro; na última, baixa, a lista rola. */
const TELAS_DO_BALAO = [[390, 844], [390, 660], [360, 640], [601, 900], [820, 1180], [844, 390]];

/** O balão do prazo, com a sugestão (9 opções) e sem ela (8, com o "Tirar o prazo"): dentro da tela, cada opção com 44 px
    e todas à vista; sem altura, a lista rola até a última e o pé dela esmaece enquanto há mais. O prazo volta à sugestão. */
async function oBalaoNaTela(p, painel, sugerido) {
  const antes = p.viewportSize();
  const conferir = async (quantas, abrir) => {
    for (const [width, height] of TELAS_DO_BALAO) {
      const onde = `${width}x${height}, ${quantas} opções`;
      await p.setViewportSize({ width, height });
      await abrir().tap();
      const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
      await balao.waitFor();
      await p.waitForTimeout(300);
      const medir = () =>
        balao.evaluate((b) => {
          const lista = b.querySelector('ul');
          const [caixa, l, ultima] = [b, lista, lista.querySelector('li:last-child button')].map((e) => e.getBoundingClientRect());
          return { topo: caixa.top, pe: caixa.bottom, janela: innerHeight, opcoes: [...lista.querySelectorAll('button')].map((e) => Math.round(e.getBoundingClientRect().height)), rola: lista.scrollHeight > lista.clientHeight + 1, haMais: lista.hasAttribute('data-mais-depois'), ultimaAVista: ultima.bottom <= l.bottom + 1 };
        });
      const m = await medir();
      assert.equal(m.opcoes.length, quantas, onde);
      assert.ok(m.topo >= 0 && m.pe <= m.janela, `${onde}: o balão cabe na tela (${m.topo} a ${m.pe} de ${m.janela})`);
      assert.ok(m.opcoes.every((h) => h >= 44), `${onde}: cada opção com 44 px (${m.opcoes})`);
      assert.equal(m.rola, height < 500, `${onde}: só a tela baixa rola a lista`);
      assert.equal(m.haMais, m.rola, `${onde}: o sinal de que há mais`);
      if (m.rola) {
        await balao.locator('ul').evaluate((u) => (u.scrollTop = u.scrollHeight));
        await p.waitForTimeout(100);
        const fim = await medir();
        assert.ok(fim.ultimaAVista && !fim.haMais, `${onde}: a última opção se alcança`);
        // ida e volta pelo calendário: o teto é refeito para o que está na tela, e é a lista que rola
        await balao.locator('li button', { hasText: 'outra data' }).tap();
        await balao.locator('.prazo-calendario').waitFor();
        await p.waitForTimeout(200);
        await balao.locator('.prazo-calendario-voltar').tap();
        await balao.locator('.prazo-calendario').waitFor({ state: 'detached' });
        await p.waitForTimeout(300);
        const volta = await medir();
        assert.ok(volta.rola && volta.haMais && volta.pe <= volta.janela, `${onde}: de volta do calendário, a lista rola (${JSON.stringify(volta)})`);
        assert.equal(await balao.getAttribute('data-com-teto'), null, `${onde}: de volta do calendário, sem o teto no balão todo`);
      } else assert.ok(m.ultimaAVista, `${onde}: tudo à vista`);
      await p.keyboard.press('Escape');
      await balao.waitFor({ state: 'detached' });
    }
  };
  await conferir(9, () => painel.getByRole('button', { name: 'outro dia' }));
  await p.setViewportSize(antes);
  await sugerido.tap();
  const definido = painel.locator('.cu-linha button.prod-prazo.definir');
  await definido.waitFor();
  // a caixinha dura 8 s (PRAZO_DO_DESFAZER) e as seis telas passam disso numa máquina lenta: o desfazer vem já
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).tap();
  await sugerido.waitFor();
  await sugerido.tap();
  await definido.waitFor();
  await conferir(8, () => definido);
  await p.setViewportSize(antes);
  await definido.tap();
  await p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ }).getByRole('button', { name: 'Tirar o prazo' }).tap();
  await sugerido.waitFor();
}

/**
 * #293, o prazo sugerido pela exibição: com três entregues do SP (2 dias antes de ir ao ar) no histórico, o card aberto
 * da Festa (sem prazo) mostra, no lugar do "definir o prazo", a proposta tracejada (a dica "Sugerido pela exibição");
 * nada vai ao Trello até alguém aceitar. O calendário ao lado abre o balão: a sugestão no topo, com a marca "sugerido";
 * os sete dias seguidos, com o domingo; o sábado e o domingo com o "plantão"; a data à direita só no "hoje" e no
 * "amanhã"; sem a frase de antes. "outra data" troca a lista pelo calendário do mês, com as setas: um dia do mês que vem
 * vira o prazo (e o desfazer volta à sugestão). Um toque na sugestão aceita: vira o prazo, com a caixinha do desfazer, e
 * o due do card no Trello recebe o mesmo. As duas visões (o Produtor do design e o Produtor da edição), no computador e
 * no celular, claro e escuro; o Pedido avulso (a exibição da claquete escrita) e o card aberto pelas Demandas do Hoje.
 */
async function oPrazoSugerido(navegador, url, chamadasAoTrello, db) {
  const PASTA = process.env.CAPTURAS_293 || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome, cheia = false) => {
    if (!PASTA) return;
    await p.waitForTimeout(350);
    await p.mouse.move(2, 2);
    await p.screenshot({ path: join(PASTA, `${nome}.png`), fullPage: cheia });
  };
  const papelDaLia = db.prepare('SELECT papel FROM usuarios WHERE email = ?').get(LIA)?.papel ?? 'designer';
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'produtor-edicao', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'produtor-edicao'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE usuarios SET papel = 'produtor', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  // o histórico: três entregues do SP, cada uma às 12h de São Paulo, 2 dias antes de ir ao ar
  const diaSP = (n) => new Date(Date.now() + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const em = new Date().toISOString();
  const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, arquivada, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, 1, ?, ?)");
  for (const n of [1, 2, 3]) inserir.run(`historico-293-${n}`, `Antiga ${n}`, `${diaSP(-20 - n)}T15:00:00.000Z`, diaSP(-18 - n), em, em);
  const abrirAFesta = async (p, tocar) => {
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await tocar(sp);
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await tocar(festa);
    const painel = p.locator('.card-aberto');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
    return painel;
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        chamadasAoTrello.splice(0);
        const painel = await abrirAFesta(p, tocar);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const sugerido = painel.locator('.cu-linha button.prod-prazo.sugerido');
        await sugerido.waitFor();
        assert.equal(await sugerido.getAttribute('data-dica'), 'Sugerido pela exibição');
        assert.match((await sugerido.textContent()).replace(/\s+/g, ' ').trim(), /^prazo (hoje|amanhã|[a-zá]{3} \d{1,2}\/\d{1,2}) · 18h$/, `${nome}: a sugestão no lugar do "definir o prazo"`);
        assert.equal(await painel.getByRole('button', { name: 'definir o prazo' }).count(), 0, `${nome}: sem o "definir o prazo"`);
        assert.equal(await sugerido.evaluate((b) => getComputedStyle(b).borderTopStyle), 'dashed', `${nome}: a sugestão tracejada`);
        // o calendário só no começo da linha; o botão do balão diz o que faz, em texto (nunca um segundo calendário solto)
        await umCalendarioSoNaLinhaDoPrazo(painel, `${nome}: a sugestão`);
        assert.equal(await painel.getByRole('button', { name: 'outro dia' }).count(), 1, `${nome}: o botão "outro dia" ao lado da sugestão`);
        assert.equal(await painel.getByText(/diárias?/i).count(), 0, `${nome}: sem as diárias no card`);
        await semRolagemDeLado(p, `${nome}: a sugestão`);
        if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-sugestao.png`));
        // o balão, pelo calendário ao lado: a sugestão no topo
        await tocar(painel.getByRole('button', { name: 'outro dia' }));
        const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
        await balao.waitFor();
        const itens = balao.locator('li button');
        assert.equal(await itens.count(), 9, `${nome}: a sugestão, os sete dias e "outra data"`);
        assert.equal((await itens.first().locator('.cfg-escolher-marca').textContent()).trim(), 'sugerido');
        assert.equal(await balao.locator('.cfg-escolher-marca', { hasText: 'plantão' }).count(), 2, `${nome}: o plantão no sábado e no domingo`);
        assert.equal(await balao.locator('li .nota').count(), 2, `${nome}: a data à direita só no "hoje" e no "amanhã"`);
        assert.equal(await balao.getByText('Sem prazo, o card não atrasa.').count(), 0, `${nome}: sem a frase`);
        const caixa = await balao.boundingBox();
        assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= p.viewportSize().width, `${nome}: o balão cabe na tela`);
        await foto(p, `${nome}-balao`);
        // o calendário do mês, para os prazos longos
        await tocar(balao.locator('li button', { hasText: 'outra data' }));
        await balao.locator('.prazo-calendario').waitFor();
        await tocar(balao.getByRole('button', { name: 'Próximo mês' }));
        await foto(p, `${nome}-calendario`);
        if (funcao === 'designer' && tela === 'computador' && tema === 'light') {
          // um dia do mês que vem vira o prazo; o desfazer volta à sugestão
          const mes = await balao.locator('.prazo-calendario-mes').textContent();
          await balao.locator('.prazo-calendario-dia', { hasText: /^15$/ }).click();
          await balao.waitFor({ state: 'detached' });
          const definido = painel.locator('.cu-linha .prod-prazo:not(.sugerido)');
          await definido.waitFor();
          assert.match(await definido.textContent(), /15\/\d{1,2} · 18h/, `o dia 15 de ${mes} vira o prazo`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await sugerido.waitFor();
          // um toque aceita a sugestão: o prazo, a caixinha do desfazer e o due no Trello
          chamadasAoTrello.splice(0);
          const texto = (await sugerido.locator('b').textContent()).trim();
          await sugerido.click();
          await painel.locator('.cu-linha .prod-prazo.definir', { hasText: texto }).waitFor();
          await p.locator('.desfazer', { hasText: 'Prazo de' }).waitFor();
          await foto(p, `${nome}-aceito`);
          const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
          assert.equal(escritas.length, 1, `o aceito vai ao Trello uma vez (${escritas.join(' | ')})`);
          assert.match(escritas[0], new RegExp(`^PUT /cards/${card(2)} \\?due=\\d{4}-\\d{2}-\\d{2}T21:00:00\\.000Z$`), 'o due do card recebe o prazo aceito (18h de São Paulo)');
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await sugerido.waitFor();
        } else {
          await p.keyboard.press('Escape');
          await balao.waitFor({ state: 'detached' });
          // a sugestão sozinha não vai ao Trello
          assert.deepEqual(chamadasAoTrello.filter((c) => !c.startsWith('GET') && c.includes('due=')), [], `${nome}: a sugestão não vai ao Trello`);
        }
        if (funcao === 'designer' && celular && tema === 'light') await oBalaoNaTela(p, painel, sugerido);
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA)
    for (const tela of ['computador', 'celular'])
      for (const tema of temasDaRodada()) await ladoALado(navegador, PASTA, `${tela}-${tema}-sugestao`, [`designer-${tela}-${tema}-sugestao`, `editor-${tela}-${tema}-sugestao`]);

  // o Pedido avulso: a exibição da claquete escrita pela pessoa sugere o prazo, pela mesma peça
  db.prepare('DELETE FROM rascunhos_do_pedido').run();
  for (const tema of esquemasDaRodada()) {
    const n = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const kanban = visualizacao(p, 'kanban');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    await p.waitForLoadState('networkidle');
    const painel = await pedirNaPraca(p, 'SP');
    assert.equal(await valorDoBalao(painel.locator('.pedido-pracas-lugar')), 'SP');
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`ESTREIA DA SEMANA ${dm(6)} SP`);
    await painel.getByRole('button', { name: '+ arte' }).click();
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta');
    await p.keyboard.press('Enter');
    const sugerido = painel.locator('.cu-linha button.prod-prazo.sugerido');
    await sugerido.waitFor();
    await p.keyboard.press('Escape');
    await p.mouse.move(2, 2);
    await foto(p, `pedido-computador-${n}-sugestao`);
    const texto = (await sugerido.locator('b').textContent()).trim();
    await sugerido.click();
    await painel.locator('.cu-linha .prod-prazo.definir', { hasText: `prazo ${texto}` }).waitFor();
    await foto(p, `pedido-computador-${n}-aceito`);
    assert.deepEqual(erros, []);
    await ctx.close();
    db.prepare('DELETE FROM rascunhos_do_pedido').run();
  }

  // as Demandas do Hoje (#561, 48e30bf2) são o card leve das Produções (#520, 3c384f2f), que só mostra o prazo que
  // existe: a sugestão fica no card aberto, e o prazo aceito ali aparece no card
  db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]', etapa = 'produzindo' WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const [tela, opcoes] of TELAS)
    for (const tema of esquemasDaRodada()) {
      const n = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const tocar = (l) => (tela === 'celular' ? l.tap() : l.click());
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/');
      const item = p.locator('[data-bloco="meus"] .prod-card', { has: p.locator('.prod-claquete', { hasText: 'Festa na Praça' }) });
      await item.waitFor();
      assert.equal(await item.locator('.prod-prazo').count(), 0, `${n}: sem prazo, o card das Demandas não mostra prazo nem sugestão`);
      await item.scrollIntoViewIfNeeded();
      await foto(p, `hoje-${n}-sem-prazo`);
      await semRolagemDeLado(p, `o Hoje ${n}`);
      await tocar(item.locator('.prod-claquete'));
      const sugerido = p.locator('.card-aberto button.prod-prazo.sugerido');
      await sugerido.waitFor();
      await foto(p, `hoje-${n}-sugestao-no-card`);
      if (tela === 'computador' && tema === 'light') {
        const texto = (await sugerido.locator('b').textContent()).trim();
        await sugerido.click();
        // o prazo aceito, e não a proposta tracejada com o mesmo texto
        await item.locator('.prod-prazo:not(.sugerido)', { hasText: texto }).waitFor();
        assert.equal(await item.locator('.prod-prazo.sugerido').count(), 0, `${n}: depois de aceito, sem a proposta no card`);
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await sugerido.waitFor();
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  db.prepare("UPDATE producoes SET designers = '[]', etapa = 'entrada', prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("DELETE FROM producoes WHERE id LIKE 'historico-293-%'").run();
  db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(papelDaLia, LIA);
  console.log('ok: o prazo sugerido (#293): a proposta tracejada no card aberto (as duas visões, também o aberto pelo Hoje) e no pedido; o balão com a sugestão no topo, o domingo, o plantão e o calendário do mês; aceitar vai ao due do Trello; o desfazer volta à sugestão');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['oPrazo', (c) => oPrazo(c.navegador, c.url, c.chamadasAoTrello, c.db)],
  ['oPrazoSugerido', (c) => oPrazoSugerido(c.navegador, c.url, c.chamadasAoTrello, c.db)],
];

module.exports = { passos, funcoes: { oPrazo, oPrazoSugerido } };
