// Ponta a ponta da aba Produções das Pendências (#597), rodado à parte do vitest: `npm run e2e:pendencias-producoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// quatro Produções sem atração fictícias (uma entregue, com a data; duas com a mesma claquete; uma de uma atração sem
// key) e uma que acha a atração pela key da claquete (fica fora). O Administrador abre `#/pendencias/producoes` (as atrações
// sem key do cadastro vão para a aba Atrações, #600, que vem antes): a aba Produções, na ordem da entrega, com o código do card nas claquetes repetidas e a pílula "sem atração". O seletor é o do
// card aberto (no celular, a folha no pé com a claquete no título) e oferece o "Cadastrar «nome»". Escolher grava: o
// item sai (a vaga fecha), o foco passa ao seletor do item seguinte, a caixinha oferece o Desfazer, a atração sem key
// continua sem key e o passo aparece nos Resolvidos, de onde também se desfaz. A recusa do servidor volta ao cartão. No
// computador (1440) e no celular (390), claro e escuro; sem unha, sem check verde, nada vaza para o lado.
//
// Depois, as Produções sem redator (#598): duas ganham um Roteiro sem redator (a Bola Rolando, também sem atração, e a
// Mesa Posta, que acha a atração pela key). A pílula "sem redator" vem depois da "sem atração"; a atração fica sempre na
// primeira coluna e o redator na segunda, nas mesmas colunas em todos os cartões. O redator se escolhe na lista de nomes
// da revisão (`ListaDeNomes`), no balão do card (no celular, a folha no pé); escolher grava no Roteiro ligado, a falta
// sai do cartão, e o Desfazer da caixinha devolve (o Roteiro fica com o redator vazio). O Roteiro de duas Produções
// recebe o redator numa só escolha, e a falta sai das duas.
//
// Por fim, marcar várias (#599): o menu do perfil e o seletor de área por cima da barra das abas, e o cartão com o
// seletor aberto por cima dos vizinhos; o círculo ao passar o mouse, o Ctrl + clique, o Shift + clique, os círculos numa
// parada só do Tab (as setas, o Espaço) e o toque longo no celular; o clique no seletor e no Trello não marca, e com uma
// marcada nenhum cartão sai do lugar. Com duas ou mais, o bloco no alto ("N Produções marcadas"), com os seletores nas
// colunas da lista; desmarcar uma linha a devolve, e o Esc e o "Desmarcar todas" desfazem o bloco. A escolha no bloco
// grava só nas marcadas que têm a falta, num passo só, elas saem, e o Desfazer devolve o grupo marcado. O lote que parou
// no meio tira da marcação a que gravou e mostra a caixinha; o Esc em outra aba não desmarca. No celular, alvos de 44 px
// e o seletor do bloco como folha no pé.
//
// Por fim, o card aberto: o clique no cartão (fora do seletor e do Trello) abre o card aberto da Produção, o mesmo das
// Produções, sem sair da tela (o endereço, a aba e a pílula ficam); o clique no "ligar uma atração" não abre. Ao fechar, a
// lista volta como estava, o foco na claquete, e a atração ligada no card já vale no cartão: a falta sai (ou o cartão sai).
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias-producoes
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Com PARTE=atracao, PARTE=redator, PARTE=marcar ou PARTE=card, só uma das partes;
// com APARELHO=computador ou APARELHO=celular, só um aparelho.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela, assentou } = require('./chegar.cjs');
const { areaDeToque, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias-producoes');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const APARELHOS = process.env.APARELHO ? [process.env.APARELHO] : ['computador', 'celular'];
const REDATORA = 'Redatora Fictícia';
const VOCAB = { programas: [], redatores: [REDATORA, 'Redator Exemplo'], editores: [], pauta: [] };
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const LAJE = 'Show da Laje 27/12 RJ';
const BOLA = 'Bola Rolando 14/12 RJ';
const CORRIDA = 'Corrida da Virada 31/12 SP';
const MESA = 'Mesa Posta 12/12 SP';
const SEM_KEY = 'Fim de Ano Exemplo';
const ontem = (h) => new Date(Date.now() - 86_400_000 + h * 3_600_000).toISOString();
const arte = (id, n, claquete, praca, o) => ({
  id,
  fields: { card_ID: card(n), claquete, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: null, artes: 'VINHETA', praca, filme: null, data_entrada: ontem(n), ...o },
});
const ARTE = [arte('recPrUm', 1, LAJE, 'RJ', { entregue: true, status: '["ENTREGUE"]', data_entrega: ontem(6) }), arte('recPrDois', 2, BOLA, 'RJ'), arte('recPrTres', 3, CORRIDA, 'SP'), arte('recPrQuatro', 4, CORRIDA, 'SP'), arte('recPrCinco', 5, MESA, 'SP')];
// a Mesa Posta tem a key da claquete (a Produção dela acha a atração); o Fim de Ano não tem key
const ATRACOES = [
  { id: 'recAtrMesa', fields: { atracao: 'Mesa Posta', categoria: 'PROGRAMAS', pattern: ['MESA POSTA'] } },
  { id: 'recAtrFim', fields: { atracao: SEM_KEY, categoria: 'SHOWS', pattern: [] } },
];
const KEYS = [];
// a Chefe também é designer: no card aberto, ligar a atração é de quem atribui arte e está ligada a um designer
const DESIGNERS = [{ id: 'recDesChefe', fields: { designer: 'Chefe Fictícia', email: CHEFE, designer_ID: 'membroChefe', status: 'ativo' } }];

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
async function coerente(p, onde) {
  await semCheckVerde(p, onde);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.pendencias *, .desfazer *');
}
const texto = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ').trim();

async function naTela(navegador, servidor, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const celular = aparelho === 'celular';
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias/producoes', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const cartoes = p.locator('.pd-producao');
  await cartoes.first().waitFor({ timeout: 30000 });
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao').length === n, n, { timeout: 10000 });
  const cartao = (claquete, codigo) => (codigo ? cartoes.filter({ hasText: codigo }) : cartoes.filter({ hasText: claquete }));

  // a aba Produções, escolhida, com o número; a ordem da entrega (a entregue com a data, depois as sem data)
  const aba = p.locator('.pd-abas [role="tab"]');
  const abaProducoes = aba.and(p.locator('[aria-selected="true"]'));
  assert.equal(await texto(abaProducoes), 'Produções 4', `${nome}: a aba das Produções, escolhida, com o número`);
  assert.equal(await cartoes.count(), 4, 'a Produção que acha a atração pela key fica fora');
  assert.deepEqual(await cartoes.locator('.pd-producao-nome b').allTextContents(), [LAJE, BOLA, CORRIDA, CORRIDA], 'na ordem da entrega, e as sem data no fim');
  assert.match(await texto(cartao(LAJE).locator('.pd-producao-frase')), /^entrega \d\d\/\d\d/);
  assert.match(await texto(cartao(BOLA).locator('.pd-producao-frase')), /^sem prazo/);
  // o código do card só nas claquetes repetidas
  assert.deepEqual(await p.locator('.pd-producao .pd-codigo').allTextContents(), [card(3).slice(-4), card(4).slice(-4)]);
  assert.equal(await cartao(LAJE).locator('.botao-do-trello').count(), 1, 'o Trello discreto');
  // a pílula "sem atração", sem número
  const pilula = p.locator('.pd-pilulas .cfg-filtro');
  assert.equal(await texto(pilula), 'sem atração');
  if (!celular) {
    const altura = await cartao(BOLA).evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(altura < 70, `${nome}: o cartão de uma linha no computador (${altura}px)`);
    // o mouse no meio do ícone do Trello não muda a altura da linha nem o lugar do ícone: antes, o texto que se abria
    // quebrava a linha, o ícone saía de baixo do mouse e a linha tremia
    // a medida só vale com a tela parada: a entrada dela (`surgir`, 4 px para cima) ainda corre quando o cartão aparece
    await assentou(p);
    for (const c of [cartao(BOLA), cartao(CORRIDA, card(3).slice(-4))]) {
      const trello = c.locator('.botao-do-trello');
      const medir = () => c.evaluate((el) => {
        const r = el.querySelector('.botao-do-trello svg').getBoundingClientRect();
        return [el.getBoundingClientRect().height, r.left, r.top];
      });
      const antes = await medir();
      const caixa = await trello.locator('svg').boundingBox();
      await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
      for (let i = 0; i < 6; i++) {
        await p.waitForTimeout(80);
        assert.deepEqual(await medir(), antes, `${nome}: o hover no Trello não muda a altura da linha nem o lugar do ícone`);
      }
      assert.equal(await trello.evaluate((el) => el.matches(':hover')), true, `${nome}: o ícone continua embaixo do mouse`);
      assert.equal(await trello.evaluate((el) => el.getAttribute('data-dica') ?? el.getAttribute('title')), 'Abrir no Trello', `${nome}: o nome na dica`);
      await p.mouse.move(0, 0);
    }
  }
  await coerente(p, `${nome}, a lista`);
  await capturar(p, `${nome}-1-producoes`);

  // a pílula filtra sem mudar o número da aba, e desliga
  await pilula.click();
  assert.equal(await pilula.getAttribute('aria-pressed'), 'true');
  assert.equal(await cartoes.count(), 4);
  assert.equal(await texto(abaProducoes), 'Produções 4');
  await pilula.click();
  assert.equal(await pilula.getAttribute('aria-pressed'), 'false');

  // o seletor do card aberto: o botão "ligar uma atração" e o balão com a busca e o "Cadastrar «nome»"; no celular, a
  // folha no pé com a claquete no título
  const botaoDe = (claquete) => cartao(claquete).locator('.pd-seletor > button');
  assert.equal(await texto(botaoDe(BOLA)), 'ligar uma atração');
  await botaoDe(BOLA).click();
  const seletor = p.locator('.seletor-atracao:not(.saindo)');
  await seletor.waitFor();
  if (celular) {
    assert.equal(await seletor.evaluate((el) => el.classList.contains('no-pe')), true, 'no celular, a folha no pé');
    assert.equal(await texto(seletor.locator('.seletor-atracao-titulo')), BOLA, 'com a claquete no título');
  }
  if (celular) {
    // o último cartão também sobe para cima da folha: o fim da lista continua alcançável
    await seletor.locator('input').press('Escape');
    await p.locator('.seletor-atracao').waitFor({ state: 'detached' });
    const ultimo = cartoes.last();
    await ultimo.locator('.pd-seletor > button').click();
    await seletor.waitFor();
    await p.waitForTimeout(700);
    const [fundo, topo] = await Promise.all([ultimo.evaluate((el) => el.getBoundingClientRect().bottom), seletor.evaluate((el) => el.getBoundingClientRect().top)]);
    assert.ok(fundo <= topo + 1, `${nome}: o último cartão fica acima da folha (${fundo} > ${topo})`);
    await seletor.locator('input').press('Escape');
    await p.locator('.seletor-atracao').waitFor({ state: 'detached' });
    await botaoDe(BOLA).click();
    await seletor.waitFor();
  }
  await seletor.locator('input').fill('Laje Inventada');
  await seletor.getByRole('option', { name: /Cadastrar «Laje Inventada»/ }).waitFor();
  await seletor.locator('input').fill('');
  await p.waitForTimeout(300);
  await coerente(p, `${nome}, o seletor`);
  await capturar(p, `${nome}-2-seletor`);

  // escolher grava: o item sai, o foco passa ao seletor do seguinte e a caixinha oferece o Desfazer
  await seletor.getByRole('option', { name: SEM_KEY, exact: true }).click();
  await contar(3);
  await p.waitForFunction((rotulo) => document.activeElement?.getAttribute('aria-label') === rotulo, `Atração de ${CORRIDA}`, { timeout: 5000 });
  const caixinha = p.locator('.desfazer:not(.saindo)');
  await caixinha.waitFor();
  assert.equal(await texto(caixinha.locator('.desfazer-texto')), `${BOLA} ligada a ${SEM_KEY}`);
  assert.equal(await texto(abaProducoes), 'Produções 3');
  assert.deepEqual(KEYS, [], 'a atração sem key continua sem key');
  assert.deepEqual(ATRACOES[1].fields.pattern, []);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, ligada`);
  await capturar(p, `${nome}-3-ligada`);

  // o Desfazer da caixinha devolve o item
  await caixinha.locator('.desfazer-botao').click();
  await contar(4);
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });

  // de novo, e o passo vai para os Resolvidos, que também desfazem
  await botaoDe(BOLA).click();
  await p.locator('.seletor-atracao:not(.saindo)').getByRole('option', { name: SEM_KEY, exact: true }).click();
  await contar(3);
  const abaResolvidos = aba.and(p.locator('[aria-label^="Resolvidos"]'));
  await p.waitForFunction(() => [...document.querySelectorAll('.pd-abas [role="tab"]')].some((a) => a.getAttribute('aria-label') === 'Resolvidos 1'), null, { timeout: 10000 });
  await abaResolvidos.click();
  await p.waitForFunction(() => location.hash === '#/pendencias/resolvidos');
  const passo = p.locator('.pd-linha', { hasText: `${BOLA}: atração ${SEM_KEY}` });
  await passo.waitFor();
  assert.match(await texto(passo.locator('.pd-passo-texto')), new RegExp(`^${BOLA}: atração ${SEM_KEY} ?Produções · \\d{1,2}h(\\d\\d)?$`));
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, os Resolvidos`);
  await capturar(p, `${nome}-4-resolvidos`);
  await passo.getByRole('button', { name: 'Desligar a atração' }).click();
  await p.locator('[data-fim]').waitFor({ timeout: 10000 });
  // o texto do fim começa na mesma borda do botão embaixo dele
  const bordas = await p.locator('[data-fim]').evaluate((fim) => {
    const r = document.createRange();
    r.selectNodeContents(fim.querySelector('.vazio-a-mao'));
    return [r.getBoundingClientRect().left, fim.querySelector('.botao')?.getBoundingClientRect().left];
  });
  if (bordas[1] !== undefined) assert.ok(Math.abs(bordas[0] - bordas[1]) <= 1, `o texto fora da borda do botão: ${bordas}`);
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 12000 });

  // o endereço da aba; a recusa do servidor volta ao cartão
  await p.evaluate(() => (location.hash = '#/pendencias/producoes'));
  await contar(4);
  const RECUSA = 'O Teable recusou (teste). Nada mudou no PROMeiro.';
  await p.route('**/api/pendencias/ligar', (r) => r.fulfill({ status: 502, json: { erro: RECUSA } }));
  await botaoDe(BOLA).click();
  await p.locator('.seletor-atracao:not(.saindo)').getByRole('option', { name: SEM_KEY, exact: true }).click();
  const erro = cartao(BOLA).locator('[role="alert"]');
  await erro.waitFor({ timeout: 10000 });
  assert.equal(await texto(erro), RECUSA);
  assert.equal(await cartoes.count(), 4);
  await p.unroute('**/api/pendencias/ligar');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, a recusa`);
  await capturar(p, `${nome}-5-recusa`);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: a ordem da entrega, o código nas repetidas, a pílula, o seletor do card, o ligar com o foco e o Desfazer, os Resolvidos e a recusa`);
}

