// Ponta a ponta de Montar a pauta (#123), rodado à parte do vitest: `npm run e2e:montar-pauta`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com um Teable falso que só
// responde os cadastros de redatores e editores (fictícios). Nada vai ao Teable: o rascunho fica no SQLite.
//
// O papel: a administradora dá à Bia o papel de Produtor da edição (a coordenação de antes; nas Pessoas, #215/#220). A Lia (que não é da coordenação)
// não vê a entrada "Montar a pauta" (nem no topo, nem na Pauta), e o endereço da tela a leva para a Pauta, com o aviso;
// a rota recusa. O topo não tem mais o Montar (#286): a Bia vê a entrada na cabeça da Pauta, como no protótipo, e abre
// a tela (a Pauta aberta no topo, e o voltar dela leva de volta) em amanhã, com os dias da semana (o dia
// vazio). Tudo pelo teclado: "+ posição" na Madrugada põe o foco no editor; "rui" mostra o Rui na lista (livre) e Enter
// escolhe e vai ao horário; "22 AS 06" mostra "grava 22h às 6h" e, ao sair, vira o padrão. Não há linha livre (#199):
// a lupa acha a claquete na lista "Em produção" e ela é arrastada para o Rui (sai da lista), com o que o PROMeiro
// entendeu (a atração, a data e as versões); o botão da info abre a info dela (a que não é info grava com "OBS:"), Enter
// abre outra, Backspace na vazia apaga. Na Tarde, a claquete vai pelo "Pôr em…"; o Rui aparece "já na madrugada" na lista, e o Tab
// completa "eli" com a Elis. O rascunho é gravado sozinho: o dia de amanhã passa a rascunho e, recarregada a página,
// tudo volta como foi gravado (o horário e a claquete no padrão). Outro dia da semana continua vazio. No celular
// (escuro), o rascunho cabe na tela, sem rolar para o lado.
// As ilhas e os turnos (#124): a Bia cadastra as ilhas na Pauta e escala da Configuração (#218/#220) (AVID 46 e VDI 7 com nome; a ILHA 46
// é recusada, é a mesma sala da AVID 46, #165); a Lia vê a lista, sem cadastrar. A ILHA 46 repetida de antes da regra
// (posta direto no banco, com uma posição) aparece no alto da lista como "mesma sala"; a Bia só lê que um
// administrador junta; a administradora escolhe ficar com a AVID 46, confere que 1 posição passa e junta. Com o histórico de uma semana antes (o Rui na AVID 46),
// escolher o Rui leva à ilha, com a AVID 46 "de costume" no alto da lista, e Enter a confirma; "avid46" e Tab acham a
// ilha da Elis; o Gil na mesma ilha da Elis, na Tarde, mostra "ocupada". Recarregada, a ilha volta como foi gravada.
// Os turnos vêm da Configuração: com um turno salvo a mais (Plantão), a grade ganha o bloco dele.
//
// Conferir e publicar (#127): o Teable falso também tem o Postgres da pauta, com linhas de amanhã (uma delas a mesma
// claquete que a Bia montou; uma tarefa e uma claquete sem Produção, que o Montar mostra no "De fora", #199). A Bia
// abre uma posição vazia na Noite e arrasta a Vale a Pena Rever das Produções para a Elis; "Conferir e publicar" mostra
// o dia em números e a pendência "Turno sem editor"; o "Corrigir" volta à grade com o foco no editor. O "está certo" do turno o leva para as
// conferidas, e publicar mostra "Publicada às…", com o dia de amanhã publicada. Na Pauta, a Lia vê o dia com a
// do Teable inteira e o que só o PROMeiro tem, sem a claquete em dobro. Mexer depois deixa o dia "alterado"; publicar
// de novo entra no histórico; Desfazer volta à publicação anterior e, de novo, tira a publicação: a Pauta volta a ser
// só a do Teable.
//
// Ausências (#128): a Bia marca as férias da Elis de amanhã a três dias depois, com observação. Antes de marcar, o
// diálogo diz quantos dias cobre e onde a Elis está na escala; marcada, a posição dela vira vaga (com as demandas) e
// ela aparece em "Ausentes", com o motivo. Publicado o dia, a folga do Rui não mexe no publicado: o painel oferece
// tirá-lo, e tirar deixa a posição vaga, manda as demandas para "Para distribuir" e o dia fica alterado. Na Pauta da
// edição, a Lia vê os dois "fora", sem o motivo; a administradora vê o motivo.
//
// Os avisos e o recado do dia (#125): a Bia escreve o recado do dia, pelo "+ recado", e, no Rui, abre os avisos
// pelo "+ aviso" (Enter cria outro, Backspace na vazia apaga), à parte das demandas. Recarregada, tudo volta como foi
// gravado. A conferência conta os avisos (o recado conta como um) e a tela "publicada" mostra o recado e os avisos. Na
// Pauta, a Lia vê os avisos no balão do Rui e o recado no da coluna "sem editor"; o aviso que o Teable já tem
// não dobra. Desfeita a publicação, a Pauta volta a ser só a do Teable.
//
// A coluna lateral e o arrastar (#126): no dia seguinte a amanhã, vazio, a coluna mostra "Sem escala" (os editores
// cadastrados, sem a Elis, que está de férias) e "Ausentes" (a Elis, com o motivo). No computador, com o mouse, a Bia
// arrasta o Rui para o turno da Madrugada (uma posição nova, com o horário do turno) e escala o Gil na Tarde pelo
// "Escalar na…"; escolhe três claquetes das Produções pelo "+" (vão para "Para distribuir"), arrasta a primeira para o Rui e
// depois a leva, arrastando a demanda, do Rui para o Gil. Recarregada, tudo volta como foi gravado. No tablet, com o
// dedo (pela alça), leva outra claquete para o Rui. No celular (escuro), a coluna fica embaixo da grade; o "Escalar
// na…" põe a Bia numa posição nova da Noite, o "Mover para…" leva a última claquete para o Rui e o ⇄ da demanda a
// move do Gil para a Bia, sem rolar para o lado. O ⇄ (#163) também está nas claquetes atribuídas no computador:
// discreto (sem borda e sem fundo, 44 px, no meio da claquete), o mesmo da lista "Para distribuir"; movida do Gil para
// o Rui por ele, a caixinha diz para onde foi e o Desfazer a põe de volta.
//
// Distribuir (#151): num dia adiante, com só uma vaga, o Distribuir de "Para distribuir" fica desligado e diz por quê.
// Com o Rui, a Elis e o Gil escalados, Distribuir põe o Mundo Animal no Gil (que o pegou no Teable dois dias antes) e a
// Terra Viva na Elis (menos demandas); cada uma tem o motivo na dica e o fundo tingido, sem faixa na borda, e a caixinha
// diz "2 claquetes distribuídas". Movida para o Rui, a Terra Viva perde o motivo. Nada é publicado. Desfazer devolve as
// duas para a lista de uma vez, mesmo a que foi movida.
//
// Colar da planilha (#130): num dia vazio, a Bia cola uma aba fictícia (as células por tab, como a planilha copia),
// com a linha de lixo, o dia, os rótulos de turno e um 4º bloco das 20h sem rótulo. O diálogo mostra o resumo
// (posições, demandas, avisos, ausências e grafias), o que fica de fora riscado (a tarefa, #199), as notas (o apelido,
// a ilha que sobra, o bloco lido como Noite) e a pergunta do nome com erro de digitação; respondida, "Pôr em…" monta a grade: os nomes do cadastro, as ilhas, os
// horários e as claquetes no padrão, o aviso quebrado juntado, e a folga da Bia vira ausência, na caixa "Ausentes".
// Colado de novo só um turno, "Juntar ao rascunho" acrescenta à Elis só a claquete que faltava (a sem Produção vem
// riscada e não entra). Recarregada, fica.
//
// A semana lado a lado com a planilha (#133): no dia colado, sem foto, a faixa diz que ainda não chegou. O n8n de
// mentira manda a mesma aba como foto crua (sem o token, 401; a mesma de novo só confirma); a faixa diz de quando é a
// foto e mostra 1 diferença (a claquete que o "Juntar" deu à Elis, que a planilha não tem), com o "ELIZ" casado com a
// Elis escalada; a foto crua abre à parte. Mudar o horário do Rui na grade vira diferença na hora, e voltar a tira.
// No celular (escuro), a faixa aberta cabe na tela.
//
// Repetir (#129, sem as tarefas desde o #199): numa semana adiante, com a semana anterior montada (o Rui com claquete e COMUNICAÇÃO; a Elis com
// CALHAUS) e a Elis de férias na segunda e na terça, o dia vazio oferece Repetir (o mesmo dia na semana passada, o de
// ontem, que está vazio e fica desligado, e a semana passada inteira), Colar da planilha (o #130) e
// Começar do zero. Repetir a segunda traz a ilha, o editor e o horário, nunca as claquetes nem as tarefas; a posição da
// Elis vira vaga, com o motivo, que sai quando a vaga ganha editor. Na terça, "a semana passada inteira" só preenche
// os dias vazios: a quarta, já montada, fica como estava. Na quinta, "Começar do zero" abre uma posição por turno,
// com o foco no editor.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:montar-pauta
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { esquemasDaRodada } = require('./variantes.cjs');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { hoje, aoMeioDia } = require('./dia.cjs');
/** O dia aberto da Pauta (#378: a sanfona da semana; no computador, a coluna larga; no celular, o único dia). */
const DIA_ABERTO = '.pauta-sanfona :is(.sanfona-dia.aberto, .sanfona-so-o-dia)';
const { escolherNoBalao, letraAMao, textosInclinados, gestoDeLado, gestoVertical, centroDe, rolagemNosCantos, sobreposicoes: sobreposicoesEm, semCheckVerde, semRolagemDeLado, opcoesDoBalao } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:montar-pauta');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const BIA = 'bia.campos@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

/* ---------- as datas, sempre em São Paulo ---------- */
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const amanha = mais(hoje, 1);
const segunda = mais(amanha, -((new Date(`${amanha}T12:00:00Z`).getUTCDay() + 6) % 7));
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const semanaDe = (iso) => SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()];

/* ---------- o Teable falso: só os cadastros, só leitura ---------- */
const ENV_CADASTROS = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi' };
const TABELAS = {
  tblRed: [],
  tblKeyRed: [],
  tblEdi: [
    { id: 'recE1', fields: { editor: 'Rui Teixeira' } },
    { id: 'recE2', fields: { editor: 'Elis Furtado' } },
    { id: 'recE3', fields: { editor: 'Gil Moura' } },
    { id: 'recE4', fields: { editor: 'Bia Campos', email: BIA } },
  ],
  // o apelido do Gil na planilha (#130)
  tblKeyEdi: [{ id: 'recK1', fields: { key: 'GUGA', editor: [{ id: 'recE3' }] } }],
};
const escritasNoTeable = [];
async function buscarNoTeable(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  if (u.host !== 'teable-falso') throw new Error(`o teste não sai para a rede: ${url}`);
  if (metodo !== 'GET') {
    escritasNoTeable.push(`${metodo} ${u.pathname}`);
    throw new Error(`montar a pauta não escreve no Teable: ${metodo} ${u.pathname}`);
  }
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
}

/* ---------- o navegador ---------- */
async function abrir(navegador, url, email, hash, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/cadastros/sem-cadastro', (r) => r.fulfill({ json: { keys: [], reconhecidas: { total: 0, amostra: [] } } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await aoMeioDia(p);
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const capturar = async (p, nome, opcoes = {}) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes });
};
const focado = (p) => p.evaluate(() => {
  const el = document.activeElement;
  return { campo: el?.getAttribute('data-campo') ?? '', valor: el?.value ?? '', posicao: el?.getAttribute('data-posicao') ?? '' };
});
/** O texto de cada demanda (a claquete escolhida, que não é campo, e o valor da info), para o evaluateAll. */
const valores = (els) => els.map((e) => ('value' in e ? e.value : e.textContent.trim()));
/** O editor de uma posição: a pílula com o nome (inteiro na dica) ou, sem editor e ao trocar, o campo. */
const editorDaCelula = (c) => c.querySelector('input[data-campo="editor"]')?.value ?? c.querySelector('.montar-quem .cu-pessoa')?.getAttribute('data-dica') ?? c.querySelector('.montar-quem .cu-pessoa')?.getAttribute('title');
const editorDe = (celula) => celula.evaluate(editorDaCelula);
/** O dia escolhido no seletor da semana, e o estado dele (a bolinha). */
const DIA_NO_SELETOR = '.seletor-de-dias [role="tab"][aria-selected="true"]';
const oDiaNoSeletor = (p, dia) => p.locator(`.seletor-de-dias [data-dia="${dia}"]`);
const esperarOEstado = (p, estado) => p.waitForFunction(([s, e]) => document.querySelector(s)?.getAttribute('data-estado') === e, [DIA_NO_SELETOR, estado]);
const esperarGuardar = (p) => p.locator('.estado-guardado[data-gravacao="guardado"]').waitFor();
const turno = (p, nome) => p.locator('.montar-turno', { has: p.locator('h2', { hasText: new RegExp(`^${nome}$`) }) });

/**
 * A Bia vira Produtor da edição (a coordenação de antes, #215). A marca "produtor" nos Editores dos Cadastros saiu no
 * #220: o papel agora se dá nas Pessoas da Configuração (a tela é conferida no e2e da Configuração); aqui, pela mesma
 * rota que a tela usa.
 */
async function marcarACoordenacao(api) {
  const r = await fetch(`${api}/configuracao/pessoas`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'papel', email: BIA, nome: 'Bia Campos', papel: 'produtor-edicao' }) });
  assert.equal(r.status, 200, await r.text());
  console.log('ok: a administradora dá à Bia o papel de Produtor da edição');
}

async function quemNaoEDaCoordenacao(navegador, url, api) {
  const { ctx, p, erros } = await abrir(navegador, url, LIA, '');
  await p.locator('.caminhos-do-topo .topo-pauta').first().waitFor();
  assert.equal(await p.locator('.caminhos-do-topo a[href*="montar"]').count(), 0, 'a Lia não vê o Montar no topo');
  await p.goto(`${url}#/pauta`);
  await p.locator('.pauta-cabeca h1').waitFor();
  assert.equal(await p.locator('.pauta-ir-montar').count(), 0, 'a Lia não vê a entrada na Pauta');
  await p.goto(`${url}#/pauta/montar`);
  await p.waitForFunction(() => location.hash === '#/pauta');
  await p.getByText('Só a coordenação monta a pauta.').waitFor();
  assert.equal(await p.locator('.montar-pauta').count(), 0, 'a tela não aparece');
  const r = await fetch(`${api}/montar-pauta`, { headers: { 'cf-access-authenticated-user-email': LIA } });
  assert.equal(r.status, 403, 'a rota recusa');
  assert.deepEqual(erros, [], 'Lia: erros na página');
  await ctx.close();
  console.log('ok: quem não é da coordenação não vê a tela, e a rota recusa');
}

