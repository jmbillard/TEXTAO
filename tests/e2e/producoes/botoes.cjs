// Os botões, o arrastar e desfazer e o recolher.
const assert = require('node:assert/strict');
const { itensDoMenuDoCard } = require('../coerencia.cjs');
const { CHEFE, COMPUTADOR, DEDO, EDU, aVista, INDO, LIA, RUI, abrir, arrastar, artesDoCard, assentou, calmo, capturar, capturarOCard, card, cardDe, claquetes, coluna, chegouNaColuna, comAColunaAberta, contas, designersDe, diasDaPraca, devices, dm, frasesDoTempo, gravarMovimento, leiturasDaLista, movimento, mudarNoCard, quieta, recolhidos, semAsLeituras, semRolagemDeLado, textos } = require('./comum.cjs');

async function osBotoes(navegador, url, chamadasAoTrello) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.equal(await p.locator('.prod-sem-ligacao').count(), 0, 'a Lia está ligada a um designer');
  // #402: sem as setas nem o "Produzir" (o card muda arrastando e com ← e →; #520: também no celular, segurando o dedo):
  // o "+" pega da Entrada e entra junto em Produzindo e no Entregue
  assert.equal(await p.locator('.quadro-grade .prod-mudar').count(), 0, 'sem as setas');
  assert.deepEqual(await coluna(p, 'SP', 'entrada').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Pegar Festa na Praça', 'Pegar Show da Noite', 'Pegar Cozinha de Vó']);
  assert.deepEqual(await coluna(p, 'G5', 'produzindo').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Entrar junto em Novela Sinfonia']);
  assert.deepEqual(await comAColunaAberta(p, 'G5', 'entregue', () => coluna(p, 'G5', 'entregue').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, '')))), ['Entrar junto em Jogo Final', 'Entrar junto em Jogo Antigo']);

  // "Produzir": o card vai para Produzindo com a Lia; no Trello, a Lia entra no card (o card fica na lista). O card
  // desliza para a Produzindo (#159; #520: a coluna vazia tem a largura das outras, nada se abre)
  await gravarMovimento(p);
  await mudarNoCard(p, cardDe(p, 'Festa na Praça'), 'produzindo');
  await assentou(p);
  const abrindo = await movimento(p);
  assert.ok(abrindo.some((m) => m.startsWith('deslize card Festa na Praça')), `o card desliza para a Produzindo (${abrindo})`);
  await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
  assert.deepEqual(await contas(p, 'SP'), [2, 1, 0]);
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Lia Moraes');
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

  // a Entrada pela seta ←: de Produzindo (a Lia não estava: os outros ficam) e de Entregue, o Reabrir (#567: o card sai
  // da saída e os designers ficam)
  await mudarNoCard(p, cardDe(p, 'Novela Sinfonia'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  assert.equal(await designersDe(cardDe(p, 'Novela Sinfonia')), 'Dora Lima, Enzo Prado');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await designersDe(cardDe(p, 'Jogo Final')), 'Dora Lima', 'o Reabrir deixa os designers');
  // #362: a ida à entrada põe o card em 2º (entre o 1º, na pos 4096, e o 2º, na 8192), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/entradaG5/cards'], 'o Reabrir lê a entrada uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`DELETE /cards/${card(4)}/idMembers/membroLia`, `PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`]);
  // #362: desfazer a volta de Entregue devolve o card à saída também em 2º (a saída do G5 está vazia: vai para o fim)
  const caixinhaDaVolta = p.locator('.desfazer', { hasText: 'Jogo Final' });
  await caixinhaDaVolta.waitFor();
  await caixinhaDaVolta.getByRole('button', { name: 'Desfazer' }).click();
  await chegouNaColuna(p, 'G5', 'entregue', 'Jogo Final');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaG5/cards'], 'o desfazer da volta lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=saidaG5&pos=bottom`]);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`]);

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
  console.log('ok: os botões: Produzir, a Entrada de Produzindo, o Reabrir do Entregue, a recusa do Trello desfeita na tela, a sem card só no PROMeiro');

  // #382: "Entregar" com arte faltando entrega sem aviso (Entregue vale como pronto): o card vai para Entregue e, no
  // Trello, só para a saída da praça; o checklist do card não é marcado
  const festaNoSP = cardDe(p, 'Festa na Praça');
  // #402: em Produzindo, a contagem das artes (#520: a conta da barra das artes)
  assert.equal(await artesDoCard(festaNoSP), '0 de 1 arte');
  await mudarNoCard(p, festaNoSP, 'entregue');
  await chegouNaColuna(p, 'SP', 'entregue', 'Festa na Praça');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // #566: sem perguntar, a caixinha do desfazer diz o que ficou sem marcar
  assert.match(await p.locator('.desfazer-texto').textContent(), /Festa na Praça .* foi entregue com 1 arte sem marcar\.$/);
  // #520 (a lista de revisões: a barra das artes em qualquer etapa): o card leve entregue mostra a barra, cheia (o
  // Entregue vale como pronto); #569 e #382: sem o número da conta
  const festaEntregue = cardDe(p, 'Festa na Praça');
  assert.equal(await festaEntregue.locator('.barra-das-artes-feito[data-cheia]').count(), 1, 'a barra cheia');
  assert.equal(await festaEntregue.locator('.barra-das-artes-conta').count(), 0, 'sem a conta no card entregue');
  // #348: o card vai em 2º na saída do SP (entre o 1º, na pos 16384, e o 2º, na 32768), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaSP/cards'], 'o Entregar lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(2)} ?idList=saidaSP&pos=24576`]);
  // #382: o card aberto da entregue, sem a contagem das artes, na visão da designer e na do editor
  await aVista(p, cardDe(p, 'Festa na Praça'));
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
    await aVista(outro.p, cardDe(outro.p, 'Festa na Praça'), quem.includes('celular'));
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
  await chegouNaColuna(p, 'SP', 'entregue', 'Cozinha de Vó');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello, [], 'a entrega sem card não vai ao Trello');
  assert.deepEqual(await contas(p, 'SP'), [1, 0, 2]);
  // as divisórias por dia: as duas, entregues hoje
  assert.deepEqual(await diasDaPraca(p, 'SP', 'entregue'), ['hoje']);
  await capturar(p, '09-producoes-entregues');
  // recarregada, as duas ficam no Entregue
  await p.reload();
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  assert.deepEqual(await claquetes(p, 'SP', 'entregue'), [`Cozinha de Vó ${dm(1)} SP`, `Festa na Praça ${dm(3)} SP`]);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: Entregar: sem aviso de arte faltando e a barra cheia no entregue (#382, #520), o card na saída da praça, a sem card só no PROMeiro');

  // no celular, os botões no tamanho do dedo (#520: sem as setas, o "+" do card)
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await quieta(cel.p);
  const alturas = await cel.p.locator('.prod-pegar').evaluateAll((bs) => bs.filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect().height));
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

  // o administrador sem designer: o link do aviso na cor do app, não no azul do navegador
  const chefe = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
  const link = chefe.p.locator('.prod-sem-ligacao a', { hasText: 'Configuração · Pessoas' });
  const cores = await link.evaluate((a) => {
    const prova = document.body.appendChild(document.createElement('span'));
    prova.style.color = 'var(--ultra-tinta)';
    const app = getComputedStyle(prova).color;
    prova.remove();
    return { link: getComputedStyle(a).color, app };
  });
  assert.equal(cores.link, cores.app, 'o link na cor do app');
  await capturar(chefe.p, '07b-producoes-admin-sem-ligacao');
  await chefe.ctx.close();
}