/** As Produções sem redator (#598): a Bola Rolando e a Mesa Posta com um Roteiro sem redator. */
async function redatorNaTela(navegador, servidor, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}-redator`;
  const celular = aparelho === 'celular';
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias/producoes', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const cartoes = p.locator('.pd-producao');
  await cartoes.first().waitFor({ timeout: 30000 });
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao').length === n, n, { timeout: 10000 });
  const cartao = (claquete) => cartoes.filter({ hasText: claquete });
  const colunas = (claquete) => cartao(claquete).locator('.pd-producao-coluna');
  const seletor = (claquete, campo) => cartao(claquete).locator(`.pd-seletor[data-campo="${campo}"] .cu-valor`);

  // a Mesa Posta entra só pelo redator; a Bola Rolando tem as duas faltas
  await contar(5);
  assert.deepEqual(await cartoes.locator('.pd-producao-nome b').allTextContents(), [LAJE, BOLA, CORRIDA, CORRIDA, MESA]);
  assert.deepEqual(await p.locator('.pd-pilulas .cfg-filtro').allTextContents(), ['sem atração', 'sem redator']);
  // as duas colunas, a atração sempre na primeira e o redator na segunda
  assert.deepEqual(await colunas(BOLA).evaluateAll((cs) => cs.map((c) => c.querySelector('.pd-seletor')?.getAttribute('data-campo') ?? '')), ['atracao', 'redator']);
  assert.deepEqual(await colunas(MESA).evaluateAll((cs) => cs.map((c) => c.querySelector('.pd-seletor')?.getAttribute('data-campo') ?? '')), ['', 'redator']);
  assert.equal(await seletor(BOLA, 'redator').textContent(), 'escolher o redator');
  const [atracaoDaBola, redatorDaBola, redatorDaMesa] = await Promise.all([seletor(BOLA, 'atracao'), seletor(BOLA, 'redator'), seletor(MESA, 'redator')].map((l) => l.evaluate((el) => el.getBoundingClientRect())));
  if (celular) assert.ok(atracaoDaBola.top <= redatorDaBola.top && (atracaoDaBola.top < redatorDaBola.top || atracaoDaBola.left < redatorDaBola.left), `${nome}: no celular, a atração antes do redator`);
  else {
    assert.ok(atracaoDaBola.right <= redatorDaBola.left, `${nome}: a atração na primeira coluna, o redator na segunda`);
    assert.equal(Math.round(redatorDaBola.left), Math.round(redatorDaMesa.left), `${nome}: o redator na mesma coluna em todos os cartões`);
    const altura = await cartao(BOLA).evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(altura < 70, `${nome}: as duas faltas numa linha só (${altura}px)`);
  }
  await coerente(p, `${nome}, as duas colunas`);
  await capturar(p, `${nome}-1-colunas`);

  // a pílula "sem redator" filtra
  await p.locator('.pd-pilulas .cfg-filtro', { hasText: 'sem redator' }).click();
  await contar(2);
  assert.deepEqual(await p.locator('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao .pd-producao-nome b').allTextContents(), [BOLA, MESA]);
  await p.locator('.pd-pilulas .cfg-filtro', { hasText: 'sem redator' }).click();
  await contar(5);

  // 19/12/2026: o balão dos designers do card aberto (o BalaoDeEscolha), com a bolinha das iniciais de cada redator e a
  // claquete ao lado do título; no celular, a folha no pé
  await seletor(MESA, 'redator').click();
  const balao = p.locator('.pd-balao-redator');
  await balao.waitFor();
  assert.equal(await balao.locator('.escolha-nome-menu').count(), 0, 'não é mais a lista de nomes da revisão');
  assert.deepEqual(await balao.locator('ul button .n').allTextContents(), [REDATORA, 'Redator Exemplo']);
  assert.equal(await balao.locator('ul button .cfg-pessoa .cu-bolinha').count(), 2, 'cada redator com a bolinha das iniciais');
  assert.ok((await texto(balao.locator('.cfg-escolher-titulo'))).startsWith('Escolher o redator'), 'o título do balão');
  assert.equal(await texto(balao.locator('.cfg-escolher-titulo > span')), MESA, 'a claquete ao lado do título');
  if (celular) assert.equal(await balao.evaluate((el) => el.classList.contains('folha-que-sobe')), true, 'no celular, a folha no pé');
  // a busca acha o redator; o nome que não está na lista vira o "Usar «nome»"
  await balao.getByRole('textbox', { name: 'Buscar' }).fill('redator exemplo');
  assert.deepEqual(await balao.locator('ul button .n').allTextContents(), ['Redator Exemplo']);
  await balao.getByRole('textbox', { name: 'Buscar' }).fill('Fulana Nova');
  assert.deepEqual(await balao.locator('ul button .n').allTextContents(), ['Usar “Fulana Nova”']);
  await balao.getByRole('textbox', { name: 'Buscar' }).fill('');
  await p.waitForTimeout(300);
  await coerente(p, `${nome}, o seletor do redator`);
  await capturar(p, `${nome}-2-seletor`);

  // escolher grava no Roteiro ligado: a Mesa Posta sai, e a caixinha oferece o Desfazer
  await balao.getByRole('button', { name: REDATORA, exact: true }).click();
  await contar(4);
  const caixinha = p.locator('.desfazer:not(.saindo)');
  await caixinha.waitFor();
  assert.equal(await texto(caixinha.locator('.desfazer-texto')), `${MESA} com o redator ${REDATORA}`);
  assert.equal(metaDoRoteiro(servidor, 'rot-mesa').redator, REDATORA);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o redator dado`);
  await capturar(p, `${nome}-3-redator-dado`);
  await caixinha.locator('.desfazer-botao').click();
  await contar(5);
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });
  // o redator vazio, como o "Deixar em branco" da revisão
  assert.equal(metaDoRoteiro(servidor, 'rot-mesa').redator, '');

  // na Bola Rolando, o redator sai do cartão e a atração fica, na primeira coluna
  await seletor(BOLA, 'redator').click();
  await p.locator('.pd-balao-redator').getByRole('button', { name: REDATORA, exact: true }).click();
  await cartao(BOLA).locator('.pd-seletor[data-campo="redator"]').waitFor({ state: 'detached' });
  assert.equal(await cartao(BOLA).locator('.pd-seletor[data-campo="atracao"]').count(), 1);
  await p.locator('.desfazer:not(.saindo)').waitFor();
  await p.waitForTimeout(350);
  await capturar(p, `${nome}-4-so-a-atracao`);
  await p.locator('.desfazer:not(.saindo) .desfazer-botao').click();
  await cartao(BOLA).locator('.pd-seletor[data-campo="redator"]').waitFor();
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });
  assert.equal(metaDoRoteiro(servidor, 'rot-bola').redator, '');

  // o Roteiro da Mesa Posta também é o de uma Corrida: escolher numa tira a falta das duas, num passo só
  const corrida = cartoes.filter({ hasText: card(3).slice(-4) });
  servidor.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE card_id = ?').run('rot-mesa', card(3));
  await p.reload();
  await corrida.locator('.pd-seletor[data-campo="redator"]').waitFor({ timeout: 30000 });
  await seletor(MESA, 'redator').click();
  await p.locator('.pd-balao-redator').getByRole('button', { name: REDATORA, exact: true }).click();
  await contar(4);
  await corrida.locator('.pd-seletor[data-campo="redator"]').waitFor({ state: 'detached' });
  assert.equal(await corrida.locator('.pd-seletor[data-campo="atracao"]').count(), 1, 'a Corrida fica com a atração');
  const juntas = await texto(p.locator('.desfazer:not(.saindo) .desfazer-texto'));
  assert.ok(juntas.includes(MESA) && juntas.includes(CORRIDA), `${nome}: a caixinha diz as duas claquetes (${juntas})`);
  assert.equal(metaDoRoteiro(servidor, 'rot-mesa').redator, REDATORA);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o Roteiro de duas Produções`);
  await capturar(p, `${nome}-5-roteiro-de-duas`);
  await p.locator('.desfazer:not(.saindo) .desfazer-botao').click();
  await corrida.locator('.pd-seletor[data-campo="redator"]').waitFor();
  await contar(5);
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });
  servidor.db.prepare('UPDATE producoes SET roteiro_id = NULL WHERE card_id = ?').run(card(3));
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: as duas colunas, a pílula "sem redator", o balão dos designers com as bolinhas, o redator no Roteiro, o Desfazer e o Roteiro de duas Produções`);
}