async function montarPeloTeclado(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, '');
  // o topo não tem o Montar (#286): a entrada mora na cabeça da Pauta
  await p.locator('.caminhos-do-topo .topo-pauta').first().waitFor();
  assert.equal(await p.locator('.caminhos-do-topo a[href*="montar"]').count(), 0, 'o Montar não está no topo');
  await p.locator('.caminhos-do-topo .topo-pauta').first().click();
  const entrada = p.locator('.pauta-cabeca .pauta-ir-montar');
  await entrada.waitFor();
  assert.equal((await entrada.innerText()).replace(/\s+/g, ' '), 'Montar a pauta →');
  await entrada.click();
  await p.waitForFunction(() => location.hash === '#/pauta/montar');
  // na tela do Montar, a Pauta fica aberta no topo, e o clique nela volta para a Pauta
  const pautaNoTopo = p.locator('.caminhos-do-topo .topo-pauta');
  await pautaNoTopo.and(p.locator('.aberto')).waitFor();
  assert.equal(await pautaNoTopo.getAttribute('aria-current'), 'location');
  await pautaNoTopo.click();
  await p.waitForFunction(() => location.hash.startsWith('#/pauta') && !location.hash.includes('montar'));
  await entrada.click();
  await p.waitForFunction(() => location.hash === '#/pauta/montar');
  // o voltar do Montar leva à Pauta; o endereço antigo continua abrindo o Montar
  await p.locator('.montar-pagina').getByRole('button', { name: 'Pauta', exact: true }).click();
  await p.waitForFunction(() => location.hash.startsWith('#/pauta') && !location.hash.includes('montar'));
  await p.goto(`${url}#/pauta/montar`);
  await p.locator('.montar-turno').first().waitFor();
  // amanhã, vazio, com os sete dias da semana
  const abas = p.locator('.seletor-de-dias [role="tab"]');
  assert.equal(await abas.count(), 7, 'os sete dias da semana');
  assert.match(await abas.first().innerText(), new RegExp(`^SEG\\s+${Number(segunda.slice(8))}$`, 'i'));
  assert.equal(await abas.first().getAttribute('data-dia'), segunda);
  const abaDeAmanha = p.locator(DIA_NO_SELETOR);
  assert.equal(await abaDeAmanha.getAttribute('data-dia'), amanha, 'abre em amanhã');
  assert.equal(await abaDeAmanha.getAttribute('data-estado'), 'vazio');
  assert.deepEqual(await p.locator('.montar-turno h2').allInnerTexts(), ['Madrugada', 'Manhã', 'Tarde', 'Noite']);

  // a Madrugada, pelo teclado
  await turno(p, 'Madrugada').getByRole('button', { name: /^Nova posição na/ }).click();
  assert.equal((await focado(p)).campo, 'editor', '"+ posição" põe o foco no editor');
  await p.keyboard.type('rui');
  const lista = p.locator('.montar-lista');
  await lista.waitFor();
  // os cadastrados que casam; no fim, o "usar como nome novo" (#132)
  assert.deepEqual(await lista.locator('[role="option"] strong').allInnerTexts(), ['Rui', 'usar “rui” como nome novo']);
  assert.match(await lista.locator('[role="option"] small').first().innerText(), /livre/);
  await p.keyboard.press('Enter');
  let f = await focado(p);
  assert.equal(f.campo, 'ilha', 'Enter escolhe o editor e vai à ilha');
  // a ilha de costume do Rui (do histórico) vem no alto da lista, já escolhida: Enter a confirma
  const ilhas = p.locator('.lista-ilhas');
  await ilhas.waitFor();
  const primeira = ilhas.locator('[role="option"]').first();
  assert.match(await primeira.innerText(), /AVID 46[\s\S]*livre[\s\S]*de costume/);
  assert.equal(await primeira.getAttribute('aria-selected'), 'true');
  await capturar(p, '08-montar-ilha-de-costume');
  await p.keyboard.press('Enter');
  f = await focado(p);
  assert.deepEqual([f.campo, f.valor], ['horario', '22h às 6h'], 'Enter confirma a ilha e vai ao horário, que vem do turno');
  assert.equal(await turno(p, 'Madrugada').locator('[data-campo="ilha"]').first().inputValue(), 'AVID 46');
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('22 AS 06');
  const celula = turno(p, 'Madrugada').locator('.montar-celula').first();
  await celula.getByText('grava 22h às 6h').waitFor();
  await p.keyboard.press('Tab');
  assert.equal(await celula.locator('[data-campo="horario"]').inputValue(), '22h às 6h', 'ao sair, o horário vai para o padrão');

  // não há linha livre (#199): a posição só recebe claquetes escolhidas das Produções
  assert.equal(await p.locator(':is(input, textarea)[data-campo="demanda"]').count(), 0, 'nenhum campo para digitar uma claquete');
  await celula.locator('.montar-solte', { hasText: 'sem claquete' }).waitFor();
  const dasProducoes = p.getByRole('region', { name: 'Em produção' });
  await dasProducoes.locator('.coluna-producao').first().waitFor();
  assert.equal(await dasProducoes.locator('.coluna-producao').count(), 8, 'a lista mostra as primeiras');
  await dasProducoes.getByRole('button', { name: /^mostrar todas/ }).waitFor();
  assert.match(await dasProducoes.locator('.coluna-producao').first().innerText(), /Entrada/, 'com a etapa na bolinha');
  // a lupa da tela acha a claquete na lista das Produções (#171: a mesma lupa, no lugar de todas)
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.press('/');
  const lupaDoDia = p.getByRole('searchbox', { name: 'Buscar no dia' });
  await lupaDoDia.fill(`noite de gala ${diaMes(amanha)}`);
  const claquete = `Noite de Gala ${diaMes(amanha)} (DP)`;
  const naLista = dasProducoes.locator('.coluna-producao', { hasText: claquete });
  await ate(async () => assert.equal(await dasProducoes.locator('.coluna-producao').count(), 1, 'a lupa deixa só a que bate'));
  await capturar(p, '01-montar-escolher');
  // arrastada com o mouse para o Rui
  await arrastarComOMouse(p, naLista, celula);
  const linhaDaClaquete = celula.locator('.montar-demanda.t-claquete').first();
  await linhaDaClaquete.waitFor();
  assert.equal((await linhaDaClaquete.locator('.montar-claquete').innerText()).trim(), claquete);
  // as versões como o código no padrão, colado no fim do nome (#152); o que ele quer dizer fica na dica dele, e o que o
  // PROMeiro entendeu (a atração e a data), na dica do card
  assert.equal(await linhaDaClaquete.getAttribute('data-dica'), `Noite de Gala · ${semanaDe(amanha)} ${diaMes(amanha)}`, 'o que o PROMeiro entendeu, na dica');
  const versoes = linhaDaClaquete.locator('.sufixo-versoes');
  assert.deepEqual((await versoes.allTextContents()).map((t) => t.trim()), ['(DP)'], 'as duas versões num código só, no padrão, uma vez só no card');
  assert.equal(await p.locator('.codigo-versoes, .pauta-versoes').count(), 0, 'nenhuma etiqueta separada');
  assert.match(await versoes.getAttribute('data-dica'), new RegExp(`^dia ${Number(amanha.slice(8))} e próxim[ao] ${semanaDe(amanha)}, da claquete$`));
  // escolhida, ela sai da lista das Produções (a vaga fecha)
  await ate(async () => assert.equal(await dasProducoes.locator('.coluna-producao').count(), 0, 'escolhida, sai da lista'));
  await lupaDoDia.press('Escape');

  // a info para o editor, presa à claquete: o botão dela, Enter abre outra, Backspace na vazia apaga; a que o PROMeiro não
  // leria como info grava com "OBS:" na frente
  await linhaDaClaquete.hover();
  await linhaDaClaquete.getByRole('button', { name: /^Uma info em/ }).click();
  f = await focado(p);
  assert.deepEqual([f.campo, f.valor], ['demanda', ''], 'o botão abre a info e põe o foco nela');
  await p.keyboard.type('Cuidado com o áudio');
  await capturar(p, '01b-montar-info');
  await p.keyboard.press('Enter');
  assert.equal(await celula.locator('textarea[data-campo="demanda"]').count(), 2, 'Enter abre outra info');
  assert.equal(await celula.locator('textarea[data-campo="demanda"]').first().inputValue(), 'OBS: Cuidado com o áudio', 'a de cima foi para o padrão');
  await p.keyboard.press('Backspace');
  assert.equal(await celula.locator('textarea[data-campo="demanda"]').count(), 1, 'Backspace na info vazia apaga');
  assert.equal((await focado(p)).valor, 'OBS: Cuidado com o áudio', 'o foco sobe para a info de cima');

  // a Tarde: a lista mostra a situação de cada um no dia; o Tab completa
  await turno(p, 'Tarde').getByRole('button', { name: /^Nova posição na/ }).click();
  await p.keyboard.type('r');
  const rui = lista.locator('[role="option"][data-dica="Rui Teixeira"]');
  await rui.waitFor();
  assert.match(await rui.locator('small').innerText(), /já na madrugada/, 'o Rui já está na madrugada');
  await capturar(p, '02-montar-lista-do-editor');
  await p.keyboard.press('Backspace');
  await p.keyboard.type('eli');
  await p.keyboard.press('Tab');
  f = await focado(p);
  const tarde = turno(p, 'Tarde').locator('.montar-celula').first();
  assert.equal(await editorDe(tarde), 'Elis Furtado', 'Tab completa o editor');
  assert.equal(f.campo, 'ilha', 'e vai à ilha');
  // a ilha escrita de qualquer jeito: "avid46" e o Tab acham a AVID 46
  await p.keyboard.type('avid46');
  await p.keyboard.press('Tab');
  f = await focado(p);
  assert.equal(await tarde.locator('[data-campo="ilha"]').inputValue(), 'AVID 46', 'Tab completa a ilha');
  assert.equal(f.campo, 'horario', 'e vai ao horário');
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('14 as 22:53');
  await p.keyboard.press('Tab');
  // a claquete pelo "Pôr em…" (⇄) da lista das Produções: o caminho do teclado e do celular
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.press('/');
  await lupaDoDia.fill('mundo animal 30/11');
  await ate(async () => assert.equal(await dasProducoes.locator('.coluna-producao').count(), 1));
  await escolherNoBalao(dasProducoes.getByLabel('Pôr Mundo Animal 30/11 (P) em…'), `posicao:${await tarde.getAttribute('data-posicao-id')}`);
  await tarde.locator('.montar-claquete', { hasText: 'Mundo Animal 30/11 (P)' }).waitFor();
  await lupaDoDia.press('Escape');

  // o Gil na mesma ilha da Elis, na Tarde: a lista diz com quem está, e a escolhida avisa "ocupada"
  await turno(p, 'Tarde').getByRole('button', { name: /^Nova posição na/ }).click();
  await p.keyboard.type('gil');
  await p.keyboard.press('Enter');
  assert.equal((await focado(p)).campo, 'ilha');
  await p.keyboard.type('avid 4');
  const avid = ilhas.locator('[role="option"]', { hasText: 'AVID 46' });
  await avid.waitFor();
  assert.match(await avid.locator('small').innerText(), /com Elis Furtado/);
  await p.keyboard.press('Enter');
  const gil = turno(p, 'Tarde').locator('.montar-celula').nth(1);
  await gil.locator('.montar-alerta[data-dica="ocupada: Elis Furtado na tarde"]', { hasText: 'ocupada: Elis' }).waitFor();
  await tarde.locator('.montar-alerta[data-dica="ocupada: Gil Moura na tarde"]', { hasText: 'ocupada: Gil' }).waitFor();
  await capturar(p, '09-montar-ilha-ocupada');
  // a Madrugada tem a AVID 46 também, mas em outro turno: não está ocupada
  assert.equal(await turno(p, 'Madrugada').getByText(/ocupada/).count(), 0);
  // o Gil sai: a Elis volta a ter a ilha só para ela (e o resto do teste segue com as posições de antes)
  await gil.locator('[data-campo="horario"]').focus();
  await gil.getByRole('button', { name: /^Tirar a posição de/ }).click();
  await p.waitForFunction(() => !document.body.textContent?.includes('ocupada:'));
  await tarde.locator('[data-campo="horario"]').focus();

  // gravado sozinho: a aba de amanhã passa a rascunho
  await p.locator('.estado-do-dia[data-estado="rascunho"] .estado-palavra', { hasText: 'Rascunho' }).waitFor();
  await esperarOEstado(p, 'rascunho');
  await esperarGuardar(p);
  await semRolagemDeLado(p, 'montar');
  await p.locator(':is(.montar-in, textarea):focus').evaluate((el) => el.blur());
  await capturar(p, '03-montar-rascunho', { fullPage: true });

  // recarregada, a página traz o rascunho como foi gravado
  await p.reload();
  await p.locator('.montar-celula').first().waitFor();
  const madrugada = turno(p, 'Madrugada').locator('.montar-celula').first();
  assert.equal(await editorDe(madrugada), 'Rui Teixeira');
  assert.equal(await madrugada.locator('[data-campo="ilha"]').inputValue(), 'AVID 46');
  assert.equal(await madrugada.locator('[data-campo="horario"]').inputValue(), '22h às 6h');
  assert.deepEqual(await madrugada.locator('[data-campo="demanda"]').evaluateAll(valores), [`Noite de Gala ${diaMes(amanha)} (DP)`, 'OBS: Cuidado com o áudio']);
  const tardeDeNovo = turno(p, 'Tarde').locator('.montar-celula').first();
  assert.equal(await editorDe(tardeDeNovo), 'Elis Furtado');
  assert.equal(await tardeDeNovo.locator('[data-campo="ilha"]').inputValue(), 'AVID 46');
  assert.equal(await tardeDeNovo.locator('[data-campo="horario"]').inputValue(), '14h às 22h53');
  assert.deepEqual(await tardeDeNovo.locator('[data-campo="demanda"]').evaluateAll(valores), ['Mundo Animal 30/11 (P)']);
  assert.equal(await p.locator(DIA_NO_SELETOR).getAttribute('data-estado'), 'rascunho');

  assert.deepEqual(await sobreposicoes(p), [], 'nada se sobrepõe no Montar');
  // #171: a busca, a lupa das outras telas: a claquete que bate fica, as outras esmaecem; sem nenhuma, à mão
  // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
  {
    await semCheckVerde(p, 'o Montar a pauta');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'o Montar a pauta: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
  }
  const lupa = p.getByRole('searchbox', { name: 'Buscar no dia' });
  await p.keyboard.press('/');
  await lupa.fill('mundo');
  // a lista das Produções também: só as do Mundo Animal ficam
  await ate(async () => assert.ok((await p.getByRole('region', { name: 'Em produção' }).locator('.coluna-producao .mono').allInnerTexts()).every((t) => /Mundo Animal/.test(t))));
  await p.locator('.montar-achadas', { hasText: '1 claquete com “mundo”' }).waitFor();
  assert.equal(await p.locator('.montar-grade .fora-da-busca').count(), 2, 'a Noite de Gala e a info dela esmaecem');
  assert.equal(await tardeDeNovo.locator('.fora-da-busca').count(), 0, 'o Mundo Animal fica');
  await capturar(p, '03b-montar-busca');
  await lupa.fill('zzzqqq');
  await p.locator('.montar-achadas.nada-na-busca', { hasText: 'nada com “zzzqqq” neste dia' }).waitFor();
  await lupa.press('Escape');
  await p.locator('.montar-achadas').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.fora-da-busca').count(), 0, 'o Esc limpa a busca');

  // outro dia da semana continua vazio
  const outro = amanha === segunda ? mais(segunda, 1) : segunda;
  await oDiaNoSeletor(p, outro).click();
  await p.waitForFunction((d) => location.hash === `#/pauta/montar/${d}`, outro);
  await esperarOEstado(p, 'vazio');
  // o dia de antes fica, parado, até o outro chegar
  await p.locator('.parado-na-troca[inert]').first().waitFor({ state: 'detached' });
  assert.equal(await p.locator('.montar-celula').count(), 0, 'o outro dia não tem posição');
  // o dia vazio oferece Repetir, Colar da planilha e Começar do zero (#129)
  await p.locator('.dia-vazio').getByRole('button', { name: /Começar do zero/ }).waitFor();
  assert.equal(escritasNoTeable.length, 0, 'nada foi escrito no Teable');
  assert.deepEqual(erros, [], 'Bia: erros na página');
  await ctx.close();
  console.log('ok: a coordenação monta o rascunho escolhendo claquetes das Produções, com as infos, gravado e relido');
}

async function noCelular(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });
  await p.locator('.montar-celula').first().waitFor();
  await semRolagemDeLado(p, 'celular');
  assert.equal(await editorDe(turno(p, 'Madrugada').locator('.montar-celula').first()), 'Rui Teixeira');
  await capturar(p, '04-montar-celular-escuro');
  assert.deepEqual(erros, [], 'celular: erros na página');
  await ctx.close();
  console.log('ok: no celular (escuro), o rascunho cabe na tela');
}

/* ---------- a lateral sem cortar e os números na Inter (#332) ---------- */
/** A família de letra de cada elemento que casa com o seletor (o primeiro nome da pilha). */
const letras = (p, seletor) => p.locator(seletor).evaluateAll((els) => els.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()));
/** No rascunho de amanhã: a coluna lateral, que começa lá embaixo, cabe da posição dela até o pé da janela, e rolada por
    dentro até o fim mostra o último cartão inteiro (no alto da página e com a página rolada); o horário, a ilha e o
    turno na Inter, nunca na mono; nenhuma barra sobre canto arredondado. No computador e no celular, no claro e no
    escuro (com CAPTURAS, `332-montar-…`). */
async function lateralEInter(navegador, url) {
  for (const [onde, opcoes] of [['computador', { viewport: { width: 1440, height: 700 } }], ['celular', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    for (const tema of esquemasDaRodada()) {
      const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`, { ...opcoes, colorScheme: tema });
      await p.locator('.montar-celula').first().waitFor();
      await p.getByRole('region', { name: 'Em produção' }).locator('.coluna-producao').first().waitFor();
      const nome = `332-montar-${onde}-${tema === 'light' ? 'claro' : 'escuro'}`;
      for (const [seletor, oque] of [['[data-campo="horario"]', 'o horário'], ['[data-campo="ilha"]', 'a ilha'], ['.montar-turno .prod-conta', 'o número do turno']]) {
        const fams = await letras(p, seletor);
        assert.ok(fams.length > 0, `${oque} está na tela`);
        assert.ok(fams.every((f) => /inter/i.test(f)), `${oque} na Inter (${onde}, ${tema}): ${fams.join(', ')}`);
      }
      assert.deepEqual(await rolagemNosCantos(p), [], `nenhuma barra sobre canto arredondado (${onde}, ${tema})`);
      await semRolagemDeLado(p, `#332 ${onde} ${tema}`);
      if (onde === 'computador') {
        // no alto da página e com a página rolada um pouco (antes de grudar): rolada por dentro até o fim, a coluna
        // cabe na janela e o último cartão aparece inteiro, dentro da coluna
        for (const y of [0, 200, 100_000]) {
          await p.evaluate((v) => scrollTo(0, v), y);
          await p.waitForTimeout(120);
          const m = await p.locator('.montar-coluna').evaluate((el) => {
            el.scrollTop = el.scrollHeight;
            const c = el.getBoundingClientRect();
            const ultimo = [...el.children].filter((f) => f.getBoundingClientRect().height > 0).pop().getBoundingClientRect();
            return { rola: el.scrollHeight > el.clientHeight + 1, pe: c.bottom, ultimo: ultimo.bottom, topo: ultimo.top, cimaDaColuna: c.top, janela: innerHeight };
          });
          assert.ok(m.rola, `a coluna tem mais do que cabe e rola por dentro (rolada até ${y})`);
          assert.ok(m.pe <= m.janela + 1, `a coluna termina dentro da janela, rolada até ${y} (${JSON.stringify(m)})`);
          assert.ok(m.ultimo <= m.pe + 1 && m.ultimo <= m.janela + 1 && m.topo >= m.cimaDaColuna - 1, `o último cartão aparece inteiro, rolada até ${y} (${JSON.stringify(m)})`);
          if (y === 0) {
            await capturar(p, `${nome}-coluna-no-fim`);
            await p.locator('.montar-coluna').evaluate((el) => (el.scrollTop = 0));
          }
        }
        await p.evaluate(() => scrollTo(0, 0));
        await p.locator('.montar-coluna').evaluate((el) => (el.scrollTop = 0));
        await capturar(p, nome);
      } else {
        await capturar(p, nome, { fullPage: true });
      }
      assert.deepEqual(erros, [], `#332 ${onde} ${tema}: erros na página`);
      await ctx.close();
    }
  }
  console.log('ok: a lateral do Montar cabe na janela, com o último cartão inteiro, e o horário, a ilha e o turno na Inter (#332)');
}

/** As ilhas (#124) moram na Configuração desde o #218/#220 (os Cadastros não têm mais a aba): na Edição, desde o #368.
    O endereço antigo (#/configuracao/pauta) leva para lá. */
const ILHAS = '.cfg-secao[data-secao="ilhas"]';
const pilulas = (p) => p.locator(`${ILHAS} .cfg-ilhas-tipo`).evaluateAll((ts) => ts.map((t) => `${t.dataset.tipo} ${[...t.querySelectorAll('.cfg-ilha:not(.mais)')].map((b) => b.textContent.trim()).join(' ')}`));

async function cadastrarAsIlhas(navegador, url, api) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, '#/configuracao/pauta');
  const secao = p.locator(ILHAS);
  await secao.getByText('Nenhuma ilha cadastrada ainda.').waitFor();
  const form = p.locator('.form-ilha');
  const tentar = async (tipo, numero, nome, aviso) => {
    if (!(await form.count())) await secao.locator('.cfg-mais .botao-texto, .cfg-ilha.mais').first().click();
    await form.getByRole('radio', { name: tipo }).click();
    await form.getByLabel('Número').fill(numero);
    await form.getByLabel('Nome').fill(nome);
    await form.getByRole('button', { name: 'Cadastrar' }).click();
    await p.locator('.aviso', { hasText: aviso }).last().waitFor();
  };
  await tentar('AVID', '46', '', 'AVID 46 cadastrada.');
  await tentar('VDI', '7', 'Sala da esquina', 'VDI 7 cadastrada.');
  // a ILHA 46 é a mesma sala da AVID 46 (#165), e a mesma ilha de novo é recusada
  await tentar('ILHA', '46', '', 'Já existe a AVID 46: ILHA 46 é a mesma sala.');
  await tentar('AVID', '46', '', 'Já existe a AVID 46.');
  await secao.locator('.cfg-ilha', { hasText: '7' }).first().waitFor();
  assert.deepEqual(await pilulas(p), ['AVID 46', 'VDI 7']);
  await capturar(p, '10-configuracao-ilhas');
  assert.deepEqual(erros, [], 'ilhas: erros na página');
  await ctx.close();

  // a Lia vê as ilhas (para a pauta), sem cadastrar
  const lia = await (await fetch(`${api}/cadastros/ilhas`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  assert.deepEqual(lia.ilhas.map((i) => `${i.tipo} ${i.numero}`).sort(), ['AVID 46', 'VDI 7']);
  assert.equal(lia.podeCadastrar, false, 'a Lia não cadastra');
  console.log('ok: a coordenação cadastra as ilhas na Edição (pelo endereço antigo da Pauta e escala); quem não é só vê');
}

/** A ILHA 46 repetida de antes da regra (#165): aparece para juntar, e só quem pode juntar junta, depois de conferir. */
async function juntarAsRepetidas(navegador, url, api, db) {
  db.prepare("INSERT INTO ilhas (id, tipo, numero, nome, por, em) VALUES ('ilha-velha', 'ILHA', '46', '', ?, '2026-01-05T12:00:00.000Z')").run(BIA);
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  // uma posição antiga, fora das oito semanas da ilha de costume
  const longe = mais(amanha, -90);
  const r = await fetch(`${api}/montar-pauta?dia=${longe}`, { method: 'PUT', headers: h, body: JSON.stringify({ posicoes: [{ id: 'velha-1', turno: 'manha', editor: 'Gil Moura', ilha: 'ilha-velha', horario: '6h às 15h', demandas: [] }] }) });
  assert.equal(r.status, 200);

  const { ctx, p, erros } = await abrir(navegador, url, CHEFE, '#/configuracao/pauta');
  const caixa = p.locator(`${ILHAS} .ilha-repetida`);
  await caixa.waitFor();
  assert.equal((await caixa.locator('p').innerText()).replace(/\s+/g, ' ').trim(), 'MESMA SALA AVID 46 (0 posições) e ILHA 46 (1 posição) são a mesma sala.');
  await caixa.getByRole('button', { name: 'Ficar com a AVID 46' }).click();
  await caixa.getByText('1 posição da ILHA 46 passa para a AVID 46, e a ILHA 46 sai do cadastro. Os dias publicados continuam publicados.').waitFor();
  await capturar(p, '10b-configuracao-ilhas-repetidas');
  // nada mudou ainda: só a conferência
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM escala_posicoes WHERE ilha = 'ilha-velha'").get().n, 1);
  await caixa.getByRole('button', { name: 'Juntar na AVID 46' }).click();
  await p.locator('.aviso', { hasText: 'ILHA 46 juntada na AVID 46 (1 posição passou).' }).waitFor();
  await caixa.waitFor({ state: 'detached' });
  assert.deepEqual(await pilulas(p), ['AVID 46', 'VDI 7']);
  const avid = db.prepare("SELECT id FROM ilhas WHERE tipo = 'AVID' AND numero = '46'").get().id;
  assert.equal(db.prepare("SELECT ilha FROM escala_posicoes WHERE id = 'velha-1'").get().ilha, avid);
  await capturar(p, '10c-configuracao-ilhas-juntadas');
  assert.deepEqual(erros, [], 'repetidas: erros na página');
  await ctx.close();
  console.log('ok: a ILHA 46 repetida de antes da regra aparece para juntar, e junta depois de conferir');
}

/** O histórico: uma semana antes de amanhã, o Rui na AVID 46 (a ilha de costume dele). */
async function umaSemanaAntes(api) {
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const { ilhas } = await (await fetch(`${api}/cadastros/ilhas`, { headers: h })).json();
  const avid = ilhas.find((i) => i.tipo === 'AVID' && i.numero === '46').id;
  const r = await fetch(`${api}/montar-pauta?dia=${mais(amanha, -7)}`, { method: 'PUT', headers: h, body: JSON.stringify({ posicoes: [{ id: 'hist-1', turno: 'manha', editor: 'Rui Teixeira', ilha: avid, horario: '6h às 15h', demandas: [] }] }) });
  assert.equal(r.status, 200);
}

async function turnosDaConfiguracao(navegador, url, app) {
  await app.mudarConfiguracao({ TURNOS: JSON.stringify([{ id: 'madrugada', nome: 'Madrugada', horario: '22h às 6h' }, { id: 'manha', nome: 'Manhã', horario: '6h às 15h' }, { id: 'plantao', nome: 'Plantão', horario: '10h às 19h' }, { id: 'tarde', nome: 'Tarde', horario: '14h às 23h' }, { id: 'noite', nome: 'Noite', horario: '20h às 2h' }]) }).antigaFechada;
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`);
  await p.locator('.montar-celula').first().waitFor();
  assert.deepEqual(await p.locator('.montar-turno h2').allInnerTexts(), ['Madrugada', 'Manhã', 'Plantão', 'Tarde', 'Noite']);
  await turno(p, 'Plantão').getByRole('button', { name: 'Nova posição na plantão, 10h–19h' }).waitFor();
  await turno(p, 'Plantão').getByRole('button', { name: /^Nova posição na/ }).click();
  await p.keyboard.press('Escape');
  assert.equal(await turno(p, 'Plantão').locator('[data-campo="horario"]').inputValue(), '10h às 19h', 'o horário vem do turno da Configuração');
  assert.deepEqual(erros, [], 'turnos: erros na página');
  await ctx.close();
  await app.mudarConfiguracao({ TURNOS: null }).antigaFechada;
  console.log('ok: os turnos vêm da Configuração (o Plantão, com o horário dele)');
}

/* ---------- conferir e publicar (#127) ---------- */
const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
/** Uma linha da pauta do Teable (EDICAO_producao), no fuso de São Paulo. */
function linhaDoTeable(id, claquete, quem, dia, [inicio, fim]) {
  const sp = (d, h) => new Date(`${d}T${h}:00-03:00`).toISOString();
  return { id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${quem.replace(/\W/g, '')}`, title: quem }, data: sp(dia, '00:00'), expediente_inicio: sp(dia, inicio), expediente_fim: sp(fim < inicio ? mais(dia, 1) : dia, fim), anotacao: null, alterado_em: new Date().toISOString() } };
}
/** O dia do Distribuir (#151), bem adiante; dois dias antes, no Teable, o Gil pegou o Mundo Animal. */
const distDia = mais(segunda, 45);
const PAUTA_DO_TEABLE = [
  linhaDoTeable('recT1', `Noite de Gala ${diaMes(amanha)} Dp`, 'Rui Teixeira', amanha, ['22:00', '06:00']),
  linhaDoTeable('recT2', `Corujão ${diaMes(amanha)}`, 'Gil Moura', amanha, ['06:00', '15:00']),
  // o que o Teable tem e não casa com uma Produção (#199): fica fora da Pauta, no "de fora" do Montar
  linhaDoTeable('recT4', `Festa Sem Card ${diaMes(amanha)}`, 'Gil Moura', amanha, ['06:00', '15:00']),
  linhaDoTeable('recT5', 'CALHAUS', 'Gil Moura', amanha, ['06:00', '15:00']),
  linhaDoTeable('recT3', `Mundo Animal ${diaMes(mais(distDia, -1))} (P)`, 'Gil Moura', mais(distDia, -2), ['14:00', '23:00']),
];

