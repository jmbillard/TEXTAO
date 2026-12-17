// Ponta a ponta da tela das Pendências (#594), rodado à parte do vitest: `npm run e2e:pendencias`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello falsos:
// dois casos de duplicada fictícios, um de SP (um card entregue e um aberto, com designer) e um do RJ. O Administrador abre
// `#/pendencias`: o título, a praça, a aba Duplicadas com o número; o filtro da praça; o caso abre só no clique (no
// computador, no painel ao lado; no celular, dentro do card). A lixeira de cada card ("Apagar o card X") abre a confirmação
// embaixo do card, com o foco no Cancelar; o Enter não apaga, nem no botão de apagar; o card entregue pede o visto. Apagar
// fecha o caso (sobrou um card), a caixinha diz que o card sai do Trello ao fim do Desfazer, e Desfazer devolve o caso.
// Antes do prazo, nada vai ao Trello além da leitura. Quem não é Administrador volta ao Hoje. No computador (1440) e no
// celular (390), claro e escuro; sem unha, sem check verde, nada vaza para o lado.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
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

async function naTela(navegador, servidor, estado, aparelho, tema) {
  const nome = `${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const celular = aparelho === 'celular';
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const linhas = p.locator('.pd-linha');
  await linhas.first().waitFor({ timeout: 30000 });

  // o topo: o título, a praça e a aba Duplicadas com o número; nenhum caso aberto antes do clique
  assert.equal(await texto(p.locator('.pd-titulo h1')), 'Pendências');
  assert.equal(await linhas.count(), 2, `${nome}: os dois casos`);
  const aba = p.locator('.pd-abas [role="tab"]');
  assert.equal(await aba.count(), 1, 'só a aba Duplicadas');
  assert.equal(await aba.first().getAttribute('aria-selected'), 'true');
  assert.equal(await texto(aba.first()), 'Duplicadas 2', 'a aba ativa com o nome e o número');
  assert.equal(await p.locator('.comparacao-cards').count(), 0, 'o caso abre só no clique');
  assert.equal(await p.locator('.lupa-da-barra').count(), 1, 'a lupa do topo');
  await coerente(p, `${nome}, o topo`);
  await capturar(p, `${nome}-1-topo`);

  // a praça filtra a lista e o número da aba; "Todas as praças" volta
  await p.locator('.pd-praca').first().click();
  const opcao = (valor) => p.locator(`.escolha-no-balao-lista [data-valor="${valor}"], .cfg-escolher [data-valor="${valor}"]`).first();
  await opcao('RJ').click();
  await p.waitForFunction(() => document.querySelectorAll('.pd-linha').length === 1, null, { timeout: 10000 });
  assert.match(await texto(linhas.first()), /Praia Fictícia/);
  await p.locator('.pd-praca').first().click();
  await p.locator('.escolha-no-balao-lista button, .cfg-escolher button').filter({ hasText: 'Todas as praças' }).first().click();
  await p.waitForFunction(() => document.querySelectorAll('.pd-linha').length === 2, null, { timeout: 10000 });

  // o caso abre no clique: no computador, no painel ao lado; no celular, dentro do card
  const linha = p.locator('.pd-linha', { hasText: 'Virada na Avenida' });
  await linha.locator('.pd-linha-nome').click();
  const comparacao = celular ? linha.locator('.comparacao-cards') : p.locator('.pd-painel .comparacao-cards');
  await comparacao.waitFor();
  if (!celular) assert.equal(await texto(p.locator('.pd-painel .pd-caso-titulo')), SP, 'o painel só com o título');
  assert.equal(await comparacao.locator('.cc-card').count(), 2, 'uma linha por card');
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o caso aberto`);
  await capturar(p, `${nome}-2-caso-aberto`);

  // a lixeira de cada card: só o ícone, com "Apagar o card X"
  const lixeiras = comparacao.locator('.cc-lixeira');
  assert.equal(await lixeiras.count(), 2, `${nome}: uma lixeira por card`);
  const rotulo = await lixeiras.first().getAttribute('aria-label');
  assert.equal(rotulo, 'Apagar o card 0001');
  assert.equal((await lixeiras.first().getAttribute('title')) ?? (await lixeiras.first().getAttribute('data-dica')), rotulo);
  assert.equal(await texto(lixeiras.first()), '', 'só o ícone');

  // a confirmação embaixo do card, com o foco no Cancelar; o Enter não apaga; o card entregue pede o visto
  await lixeiras.first().click();
  const confirma = comparacao.locator('.confirmar-apagar');
  await confirma.waitFor();
  assert.equal(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'Cancelar', 'o foco no Cancelar');
  assert.match(await texto(confirma.locator('.confirmar-apagar-texto')), /^Apaga o card 0001 e a Produção dele, também no Trello\. Fica o card 0002\.$/);
  const botao = confirma.getByRole('button', { name: 'Apagar o card 0001' });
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

  // Esc cancela; de novo, e o clique apaga: o caso fecha (sobrou um card) e a caixinha avisa
  await p.keyboard.press('Escape');
  await confirma.waitFor({ state: 'detached' });
  await lixeiras.first().click();
  await confirma.locator('.confirmar-apagar-visto input').check();
  await botao.click();
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.equal(await texto(caixinha.locator('.desfazer-texto')), 'Apagou o card 0001. Ele sai do Trello ao fim do Desfazer.');
  await p.waitForFunction(() => ![...document.querySelectorAll('.pd-linha')].some((l) => l.textContent.includes('Virada na Avenida')), null, { timeout: 10000 });
  await p.waitForTimeout(350);
  await coerente(p, `${nome}, o desfazer`);
  await capturar(p, `${nome}-4-desfazer`);
  assert.deepEqual(estado.pedidos.slice(antesDoTrello).filter((x) => !x.startsWith('GET ')), [], 'nada escrito no Trello antes do prazo');

  // Desfazer devolve o caso
  await caixinha.locator('.desfazer-botao').click();
  await linha.waitFor({ timeout: 10000 });
  await caixinha.waitFor({ state: 'detached' });
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();

  // quem não é Administrador não fica na tela
  const outra = await abrirTela(navegador, servidor, '#/pendencias', { pessoa: OUTRA, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  await outra.p.waitForFunction(() => !location.hash.startsWith('#/pendencias'), null, { timeout: 30000 });
  assert.equal(await outra.p.locator('.pendencias').count(), 0, 'a tela não abre para quem não é Administrador');
  await outra.ctx.close();
  console.log(`ok: ${nome}: o topo, a praça, o caso no clique, a lixeira com a confirmação sem Enter, o caso que fecha e o Desfazer que o devolve`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello falso: os cards no quadro; o que chegar fica anotado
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
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...listas }, consultar: teable.consultar, buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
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