/** Nos outros estilos: a borda dos filtros é uma sombra de 3 px (Retrô) e cabe na fila que rola; a barra solta deixa ver o
    fundo da página (o degradê do Gradientes) e, presa no alto, tem o fundo cheio, também com o movimento reduzido. */
async function barraNosEstilos(p, nome) {
  const estilo = (e) => p.evaluate((e) => document.documentElement.setAttribute('data-estilo', e), e).then(() => p.waitForTimeout(300));
  await estilo('retro');
  const folga = await p.locator('.pd-pilulas').evaluate((e) => {
    const [fila, filtro] = [e, e.querySelector('.cfg-filtro')].map((x) => x.getBoundingClientRect());
    return Math.min(filtro.top - fila.top, fila.bottom - filtro.bottom);
  });
  assert.ok(folga >= 3, `${nome}: a borda do filtro inteira no Retrô (${folga})`);
  await capturar(p, `${nome}-0-retro`);
  await estilo('gradientes');
  const barra = () => p.locator('.pd-barra').evaluate((e) => ({ topo: Math.round(e.getBoundingClientRect().top), fundo: getComputedStyle(e).backgroundColor }));
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await p.emulateMedia({ reducedMotion });
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(150);
    assert.equal((await barra()).fundo, 'rgba(0, 0, 0, 0)', `${nome}: solta, a barra deixa ver o degradê (${reducedMotion})`);
    await p.evaluate(() => scrollTo(0, 400));
    await p.waitForTimeout(150);
    const presa = await barra();
    assert.equal(presa.topo, 0, `${nome}: a barra presa no alto`);
    assert.match(presa.fundo, /^rgb\(/, `${nome}: presa, a barra tem o fundo cheio (${reducedMotion})`);
  }
  await p.emulateMedia({ reducedMotion: null });
  await p.evaluate(() => (scrollTo(0, 0), document.documentElement.removeAttribute('data-estilo')));
  await p.waitForTimeout(300);
}

