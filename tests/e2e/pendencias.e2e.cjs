// Ponta a ponta da tela das Pendências (#594), rodado à parte do vitest: `npm run e2e:pendencias`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// três casos de duplicada fictícios, um de SP (um card entregue e um aberto, com designer), um do RJ e outro de SP com três
// cards, na ordem do que espera há mais tempo. O Administrador abre `#/pendencias`: o título, a praça, a aba Duplicadas
// com o número; o filtro da praça; o caso abre só no clique (no computador, no painel ao lado; no celular, dentro do
// card). A lixeira de cada card ("Apagar o card X") abre a confirmação embaixo do card, com o foco no Cancelar e a dica do
// Shift + Enter; o Enter não apaga; o Esc cancela e o foco volta à lixeira; o card entregue pede o visto. Pelo teclado, o
// Shift + Enter apaga: o caso fechado passa o foco ao caso seguinte, e o caso que continua, à lixeira da linha seguinte.
// Dois apagares em casos diferentes deixam dois Desfazer à vista, e cada um devolve o seu caso. O apagar vira um passo
// nos Resolvidos (#596), com a lista e a hora; a aba conta o que se desfaz, e o desfazer de lá devolve o caso à aba
// Duplicadas e tira a caixinha; o passo com vários registros abre a lista deles e desfaz um ou o resto, o que não se
// desfaz diz por quê no lugar do botão, e o desfazer que recria o card abre a confirmação do recriar. A recusa do servidor
// aparece no caso que volta. A aba desligada no servidor diz isso. Antes do prazo,
// nada vai ao Trello além da leitura. O endereço da tela antiga das Duplicadas (#604) abre a aba Duplicadas. Quem não é
// Administrador volta ao Hoje. No computador (1440) e no celular (390), claro e escuro; sem unha, sem check verde,
// nada vaza para o lado.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias
// Com CAPTURAS=pasta, grava as capturas (densidade 2). A aba Manutenção (#602) roda depois de cada rodada da tela; com
// SO_MANUTENCAO=1, só ela.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const { abrirOsAtalhos } = require('./tours-das-telas.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const OUTRA = 'designer.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const SP = 'Virada na Avenida 31/12 SP';
const RJ = 'Praia Fictícia 20/12 RJ';
const TRES = 'Cozinha Fictícia 05/12 SP';
const ontem = (h) => new Date(Date.now() - 86_400_000 + h * 3_600_000).toISOString();
const arte = (id, n, claquete, praca, o) => ({
  id,
  fields: { card_ID: card(n), claquete, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: null, artes: 'VINHETA | HOJE', praca, filme: null, data_entrada: ontem(n), ...o },
});
const ARTE = [
  arte('recPdUm', 1, SP, 'SP', { entregue: true }),
  arte('recPdDois', 2, SP, 'SP', { designers: '["Designer Fictícia"]' }),
  arte('recPdTres', 3, RJ, 'RJ'),
  arte('recPdQuatro', 4, RJ, 'RJ'),
  arte('recPdCinco', 5, TRES, 'SP'),
  arte('recPdSeis', 6, TRES, 'SP'),
  arte('recPdSete', 7, TRES, 'SP'),
];

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
async function coerente(p, onde) {
  await semCheckVerde(p, onde);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.pendencias *, .desfazer *');
}
const texto = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ').trim();

const foco = (p) => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.replace(/\s+/g, ' ').trim() || '');

