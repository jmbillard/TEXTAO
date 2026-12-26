// Ponta a ponta da aba Atrações das Pendências (#600), rodado à parte do vitest: `npm run e2e:pendencias-atracoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: duas
// claquetes "ARENA" que chegaram sem achar a atração e seis atrações fictícias no cadastro do PROMeiro. Quatro têm
// falta: a Arena Fictícia (sem key e sem categoria, com a key ARENA de palpite), a Copa do Morro e a Copa do Sertão (sem
// categoria, com ESPORTES de palpite, das outras Copas) e a Praia Nova (sem key). O Administrador abre `#/pendencias` e
// a aba Atrações vem primeiro. O nome abre o contexto (as claquetes e as Produções que a key liga). O check aceita a
// key pelo teclado, que fica gravada com "corrigir", e o foco passa à categoria do mesmo cartão; o corrigir desfaz e
// devolve o campo. A categoria escolhida no seletor (a folha no pé, no celular) tira o cartão, e o Desfazer da caixinha
// o devolve. O Enter preso no check da Copa do Morro não aceita o palpite da Copa do Sertão, que recebe o foco. A key
// que já é de outra atração pede a conferência e o "Usar mesmo assim". No fim, a lista vazia, as keys no cadastro e o conflito para a Configuração resolver. No computador (1440) e
// no celular (390); com CAPTURAS, também no escuro. Sem unha, sem check verde, nada vaza para o lado.
//
// Os caminhos (#601), no Windows e no Mac (o sistema pelo endereço, `?sistema=`): a Copa do Vale, de ESPORTES, sem
// projeto e sem output, e a Novela Inventada, sem output e sem outra novela com output. Parado, o campo mostra só o fim
// da parte certa (`…\ESPORTES\`) com o "?", e o caminho inteiro na dica; o da novela vem vazio. O clique mostra o
// caminho inteiro, com o cursor no fim, e abre a lista, com a pasta COPA_DO_VALE no alto. O Esc fecha a lista e, de
// novo, desiste sem gravar. Escolhida a pasta, o "?" sai e o check grava no campo digitado da atração; o foco passa ao
// output sem abrir a lista. O caminho que não é inteiro é recusado com o aviso. O "corrigir" desfaz e devolve o
// gravado, que o Enter grava de novo sem mudar nada. Com o servidor lento: quem digita o output da novela enquanto o
// projeto grava segue no campo dele, sem o foco roubado e sem gravar a metade; o output do mesmo cartão, deixado
// enquanto o projeto grava, espera a vez e grava em seguida.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias-atracoes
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
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pendencias-atracoes');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ARENA = 'Arena Fictícia';
const MORRO = 'Copa do Morro';
const PRAIA = 'Praia Nova';
const SERTAO = 'Copa do Sertão';
const VALE = 'Copa do Vale';
const NOVELA = 'Novela Inventada';
/** As pastas de uma atração que não falta nada, em caminhos de rede de um servidor fictício. */
const pastas = (pasta, categoria = 'ESPORTES') => ({ projeto: `\\\\srv-ficticio\\VFX\\PROJETOS\\${categoria}\\${pasta}`, output: `\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\${categoria}\\${pasta}` });
const ontem = (h) => new Date(Date.now() - 86_400_000 + h * 3_600_000).toISOString();
const arte = (id, n, claquete) => ({
  id,
  fields: { card_ID: `c0ffee${String(n).padStart(18, '0')}`, claquete, status: '["ENTRADA"]', entregue: false, arquivado: false, designers: null, artes: 'VINHETA | HOJE', praca: 'SP', filme: null, data_entrada: ontem(n), __last_modified_time: ontem(n) },
});
const ARTE = [arte('recAtUm', 1, 'ARENA 19/12 SP'), arte('recAtDois', 2, 'ARENA (Final) 20/12 SP')];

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

/** O cadastro de partida, igual em toda rodada: apaga as atrações e cadastra as de `atracoes` ([nome, keys, categoria,
    pastas]) de novo. */