/** As camadas (#599): o menu do perfil e o seletor de área se abrem por cima da barra das abas (o clique cai neles, não
    nela); a vaga com o seletor aberto fica por cima dos cartões vizinhos e, ao rolar, por baixo da barra das abas. */
async function camadasNaTela(p, nome, celular) {
  const porCima = (menu) =>
    p.evaluate((menu) => {
      const m = document.querySelector(menu).getBoundingClientRect();
      const b = document.querySelector('.pd-barra').getBoundingClientRect();
      const y = (Math.max(m.top, b.top) + Math.min(m.bottom, b.bottom)) / 2;
      if (y <= Math.max(m.top, b.top)) return `${menu} não passa sobre a barra das abas`;
      const el = document.elementFromPoint((m.left + m.right) / 2, y);
      return el?.closest(menu) ? '' : `no ponto, ${el?.className}`;
    }, menu);
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel').waitFor();
  assert.equal(await porCima('.perfil-painel'), '', `${nome}: o menu do perfil por cima da barra das abas`);
  await p.waitForTimeout(200);
  await capturar(p, `${nome}-0-menu-do-perfil`);
  await p.keyboard.press('Escape');
  await p.locator('.perfil-painel').waitFor({ state: 'detached' });
  if (await p.locator('.barra-topo .seletor-area').count()) {
    await p.locator('.barra-topo .seletor-area').click();
    await p.locator('.areas-menu').waitFor();
    assert.equal(await porCima('.areas-menu'), '', `${nome}: o seletor de área por cima da barra das abas`);
    await p.keyboard.press('Escape');
    await p.locator('.areas-menu').waitFor({ state: 'detached' });
  }
  if (celular) await barraNosEstilos(p, nome);
  // o seletor aberto na primeira Produção: por cima da segunda (no celular, a folha no pé por cima dos cartões)
  const primeira = p.locator('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao').first();
  await primeira.locator('.pd-seletor[data-campo="atracao"] > button').click();
  const balao = p.locator('.seletor-atracao:not(.saindo)');
  await balao.waitFor();
  await p.waitForTimeout(300);
  const noBalao = () => balao.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return !!document.elementFromPoint(r.left + 12, r.bottom - 12)?.closest('.seletor-atracao');
  });
  assert.ok(await noBalao(), `${nome}: o seletor aberto por cima dos cartões vizinhos`);
  if (!celular) {
    // ao rolar, o cartão com o seletor passa por baixo da barra das abas
    await p.evaluate(() => {
      const b = document.querySelector('.pd-barra').getBoundingClientRect();
      const c = document.querySelector('.seletor-atracao:not(.saindo)').closest('.pd-producao').getBoundingClientRect();
      scrollBy(0, c.top - b.bottom + c.height / 2);
    });
    await p.waitForTimeout(200);
    const naBarra = await p.evaluate(() => {
      const b = document.querySelector('.pd-barra').getBoundingClientRect();
      return !!document.elementFromPoint(b.left + 4, b.bottom - 2)?.closest('.pd-barra');
    });
    assert.ok(naBarra, `${nome}: a barra das abas por cima do cartão com o seletor aberto`);
  }
  await balao.locator('input').press('Escape');
  await p.locator('.seletor-atracao').waitFor({ state: 'detached' });
  await p.evaluate(() => scrollTo(0, 0));
  await p.mouse.move(1, 1);
  await p.waitForTimeout(300);
}

