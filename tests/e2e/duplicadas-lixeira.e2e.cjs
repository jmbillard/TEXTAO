// Ponta a ponta da lixeira das Duplicadas, rodado à parte do vitest: `npm run e2e:duplicadas-lixeira`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// duas linhas fictícias da produção da arte com a mesma claquete na mesma praça (uma arquivada, uma aberta), que viram
// Produções do PROMeiro na carga. Quem vê as Duplicadas abre a dupla e acha a lixeira ao lado do "Fica / Sai" de cada
// card (no celular, ao lado do selo). O clique troca a lixeira pela confirmação no lugar ("Apagar esta Produção aqui
// e no Trello?",
// Cancelar e Apagar, com o foco no Apagar); Cancelar volta. Apagar fecha a vaga da coluna, a dupla (agora com um card
// só) sai da lista, e a caixinha do desfazer do apagar aparece; Desfazer devolve a dupla. Antes do prazo do desfazer,
// nada vai ao Trello além da conferência de que os cards existem. No computador (1440) e no celular (390), claro e escuro; sem unha, sem check
// verde, nada vaza para o lado.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:duplicadas-lixeira
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Com ANTES=1, só a captura do caso aberto (para comparar com o
// código de antes, sem conferir nada).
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
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:duplicadas-lixeira');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const ANTES = !!process.env.ANTES;
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const CLAQUETE = 'Virada na Avenida 31/12 SP';
const ontem = (h) => new Date(Date.now() - 86_400_000 + h * 3_600_000).toISOString();
const arte = (id, n, o) => ({ id, fields: { card_ID: card(n), claquete: CLAQUETE, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: null, artes: 'VINHETA | HOJE', praca: 'SP', filme: null, data_entrada: ontem(n), ...o } });
const ARTE = [arte('recArUm', 1, { arquivado: true }), arte('recArDois', 2, { designers: '["Designer Fictícia"]' })];

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
async function coerente(p, onde) {
  await semCheckVerde(p, onde);
  await semRolagemDeLado(p, onde);
  await semUnha(p, onde, '.detalhe-dup *, .desfazer *');
}

async function naTela(navegador, servidor, estado, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/cadastros/duplicadas', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const linha = p.locator('.caso-dup', { has: p.locator('.claquete-dup', { hasText: 'Virada na Avenida' }) });
  await linha.locator('.linha-dup').waitFor({ timeout: 30000 });
  await linha.locator('.linha-dup').click();
  const celular = aparelho === 'celular';
  const detalhe = linha.locator(celular ? '.detalhe-dup.empilhado' : '.tabela-dup');
  await detalhe.waitFor();
  await p.waitForTimeout(300);
  await capturar(p, `${nome}-1-caso-aberto`);
  if (ANTES) return ctx.close();

  // a lixeira em cada card, só o ícone, com o nome no title e no aria-label
  const lixeiras = linha.locator('.lixeira-dup');
  assert.equal(await lixeiras.count(), 2, `${nome}: uma lixeira por card`);
  // a Dica (Dica.tsx) troca o title pelo data-dica
  assert.equal((await lixeiras.first().getAttribute('title')) ?? (await lixeiras.first().getAttribute('data-dica')), 'Apagar esta Produção');
  assert.equal(await lixeiras.first().getAttribute('aria-label'), 'Apagar esta Produção');
  assert.equal((await lixeiras.first().textContent()).trim(), '', 'só o ícone');
  if (!celular) assert.equal(await linha.locator('.cabeca .col-dup').first().locator('.fica-sai + .lixeira-dup').count(), 1, 'ao lado do Fica / Sai');
  await coerente(p, `${nome}, o caso aberto`);

  // a confirmação no lugar; Cancelar volta
  await lixeiras.first().click();
  const confirma = linha.locator('.confirma-lixeira-dup');
  await confirma.waitFor();
  assert.equal((await confirma.locator('.pergunta-dup').textContent()).trim(), 'Apagar esta Produção aqui e no Trello?');
  assert.equal(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'Apagar', 'o foco no Apagar');
  await coerente(p, `${nome}, a confirmação`);
  await capturar(p, `${nome}-2-confirmacao`);
  await confirma.getByRole('button', { name: 'Cancelar' }).click();
  await confirma.waitFor({ state: 'detached' });
  assert.equal(await lixeiras.count(), 2);

  // Apagar: a vaga fecha, a dupla sai da lista e a caixinha do desfazer aparece
  const antesDoTrello = estado.pedidos.length;
  await lixeiras.first().click();
  await confirma.getByRole('button', { name: 'Apagar' }).click();
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match((await caixinha.locator('.desfazer-texto').textContent()).replace(/\s+/g, ' '), /^Apagou Virada na Avenida 31\/12 SP aqui e no Trello$/);
  await p.waitForFunction(() => !document.querySelector('.claquete-dup'), null, { timeout: 10000 });
  await coerente(p, `${nome}, o desfazer`);
  await capturar(p, `${nome}-3-desfazer`);
  assert.deepEqual(estado.pedidos.slice(antesDoTrello).filter((x) => !x.startsWith('GET ')), [], 'nada escrito no Trello antes do prazo');

  // Desfazer devolve a dupla
  await caixinha.locator('.desfazer-botao').click();
  await linha.locator('.linha-dup').waitFor({ timeout: 10000 });
  await caixinha.waitFor({ state: 'detached' });
  await capturar(p, `${nome}-4-desfeito`);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: a lixeira ao lado do Fica / Sai, a confirmação no lugar, Apagar tira a dupla da lista e Desfazer a devolve`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: os dois cards no quadro; o que chegar fica anotado
  const estado = { pedidos: [] };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    estado.pedidos.push(`${metodo} ${caminho}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})(\/checklists)?$/.exec(caminho);
    if (doCard && metodo === 'GET') return Response.json(doCard[2] ? [] : { id: doCard[1], closed: false, checklists: [] });
    if (metodo === 'GET') return Response.json(/\/boards\/[^/]+$/.test(caminho) ? { name: 'Quadro fictício' } : []);
    return Response.json({});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
  // a carga das Produções: a da subida, com o PROMeiro vazio
  await s.app.releituraPronta;

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const aparelho of ['computador', 'celular']) for (const tema of esquemasDaRodada()) await naTela(navegador, s, estado, aparelho, tema);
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