async function arrastarEDesfazer(navegador, url, chamadasAoTrello, trelloFalso) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  const novela = () => cardDe(p, 'Novela Sinfonia');
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);

  // arrastar da Entrada para Produzindo é pegar: no ar, a coluna sob o ponteiro fica marcada (#520: a que aceita,
  // tingida com o contorno; só ela)
  const produzindoG5 = coluna(p, 'G5', 'produzindo');
  await arrastar(p, novela(), produzindoG5, async () => {
    assert.deepEqual(await p.locator('.quadro-coluna[data-sobre]').evaluateAll((cs) => cs.map((c) => `${c.dataset.alvo} ${c.dataset.sobre}`)), ['promeiro:pracas/produzindo aceita']);
    await capturar(p, '10-producoes-arrastando');
  });
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.equal(await designersDe(novela()), 'Lia Moraes, Dora Lima, Enzo Prado'); // (#520: a sua bolinha primeiro)
  assert.deepEqual(chamadasAoTrello.splice(0), [`POST /cards/${card(4)}/idMembers ?value=membroLia`]);
  assert.equal(await p.locator('.quadro-coluna[data-sobre]').count(), 0, 'solto, nenhuma coluna fica marcada');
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
  // (#520: a sua bolinha vem primeiro, e o clique nela tira você do card)
  assert.match(await novela().locator('.prod-bolinhas > :first-child.prod-sair').getAttribute('data-dica'), /^Lia Moraes \(você\)/, 'a bolinha da Lia, primeiro, diz "você"');
  assert.equal(await p.locator('.prod-card:not(.seu) .prod-nome-seu').count(), 0, 'o card dos outros sem a cor');
  const fundos = await novela().evaluate((c) => [getComputedStyle(c).backgroundColor, getComputedStyle(c.closest('.quadro-coluna').querySelector('.prod-card:not(.seu)') ?? document.body).backgroundColor]);
  assert.notEqual(fundos[0], fundos[1], 'o seu card tem o fundo tingido');
  assert.equal(await p.locator('.prod-card.seu').count(), await p.locator('.prod-card', { has: p.locator('.prod-sair') }).count(), 'só os cards da Lia');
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

  // soltar na coluna de outro conjunto (a dos Filmes) não muda nada (#520: a coluna recusa, e o card volta com o aviso)
  await arrastar(p, novela(), coluna(p, 'FILMES', 'entrada'), async () => {
    assert.equal(await coluna(p, 'FILMES', 'entrada').getAttribute('data-sobre'), 'recusa');
  });
  await p.locator('.quadro-aviso[role="alert"]').waitFor();
  await assentou(p);
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  assert.deepEqual(chamadasAoTrello, [], 'soltar na outra praça não vai ao Trello');

  // arrastar da Entrada para Entregue, com arte faltando: entrega sem aviso (#382); #520 (a lista de revisões): direto da
  // Entrada, as artes pendentes ficam riscadas (o checklist marcado no Trello)
  await arrastar(p, novela(), coluna(p, 'G5', 'entregue'));
  await chegouNaColuna(p, 'G5', 'entregue', 'Novela Sinfonia');
  await calmo(p);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // #348: a saída do G5 está vazia: o card vai para o fim
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)).sort(), [`PUT /cards/${card(4)} ?idList=saidaG5&pos=bottom`, `PUT /cards/${card(4)}/checkItem/item2 ?state=complete`, `PUT /cards/${card(4)}/checkItem/item3 ?state=complete`].sort());
  // #566: as artes riscadas pelo arrasto não faltavam: a caixinha de sempre
  assert.match(await caixinha.locator('.desfazer-texto').textContent(), /Novela Sinfonia .* foi entregue\.$/);
  // desfazer a entrega: o card volta para a entrada da praça (#362: em 2º), e as artes riscadas pelo arrasto voltam a
  // pendentes
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)).sort(), [`PUT /cards/${card(4)} ?idList=entradaG5&pos=6144`, `PUT /cards/${card(4)}/checkItem/item2 ?state=incomplete`, `PUT /cards/${card(4)}/checkItem/item3 ?state=incomplete`].sort());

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
  assert.equal(await designersDe(jogo()), 'Lia Moraes, Dora Lima');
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
  console.log('ok: arrastar: pegar e entregar da Entrada (sem aviso, #382; as artes riscadas, #520), só na praça do card; desfazer na hora (também depois de recarregar), e a recusa do Trello desfeita na tela');

  // no celular, a caixinha de desfazer com 44px (#520: o card muda pelo "+" ou segurando o dedo, que o e2e do quadro
  // confere; aqui, o "+" pega a Novela)
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-pegar').tap();
  await coluna(cel.p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  const caixa = cel.p.locator('.desfazer');
  await caixa.waitFor();
  assert.match(await caixa.textContent(), /Produzindo Novela Sinfonia/);
  await quieta(cel.p);
  const alturas = await caixa.locator('button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(alturas.length === 2 && alturas.every((h) => h >= DEDO), `no celular, os botões da caixinha têm 44px (${alturas})`);
  await semRolagemDeLado(cel.p, 'celular com a caixinha de desfazer');
  await capturar(cel.p, '12-producoes-celular-desfazer');
  await caixa.getByRole('button', { name: 'Desfazer' }).tap();
  await coluna(cel.p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(cel.p);
  assert.deepEqual(chamadasAoTrello.splice(0), [`POST /cards/${card(4)}/idMembers ?value=membroLia`, `DELETE /cards/${card(4)}/idMembers/membroLia`]);
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: celular: a mudança pelo "+" e a caixinha de desfazer com 44px');
}

async function recolherEAbrir(navegador, url, chamadasAoTrello, api) {
  // a escolha de cada coluna fica guardada por pessoa (4b59e91a): os passos de antes abrem a Entregue da Lia
  const guardou = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.colunasRecolhidas': {} }) });
  assert.equal(guardou.status, 200, 'as colunas como começam');
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  // #520 (no lugar da pilha das praças recolhidas, #284): um clique no nome recolhe os cards da coluna, com a contagem à
  // vista, e outro mostra de novo; a Entregue começa recolhida
  const entradaG5 = coluna(p, 'G5', 'entrada');
  const g5 = await contas(p, 'G5');
  assert.equal(await coluna(p, 'G5', 'entregue').getAttribute('data-recolhida'), 'true', 'a Entregue começa recolhida');
  assert.equal(await entradaG5.getAttribute('data-recolhida'), null);
  await entradaG5.locator('.quadro-coluna-nome').click();
  await assentou(p);
  assert.equal(await entradaG5.getAttribute('data-recolhida'), 'true', 'o clique no nome recolhe a coluna');
  assert.equal(await entradaG5.locator('.quadro-coluna-nome').getAttribute('aria-expanded'), 'false');
  await cardDe(p, 'Novela Sinfonia').waitFor({ state: 'hidden' }); // recolhida, sem os cards à vista
  assert.deepEqual(await contas(p, 'G5'), g5, 'a recolhida continua com a contagem');
  await capturar(p, '13-producoes-recolhidos');
  await entradaG5.locator('.quadro-coluna-nome').click();
  await assentou(p);
  assert.equal(await entradaG5.getAttribute('data-recolhida'), null, 'outro clique mostra de novo');
  assert.ok(await cardDe(p, 'Novela Sinfonia').isVisible());
  // #520 (a lista de revisões): com o card arrastado por cima, a coluna recolhida abre
  const entregueG5 = coluna(p, 'G5', 'entregue');
  const novela = cardDe(p, 'Novela Sinfonia');
  const pega = await novela.locator('.prod-claquete').boundingBox();
  await novela.locator('.prod-claquete').hover();
  await p.mouse.down();
  await p.mouse.move(pega.x + pega.width / 2 + 12, pega.y + pega.height / 2 + 4, { steps: 2 });
  const alvo = await entregueG5.locator('.quadro-coluna-topo').boundingBox();
  await p.mouse.move(alvo.x + alvo.width / 2, alvo.y + alvo.height / 2, { steps: 8 });
  await p.waitForFunction(() => !document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entregue"]').hasAttribute('data-recolhida'));
  // de volta ao lugar de onde saiu, solto: nada muda
  await p.mouse.move(pega.x + pega.width / 2, pega.y + pega.height / 2, { steps: 8 });
  await p.mouse.up();
  await assentou(p);
  assert.equal(await novela.getAttribute('data-etapa'), 'entrada', 'solto no lugar, o card fica na Entrada');
  assert.deepEqual(chamadasAoTrello, [], 'recolher e abrir não vão ao Trello');
  // 4b59e91a: o que a pessoa recolhe fica guardado; a coluna aberta de passagem, pelo arrasto, não
  await entradaG5.locator('.quadro-coluna-nome').click();
  await assentou(p);
  await p.reload();
  await p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"]').waitFor();
  await assentou(p);
  assert.equal(await entradaG5.getAttribute('data-recolhida'), 'true', 'recarregada, a Entrada continua recolhida');
  assert.equal(await coluna(p, 'G5', 'entregue').getAttribute('data-recolhida'), 'true', 'recarregada, a Entregue recolhida de novo');
  await entradaG5.locator('.quadro-coluna-nome').click();
  await assentou(p);
  // no celular, o nome da coluna no tamanho do dedo
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.quadro-coluna').first().waitFor();
  await quieta(cel.p);
  const toque = await cel.p.locator('.quadro-coluna-nome').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(toque.every((h) => h >= DEDO), `no celular, o nome da coluna tem 44px (${toque})`);
  await coluna(cel.p, 'G5', 'entregue').locator('.quadro-coluna-nome').tap();
  await cel.p.waitForFunction(() => !document.querySelector('.quadro-coluna[data-alvo="promeiro:pracas/entregue"]').hasAttribute('data-recolhida'));
  await semRolagemDeLado(cel.p, 'celular com a coluna aberta');
  await capturar(cel.p, '14-producoes-celular-recolhidos');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: recolher a coluna (#520): o clique no nome recolhe e mostra, a contagem fica, o card arrastado por cima abre, recarregada, o que a pessoa recolheu continua; no celular, o toque');

  // abrir a Produção (#160: o card aberto no centro): a linha do tempo (fechada, num link), as artes e o link do card
  await novela.locator('.prod-atracao, .prod-claquete-texto').first().click();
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
  // a sem card: sem o link (#520: ela está na Entregue, recolhida: abre a coluna)
  await aVista(p, cardDe(p, 'Cozinha de Vó'));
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

/** #146: a arte feita (marcada pela janela do After) conta no card da tela: "1 de 3 artes" (#284, #569), sem unha. */
async function artesFeitas(navegador, url, db) {
  db.prepare("UPDATE producoes SET artes_marcadas = ? WHERE claquete LIKE 'Show da Noite%'").run(JSON.stringify(['AMANHÃ']));
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  const show = cardDe(p, 'Show da Noite');
  await show.waitFor();
  assert.equal(await artesDoCard(show), '1 de 3 artes');
  // a lista das artes só é montada quando a barra abre (9741ec22)
  await show.locator('.barra-das-artes').click();
  await show.locator('.prod-leve-artes .pa-artes').waitFor();
  const borda = await show.evaluate((el) => [el, el.querySelector('.barra-das-artes'), el.querySelector('.prod-leve-artes .pa-artes')].map((x) => getComputedStyle(x).borderLeftWidth));
  assert.ok(borda.every((w) => parseFloat(w) <= 1), `sem faixa na borda esquerda (${borda.join(', ')})`);
  await capturar(p, '17-producoes-artes-feitas');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a arte feita pela janela do After conta no card ("1 de 3 artes"), sem unha');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['osBotoes', (c) => osBotoes(c.navegador, c.url, c.chamadasAoTrello)],
  ['arrastarEDesfazer', (c) => arrastarEDesfazer(c.navegador, c.url, c.chamadasAoTrello, c.trelloFalso)],
  ['recolherEAbrir', (c) => recolherEAbrir(c.navegador, c.url, c.chamadasAoTrello, c.api)],
  ['artesFeitas', (c) => artesFeitas(c.navegador, c.url, c.db)],
];

module.exports = { passos, funcoes: { osBotoes, arrastarEDesfazer, recolherEAbrir, artesFeitas } };