/** Marcar várias (#599), no computador e no celular. Na lista: a Laje, a Bola (sem atração e sem redator), as duas
    Corridas e a Mesa (sem redator). */
async function marcarNaTela(navegador, servidor, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}-marcar`;
  const celular = aparelho === 'celular';
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias/producoes', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  // o "Abrir no Trello" não abre outra aba no teste
  await p.addInitScript(() => document.addEventListener('click', (e) => e.target instanceof Element && e.target.closest('.botao-do-trello') && e.preventDefault()));
  await p.reload();
  const naLista = p.locator('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao');
  await naLista.first().waitFor({ timeout: 30000 });
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao').length === n, n, { timeout: 10000 });
  await contar(5);
  const cartao = (claquete) => naLista.filter({ hasText: claquete });
  const corrida = (n) => naLista.filter({ hasText: card(n).slice(-4) });
  const marcado = async (l) => (await l.locator('.marcar-circulo').getAttribute('aria-pressed')) === 'true';
  const bloco = p.locator('.vaga-y:not(.saindo) > .vaga-dentro > .bloco-marcadas');
  const linhasDoBloco = bloco.locator('.vaga-y:not(.saindo) .bloco-marcada');
  const semBloco = () => p.waitForFunction(() => !document.querySelector('.vaga-y:not(.saindo) > .vaga-dentro > .bloco-marcadas'), null, { timeout: 10000 });
  const noNome = (l) => l.locator('.pd-producao-nome b');
  const cdp = celular ? await ctx.newCDPSession(p) : null;
  /** o toque longo: o dedo parado no nome por 700 ms, depois que as vagas param de se mexer */
  const segurar = async (l) => {
    await p.waitForTimeout(450);
    const c = await noNome(l).boundingBox();
    const ponto = { x: c.x + 8, y: c.y + c.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto] });
    await p.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(100);
  };
  /** o toque simples, depois que as vagas param de se mexer */
  const tocar = async (l) => {
    await p.waitForTimeout(450);
    const c = await noNome(l).boundingBox();
    await p.touchscreen.tap(c.x + 8, c.y + c.height / 2);
  };
  /** marcar com o gesto do aparelho: o Ctrl + clique no computador, o toque (depois do longo) no celular */
  const marcarCom = async (l) => (celular ? tocar(l) : noNome(l).click({ modifiers: ['ControlOrMeta'] }));

  await camadasNaTela(p, nome, celular);
  /** onde estão os nomes de todos os cartões */
  const lugares = () => naLista.locator('.pd-producao-nome b').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => [Math.round(r.x), Math.round(r.y)]));
  const antes = await lugares();
  // #634: no computador, sem nada marcado, a coluna do círculo fica recolhida: o nome começa na margem do cartão
  const doCartaoAoNome = () => naLista.first().evaluate((el) => Math.round(el.querySelector('.pd-producao-nome b').getBoundingClientRect().left - el.getBoundingClientRect().left));
  if (!celular) assert.ok((await doCartaoAoNome()) <= 30, `${nome}: sem o vão do círculo (${await doCartaoAoNome()})`);
  // e o alvo do nome tem 24 px (44 no toque)
  const alvo = await areaDeToque(naLista.locator('.pd-producao-abrir').first());
  assert.ok(alvo.h >= (celular ? 44 : 24) - 1, `${nome}: o alvo do nome (${alvo.h})`);
  await p.evaluate(() => scrollTo(0, 0));
  if (celular) {
    // sem nada marcado, o toque simples não marca (abre o card, como nas Produções), e o círculo não aparece nem recebe
    // o toque
    await tocar(cartao(LAJE));
    await p.locator('.card-aberto').waitFor({ timeout: 10000 });
    await p.locator('.card-aberto-fechar').click();
    await p.locator('.card-aberto').waitFor({ state: 'detached' });
    assert.equal(await marcado(cartao(LAJE)), false, `${nome}: o toque simples não começa a seleção`);
    assert.deepEqual(await cartao(LAJE).locator('.marcar-circulo').evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).pointerEvents]), ['0', 'none']);
    await segurar(cartao(LAJE));
  } else {
    // o círculo aparece ao passar o mouse, e o clique nele marca
    const circulo = cartao(LAJE).locator('.marcar-circulo');
    assert.equal(await circulo.evaluate((el) => getComputedStyle(el).opacity), '0', `${nome}: parado, sem o círculo`);
    await noNome(cartao(LAJE)).hover();
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.pd-producao .marcar-circulo')).opacity === '1', null, { timeout: 3000 });
    // o alvo do círculo tem 24 px, sem encostar no nome (#634)
    const [alvoDoCirculo, desenho, nomeNoCartao] = await Promise.all([circulo.boundingBox(), circulo.locator('span').boundingBox(), cartao(LAJE).locator('.pd-producao-nome b').boundingBox()]);
    assert.ok(alvoDoCirculo.width >= 24 && alvoDoCirculo.height >= 24, `${nome}: o alvo do círculo (${alvoDoCirculo.width} x ${alvoDoCirculo.height})`);
    assert.ok(nomeNoCartao.x - (desenho.x + desenho.width) >= 6 && nomeNoCartao.x >= alvoDoCirculo.x + alvoDoCirculo.width, `${nome}: o círculo afastado do nome`);
    await capturar(p, `${nome}-1-circulo-no-mouse`);
    await circulo.click();
  }
  assert.equal(await marcado(cartao(LAJE)), true, `${nome}: a Laje marcada`);
  assert.equal(await cartao(LAJE).locator('.marcar-circulo').getAttribute('aria-pressed'), 'true');
  // com uma marcada, o círculo em todos, e no computador a coluna dele abre em todos (#634), de lado, sem mudar a altura de nada
  await p.waitForTimeout(400);
  assert.equal(await naLista.locator('.marcar-circulo').evaluateAll((cs) => cs.every((c) => getComputedStyle(c).opacity === '1' && getComputedStyle(c).pointerEvents !== 'none')), true, `${nome}: o círculo em todos`);
  const abertos = await lugares();
  assert.deepEqual(abertos.map(([, y]) => y), antes.map(([, y]) => y), `${nome}: com uma marcada, nenhum cartão sobe nem desce`);
  if (celular) assert.deepEqual(abertos, antes, `${nome}: no celular, nem de lado`);
  else assert.ok(abertos.every(([x], i) => x > antes[i][0]) && new Set(abertos.map(([x]) => x)).size === 1, `${nome}: a coluna do círculo abre em todos`);
  assert.equal(await bloco.count(), 0, 'uma marcada não faz bloco');
  await p.mouse.move(1, 1);
  await coerente(p, `${nome}, uma marcada`);
  await capturar(p, `${nome}-2-uma-marcada`);

  // o seletor e o Trello fazem só o que já faziam, mesmo com a seleção começada
  await cartao(BOLA).locator('.pd-seletor[data-campo="atracao"] > button').click();
  const balao = p.locator('.seletor-atracao:not(.saindo)');
  await balao.waitFor();
  await balao.locator('input').press('Escape');
  await p.locator('.seletor-atracao').waitFor({ state: 'detached' });
  assert.equal(await marcado(cartao(BOLA)), false, `${nome}: o clique no seletor não marca`);
  assert.equal(await marcado(cartao(LAJE)), true, `${nome}: o Esc do seletor não desmarca`);
  if (celular) await cartao(BOLA).locator('.botao-do-trello').tap();
  else {
    await cartao(BOLA).locator('.botao-do-trello').click();
    // o botão do Trello que se expande e a Dica dele recolhem
    await p.mouse.move(1, 1);
    await p.waitForTimeout(400);
  }
  assert.equal(await marcado(cartao(BOLA)), false, `${nome}: o clique no Trello não marca`);

  // a segunda marcada: as duas saem da lista e se juntam no bloco, no alto
  await marcarCom(cartao(BOLA));
  await bloco.waitFor();
  await contar(3);
  assert.equal(await texto(bloco.locator('.bloco-marcadas-cabeca b')), '2 Produções marcadas');
  assert.deepEqual(await linhasDoBloco.locator('.pd-producao-nome b').allTextContents(), [LAJE, BOLA]);
  // um seletor por falta (a atração das duas, o redator da Bola), nas colunas da lista
  assert.deepEqual(await bloco.locator('.pd-seletor').evaluateAll((s) => s.map((x) => x.getAttribute('data-campo'))), ['atracao', 'redator']);
  if (!celular) {
    const [noBloco, naCorrida] = await Promise.all([bloco.locator('.pd-seletor[data-campo="atracao"]'), corrida(3).locator('.pd-seletor[data-campo="atracao"]')].map((l) => l.evaluate((el) => el.getBoundingClientRect().left)));
    assert.equal(Math.round(noBloco), Math.round(naCorrida), `${nome}: o seletor do bloco na coluna da lista`);
    const [cabeca, seletor] = await Promise.all([bloco.locator('.bloco-marcadas-cabeca'), bloco.locator('.bloco-marcadas-seletores')].map((l) => l.evaluate((el) => el.getBoundingClientRect().top)));
    assert.ok(Math.abs(cabeca - seletor) < 6, `${nome}: os seletores na linha do título`);
  } else {
    // no celular, os seletores no fim do bloco, e os alvos de 44 px
    const [ultimaLinha, seletores] = await Promise.all([linhasDoBloco.last(), bloco.locator('.bloco-marcadas-seletores')].map((l) => l.evaluate((el) => el.getBoundingClientRect())));
    assert.ok(seletores.top >= ultimaLinha.bottom - 1, `${nome}: os seletores no fim do bloco`);
    for (const [o, l] of [['a linha do bloco', linhasDoBloco.first()], ['o círculo do bloco', linhasDoBloco.first().locator('.marcar-circulo')], ['o "Desmarcar todas"', bloco.getByRole('button', { name: 'Desmarcar todas' })], ['o círculo do cartão', cartao(MESA).locator('.marcar-circulo')]]) {
      const h = await l.evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(h >= 43.5, `${nome}: ${o} com 44 px (${h})`);
    }
  }
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o bloco`);
  await capturar(p, `${nome}-3-bloco`);

  // "Desmarcar todas" desfaz o bloco
  await bloco.getByRole('button', { name: 'Desmarcar todas' }).click();
  await semBloco();
  await contar(5);
  assert.equal(await naLista.locator('.marcar-circulo[aria-pressed="true"]').count(), 0);

  if (celular) {
    // o toque longo começa de novo; daí em diante, o toque marca e desmarca
    await segurar(cartao(LAJE));
    await tocar(cartao(BOLA));
    await tocar(corrida(3));
    await tocar(corrida(4));
  } else {
    // o Ctrl + clique e o Shift + clique, que marca o intervalo da última marcada até ali
    await noNome(cartao(LAJE)).click({ modifiers: ['ControlOrMeta'] });
    await noNome(corrida(4)).click({ modifiers: ['Shift'] });
    assert.equal(await p.evaluate(() => getSelection()?.toString() ?? ''), '', 'o Shift + clique não seleciona o texto');
  }
  await bloco.waitFor();
  await contar(1);
  assert.equal(await texto(bloco.locator('.bloco-marcadas-cabeca b')), '4 Produções marcadas');
  // desmarcar uma linha do bloco a devolve à lista
  await linhasDoBloco.filter({ hasText: card(4).slice(-4) }).locator('.marcar-circulo').click();
  await contar(2);
  assert.equal(await texto(bloco.locator('.bloco-marcadas-cabeca b')), '3 Produções marcadas');
  assert.equal(await marcado(corrida(4)), false);

  // a atração no bloco grava nas três num passo só: a Laje e a Corrida saem; a Bola fica, com o redator, ainda marcada
  await bloco.locator('.pd-seletor[data-campo="atracao"] > button').click();
  const doBloco = p.locator('.seletor-atracao:not(.saindo)');
  await doBloco.waitFor();
  if (celular) {
    assert.equal(await doBloco.evaluate((el) => el.classList.contains('no-pe')), true, `${nome}: o seletor do bloco é a folha no pé`);
    assert.equal(await texto(doBloco.locator('.seletor-atracao-titulo')), 'Produções marcadas');
  }
  await p.waitForTimeout(300);
  await capturar(p, `${nome}-4-seletor-do-bloco`);
  const ultimo = servidor.db.prepare('SELECT coalesce(max(id), 0) AS m FROM pendencias_passos').get().m;
  await doBloco.getByRole('option', { name: SEM_KEY, exact: true }).click();
  await semBloco();
  await contar(3);
  assert.equal(await marcado(cartao(BOLA)), true, `${nome}: a Bola, que ainda tem o redator, continua marcada`);
  assert.equal(await cartao(BOLA).locator('.pd-seletor[data-campo="atracao"]').count(), 0);
  const caixinha = p.locator('.desfazer:not(.saindo)');
  await caixinha.waitFor();
  assert.equal(await texto(caixinha.locator('.desfazer-texto')), `3 Produções: atração ${SEM_KEY}`);
  const passos = servidor.db.prepare('SELECT p.id, count(i.id) AS n FROM pendencias_passos p JOIN pendencias_passos_itens i ON i.passo_id = p.id WHERE p.id > ? GROUP BY p.id').all(ultimo);
  assert.deepEqual(passos.map((x) => x.n), [3], `${nome}: um passo só, um item por Produção`);
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o lote gravado`);
  await capturar(p, `${nome}-5-lote-gravado`);
  // o Desfazer devolve o grupo inteiro, ainda marcado
  await caixinha.locator('.desfazer-botao').click();
  await bloco.waitFor();
  await p.waitForFunction(() => document.querySelector('.vaga-y:not(.saindo) > .vaga-dentro > .bloco-marcadas .bloco-marcadas-cabeca b')?.textContent === '3 Produções marcadas', null, { timeout: 10000 });
  await contar(2);
  await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });
  await p.waitForTimeout(350);
  await capturar(p, `${nome}-6-desfeito-marcadas`);

  if (celular) {
    await bloco.getByRole('button', { name: 'Desmarcar todas' }).click();
    await semBloco();
  } else {
    // o Esc encerra a seleção
    await p.locator('.pd-titulo h1').click();
    await p.keyboard.press('Escape');
    await semBloco();
    await contar(5);
    // o teclado: os círculos são uma parada só do Tab, as setas passam de um ao outro, o Espaço marca e desmarca, e o
    // aria-pressed diz o estado
    assert.equal(await naLista.locator('.marcar-circulo[tabindex="0"]').count(), 1, `${nome}: uma parada do Tab para os círculos`);
    await naLista.locator('.marcar-circulo[tabindex="0"]').focus();
    /** as setas até o círculo do cartão com o `texto` */
    const andarAte = async (tecla, texto) => {
      for (let i = 0; i < 6 && !(await p.evaluate((t) => document.activeElement?.closest('.pd-producao')?.textContent.includes(t), texto)); i++) await p.keyboard.press(tecla);
      assert.equal(await p.evaluate(() => document.activeElement?.className), 'marcar-circulo', `${nome}: o foco num círculo`);
    };
    await andarAte('ArrowDown', MESA);
    // o círculo com o foco aparece
    await p.waitForFunction(() => getComputedStyle(document.activeElement).opacity === '1', null, { timeout: 3000 });
    await p.keyboard.press('Space');
    assert.equal(await marcado(cartao(MESA)), true, `${nome}: o Espaço marca`);
    await p.keyboard.press('Space');
    assert.equal(await marcado(cartao(MESA)), false, `${nome}: o Espaço desmarca`);
    await p.keyboard.press('Space');
    await andarAte('ArrowUp', BOLA);
    await p.keyboard.press('Space');
    await bloco.waitFor();
    // o redator no bloco: um item por Roteiro, e a Mesa sai
    await bloco.locator('.pd-seletor[data-campo="redator"] > button').click();
    await p.locator('.pd-balao-redator').getByRole('button', { name: REDATORA, exact: true }).click();
    await semBloco();
    await contar(4);
    assert.equal(metaDoRoteiro(servidor, 'rot-mesa').redator, REDATORA);
    assert.equal(metaDoRoteiro(servidor, 'rot-bola').redator, REDATORA);
    await p.locator('.desfazer:not(.saindo) .desfazer-botao').click();
    await bloco.waitFor();
    await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'), null, { timeout: 10000 });
    assert.equal(metaDoRoteiro(servidor, 'rot-mesa').redator, '');
    await p.keyboard.press('Escape');
    await semBloco();

    // o lote que parou no meio: a Corrida gravada sai e deixa de estar marcada, a outra continua marcada, e a caixinha
    // desfaz o que gravou, com o que o servidor disse
    teableDoTeste.estado.falhar = (metodo, caminho, corpo) => metodo !== 'GET' && `${caminho} ${JSON.stringify(corpo)}`.includes('recPrQuatro');
    await noNome(corrida(3)).click({ modifiers: ['ControlOrMeta'] });
    await noNome(corrida(4)).click({ modifiers: ['ControlOrMeta'] });
    await bloco.waitFor();
    await bloco.locator('.pd-seletor[data-campo="atracao"] > button').click();
    await p.locator('.seletor-atracao:not(.saindo)').getByRole('option', { name: SEM_KEY, exact: true }).click();
    const parcial = p.locator('.desfazer:not(.saindo)');
    await parcial.waitFor();
    assert.match(await texto(parcial.locator('.desfazer-texto')), /^Gravei 1 de 2 e parei/, `${nome}: a caixinha da gravação parcial`);
    await semBloco();
    await contar(4);
    // sozinha na lista, a Corrida fica sem o código do card
    assert.equal(await marcado(cartao(CORRIDA)), true, `${nome}: a Corrida que não gravou continua marcada`);
    teableDoTeste.estado.falhar = null;
    // o Esc em outra aba não desmarca as Produções; o desfazer pelos Resolvidos devolve a Corrida sem a marca
    await p.locator('.pd-abas [role="tab"]').last().click();
    await p.keyboard.press('Escape');
    await p.locator('.pd-linha', { hasText: card(3).slice(-4) }).locator('.pd-passo-desfazer').click();
    await p.locator('.pd-linha', { hasText: card(3).slice(-4) }).waitFor({ state: 'detached' });
    await p.locator('.pd-abas [role="tab"][aria-label^="Produções"]').click();
    await contar(5);
    assert.equal(await marcado(corrida(4)), true, `${nome}: o Esc na aba Resolvidos não desmarca as Produções`);
    assert.equal(await marcado(corrida(3)), false, `${nome}: a Corrida que voltou pelos Resolvidos volta sem a marca`);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('.pd-producao .marcar-circulo[aria-pressed="true"]'), null, { timeout: 5000 });
  }
  await contar(5);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: as camadas, o círculo, ${celular ? 'o toque longo e o toque' : 'o Ctrl + clique, o Shift + clique, o Tab e as setas, o Espaço e o Esc'}, nada sai do lugar, o seletor e o Trello que não marcam, o bloco nas colunas, desmarcar, o lote num passo só e o Desfazer marcado${celular ? '' : ', o lote que parou no meio e o Esc em outra aba'}`);
}