async function naTela(navegador, servidor, estado, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const celular = aparelho === 'celular';
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const linhas = p.locator('.pd-linha');
  await linhas.first().waitFor({ timeout: 30000 });
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.pd-linha').length === n, n, { timeout: 10000 });

  // o topo: o título, a praça e a aba Duplicadas com o número; a fila do caso que espera há mais tempo; nada aberto
  assert.equal(await texto(p.locator('.pd-titulo h1')), 'Pendências');
  // #634: um `h1` só, no tamanho e na margem das páginas da Configuração (ao lado da coluna), e os atalhos no menu do perfil
  assert.deepEqual(await p.locator('h1').evaluateAll((hs) => hs.map((h) => [h.textContent, Math.round(h.getBoundingClientRect().left), getComputedStyle(h).fontSize])), [['Pendências', celular ? 16 : 348, celular ? '34px' : '42px']], `${nome}: o título da página`);
  if (!celular) {
    await abrirOsAtalhos(p);
    await p.getByRole('dialog', { name: 'Atalhos: Pendências' }).waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
  }
  assert.equal(await linhas.count(), 3, `${nome}: os três casos`);
  assert.deepEqual(await linhas.locator('.pd-linha-nome b').allTextContents(), [SP, RJ, TRES], 'a fila, do caso mais antigo ao mais novo');
  const aba = p.locator('.pd-abas [role="tab"]');
  assert.equal(await aba.count(), 5, 'as Atrações, as Produções, as Duplicadas, a Manutenção e os Resolvidos');
  // as abas Atrações e Produções vazias ficam só com o ícone; a tela abre nas Duplicadas
  assert.equal(await aba.first().getAttribute('aria-label'), 'Atrações');
  assert.equal(await aba.nth(1).getAttribute('aria-label'), 'Produções');
  assert.equal(await aba.nth(2).getAttribute('aria-selected'), 'true');
  assert.equal(await texto(aba.nth(2)), 'Duplicadas 3', 'a aba ativa com o nome e o número');
  assert.equal(await p.locator('.comparacao-cards').count(), 0, 'o caso abre só no clique');
  assert.equal(await p.locator('.lupa-da-barra').count(), 1, 'a lupa do topo');
  await coerente(p, `${nome}, o topo`);
  await capturar(p, `${nome}-1-lista`);

  // a praça filtra a lista e o número da aba; "Todas as praças" volta
  const praca = p.getByRole('dialog', { name: 'Praça' });
  await p.locator('.pd-praca').first().click();
  await praca.locator('[data-valor="RJ"]').click();
  await contar(1);
  assert.match(await texto(linhas.first()), /Praia Fictícia/);
  assert.equal(await texto(aba.nth(2)), 'Duplicadas 1');
  await p.locator('.pd-praca').first().click();
  await praca.locator(`[data-valor="todas"]`).click();
  await contar(3);

  // o caso abre no clique: no computador, no painel ao lado; no celular, dentro do card
  const caso = (titulo) => p.locator('.pd-linha', { hasText: titulo });
  const comparacaoDe = (titulo) => (celular ? caso(titulo).locator('.comparacao-cards') : p.locator('.pd-painel .comparacao-cards'));
  await caso(SP).locator('.pd-linha-nome').click();
  let comparacao = comparacaoDe(SP);
  await comparacao.waitFor();
  if (!celular) assert.equal(await texto(p.locator('.pd-painel .pd-caso-titulo')), SP, 'o painel só com o título');
  assert.equal(await comparacao.locator('.cc-card').count(), 2, 'uma linha por card');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o caso aberto`);
  await capturar(p, `${nome}-2-caso-aberto`);

  // a lixeira de cada card: só o ícone, com "Apagar o card X"
  const lixeira = (codigo) => p.getByRole('button', { name: `Apagar o card ${codigo}`, exact: true }).and(p.locator('.cc-lixeira'));
  assert.equal(await comparacao.locator('.cc-lixeira').count(), 2, `${nome}: uma lixeira por card`);
  assert.equal(await lixeira('0001').getAttribute('data-dica'), 'Apagar o card 0001', 'o nome na Dica do app');
  assert.equal(await texto(lixeira('0001')), '', 'só o ícone');

  // a confirmação embaixo do card, com o foco no Cancelar e a dica do Shift + Enter; o card entregue pede o visto
  await lixeira('0001').click();
  const confirma = comparacao.locator('.confirmar-apagar');
  await confirma.waitFor();
  assert.equal(await foco(p), 'Cancelar', 'o foco no Cancelar');
  assert.match(await texto(confirma.locator('.confirmar-apagar-texto')), /^Apaga o card 0001 e a Produção dele, também no Trello\. Fica o card 0002\.$/);
  const botao = confirma.getByRole('button', { name: 'Apagar o card 0001' });
  const dica = await botao.getAttribute('aria-describedby');
  assert.equal(await texto(p.locator(`[id="${dica}"]`)), 'Shift + Enter apaga.', 'a dica, à vista e no aria-describedby');
  assert.ok(await p.locator(`[id="${dica}"]`).isVisible());
  assert.equal(await botao.isDisabled(), true, 'o visto antes do apagar');
  await confirma.locator('.confirmar-apagar-visto input').check();
  await coerente(p, `${nome}, a confirmação`);
  await capturar(p, `${nome}-3-confirmacao`);
  const antesDoTrello = estado.pedidos.length;
  await botao.focus();
  await p.keyboard.press('Enter');
  await p.keyboard.press(' ');
  await p.waitForTimeout(400);
  assert.equal(await p.locator('.desfazer').count(), 0, 'o Enter não apaga');
  assert.equal(await confirma.count(), 1, 'a confirmação segue aberta');

  // o Esc cancela, e o foco volta à lixeira
  await p.keyboard.press('Escape');
  await confirma.waitFor({ state: 'detached' });
  assert.equal(await foco(p), 'Apagar o card 0001', 'o foco volta à lixeira');

  // pelo teclado: o Enter na lixeira abre, o Shift + Enter apaga; o caso fecha e o foco passa ao caso seguinte
  await p.keyboard.press('Enter');
  await confirma.waitFor();
  await confirma.locator('.confirmar-apagar-visto input').check();
  await botao.focus();
  await p.keyboard.press('Shift+Enter');
  const caixinhas = p.locator('.desfazer-pilha .vaga-y:not(.saindo) .desfazer');
  await caixinhas.first().waitFor();
  assert.equal(await texto(caixinhas.first().locator('.desfazer-texto')), 'Apagou o card 0001. Ele sai do Trello ao fim do Desfazer.');
  await contar(2);
  await p.waitForFunction((rj) => document.activeElement?.closest('.pd-linha')?.textContent?.includes(rj), RJ, { timeout: 5000 });

  // o segundo apagar, noutro caso, antes do fim do primeiro: os dois Desfazer à vista; o foco passa ao caso seguinte
  await p.keyboard.press('Enter');
  comparacao = comparacaoDe(RJ);
  await comparacao.waitFor();
  await lixeira('0003').click();
  await comparacao.getByRole('button', { name: 'Apagar o card 0003' }).and(p.locator('.confirmar-apagar button')).focus();
  await p.keyboard.press('Shift+Enter');
  await p.waitForFunction(() => document.querySelectorAll('.desfazer-pilha .vaga-y:not(.saindo) .desfazer').length === 2, null, { timeout: 10000 });
  await contar(1);
  await p.waitForFunction((t) => document.activeElement?.closest('.pd-linha')?.textContent?.includes(t), TRES, { timeout: 5000 });
  await p.waitForTimeout(450);
  await coerente(p, `${nome}, os dois Desfazer`);
  await capturar(p, `${nome}-4-dois-desfazer`);
  assert.deepEqual(estado.pedidos.slice(antesDoTrello).filter((x) => !x.startsWith('GET ')), [], 'nada escrito no Trello antes do prazo');

  // cada Desfazer devolve o seu caso
  await caixinhas.filter({ hasText: '0003' }).locator('.desfazer-botao').click();
  await contar(2);
  await caixinhas.filter({ hasText: '0001' }).locator('.desfazer-botao').click();
  await contar(3);
  await p.waitForFunction(() => !document.querySelector('.desfazer-pilha .desfazer'), null, { timeout: 10000 });

  // o caso de três cards continua: o foco passa à lixeira da linha seguinte da tabela
  await caso(TRES).locator('.pd-linha-nome').click();
  comparacao = comparacaoDe(TRES);
  await comparacao.waitFor();
  await lixeira('0005').click();
  await comparacao.getByRole('button', { name: 'Apagar o card 0005' }).and(p.locator('.confirmar-apagar button')).focus();
  await p.keyboard.press('Shift+Enter');
  await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Apagar o card 0006', null, { timeout: 5000 });
  assert.equal(await comparacao.locator('.vaga-y:not(.saindo) .cc-card').count(), 2);
  await caixinhas.first().locator('.desfazer-botao').click();
  await comparacao.locator('.cc-card').nth(2).waitFor();
  await p.waitForFunction(() => !document.querySelector('.desfazer-pilha .desfazer'), null, { timeout: 10000 });

  // os Resolvidos: sem passo, só o ícone; o apagar vira um passo com a lista e a hora, e a aba conta
  const abaResolvidos = aba.last();
  assert.equal(await abaResolvidos.getAttribute('aria-label'), 'Resolvidos', 'sem passo, só o ícone');
  await caso(SP).locator('.pd-linha-nome').click();
  comparacao = comparacaoDe(SP);
  await comparacao.waitFor();
  await lixeira('0002').click();
  await comparacao.getByRole('button', { name: 'Apagar o card 0002' }).and(p.locator('.confirmar-apagar button')).click();
  await caixinhas.first().waitFor();
  await p.waitForFunction(() => [...document.querySelectorAll('.pd-abas [role="tab"]')].at(-1)?.getAttribute('aria-label') === 'Resolvidos 1', null, { timeout: 10000 });
  await abaResolvidos.click();
  await p.waitForFunction(() => location.hash === '#/pendencias/resolvidos');
  const passo = p.locator('.pd-linha', { hasText: 'apagado o card 0002' });
  await passo.waitFor();
  assert.equal(await linhas.count(), 1, 'um passo');
  assert.match(await texto(passo.locator('.pd-passo-texto')), new RegExp(`^${SP}: apagado o card 0002\\. Fica o card 0001 ?Duplicadas · \\d{1,2}h(\\d\\d)?$`));
  assert.equal(await texto(abaResolvidos), 'Resolvidos 1', 'a aba escolhida com o nome e o número');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, os Resolvidos`);
  await capturar(p, `${nome}-7-resolvidos-e-o-desfazer`);

  // o desfazer pelos Resolvidos: o passo fecha a vaga, a caixinha sai, a aba fica só com o ícone e o caso volta
  assert.equal(await texto(passo.locator('.pd-passo-desfazer')), 'Devolver a Produção');
  await passo.locator('.pd-passo-desfazer').click();
  await p.locator('[data-fim]').waitFor({ timeout: 10000 });
  assert.equal(await texto(p.locator('[data-fim]')), 'Nada resolvido hoje ainda.');
  await p.waitForFunction(() => !document.querySelector('.desfazer-pilha .desfazer'), null, { timeout: 10000 });
  assert.equal(await texto(abaResolvidos), 'Resolvidos', 'sem o que desfazer, sem o número');
  await p.waitForFunction(() => document.activeElement?.closest('[data-fim]'), null, { timeout: 5000 });
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, os Resolvidos vazios`);
  await capturar(p, `${nome}-8-resolvidos-vazio`);
  await aba.nth(2).click();
  await contar(3);
  assert.match(await texto(caso(SP)), new RegExp(SP), 'o caso voltou às Duplicadas');
  await p.waitForTimeout(350);
  await capturar(p, `${nome}-9-de-volta-nas-duplicadas`);

  // o passo com vários registros (o lote, #596), pelo servidor de verdade: três apagares num passo. A lista abre com
  // um desfazer por registro; o de um registro fecha a vaga dele e devolve só aquele caso, e o "Desfazer os 2" devolve
  // o resto e tira o passo
  const api = (caminho, corpo) => fetch(`${servidor.api}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: corpo && JSON.stringify(corpo) }).then((r) => r.json());
  const casos = (await api('/pendencias')).itens.duplicadas;
  const apagadas = [];
  for (const [titulo, codigo] of [[SP, '0002'], [RJ, '0003'], [TRES, '0005']]) {
    const { cards } = casos.find((c) => c.titulo === titulo);
    const sai = cards.find((c) => c.codigo === codigo);
    const fica = cards.find((c) => c !== sai);
    await api('/pendencias/apagar', { producao: sai.producao, fica: fica.producao });
    const [producao] = (await api(`/producoes?card=${sai.card}`)).producoes;
    apagadas.push({ tipo: 'apagar-da-duplicada', alvo: producao.id, marca: producao.apagada.em, contexto: { claquete: titulo, card: codigo, fica: fica.codigo } });
  }
  const lote = servidor.app.registrarPassoDasPendencias({ quem: CHEFE, lista: 'duplicadas', itens: apagadas });
  await p.reload();
  await abaResolvidos.click();
  const doLote = p.locator(`[data-linha="${lote}"]`);
  await doLote.waitFor();
  assert.match(await texto(doLote.locator('.pd-passo-texto')), / e mais 2/);
  assert.equal(await texto(doLote.locator('.pd-passo-desfazer')), 'Desfazer os 3');
  await doLote.getByRole('button', { name: 'ver os 3' }).click();
  const doItem = (n) => doLote.locator('.pd-passo-itens .vaga-y:not(.saindo) .pd-passo-item').nth(n);
  await doItem(1).getByRole('button', { name: 'devolver a produção' }).waitFor();
  // o verbo do registro só perde a maiúscula do começo: o nome do domínio fica
  assert.equal(await texto(doItem(1).getByRole('button', { name: 'devolver a produção' })), 'devolver a Produção');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o lote aberto`);
  await capturar(p, `${nome}-10-resolvidos-lote`);
  await doItem(1).getByRole('button', { name: 'devolver a produção' }).click();
  await p.waitForFunction(() => document.querySelectorAll('.pd-passo-itens .vaga-y:not(.saindo) .pd-passo-item').length === 2, null, { timeout: 10000 });
  assert.deepEqual((await api('/pendencias')).itens.duplicadas.map((c) => c.titulo).sort(), [RJ, TRES].sort(), 'só o caso daquele registro voltou (o de três cards continua com dois)');
  await doLote.getByRole('button', { name: 'Desfazer os 2' }).click();
  await p.locator('[data-fim]').waitFor({ timeout: 10000 });
  assert.equal((await api('/pendencias')).itens.duplicadas.length, 3, 'o passo inteiro devolveu o resto');

  // o que não se desfaz diz por quê no lugar do botão; o desfazer que recria o card (o card já saiu do Trello) passa
  // pela confirmação do Recriar (o DialogoRecriar). As duas respostas do servidor vêm prontas (o servidor tem os
  // seus testes no vitest)
  const rotulo = `${SP}: apagado o card 0002. Fica o card 0001`;
  const cardDoRecriar = { codigo: '0002', claquete: SP, praca: 'SP', fica: card(1), religadas: 2, roteiros: 1, pdfs: 1 };
  const passoDe = (id, item) => ({ id, lista: 'duplicadas', texto: item.rotulo, em: new Date().toISOString(), itens: [{ id, verbo: 'Recriar o card', naoDesfaz: null, confirma: null, ...item }] });
  const resolvidos = [passoDe('901', { rotulo, confirma: cardDoRecriar }), passoDe('902', { rotulo: `${RJ}: apagado o card 0003. Fica o card 0004`, naoDesfaz: 'Este card já foi recriado (ou está sendo recriado agora).' })];
  await p.route('**/api/pendencias', (r) => r.fulfill({ json: { itens: { atracoes: [], producoes: [], duplicadas: [], manutencao: [], resolvidos }, desligadas: [], atracoes: [] } }));
  await p.reload();
  const semBotao = p.locator('.pd-linha', { hasText: 'apagado o card 0003' });
  await semBotao.waitFor();
  assert.equal(await semBotao.locator('button').count(), 0, 'sem o botão que falharia');
  assert.match(await texto(semBotao), /Este card já foi recriado/);
  assert.equal(await texto(abaResolvidos), 'Resolvidos 1', 'o que não se desfaz não conta na aba');
  await p.locator('.pd-linha', { hasText: 'apagado o card 0002' }).getByRole('button', { name: 'Recriar o card' }).click();
  const dialogo = p.getByRole('dialog', { name: 'Recriar o card …0002' });
  await dialogo.waitFor();
  assert.equal(await dialogo.getByRole('button', { name: 'Recriar o card' }).isDisabled(), true, 'só com o Entendi');
  assert.match(await texto(dialogo), /2 artes voltam do card …0001 para o card novo/);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a confirmação do recriar`);
  await capturar(p, `${nome}-11-resolvidos-recriar`);
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await dialogo.waitFor({ state: 'detached' });
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a recusa no lugar do botão`);
  await capturar(p, `${nome}-12-resolvidos-sem-o-botao`);
  await p.unroute('**/api/pendencias');
  await aba.nth(2).click();
  await p.reload();
  await contar(3);

  // a recusa do servidor: o caso de dois cards sai na hora e volta com o erro à vista
  const RECUSA = 'O servidor recusou o apagar (teste).';
  await p.route('**/api/pendencias/apagar', (r) => r.fulfill({ status: 502, json: { erro: RECUSA } }));
  await caso(SP).locator('.pd-linha-nome').click();
  comparacao = comparacaoDe(SP);
  await comparacao.waitFor();
  await lixeira('0002').click();
  await comparacao.getByRole('button', { name: 'Apagar o card 0002' }).and(p.locator('.confirmar-apagar button')).click();
  const erro = comparacao.locator('[role="alert"]');
  await erro.waitFor({ timeout: 10000 });
  assert.equal(await texto(erro), RECUSA, 'o erro aparece no caso que voltou');
  assert.equal(await linhas.count(), 3);
  await p.unroute('**/api/pendencias/apagar');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a recusa`);
  await capturar(p, `${nome}-5-recusa`);

  // as Duplicadas desligadas no servidor: o fim da lista diz isso
  await p.route('**/api/pendencias', (r) => r.fulfill({ json: { itens: { atracoes: [], producoes: [], duplicadas: [], manutencao: [], resolvidos: [] }, desligadas: ['duplicadas'], atracoes: [] } }));
  await p.reload();
  await p.locator('[data-fim]').waitFor();
  assert.match(await texto(p.locator('[data-fim]')), /^As Duplicadas estão desligadas: /);
  await coerente(p, `${nome}, desligadas`);
  await capturar(p, `${nome}-6-desligadas`);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();

  // o endereço da tela antiga das Duplicadas (#604) leva à aba Duplicadas das Pendências
  const antiga = await abrirTela(navegador, servidor, '#/cadastros/duplicadas', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  await antiga.p.waitForFunction(() => location.hash === '#/pendencias/duplicadas', null, { timeout: 30000 });
  await antiga.p.locator('.pd-linha').first().waitFor({ timeout: 30000 });
  assert.equal(await antiga.p.locator('.pd-abas [role="tab"]').nth(2).getAttribute('aria-selected'), 'true', 'o endereço antigo abre a aba Duplicadas');
  assert.deepEqual(antiga.erros, [], `${nome}: erros no endereço antigo`);
  await antiga.ctx.close();

  // quem não é Administrador não fica na tela, nem pelo endereço antigo
  for (const hash of ['#/pendencias', '#/cadastros/duplicadas']) {
    const outra = await abrirTela(navegador, servidor, hash, { pessoa: OUTRA, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
    await outra.p.waitForFunction(() => !/^#\/(pendencias|cadastros)/.test(location.hash), null, { timeout: 30000 });
    assert.equal(await outra.p.locator('.pendencias').count(), 0, `${hash}: a tela não abre para quem não é Administrador`);
    await outra.ctx.close();
  }
  console.log(`ok: ${nome}: a fila, a praça, o caso no clique, a confirmação com a dica, o teclado e o foco, os dois Desfazer, os Resolvidos, a recusa, a aba desligada e o endereço antigo das Duplicadas`);
}

/**
 * A aba Manutenção (#602), com o servidor de verdade: o card 0002 movido para outro quadro (a Produção fora do Trello,
 * ligada ao caso de SP) e o apagar do card 0007 que parou no Teable. Os dois avisos aparecem; o "ver" do Também abre o
 * caso nas Duplicadas sem remontar a tela; "Manter sem card" e "Deixar no Teable" tiram o aviso, e o Desfazer da
 * caixinha o devolve; "Apagar a Produção…" (só no PROMeiro) abre a confirmação com a conferência, e o Desfazer devolve;
 * a recusa do "Tentar de novo" (o servidor do e2e não tem o Teable para apagar a linha) fica no aviso; o passo vai aos
 * Resolvidos. No fim, o banco volta como estava.
 */
/** os cards que o Trello falso diz estarem em outro quadro (só na Manutenção) */
const MOVIDOS = new Set();
async function naManutencao(navegador, servidor, aparelho, tema) {
  MOVIDOS.add(card(2));
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}-manutencao`;
  const api = (caminho, corpo) => fetch(`${servidor.api}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: corpo && JSON.stringify(corpo) }).then((r) => r.json());
  const producaoDo = async (n) => (await api(`/producoes?card=${card(n)}`)).producoes[0].id;
  const [movida, parada] = [await producaoDo(2), await producaoDo(7)];
  const mudar = (coluna, valor, id) => servidor.db.prepare(`UPDATE producoes SET ${coluna} = ? WHERE id = ?`).run(valor, id);
  mudar('fora_do_trello', JSON.stringify({ como: 'movido', em: ontem(10) }), movida);
  const parou = { em: ontem(11), por: { email: OUTRA, nome: 'Designer Fictícia' }, trello: null, teable: 'falhou', erro: 'tempo esgotado' };
  mudar('apagada', JSON.stringify(parou), parada);

  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias/manutencao', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  // a tela que cai e a proteção remonta (#266) não é erro de página: conta aqui
  p.on('console', (m) => m.type() === 'error' && /não abriu/.test(m.text()) && erros.push(m.text()));
  const avisos = p.locator('.pd-lista .vaga-y:not(.saindo) .am-aviso');
  const aviso = (id) => p.locator(`.am-aviso[data-linha="${id}"]`);
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.pd-lista .vaga-y:not(.saindo) .am-aviso').length === n, n, { timeout: 10000 });
  await avisos.first().waitFor({ timeout: 30000 });
  const aba = p.locator('.pd-abas [role="tab"]').nth(3);
  assert.equal(await texto(aba), 'Manutenção 2', 'a aba com o nome e o número');
  // o que espera há mais tempo primeiro: a saída do Trello (10 h de ontem) antes do apagar (11 h)
  assert.deepEqual(await avisos.evaluateAll((l) => l.map((x) => x.getAttribute('data-linha'))), [`fora:${movida}`, `apagar:${parada}`]);
  const fora = aviso(`fora:${movida}`);
  assert.match(await texto(fora.locator('.am-tipo')), /^fora do Trello$/);
  assert.match((await fora.locator('.am-fatos li').allTextContents()).join(' '), /^O card 0002 foi movido para outro quadro em \d\d\/\d\d, às \d{1,2}h(\d\d)?\. A Produção continua no PROMeiro, com 0 de 2 artes entregues\.$/);
  assert.equal(await texto(fora.locator('.am-tambem')), 'Também: duplicada com o card 0001 ver');
  const parado = aviso(`apagar:${parada}`);
  assert.match((await parado.locator('.am-fatos li').allTextContents()).join(' '), /^Designer Fictícia apagou a Produção em .+\. A linha continua no banco de dados: ele não respondeu\. \(tempo esgotado\)$/);
  assert.deepEqual(await parado.locator('.am-acoes button').allTextContents(), ['Tentar de novo', 'Deixar no banco']);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a lista`);
  await capturar(p, `${nome}-1-lista`);

  // o "ver" do Também abre o caso nas Duplicadas, na mesma tela (a troca de aba não remonta), com o foco no caso
  await p.evaluate(() => void (window.__telaDasPendencias = document.querySelector('.pendencias')));
  await fora.locator('.am-tambem button').click();
  await p.waitForFunction(() => location.hash === '#/pendencias/duplicadas');
  const casoAberto = aparelho === 'celular' ? p.locator('.pd-linha[data-ativa] .comparacao-cards, .pd-linha .pd-linha-nome[aria-expanded="true"]') : p.locator('.pd-painel .pd-caso-titulo');
  await casoAberto.first().waitFor({ timeout: 10000 });
  if (aparelho !== 'celular') assert.equal(await texto(casoAberto), SP, 'o caso ligado aberto');
  assert.equal(await p.evaluate(() => window.__telaDasPendencias === document.querySelector('.pendencias')), true, 'a troca de aba não remonta a tela');
  await p.waitForFunction(() => document.activeElement?.closest('.pd-linha')?.querySelector('.pd-linha-nome b')?.textContent === document.querySelector('.pd-linha[data-ativa] .pd-linha-nome b')?.textContent, null, { timeout: 5000 });
  await p.locator('.pd-abas [role="tab"]').nth(3).click();
  await contar(2);

  // o clique no aviso da Produção fora do Trello abre o card aberto dela, sem sair da tela; o do apagar que parou não abre
  assert.equal(await parado.locator('[data-abre]').count(), 0, `${nome}: o apagar que parou não abre o card`);
  await fora.locator('.am-fatos').click();
  const painel = p.locator('.card-aberto');
  await painel.locator('#prod-aberta-titulo').waitFor({ timeout: 10000 });
  assert.equal(await p.evaluate(() => location.hash), '#/pendencias/manutencao', `${nome}: o card abre sem sair da tela`);
  await capturar(p, `${nome}-2-card`);
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  await p.waitForFunction((id) => document.activeElement?.closest('.am-aviso')?.getAttribute('data-linha') === id && document.activeElement.matches('[data-abre]'), `fora:${movida}`, { timeout: 5000 });
  await contar(2);

  // "Manter sem card": o aviso sai, a caixinha oferece o Desfazer, e o Desfazer o traz de volta
  await fora.getByRole('button', { name: 'Manter sem card' }).click();
  await contar(1);
  const caixinha = p.locator('.desfazer:not(.saindo)').filter({ hasText: 'fica sem card' });
  await caixinha.waitFor();
  assert.equal(await texto(caixinha.locator('.desfazer-texto')), `${SP} fica sem card.`);
  await p.waitForFunction(() => document.activeElement?.closest('.am-aviso')?.getAttribute('data-linha')?.startsWith('apagar:'), null, { timeout: 5000 });
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, mantida sem card`);
  await capturar(p, `${nome}-2-manter-sem-card`);
  await caixinha.locator('.desfazer-botao').click();
  await contar(2);

  // "Apagar a Produção…": a confirmação embaixo, com a conferência (o caso de Duplicadas ligado); o Desfazer devolve
  await fora.getByRole('button', { name: 'Apagar a Produção…' }).click();
  const confirma = fora.locator('.confirmar-apagar');
  await confirma.waitFor();
  assert.equal(await foco(p), 'Cancelar', 'o foco no Cancelar');
  assert.equal(await texto(confirma.locator('.confirmar-apagar-texto')), `Apaga a Produção ${SP} só no PROMeiro: a linha dela e as artes do acervo ficam no banco de dados. O card continua no outro quadro.`);
  const apagar = confirma.getByRole('button', { name: 'Apagar a Produção' });
  assert.equal(await apagar.isDisabled(), true, 'a conferência antes do apagar');
  await confirma.locator('.confirmar-apagar-visto input').check();
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a confirmação`);
  await capturar(p, `${nome}-3-confirmacao`);
  await apagar.click();
  await contar(1);
  const doApagar = p.locator('.desfazer-pilha .vaga-y:not(.saindo) .desfazer');
  await doApagar.first().waitFor();
  assert.equal(await texto(doApagar.first().locator('.desfazer-texto')), `Apagou a Produção ${SP}.`);
  await doApagar.first().locator('.desfazer-botao').click();
  await contar(2);
  await p.waitForFunction(() => !document.querySelector('.desfazer-pilha .desfazer'), null, { timeout: 10000 });

  // "Deixar no Teable": o aviso sai e o Desfazer o devolve
  await parado.getByRole('button', { name: 'Deixar no banco' }).click();
  await contar(1);
  const deixada = p.locator('.desfazer:not(.saindo)').filter({ hasText: 'fica no banco de dados' });
  await deixada.waitFor();
  await deixada.locator('.desfazer-botao').click();
  await contar(2);

  // "Tentar de novo": aqui o servidor não tem o Teable para apagar a linha, e a recusa fica no aviso, que continua
  await parado.getByRole('button', { name: 'Tentar de novo' }).click();
  await parado.locator('[role="alert"]').waitFor({ timeout: 10000 });
  assert.equal(await texto(parado.locator('[role="alert"]')), 'Parou de novo: o banco de dados não está configurado.');
  assert.equal(await avisos.count(), 2);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a recusa`);
  await capturar(p, `${nome}-4-recusa`);

  // deixado no Teable de vez: o passo vai aos Resolvidos, com a lista
  await parado.getByRole('button', { name: 'Deixar no banco' }).click();
  await contar(1);
  await p.locator('.pd-abas [role="tab"]').last().click();
  const passo = p.locator('.pd-linha', { hasText: 'a linha fica no banco de dados' });
  await passo.waitFor();
  assert.match(await texto(passo.locator('.pd-passo-texto')), /Manutenção · \d{1,2}h(\d\d)?$/);
  assert.equal(await texto(passo.locator('.pd-passo-desfazer')), 'Voltar a avisar');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, os Resolvidos`);
  await capturar(p, `${nome}-5-resolvidos`);

  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();

  // o banco volta como estava, para a rodada seguinte
  mudar('fora_do_trello', null, movida);
  mudar('apagada', null, parada);
  MOVIDOS.delete(card(2));
  servidor.db.prepare('DELETE FROM pendencias_sem_card').run();
  servidor.db.prepare('DELETE FROM pendencias_passos_itens').run();
  servidor.db.prepare('DELETE FROM pendencias_passos').run();
  console.log(`ok: ${nome}: os dois avisos, o Também, o card aberto da fora do Trello, manter sem card, o apagar com a conferência, deixar no Teable, a recusa do tentar de novo e os Resolvidos`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  // as atrações com a key das claquetes: as Produções acham a atração e a aba Produções (#597) fica vazia
  const atracoes = [[SP, 'VIRADA NA AVENIDA'], [RJ, 'PRAIA FICTICIA'], [TRES, 'COZINHA FICTICIA']].map(([claquete, key], i) => ({ id: `recAtrPd${i}`, fields: { atracao: claquete.replace(/ \d.*$/, ''), categoria: 'SHOWS', pattern: [key] } }));
  // as keys também no cadastro do PROMeiro (a carga inicial): sem elas, as atrações iriam para a aba Atrações (#600)
  const keysAtracoes = atracoes.map((a) => ({ id: `${a.id}Key`, fields: { key: a.fields.pattern[0], atracoes: [{ id: a.id }] } }));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', KEY_atracoes: 'keys_atracoes_e2e' }, { registros: { ARTE_producao: ARTE, designers: [], atracoes, KEY_atracoes: keysAtracoes } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: os cards no quadro; o que chegar fica anotado
  const estado = { pedidos: [] };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    estado.pedidos.push(`${metodo} ${caminho}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(caminho);
    // o card movido para outro quadro (a Manutenção): a leitura do card aberto confirma que ele saiu
    if (doCard && metodo === 'GET') return Response.json(doCard[2] ? [] : { id: doCard[1], closed: false, checklists: [], ...(MOVIDOS.has(doCard[1]) ? { idBoard: 'outroQuadro' } : {}) });
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(caminho) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
  await s.app.releituraPronta;

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const aparelho of ['computador', 'celular'])
      for (const tema of esquemasDaRodada()) {
        if (!process.env.SO_MANUTENCAO) await naTela(navegador, s, estado, aparelho, tema);
        await naManutencao(navegador, s, aparelho, tema);
      }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
void principal();