async function semear(api, atracoes) {
  const h = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: h })).json()).atracoes;
  for (const a of await cadastro()) assert.equal((await fetch(`${api}/cadastros/atracoes/${a.id}`, { method: 'DELETE', headers: h })).status, 200);
  const cadastrar = async (nome, keys, categoria = '', campos = {}) => {
    const r = await fetch(`${api}/cadastros/atracoes`, { method: 'POST', headers: h, body: JSON.stringify({ nome, keys: keys.length ? keys : ['PROVISORIA'], categoria, outra: true, campos }) });
    assert.equal(r.status, 200, `cadastrar ${nome}`);
    const { id } = await r.json();
    // o cadastro pede uma key: a de partida sai em seguida
    if (!keys.length) for (const k of (await cadastro()).find((a) => a.id === id).keys) await fetch(`${api}/cadastros/atracoes/${id}/keys/${k.id}`, { method: 'DELETE', headers: h });
  };
  for (const a of atracoes) await cadastrar(...a);
  return cadastro;
}

/** As atrações do #600: as faltas das keys e da categoria (todas com as pastas). */
const DAS_KEYS = [
  ['Copa do Bairro', ['COPA BAIRRO'], 'ESPORTES', pastas('COPA_DO_BAIRRO')],
  ['Copa da Praia', ['COPA PRAIA'], 'ESPORTES', pastas('COPA_DA_PRAIA')],
  [MORRO, ['COPA MORRO'], '', pastas('COPA_DO_MORRO')],
  [SERTAO, ['COPA SERTAO'], '', pastas('COPA_DO_SERTAO')],
  [ARENA, [], '', pastas('ARENA')],
  [PRAIA, [], 'SHOWS', pastas('PRAIA_NOVA', 'SHOWS')],
];
/** As atrações do #601: os caminhos que faltam. */
const DOS_CAMINHOS = [
  ['Copa do Bairro', ['COPA BAIRRO'], 'ESPORTES', pastas('COPA_DO_BAIRRO')],
  ['Tênis de Mesa', ['TENIS DE MESA'], 'ESPORTES', pastas('TENIS_DE_MESA')],
  [VALE, ['COPA VALE'], 'ESPORTES'],
  [NOVELA, ['NOVELA INVENTADA'], 'NOVELAS', { projeto: pastas('NOVELA_INVENTADA', 'NOVELAS').projeto }],
];