async function conferirEPublicar(navegador, url, teable) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`);
  await p.locator('.montar-celula').first().waitFor();
  // uma posição vazia na Noite; a Vale a Pena Rever na Tarde, arrastada da lista das Produções
  await turno(p, 'Noite').getByRole('button', { name: /^Nova posição na/ }).click();
  await p.keyboard.press('Escape');
  const tarde = turno(p, 'Tarde').locator('.montar-celula').first();
  const dasProducoes = p.getByRole('region', { name: 'Em produção' });
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.press('/');
  await p.getByRole('searchbox', { name: 'Buscar no dia' }).fill(`vale a pena rever ${diaMes(amanha)}`);
  await ate(async () => assert.equal(await dasProducoes.locator('.coluna-producao').count(), 1));
  await arrastarComOMouse(p, dasProducoes.locator('.coluna-producao').first(), tarde);
  await tarde.locator('.montar-claquete', { hasText: 'Vale a Pena Rever' }).waitFor();
  await p.getByRole('searchbox', { name: 'Buscar no dia' }).press('Escape');
  await esperarGuardar(p);

  // "N de fora" (#199): o que o Teable tem no dia e não casa com uma Produção, só para conferir
  const deFora = p.getByRole('region', { name: 'De fora da Pauta' });
  await deFora.locator('.coluna-rotulo', { hasText: /^De fora\s*2$/ }).waitFor();
  assert.equal(await deFora.locator('.coluna-claquete').count(), 0, 'a lista começa fechada');
  await deFora.getByRole('button', { name: 'ver' }).click();
  await deFora.locator('.coluna-claquete').nth(1).waitFor();
  assert.deepEqual(await deFora.locator('.coluna-claquete').evaluateAll((els) => els.map((e) => ['.mono', '.coluna-leitura', '.cu-nome'].map((s) => e.querySelector(s).textContent.trim()).join(' '))), [`Festa Sem Card ${diaMes(amanha)} sem Produção Gil`, 'CALHAUS tarefa Gil']);
  await capturar(p, '04b-montar-de-fora');
  await deFora.getByRole('button', { name: 'esconder' }).click();

  // a conferência: o placar e as pendências
  await p.getByRole('button', { name: 'Conferir e publicar' }).click();
  await p.getByRole('heading', { name: 'Conferir antes de publicar' }).waitFor();
  // o dia em números, numa linha: só as claquetes contam (a info da Noite de Gala não é uma demanda a mais)
  assert.match(await p.locator('.conf-dia').innerText(), / · 3 claquetes, 3 posições, 2 editores$/);
  assert.deepEqual(await p.locator('.conf-prob.olhar .conf-prob-tipo').allInnerTexts(), ['Turno sem editor']);
  await p.locator('.conf-publicar', { hasText: '1 item para olhar. Dá para publicar assim mesmo.' }).waitFor();
  await capturar(p, '05-conferir', { fullPage: true });

  // "Corrigir" volta à grade, com o foco no editor da posição sem editor
  await p.locator('.conf-prob', { hasText: 'Turno sem editor' }).getByRole('button', { name: 'Corrigir' }).click();
  await p.waitForFunction(() => document.activeElement?.getAttribute('data-campo') === 'editor');
  assert.equal((await focado(p)).valor, '', 'o foco vai ao editor da posição vazia');
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Conferir e publicar' }).click();
  await p.getByRole('heading', { name: 'Conferir antes de publicar' }).waitFor();

  // "está certo" leva o turno para as conferidas
  await p.locator('.conf-prob.olhar', { hasText: 'Turno sem editor' }).getByRole('button', { name: 'está certo' }).click();
  await p.locator('.conf-prob.conferida', { hasText: 'Turno sem editor' }).waitFor();
  await p.locator('.conf-publicar', { hasText: 'Nada para olhar.' }).waitFor();

  // publicar
  await p.getByRole('button', { name: 'Publicar a pauta de amanhã' }).click();
  await p.locator('.pub-estado', { hasText: 'Publicada às' }).waitFor();
  await p.getByRole('heading', { name: /está no ar$/ }).waitFor();
  assert.doesNotMatch(await p.locator('.pub-estado').innerText(), /pendência/, 'nenhuma pendência ficou');
  // o dia publicado: o código no fim do nome, uma vez só (#152)
  assert.equal((await p.locator('.pub-claquete', { hasText: 'Vale a Pena Rever' }).textContent()).replace(/\s+/g, ' ').trim(), `Vale a Pena Rever ${diaMes(amanha)} (AH)`, 'publicada: o código no fim do nome');
  await capturar(p, '06-publicada', { fullPage: true });

  // na Pauta (a Lia): a do Teable inteira e o que só o PROMeiro tem, sem dobrar
  const lia = await abrir(navegador, url, LIA, `#/pauta/dia/${amanha}`);
  await lia.p.locator(DIA_ABERTO).waitFor();
  const naPauta = async () => lia.p.locator(`${DIA_ABERTO} .pauta-item`).allInnerTexts().then((t) => t.join('\n'));
  let texto = await naPauta();
  assert.equal((texto.match(/Noite de Gala/g) ?? []).length, 1, 'a mesma claquete aparece uma vez');
  assert.match(texto, /Corujão/, 'a do Teable continua');
  assert.match(texto, /Mundo Animal/, 'o que só o PROMeiro tem aparece');
  assert.match(texto, /Vale a Pena Rever/);
  // só as claquetes que casam com uma Produção (#199): a tarefa e a claquete sem Produção do Teable ficam de fora
  assert.doesNotMatch(texto, /CALHAUS|Festa Sem Card|COMUNICAÇÃO/, 'a tarefa e a claquete sem Produção não aparecem');
  assert.ok(await lia.p.locator(`${DIA_ABERTO} .pauta-turno-editor[data-editor="Elis Furtado"]`).count(), 'a Elis ganha o bloco dela no turno (#378)');
  await capturar(lia.p, '07-pauta-com-o-publicado', { fullPage: true });

  // de volta à grade: a aba de amanhã publicada; mexer depois de publicar deixa alterado
  await p.getByRole('button', { name: 'Montar a pauta', exact: true }).click();
  assert.equal(await p.locator(DIA_NO_SELETOR).getAttribute('data-estado'), 'publicado');
  await p.locator('.estado-palavra', { hasText: 'Publicada' }).waitFor();
  const tardeDeNovo = turno(p, 'Tarde').locator('.montar-celula').first();
  const mundoDaTarde = tardeDeNovo.locator('.montar-demanda.t-claquete', { hasText: 'Mundo Animal' });
  await mundoDaTarde.hover();
  await mundoDaTarde.getByRole('button', { name: /^Uma info em/ }).click();
  await p.keyboard.type('VIRA B');
  await esperarOEstado(p, 'alterado');
  await p.locator('.estado-palavra', { hasText: 'Alterada' }).waitFor();
  assert.match(await p.locator('.estado-palavra').getAttribute('data-dica'), /A equipe vê a publicada até você publicar de novo$/);
  // publicar de novo: duas no histórico
  await p.getByRole('button', { name: 'Conferir e publicar' }).click();
  await p.getByRole('button', { name: 'Publicar de novo a pauta de amanhã' }).click();
  await p.locator('.pub-estado', { hasText: 'Publicada às' }).waitFor();
  await p.getByRole('button', { name: 'Montar a pauta', exact: true }).click();
  // o estado abre o histórico e o Desfazer
  const publicacoes = p.getByRole('dialog', { name: 'As publicações do dia' });
  const abrirAsPublicacoes = async () => {
    if (!(await publicacoes.count())) await p.locator('button.estado-palavra').click();
    await publicacoes.waitFor();
  };
  await abrirAsPublicacoes();
  assert.equal(await publicacoes.locator('li').count(), 2, 'as duas no histórico');

  // Desfazer: volta a valer a anterior (o rascunho tem a info a mais: alterado); de novo, nenhuma
  await publicacoes.getByRole('button', { name: 'Desfazer a publicação' }).click();
  await esperarOEstado(p, 'alterado');
  await abrirAsPublicacoes();
  assert.equal(await publicacoes.getByText(/ · desfeita /).count(), 1, 'a de cima desfeita, a anterior vale');
  await publicacoes.getByRole('button', { name: 'Desfazer a publicação' }).click();
  await p.locator('.estado-palavra', { hasText: 'Rascunho' }).waitFor();
  assert.equal(await p.locator(DIA_NO_SELETOR).getAttribute('data-estado'), 'rascunho');
  await lia.p.reload();
  await lia.p.locator(DIA_ABERTO).waitFor();
  texto = await naPauta();
  assert.doesNotMatch(texto, /Mundo Animal/, 'desfeita, a Pauta volta a ser só a do Teable');
  assert.match(texto, /Noite de Gala/);
  assert.match(texto, /Corujão/);

  assert.ok(teable.estado.pedidos.every((x) => x.startsWith('GET ')), 'nada foi escrito no Teable');
  assert.equal(escritasNoTeable.length, 0, 'nada foi escrito nos cadastros');
  assert.deepEqual(erros, [], 'conferir: erros na página');
  assert.deepEqual(lia.erros, [], 'pauta: erros na página');
  await lia.ctx.close();
  await ctx.close();
  console.log('ok: conferir, corrigir, "está certo", publicar, a Pauta sem dobrar, alterado, republicar e desfazer');
}

/**
 * Nada se sobrepõe no Montar (#199): os blocos da página (a cabeça, as abas, as faixas, o recado e o corpo) uns sobre os
 * outros; as caixas da coluna entre si; e, em cada turno, as posições dentro do bloco e sem se cruzarem. A checagem é a
 * de `coerencia.cjs` (#238). Devolve a lista do que se cruza (vazia é o certo).
 */
const sobreposicoes = (p) =>
  sobreposicoesEm(p, [
    { onde: 'página', filhos: '.montar-pagina', exceto: 'marca-do-outro' },
    { onde: 'coluna', filhos: '.montar-coluna' },
    { onde: 'corpo', filhos: '.montar-corpo' },
    { onde: 'turno', bloco: '.montar-turno', itens: '.montar-celula' },
  ]);