/** O card aberto pelo cartão: abre e fecha sem sair da lista, e a atração ligada no card vale no cartão. */
async function cardNaTela(navegador, servidor, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}-card`;
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias/producoes', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const naLista = p.locator('.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao');
  await naLista.first().waitFor({ timeout: 30000 });
  const painel = p.locator('.card-aberto');
  // a pílula ligada fica ligada na volta
  const pilula = p.locator('.pd-pilulas .cfg-filtro', { hasText: 'sem atração' });
  await pilula.click();
  const comAtracao = naLista.filter({ has: p.locator('.pd-seletor[data-campo="atracao"]') });
  await comAtracao.first().waitFor();
  const alvo = comAtracao.first();
  const claquete = await texto(alvo.locator('.pd-producao-nome b'));
  const codigo = await alvo.getAttribute('data-linha');
  const linha = p.locator(`.pd-producao[data-linha="${codigo}"]`);
  const quantos = await naLista.count();
  await capturar(p, `${nome}-1-lista`);

  // o "ligar uma atração" do cartão abre o seletor, não o card
  await alvo.locator('.pd-seletor[data-campo="atracao"] > button').click();
  const seletor = p.locator('.seletor-atracao:not(.saindo)');
  await seletor.waitFor();
  assert.equal(await painel.count(), 0, `${nome}: o "ligar uma atração" não abre o card`);
  await seletor.locator('input').press('Escape');
  await p.locator('.seletor-atracao').waitFor({ state: 'detached' });

  // o clique no cartão (na entrega) abre o card aberto da Produção, sem mudar o endereço
  const rolagem = await p.evaluate(() => scrollY);
  await alvo.locator('.pd-producao-frase').click({ position: { x: 4, y: 6 } });
  await painel.waitFor({ timeout: 10000 });
  await painel.locator('#prod-aberta-titulo').waitFor({ timeout: 10000 });
  assert.ok((await texto(painel.locator('#prod-aberta-titulo'))).includes(claquete), `${nome}: o card da Produção clicada`);
  assert.equal(await p.evaluate(() => location.hash), '#/pendencias/producoes', `${nome}: o card abre sem sair da tela`);
  if (aparelho === 'celular') {
    const caixa = await painel.boundingBox();
    assert.ok(caixa.width >= 389, `${nome}: no celular, o card ocupa a tela toda (${caixa.width}px)`);
  }
  await p.waitForTimeout(400);
  await capturar(p, `${nome}-2-card`);
  // fechar volta à lista como estava: a aba, a pílula, a rolagem, o foco na claquete
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  assert.match(await texto(p.locator('.pd-abas [role="tab"][aria-selected="true"]')), /^Produções/, `${nome}: na mesma aba`);
  assert.equal(await pilula.getAttribute('aria-pressed'), 'true', `${nome}: a pílula continua ligada`);
  assert.equal(await p.evaluate(() => scrollY), rolagem, `${nome}: a rolagem de antes`);
  assert.equal(await naLista.count(), quantos, `${nome}: nada saiu só de abrir e fechar`);
  await p.waitForFunction((c) => document.activeElement?.closest(`[data-linha="${c}"]`)?.matches('.pd-producao') && document.activeElement.matches('.pd-producao-abrir'), codigo, { timeout: 5000 });
  await capturar(p, `${nome}-3-volta`);

  // no card, a atração ligada: ao fechar, a falta sai do cartão (e o cartão sai da lista com a pílula "sem atração")
  await linha.locator('.pd-producao-abrir').press('Enter');
  await painel.waitFor({ timeout: 10000 });
  await painel.getByRole('button', { name: 'Atração', exact: true }).click();
  await painel.getByRole('textbox', { name: 'Buscar atração' }).fill('fim');
  await painel.getByRole('option', { name: SEM_KEY }).click();
  await painel.locator('.pa-valor', { hasText: SEM_KEY }).waitFor();
  assert.equal(await linha.locator('.pd-seletor[data-campo="atracao"]').count(), 1, `${nome}: com o card aberto, a lista espera`);
  await painel.locator('.card-aberto-fechar').click();
  await painel.waitFor({ state: 'detached' });
  await p.waitForFunction((c) => !document.querySelector(`.vaga-y:not(.saindo) > .vaga-dentro > .pd-producao[data-linha="${c}"]`), codigo, { timeout: 10000 });
  await p.waitForTimeout(400);
  await capturar(p, `${nome}-4-saiu`);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  // devolve a falta para a rodada seguinte
  servidor.db.prepare('UPDATE producoes SET atracao = NULL WHERE id = ?').run(codigo);
  await ctx.close();
  console.log(`ok: ${nome}: o cartão abre o card aberto sem sair da lista, o seletor não abre, a volta com a aba, a pílula, a rolagem e o foco, e a atração ligada no card tira o cartão`);
}

/** o Teable falso: o lote que parou no meio faz um pedido falhar */
let teableDoTeste = null;
const metaDoRoteiro = (s, id) => JSON.parse(s.db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(id).meta);
/** Um Roteiro fictício sem redator, ligado à Produção do card `n`. */
function ligarRoteiroSemRedator(s, n, id, claquete) {
  const em = new Date().toISOString();
  s.db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, CHEFE, 'Chefe', JSON.stringify({ claquete, revisar: ['Sem redator'] }), JSON.stringify({ type: 'doc', content: [] }), 0, em, em);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE card_id = ?').run(id, card(n));
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', KEY_atracoes: 'key_atracoes_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: ATRACOES, KEY_atracoes: KEYS } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCard = /^\/1\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(caminho);
    if (doCard && metodo === 'GET') return Response.json(doCard[2] ? [] : { id: doCard[1], closed: false, checklists: [] });
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(caminho) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
  await s.app.releituraPronta;

  teableDoTeste = teable;
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const so = process.env.PARTE;
    if (!so || so === 'atracao') for (const aparelho of APARELHOS) for (const tema of esquemasDaRodada()) await naTela(navegador, s, aparelho, tema);
    ligarRoteiroSemRedator(s, 2, 'rot-bola', BOLA);
    ligarRoteiroSemRedator(s, 5, 'rot-mesa', MESA);
    if (!so || so === 'redator') for (const aparelho of APARELHOS) for (const tema of esquemasDaRodada()) await redatorNaTela(navegador, s, aparelho, tema);
    if (!so || so === 'marcar') for (const aparelho of APARELHOS) for (const tema of esquemasDaRodada()) await marcarNaTela(navegador, s, aparelho, tema);
    if (!so || so === 'card') for (const aparelho of APARELHOS) for (const tema of esquemasDaRodada()) await cardNaTela(navegador, s, aparelho, tema);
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
