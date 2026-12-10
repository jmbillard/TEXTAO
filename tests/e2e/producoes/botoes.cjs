// Os botões, o arrastar e desfazer e o recolher.
const assert = require('node:assert/strict');
const { itensDoMenuDoCard } = require('../coerencia.cjs');
const { COMPUTADOR, DEDO, EDU, INDO, LIA, RUI, abrir, abrirAsPracas, arrastar, artesDoCard, assentou, calmo, capturar, capturarOCard, card, cardDe, claquetes, coluna, contas, contasRecolhido, designersDe, devices, dm, frasesDoTempo, gravarMovimento, ha, leiturasDaLista, medidasDosBlocos, movimento, mudarNoCard, quieta, recolhidos, semAsLeituras, semRolagemDeLado, textos } = require('./comum.cjs');

async function osBotoes(navegador, url, chamadasAoTrello) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await p.locator('.prod-sem-ligacao').count(), 0, 'a Lia está ligada a um designer');
  // #402: no computador, sem as setas nem o "Produzir" (o card muda arrastando e com ← e →): o "+" pega da Entrada e
  // entra junto em Produzindo; no Entregue, nada (as setas do celular ficam em noCelular)
  assert.equal(await p.locator('.prod-blocos .prod-mudar').count(), 0, 'no computador, sem as setas');
  assert.deepEqual(await coluna(p, 'SP', 'entrada').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Pegar Festa na Praça', 'Pegar Show da Noite', 'Pegar Cozinha de Vó']);
  assert.deepEqual(await coluna(p, 'G5', 'produzindo').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Entrar junto em Novela Sinfonia']);
  assert.equal(await coluna(p, 'G5', 'entregue').locator('.prod-pegar').count(), 0, 'no Entregue, sem o "+"');

  // "Produzir": o card vai para Produzindo com a Lia; no Trello, a Lia entra no card (o card fica na lista). A Produzindo,
  // fina, se abre deslizando (#159), e o card desliza para ela
  const produzindoSP = coluna(p, 'SP', 'produzindo');
  assert.ok((await produzindoSP.evaluate((c) => c.getBoundingClientRect().width)) < 50, 'a Produzindo do SP, vazia, é fina');
  await gravarMovimento(p);
  await mudarNoCard(p, cardDe(p, 'Festa na Praça'), 'produzindo');
  await assentou(p);
  const aberta = await produzindoSP.evaluate((c) => c.getBoundingClientRect().width);
  const abrindo = await movimento(p);
  assert.ok(abrindo.includes('transição grid-template-columns prod-colunas') && aberta > 100, `com o Produzir, a Produzindo se abre deslizando (${abrindo} → ${aberta}px)`);
  assert.ok(abrindo.some((m) => m.startsWith('deslize card Festa na Praça')), `o card desliza para a Produzindo (${abrindo})`);
  await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
  assert.deepEqual(await contas(p, 'SP'), [2, 1, 0]);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Lia Moraes');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello.splice(0), [`POST /cards/${card(2)}/idMembers ?value=membroLia`]);
  await capturar(p, '04-producoes-produzir');

  // o Trello recusa: a tela volta atrás e mostra o motivo
  await mudarNoCard(p, cardDe(p, 'Show da Noite'), 'produzindo');
  const recusa = p.locator('.prod-recusa');
  await recusa.waitFor();
  assert.match(await recusa.textContent(), /Show da Noite.*Trello recusou.*Nada mudou/s);
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`]);
  assert.deepEqual(await contas(p, 'SP'), [2, 1, 0]);
  chamadasAoTrello.splice(0);
  await capturar(p, '05-producoes-trello-recusou');
  await recusa.locator('button').click();
  assert.equal(await recusa.count(), 0);

  // voltar para a Entrada: de Produzindo (a Lia não estava: os outros ficam) e de Entregue (o card sai da saída)
  await mudarNoCard(p, cardDe(p, 'Novela Sinfonia'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  assert.equal(await designersDe(cardDe(p, 'Novela Sinfonia')), 'Dora Lima, Enzo Prado');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  // #362: a ida à entrada põe o card em 2º (entre o 1º, na pos 4096, e o 2º, na 8192), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/entradaG5/cards'], 'o Voltar de Entregue lê a entrada uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`DELETE /cards/${card(4)}/idMembers/membroLia`, `PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`, `DELETE /cards/${card(5)}/idMembers/membroLia`]);
  // #362: desfazer a volta de Entregue devolve o card à saída também em 2º (a saída do G5 está vazia: vai para o fim)
  const caixinhaDaVolta = p.locator('.desfazer', { hasText: 'Jogo Final' });
  await caixinhaDaVolta.waitFor();
  await caixinhaDaVolta.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaG5/cards'], 'o desfazer da volta lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=saidaG5&pos=bottom`]);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`, `DELETE /cards/${card(5)}/idMembers/membroLia`]);

  // a Produção sem card: só no PROMeiro
  await mudarNoCard(p, cardDe(p, 'Cozinha de Vó'), 'produzindo');
  await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Cozinha de Vó' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello, [], 'a Produção sem card não vai ao Trello');

  // recarregada, a tela mostra o que o PROMeiro guardou
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await claquetes(p, 'SP', 'produzindo'), [`Cozinha de Vó ${dm(1)} SP`, `Festa na Praça ${dm(3)} SP`]);
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  console.log('ok: os botões: Produzir, Voltar para a Entrada (de Produzindo e de Entregue), a recusa do Trello desfeita na tela, a sem card só no PROMeiro');

  // #382: "Entregar" com arte faltando entrega sem aviso (Entregue vale como pronto): o card vai para Entregue e, no
  // Trello, só para a saída da praça; o checklist do card não é marcado
  const festaNoSP = cardDe(p, 'Festa na Praça');
  // #402: em Produzindo, a lista das artes (a contagem no rótulo dela)
  assert.equal(await festaNoSP.locator('.prod-lista-artes ul').getAttribute('aria-label'), '1 arte');
  await mudarNoCard(p, festaNoSP, 'entregue');
  await coluna(p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // o card entregue não mostra a contagem (#402: numa linha só, sem as artes)
  assert.equal(await cardDe(p, 'Festa na Praça').locator('.prod-artes, .prod-lista-artes').count(), 0);
  // #348: o card vai em 2º na saída do SP (entre o 1º, na pos 16384, e o 2º, na 32768), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaSP/cards'], 'o Entregar lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(2)} ?idList=saidaSP&pos=24576`]);
  // #382: o card aberto da entregue, sem a contagem das artes, na visão da designer e na do editor
  await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
  const abertaDaFesta = p.getByRole('dialog');
  await abertaDaFesta.locator('.cu-secao, section').first().waitFor();
  await assentou(p);
  assert.equal(await abertaDaFesta.locator('#cu-artes .cu-conta, [data-secao="artes"] .cu-conta').count(), 0, 'o card aberto entregue sem a contagem');
  await capturarOCard(p, 'card-382-designer-computador-claro');
  await p.keyboard.press('Escape');
  await abertaDaFesta.waitFor({ state: 'detached' });
  for (const [quem, email, opcoes] of [
    ['editor-computador-claro', EDU, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' }],
    ['designer-celular-escuro', LIA, { ...devices['iPhone 13'], colorScheme: 'dark' }],
    ['editor-celular-escuro', EDU, { ...devices['iPhone 13'], colorScheme: 'dark' }],
  ]) {
    const outro = await abrir(navegador, url, opcoes, '#/designer/producoes', { email });
    await outro.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await abrirAsPracas(outro.p, ['SP'], quem.includes('celular'));
    await cardDe(outro.p, 'Festa na Praça').locator('.prod-claquete').click();
    await outro.p.getByRole('dialog').locator('.cu-secao, section').first().waitFor();
    await assentou(outro.p);
    await capturarOCard(outro.p, `card-382-${quem}`);
    await outro.ctx.close();
  }
  // abrir o card só lê o checklist dele (#255)
  assert.deepEqual(chamadasAoTrello.splice(0).filter((c) => !c.startsWith('GET ')), [], 'abrir o card não escreve no Trello');
  // a sem card, sem a lista de artes: entregue direto, sem aviso, só no PROMeiro
  await mudarNoCard(p, cardDe(p, 'Cozinha de Vó'), 'entregue');
  await coluna(p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Cozinha de Vó' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello, [], 'a entrega sem card não vai ao Trello');
  assert.deepEqual(await contas(p, 'SP'), [1, 0, 2]);
  // as divisórias por dia: as duas, entregues hoje
  assert.deepEqual(await textos(coluna(p, 'SP', 'entregue').locator('.prod-dia-nome')), ['hoje']);
  await capturar(p, '09-producoes-entregues');
  // recarregada, as duas ficam no Entregue
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await claquetes(p, 'SP', 'entregue'), [`Cozinha de Vó ${dm(1)} SP`, `Festa na Praça ${dm(3)} SP`]);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: Entregar: sem aviso de arte faltando e sem a contagem no entregue (#382), o card na saída da praça, a sem card só no PROMeiro');

  // no celular, os botões no tamanho do dedo
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(cel.p);
  const alturas = await cel.p.locator('.prod-mudar').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(alturas.length > 0 && alturas.every((h) => h >= DEDO), `no celular, os botões têm 44px (${alturas})`);
  await semRolagemDeLado(cel.p, 'celular com os botões');
  await capturar(cel.p, '06-producoes-celular-botoes');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: celular: os botões com 44px');

  // quem não está ligado a um designer: vê a tela, sem os botões, e a explicação
  const rui = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await rui.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.match(await rui.p.locator('.prod-sem-ligacao').textContent(), /cadastro de designer.*administrador/s);
  assert.equal(await rui.p.locator('.prod-mudar, .prod-pegar').count(), 0, 'sem os botões e sem o "+"');
  await capturar(rui.p, '07-producoes-sem-ligacao');
  assert.deepEqual(rui.erros, []);
  await rui.ctx.close();
  console.log('ok: sem a ligação com o designer: a tela sem os botões, com a explicação');
}

async function arrastarEDesfazer(navegador, url, chamadasAoTrello, trelloFalso) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  const novela = () => cardDe(p, 'Novela Sinfonia');
  assert.equal(await novela().getAttribute('draggable'), 'true', 'no computador, o card se arrasta');
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);

  // arrastar da Entrada para Produzindo é pegar: no ar, só as colunas do bloco dele para onde ele pode ir ficam marcadas.
  // A Produzindo, fina, se abre ao começar o arrasto (#159), e o contorno da coluna-alvo fica por cima do nome dela
  const produzindoG5 = coluna(p, 'G5', 'produzindo');
  assert.ok(await produzindoG5.evaluate((c) => c.classList.contains('fina') && c.getBoundingClientRect().width < 50), 'a Produzindo vazia, fina');
  await arrastar(p, novela(), produzindoG5, async () => {
    assert.ok(await produzindoG5.evaluate((c) => !c.classList.contains('fina') && c.getBoundingClientRect().width > 100), 'com o card no ar, a Produzindo se abre');
    const contorno = await produzindoG5.evaluate((c) => {
      const depois = getComputedStyle(c, '::after');
      const h3 = getComputedStyle(c.querySelector('h3'));
      return { sombra: depois.boxShadow, camada: Number(depois.zIndex) >= Number(h3.zIndex), cobre: depois.position === 'absolute' && depois.top === '0px' };
    });
    assert.ok(/inset/.test(contorno.sombra) && contorno.camada && contorno.cobre, `o contorno da coluna-alvo por cima do nome, sem corte (${JSON.stringify(contorno)})`);
    const marcadas = await p.locator('.prod-coluna.aceita').evaluateAll((cs) => cs.map((c) => `${c.closest('.prod-bloco').dataset.praca} ${c.dataset.coluna}${c.classList.contains('sobre') ? ' (sobre)' : ''}`));
    assert.deepEqual(marcadas, ['G5 produzindo (sobre)', 'G5 entregue']);
    await capturar(p, '10-producoes-arrastando');
  });
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.equal(await designersDe(novela()), 'Dora Lima, Enzo Prado, Lia Moraes');
  assert.deepEqual(chamadasAoTrello.splice(0), [`POST /cards/${card(4)}/idMembers ?value=membroLia`]);
  assert.equal(await p.locator('.prod-coluna.aceita').count(), 0, 'solto, nenhuma coluna fica marcada');
  // soltar fora não deixa a Produzindo aberta: vazia de novo (depois do desfazer), ela se recolhe
  // a caixinha de desfazer
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match(await caixinha.locator('.desfazer-texto').textContent(), /Produzindo Novela Sinfonia/);
  // #171: a caixinha única: o "Desfazer" em texto-botão, o × e o trilho do tempo de 8 s, encolhendo
  const forma = await caixinha.evaluate((c) => {
    const b = c.querySelector('.desfazer-botao');
    const t = c.querySelector('.desfazer-trilho');
    const a = t?.getAnimations()[0];
    return { sublinhado: getComputedStyle(b).textDecorationLine, fundo: getComputedStyle(b).backgroundColor, fechar: !!c.querySelector('.desfazer-fechar[aria-label="Fechar"]'), duracao: a?.effect?.getTiming().duration, altura: t?.getBoundingClientRect().height };
  });
  // #469 (6119253): texto-botão sem sublinhado parado; só sublinha no hover e no foco do teclado
  assert.equal(forma.sublinhado, 'none', 'o Desfazer é texto-botão, sem sublinhado parado');
  await caixinha.locator('.desfazer-botao').hover();
  assert.equal(await caixinha.locator('.desfazer-botao').evaluate((b) => getComputedStyle(b).textDecorationLine), 'underline', 'o Desfazer sublinha no hover');
  await p.mouse.move(2, 2);
  assert.equal(forma.fundo, 'rgba(0, 0, 0, 0)', 'o Desfazer não é botão cheio');
  assert.ok(forma.fechar, 'a caixinha tem o ×');
  assert.equal(forma.duracao, 8000, 'o trilho do tempo leva 8 s');
  assert.equal(forma.altura, 2, 'o trilho é um fio de 2 px');
  // #171: o seu card: a Lia pegou, o card fica tingido de --ultra, como a sua linha na Pauta; #299: sem o "você", o
  // nome dela na cor de destaque (a mesma do "você" de antes, --ultra-tinta), e o dos outros na tinta de sempre
  assert.ok(await novela().evaluate((c) => c.classList.contains('seu')), 'o card que a Lia pegou é o dela');
  assert.equal(await p.locator('.prod-card .voce-a-mao').count(), 0, 'o card não leva o "você"');
  // #402: com três designers, só as bolinhas (sem os nomes); a dela diz "você" na dica
  assert.ok((await novela().locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.map((b) => b.dataset.dica))).includes('Lia Moraes (você)'), 'a bolinha da Lia diz "você"');
  assert.equal(await p.locator('.prod-card:not(.seu) .prod-nome-seu').count(), 0, 'o card dos outros sem a cor');
  const fundos = await novela().evaluate((c) => [getComputedStyle(c).backgroundColor, getComputedStyle(c.closest('.prod-coluna').querySelector('.prod-card:not(.seu)') ?? document.body).backgroundColor]);
  assert.notEqual(fundos[0], fundos[1], 'o seu card tem o fundo tingido');
  assert.equal(await p.locator('.prod-card.seu').count(), await p.locator('.prod-card', { has: p.locator('.cu-bolinha[data-dica="Lia Moraes (você)"]') }).count(), 'só os cards da Lia');
  await capturar(p, '11-producoes-desfazer');
  // "Desfazer": o card volta para a Entrada, e no Trello a Lia sai do card
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await caixinha.waitFor({ state: 'detached', timeout: 2000 });
  await calmo(p);
  assert.equal(await designersDe(novela()), 'Dora Lima, Enzo Prado');
  assert.deepEqual(chamadasAoTrello.splice(0), [`DELETE /cards/${card(4)}/idMembers/membroLia`]);
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1], 'o desfeito fica depois de recarregar');
  assert.ok(await produzindoG5.evaluate((c) => c.classList.contains('fina')), 'vazia de novo, a Produzindo se recolhe');

  // soltar no bloco de outra praça não muda nada
  await arrastar(p, novela(), coluna(p, 'SP', 'produzindo'), async () => {
    assert.equal(await coluna(p, 'SP', 'produzindo').evaluate((c) => c.classList.contains('aceita')), false);
  });
  await assentou(p);
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  assert.deepEqual(chamadasAoTrello, [], 'soltar fora do bloco não vai ao Trello');

  // arrastar da Entrada para Entregue, com arte faltando: entrega sem aviso (#382), e nada é marcado no checklist
  await arrastar(p, novela(), coluna(p, 'G5', 'entregue'));
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // #348: a saída do G5 está vazia: o card vai para o fim
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(4)} ?idList=saidaG5&pos=bottom`]);
  assert.match(await caixinha.locator('.desfazer-texto').textContent(), /Novela Sinfonia .* foi entregue/);
  // desfazer a entrega: o card volta para a entrada da praça (#362: em 2º), sem desmarcar nada
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(4)} ?idList=entradaG5&pos=6144`]);

  // o Trello recusa o desfazer: o card volta para onde a mudança o deixou, e a tela diz o motivo
  const jogo = () => cardDe(p, 'Jogo Final');
  await arrastar(p, jogo(), coluna(p, 'G5', 'produzindo'));
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await caixinha.waitFor();
  await calmo(p);
  chamadasAoTrello.splice(0);
  trelloFalso.recusar = true;
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  const recusa = p.locator('.prod-recusa');
  await recusa.waitFor();
  trelloFalso.recusar = false;
  assert.match(await recusa.textContent(), /Não desfez Jogo Final.*Trello recusou/s);
  await calmo(p);
  assert.deepEqual(await claquetes(p, 'G5', 'produzindo'), [`Jogo Final ${dm(0)}`]);
  assert.equal(await designersDe(jogo()), 'Dora Lima, Lia Moraes');
  await recusa.locator('button').click();
  chamadasAoTrello.splice(0);

  // #171: o × fecha sem desfazer; sem nada, a caixinha fecha sozinha no fim dos 8 s
  await arrastar(p, jogo(), coluna(p, 'G5', 'entrada'));
  await caixinha.waitFor();
  await caixinha.locator('.desfazer-fechar').click();
  await caixinha.waitFor({ state: 'detached', timeout: 2000 });
  assert.equal(await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).count(), 1, 'o × não desfaz');
  await calmo(p);
  await arrastar(p, jogo(), coluna(p, 'G5', 'produzindo'));
  await caixinha.waitFor();
  const abriu = Date.now();
  await p.waitForTimeout(7000);
  assert.equal(await caixinha.count(), 1, 'aos 7 s, a caixinha ainda está à vista');
  await caixinha.waitFor({ state: 'detached', timeout: 3000 });
  const durou = Date.now() - abriu;
  assert.ok(durou >= 7900 && durou < 9500, `a caixinha fica 8 s (${durou} ms)`);
  await calmo(p);
  chamadasAoTrello.splice(0);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: arrastar: pegar e entregar da Entrada (sem aviso, #382), só as colunas do bloco; desfazer na hora (também depois de recarregar), e a recusa do Trello desfeita na tela');

  // no celular, o card não se arrasta: os botões, e a caixinha de desfazer com 44px
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await cel.p.locator('.prod-card').evaluateAll((cs) => cs.filter((c) => c.draggable).length), 0, 'no celular, nenhum card se arrasta');
  await cardDe(cel.p, 'Jogo Final').locator('.prod-mudar.voltar').tap();
  await coluna(cel.p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  const caixa = cel.p.locator('.desfazer');
  await caixa.waitFor();
  assert.match(await caixa.textContent(), /Jogo Final .* voltou para a Entrada/);
  await quieta(cel.p);
  const alturas = await caixa.locator('button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(alturas.length === 2 && alturas.every((h) => h >= DEDO), `no celular, os botões da caixinha têm 44px (${alturas})`);
  await semRolagemDeLado(cel.p, 'celular com a caixinha de desfazer');
  await capturar(cel.p, '12-producoes-celular-desfazer');
  await caixa.getByRole('button', { name: 'Desfazer' }).tap();
  await coluna(cel.p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await calmo(cel.p);
  assert.deepEqual(chamadasAoTrello.splice(0), [`DELETE /cards/${card(5)}/idMembers/membroLia`, `POST /cards/${card(5)}/idMembers ?value=membroLia`]);
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: celular: sem arrastar, a mudança pelos botões e a caixinha de desfazer com 44px');
}

async function recolherEAbrir(navegador, url, chamadasAoTrello, db) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha e o "abre com o que cabe" são
  // os deste cenário)
  assert.equal(await p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': ['FILMES', 'VTS'] }) })).status), 200);
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  // #284: o RJ e o IN, sem Produção, ficam na pilha; a 1600 px cabem duas abertas (os Filmes por último)
  assert.deepEqual(await recolhidos(p), ['RJ', 'IN'], 'sem escolha, as que cabem abertas');
  const g5 = await contas(p, 'G5');
  // (o recolher guarda os recolhidos e a ordem, cada um no seu pedido)
  const guardou = () => p.waitForRequest((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT' && /producoes\.recolhidos/.test(r.postData() ?? ''));

  // recolher o G5: vai para a pilha, com a sigla e as contagens; o SP fica com a largura
  let gravou = guardou();
  await p.getByRole('button', { name: 'Recolher o bloco G5' }).click();
  assert.deepEqual(JSON.parse((await gravou).postData()), { 'producoes.recolhidos': ['G5', 'FILMES', 'VTS', 'RJ', 'IN'] });
  assert.deepEqual(await recolhidos(p), ['G5', 'RJ', 'IN']);
  assert.deepEqual(await contasRecolhido(p, 'G5'), g5, 'o recolhido mostra a contagem de cada coluna');
  assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0]);
  assert.equal((await p.locator('.prod-bloco[data-praca="G5"] .prod-sigla').textContent()).trim(), 'G5');
  assert.equal(await p.locator('.prod-bloco[data-praca="G5"] .prod-card').count(), 0, 'o recolhido não mostra os cards');
  await quieta(p);
  const m = await medidasDosBlocos(p);
  const naPilha = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().width));
  assert.ok(naPilha.every((w) => w < 100), `o recolhido é uma coluna estreita (${naPilha}px)`);
  assert.ok(m.rolaDeLado <= 1, `com a pilha, os blocos cabem sem rolar para o lado (${m.rolaDeLado}px)`);
  // #454: a praça tem a largura das suas colunas e não estica; a sobra fica à direita
  assert.ok(m.blocos.at(-1).right <= m.area.right + 1 && m.blocos.at(-1).width > 300, `o aberto fica com a largura das colunas, sem esticar (${m.blocos.at(-1).width}px)`);
  await capturar(p, '13-producoes-recolhidos');

  // recarregada (#210): a tela abre com o que cabe, e a 1600 px cabem duas; o SP (o não recolhido) vem primeiro e o G5,
  // recolhido, abre porque há lugar (o servidor guardou: o recolher diz quem fica de fora quando falta lugar)
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(p), ['RJ', 'IN'], 'depois de recarregar, abre com o que cabe');
  assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['SP', 'G5'], 'na ordem guardada');
  // a outra pessoa vê as de sempre
  const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await outra.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(outra.p), ['RJ', 'IN'], 'a outra pessoa vê as de sempre');
  await outra.ctx.close();
  // no celular (outro aparelho), o recolhido é uma linha só, com a sigla e as contagens, na pilha em cima
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(cel.p), ['RJ', 'IN'], 'no celular, as com Produção abertas');
  const linha = await cel.p.locator('.prod-bloco[data-praca="IN"]').evaluate((b) => b.getBoundingClientRect().height);
  assert.ok(linha < 80, `no celular, o recolhido é uma linha (${linha}px)`);
  await quieta(cel.p);
  const toque = await cel.p.locator('.prod-bloco[data-praca="IN"] .prod-mostrar').evaluate((b) => b.getBoundingClientRect().height);
  assert.ok(toque >= DEDO, `no celular, o botão de mostrar tem 44px (${toque})`);
  await semRolagemDeLado(cel.p, 'celular com os recolhidos');
  await capturar(cel.p, '14-producoes-celular-recolhidos');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();

  // #159, no máximo 3 abertas; #412: no computador, sem o limite: com o RJ com uma Produção (fictícia), abrir a quarta
  // não fecha nenhuma, e ela desliza para o lugar
  const agoraIso = new Date().toISOString();
  db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('f284-rj', `RIO Manhã ${dm(3)}`, 'RJ', 'entrada', '[]', '["HOJE"]', ha(1), agoraIso, agoraIso);
  try {
    await p.reload();
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    await quieta(p);
    await abrirAsPracas(p, ['FILMES']);
    await quieta(p);
    assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['FILMES', 'SP', 'G5'], 'a que abriu vem primeiro');
    gravou = guardou();
    await gravarMovimento(p);
    await p.locator('.prod-bloco[data-praca="RJ"]').click();
    const pedido = JSON.parse((await gravou).postData())['producoes.recolhidos'];
    assert.ok(!pedido.includes('SP') && !pedido.includes('RJ'), `guardou só a IN recolhida (${pedido}; ${await recolhidos(p)})`);
    await quieta(p);
    assert.deepEqual(await recolhidos(p), ['IN'], '#412: abrir a quarta não fecha nenhuma');
    const abrindo = await movimento(p);
    assert.ok(abrindo.includes('deslize bloco RJ'), `a que abre desliza para o lugar (${abrindo})`);
    assert.equal(await p.locator('.prod-blocos > .prod-bloco').count(), 4, '#412: as quatro abertas, lado a lado');
    await capturar(p, '13b-producoes-quatro-abertas');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id = 'f284-rj'").run();
  }
  await p.reload();
  await p.locator('.prod-bloco[data-praca="G5"]:not(.recolhido)').waitFor();
  await assentou(p);
  console.log('ok: recolher: a pilha com a sigla e as contagens, guardada por pessoa (recarregar, outro aparelho); #412: abrir a quarta não fecha nenhuma');

  // abrir a Produção (#160: o card aberto no centro): a linha do tempo (fechada, num link), as artes e o link do card
  const novela = cardDe(p, 'Novela Sinfonia');
  await novela.locator('.prod-atracao, .prod-leve-atracao').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.pa-arte').first().waitFor();
  assert.equal((await painel.locator('h2').textContent()).trim(), `Novela Sinfonia ${dm(2)} (AH)`);
  // #233: o estado em cima e a praça na linha do cabeçalho
  assert.match(await painel.locator('.cu-sobre').textContent(), /Entrada/);
  assert.equal(await painel.locator('.cu-linha .cu-praca').textContent(), 'G5');
  assert.equal(await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).getAttribute('aria-expanded'), 'false', 'a linha do tempo começa fechada');
  await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
  const frases = await frasesDoTempo(painel);
  assert.ok(frases.includes('Lia Moraes pegou') && frases.includes('Lia Moraes entregou'), `a linha do tempo diz o que a Lia fez (${frases.join(' · ')})`);
  // o card guarda a seção aberta, por pessoa (#233): fechada de novo, para os passos seguintes
  await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
  await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
  assert.deepEqual(await textos(painel.locator('.pa-arte .txt')), ['HOJE', 'AMANHÃ']);
  assert.equal(await painel.locator('.pa-arte.marcada').count(), 0, 'nenhuma feita');
  // #441: o Trello no menu "…" do card
  const link = (await itensDoMenuDoCard(painel)).find((i) => i.nome === 'Abrir no Trello');
  assert.equal(link?.href, `https://trello.com/c/${card(4)}`);
  assert.equal(link?.alvo, '_blank');
  await capturar(p, '15-producoes-aberta');
  // fecha no Esc (voltando para o card), e o foco volta para o card
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  await p.waitForFunction(() => document.activeElement?.matches('.prod-card') && document.activeElement.textContent.includes('Novela Sinfonia'));
  // o Enter no card em foco abre de novo; o clique fora fecha
  await p.keyboard.press('Enter');
  await painel.waitFor();
  await painel.locator('.pa-arte').first().waitFor();
  await p.mouse.click(40, 500);
  await painel.waitFor({ state: 'detached' });
  // a sem card: sem o link (#284: o SP, que a quarta fechou, abre de novo)
  await abrirAsPracas(p, ['SP']);
  await quieta(p);
  await cardDe(p, 'Cozinha de Vó').locator('.prod-claquete').click();
  await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
  assert.ok(!(await itensDoMenuDoCard(painel)).some((i) => /Trello/.test(i.nome)), 'a sem card: sem o Trello no menu');
  await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
  await painel.waitFor({ state: 'detached' });

  // o clique num botão do card e o arrasto não abrem a Produção
  await mudarNoCard(p, cardDe(p, 'Cozinha de Vó'));
  await coluna(p, 'SP', 'entrada').locator('.prod-card', { hasText: 'Cozinha de Vó' }).waitFor();
  await calmo(p);
  const jogo = cardDe(p, 'Jogo Final');
  const ondeEsta = await jogo.getAttribute('data-etapa');
  await arrastar(p, jogo, coluna(p, 'G5', ondeEsta === 'entrada' ? 'produzindo' : 'entrada'));
  await coluna(p, 'G5', ondeEsta === 'entrada' ? 'produzindo' : 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await calmo(p);
  await assentou(p);
  assert.equal(await p.getByRole('dialog').count(), 0, 'o botão e o arrasto não abrem a Produção');
  // abrir o card lê o checklist dele (#255); fora isso, nada é lido do Trello
  assert.ok(semAsLeituras(chamadasAoTrello).every((c) => !c.startsWith('GET')), `nada é lido do Trello além do checklist (${semAsLeituras(chamadasAoTrello).filter((c) => c.startsWith('GET')).join(' | ')})`);
  chamadasAoTrello.splice(0);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular, a Produção aberta ocupa a tela
  const celular = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await celular.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await cardDe(celular.p, 'Novela Sinfonia').locator('.prod-claquete').tap();
  const noCel = celular.p.getByRole('dialog');
  await noCel.locator('.pa-arte').first().waitFor();
  await noCel.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const caixa = await noCel.boundingBox();
  assert.ok(caixa.x <= 1 && Math.abs(caixa.width - 390) <= 1, `no celular, a Produção aberta ocupa a tela (${JSON.stringify(caixa)})`);
  await semRolagemDeLado(celular.p, 'celular com a Produção aberta');
  await capturar(celular.p, '16-producoes-celular-aberta');
  await noCel.getByRole('button', { name: 'Fechar a Produção' }).tap();
  await noCel.waitFor({ state: 'detached' });
  assert.deepEqual(celular.aoTrello, []);
  assert.deepEqual(celular.erros, []);
  await celular.ctx.close();
  console.log('ok: abrir a Produção: a linha do tempo, as artes e o link do Trello (a sem card sem ele); fecha no ×, no Esc e fora; o botão e o arrasto não abrem; no celular, a tela toda');
}