/* ---------- as capturas do #199 (só com CAPTURAS): o Montar só com claquetes, no computador e no celular ---------- */
async function capturasDasClaquetes(navegador, url) {
  if (!CAPTURAS) return;
  for (const [onde, opcoes] of [['computador', {}], ['celular', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    for (const tema of esquemasDaRodada()) {
      const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`, { ...opcoes, colorScheme: tema });
      await p.getByRole('region', { name: 'Em produção' }).locator('.coluna-producao').first().waitFor();
      const deFora = p.getByRole('region', { name: 'De fora da Pauta' });
      await deFora.getByRole('button', { name: 'ver' }).click();
      await deFora.locator('.coluna-claquete').first().waitFor();
      await semRolagemDeLado(p, `capturas ${onde} ${tema}`);
      // nada se cruza, no alto e com a página rolada até o fim (o que gruda no alto ao rolar passaria por cima)
      for (const y of [0, 100_000]) {
        await p.evaluate((v) => scrollTo(0, v), y);
        await p.waitForTimeout(150);
        assert.deepEqual(await sobreposicoes(p), [], `nada se sobrepõe no Montar (${onde}, ${tema}, rolado até ${y ? 'o fim' : 'o alto'})`);
      }
      await p.evaluate(() => scrollTo(0, 0));
      const nome = `199-montar-${onde}-${tema === 'light' ? 'claro' : 'escuro'}`;
      await capturar(p, nome, { fullPage: true });
      // a coluna de perto: as Produções, Para distribuir e o "N de fora" aberto
      await p.getByRole('complementary', { name: 'O que falta pôr no dia' }).screenshot({ path: join(CAPTURAS, `${nome}-coluna.png`) });
      assert.deepEqual(erros, [], `capturas ${onde} ${tema}: erros na página`);
      await ctx.close();
    }
  }
  console.log('ok: as capturas do Montar só com claquetes (#199)');
}

/* ---------- "Mostrar o código das versões" desligado (#152) ---------- */
/** A Bia desliga o código (pela rota das preferências; o menu do perfil é conferido nos e2e da Pauta e da agenda): ao
    montar a pauta, o que o PROMeiro entendeu fica só com o nome; ligado de novo, o código volta. */
async function oCodigoDesligado(navegador, url, api) {
  const lembrar = (v) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'versoes.codigo': v }) });
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`);
  const noite = p.locator('.montar-claquete', { hasText: 'Noite de Gala' }).first();
  await noite.waitFor();
  assert.equal((await noite.textContent()).replace(/\s+/g, ' ').trim(), `Noite de Gala ${diaMes(amanha)} (DP)`, 'ligado: o código no fim');
  assert.equal((await lembrar(false)).status, 200);
  await p.reload();
  await noite.waitFor();
  assert.equal((await noite.textContent()).replace(/\s+/g, ' ').trim(), `Noite de Gala ${diaMes(amanha)}`, 'desligado: só o nome');
  assert.equal(await p.locator('.sufixo-versoes, .codigo-versoes').count(), 0, 'desligado: nenhum código');
  const pasta = process.env.CAPTURAS_SUFIXO || '';
  if (pasta) {
    mkdirSync(pasta, { recursive: true });
    await p.screenshot({ path: join(pasta, 'montar-pauta-desligada.png'), fullPage: true });
  }
  assert.equal((await lembrar(true)).status, 200);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: "Mostrar o código das versões" desligado: ao montar a pauta, só o nome');
}

/* ---------- os avisos e o recado do dia (#125) ---------- */
async function avisosERecado(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`);
  await p.locator('.montar-celula').first().waitFor();
  // o recado do dia, no campo próprio, acima da grade
  await p.getByRole('button', { name: '+ recado' }).click();
  assert.equal((await focado(p)).campo, 'recado', '"+ recado" abre o campo com o foco nele');
  await p.getByLabel('Recado do dia').fill('Reunião geral às 15h, na sala 3');
  // os avisos do Rui, à parte das demandas, pelo teclado
  const rui = turno(p, 'Madrugada').locator('.montar-celula').first();
  const demandasAntes = await rui.locator('[data-campo="demanda"]').count();
  await rui.getByRole('button', { name: '+ aviso' }).click();
  assert.equal((await focado(p)).campo, 'aviso', '"+ aviso" põe o foco no aviso novo');
  await p.keyboard.type('Redator vem acompanhar');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Chega às 21h');
  await p.keyboard.press('Enter');
  assert.equal(await rui.locator('[data-campo="aviso"]').count(), 3, 'Enter cria outro aviso');
  await p.keyboard.press('Backspace');
  assert.deepEqual(await focado(p).then((f) => [f.campo, f.valor]), ['aviso', 'Chega às 21h'], 'Backspace na vazia apaga e sobe');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowUp');
  assert.equal((await focado(p)).campo, 'demanda', 'de cima do primeiro aviso, a última demanda');
  assert.equal(await rui.locator('[data-campo="demanda"]').count(), demandasAntes, 'os avisos não viram demandas');
  await esperarGuardar(p);
  await semRolagemDeLado(p, 'avisos');
  await capturar(p, '11-montar-avisos-e-recado');

  // recarregada, tudo volta como foi gravado
  await p.reload();
  await p.locator('.montar-celula').first().waitFor();
  assert.equal(await p.getByLabel('Recado do dia').inputValue(), 'Reunião geral às 15h, na sala 3');
  assert.deepEqual(await turno(p, 'Madrugada').locator('.montar-celula').first().locator('[data-campo="aviso"]').evaluateAll((els) => els.map((e) => e.value)), ['Redator vem acompanhar', 'Chega às 21h']);

  // a conferência conta os avisos (o recado conta como um); a "publicada" mostra o recado e os avisos
  await p.getByRole('button', { name: 'Conferir e publicar' }).click();
  await p.getByRole('heading', { name: 'Conferir antes de publicar' }).waitFor();
  assert.match(await p.locator('.conf-dia').innerText(), /, 3 avisos$/, 'o resumo conta os avisos');
  await p.getByRole('button', { name: /^Publicar/ }).click();
  await p.locator('.pub-estado', { hasText: 'Publicada às' }).waitFor();
  await p.getByRole('complementary', { name: 'Recado do dia' }).getByText('Reunião geral às 15h, na sala 3').waitFor();
  assert.match(await p.getByRole('list', { name: 'Avisos para Rui Teixeira' }).innerText(), /Redator vem acompanhar[\s\S]*Chega às 21h/);
  await capturar(p, '12-publicada-com-avisos', { fullPage: true });

  // na Pauta (a Lia): os avisos no balão do Rui, o recado no "sem editor"
  const lia = await abrir(navegador, url, LIA, `#/pauta/dia/${amanha}`);
  await lia.p.locator(DIA_ABERTO).waitFor();
  // (#162: os avisos no ⚑ da coluna, com o balão; o recado do dia no alto)
  const doRui = lia.p.getByRole('button', { name: '2 avisos para Rui Teixeira' });
  // a rolagem até ele termina antes do clique: rolar fecha o balão
  await doRui.scrollIntoViewIfNeeded();
  await lia.p.waitForTimeout(200);
  await doRui.click();
  const balao = lia.p.locator('.pauta-aviso-balao');
  await balao.waitFor();
  assert.deepEqual(await balao.locator('.pauta-aviso-texto').allInnerTexts(), ['Redator vem acompanhar', 'Chega às 21h']);
  assert.deepEqual(await lia.p.locator('.pauta-recado p').allInnerTexts(), ['Reunião geral às 15h, na sala 3']);
  assert.equal(await lia.p.locator(`${DIA_ABERTO} .pauta-item`, { hasText: 'Chega às 21h' }).count(), 0, 'o aviso não é item da pauta');
  await capturar(lia.p, '13-pauta-com-avisos-e-recado', { fullPage: true });

  // desfeita a publicação, a Pauta volta a ser só a do Teable (as ausências, a seguir, começam do rascunho)
  await p.getByRole('button', { name: 'Desfazer a publicação' }).click();
  await p.locator('.estado-palavra', { hasText: 'Rascunho' }).waitFor();
  await lia.p.reload();
  await lia.p.locator(DIA_ABERTO).waitFor();
  assert.equal(await lia.p.locator('.pauta-aviso-botao, .pauta-recado').count(), 0, 'sem a publicação, sem os avisos do PROMeiro');
  assert.deepEqual(erros, [], 'avisos: erros na página');
  assert.deepEqual(lia.erros, [], 'pauta com avisos: erros na página');
  await lia.ctx.close();
  await ctx.close();
  console.log('ok: os avisos por posição e o recado do dia, gravados, conferidos, publicados e na Pauta');
}

/* ---------- ausências com período (#128) ---------- */
const curto = (iso) => `${semanaDe(iso)} ${diaMes(iso)}`;
async function ausencias(navegador, url, api) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${amanha}`);
  await p.locator('.montar-celula').first().waitFor();
  const painel = p.locator('.aus-painel');
  await painel.locator('.coluna-rotulo', { hasText: /^Ausentes\s*0$/ }).waitFor();
  const dialogo = p.getByRole('dialog', { name: 'Marcar ausência' });
  const marcarComo = async (editor, tipo) => {
    await painel.getByRole('button', { name: 'Marcar ausência' }).click();
    await dialogo.waitFor();
    await dialogo.getByRole('combobox', { name: 'Quem' }).fill(editor);
    // o Tab sai do campo e fecha a lista, que abre por cima do Tipo
    await dialogo.getByRole('combobox', { name: 'Quem' }).press('Tab');
    await escolherNoBalao(dialogo.locator('.aus-tipos'), { label: tipo });
  };

  // o nome de ninguém não marca: a lista mostra os editores para escolher; o primeiro nome que só um tem é dele
  await marcarComo('Fulano', 'Folga');
  const marcar = dialogo.getByRole('button', { name: 'Marcar folga' });
  assert.equal(await marcar.isDisabled(), true, 'o nome de ninguém não marca');
  // embaixo do campo, o que fazer; e o Enter não larga o foco no corpo da página
  await dialogo.getByText('Ninguém com esse nome: escolha um da lista.').waitFor();
  await dialogo.getByRole('combobox', { name: 'Quem' }).press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Quem', 'o foco fica no campo');
  await dialogo.getByRole('combobox', { name: 'Quem' }).click();
  await dialogo.getByRole('option', { name: 'Elis Furtado' }).waitFor();
  await capturar(p, '128-ausencia-quem');
  // com a pessoa na lista (o sobrenome), a frase não diz que não há ninguém
  await dialogo.getByRole('combobox', { name: 'Quem' }).fill('Teixeira');
  await dialogo.getByRole('combobox', { name: 'Quem' }).press('Tab');
  await dialogo.getByText('Escolha o nome na lista.').waitFor();
  // a frase de antes sai pela vaga
  await dialogo.getByText(/Ninguém com esse nome/).waitFor({ state: 'detached' });
  assert.equal(await marcar.isDisabled(), true);
  await dialogo.getByRole('combobox', { name: 'Quem' }).fill('elis');
  await dialogo.getByText(`Elis está na escala em ${curto(amanha)} (tarde)`).waitFor();
  assert.equal(await marcar.isDisabled(), false);
  await dialogo.getByRole('combobox', { name: 'Quem' }).press('Tab');
  assert.equal(await dialogo.getByRole('combobox', { name: 'Quem' }).inputValue(), 'Elis Furtado', 'ao sair do campo, o nome inteiro');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await dialogo.waitFor({ state: 'detached' });

  // as férias da Elis: o diálogo diz quantos dias e onde ela está na escala, antes de marcar
  await marcarComo('Elis Furtado', 'Férias');
  await dialogo.getByLabel('De').fill(amanha);
  await dialogo.getByLabel('Até (o último dia ausente)').fill(mais(amanha, 3));
  await dialogo.getByLabel('Observação').fill('volta depois');
  await dialogo.getByText(`Cobre 4 dias, de ${curto(amanha)} a ${curto(mais(amanha, 3))}`).waitFor();
  await dialogo.getByText(`Elis está na escala em ${curto(amanha)} (tarde): lá a posição vira vaga.`).waitFor();
  await capturar(p, '08-ausencia-marcar');
  await dialogo.getByRole('button', { name: 'Marcar férias' }).click();
  await dialogo.waitFor({ state: 'detached' });
  // marcada: a posição da Elis vira vaga, com as demandas; ela aparece em "Ausentes", com o motivo
  await painel.locator('.coluna-pessoa[data-pessoa="Elis Furtado"]').locator('.aus-motivo[data-dica="volta depois"]', { hasText: `férias até ${diaMes(mais(amanha, 3))}` }).waitFor();
  await painel.getByText(`A posição ficou vaga em ${curto(amanha)} (tarde).`).waitFor();
  const tarde = turno(p, 'Tarde').locator('.montar-celula').first();
  await p.waitForFunction(() => [...document.querySelectorAll('.montar-turno')].find((t) => t.querySelector('h2')?.textContent === 'Tarde')?.querySelector('[data-campo="editor"]')?.value === '');
  assert.ok((await tarde.locator('[data-campo="demanda"]').evaluateAll(valores)).some((v) => /Mundo Animal/.test(v)), 'a vaga fica com as demandas');

  // publicado o dia, a folga do Rui não mexe sozinha: o painel oferece tirar
  const r = await fetch(`${api}/montar-pauta/publicar?dia=${amanha}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': BIA } });
  assert.equal(r.status, 200, 'publicou');
  await p.reload();
  await p.locator('.montar-celula').first().waitFor();
  await marcarComo('Rui Teixeira', 'Folga');
  await dialogo.getByLabel('Observação').fill('comp');
  await dialogo.getByText(`${curto(amanha)} já foi publicado com Rui: depois de marcar, dá para tirar de lá.`).waitFor();
  await dialogo.getByRole('button', { name: 'Marcar folga' }).click();
  await dialogo.waitFor({ state: 'detached' });
  const oferta = painel.locator('.aus-oferta', { hasText: 'Rui Teixeira' });
  await oferta.getByText(`está na pauta publicada de ${curto(amanha)} (madrugada)`).waitFor();
  assert.equal(await editorDe(turno(p, 'Madrugada').locator('.montar-celula').first()), 'Rui Teixeira', 'o publicado não muda sozinho');
  assert.equal(await p.locator(DIA_NO_SELETOR).getAttribute('data-estado'), 'publicado');
  await oferta.getByRole('button', { name: `Tirar Rui de ${curto(amanha)}` }).click();
  // tirado: a posição vaga, as demandas para distribuir, o dia alterado
  const distribuir = p.getByRole('region', { name: 'Para distribuir' });
  await distribuir.locator('.coluna-claquete').first().waitFor();
  // a info da claquete (OBS: …) sai com a posição: não vira item da lista (#199)
  assert.deepEqual(await distribuir.locator('.coluna-claquete:not(.saindo .coluna-claquete) .mono').allInnerTexts(), [`Noite de Gala ${diaMes(amanha)} (DP)`]);
  assert.match(await distribuir.locator('.coluna-claquete').first().innerText(), /era de Rui/);
  await esperarOEstado(p, 'alterado');
  assert.equal(await editorDe(turno(p, 'Madrugada').locator('.montar-celula').first()), '', 'a posição do Rui ficou vaga');
  assert.equal(await painel.locator('.aus-oferta').count(), 0, 'a oferta sai');
  await semRolagemDeLado(p, 'ausências');
  await capturar(p, '09-ausencia-tirada-do-publicado', { fullPage: true });

  // na Pauta: todos veem os Ausentes (#378: a última linha da Edição no dia aberto); o motivo, só os
  // administradores
  const lia = await abrir(navegador, url, LIA, `#/pauta/dia/${amanha}`);
  const fora = lia.p.locator(`${DIA_ABERTO} .pauta-ausentes`);
  await fora.waitFor();
  assert.equal((await fora.locator('b').first().textContent()).trim(), 'Ausentes');
  assert.deepEqual((await fora.locator('.cu-nome').allTextContents()).sort(), ['Elis', 'Rui']);
  assert.doesNotMatch(await fora.innerText(), /férias|folga|volta depois|comp/, 'a Lia não vê o motivo');
  await capturar(lia.p, '10-pauta-fora');
  const doChefe = await (await fetch(`${api}/pauta/dia?dia=${amanha}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
  assert.deepEqual(doChefe.fora.map((f) => f.motivo), [`férias até ${diaMes(mais(amanha, 3))}`, 'folga'], 'a administradora vê o motivo');

  // o freela (na escala, sem cadastro) também pode faltar; e o primeiro nome que dois têm pede a escolha
  const vaga = turno(p, 'Madrugada').locator('.montar-celula').first().locator('input[data-campo="editor"]');
  await vaga.fill('Rui Alves');
  await vaga.press('Tab');
  await painel.getByRole('button', { name: 'Marcar ausência' }).click();
  await dialogo.waitFor();
  const quem = dialogo.getByRole('combobox', { name: 'Quem' });
  await quem.fill('Rui');
  await quem.press('Tab');
  await dialogo.getByText('Há mais de uma pessoa com esse nome: escolha na lista.').waitFor();
  await quem.fill('Alves');
  await dialogo.getByRole('option', { name: 'Rui Alves' }).click();
  assert.equal(await quem.inputValue(), 'Rui Alves');
  assert.equal(await dialogo.getByRole('button', { name: 'Marcar folga' }).isDisabled(), false, 'o freela marca');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await dialogo.waitFor({ state: 'detached' });

  assert.equal(escritasNoTeable.length, 0, 'nada foi escrito nos cadastros');
  assert.deepEqual(erros, [], 'ausências: erros na página');
  assert.deepEqual(lia.erros, [], 'pauta com fora: erros na página');
  await lia.ctx.close();
  await ctx.close();
  console.log('ok: marcar a ausência, a vaga nos rascunhos, tirar do dia publicado e o "fora" na Pauta');
}

/* ---------- a coluna lateral e o arrastar (#126) ---------- */
const depois = mais(amanha, 1);
/** As posições da grade, como estão na tela: o id, o editor, o horário e as demandas preenchidas. */
const aGrade = (p) =>
  p.evaluate(() => {
    const editorDaCelula = (c) => c.querySelector('input[data-campo="editor"]')?.value ?? c.querySelector('.montar-quem .cu-pessoa')?.getAttribute('data-dica') ?? c.querySelector('.montar-quem .cu-pessoa')?.getAttribute('title');
    return (
    [...document.querySelectorAll('.montar-turno')].flatMap((t) =>
      [...t.querySelectorAll('.montar-celula')].map((c) => ({
        turno: t.querySelector('h2')?.textContent ?? '',
        id: c.getAttribute('data-posicao-id'),
        editor: editorDaCelula(c),
        horario: c.querySelector('[data-campo="horario"]').value,
        demandas: [...c.querySelectorAll('[data-campo="demanda"]')].map((i) => ('value' in i ? i.value : i.textContent.trim())).filter(Boolean),
      })),
    ));
  });
/** Espera a condição valer (até 5 s), repetindo; a última falha é a que conta. */
async function ate(f) {
  for (let i = 0; ; i++) {
    try {
      return await f();
    } catch (e) {
      if (i >= 50) throw e;
      await new Promise((ok) => setTimeout(ok, 100));
    }
  }
}
const centro = async (l) => {
  const c = await l.boundingBox();
  assert.ok(c, 'o item está na tela');
  return { x: c.x + c.width / 2, y: c.y + Math.min(c.height / 2, 14) };
};
/** Arrasta com o mouse, pela alça do item, até o lugar. */
async function arrastarComOMouse(p, item, lugar) {
  await lugar.scrollIntoViewIfNeeded();
  // o item pode estar mais embaixo na coluna, que rola sozinha (a lista das Produções vem em cima, #199)
  await item.scrollIntoViewIfNeeded();
  let a = await centro(item.locator('.arrasto-alca').first());
  let b = await centro(lugar);
  // os dois longe da borda (a barra do topo, #209, deixou a página mais alta): a borda rola a página no meio do arrasto
  const alto = await p.evaluate(() => innerHeight);
  if (Math.min(a.y, b.y) < 100 || Math.max(a.y, b.y) > alto - 100) {
    await p.evaluate((d) => scrollBy(0, d), Math.round((a.y + b.y) / 2 - alto / 2));
    a = await centro(item.locator('.arrasto-alca').first());
    b = await centro(lugar);
  }
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(a.x + 12, a.y + 8, { steps: 3 });
  await p.mouse.move(b.x, b.y, { steps: 12 });
  await p.mouse.up();
}
/** Arrasta com o dedo (toque de verdade, pelo protocolo do Chromium), pela alça do item, até o lugar. */
async function arrastarComODedo(p, item, lugar) {
  const cdp = await p.context().newCDPSession(p);
  const a = await centro(item.locator('.arrasto-alca').first());
  const b = await centro(lugar);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 12, y: a.y + ((b.y - a.y) * i) / 12 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
// quem é escalado fecha a vaga (#261): os que estão saindo ficam de fora
const nomes = (caixa) => caixa.locator('.coluna-pessoa:not(.saindo .coluna-pessoa)').evaluateAll((els) => els.map((e) => e.getAttribute('data-pessoa')));
const daLista = (p) => p.getByRole('region', { name: 'Para distribuir' }).locator('.coluna-claquete:not(.saindo .coluna-claquete) .mono').allInnerTexts();

async function colunaEArrastar(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${depois}`);
  const coluna = p.getByRole('complementary', { name: 'O que falta pôr no dia' });
  const semEscala = coluna.getByRole('region', { name: 'Sem escala' });
  const distribuir = coluna.getByRole('region', { name: 'Para distribuir' });
  await semEscala.locator('.coluna-pessoa').first().waitFor();
  // o dia vazio: sem escala, os cadastrados (a Elis, de férias, está em "Ausentes", com o motivo)
  assert.deepEqual(await nomes(semEscala), ['Bia Campos', 'Gil Moura', 'Rui Teixeira']);
  await coluna.getByRole('region', { name: 'Ausentes', exact: true }).locator('.coluna-pessoa[data-pessoa="Elis Furtado"]').getByText(/^férias até/).waitFor();

  // o Rui, arrastado com o mouse para a Madrugada: uma posição nova, com o horário do turno
  await arrastarComOMouse(p, semEscala.locator('.coluna-pessoa[data-pessoa="Rui Teixeira"]'), turno(p, 'Madrugada').locator('h2'));
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.turno, x.editor, x.horario]), [['Madrugada', 'Rui Teixeira', '22h às 6h']]));
  assert.deepEqual(await nomes(semEscala), ['Bia Campos', 'Gil Moura'], 'escalado, o Rui sai de "Sem escala"');
  // o Gil, pelo "Escalar na…", numa posição nova da Tarde
  await escolherNoBalao(semEscala.getByLabel('Escalar Gil Moura na…'), 'turno:tarde');
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.editor), ['Rui Teixeira', 'Gil Moura']));

  // "Para distribuir": três claquetes escolhidas das Produções pelo "+" (#199: nada se escreve ali)
  assert.equal(await distribuir.locator('textarea').count(), 0, 'sem campo para escrever ou colar');
  const dasProducoes = coluna.getByRole('region', { name: 'Em produção' });
  const lupaDoDia = p.getByRole('searchbox', { name: 'Buscar no dia' });
  for (const c of [`Noite de Gala ${diaMes(depois)} (DP)`, `Mundo Animal ${diaMes(depois)} (P)`, `Terra Viva ${diaMes(depois)} (A)`]) {
    await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    if (!(await lupaDoDia.isVisible())) await p.keyboard.press('/');
    await lupaDoDia.fill(c.replace(/ \(.*$/, '').toLowerCase());
    await dasProducoes.getByRole('button', { name: `Pôr ${c} em Para distribuir` }).click();
  }
  await lupaDoDia.press('Escape');
  await ate(async () => assert.deepEqual(await daLista(p), [`Noite de Gala ${diaMes(depois)} (DP)`, `Mundo Animal ${diaMes(depois)} (P)`, `Terra Viva ${diaMes(depois)} (A)`]));
  const [rui, gil] = (await aGrade(p)).map((x) => x.id);
  const celula = (id) => p.locator(`.montar-celula[data-posicao-id="${id}"]`);
  // a primeira, arrastada para o Rui
  await arrastarComOMouse(p, distribuir.locator('.coluna-claquete').first(), celula(rui));
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[`Noite de Gala ${diaMes(depois)} (DP)`], []]));
  assert.deepEqual(await daLista(p), [`Mundo Animal ${diaMes(depois)} (P)`, `Terra Viva ${diaMes(depois)} (A)`]);
  // a demanda, arrastada do Rui para o Gil
  await arrastarComOMouse(p, celula(rui).locator('.montar-demanda.arrastavel').first(), celula(gil));
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[], [`Noite de Gala ${diaMes(depois)} (DP)`]]));
  // o ⇄ (#163): também na claquete já atribuída, no computador; discreto (sem borda, sem fundo), no meio da
  // claquete, com 26 × 28 no mouse (o protótipo aprovado) e 38 × 40 no dedo; o mesmo desenho da lista "Para distribuir"; nada de faixa na borda
  const gala = `Noite de Gala ${diaMes(depois)} (DP)`;
  const trocar = p.getByLabel(`Mover ${gala} para…`);
  const naLista = distribuir.getByLabel(`Mover Terra Viva ${diaMes(depois)} (A) para…`);
  await trocar.waitFor();
  // a claquete e as posições deslizam para o lugar novo (#261): mede depois que param
  await p.waitForFunction(() => !document.querySelector('.montar-grade .deslizando'));
  const estilo = (el) => el.evaluate((x) => { const c = getComputedStyle(x); const r = x.getBoundingClientRect(); const li = x.closest('li').getBoundingClientRect(); return { largura: r.width, altura: r.height, meio: Math.abs(r.top + r.height / 2 - (li.top + li.height / 2)) < 1.5, borda: c.borderTopWidth, fundo: c.backgroundColor, cor: c.color, texto: x.textContent.trim(), unha: parseFloat(getComputedStyle(x.closest('li')).borderLeftWidth) > 1 }; });
  const daGrade = await estilo(trocar);
  assert.deepEqual(daGrade, { largura: 26, altura: 28, meio: true, borda: '0px', fundo: 'rgba(0, 0, 0, 0)', cor: daGrade.cor, texto: '', unha: false });
  assert.deepEqual(await estilo(naLista), { ...daGrade, largura: 44, altura: 44 }, 'o mesmo "Mover para…" na lista "Para distribuir", com 44 px');
  await p.mouse.move(2, 2);
  // o ícone desenhado (#625), inteiro em repouso (sem opacidade), e mais escuro com o mouse
  assert.equal(await trocar.locator('svg').count(), 1, 'o ícone de mover, sem glifo');
  assert.equal(await trocar.evaluate((x) => getComputedStyle(x.closest('.coluna-destino')).opacity), '1');
  await celula(gil).locator('.montar-demanda.arrastavel').first().hover();
  await trocar.hover();
  await ate(async () => assert.notEqual(await trocar.evaluate((x) => getComputedStyle(x).color), daGrade.cor, 'escurece com o mouse'));
  await capturar(p, '14a-mover-computador');
  // movida pelo ⇄ do Gil para o Rui: a caixinha diz para onde foi; Desfazer a põe de volta no Gil
  await escolherNoBalao(trocar, `posicao:${rui}`);
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[gala], []]));
  const movida = p.locator('.desfazer', { hasText: 'foi para' });
  assert.equal(await movida.innerText().then((t) => t.split('\n')[0]), `${gala} foi para Rui Teixeira`);
  await capturar(p, '14b-mover-caixinha');
  await movida.getByRole('button', { name: 'Desfazer' }).click();
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[], [gala]]));
  await movida.waitFor({ state: 'detached', timeout: 2000 });
  await esperarGuardar(p);
  await semRolagemDeLado(p, 'coluna');
  await capturar(p, '14-coluna-computador');
  // recarregada, tudo volta como foi gravado
  await p.reload();
  await semEscala.locator('.coluna-pessoa').first().waitFor();
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.editor, x.demandas]), [['Rui Teixeira', []], ['Gil Moura', [`Noite de Gala ${diaMes(depois)} (DP)`]]]));
  assert.deepEqual(await daLista(p), [`Mundo Animal ${diaMes(depois)} (P)`, `Terra Viva ${diaMes(depois)} (A)`]);
  assert.deepEqual(erros, [], 'coluna no computador: erros na página');
  await ctx.close();

  // no tablet, com o dedo: a claquete vai para o Rui, pela alça
  const tablet = await abrir(navegador, url, BIA, `#/pauta/montar/${depois}`, { viewport: { width: 834, height: 1194 }, hasTouch: true });
  const tColuna = tablet.p.getByRole('region', { name: 'Para distribuir' });
  await tColuna.locator('.coluna-claquete').first().waitFor();
  // no tablet a coluna fica em cima da grade, e o "Ausentes" e o "Sem escala" chegam depois do dia, empurrando a grade
  // para baixo: o dedo só arrasta com os dois na tela, senão a soltura cai fora da célula do Rui
  await tablet.p.getByRole('region', { name: 'Ausentes', exact: true }).waitFor();
  await tablet.p.getByRole('region', { name: 'Sem escala' }).locator('.coluna-pessoa').first().waitFor();
  // com a célula do Rui abaixo da janela, a rolagem do arrasto a tiraria de baixo do dedo: a claquete e ela ficam à vista antes
  await tablet.p.evaluate(() => scrollTo(0, 300));
  // a tela mostra o levar antes de o servidor gravar: fechar o tablet antes da resposta pode cortar o pedido
  const levado = tablet.p.waitForResponse((r) => new URL(r.url()).pathname === '/api/montar-pauta/levar' && r.request().method() === 'POST');
  levado.catch(() => {});
  await arrastarComODedo(tablet.p, tColuna.locator('.coluna-claquete', { hasText: 'Mundo Animal' }), tablet.p.locator(`.montar-celula[data-posicao-id="${rui}"]`));
  await ate(async () => assert.deepEqual((await aGrade(tablet.p)).map((x) => x.demandas), [[`Mundo Animal ${diaMes(depois)} (P)`], [`Noite de Gala ${diaMes(depois)} (DP)`]]));
  assert.deepEqual(await daLista(tablet.p), [`Terra Viva ${diaMes(depois)} (A)`]);
  const noDedo = await tablet.p.locator('.montar-mover .escolha-no-balao').first().boundingBox();
  assert.deepEqual([Math.round(noDedo.width), Math.round(noDedo.height)], [38, 40], 'com o dedo, o "Mover para…" da posição cresce');
  await semRolagemDeLado(tablet.p, 'coluna no tablet');
  await capturar(tablet.p, '15-coluna-tablet');
  assert.deepEqual(tablet.erros, [], 'coluna no tablet: erros na página');
  assert.equal((await levado).status(), 200, 'no tablet, o servidor gravou o levar');
  await tablet.ctx.close();

  // no celular (escuro): a coluna embaixo; "Escalar na…", "Mover para…" e o ⇄ da demanda
  const cel = await abrir(navegador, url, BIA, `#/pauta/montar/${depois}`, { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
  const c = cel.p;
  const cSem = c.getByRole('region', { name: 'Sem escala' });
  await cSem.locator('.coluna-pessoa').first().waitFor();
  const embaixo = await c.evaluate(() => document.querySelector('.montar-coluna').getBoundingClientRect().top > document.querySelector('.montar-grade').getBoundingClientRect().bottom - 1);
  assert.ok(embaixo, 'no celular, a coluna fica embaixo da grade');
  await escolherNoBalao(cSem.getByLabel('Escalar Bia Campos na…'), 'turno:noite');
  await ate(async () => assert.deepEqual((await aGrade(c)).map((x) => [x.turno, x.editor]), [['Madrugada', 'Rui Teixeira'], ['Tarde', 'Gil Moura'], ['Noite', 'Bia Campos']]));
  // a Bia fecha a vaga (#261) e o número vai a zero
  await cSem.locator('.coluna-rotulo', { hasText: /^Sem escala\s*0$/ }).waitFor();
  await cSem.locator('.coluna-pessoa').first().waitFor({ state: 'detached' });
  assert.equal(await cSem.locator('.coluna-pessoa').count(), 0);
  const bia = (await aGrade(c))[2].id;
  await escolherNoBalao(c.getByLabel(`Mover Terra Viva ${diaMes(depois)} (A) para…`), `posicao:${rui}`);
  await ate(async () => assert.deepEqual((await aGrade(c)).find((x) => x.id === rui).demandas, [`Mundo Animal ${diaMes(depois)} (P)`, `Terra Viva ${diaMes(depois)} (A)`]));
  await escolherNoBalao(c.getByLabel(`Mover Noite de Gala ${diaMes(depois)} (DP) para…`), `posicao:${bia}`);
  await ate(async () => assert.deepEqual((await aGrade(c)).map((x) => x.demandas.length), [2, 0, 1]));
  await c.getByRole('region', { name: 'Para distribuir' }).locator('.coluna-rotulo', { hasText: /^Para distribuir\s*0$/ }).waitFor();
  await semRolagemDeLado(c, 'coluna no celular');
  await capturar(c, '16-coluna-celular', { fullPage: true });
  assert.deepEqual(cel.erros, [], 'coluna no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: a coluna lateral (para distribuir, sem escala, ausentes), o arrastar no mouse e no dedo, e o "Escalar na…" e o "Mover para…" no celular');
}

/* ---------- só muda de lugar a claquete que a pessoa levou ---------- */
/** Com o dedo e com o mouse: perto da borda, mexer 3 px na alça e soltar não rola a página nem muda a pauta; o que a tela
    põe embaixo do ponteiro também não. Levada de verdade (um editor longe, com a página rolando, e a ordem entre
    vizinhas), a claquete muda. */
async function soQuemLevaMuda(navegador, url, api) {
  const dia = mais(segunda, 66);
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const textos = ['Noite de Gala', 'Mundo Animal', 'Terra Viva'].map((t, i) => `${t} ${diaMes(dia)} (${['DP', 'P', 'A'][i]})`);
  const posicao = (id, turno, editor, demandas = []) => ({ id, turno, editor, ilha: '', horario: '', demandas });
  const posicoes = [
    posicao('lev-rui', 'madrugada', 'Rui Teixeira', textos.map((texto, i) => ({ id: `lev-d${i}`, texto }))),
    posicao('lev-gil', 'manha', 'Gil Moura'),
    ...['manha', 'tarde', 'tarde', 'tarde', 'noite', 'noite'].map((t, i) => posicao(`lev-v${i}`, t, '')),
    posicao('lev-bia', 'noite', 'Bia Campos'),
  ];
  const gravarNoServidor = async (posicoes) => {
    const r = await fetch(`${api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: h, body: JSON.stringify({ recado: '', posicoes }) });
    assert.equal(r.status, 200, await r.text());
  };
  const comoNoComeco = () => gravarNoServidor(posicoes);
  const falhas = [];
  let casos = 0;
  for (const [tela, tipo, opcoes] of [
    ['1440', 'mouse', { viewport: { width: 1440, height: 700 } }],
    ['834', 'dedo', { viewport: { width: 834, height: 1112 }, hasTouch: true, isMobile: true }],
    ['390', 'dedo', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ]) {
    await comoNoComeco();
    const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${dia}`, opcoes);
    const demanda = (texto) => p.locator('.montar-demanda.arrastavel', { hasText: texto }).first();
    const recarregar = async () => {
      await comoNoComeco();
      await p.reload();
      await demanda('Mundo Animal').waitFor();
      // folga em volta, para a alça chegar às duas bordas
      await p.addStyleTag({ content: 'body { padding-block: 1300px !important; }' });
      await p.waitForTimeout(500);
    };
    await recarregar();
    const gravou = [];
    p.on('request', (r) => r.method() !== 'GET' && /montar-pauta/.test(r.url()) && gravou.push(new URL(r.url()).pathname.split('/').pop()));
    const grade = async () => JSON.stringify((await aGrade(p)).map((x) => [x.id, x.demandas]));
    const cdp = await ctx.newCDPSession(p);
    let onde = { x: 0, y: 0 };
    const mandar = (acao) =>
      tipo === 'dedo'
        ? cdp.send('Input.dispatchTouchEvent', { type: { desce: 'touchStart', anda: 'touchMove', sobe: 'touchEnd' }[acao], touchPoints: acao === 'sobe' ? [] : [onde] })
        : cdp.send('Input.dispatchMouseEvent', { type: { desce: 'mousePressed', anda: 'mouseMoved', sobe: 'mouseReleased' }[acao], ...onde, button: 'left', buttons: acao === 'sobe' ? 0 : 1, clickCount: 1 });
    const andar = async (x, y, passos) => {
      const de = onde;
      for (let i = 1; i <= passos; i++) {
        onde = { x: de.x + ((x - de.x) * i) / passos, y: de.y + ((y - de.y) * i) / passos };
        await mandar('anda');
        await p.waitForTimeout(16);
      }
    };
    /** Põe a alça da claquete a tantos px do topo da janela e desce o ponteiro nela. */
    const pegar = async (texto, y) => {
      const alca = demanda(texto).locator('.arrasto-alca').first();
      const a = await centro(alca);
      await p.evaluate((d) => scrollBy({ top: d, behavior: 'instant' }), a.y - y);
      await p.waitForTimeout(250);
      onde = await centro(alca);
      assert.ok(await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.arrasto-alca'), onde), `${tela}: a alça à vista a ${y} px do topo`);
      await mandar('desce');
      await p.waitForTimeout(50);
      return onde;
    };
    const naoMudou = async (caso, antes) => {
      casos++;
      await p.waitForTimeout(500);
      const depois = await grade();
      if (depois === antes && !gravou.length) return;
      falhas.push(`${tela} ${tipo}: ${caso}: ${antes} → ${depois} ${gravou}`);
      await recarregar();
    };
    const alto = opcoes.viewport.height;
    for (const [borda, y] of [['cima', 62], ['baixo', alto - 40]])
      for (const ms of [80, 150, 250, 700]) {
        const antes = await grade();
        gravou.length = 0;
        const a = await pegar('Mundo Animal', y);
        const parada = await p.evaluate(() => scrollY);
        await andar(a.x + 3, a.y, 1);
        await p.waitForTimeout(ms);
        const rolou = (await p.evaluate(() => scrollY)) - parada;
        await mandar('sobe');
        if (rolou) falhas.push(`${tela} ${tipo}: parada ${ms} ms perto da borda de ${borda}, a página rolou ${rolou} px`);
        await naoMudou(`mexeu 3 px e soltou em ${ms} ms, borda de ${borda}`, antes);
      }
    // o escorregão na direção da borda, sem chegar nela
    for (const [borda, sinal] of [['cima', -1], ['baixo', 1]])
      for (const [folga, andou] of [[22, 12], [30, 16]])
        for (const ms of [150, 500]) {
          const antes = await grade();
          gravou.length = 0;
          const a = await pegar('Mundo Animal', borda === 'cima' ? folga : alto - folga);
          const parada = await p.evaluate(() => scrollY);
          await andar(a.x + 3, a.y + sinal * andou, 4);
          await p.waitForTimeout(ms);
          const rolou = (await p.evaluate(() => scrollY)) - parada;
          await mandar('sobe');
          if (rolou) falhas.push(`${tela} ${tipo}: escorregou ${andou} px a ${folga} da borda de ${borda}, a página rolou ${rolou} px`);
          await naoMudou(`escorregou ${andou} px a ${folga} da borda de ${borda} e soltou em ${ms} ms`, antes);
        }
    {
      // a tela anda sozinha embaixo do ponteiro
      const antes = await grade();
      gravou.length = 0;
      const a = await pegar('Mundo Animal', Math.round(alto / 2));
      await andar(a.x + 14, a.y, 3);
      await p.evaluate(() => Object.assign(document.querySelector('.montar-grade').style, { position: 'relative', top: '-60px' }));
      await p.waitForTimeout(200);
      await mandar('sobe');
      await p.evaluate(() => document.querySelector('.montar-grade').removeAttribute('style'));
      await naoMudou('a tela andou embaixo do ponteiro', antes);
    }
    // o lugar escolhido some com a claquete no ar: outra pessoa tira a posição, ou a claquete de baixo
    const semOGil = posicoes.filter((x) => x.id !== 'lev-gil');
    const semANoite = posicoes.map((x) => (x.id === 'lev-rui' ? { ...x, demandas: x.demandas.slice(1) } : x));
    for (const [oQue, solta, sem] of [['a posição', 'posicao:lev-gil', semOGil], ['a claquete-alvo', 'demanda:lev-rui:lev-d0', semANoite]]) {
      await recarregar();
      const alvo = p.locator(`[data-solta="${solta}"]`);
      await pegar(solta.startsWith('posicao') ? 'Mundo Animal' : 'Terra Viva', Math.round(alto / 2));
      const c = await centro(alvo);
      await andar(c.x, c.y, 10);
      const aceso = await alvo.evaluate((el) => el.className);
      gravou.length = 0;
      await gravarNoServidor(sem);
      await p.evaluate(() => dispatchEvent(new Event('focus')));
      await alvo.waitFor({ state: 'detached', timeout: 15000 });
      await p.waitForTimeout(500);
      const antes = await grade();
      assert.equal(await p.locator('.arrasto-fantasma').count(), 1, `${tela}: a claquete segue no ar (${aceso})`);
      await mandar('sobe');
      await naoMudou(`${oQue} em que ela estava saiu da tela`, antes);
    }
    // a ordem entre as vizinhas: a terceira em cima da primeira
    await recarregar();
    gravou.length = 0;
    await pegar('Terra Viva', Math.round(alto / 2));
    const primeira = await centro(demanda('Noite de Gala'));
    await andar(onde.x, primeira.y, 8);
    await mandar('sobe');
    casos++;
    await p.waitForTimeout(700);
    const ordem = (await aGrade(p)).find((x) => x.id === 'lev-rui').demandas;
    if (ordem.join() !== [textos[2], textos[0], textos[1]].join()) falhas.push(`${tela} ${tipo}: a terceira não foi para antes da primeira: ${ordem}`);
    // do Rui, na Madrugada, para a Bia, no fim da Noite: levada até o pé, a página rola até ela aparecer
    await recarregar();
    const bia = p.locator('.montar-celula[data-posicao-id="lev-bia"]');
    await pegar('Mundo Animal', 200);
    const longe = (await centro(bia)).y;
    const comecou = Date.now();
    await andar(onde.x, alto - 20, 10);
    await p.waitForFunction((y) => { const r = document.querySelector('.montar-celula[data-posicao-id="lev-bia"]').getBoundingClientRect(); return r.top + r.height / 2 < y; }, alto - 90, { timeout: 8000, polling: 'raf' }).catch(() => falhas.push(`${tela} ${tipo}: levada até o pé, a página não rolou até a Bia`));
    await andar(onde.x, alto - 130, 5);
    const alvo = await centro(bia);
    await andar(alvo.x, alvo.y, 8);
    await mandar('sobe');
    casos++;
    await p.waitForTimeout(700);
    const daBia = (await aGrade(p)).find((x) => x.id === 'lev-bia').demandas;
    if (daBia.join() !== textos[1]) falhas.push(`${tela} ${tipo}: não chegou à Bia: ${daBia}`);
    console.log(`     ${tela} ${tipo}: a Bia a ${Math.round(longe - alto)} px do pé da janela, ${Date.now() - comecou} ms`);
    assert.deepEqual(erros, [], 'só quem leva muda: erros na página');
    await ctx.close();
  }
  console.log('    ', casos, 'casos;', falhas.length ? `falhas:\n${falhas.join('\n')}` : 'nenhuma falha');
  assert.deepEqual(falhas, []);
  console.log('ok: no Montar, com o dedo e o mouse, só muda de lugar a claquete que a pessoa levou');
}

/* ---------- Distribuir (#151) ---------- */
async function distribuirSozinho(navegador, url, api) {
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const gravar = async (posicoes) => assert.equal((await fetch(`${api}/montar-pauta?dia=${distDia}`, { method: 'PUT', headers: h, body: JSON.stringify({ posicoes }) })).status, 200);
  const posicao = (id, turno, editor, horario, demandas) => ({ id, turno, editor, ilha: '', horario, demandas: demandas.map((texto, i) => ({ id: `${id}-d${i}`, texto })) });
  // só uma vaga: ninguém para receber
  await gravar([posicao('dist-1', 'tarde', '', '14h às 23h', [])]);
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${distDia}`);
  const coluna = p.getByRole('region', { name: 'Para distribuir' });
  await p.locator('.montar-celula').first().waitFor();
  const mundo = `Mundo Animal ${diaMes(distDia)} (P)`;
  const terra = `Terra Viva ${diaMes(distDia)} (A)`;
  // as duas, escolhidas na lista das Produções pelo "+" (#199: nada se escreve em "Para distribuir")
  const dasProducoes = p.getByRole('region', { name: 'Em produção' });
  const lupaDoDia = p.getByRole('searchbox', { name: 'Buscar no dia' });
  for (const c of [mundo, terra]) {
    await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    if (!(await lupaDoDia.isVisible())) await p.keyboard.press('/');
    await lupaDoDia.fill(c.replace(/ \(.*$/, '').toLowerCase());
    await dasProducoes.getByRole('button', { name: `Pôr ${c} em Para distribuir` }).click();
  }
  await lupaDoDia.press('Escape');
  await ate(async () => assert.deepEqual(await daLista(p), [mundo, terra]));
  const botao = coluna.getByRole('button', { name: 'Distribuir', exact: true });
  assert.ok(await botao.isDisabled(), 'sem ninguém escalado, o Distribuir fica desligado');
  assert.match(await botao.getAttribute('data-dica'), /^Ninguém escalado no dia para receber/, 'e a dica diz o motivo');

  // escalados: o Rui com uma claquete, a Elis sem nada e o Gil com duas
  const gala = `Noite de Gala ${diaMes(distDia)} (DP)`;
  const coru = `Corujão ${diaMes(distDia)}`;
  const vale = `Vale a Pena Rever ${diaMes(distDia)} (AH)`;
  await gravar([posicao('dist-1', 'madrugada', 'Rui Teixeira', '22h às 6h', [gala]), posicao('dist-2', 'tarde', 'Elis Furtado', '14h às 23h', []), posicao('dist-3', 'tarde', 'Gil Moura', '14h às 23h', [coru, vale])]);
  await p.reload();
  await p.locator('.montar-celula').nth(2).waitFor();
  await ate(async () => assert.deepEqual(await daLista(p), [mundo, terra]));
  assert.ok(!(await botao.isDisabled()), 'com gente escalada, o Distribuir liga');
  await botao.click();
  // o Mundo Animal vai para o Gil (pegou a atração no Teable, dois dias antes); a Terra Viva, para a Elis (menos demandas)
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.editor, x.demandas]), [['Rui Teixeira', [gala]], ['Elis Furtado', [terra]], ['Gil Moura', [coru, vale, mundo]]]));
  assert.deepEqual(await daLista(p), [], 'a lista esvazia');
  const caixinha = p.locator('.desfazer', { hasText: 'distribuídas' });
  assert.match(await caixinha.innerText(), /2 claquetes distribuídas/);
  // o motivo na dica de cada demanda distribuída, no fundo tingido, sem faixa na borda
  const linha = (id) => p.locator(`.montar-celula[data-posicao-id="${id}"] .montar-demanda.distribuida`);
  assert.equal(await linha('dist-3').getAttribute('data-dica'), `Distribuída: pegou a atração em ${diaMes(mais(distDia, -2))}`);
  assert.equal(await linha('dist-2').getAttribute('data-dica'), 'Distribuída: menos claquetes');
  const borda = await linha('dist-3').evaluate((el) => getComputedStyle(el).borderLeftWidth);
  assert.ok(parseFloat(borda) <= 1, 'nada de faixa na borda esquerda');
  // arrastada para outro editor, a claquete deixa de mostrar o motivo (ele era de onde o Distribuir a pôs)
  await arrastarComOMouse(p, linha('dist-2'), p.locator('.montar-celula[data-posicao-id="dist-1"]'));
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[gala, terra], [], [coru, vale, mundo]]));
  assert.equal(await p.locator('.montar-demanda.distribuida').count(), 1);
  await linha('dist-3').hover();
  await esperarGuardar(p);
  await capturar(p, '22-distribuido');
  // recarregada, o rascunho ficou; nada foi publicado
  const lido = await (await fetch(`${api}/montar-pauta?dia=${distDia}`, { headers: h })).json();
  assert.equal(lido.estado, 'rascunho');
  assert.equal(lido.paraDistribuir.length, 0);

  // Desfazer: tudo volta para "Para distribuir", de uma vez
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => x.demandas), [[gala], [], [coru, vale]]));
  await ate(async () => assert.deepEqual(await daLista(p), [mundo, terra]));
  await caixinha.waitFor({ state: 'detached', timeout: 2000 });
  assert.equal(await p.locator('.montar-demanda.distribuida').count(), 0);
  await ate(async () => assert.equal((await (await fetch(`${api}/montar-pauta?dia=${distDia}`, { headers: h })).json()).paraDistribuir.length, 2));
  await capturar(p, '23-distribuir-desfeito');
  assert.equal(escritasNoTeable.length, 0, 'nada foi escrito no Teable');
  assert.deepEqual(erros, [], 'distribuir: erros na página');
  await ctx.close();
  console.log('ok: Distribuir (a continuidade pelo Teable, a carga, o motivo na dica) e Desfazer, que devolve tudo de uma vez');
}

/* ---------- colar da planilha (#130) ---------- */
const colarDia = mais(amanha, 6);
const dm = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
/** A grade como a planilha copia: as células por tab, as linhas por quebra de linha. */
const tsv = (linhas) => linhas.map((l) => l.join('\t')).join('\n');
function blocos(rotulo, bs) {
  const linhas = [];
  if (rotulo) linhas.push(['', `                          ${rotulo}`]);
  linhas.push(['', ...bs.flatMap((b) => [b.ilha, ''])]);
  linhas.push(['', ...bs.flatMap((b) => ['EDITOR: ', b.nome])]);
  linhas.push(['', ...bs.flatMap((b) => ['HORÁRIO: ', b.hora])]);
  const max = Math.max(0, ...bs.map((b) => b.demandas.length));
  for (let k = 0; k < max; k++) linhas.push(['', ...bs.flatMap((b) => [b.demandas[k] ?? '', ''])]);
  linhas.push(['']);
  return linhas;
}
const [dd, mm, aaaa] = [colarDia.slice(8), colarDia.slice(5, 7), colarDia.slice(0, 4)];
const ABA = tsv([
  ['L'],
  ['', 'DIA', `${dd}/${mm}/${aaaa}`, '', 'ESTEIRA DE PÓS PRODUÇÃO'],
  ...blocos('MADRUGADA', [
    { ilha: 'AVID 46', nome: 'RUI', hora: '22H AS 6H', demandas: [`Noite de Gala ${dm(colarDia)} dp`, 'TERRA VEM PRONTA DA PROMO,', 'SÓ FINALIZAR'] },
    { ilha: 'VDI 7', nome: 'GUGA', hora: '22 AS 6', demandas: ['COMUNICAÇÃO', 'VDI 7'] },
  ]),
  ...blocos('MANHÃ', [
    { ilha: '', nome: 'ELIZ', hora: '8H AS 17', demandas: [`Mundo Animal ${dm(colarDia)} (P)`] },
    { ilha: 'AVID 46', nome: 'BIA', hora: 'FOLGA COMP', demandas: [] },
  ]),
  ...blocos(null, [{ ilha: 'AVID 99', nome: 'TOMÁS NOVO', hora: '20H AS 02H', demandas: [`Corujão ${dm(colarDia)} a`] }]),
]);

async function colarDaPlanilha(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${colarDia}`);
  // o dia vazio (#129) oferece o colar: abre o mesmo diálogo do botão do alto
  await p.locator('.dia-vazio').getByRole('button', { name: /Colar da planilha/ }).click();
  const dlg = p.getByRole('dialog', { name: 'Colar da planilha' });
  await dlg.getByLabel('O que foi copiado da planilha').fill(ABA);
  const lido = dlg.getByRole('region', { name: 'O que o PROMeiro entendeu' });
  await lido.getByText(/^Entendi/).waitFor();
  assert.equal(
    (await lido.locator('.colar-resumo').innerText()).replace(/\s+/g, ' ').trim(),
    'Entendi 4 posições, 4 claquetes, 1 aviso e 1 ausência. 9 grafias vão para o padrão.',
    'o resumo antes de aplicar',
  );
  await lido.getByText('1 nome para confirmar', { exact: false }).waitFor();
  // as notas do que foi interpretado
  await lido.getByText('GUGA → Gil Moura').waitFor();
  await lido.getByText('“VDI 7” saiu: é uma ilha').waitFor();
  await lido.getByText('sem rótulo de turno, das 20h: lido como Noite').waitFor();
  await lido.getByText('“AVID 99” não está no cadastro das ilhas').waitFor();
  await lido.getByText('“TOMÁS NOVO” não está nos cadastros: nome novo').waitFor();
  await lido.getByText('Bia Campos · ausente (folga comp)').waitFor();
  await lido.getByText('⚑ TERRA VEM PRONTA DA PROMO, SÓ FINALIZAR').waitFor();
  // só entra o que casa com uma Produção (#199): a COMUNICAÇÃO (uma tarefa) vem riscada, e o resumo diz
  await lido.locator('.colar-de-fora-resumo', { hasText: '1 linha fica de fora' }).waitFor();
  assert.deepEqual(await lido.locator('.colar-de-fora').allInnerTexts(), ['COMUNICAÇÃO']);
  assert.equal(await lido.locator('.colar-de-fora').getAttribute('data-dica'), 'fica de fora: tarefa');
  // a pergunta: "ELIZ" é a Elis
  const pergunta = lido.getByRole('group', { name: 'Quem é “ELIZ”?' });
  await pergunta.getByRole('button', { name: 'Elis Furtado' }).click();
  assert.equal(await pergunta.getByRole('button', { name: 'Elis Furtado' }).getAttribute('aria-pressed'), 'true');
  await semRolagemDeLado(p, 'colar');
  await capturar(p, '17-colar-da-planilha');
  await dlg.getByRole('button', { name: /^Pôr em/ }).click();
  await dlg.waitFor({ state: 'detached' });
  await p.getByText('Colado da planilha: 4 posições, 3 claquetes (1 de fora) e 1 ausência marcada.').waitFor();

  const esperado = [
    ['Madrugada', 'Rui Teixeira', '22h às 6h', [`Noite de Gala ${dm(colarDia)} (DP)`]],
    ['Madrugada', 'Gil Moura', '22h às 6h', []],
    ['Manhã', 'Elis Furtado', '8h às 17h', [`Mundo Animal ${dm(colarDia)} (P)`]],
    ['Noite', 'TOMÁS NOVO', '20h às 2h', [`Corujão ${dm(colarDia)} (A)`]],
  ];
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.turno, x.editor, x.horario, x.demandas]), esperado));
  assert.deepEqual(await p.locator('.montar-celula [data-campo="ilha"]').evaluateAll((es) => es.map((e) => e.value)), ['AVID 46', 'VDI 7', '', '']);
  assert.deepEqual(await p.locator('.montar-celula [data-campo="aviso"]').evaluateAll((es) => es.map((e) => e.value)), ['TERRA VEM PRONTA DA PROMO, SÓ FINALIZAR']);
  // a folga da Bia, marcada: na caixa "Ausentes", e não em "Sem escala"
  const coluna = p.getByRole('complementary', { name: 'O que falta pôr no dia' });
  await coluna.getByRole('region', { name: 'Ausentes', exact: true }).locator('.coluna-pessoa[data-pessoa="Bia Campos"]').waitFor();
  await esperarGuardar(p);
  await capturar(p, '18-colar-aplicado');

  // colado de novo, só um turno: juntar acrescenta à Elis só o que faltava
  await p.getByRole('button', { name: 'Colar da planilha', exact: true }).click();
  await dlg.getByLabel('O que foi copiado da planilha').fill(tsv(blocos('MANHÃ', [{ ilha: '', nome: 'ELIS FURTADO', hora: '8h às 17h', demandas: [`Mundo Animal ${dm(colarDia)} (P)`, `Terra Viva ${dm(colarDia)} (A)`, `Cozinha de Raiz ${dm(colarDia)} (AH)`] }])));
  await lido.getByText(/^Entendi 1 posição/).waitFor();
  // a Cozinha de Raiz não tem Produção: riscada, com o motivo na dica
  await lido.locator('.colar-de-fora', { hasText: 'Cozinha de Raiz' }).waitFor();
  assert.equal(await lido.locator('.colar-de-fora').getAttribute('data-dica'), 'fica de fora: não casa com nenhuma Produção');
  await dlg.getByRole('button', { name: 'Juntar ao rascunho' }).click();
  await dlg.waitFor({ state: 'detached' });
  esperado[2][3] = [`Mundo Animal ${dm(colarDia)} (P)`, `Terra Viva ${dm(colarDia)} (A)`];
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.turno, x.editor, x.horario, x.demandas]), esperado));
  // recarregada, fica
  await esperarGuardar(p);
  await p.reload();
  await p.locator('.montar-celula').first().waitFor();
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.turno, x.editor, x.horario, x.demandas]), esperado));
  assert.deepEqual(erros, [], 'colar: erros na página');
  await ctx.close();

  // no celular (escuro), o diálogo cabe na tela, sem rolar para o lado
  const cel = await abrir(navegador, url, BIA, `#/pauta/montar/${colarDia}`, { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
  await cel.p.locator('.montar-celula').first().waitFor();
  await cel.p.getByRole('button', { name: 'Colar da planilha', exact: true }).click();
  await cel.p.getByLabel('O que foi copiado da planilha').fill(ABA);
  await cel.p.getByRole('region', { name: 'O que o PROMeiro entendeu' }).getByText(/^Entendi/).waitFor();
  await semRolagemDeLado(cel.p, 'colar no celular');
  await capturar(cel.p, '19-colar-celular');
  assert.deepEqual(cel.erros, [], 'colar no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: colar da planilha (o resumo, as notas, a pergunta do nome, pôr no dia, a ausência e juntar)');
}

/* ---------- A semana lado a lado com a planilha (#133) ---------- */
const TOKEN_DA_FOTO = 'token-da-foto-e2e';
/** O n8n de mentira: manda a foto crua (formato 1) de uma aba, como a API do Google devolve a grade. */
const mandarAFoto = (api, aba, texto) =>
  fetch(`${api}/publico/edicao/foto`, {
    method: 'POST',
    headers: { authorization: `Bearer ${TOKEN_DA_FOTO}`, 'content-type': 'application/json' },
    body: JSON.stringify({ formato: 1, origem: { fluxo: 'fluxo-e2e', execucao: '1' }, lida_em: new Date().toISOString(), todas_as_abas: [aba], abas: [{ aba, intervalo: `'${aba}'!A1:AD80`, sheetId: 1, data_da_aba: null, linhas: texto.split('\n').map((l) => l.split('\t')), mesclas: [] }] }),
  });

async function ladoALado(navegador, url, api) {
  // sem foto do dia: a faixa só diz que ainda não chegou
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${colarDia}`);
  await p.locator('.montar-celula').first().waitFor();
  await p.getByRole('region', { name: 'Ausentes', exact: true }).waitFor();
  assert.equal(await p.locator('.lado-planilha').count(), 0, 'sem a foto, a faixa não aparece');
  // sem o token, a rota recusa; com ele, guarda a aba (e a mesma de novo só confirma)
  assert.equal((await fetch(`${api}/publico/edicao/foto`, { method: 'POST', body: '{}' })).status, 401);
  assert.deepEqual(await (await mandarAFoto(api, 'SEXTA', ABA)).json(), { gravadas: 1, iguais: 0 });
  assert.deepEqual(await (await mandarAFoto(api, 'SEXTA', ABA)).json(), { gravadas: 0, iguais: 1 });

  // a foto é a aba que a Bia colou; depois, o "Juntar" deu à Elis uma claquete que a planilha não tem
  await p.reload();
  const lado = p.getByRole('region', { name: 'Lado a lado com a planilha' });
  await lado.getByText('1 diferença', { exact: true }).waitFor();
  await lado.getByText('3 posições iguais', { exact: false }).waitFor();
  await lado.getByRole('button', { name: 'ver as diferenças' }).click();
  const lista = lado.getByRole('list', { name: 'Diferenças por posição' });
  const textos = async () => (await lista.locator('.lado-pos').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  assert.deepEqual(await textos(), [`Elis Furtado Manhã PROMEIRO PLANILHA Claquetes Terra Viva ${dm(colarDia)} (A) —`]);
  await lado.getByText('A foto crua da aba SEXTA').click();
  await lado.locator('.lado-grade td', { hasText: 'TOMÁS NOVO' }).waitFor();
  await semRolagemDeLado(p, 'lado a lado');
  await capturar(p, '20-lado-a-lado');

  // a comparação acompanha o que está sendo digitado: o horário do Rui, mudado, vira diferença
  const rui = p.locator('.montar-celula').filter({ has: p.getByRole('button', { name: 'Trocar Rui Teixeira' }) });
  const hora = rui.locator('[data-campo="horario"]');
  await hora.fill('22 as 5');
  await hora.press('Tab');
  await lado.getByText('2 diferenças', { exact: true }).waitFor();
  await ate(async () => assert.deepEqual((await textos())[0], 'Rui Teixeira Madrugada PROMEIRO PLANILHA Horário 22h às 5h 22h às 6h'));
  await hora.fill('22h às 6h');
  await hora.press('Tab');
  await lado.getByText('1 diferença', { exact: true }).waitFor();
  assert.deepEqual(erros, [], 'lado a lado: erros na página');
  await ctx.close();

  // no celular (escuro), a faixa aberta cabe na tela
  const cel = await abrir(navegador, url, BIA, `#/pauta/montar/${colarDia}`, { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
  const ladoCel = cel.p.getByRole('region', { name: 'Lado a lado com a planilha' });
  await ladoCel.getByRole('button', { name: 'ver as diferenças' }).click();
  await ladoCel.getByText('A foto crua da aba SEXTA').click();
  await semRolagemDeLado(cel.p, 'lado a lado no celular');
  await capturar(cel.p, '21-lado-a-lado-celular');
  assert.deepEqual(cel.erros, [], 'lado a lado no celular: erros na página');
  await cel.ctx.close();
  console.log('ok: a semana lado a lado (a foto com token, guardada só quando muda, e as diferenças posição por posição)');
}

/* ---------- Repetir (#129) ---------- */
async function repetir(navegador, url, api) {
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const { ilhas } = await (await fetch(`${api}/cadastros/ilhas`, { headers: h })).json();
  const avid = ilhas.find((i) => i.tipo === 'AVID' && i.numero === '46').id;
  // a semana de antes, montada; a nova, adiante, com a quarta já montada
  const antes = mais(segunda, 21);
  const nova = mais(antes, 7);
  const montada = (dia) => [
    { id: `rep-${dia}-1`, turno: 'madrugada', editor: 'Rui Teixeira', ilha: avid, horario: '22h às 6h', demandas: [{ id: `rep-${dia}-d1`, texto: `Noite de Gala ${diaMes(dia)} (DP)` }, { id: `rep-${dia}-d2`, texto: 'COMUNICAÇÃO' }] },
    { id: `rep-${dia}-2`, turno: 'tarde', editor: 'Elis Furtado', ilha: '', horario: '14h às 22h53', demandas: [{ id: `rep-${dia}-d3`, texto: 'CALHAUS' }] },
  ];
  const gravar = async (dia, posicoes) => assert.equal((await fetch(`${api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: h, body: JSON.stringify({ posicoes }) })).status, 200);
  for (const n of [0, 1, 2]) await gravar(mais(antes, n), montada(mais(antes, n)));
  await gravar(mais(nova, 2), [{ id: 'rep-quarta', turno: 'noite', editor: 'Gil Moura', ilha: '', horario: '20h às 2h', demandas: [] }]);
  const r = await fetch(`${api}/montar-pauta/ausencias?dia=${nova}`, { method: 'POST', headers: h, body: JSON.stringify({ editor: 'Elis Furtado', tipo: 'ferias', de: nova, ate: mais(nova, 1), observacao: '' }) });
  assert.equal(r.status, 200);

  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${nova}`);
  const vazio = p.locator('.dia-vazio');
  await vazio.waitFor();
  const opcao = (nome) => vazio.getByRole('button', { name: nome });
  const semanaPassada = opcao(new RegExp(`A escala de ${curto(antes)}`));
  assert.match(await semanaPassada.innerText(), /o mesmo dia, na semana passada · 2 posições/);
  // #630 (A-S2): o que dá para usar vem primeiro; ontem (domingo), vazio, não vira botão: o motivo fica na dica
  assert.equal(await opcao(new RegExp(`A escala de ${curto(mais(nova, -1))}`)).count(), 0, 'ontem (domingo) está vazio: sem botão');
  assert.equal(await vazio.locator('.dia-vazio-sub').getAttribute('data-dica'), `nada montado em ${curto(mais(nova, -1))}.`, 'a dica diz o que não dá para repetir');
  assert.deepEqual(await vazio.locator('.dia-vazio-opcao strong').allInnerTexts(), [`↻ A escala de ${curto(antes)}`, '↻ A semana passada inteira', '⎘ Colar da planilha', 'Começar do zero'], 'as opções que funcionam, na ordem');
  assert.match(await opcao(/A semana passada inteira/).innerText(), new RegExp(`preenche os dias vazios: ${curto(nova)}, ${curto(mais(nova, 1))}$`, 'm'));
  assert.ok(!(await opcao(/Colar da planilha/).isDisabled()), 'o colar da planilha (#130) está ligado');
  // o colar mora num lugar só: no dia vazio, o botão do alto sai
  assert.equal(await p.locator('.montar-acoes').getByRole('button', { name: /Colar da planilha/ }).count(), 0, 'no dia vazio, sem o colar do alto');
  await capturar(p, '11-repetir-dia-vazio');
  // #630 (A-F9): o dia de antes que só está na Pauta (veio da planilha) diz o motivo de verdade, não "nada montado"
  const depoisDaPlanilha = mais(distDia, -1);
  const { ctx: ctxPlan, p: pPlan } = await abrir(navegador, url, BIA, `#/pauta/montar/${depoisDaPlanilha}`);
  const frase = pPlan.locator('.dia-vazio-sub');
  await frase.waitFor();
  const dica = await frase.getAttribute('data-dica');
  assert.ok(dica.includes(`${curto(mais(distDia, -2))} veio da planilha, sem escala no PROMeiro.`), `o motivo de verdade do dia da planilha, na dica: ${dica}`);
  assert.ok(!dica.includes(' · '), 'sem o "·" entre os motivos (#638)');
  await ctxPlan.close();

  // o mesmo dia na semana passada: a escala, nunca as claquetes nem as tarefas (#199); a Elis de férias vira vaga
  await semanaPassada.click();
  await p.locator('.repetido').getByText(`Escala de ${curto(antes)} repetida: 2 posições. Elis Furtado está ausente: ficou a vaga.`).waitFor();
  const madrugada = turno(p, 'Madrugada').locator('.montar-celula').first();
  assert.equal(await editorDe(madrugada), 'Rui Teixeira');
  assert.equal(await madrugada.locator('[data-campo="ilha"]').inputValue(), 'AVID 46');
  assert.equal(await madrugada.locator('[data-campo="horario"]').inputValue(), '22h às 6h');
  assert.deepEqual(await madrugada.locator('[data-campo="demanda"]').evaluateAll(valores), [], 'a claquete e a tarefa ficam');
  const tarde = turno(p, 'Tarde').locator('.montar-celula').first();
  assert.equal(await editorDe(tarde), '');
  await tarde.locator('.montar-vaga').getByText(`Elis Furtado está de férias até ${diaMes(mais(nova, 1))}`).waitFor();
  assert.deepEqual(await tarde.locator('[data-campo="demanda"]').evaluateAll(valores), []);
  assert.equal(await p.locator(DIA_NO_SELETOR).getAttribute('data-estado'), 'rascunho');
  assert.equal(await p.locator('.dia-vazio').count(), 0, 'o dia deixou de estar vazio');
  await semRolagemDeLado(p, 'repetir');
  await capturar(p, '12-repetir-vaga-com-motivo', { fullPage: true });
  // recarregada, a vaga continua com o motivo; com editor, o motivo sai
  await p.reload();
  await tarde.locator('.montar-vaga').waitFor();
  await tarde.locator('[data-campo="editor"]').fill('Gil Moura');
  assert.equal(await tarde.locator('.montar-vaga').count(), 0, 'com editor, a vaga sai');

  // na terça, a semana passada inteira: só os dias vazios
  await oDiaNoSeletor(p, mais(nova, 1)).click();
  await p.waitForFunction((d) => location.hash === `#/pauta/montar/${d}`, mais(nova, 1));
  await opcao(/A semana passada inteira/).click();
  await p.locator('.repetido').getByText(`Semana passada repetida em ${curto(mais(nova, 1))}. Elis Furtado está ausente: ficou a vaga.`).waitFor();
  const quarta = await (await fetch(`${api}/montar-pauta?dia=${mais(nova, 2)}`, { headers: h })).json();
  assert.deepEqual(quarta.posicoes.map((x) => x.id), ['rep-quarta'], 'a quarta, já montada, fica como estava');
  const segundaNova = await (await fetch(`${api}/montar-pauta?dia=${nova}`, { headers: h })).json();
  assert.deepEqual(segundaNova.posicoes.map((x) => x.editor), ['Rui Teixeira', 'Gil Moura'], 'a segunda também fica como estava');

  // na quinta, começar do zero: uma posição por turno, com o foco no editor da primeira
  await oDiaNoSeletor(p, mais(nova, 3)).click();
  await opcao(/Começar do zero/).click();
  await p.waitForFunction(() => document.querySelectorAll('.montar-celula').length === 4);
  assert.equal((await focado(p)).campo, 'editor', 'o foco no editor');
  assert.deepEqual(await p.locator('[data-campo="horario"]').evaluateAll((els) => els.map((e) => e.value)), ['22h às 6h', '6h às 15h', '14h às 23h', '20h às 2h']);

  assert.equal(escritasNoTeable.length, 0, 'nada foi escrito nos cadastros');
  assert.deepEqual(erros, [], 'repetir: erros na página');
  await ctx.close();
  console.log('ok: Repetir a escala (sem as claquetes nem as tarefas, a vaga com o motivo, a semana inteira nos vazios) e começar do zero; o que não dá para repetir, na dica (#638)');
}

/**
 * As Produções de mentira (#199): a Pauta e o Montar só têm as claquetes que casam com uma Produção. Uma por atração
 * por dia, de três dias antes de hoje a dois meses depois, direto no SQLite (a carga do Teable não é o que se testa).
 */
function porAsProducoes(db) {
  const inserir = db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const agora = new Date().toISOString();
  const entrada = new Date(Date.now() - 2 * 86_400_000).toISOString();
  let n = 0;
  const por = (claquete) => inserir.run(`prod-e2e-${++n}`, claquete, '', 'entrada', entrada, agora, agora);
  for (let i = -3; i <= 60; i++) {
    const d = diaMes(mais(hoje, i));
    for (const c of [`Noite de Gala ${d} (DP)`, `Mundo Animal ${d} (P)`, `Vale a Pena Rever ${d} (AH)`, `Terra Viva ${d} (A)`, `Corujão ${d}`]) por(c);
  }
  por('Mundo Animal 30/11 (P)');
}

/**
 * A praça do Produtor (#212): a Pri é Produtora só do SP. Num dia adiante, a Bia (de todas as praças) deixa no Rui uma
 * claquete do RJ, com a info dela, e uma do SP. A Pri abre o dia: a do RJ aparece só para ler (sem a alça, sem o ⇄,
 * sem o botão da info, a info sem editar), com o motivo no texto; a posição não sai. Na lista das Produções, a outra do RJ
 * também fica só para ler, sem o "+", e a do SP ela põe em "Para distribuir". A rota recusa mover a do RJ.
 */
async function pracaDoProdutor(navegador, url, api, db) {
  const dia = mais(segunda, 52);
  const d = diaMes(dia);
  const inserir = db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const agora = new Date().toISOString();
  const entrada = new Date(Date.parse(`${dia}T12:00:00Z`) - 3 * 86_400_000).toISOString();
  const rj = `Rio em Foco ${d}`;
  const rj2 = `Praia Viva ${d}`;
  const sp = `Jornal da Praça ${d}`;
  for (const [i, c, praca] of [[1, rj, 'RJ'], [2, rj2, 'RJ'], [3, sp, 'SP']]) inserir.run(`prod-e2e-praca-${i}`, c, praca, 'entrada', entrada, agora, agora);
  // a Produtora da edição do SP (desde o #215, o "produtor" é o do design, que não monta a pauta)
  const PRI = 'pri.sp@exemplo.com';
  const chefe = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  assert.equal((await fetch(`${api}/configuracao/pessoas`, { method: 'POST', headers: chefe, body: JSON.stringify({ acao: 'adicionar', email: PRI, nome: 'Pri Produtora', papel: 'produtor-edicao', pracas: ['SP'] }) })).status, 200);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': PRI } });
  const bia = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const demandas = [{ id: 'pr-rj', texto: rj }, { id: 'pr-rj-i', texto: 'OBS: com o áudio novo' }, { id: 'pr-sp', texto: sp }];
  assert.equal((await fetch(`${api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: bia, body: JSON.stringify({ posicoes: [{ id: 'pr-1', turno: 'manha', editor: 'Rui Teixeira', ilha: '', horario: '6h às 15h', demandas }] }) })).status, 200);

  const { ctx, p, erros } = await abrir(navegador, url, PRI, `#/pauta/montar/${dia}`);
  const celula = p.locator('.montar-celula[data-posicao-id="pr-1"]');
  await celula.waitFor();
  const daRJ = celula.locator('.montar-demanda.t-claquete', { hasText: rj });
  await ate(async () => assert.ok(await daRJ.evaluate((el) => el.classList.contains('travada')), 'a do RJ fica só para ler'));
  await daRJ.getByText('É do Rio: só para quem é de SP').waitFor();
  assert.equal(await daRJ.locator('.montar-mover, .arrasto-alca, .montar-mais-info').count(), 0, 'sem o ⇄, a alça e o botão da info');
  assert.equal(await celula.locator('textarea[data-demanda="pr-rj-i"]').getAttribute('readonly'), '', 'a info dela não se edita');
  assert.ok(await celula.getByRole('button', { name: /^Tirar a posição de/ }).isDisabled(), 'a posição com a do RJ não sai');
  const daSP = celula.locator('.montar-demanda.t-claquete', { hasText: sp });
  assert.equal(await daSP.locator('.so-para-ler').count(), 0);
  assert.equal(await daSP.locator('.montar-mover').count(), 1, 'a do SP tem o ⇄');
  // a lista das Produções: a outra do RJ só para ler, sem o "+"; a do SP, não (ela não está nesta lista: já está no dia)
  const dasProducoes = p.getByRole('region', { name: 'Em produção' });
  const lupa = p.getByRole('searchbox', { name: 'Buscar no dia' });
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.press('/');
  await lupa.fill('praia viva');
  const naLista = dasProducoes.locator('.coluna-producao', { hasText: rj2 });
  await naLista.getByText('É do Rio: só para quem é de SP').waitFor();
  assert.equal(await dasProducoes.getByRole('button', { name: `Pôr ${rj2} em Para distribuir` }).count(), 0, 'sem o "+"');
  await capturar(p, '212-claquete-de-outra-praca');
  if (CAPTURAS) await celula.screenshot({ path: join(CAPTURAS, '212-posicao-com-outra-praca.png') });
  await lupa.press('Escape');
  // a rota recusa mover a do RJ
  const pri = { 'cf-access-authenticated-user-email': PRI, 'content-type': 'application/json' };
  const r = await fetch(`${api}/montar-pauta/devolver?dia=${dia}`, { method: 'POST', headers: pri, body: JSON.stringify({ demanda: 'pr-rj' }) });
  assert.equal(r.status, 403, 'a rota recusa tirar a do RJ');
  assert.deepEqual(erros, [], 'praça do Produtor: erros na página');
  await ctx.close();
  console.log('ok: a Produtora do SP vê as claquetes do RJ só para ler, com o motivo, e a rota recusa mexer nelas');
}

/** O gesto de lado passa a semana, como as setas e o ← → (#230): dois dedos no trackpad, uma semana só, com a inércia;
    o de cima para baixo não passa. */
async function oGestoDeLado(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, BIA, '#/pauta/montar');
  await p.locator('.montar-turno').first().waitFor();
  await p.waitForTimeout(600);
  const ponto = await centroDe(p, '.montar-cabeca h1');
  const ate = async (dia) => {
    await p.waitForFunction((d) => location.hash === `#/pauta/montar/${d}` && document.querySelector('.seletor-de-dias [aria-selected="true"]'), dia, { timeout: 8000 });
    await p.waitForTimeout(800);
    return p.evaluate(() => location.hash);
  };
  await gestoDeLado(p, ponto, 1);
  assert.equal(await ate(mais(amanha, 7)), `#/pauta/montar/${mais(amanha, 7)}`, 'gesto: para a direita, uma semana só');
  await capturar(p, '230-montar-gesto');
  await gestoDeLado(p, ponto, -1);
  assert.equal(await ate(amanha), `#/pauta/montar/${amanha}`, 'gesto: para a esquerda, volta uma semana');
  await gestoVertical(p, ponto);
  await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => location.hash), `#/pauta/montar/${amanha}`, 'gesto: de cima para baixo, a semana fica');
  assert.deepEqual(erros, [], 'gesto: erros na página');
  await ctx.close();
  console.log('ok: o gesto de lado passa a semana (#230)');
}

/* ---------- a Escala da edição separada da pauta (#373) ---------- */
// A administradora cria dois papéis: "Só pauta" (ver e montar a pauta) e "Só escala" (ver e a Escala da edição), e dá
// um à Pia e o outro ao Edu. No editor de Papéis, a Escala da edição fica no tema Escala, entre as Ilhas e a Escala da
// arte, ligada no Administrador e no Produtor da edição (que montava a pauta: ninguém perde acesso). No Montar a
// pauta do mesmo dia: a Pia vê o editor, a ilha e o horário só para ler, sem o "+ posição", o "Tirar", o Colar e o
// "+ marcar ausência", e mexe nas claquetes, nos avisos e no recado; o Edu, o contrário: as claquetes só para ler, com
// o motivo, sem a coluna das Produções, o recado e a publicação, e muda o horário (gravado).
async function escalaDaEdicao(navegador, url, api) {
  const dia = mais(segunda, 59);
  const chefe = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  const post = (caminho, corpo, headers = chefe) => fetch(`${api}${caminho}`, { method: 'POST', headers, body: JSON.stringify(corpo) });
  const PIA = 'pia.pauta@exemplo.com';
  const EDU = 'edu.escala@exemplo.com';
  for (const [nome, permissoes] of [['Só pauta', ['ver', 'pauta']], ['Só escala', ['ver', 'escala-edicao']]]) assert.equal((await post('/configuracao/papeis', { acao: 'criar', nome, permissoes })).status, 200);
  for (const [email, nome, papel] of [[PIA, 'Pia Pauta', 'so-pauta'], [EDU, 'Edu Escala', 'so-escala']]) {
    assert.equal((await post('/configuracao/pessoas', { acao: 'adicionar', email, nome, papel })).status, 200);
    await fetch(`${api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
  }
  const bia = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const claquete = (await (await fetch(`${api}/montar-pauta/claquetes?dia=${dia}`, { headers: bia })).json()).claquetes[0]?.claquete;
  const demandas = claquete ? [{ id: 'esc-d', texto: claquete }] : [];
  const r = await fetch(`${api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: bia, body: JSON.stringify({ recado: 'reunião às 10h', posicoes: [{ id: 'esc-1', turno: 'manha', editor: 'Rui Teixeira', ilha: '', horario: '6h às 15h', demandas, avisos: [{ id: 'esc-a', texto: 'chega cedo' }] }] }) });
  assert.equal(r.status, 200, await r.text());

  // o editor de Papéis: a Escala da edição no tema Escala, ligada onde a pauta estava
  {
    const { ctx, p, erros } = await abrir(navegador, url, CHEFE, '#/configuracao/pessoas', { viewport: { width: 1920, height: 1100 } });
    await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
    const matriz = p.locator('.cfg-secao[data-secao="papeis"] .cfg-matriz');
    await matriz.waitFor();
    const linha = matriz.locator('tr[data-permissao="escala-edicao"]');
    await linha.getByText('Escala da edição').waitFor();
    const ordem = await matriz.locator('tr[data-permissao]').evaluateAll((l) => l.map((x) => x.getAttribute('data-permissao')));
    assert.deepEqual(ordem.slice(ordem.indexOf('pauta'), ordem.indexOf('escala-arte') + 1), ['pauta', 'ilhas', 'escala-edicao', 'escala-arte']);
    const ligada = (papel) => linha.locator(`td[data-papel="${papel}"] .interruptor`).getAttribute('aria-checked');
    assert.equal(await ligada('produtor-edicao'), 'true');
    assert.equal(await ligada('so-escala'), 'true');
    assert.equal(await ligada('so-pauta'), 'false');
    await linha.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await capturar(p, '373-editor-de-papeis');
    // a matriz rola para o lado: as colunas dos papéis criados (Só pauta e Só escala), no fim
    await matriz.evaluate((el) => {
      for (let x = el.parentElement; x; x = x.parentElement) if (x.scrollWidth > x.clientWidth + 1) x.scrollLeft = x.scrollWidth;
    });
    await capturar(p, '373-editor-de-papeis-novos');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // só com a pauta
  {
    const { ctx, p, erros } = await abrir(navegador, url, PIA, `#/pauta/montar/${dia}`);
    const celula = p.locator('.montar-celula[data-posicao-id="esc-1"]');
    await celula.waitFor();
    assert.equal(await celula.locator('.montar-trocar, input[data-campo="editor"]').count(), 0, 'o editor: só para ler');
    for (const rotulo of ['Ilha', 'Horário']) assert.equal(await celula.getByLabel(rotulo, { exact: true }).getAttribute('readonly'), '', `${rotulo}: só para ler`);
    assert.equal(await celula.getByRole('button', { name: /^Tirar a posição de/ }).count(), 0);
    assert.equal(await p.getByRole('button', { name: /^Nova posição na/ }).count(), 0);
    assert.equal(await p.getByRole('button', { name: /Colar da planilha/ }).count(), 0);
    assert.equal(await p.getByRole('button', { name: '+ marcar ausência' }).count(), 0);
    assert.equal(await celula.getByLabel('Aviso', { exact: true }).getAttribute('readonly'), null, 'o aviso muda');
    await p.getByRole('button', { name: /Conferir e publicar/ }).waitFor();
    await p.getByRole('region', { name: 'Para distribuir' }).waitFor();
    await capturar(p, '373-montar-so-pauta');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // só com a Escala da edição
  {
    const { ctx, p, erros } = await abrir(navegador, url, EDU, `#/pauta/montar/${dia}`);
    const celula = p.locator('.montar-celula[data-posicao-id="esc-1"]');
    await celula.waitFor();
    if (claquete) await celula.locator('.montar-demanda.travada').waitFor();
    // o motivo é o mesmo em todas: a tela diz uma vez
    await p.locator('.montar-so-ler', { hasText: 'As claquetes e os avisos são só para ler.' }).waitFor();
    assert.equal(await celula.locator('.montar-mais-info, .montar-mover').count(), 0, 'sem o botão da info e o ⇄');
    assert.equal(await celula.getByLabel('Aviso', { exact: true }).getAttribute('readonly'), '', 'o aviso só para ler');
    assert.equal(await celula.getByRole('button', { name: '+ aviso' }).count(), 0);
    assert.equal(await p.locator('.montar-recado textarea').getAttribute('readonly'), '');
    assert.equal(await p.getByRole('button', { name: /Conferir e publicar/ }).count(), 0);
    assert.equal(await p.getByRole('region', { name: 'Para distribuir' }).count(), 0);
    await p.getByRole('button', { name: '+ marcar ausência' }).waitFor();
    await p.getByRole('button', { name: /^Nova posição na/ }).first().waitFor();
    await celula.getByLabel('Horário', { exact: true }).fill('7 às 16');
    await celula.getByLabel('Horário', { exact: true }).blur();
    await ate(async () => assert.equal((await (await fetch(`${api}/montar-pauta?dia=${dia}`, { headers: bia })).json()).posicoes[0].horario, '7h às 16h'));
    await capturar(p, '373-montar-so-escala');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: a Escala da edição (#373): o editor de Papéis e o Montar a pauta só com a pauta e só com a escala');
}

/* ---------- as medidas e os casos da revisão da tela nova ---------- */
/** O tanto que responde ao dedo em volta do centro de cada alvo, na horizontal e na vertical: anda pixel a pixel enquanto
    o ponto ainda é do alvo. A área de um vizinho por cima encurta a dele. */
const areasDoDedo = (p, seletor) =>
  p.locator(seletor).evaluateAll((els) =>
    els.map((el) => {
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      const dele = (px, py) => {
        const em = document.elementFromPoint(px, py);
        return !!em && (el.contains(em) || (em.tagName === 'LABEL' && em.contains(el)));
      };
      const anda = (dx, dy) => {
        let n = 0;
        while (n < 80 && dele(x + dx * (n + 1), y + dy * (n + 1))) n++;
        return n;
      };
      return { nome: (el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 40), noCentro: dele(x, y), largura: anda(-1, 0) + anda(1, 0) + 1, altura: anda(0, -1) + anda(0, 1) + 1 };
    }),
  );
/** Os alvos do Montar no dedo e o mínimo de cada um: 44 × 44, menos onde a linha não tem essa altura. */
const ALVOS = [
  ['.aberto-voltar', 44, 44],
  ['.seletor-de-dias [role="tab"]', 43, 44],
  ['.seletor-de-dias .semana-setas button', 44, 44],
  ['.montar-mover button', 44, 44],
  ['.montar-mais-info', 44, 44],
  ['.montar-trocar', 44, 44],
  ['.montar-tirar', 44, 44],
  ['.montar-demanda .arrasto-alca', 44, 44],
  ['.coluna-claquete .arrasto-alca', 44, 44],
  // a alça da pessoa: até a pílula do nome, que também responde
  ['.coluna-pessoa .arrasto-alca', 32, 44],
  ['.coluna-producao .mover-menu button', 44, 44],
  ['.coluna-mais', 44, 44],
  ['input.hora', 44, 44],
  ['input.sem-editor', 44, 44],
  // a ilha: da linha da pessoa até a primeira claquete; o "×": a linha da info (36 px e o fio) e a do aviso (com o vão)
  ['input.ilha', 44, 25],
  ['.montar-info .montar-apagar', 44, 36],
  ['.montar-avisos .montar-apagar', 44, 38],
];
/** A linha de base do texto de cada elemento, na tinta: a linha de pixels em que mais letra acaba. A conta pelo CSS não
    serve: o navegador arredonda o texto de um campo de um jeito e o do resto de outro. */
async function linhasDeBase(p, seletor) {
  const textos = await p.locator(seletor).evaluateAll((els) =>
    els.filter((el) => el.getClientRects().length).map((el) => {
      const r = el.getBoundingClientRect();
      const texto = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)).nextNode();
      const faixa = document.createRange();
      if (texto) faixa.selectNodeContents(texto);
      const { x, width } = texto ? faixa.getBoundingClientRect() : r;
      return { nome: (el.textContent || el.value || el.placeholder).trim().slice(0, 30), x, largura: Math.min(width, 90), topo: r.top, pe: r.bottom };
    }),
  );
  const foto = `data:image/png;base64,${(await p.screenshot()).toString('base64')}`;
  const folha = await p.context().newPage();
  const bases = await folha.evaluate(async ({ foto, textos, janela }) => {
    const img = new Image();
    img.src = foto;
    await img.decode();
    const k = img.width / janela;
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
    c.drawImage(img, 0, 0);
    return textos.map(({ x, largura, topo, pe }) => {
      // sem a borda do botão nem o sublinhado do campo
      const de = Math.round((topo + 2) * k);
      const [l, a] = [Math.max(1, Math.round(largura * k)), Math.round((pe - 2) * k) - de];
      const { data } = c.getImageData(Math.round(x * k), de, l, a);
      const tom = (i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
      const vezes = {};
      for (let i = 0; i < l * a; i++) vezes[Math.round(tom(i))] = (vezes[Math.round(tom(i))] ?? 0) + 1;
      const fundo = Number(Object.entries(vezes).sort((q, r) => r[1] - q[1])[0][0]);
      const tinta = Array.from({ length: a }, (_, y) => Array.from({ length: l }, (_, i) => Math.abs(tom(y * l + i) - fundo)).reduce((q, r) => q + r, 0));
      const cai = tinta.map((t, y) => t - (tinta[y + 1] ?? 0));
      return (de + cai.indexOf(Math.max(...cai)) + 1) / k;
    });
  }, { foto, textos, janela: p.viewportSize().width });
  await folha.close();
  await p.bringToFront();
  return textos.map((t, i) => ({ ...t, y: bases[i] })).filter((t) => t.pe <= p.viewportSize().height);
}
/** Os textos lado a lado têm a mesma linha de base. */
const naMesmaBase = (textos, onde) => {
  for (const a of textos) for (const b of textos) if (a.topo < (b.topo + b.pe) / 2 && a.pe > (b.topo + b.pe) / 2) assert.ok(a.y === b.y, `${onde}: "${a.nome}" na linha de base ${a.y}, "${b.nome}" na ${b.y}`);
};
/** Nada na tela fala do Trello: o texto, a dica e o nome para o leitor de tela. */
const semTrello = async (p, onde) =>
  assert.deepEqual(await p.locator('.montar-pagina').evaluate((m) => [m, ...m.querySelectorAll('*')].flatMap((e) => [...e.attributes].filter((a) => /^(title|data-dica|aria-.*|placeholder|alt)$/.test(a.name)).map((a) => a.value).concat(e === m ? e.textContent : [])).filter((t) => /trello/i.test(t))), [], `${onde}: nenhuma menção ao Trello`);
async function asMedidasDaRevisao(navegador, url, api) {
  const dia = mais(segunda, 37);
  const outro = mais(dia, 1);
  const h = { 'cf-access-authenticated-user-email': BIA, 'content-type': 'application/json' };
  const posicao = (id, turno, editor, horario, demandas = [], avisos = []) => ({ id, turno, editor, ilha: '', horario, demandas: demandas.map((texto, i) => ({ id: `${id}-d${i}`, texto })), avisos: avisos.map((texto, i) => ({ id: `${id}-a${i}`, texto })) });
  const gravar = async (quando, pre = 'rev', d = diaMes(quando)) => assert.equal((await fetch(`${api}/montar-pauta?dia=${quando}`, { method: 'PUT', headers: h, body: JSON.stringify({ recado: '', posicoes: [
    posicao(`${pre}-1`, 'manha', 'Rui Teixeira', '6h às 15h', [`Noite de Gala ${d} (DP)`, 'OBS: com a trilha nova', `Corujão ${d}`], ['chega cedo', 'sai cedo']),
    posicao(`${pre}-2`, 'manha', '', '6h às 15h', [`Terra Viva ${d} (A)`]),
    posicao(`${pre}-3`, 'tarde', 'Elis Furtado', '14h às 23h', []),
  ] }) })).status, 200);
  await gravar(dia);
  const caixa = (p, seletor) => p.locator(seletor).first().boundingBox();
  const topo = async (p, seletor) => Math.round((await caixa(p, seletor)).y * 2) / 2;

  for (const [largura, altura, opcoes] of [[390, 844, { hasTouch: true, isMobile: true }], [768, 1024, { hasTouch: true }], [820, 1180, { hasTouch: true }], [1024, 768, {}], [1440, 900, {}], [1920, 1080, {}]]) {
    const { ctx, p, erros } = await abrir(navegador, url, BIA, '#/roteiros/novo', { viewport: { width: largura, height: altura }, ...opcoes });
    // o voltar na altura da TelaDaEtapa e, nas três vistas, na vertical do título
    await p.locator('.etapa-voltar').waitFor();
    const seta = '.aberto-voltar svg';
    await p.waitForTimeout(400); // a tela entra deslizando
    const daEtapa = await caixa(p, seta);
    await p.evaluate((x) => (location.hash = `#/pauta/montar/${x}`), dia);
    await p.locator('.montar-celula').nth(2).waitFor();
    await p.locator('.coluna-producao').first().waitFor();
    await p.waitForTimeout(400);
    const doMontar = await caixa(p, seta);
    const tituloDoMontar = await topo(p, '.montar-pagina h1');
    assert.ok(Math.abs(doMontar.y - daEtapa.y) <= 1, `${largura}: a seta do voltar em y ${doMontar.y}, na TelaDaEtapa ${daEtapa.y}`);
    const naVertical = async (onde) => assert.equal((await caixa(p, '.aberto-voltar')).x, (await caixa(p, '.montar-pagina h1')).x, `${largura}, ${onde}: o voltar começa na vertical do título`);
    await naVertical('o Montar');
    naMesmaBase(await linhasDeBase(p, '.montar-mais-recado, .estado-palavra, .montar-acoes > .botao'), `${largura}, o topo`);
    for (const id of ['rev-1', 'rev-2', 'rev-3']) {
      await p.locator(`[data-posicao-id="${id}"]`).scrollIntoViewIfNeeded();
      const textos = await linhasDeBase(p, `[data-posicao-id="${id}"] :is(.cu-nome, input.editor, input.hora)`);
      assert.equal(textos.length, 2, `${largura}: o nome e o horário de ${id} estão à vista`);
      naMesmaBase(textos, `${largura}, a posição ${id}`);
    }
    await p.evaluate(() => scrollTo(0, 0));

    await semTrello(p, `${largura}, o Montar`);
    // a posição sem editor na mesma linha das outras, e nada anda com o foco no horário
    const naCelula = async (id, s) => Math.round((await caixa(p, `[data-posicao-id="${id}"] ${s}`)).y - (await caixa(p, `[data-posicao-id="${id}"]`)).y);
    for (const s of ['.cu-bolinha', '.montar-horario', '.montar-sub', '.montar-demanda']) assert.equal(await naCelula('rev-2', s), await naCelula('rev-1', s), `${largura}: "${s}" da posição sem editor na altura das outras`);
    const cartoes = await naCelula('rev-1', '.montar-demanda');
    const hora = p.locator('[data-posicao-id="rev-1"] input.hora');
    await hora.focus();
    await p.locator('.montar-da-hora').waitFor();
    assert.equal(await naCelula('rev-1', '.montar-demanda'), cartoes, `${largura}: as claquetes não andam com o foco no horário`);
    await hora.fill('de manhã');
    await hora.blur();
    await p.locator('.montar-da-hora.montar-alerta').waitFor();
    assert.equal(await naCelula('rev-1', '.montar-demanda'), cartoes, `${largura}: nem com o horário que não se entende`);
    await hora.fill('6h às 15h');
    await hora.blur();
    await p.waitForTimeout(800);

    if (opcoes.hasTouch) {
      for (const [seletor, larguraMinima, alturaMinima] of ALVOS) {
        const areas = await areasDoDedo(p, seletor);
        assert.ok(areas.length, `${largura}: "${seletor}" está na tela`);
        for (const a of areas) assert.ok(a.noCentro && a.largura >= larguraMinima && a.altura >= alturaMinima, `${largura}: "${seletor}" (${a.nome}) responde em ${a.largura} × ${a.altura}, esperava ${larguraMinima} × ${alturaMinima}`);
      }
      await p.evaluate(() => scrollTo(0, 0));
      await semRolagemDeLado(p, `alvos ${largura}`);
    }

    // o título e o voltar no mesmo ponto no Montar, no Conferir e na publicada
    if (largura !== 1920) {
      await p.getByRole('button', { name: 'Conferir e publicar' }).click();
      await p.locator('.conferir').waitFor();
      await p.waitForTimeout(300);
      await semTrello(p, `${largura}, o Conferir`);
      const pontos = async () => [Math.round((await caixa(p, seta)).y), Math.round(await topo(p, '.montar-pagina h1'))];
      const doTitulo = [Math.round(doMontar.y), Math.round(tituloDoMontar)];
      assert.deepEqual(await pontos(), doTitulo, `${largura}: o voltar e o título do Conferir no ponto do Montar`);
      await naVertical('o Conferir');
      await p.getByRole('button', { name: /^Publicar/ }).click();
      await p.locator('.publicada').waitFor();
      await p.waitForTimeout(300);
      assert.deepEqual(await pontos(), doTitulo, `${largura}: e os da publicada`);
      await naVertical('a publicada');
      naMesmaBase(await linhasDeBase(p, '.bloco-topo:first-child :is(.cu-nome, .bloco-sem-editor, .bloco-horario)'), `${largura}, a publicada`);
      await semTrello(p, `${largura}, a publicada`);
    }
    assert.deepEqual(erros, [], `medidas ${largura}: erros na página`);
    await ctx.close();
  }

  // a claquete que foi para outra posição não volta com o Desfazer da posição tirada
  // (num dia sem publicação: a claquete publicada não volta para a lista)
  const semPublicar = mais(dia, 2);
  const d = diaMes(semPublicar);
  await gravar(semPublicar, 'dup');
  const { ctx, p, erros } = await abrir(navegador, url, BIA, `#/pauta/montar/${semPublicar}`);
  const gala = `Noite de Gala ${d} (DP)`;
  await p.locator('.montar-celula').nth(2).waitFor();
  await p.locator('[data-posicao-id="dup-1"]').hover();
  await p.getByRole('button', { name: 'Tirar a posição de Rui Teixeira' }).click();
  await p.keyboard.press('/');
  await p.getByRole('searchbox', { name: 'Buscar no dia' }).fill(`noite de gala ${d}`);
  await escolherNoBalao(p.getByRole('region', { name: 'Em produção' }).getByLabel(`Pôr ${gala} em…`), 'posicao:dup-3');
  await p.locator('[data-posicao-id="dup-3"] .montar-claquete', { hasText: gala }).waitFor();
  await p.locator('.desfazer', { hasText: 'saiu com as claquetes' }).getByRole('button', { name: 'Desfazer' }).click();
  await p.locator('[data-posicao-id="dup-1"]').waitFor();
  await ate(async () => assert.deepEqual((await aGrade(p)).map((x) => [x.id, x.demandas]), [['dup-1', [`Corujão ${d}`]], ['dup-2', [`Terra Viva ${d} (A)`]], ['dup-3', [gala]]], 'a posição volta sem a que já está no dia, e sem a info dela'));
  await p.getByRole('searchbox', { name: 'Buscar no dia' }).press('Escape');
  await esperarGuardar(p);

  // marcar a ausência relê o dia: quem já foi para a conferência fica nela
  await p.getByRole('button', { name: '+ marcar ausência' }).click();
  const dialogo = p.getByRole('dialog', { name: 'Marcar ausência' });
  await dialogo.getByRole('combobox', { name: 'Quem' }).fill('Gil Moura');
  // o tipo na escolha, com o balão por cima do véu do diálogo; o Esc fecha só o balão
  const tipo = dialogo.locator('.aus-tipos');
  assert.deepEqual(await opcoesDoBalao(tipo), ['Férias', 'Folga', 'DM', 'Licença']);
  assert.equal(await dialogo.count(), 1);
  await p.waitForTimeout(300);
  await tipo.locator('.escolha-no-balao').click();
  const opcaoDm = p.locator('.escolha-no-balao-lista li button[data-valor="dm"]');
  await opcaoDm.waitFor();
  assert.ok(await opcaoDm.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), 'o balão do tipo por cima do véu');
  await p.keyboard.press('Escape');
  await opcaoDm.waitFor({ state: 'detached' });
  // o clique no véu com o balão aberto fecha só o balão
  await p.waitForTimeout(300);
  await tipo.locator('.escolha-no-balao').click();
  await opcaoDm.waitFor();
  await p.mouse.click(5, 5);
  await opcaoDm.waitFor({ state: 'detached' });
  await p.waitForTimeout(300);
  assert.equal(await dialogo.count(), 1, 'o clique no véu fecha só o balão');
  await escolherNoBalao(tipo, { label: 'Folga' });
  let segurar = true;
  let leituras = 0;
  await ctx.route((u) => u.pathname === '/api/montar-pauta', async (r) => {
    if (r.request().method() === 'GET') {
      leituras++;
      while (segurar) await new Promise((ok) => setTimeout(ok, 50));
    }
    await r.continue().catch(() => {});
  });
  await dialogo.getByRole('button', { name: 'Marcar folga' }).click();
  await dialogo.waitFor({ state: 'detached' });
  await ate(async () => assert.ok(leituras > 0, 'a ausência relê o dia'));
  await p.getByRole('button', { name: 'Conferir e publicar' }).click();
  await p.locator('.conferir').waitFor();
  segurar = false;
  await p.waitForTimeout(700);
  assert.equal(await p.locator('.conferir').count(), 1, 'a releitura do mesmo dia não tira da conferência');

  // o endereço muda no meio da conferência: a grade volta na hora, esmaecida, até o outro dia chegar
  segurar = true;
  await p.evaluate((x) => (location.hash = `#/pauta/montar/${x}`), outro);
  await p.locator('.parado-na-troca[inert] .montar-grade').waitFor();
  assert.equal(await p.locator('.conferir').count(), 0);
  segurar = false;
  await p.locator('.dia-vazio').waitFor();
  assert.deepEqual(erros, [], 'revisão: erros na página');
  await ctx.close();

  // no dedo, o motivo do Distribuir desligado fica à vista
  assert.equal((await fetch(`${api}/montar-pauta/escolher?dia=${outro}`, { method: 'POST', headers: h, body: JSON.stringify({ claquete: `Mundo Animal ${diaMes(outro)} (P)` }) })).status, 200);
  const cel = await abrir(navegador, url, BIA, `#/pauta/montar/${outro}`, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await cel.p.getByRole('region', { name: 'Para distribuir' }).getByText('Ninguém escalado no dia para receber', { exact: false }).waitFor();
  await cel.ctx.close();
  console.log('ok: as medidas da revisão (o voltar, o título, o horário, os alvos do dedo), a claquete uma vez só e a conferência que não some');
}

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros({ ...ENV_CADASTROS, CADASTRO_ADMINS: CHEFE }, { buscar: buscarNoTeable });
  // o Teable falso da descoberta e do Postgres da pauta (#127), só leitura
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e' }, { registros: { EDICAO_producao: PAUTA_DO_TEABLE } });
  const s = await subir({ cadastros, teable, pg: teable.abrirPg, env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, EDICAO_FOTO_TOKEN: TOKEN_DA_FOTO } });
  // o convite do tour não atrapalha
  for (const quem of [LIA, BIA, CHEFE]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': quem } });
  porAsProducoes(s.db);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    await marcarACoordenacao(s.api);
    // SO=gesto roda só o gesto de lado que passa a semana (#230)
    if (process.env.SO === 'gesto') return void (await oGestoDeLado(navegador, s.url));
    // SO=373 roda só a Escala da edição separada da pauta
    if (process.env.SO === '373') return void (await escalaDaEdicao(navegador, s.url, s.api));
    // SO=levar roda só o soltar sem levar, perto da borda e no meio
    if (process.env.SO === 'levar') return void (await soQuemLevaMuda(navegador, s.url, s.api));
    // SO=revisao roda só as medidas e os casos da revisão da tela nova
    if (process.env.SO === 'revisao') return void (await asMedidasDaRevisao(navegador, s.url, s.api));
    // SO=332 roda só o começo (as ilhas e o rascunho) e a lateral com os números na Inter (#332)
    if (process.env.SO === '332') {
      await cadastrarAsIlhas(navegador, s.url, s.api);
      await umaSemanaAntes(s.api);
      await montarPeloTeclado(navegador, s.url);
      return void (await lateralEInter(navegador, s.url));
    }
    // SO=dia-vazio roda só as ilhas e o dia vazio: o Repetir (com o motivo do que falta na dica, #638) e o colar da planilha
    // (#129, #130, #630). No fluxo inteiro, os dois vêm depois do colunaEArrastar
    if (process.env.SO === 'dia-vazio') {
      await cadastrarAsIlhas(navegador, s.url, s.api);
      await repetir(navegador, s.url, s.api);
      return void (await colarDaPlanilha(navegador, s.url));
    }
    await quemNaoEDaCoordenacao(navegador, s.url, s.api);
    await cadastrarAsIlhas(navegador, s.url, s.api);
    await juntarAsRepetidas(navegador, s.url, s.api, s.db);
    await umaSemanaAntes(s.api);
    await montarPeloTeclado(navegador, s.url);
    await noCelular(navegador, s.url);
    await lateralEInter(navegador, s.url);
    await oGestoDeLado(navegador, s.url);
    await conferirEPublicar(navegador, s.url, teable);
    await capturasDasClaquetes(navegador, s.url);
    await oCodigoDesligado(navegador, s.url, s.api);
    await turnosDaConfiguracao(navegador, s.url, s.app);
    await avisosERecado(navegador, s.url);
    await ausencias(navegador, s.url, s.api);
    await colunaEArrastar(navegador, s.url);
    await soQuemLevaMuda(navegador, s.url, s.api);
    await distribuirSozinho(navegador, s.url, s.api);
    await repetir(navegador, s.url, s.api);
    await colarDaPlanilha(navegador, s.url);
    await ladoALado(navegador, s.url, s.api);
    await pracaDoProdutor(navegador, s.url, s.api, s.db);
    await escalaDaEdicao(navegador, s.url, s.api);
    await asMedidasDaRevisao(navegador, s.url, s.api);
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
