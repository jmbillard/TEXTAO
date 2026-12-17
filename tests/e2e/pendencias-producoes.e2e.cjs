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
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias-producoes
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Com PARTE=atracao ou PARTE=redator, só uma das partes.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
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
  assert.match(await texto(passo.locator('.pd-passo-texto')), new RegExp(`^${BOLA}: atração ${SEM_KEY} ?Produções · \\d\\d:\\d\\d$`));
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, os Resolvidos`);
  await capturar(p, `${nome}-4-resolvidos`);
  await passo.getByRole('button', { name: 'Desligar a atração' }).click();
  await p.locator('[data-fim]').waitFor({ timeout: 10000 });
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

  // a lista de nomes da revisão no balão do card, sem palpite; no celular, a folha no pé com a claquete no título
  await seletor(MESA, 'redator').click();
  const balao = p.locator('.seletor-atracao:not(.saindo)');
  await balao.waitFor();
  assert.equal(await balao.locator('.escolha-nome-menu').count(), 1, 'a lista de nomes da revisão');
  assert.equal(await balao.locator('.sugerido, .palpite-a-mao').count(), 0, 'sem o palpite');
  assert.deepEqual(await balao.getByRole('option').allTextContents(), [REDATORA, 'Redator Exemplo']);
  if (celular) {
    assert.equal(await balao.evaluate((el) => el.classList.contains('no-pe')), true, 'no celular, a folha no pé');
    assert.equal(await texto(balao.locator('.seletor-atracao-titulo')), MESA);
  }
  await p.waitForTimeout(300);
  await coerente(p, `${nome}, o seletor do redator`);
  await capturar(p, `${nome}-2-seletor`);

  // escolher grava no Roteiro ligado: a Mesa Posta sai, e a caixinha oferece o Desfazer
  await balao.getByRole('option', { name: REDATORA, exact: true }).click();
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
  await p.locator('.seletor-atracao:not(.saindo)').getByRole('option', { name: REDATORA, exact: true }).click();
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
  await p.locator('.seletor-atracao:not(.saindo)').getByRole('option', { name: REDATORA, exact: true }).click();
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
  console.log(`ok: ${nome}: as duas colunas, a pílula "sem redator", a lista de nomes no balão, o redator no Roteiro, o Desfazer e o Roteiro de duas Produções`);
}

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
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', KEY_atracoes: 'key_atracoes_e2e' }, { registros: { ARTE_producao: ARTE, designers: [], atracoes: ATRACOES, KEY_atracoes: KEYS } });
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

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const so = process.env.PARTE;
    if (so !== 'redator') for (const aparelho of ['computador', 'celular']) for (const tema of esquemasDaRodada()) await naTela(navegador, s, aparelho, tema);
    ligarRoteiroSemRedator(s, 2, 'rot-bola', BOLA);
    ligarRoteiroSemRedator(s, 5, 'rot-mesa', MESA);
    if (so !== 'atracao') for (const aparelho of ['computador', 'celular']) for (const tema of esquemasDaRodada()) await redatorNaTela(navegador, s, aparelho, tema);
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