async function naTela(navegador, servidor, aparelho, tema) {
  const nome = `atracoes-${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const cadastro = await semear(servidor.api, DAS_KEYS);
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  const linhas = p.locator('.pd-linha');
  await linhas.first().waitFor({ timeout: 30000 });
  const contar = (n) => p.waitForFunction((n) => document.querySelectorAll('.pd-linha').length === n, n, { timeout: 10000 });
  const cartao = (de) => p.locator('.pd-linha', { has: p.locator('.pd-linha-nome b', { hasText: de }) });
  const falta = (de, campo) => cartao(de).locator(`.falta-linha[data-campo="${campo}"]:not([data-gravada])`);
  const gravada = (de, campo) => cartao(de).locator(`.falta-linha[data-campo="${campo}"][data-gravada]`);
  const caixinha = p.locator('.desfazer:not(.saindo)');
  const comFoco = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  const focoEm = (rotulo) => p.waitForFunction((r) => document.activeElement?.getAttribute('aria-label') === r, rotulo, { timeout: 10000 });

  // a aba Atrações vem primeiro, com as quatro atrações em ordem de nome
  const aba = p.locator('.pd-abas [role="tab"]').first();
  assert.equal(await aba.getAttribute('aria-selected'), 'true');
  assert.equal(await texto(aba), 'Atrações 4');
  // no computador, a bolinha da coluna da Configuração anda junto com as abas
  const naColuna = () => p.evaluate(() => Number(document.querySelector('.cfg-pag[data-pagina="pendencias"]')?.textContent.replace(/\D/g, '')));
  const colunaCom = async (quando) => {
    if (aparelho !== 'computador') return;
    // a coluna é a soma dos números das abas (fora os Resolvidos, a última)
    const ler = () => ({
      coluna: Number(document.querySelector('.cfg-pag[data-pagina="pendencias"]').textContent.replace(/\D/g, '')),
      abas: [...document.querySelectorAll('.pd-abas [role="tab"]')].slice(0, -1).reduce((n, a) => n + Number(a.textContent.replace(/\D/g, '')), 0),
    });
    await p.waitForFunction(`(() => { const v = (${ler})(); return v.coluna === v.abas; })()`, null, { timeout: 5000 }).catch(() => {});
    const { coluna, abas } = await p.evaluate(ler);
    assert.equal(coluna, abas, `${nome}: a coluna ${quando}`);
  };
  await colunaCom('ao abrir');
  assert.deepEqual(await linhas.locator('.pd-linha-nome b').allTextContents(), [ARENA, MORRO, SERTAO, PRAIA]);
  assert.equal(await falta(ARENA, 'keys').locator('.key').count() > 0, true, 'a key do palpite já no campo');
  assert.equal(await texto(cartao(PRAIA).locator('.pd-categoria')), 'SHOWS', 'a categoria ao lado do nome');
  await coerente(p, `${nome}, a lista`);
  await capturar(p, `${nome}-1-lista`);

  // o nome abre o contexto: as claquetes que chegaram sem achar a atração e as Produções que a key liga
  await cartao(ARENA).locator('.pd-linha-nome').click();
  const contexto = cartao(ARENA).locator('.pd-contexto');
  await contexto.waitFor();
  assert.match(await texto(contexto), /Chegaram sem achar a atração/);
  assert.match(await texto(contexto), /A key liga 2 Produções que esperam por ela/);
  await coerente(p, `${nome}, o contexto`);
  await capturar(p, `${nome}-2-contexto`);

  // o check aceita a key pelo teclado: gravada, com "corrigir"; a atração segue com a categoria que falta, que recebe
  // o foco
  await p.getByRole('button', { name: `Aceitar a sugestão: keys de ${ARENA}` }).focus();
  await p.keyboard.press('Enter');
  await gravada(ARENA, 'keys').waitFor();
  await focoEm(`Escolher a categoria de ${ARENA}`);
  assert.match(await texto(gravada(ARENA, 'keys')), /ARENA.*gravado.*corrigir/);
  await caixinha.waitFor();
  assert.match(await texto(caixinha), new RegExp(`${ARENA}: keys ARENA`));
  assert.equal(await falta(ARENA, 'categoria').count(), 1);
  assert.deepEqual((await cadastro()).find((a) => a.nome === ARENA).keys.map((k) => k.key), ['ARENA'], 'a key no cadastro');
  await coerente(p, `${nome}, a key gravada`);
  await capturar(p, `${nome}-3-gravada`);

  // o corrigir desfaz e devolve o campo com o que foi gravado (sem o check: o palpite já foi aceito); o Guardar grava
  // outra vez
  await gravada(ARENA, 'keys').getByRole('button', { name: 'corrigir' }).click();
  await falta(ARENA, 'keys').waitFor();
  await p.waitForFunction(() => !document.querySelector('.falta-linha[data-campo="keys"][data-gravada]'), null, { timeout: 10000 });
  assert.deepEqual((await cadastro()).find((a) => a.nome === ARENA).keys, [], 'o corrigir tirou a key');
  assert.deepEqual(await falta(ARENA, 'keys').locator('.key').allTextContents(), ['ARENA'], 'o campo volta com o gravado');
  await falta(ARENA, 'keys').getByRole('button', { name: 'Guardar' }).click();
  await gravada(ARENA, 'keys').waitFor();

  // a categoria no seletor: escolher grava e o cartão sai; o Desfazer da caixinha o devolve
  await p.getByRole('button', { name: `Escolher a categoria de ${ARENA}` }).click();
  const seletor = p.locator('.seletor-atracao:not(.saindo)');
  await seletor.waitFor();
  await coerente(p, `${nome}, o seletor`);
  await capturar(p, `${nome}-4-seletor`);
  await seletor.getByRole('option', { name: 'SHOWS', exact: true }).click();
  await contar(3);
  await colunaCom('ao resolver uma atração');
  assert.match(await texto(caixinha), new RegExp(`${ARENA}: categoria SHOWS`));
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await contar(4);
  await colunaCom('no Desfazer');
  await falta(ARENA, 'categoria').waitFor();
  assert.equal((await cadastro()).find((a) => a.nome === ARENA).categoria, '', 'o desfazer voltou sem categoria');
  await p.getByRole('button', { name: `Escolher a categoria de ${ARENA}` }).click();
  await seletor.getByRole('option', { name: 'SHOWS', exact: true }).click();
  await contar(3);

  // o palpite firme da categoria pelo teclado, com o Enter preso: o cartão sai, o foco passa ao check da Copa do Sertão
  // e a repetição do Enter não o aceita
  await p.getByRole('button', { name: `Aceitar a sugestão: categoria de ${MORRO}` }).focus();
  await p.keyboard.down('Enter');
  await contar(2);
  await focoEm(`Aceitar a sugestão: categoria de ${SERTAO}`);
  for (let i = 0; i < 5; i++) await p.keyboard.down('Enter');
  await p.keyboard.up('Enter');
  await p.waitForTimeout(600);
  assert.equal(await linhas.count(), 2, 'o Enter preso não aceitou o palpite seguinte');
  assert.equal(await comFoco(), `Aceitar a sugestão: categoria de ${SERTAO}`);
  assert.equal((await cadastro()).find((a) => a.nome === MORRO).categoria, 'ESPORTES');
  assert.equal((await cadastro()).find((a) => a.nome === SERTAO).categoria, '', 'a Copa do Sertão segue sem categoria');
  await p.keyboard.press('Enter');
  await contar(1);

  // a key que já é de outra atração: pelo teclado, o Enter faz o chip e o Enter no campo vazio guarda; a conferência
  // pede o "Usar mesmo assim"
  const campo = falta(PRAIA, 'keys').locator('input');
  await campo.click();
  await campo.pressSequentially('COPA PRAIA');
  await campo.press('Enter');
  await campo.press('Enter');
  const aviso = falta(PRAIA, 'keys').locator('[role="alert"]');
  await aviso.waitFor();
  assert.equal(await texto(aviso), 'COPA PRAIA já é key de Copa da Praia. Com a key em duas atrações, as Produções dessa key ficam em dúvida até o "fica com" da Configuração.');
  assert.deepEqual((await cadastro()).find((a) => a.nome === PRAIA).keys, [], 'a conferência não grava');
  await coerente(p, `${nome}, a conferência`);
  await capturar(p, `${nome}-5-conferir`);
  await falta(PRAIA, 'keys').getByRole('button', { name: 'Usar mesmo assim' }).click();
  await contar(0);
  await p.locator('[data-fim]').waitFor();
  assert.deepEqual((await cadastro()).find((a) => a.nome === PRAIA).keys.map((k) => k.key), ['COPA PRAIA']);
  const { conflitos } = await (await fetch(`${servidor.api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
  assert.ok(conflitos.some((c) => c.key === 'COPA PRAIA'), 'o conflito vai para a Configuração');
  await coerente(p, `${nome}, a lista vazia`);
  await capturar(p, `${nome}-6-vazia`);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: a lista, o contexto, a key aceita, o corrigir, a categoria no seletor, o Desfazer, o palpite da categoria com o Enter preso, o foco e a key de outra atração`);
}

async function caminhosNaTela(navegador, servidor, aparelho, tema, sistema) {
  const nome = `caminhos-${sistema}-${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const cadastro = await semear(servidor.api, DOS_CAMINHOS);
  const { ctx, p, erros } = await abrirTela(navegador, servidor, '#/pendencias', { pessoa: CHEFE, vocab: VOCAB, aparelho, contexto: { colorScheme: tema } });
  // o sistema de quem vê pelo endereço
  await p.goto(`${servidor.url}/?sistema=${sistema}#/pendencias`, { timeout: 60000 });
  const linhas = p.locator('.pd-linha');
  await linhas.first().waitFor({ timeout: 30000 });
  const cartao = (de) => p.locator('.pd-linha', { has: p.locator('.pd-linha-nome b', { hasText: de }) });
  const falta = (de, campo) => cartao(de).locator(`.falta-linha[data-campo="${campo}"]:not([data-gravada])`);
  const gravada = (de, campo) => cartao(de).locator(`.falta-linha[data-campo="${campo}"][data-gravada]`);
  const campo = (de, c) => falta(de, c).locator('textarea');
  const lista = (de, c) => falta(de, c).locator('.campo-caminho-lista');
  const daAtracao = async (de) => (await cadastro()).find((a) => a.nome === de);
  const mac = sistema === 'mac';
  const barra = mac ? '/' : '\\';
  const certo = mac ? '/Volumes/VFX/PROJETOS/ESPORTES/' : '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\';

  assert.deepEqual(await linhas.locator('.pd-linha-nome b').allTextContents(), [VALE, NOVELA]);
  // parado: só o fim da parte certa, com o "?" e sem o check; o caminho inteiro na dica (o title vira a Dica do app). Sem
  // parte certa, vazio
  assert.equal(await campo(VALE, 'projeto').inputValue(), `…${barra}ESPORTES${barra}`);
  assert.equal(await falta(VALE, 'projeto').locator('.campo-caminho').getAttribute('data-dica'), certo);
  assert.equal(await falta(VALE, 'projeto').locator('.palpite-incerto').count(), 1, 'o "?" do caminho incompleto');
  assert.equal(await p.getByRole('button', { name: `Gravar: projeto de ${VALE}` }).count(), 0, 'sem o check antes de completar');
  assert.equal(await campo(NOVELA, 'output').inputValue(), '', 'sem parte certa, o campo vem vazio');
  assert.equal(await falta(NOVELA, 'output').locator('.palpite-incerto').count(), 0);
  assert.equal(await falta(VALE, 'projeto').locator('.falta-aviso').count(), 0, 'nada embaixo do caminho');
  await coerente(p, `${nome}, parado`);
  await capturar(p, `${nome}-1-parado`);

  // o clique: o caminho inteiro, o cursor no fim e a lista aberta, com a pasta da atração no alto
  await campo(VALE, 'projeto').click();
  await lista(VALE, 'projeto').waitFor();
  assert.equal(await campo(VALE, 'projeto').inputValue(), certo);
  assert.ok(await campo(VALE, 'projeto').evaluate((e) => e.selectionStart === e.value.length), 'o cursor no fim');
  assert.equal(await texto(lista(VALE, 'projeto').getByRole('option').first()), 'COPA_DO_VALE');
  await coerente(p, `${nome}, a lista`);
  await capturar(p, `${nome}-2-lista`);

  // o Esc fecha a lista; o segundo desiste, sem gravar, e o campo volta à sugestão
  await p.keyboard.press('Escape');
  await lista(VALE, 'projeto').waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.activeElement?.tagName !== 'TEXTAREA', null, { timeout: 10000 });
  assert.equal(await campo(VALE, 'projeto').inputValue(), `…${barra}ESPORTES${barra}`);
  assert.equal((await daAtracao(VALE)).campos.projeto, '', 'o Esc não grava');

  // escolhida a pasta da atração, o "?" sai e o check aparece; o check grava no campo digitado da atração
  await campo(VALE, 'projeto').click();
  await lista(VALE, 'projeto').getByRole('option', { name: 'COPA_DO_VALE' }).click();
  assert.equal(await campo(VALE, 'projeto').inputValue(), `${certo}COPA_DO_VALE`);
  assert.equal(await falta(VALE, 'projeto').locator('.palpite-incerto').count(), 0);
  const gravar = p.getByRole('button', { name: `Gravar: projeto de ${VALE}` });
  await gravar.waitFor();
  await coerente(p, `${nome}, completo`);
  await capturar(p, `${nome}-3-completo`);
  await gravar.click();
  await gravada(VALE, 'projeto').waitFor();
  assert.match(await texto(gravada(VALE, 'projeto')), new RegExp(`…\\${barra}COPA_DO_VALE.*gravado.*corrigir`));
  assert.equal((await daAtracao(VALE)).campos.projeto, `${certo}COPA_DO_VALE`, 'o caminho no campo digitado');
  // o foco passa ao output, sem abrir a lista
  await p.waitForFunction((r) => document.activeElement?.getAttribute('aria-label') === r, `output de ${VALE}`, { timeout: 10000 });
  await p.waitForTimeout(400);
  assert.equal(await lista(VALE, 'output').count(), 0, 'o foco que a tela passa não abre a lista');
  await coerente(p, `${nome}, gravado`);
  await capturar(p, `${nome}-4-gravado`);

  // o caminho que não é inteiro é recusado, com o aviso, só depois da tentativa
  await campo(VALE, 'output').fill('PASTA SOLTA');
  assert.equal(await falta(VALE, 'output').locator('.falta-aviso').count(), 0);
  await campo(VALE, 'output').press('Enter');
  const aviso = falta(VALE, 'output').locator('.falta-aviso');
  await aviso.waitFor();
  assert.match(await texto(aviso), /O output é o caminho inteiro, desde o servidor, o volume ou a letra do disco/);
  assert.equal((await daAtracao(VALE)).campos.output, '', 'o recusado não grava');
  await coerente(p, `${nome}, recusado`);
  await capturar(p, `${nome}-5-recusado`);
  await campo(VALE, 'output').click();
  await p.keyboard.press('Escape');
  if (await lista(VALE, 'output').count()) await p.keyboard.press('Escape');
  await aviso.waitFor({ state: 'detached' });

  // o "corrigir" desfaz e devolve o campo com o gravado, já com o check
  await gravada(VALE, 'projeto').getByRole('button', { name: 'corrigir' }).click();
  await falta(VALE, 'projeto').waitFor();
  await p.waitForFunction(() => !document.querySelector('.falta-linha[data-campo="projeto"][data-gravada]'), null, { timeout: 10000 });
  assert.equal((await daAtracao(VALE)).campos.projeto, '', 'o corrigir tirou o caminho');
  assert.equal(await falta(VALE, 'projeto').locator('.campo-caminho').getAttribute('data-dica'), `${certo}COPA_DO_VALE`);
  await gravar.waitFor();

  // o gravado que o "corrigir" devolve grava de novo com o Enter, sem mudar nada
  const fecharALista = async (de, c) => {
    if (await lista(de, c).count()) await p.keyboard.press('Escape');
    await lista(de, c).waitFor({ state: 'detached' });
  };
  await campo(VALE, 'projeto').click();
  await fecharALista(VALE, 'projeto');
  await p.keyboard.press('Enter');
  await gravada(VALE, 'projeto').waitFor();
  assert.equal((await daAtracao(VALE)).campos.projeto, `${certo}COPA_DO_VALE`, 'o Enter gravou o que o corrigir devolveu');

  // com o servidor lento: o projeto grava enquanto a pessoa digita o output da novela, que segue com o foco e sem gravar
  const corrigirOProjeto = async () => {
    // o foco que a tela passa rola a página no celular: o clique espera ela parar
    await p.waitForTimeout(500);
    await gravada(VALE, 'projeto').getByRole('button', { name: 'corrigir' }).click();
    await falta(VALE, 'projeto').waitFor();
    await p.waitForFunction(() => !document.querySelector('.falta-linha[data-campo="projeto"][data-gravada]'), null, { timeout: 10000 });
  };
  await p.route('**/api/pendencias/atracao', async (r) => {
    await new Promise((ok) => setTimeout(ok, 2500));
    await r.continue();
  });
  await corrigirOProjeto();
  await campo(VALE, 'projeto').click();
  await fecharALista(VALE, 'projeto');
  const metade = mac ? '/Volumes/EDIT_IN_PLACE/OUTPUT/NOVELAS/NOV' : '\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\NOVELAS\\NOV';
  await campo(NOVELA, 'output').click();
  await campo(NOVELA, 'output').pressSequentially(metade);
  await gravada(VALE, 'projeto').waitFor({ timeout: 15000 });
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), `output de ${NOVELA}`, 'o foco segue no campo de quem digita');
  assert.equal(await campo(NOVELA, 'output').inputValue(), metade);
  assert.equal((await daAtracao(NOVELA)).campos.output, '', 'a metade não foi gravada');
  await fecharALista(NOVELA, 'output');
  await p.keyboard.press('Escape');

  // o output do mesmo cartão, deixado enquanto o projeto grava, espera a vez e grava em seguida
  await corrigirOProjeto();
  await campo(VALE, 'projeto').click();
  await fecharALista(VALE, 'projeto');
  const outputDoVale = `${mac ? '/Volumes/EDIT_IN_PLACE/OUTPUT/ESPORTES/' : '\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\ESPORTES\\'}COPA_DO_VALE`;
  await campo(VALE, 'output').click();
  await campo(VALE, 'output').fill(outputDoVale);
  await fecharALista(VALE, 'output');
  await p.keyboard.press('Enter');
  // com as duas gravadas, o cartão sai da lista: confere o cadastro
  for (let i = 0; i < 40 && (await daAtracao(VALE)).campos.output !== outputDoVale; i++) await p.waitForTimeout(250);
  assert.equal((await daAtracao(VALE)).campos.output, outputDoVale, 'o output esperou o projeto e gravou');
  assert.equal((await daAtracao(VALE)).campos.projeto, `${certo}COPA_DO_VALE`);
  await p.unroute('**/api/pendencias/atracao');
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: a parte certa com o "?", o vazio, a lista no clique, o Esc, a pasta da atração, o check, o foco sem lista, o que não é inteiro, o corrigir, o Enter depois do corrigir, o foco de quem digita e o output que espera a vez`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  // o Trello falso só lê: as claquetes recentes vêm da produção da arte do Teable falso
  const buscar = async (u, init = {}) => ((init.method ?? 'GET') === 'GET' ? Response.json(/\/boards\/[^/]+$/.test(new URL(u).pathname) ? { name: 'Quadro fictício' } : []) : Response.json({}));
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e' }, consultar: teable.consultar, buscar };
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, env });
  await s.app.pessoasProntas;
  await s.app.releituraPronta;

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const aparelho of ['computador', 'celular']) for (const tema of esquemasDaRodada()) await naTela(navegador, s, aparelho, tema);
    for (const aparelho of ['computador', 'celular']) for (const tema of esquemasDaRodada()) for (const sistema of ['win', 'mac']) await caminhosNaTela(navegador, s, aparelho, tema, sistema);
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