/** #146: a arte feita (marcada pela janela do After) conta no card da tela: "1/3 artes" (#284), sem unha. */
async function artesFeitas(navegador, url, db) {
  db.prepare("UPDATE producoes SET artes_marcadas = ? WHERE claquete LIKE 'Show da Noite%'").run(JSON.stringify(['AMANHÃ']));
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  const show = cardDe(p, 'Show da Noite');
  await show.waitFor();
  assert.equal(await artesDoCard(show), '1/3 artes');
  const borda = await show.evaluate((el) => [el, el.querySelector('.prod-artes, .prod-lista-artes')].map((x) => getComputedStyle(x).borderLeftWidth));
  assert.ok(borda.every((w) => parseFloat(w) <= 1), `sem faixa na borda esquerda (${borda.join(', ')})`);
  await capturar(p, '17-producoes-artes-feitas');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a arte feita pela janela do After conta no card ("1/3 artes"), sem unha');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['osBotoes', (c) => osBotoes(c.navegador, c.url, c.chamadasAoTrello)],
  ['arrastarEDesfazer', (c) => arrastarEDesfazer(c.navegador, c.url, c.chamadasAoTrello, c.trelloFalso)],
  ['recolherEAbrir', (c) => recolherEAbrir(c.navegador, c.url, c.chamadasAoTrello, c.db)],
  ['artesFeitas', (c) => artesFeitas(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { osBotoes, arrastarEDesfazer, recolherEAbrir, artesFeitas } };
