// Ponta a ponta da tela de Configuração, seção Praças (#72), rodado à parte do vitest: `npm run e2e:configuracao`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o quadro do Trello falso
// (listas, campo Praça e opções fictícios; só leitura): as rotas /api/configuracao são as de verdade, e salvar vale
// na hora pela configuração viva. No computador, claro e escuro: o item "Configuração" no menu do perfil; tudo ligado
// (a linha de estado, o "?", o "ver tudo"); com exceções (a G5 nas listas do RJ, à mão; a saída de IN em dobro);
// ligar à mão pelo "Escolher"; as regras editadas e a ordem arrastada, com a barra "N mudanças"; conferir com erro
// (nada salvo) e conferir certo, salvar e valer na hora (o /api/eu traz as praças novas). Quem não é administrador
// não vê o item nem abre a tela. No celular, claro e escuro: só consulta.
// A praça nova (#73), claro e escuro: "+ Nova praça" (MG), a sigla repetida que a conferência recusa, a contagem das
// claquetes da fila que mudam de praça, o aviso do n8n, e salvar: o PROMeiro cria a opção MG no campo Praça (o único
// pedido ao Trello que não é leitura) e a praça vale na hora.
// A seção Card (#74), claro e escuro: tudo ligado (só a linha de estado; o "?" e o "ver tudo"); a ALTA em dobro na
// Prioridade, escolhida pela posição e pela cor; trocar o campo Complexidade limpa as opções dele (as do campo novo
// ligam pelo nome, a MÉDIA que falta fica pedindo); conferir e salvar, que vale na hora. No celular, só consulta.
// A seção Filmes (#75), claro e escuro: tudo ligado (a praça dos cards entre as praças; o "ver tudo" com a lista, a
// etiqueta de todos, a de cada sessão e os números da leitura da prévia); a sessão nova no cadastro (Domingo Maior)
// sem etiqueta é exceção, ligada à mão pelo "Escolher"; a praça trocada e a pausa mudada; conferir e salvar, que vale
// na hora (a configuração viva tem a praça, a etiqueta da sessão e a pausa novas). No celular, só consulta.
// O espelho no Teable (#315), claro e escuro: desligado (nada vai ao Teable), o campo de fórmula recusado pela
// conferência, os dois campos de texto ligados pelo nome; no celular, só consulta.
// Os pôsteres das prévias, claro e escuro: o pacote (.zip) aberto com a prévia (quantos, o que troca, o que ficou de
// fora, a busca), gravado, e o pôster servido pela cópia do PROMeiro.
// As Conexões (#76), claro e escuro: recolhida no fim (o quadro e a base numa linha), aberta (as tabelas do Teable
// achadas pelo nome, com o nome no Postgres que o Teable deu), trocar o quadro com o nome digitado (o errado não deixa)
// e o PROMeiro ligando tudo de novo pelo nome no quadro novo (a IN, que lá não tem listas, vira exceção); e o aviso
// no topo quando uma tabela não tem uma coluna que o código usa.
// As Pessoas (#77, #203, #219), claro e escuro: o pontinho no menu do perfil quando há novidade; as abas da página; o
// "Precisa de você" (quem espera o OK, quem tem o OK sem função e as novidades das Produções do PROMeiro, com
// "Cadastrar como designer" e "Marcar inativo" no cadastro do PROMeiro, #423); a tabela densa (o nome em preto ou em cinza,
// a ordem, os filtros por papel e por praça, a lupa); o papel e as praças de cada um, com desfazer; a ação em grupo; o
// "+ Adicionar pelo e-mail" no card aberto. Os Papéis (#219) em tabela por tema, com a herança à vista. No celular,
// só consulta, e um papel por vez.
// Os Turnos da edição (#124), claro e escuro: os de fábrica; o horário da Manhã escrito de qualquer jeito (vai para o padrão),
// um turno novo, a Noite tirada e a ordem mudada; conferir (o que muda e o aviso do turno que sai) e salvar, que vale
// na hora sem pedir nada ao Trello. Os turnos da arte (#175), claro e escuro: a mesma lista, com a Manhã e a Noite de
// fábrica, editada, conferida e salva à parte dos da edição.
// O Histórico (#78), claro e escuro: pelo rodapé da Configuração; as mudanças (Pessoas e Praças, pela API como a tela
// faz) com quem, quando e o antigo → o novo pelos nomes; voltar travado (a lista antiga foi arquivada) com o porquê;
// voltar que vale na hora e entra no histórico. No celular, só consulta.
// Fora do ar (#79), claro e escuro: com o Trello fora, Praças, Card e Filmes mostram o salvo com os nomes da última
// leitura, a linha "O Trello não responde desde…" e nada para mudar (salvar pela API é recusado); com o Teable fora, as
// Conexões travam trocar a base. "Pode apagar do Portainer", pelo rodapé: o que pode sair (as variáveis das praças,
// salvas na tela, e as que o código não lê mais), com "Copiar os nomes"; o que ainda não; o que fica. No celular, os
// dois, só consulta.
// Banco e backup (#205), claro e escuro: sem o destino fora, "só no volume" e o aviso do BACKUP_FORA; com ele montado
// e a cópia de hoje lá, a bolinha e "Fora da máquina"; o "ver tudo" mede cada tabela e a cópia do Teable. No celular,
// também (só consulta).
//
// As páginas por assunto (#218), claro e escuro: a coluna (Pessoas e papéis, Edição e Arte (#368), Filmes, Trello e praças
// e o Sistema no pé), a linha de resumo de cada página, a coluna recolhida e lembrada, o tablet e o celular (as
// pílulas); o Produtor da edição com a Edição e a Arte (a ilha nova e removida, o turno salvo). Cada cenário abre a
// página dele (#/configuracao/trello, …/filmes, …/edicao, …/arte, …/sistema, …/pessoas). SO=cenário,cenário roda só esses.
// Os turnos alinhados (#368), claro e escuro, no computador e no celular, na Edição e na Arte: o nome e o horário na
// mesma linha (a nota embaixo não empurra o campo), as setas e o × centrados, a primeira e a última linha dentro do raio.
// A escala da arte (#224), claro e escuro: o Produtor do design muda o padrão (o turno e os dias, com desfazer) e marca
// a folga e o plantão na semana (#384: num turno de plantão e com o horário à mão); a supervisão do plantão (#384): a
// marca, a ordem e o início do rodízio, a linha da semana, a troca de um fim de semana e o feriado, com o desfazer; o
// servidor recusa o designer. No celular, só consulta.
// #394, claro e escuro: a marca "Faz plantão" ao lado de "Bate ponto" nos Papéis (o Estagiário desligado, o servidor
// recusa o plantão dele); o plantão de quem não bate ponto com o horário total do dia; a supervisão de folga avisada na
// linha da supervisão e contada como dia trabalhado.
// O Andamento, o painel da meta (#242), claro e escuro, com o GitHub falso (tests/fixtures/github-falso.mjs, issues
// fictícias): no Sistema, a seção curta e o "Abrir"; o painel no topo padrão, com as seis etapas e a atual, os
// critérios de saída com os tickets que apoiam cada um, o que espera você, em andamento e próximos, os fechados na
// semana e a lupa; "Ler de novo" com todos os critérios marcados deixa a etapa pronta; o GitHub fora; no celular, só
// consulta; quem não é admin não abre.
//
// Os endereços do Teams (#388), claro e escuro, com o Teams falso: a página Teams com os três cartões, colar mascarado,
// o salvo mascarado, "Enviar um teste" (chegou e recusado), tirar, quem monta a pauta muda só o da pauta, nenhum
// endereço na tela nem nas respostas; no celular, só consulta.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:configuracao
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2).
const { areaDeToque, movimentoDaVaga, rolagemNosCantos, semCheckVerde, vagaSemSalto, semRolagemDeLado, escolherNoBalao, valorDoBalao, opcoesDoBalao, irAsPreferencias } = require('./coerencia.cjs');
const assert = require('node:assert/strict');
const { mkdirSync, mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { caberiaACaixinha } = require('./no-pe.cjs');
const { subir } = require('./tour.e2e.cjs');
const { esquemasDaRodada, variantes, ESTILOS } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:configuracao');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const OUTRA = 'bruno.teixeira@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

/* ---------- o quadro fictício ---------- */
const LISTAS = [
  ['lG5', 'G5 ENTRADA'],
  ['lG5s', 'G5 ENTREGUE'],
  ['lRJ', 'RIO ENTRADA'],
  ['lRJs', 'RIO ENTREGUE'],
  ['lSP', 'SP ENTRADA'],
  ['lSPs', 'SP ENTREGUE'],
  ['lIN', 'IN ENTRADA'],
  ['lINs', 'IN ENTREGUE'],
  ['lVT', 'VT'],
  ['lVelha', 'SP ENTRADA 2024', true],
  // a praça nova (#73): as listas já estão no quadro
  ['lMG', 'MG ENTRADA'],
  ['lMGs', 'MG PRONTO'],
  // os cards de filme (#75)
  ['lFilmes', 'FILMES'],
].map(([id, name, closed = false]) => ({ id, name, closed }));
// a segunda saída de IN: só no cenário com exceções
const DOBRO = { id: 'lINs2', name: 'IN ENTREGUE (2025)', closed: false };
let comDobro = false;
const OPCOES = ['G5', 'SP', 'RJ', 'IN'].map((t) => ({ id: `o${t}`, value: { text: t } }));
const opcoes = (...xs) => xs.map(([id, text, color]) => ({ id, value: { text }, color }));
// os campos do card (#74): a Prioridade ganha a segunda ALTA só no cenário com dobro; há uma Complexidade nova, com
// as três opções em outra ordem e sem a MÉDIA
const PRIORIDADE = opcoes(['pAlta', 'ALTA', 'red'], ['pMedia', 'MÉDIA', 'yellow']);
const ALTA_EM_DOBRO = opcoes(['pAlta2', 'ALTA', 'orange'])[0];
const CAMPOS = [
  { id: 'cPraca', name: 'Praça', type: 'list', options: [...OPCOES] },
  { id: 'cPrio', name: 'Prioridade', type: 'list', options: [...PRIORIDADE] },
  { id: 'cCx', name: 'Complexidade', type: 'list', options: opcoes(['xBaixa', 'BAIXA', 'green'], ['xMedia', 'MÉDIA', 'yellow'], ['xAlta', 'ALTA', 'red']) },
  { id: 'cCx2', name: 'Complexidade 2026', type: 'list', options: opcoes(['yAlta', 'ALTA', 'red'], ['yBaixa', 'BAIXA', 'green']) },
  { id: 'cRed', name: 'Redator', type: 'list', options: [] },
  { id: 'cEd', name: 'Editor', type: 'list', options: [] },
  { id: 'cProjeto', name: 'Projeto', type: 'text' },
  { id: 'cOut', name: 'Output', type: 'text' },
  { id: 'cBot', name: 'BOT', type: 'checkbox' },
  { id: 'cEnt', name: 'Entrada', type: 'date' },
  { id: 'cIA', name: 'Uso de IA', type: 'checkbox' },
  // #548: o uso de IA do card, um campo de lista com as quatro faixas
  { id: 'cUsoIa', name: 'Uso de I.A.', type: 'list', options: opcoes(['ia1', '05% - 20%', 'green'], ['ia2', '25% - 45%', 'yellow'], ['ia3', '50% - 75%', 'orange'], ['ia4', '80% - 100%', 'red']) },
];
// as etiquetas do quadro (#75): a de todo card de filme e a de cada sessão; a do Domingo Maior não tem o nome dele
const ETIQUETAS = [
  ['eFilme', 'FILME', 'purple'],
  ['eSuper', 'SUPERCINE', 'blue'],
  ['eTQ', 'TELA QUENTE', 'red'],
  ['eCoruja', 'CORUJAO', 'black'],
  ['eTarde', 'SESSÃO DA TARDE', 'yellow'],
  ['eDom', 'DOM. MAIOR', 'green'],
  ['eUrg', 'URGENTE', 'orange'],
  // a dos cards que só separam as sessões (#214): nunca é de sessão, nem aparece para escolher
  ['eIgn', 'IGNORAR', 'black'],
].map(([id, name, color]) => ({ id, name, color }));
// as sessões de filme do cadastro de atrações; o Domingo Maior entra só no cenário com exceção
const SESSOES = ['Supercine', 'Tela Quente', 'Corujão', 'Sessão da Tarde'];
const sessoesDoCadastro = [...SESSOES];
const FILMES_DO_PORTAINER = {
  TRELLO_LISTA_FILMES: 'lFilmes',
  TRELLO_FILMES_ETIQUETAS: 'eFilme',
  TRELLO_FILMES_ETIQUETAS_SESSAO: 'SUPERCINE=eSuper,TELA QUENTE=eTQ,CORUJAO=eCoruja,SESSAO DA TARDE=eTarde',
  // a opção da praça, como no Portainer de hoje: a tela mostra a praça dela
  TRELLO_FILMES_PRACA: 'oG5',
};
const CARD_DO_PORTAINER = {
  TRELLO_CAMPO_PRIORIDADE: 'cPrio',
  TRELLO_PRIORIDADE_ALTA: 'pAlta',
  TRELLO_PRIORIDADE_MEDIA: 'pMedia',
  TRELLO_CAMPO_COMPLEXIDADE: 'cCx',
  TRELLO_COMPLEXIDADE_OPCOES: 'xBaixa,xMedia,xAlta',
  TRELLO_CAMPO_USO_DE_IA: 'cUsoIa',
  TRELLO_USO_DE_IA_OPCOES: 'ia1,ia2,ia3,ia4',
  TRELLO_CAMPO_REDATOR: 'cRed',
  TRELLO_CAMPO_EDITOR: 'cEd',
  TRELLO_CAMPO_PROJETO: 'cProjeto',
  TRELLO_CAMPO_OUTPUT: 'cOut',
  TRELLO_CAMPO_BOT: 'cBot',
  TRELLO_CAMPO_ENTRADA: 'cEnt',
  TRELLO_LISTA_VT: 'lVT',
  TRELLO_CAMPOS_FILME: 'cCx,cIA',
};
// o Portainer: cada praça nas suas listas; o quadro sai do idBoard da primeira lista (sem TRELLO_QUADRO)
const ENV_TRELLO = {
  TRELLO_KEY: 'falsa',
  TRELLO_TOKEN: 'falso',
  TRELLO_LISTA_G5: 'lG5',
  TRELLO_SAIDA_G5: 'lG5s',
  TRELLO_LISTA_RJ: 'lRJ',
  TRELLO_SAIDA_RJ: 'lRJs',
  TRELLO_LISTA_SP: 'lSP',
  TRELLO_SAIDA_SP: 'lSPs',
  TRELLO_LISTA_IN: 'lIN',
  TRELLO_SAIDA_IN: 'lINs',
  TRELLO_CAMPO_PRACA: 'cPraca',
  TRELLO_PRACAS: 'G5=oG5,SP=oSP,RJ=oRJ,IN=oIN',
  // o card: tudo como o nome acharia (a seção Card começa sem mudança)
  ...CARD_DO_PORTAINER,
  // os filmes: idem
  ...FILMES_DO_PORTAINER,
};
// os quadros (#76): o de hoje e o novo, com os mesmos nomes e outros ids; no novo, a IN não tem listas
const comoNovo = (x) => ({ ...x, id: `n${x.id}` });
const QUADROS = {
  quadroFicticio: { nome: 'Arte · Promo', listas: () => (comDobro ? [...LISTAS, DOBRO] : LISTAS), campos: () => CAMPOS, etiquetas: () => ETIQUETAS },
  quadroNovo: {
    nome: 'Arte · Promo 2027',
    listas: () => LISTAS.filter((l) => !/IN/.test(l.name)).map(comoNovo),
    campos: () => CAMPOS.map((c) => ({ ...comoNovo(c), options: c.options?.map(comoNovo) })),
    etiquetas: () => ETIQUETAS.map(comoNovo),
  },
};
// quem aparece na produção da arte (#77, ADR 0006): nomes fictícios; a tabela designers do Teable falso está em DESIGNERS
// #176: o texto com os nomes juntados (os dados antigos) se separa por pessoa: Bia aparece 3 vezes, Duda 2
const NA_PRODUCAO = ['Lia Moraes', 'Bia Sampaio, Duda Reis', 'Caio Brandão e Bia Sampaio', 'Duda Reis; bia sampaio'];
const BIA_ENTROU = 'entrou:BIA SAMPAIO';
const DUDA_ENTROU = 'entrou:DUDA REIS';
const OTAVIO = 'otavio.lins@exemplo.com';
const BIA = 'bia.sampaio@exemplo.com';
const designersDoComeco = () => [
  { id: 'recLia', fields: { designer: 'Lia Moraes', status: 'ativo', email: LIA, designer_ID: 'mLia' } },
  { id: 'recCaio', fields: { designer: 'Caio Brandão', status: 'ativo', designer_ID: 'mCaio' } },
  { id: 'recOtavio', fields: { designer: 'Otávio Lins', status: 'ativo', email: OTAVIO, designer_ID: 'mOtavio' } },
  { id: 'recEva', fields: { designer: 'Eva Luz', status: 'inativo', designer_ID: 'mEva' } },
];
const DESIGNERS = designersDoComeco();
const pedidosAoTrello = [];
// #79: o Trello fora do ar responde 503 a tudo
let trelloFora = false;
async function buscar(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  pedidosAoTrello.push(`${metodo} ${u.pathname}`);
  if (trelloFora) return { ok: false, status: 503, json: async () => ({}), text: async () => 'Service Unavailable' };
  const ok = (dados) => ({ ok: true, status: 200, json: async () => dados, text: async () => '' });
  // a única escrita: a opção da praça nova no campo Praça
  if (metodo === 'POST' && u.pathname === '/1/customField/cPraca/options') {
    const opcao = { id: `oNova${CAMPOS[0].options.length}`, value: { text: JSON.parse(init.body).value.text } };
    CAMPOS[0].options.push(opcao);
    return ok(opcao);
  }
  if (metodo !== 'GET') throw new Error(`a Configuração só lê o Trello: ${metodo} ${u.pathname}`);
  if (/^\/1\/lists\/\w+$/.test(u.pathname)) return ok({ id: u.pathname.split('/')[3], idBoard: 'quadroFicticio' });
  // as Conexões (#76): os quadros que o token enxerga e o nome de cada um
  if (u.pathname === '/1/members/me/boards') return ok(Object.entries(QUADROS).map(([id, q]) => ({ id, name: q.nome })));
  const doQuadro = /^\/1\/boards\/(\w+)(\/\w+)?$/.exec(u.pathname);
  if (doQuadro && QUADROS[doQuadro[1]]) {
    const q = QUADROS[doQuadro[1]];
    if (!doQuadro[2]) return ok({ id: doQuadro[1], name: q.nome });
    if (doQuadro[2] === '/lists') return ok(q.listas());
    if (doQuadro[2] === '/customFields') return ok(q.campos());
    if (doQuadro[2] === '/labels') return ok(q.etiquetas());
  }
  throw new Error(`pedido inesperado ao Trello: ${u.pathname}`);
}

/** Volta ao começo: nada salvo na tela; `excecoes` põe a G5 nas listas do RJ e a saída de IN sem nada (em dobro). */
async function recomecar(app, { excecoes }) {
  comDobro = excecoes;
  CAMPOS[0].options = [...OPCOES];
  await app.mudarConfiguracao(
    excecoes
      ? { PRACAS: null, PRACAS_NO_FILTRO: null, LIGADO_A_MAO: null, TRELLO_CAMPO_PRACA: null, TRELLO_LISTA_G5: 'lRJ', TRELLO_SAIDA_G5: 'lRJs', TRELLO_SAIDA_IN: '' }
      : { PRACAS: null, PRACAS_NO_FILTRO: null, LIGADO_A_MAO: null, TRELLO_CAMPO_PRACA: null, TRELLO_LISTA_G5: null, TRELLO_SAIDA_G5: null, TRELLO_SAIDA_IN: null },
  ).antigaFechada;
}

/* ---------- o navegador ---------- */

async function abrir(navegador, url, opcoes, { email = LIA, hash = '#/configuracao' } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: Number(process.env.ESCALA_DAS_CAPTURAS || 2) } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}
const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });
const capturar = async (p, nome, inteira = true) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.evaluate(() => document.fonts.ready);
  // a página inteira, vista do topo: o que é sticky (a coluna da Configuração) fica no lugar dele, e não onde a rolagem o deixou;
  // sem `inteira`, só o que está à vista, onde a rolagem está (a barra do topo que volta, #232)
  if (inteira) await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
};
const textos = async (l) => (await l.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
// a seção Praças e a seção Card (#74)
const PRACAS = '.cfg-secao[aria-labelledby="cfg-pracas"]';
const CARD = '.cfg-secao[data-secao="card"]';
// a linha de estado do grupo, sem o " · mudar no computador" do celular (conferido à parte)
const resumo = async (p, secao = PRACAS) => (await p.locator(`${secao} .cfg-estado`).textContent()).replace(/(?: · )?mudar no computador$/, '').trim();
/** A `Conta` ao lado do título da seção: a contagem fica só ali, não repete na linha de estado nem no topo da página. */
const conta = async (p, secao) => (await p.locator(`${secao} .hoje-bloco-cabeca .prod-conta`).textContent()).trim();
// o cartão resolvido fecha a vaga (#261): os que estão saindo ficam de fora (:not(.saindo .cfg-exc))
const excecoes = (p, secao = PRACAS) => textos(p.locator(`${secao} .cfg-exc:not(.saindo .cfg-exc) .cfg-exc-texto strong`));
const barra = async (p) => ((await p.locator('.cfg-barra').count()) ? (await p.locator('.cfg-barra-n').textContent()).trim() : '');
const regra = (p, sigla) => p.locator(`.cfg-praca[data-sigla="${sigla}"]`);
/** #560: a caixa de chips do campo (o campo é a entrada dela, pelo rótulo), os chips à vista e trocar todos: o Backspace
    no campo vazio tira o último, e o Enter cria cada um. */
const caixaDeChips = (entrada) => entrada.locator('xpath=ancestor::div[contains(@class, "chips")][1]');
const chipsDe = (entrada) => caixaDeChips(entrada).locator('.key').evaluateAll((ks) => ks.map((k) => k.textContent.trim()));
async function trocarChips(entrada, palavras) {
  while (await caixaDeChips(entrada).locator('.key').count()) await entrada.press('Backspace');
  for (const w of palavras) {
    await entrada.fill(w);
    await entrada.press('Enter');
  }
}
/** Cola o texto no campo (o evento de colar do navegador, com a área de transferência dele). */
const colar = (entrada, texto) =>
  entrada.evaluate((el, t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, texto);
const ordem = (p) => p.locator('.cfg-praca').evaluateAll((ls) => ls.map((l) => l.dataset.sigla));

/** O nome de quem tem o foco dentro da página da Configuração; vazio, com o foco fora dela. */
const focoNaPagina = (p) => p.evaluate(() => (document.activeElement?.closest('main.cfg') ? document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent.trim() : ''));

async function noComputador(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecar(app, { excecoes: false });
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '' });
  assert.equal(await fundoEscuro(p), tema === 'dark');

  // o item no menu do perfil
  await p.locator('.perfil-botao').click();
  const item = p.locator('.perfil-painel .perfil-link', { hasText: 'Configuração' });
  await item.waitFor();
  await capturar(p, `01-menu-${nome}`);
  await item.click();
  // a Configuração por assunto (#218): abre na primeira página da coluna, as Preferências; as praças ficam em "Trello e praças"
  await p.locator('.cfg-coluna .cfg-pag[aria-current="page"]', { hasText: 'Preferências' }).waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao');
  assert.deepEqual(await textos(p.locator('.cfg-coluna .cfg-pag-nome')), ['Preferências', 'Pendências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Filmes', 'Trello e praças', 'Teams', 'Sistema']);
  await p.locator('.cfg-coluna .cfg-pag', { hasText: 'Trello e praças' }).click();
  await p.locator('.cfg-praca').first().waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/trello');
  assert.equal(await conta(p, PRACAS), '6');
  // o resumo da página volta, como no protótipo: o estado e as partes (o quadro, as praças, os campos)
  assert.match(await p.locator('.cfg-resumo').textContent(), /6 praças/);

  // tudo ligado: a tela quase vazia, só a linha de estado e as regras; sem barra
  assert.equal(await resumo(p), 'tudo ligado');
  assert.equal(await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).count(), 0);
  assert.deepEqual(await ordem(p), ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN']);
  assert.deepEqual(await textos(regra(p, 'G5').locator('.cfg-regra > *')), ['G5', 'quando a claquete não diz', 'também REDE, MG, DF, PE', 'FESTA 3/11 → G5']);
  // #282: os Filmes e os VTs, praças sem opção no Trello, com a regra delas e a marca; os VTs antes do RJ. #560: o nome
  // antes da regra, e o selo e o exemplo com as letras
  assert.deepEqual(await textos(regra(p, 'FILMES').locator('.cfg-regra > *')), ['Filmes', 'tem a etiqueta FILMES ou FILME', 'FESTA 3/11 + FILMES → FI']);
  assert.deepEqual(await textos(regra(p, 'VTS').locator('.cfg-regra > *')), ['VTs', 'começa com VT ou RIO VT', 'VT FESTA 3/11 → VT']);
  assert.deepEqual(await textos(p.locator(`${PRACAS} .cfg-praca .cfg-sigla`)), ['G5', 'FI', 'VT', 'RJ', 'SP', 'IN']);
  assert.deepEqual(await textos(p.locator('.cfg-praca .cfg-marca.sem-opcao')), ['sem opção no Trello', 'sem opção no Trello']);
  // nada sobreposto na ponta da linha: o "padrão" e o "regra" da G5 lado a lado (ou um embaixo do outro), em toda largura
  for (const largura of [1440, 1100, 900]) {
    await p.setViewportSize({ width: largura, height: 1000 });
    const caixas = await regra(p, 'G5').locator('.cfg-marcas > *').evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })));
    const sobrepostas = caixas.some((a, i) => caixas.some((b, j) => j > i && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5));
    assert.ok(caixas.length === 2 && !sobrepostas, `a ${largura} px, o "padrão" e o "regra" da G5 sem sobreposição (${JSON.stringify(caixas)})`);
    const linha = await regra(p, 'G5').locator('.cfg-praca-linha').evaluate((l) => l.getBoundingClientRect().right);
    assert.ok(caixas.every((c) => c.r <= linha + 0.5), `a ${largura} px, nada passa da linha`);
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  assert.deepEqual(await textos(regra(p, 'RJ').locator('.cfg-regra > *')), ['Rio', 'começa com RIO', 'RIO FESTA 3/11 → RJ']);
  // #560: a IN vem do campo Praça do card no Trello, sem o "também" nem o exemplo da claquete
  assert.deepEqual(await textos(regra(p, 'IN').locator('.cfg-regra > *')), ['Internacional', 'a praça do campo Praça do card no Trello']);
  assert.equal(await regra(p, 'G5').locator('.cfg-marca.padrao').count(), 1);
  assert.equal(await barra(p), '');
  await semRolagemDeLado(p, `computador ${nome}, tudo ligado`);
  await capturar(p, `02-tudo-ligado-${nome}`);
  // o "?" explica
  await p.locator(`${PRACAS} .cfg-ajuda button`).click();
  assert.match(await p.locator('.cfg-ajuda-texto').textContent(), /liga pelo nome/);
  await capturar(p, `02b-ajuda-${nome}`);
  await p.keyboard.press('Escape');
  // ver tudo: cada ligação e como foi ligada
  await p.locator(`${PRACAS} .cfg-ver-tudo`).click();
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="SP.entrada"] > span')), ['Entrada', 'SP ENTRADA', 'achado pelo nome · trocar']);
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="campo"] > span')), ['Campo Praça', 'Praça', 'achado pelo nome · trocar']);
  await capturar(p, `02c-ver-tudo-${nome}`);
  await p.locator(`${PRACAS} .cfg-ver-tudo`).click();

  // com exceções: a G5 nas listas do RJ (à mão, dividida) e a saída de IN em dobro
  await recomecar(app, { excecoes: true });
  await p.reload();
  await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).first().waitFor();
  assert.equal(await resumo(p), '1 em dobro · 2 à mão');
  assert.deepEqual(await excecoes(p), ['G5 usa as listas do Rio', 'IN: duas listas de saída']);
  assert.deepEqual(await textos(p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc) .cfg-exc-texto span`)), ['ligada à mão · dividida com RJ', '"IN ENTREGUE" e "IN ENTREGUE (2025)". Qual vale?']);
  assert.equal(await regra(p, 'G5').locator('.cfg-marca.mao').count(), 1);
  await semRolagemDeLado(p, `computador ${nome}, com exceções`);
  await capturar(p, `03-com-excecoes-${nome}`);

  // ligar à mão: Escolher a saída de IN
  await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`, { hasText: 'IN: duas' }).locator('.botao', { hasText: 'Escolher' }).click();
  const escolher = p.locator('.cfg-escolher:not([inert])');
  await escolher.waitFor();
  assert.equal(await escolher.locator('.cfg-escolher-titulo').textContent(), 'Saída de IN');
  // os dois que o nome achou vêm primeiro; a lista arquivada não aparece; a que já é de outra praça diz de quem é
  assert.deepEqual((await textos(escolher.locator('li .n'))).slice(0, 2), ['IN ENTREGUE', 'IN ENTREGUE (2025)']);
  assert.ok(!(await textos(escolher.locator('li .n'))).includes('SP ENTRADA 2024'));
  assert.deepEqual(await textos(escolher.locator('li', { hasText: 'RIO ENTRADA' }).locator('.nota')), ['é a entrada de G5']);
  await escolher.locator('input').fill('in e');
  assert.equal(await escolher.locator('li button').count(), 3);
  await capturar(p, `04-ligar-a-mao-${nome}`);
  await escolher.locator('li button', { hasText: /^IN ENTREGUE$/ }).click();
  await escolher.waitFor({ state: 'detached' });
  assert.deepEqual(await excecoes(p), ['G5 usa as listas do Rio', 'IN usa "IN ENTREGUE" na saída']);
  assert.equal(await resumo(p), 'tudo ligado · 3 à mão');
  assert.equal(await barra(p), '1 mudança');

  // as regras editáveis: SP também termina em PAULISTA; o RJ é arrastado para depois de SP
  await regra(p, 'SP').locator('.cfg-ed.regra').click();
  const editor = regra(p, 'SP').locator('.cfg-editor');
  await editor.waitFor();
  await trocarChips(editor.getByLabel('Palavras da regra'), ['SP', 'PAULISTA']);
  assert.deepEqual(await textos(regra(p, 'SP').locator('.cfg-ed.regra')), ['termina em SP ou PAULISTA']);
  await regra(p, 'RJ').locator('.cfg-alca').dragTo(regra(p, 'SP'));
  // o arrastar do HTML (o Chromium do Playwright arrasta); as setas na alça são o mesmo caminho pelo teclado
  const arrastou = (await ordem(p)).indexOf('SP') < (await ordem(p)).indexOf('RJ');
  if (!arrastou) await regra(p, 'RJ').locator('.cfg-alca').press('ArrowDown');
  assert.deepEqual(await ordem(p), ['G5', 'FILMES', 'VTS', 'SP', 'RJ', 'IN']);
  // a ordem vale no exemplo: "RIO FESTA 3/11" continua do Rio (a regra do começo não bate com a do fim)
  assert.deepEqual(await textos(regra(p, 'RJ').locator('.cfg-exemplo')), ['RIO FESTA 3/11 → RJ']);
  assert.equal(await barra(p), '3 mudanças');
  await semRolagemDeLado(p, `computador ${nome}, regras editadas`);
  await capturar(p, `05-regras-editadas-${nome}`);

  // conferir com erro: RJ passa a terminar em SP, que já é de SP. Nada é salvo (#560: a IN não serve, a regra pela
  // claquete dela é lida "pelo campo do card")
  await regra(p, 'SP').locator('.cfg-editor .botao', { hasText: 'Pronto' }).click();
  await regra(p, 'RJ').locator('.cfg-ed.regra').click();
  await escolherNoBalao(regra(p, 'RJ').getByRole('button', { name: 'De onde vem a praça' }), 'fim');
  await trocarChips(regra(p, 'RJ').locator('.cfg-editor').getByLabel('Palavras da regra'), ['RIO', 'SP']);
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Não dá para salvar' }).waitFor();
  assert.deepEqual(await textos(dialogo.locator('.cfg-checks li.erro')), ['RJ: termina em RIO ou SP"SP" já é a regra de SP. Use outra palavra.']);
  assert.equal(await dialogo.locator('.botao.primario').isDisabled(), true);
  await capturar(p, `06-conferir-erro-${nome}`);
  await dialogo.locator('.botao', { hasText: 'Voltar' }).click();
  const eu0 = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(eu0.pracas.map((x) => x.sigla), ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN'], 'nada foi salvo');
  await escolherNoBalao(regra(p, 'RJ').getByRole('button', { name: 'De onde vem a praça' }), 'comeco');
  await trocarChips(regra(p, 'RJ').locator('.cfg-editor').getByLabel('Palavras da regra'), ['RIO']);
  await regra(p, 'RJ').locator('.cfg-editor .botao', { hasText: 'Pronto' }).click();
  assert.equal(await barra(p), '3 mudanças');

  // conferir certo: o que muda; salvar vale na hora
  await p.locator('.cfg-barra-salvar').click();
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  const linhasDoQueMuda = await dialogo.locator('.cfg-muda tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim()).filter(Boolean).join(' | ')));
  assert.deepEqual(linhasDoQueMuda, [
    'Ordem | G5, FILMES, VTS, RJ, SP, IN | G5, FILMES, VTS, SP, RJ, IN',
    'SP: regra | termina em SP | termina em SP ou PAULISTA',
    'IN: saída | — | IN ENTREGUE (à mão)',
  ]);
  await capturar(p, `07-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await p.locator('.cfg-modal').count(), 0);
  assert.equal(await barra(p), '');
  await p.waitForTimeout(600);
  assert.match(await focoNaPagina(p), /./, 'salvo, o foco fica na página, não cai no corpo');
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(eu.pracas.map((x) => x.sigla), ['G5', 'FILMES', 'VTS', 'SP', 'RJ', 'IN']);
  assert.deepEqual(eu.pracas.find((x) => x.sigla === 'SP').regra, { onde: 'fim', palavras: ['SP', 'PAULISTA'] });
  await p.reload();
  await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).first().waitFor();
  assert.equal(await resumo(p), 'tudo ligado · 3 à mão');
  assert.deepEqual(await ordem(p), ['G5', 'FILMES', 'VTS', 'SP', 'RJ', 'IN']);
  await capturar(p, `08-salvo-${nome}`);

  assert.deepEqual(erros, [], `computador ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: computador ${nome}${arrastou ? '' : ' (a ordem foi pelas setas: o arrastar não pegou)'}: menu → tudo ligado (?, ver tudo) → exceções → ligar à mão → regras e ordem com a barra → conferir com erro (nada salvo) → conferir e salvar, vale na hora`);
}

async function novaPraca(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecar(app, { excecoes: false });
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  await p.locator('.cfg-praca').first().waitFor();
  assert.equal(await resumo(p), 'tudo ligado');

  // + Nova praça: a sigla (as palavras da regra seguem a sigla), o nome; as listas ligam pelo nome
  await p.locator('.cfg-mais .botao-texto', { hasText: '+ Nova praça' }).click();
  const linha = p.locator('.cfg-praca.nova');
  await linha.waitFor();
  assert.equal(await p.locator('.cfg-mais').count(), 0, 'uma praça nova por vez');
  await linha.getByLabel('Sigla da praça nova').fill('sp');
  assert.equal(await linha.getByLabel('Sigla da praça nova').inputValue(), 'SP');
  assert.deepEqual(await chipsDe(linha.getByLabel('Palavras da regra')), ['SP']);
  await trocarChips(linha.getByLabel('Palavras da regra'), ['PAULISTA']);
  assert.equal(await barra(p), '1 mudança');
  // a sigla repetida: a conferência recusa e nada é salvo
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Não dá para salvar' }).waitFor();
  assert.ok((await textos(dialogo.locator('.cfg-checks li.erro strong'))).includes('Sigla SP'));
  assert.equal(await dialogo.locator('.botao.primario').isDisabled(), true);
  await dialogo.locator('.botao', { hasText: 'Voltar' }).click();

  await linha.getByLabel('Sigla da praça nova').fill('MG');
  await trocarChips(linha.getByLabel('Palavras da regra'), ['MG']);
  await linha.getByLabel('Nome da praça nova').fill('Minas');
  assert.deepEqual(await textos(linha.locator('.cfg-exemplo')), ['FESTA 3/11 MG → MG']);
  // a G5 também lia MG: o exemplo dela continua dela
  assert.deepEqual(await textos(regra(p, 'G5').locator('.cfg-exemplo')), ['FESTA 3/11 → G5']);
  assert.deepEqual(await textos(p.locator('.cfg-n8n strong')), ['O n8n ainda não conhece MG']);
  assert.match(await p.locator('.cfg-n8n').textContent(), /PROMO: UPLOAD ROTEIROS · BATCH: TRELLO CARDS → DB · PROMO: DB · PROMO: CLAQUETES DUPLICADAS/);
  assert.equal(await resumo(p), 'tudo ligado');
  assert.equal(await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).count(), 1, 'só o aviso do n8n: entrada e saída ligadas pelo nome');
  await p.locator(`${PRACAS} .cfg-ver-tudo`).click();
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="MG.entrada"] > span')), ['Entrada', 'MG ENTRADA', 'achado pelo nome · trocar']);
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="MG.saida"] > span')), ['Saída', 'MG PRONTO', 'achado pelo nome · trocar']);
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="MG.opcao"] > span')), ['No campo Praça', '—', 'o PROMeiro cria ao salvar · trocar']);
  await p.locator(`${PRACAS} .cfg-ver-tudo`).click();
  await semRolagemDeLado(p, `computador ${nome}, praça nova`);
  await capturar(p, `12-nova-praca-${nome}`);

  // conferir: a contagem das claquetes da fila que mudam de praça, o que muda e o aviso do n8n
  await p.locator('.cfg-barra-salvar').click();
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await textos(dialogo.locator('.cfg-checks li', { hasText: 'Claquetes recentes' }).locator('small')), [
    '1 das 2 claquetes dos últimos 90 dias muda de praça: 1 de G5 para MG.',
  ]);
  assert.deepEqual(await textos(dialogo.locator('.cfg-checks li', { hasText: 'MG: opção' }).locator('small')), ['não existe: o PROMeiro cria "MG" ao salvar.']);
  assert.deepEqual(await textos(dialogo.locator('.cfg-claquetes li')), ['BAILE 3/12 MGG5 → MG']);
  const linhasDoQueMuda = await dialogo.locator('.cfg-muda tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim()).filter(Boolean).join(' | ')));
  assert.deepEqual(linhasDoQueMuda, [
    'Praça nova MG | — | termina em MG · depois de IN',
    'MG: entrada | — | MG ENTRADA',
    'MG: saída | — | MG PRONTO',
    'Campo Praça | G5, SP, RJ, IN | + MG',
  ]);
  // #330: o aviso da Configuração, o mesmo cartão da página Trello e praças
  assert.deepEqual(await textos(dialogo.locator('.cfg-n8n.cfg-exc.problema strong')), ['O n8n ainda não conhece MG']);
  assert.ok(!pedidosAoTrello.some((x) => x.startsWith('POST')), 'nada é criado antes de salvar');
  await capturar(p, `13-nova-praca-conferir-${nome}`);

  // salvar: o PROMeiro cria a opção MG no campo Praça, e vale na hora
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.deepEqual(pedidosAoTrello.filter((x) => x.startsWith('POST')), ['POST /1/customField/cPraca/options']);
  assert.deepEqual(CAMPOS[0].options.map((o) => o.value.text), ['G5', 'SP', 'RJ', 'IN', 'MG']);
  assert.equal(await p.locator('.cfg-praca.nova').count(), 0);
  assert.deepEqual(await ordem(p), ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN', 'MG']);
  assert.deepEqual(await textos(regra(p, 'MG').locator('.cfg-regra > *')), ['Minas', 'termina em MG', 'FESTA 3/11 MG → MG']);
  assert.equal(await resumo(p), 'tudo ligado');
  // o aviso do n8n continua na tela depois de salvar
  assert.deepEqual(await textos(p.locator('.cfg-n8n strong')), ['O n8n ainda não conhece MG']);
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(eu.pracas.map((x) => x.sigla), ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN', 'MG']);
  await capturar(p, `14-nova-praca-salva-${nome}`);
  pedidosAoTrello.length = 0;

  assert.deepEqual(erros, [], `praça nova ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: praça nova ${nome}: + Nova praça → sigla repetida recusada → MG ligada pelo nome, aviso do n8n → conferir com a contagem → salvar cria a opção no Trello`);
}

/* ---------- a seção Card (#74) ---------- */

/** O card volta ao Portainer; `dobro` põe a segunda ALTA na Prioridade e salva a ALTA vazia (ela vira exceção). */
async function recomecarCard(app, { dobro }) {
  CAMPOS[1].options = dobro ? [...PRIORIDADE, ALTA_EM_DOBRO] : [...PRIORIDADE];
  const voltar = Object.fromEntries(Object.keys(CARD_DO_PORTAINER).map((k) => [k, null]));
  await app.mudarConfiguracao({ ...voltar, LIGADO_A_MAO: null, ...(dobro ? { TRELLO_PRIORIDADE_ALTA: '' } : {}) }).antigaFechada;
}
const linhaDoCard = (p, chave) => textos(p.locator(`${CARD} .cfg-tudo-l[data-chave="${chave}"] > span`));
const linhasDoQueMuda = (dialogo) => dialogo.locator('.cfg-muda tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim()).filter(Boolean).join(' | ')));

async function secaoCard(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecarCard(app, { dobro: false });
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  const card = p.locator(CARD);
  await card.waitFor();

  // tudo ligado: só a linha de estado; o "?" explica; o "ver tudo" mostra cada campo e como foi ligado
  assert.equal(await resumo(p, CARD), 'tudo ligado');
  const dasPracas = await resumo(p);
  assert.equal(await card.locator('.cfg-exc:not(.saindo .cfg-exc)').count(), 0);
  assert.equal(await card.locator('.cfg-secao-corpo').count(), 0, 'tudo ligado: a seção fica só com a linha de estado');
  assert.equal(await barra(p), '');
  await card.locator('.cfg-ajuda button').click();
  assert.match(await card.locator('.cfg-ajuda-texto').textContent(), /pelo nome e pelo tipo/);
  await p.keyboard.press('Escape');
  await card.locator('.cfg-ver-tudo').click();
  assert.deepEqual(await linhaDoCard(p, 'card.prioridade'), ['Campo', 'Prioridade', 'achado pelo nome · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade.MEDIA'), ['MÉDIA', 'MÉDIA', 'achado pelo nome · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.bot'), ['BOT', 'BOT', 'achado pelo nome · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.vt'), ['Lista do VT', 'VT', 'achado pelo nome · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.doFilme'), ['Copiados do filme', 'Complexidade, Uso de IA', 'escolhidos · trocar']);
  await semRolagemDeLado(p, `card ${nome}, ver tudo`);
  await card.scrollIntoViewIfNeeded();
  await capturar(p, `20-card-tudo-ligado-${nome}`);
  await card.locator('.cfg-ver-tudo').click();

  // com dobro: a Prioridade tem ALTA duas vezes, e a ALTA está vazia
  await recomecarCard(app, { dobro: true });
  await p.reload();
  await card.locator('.cfg-exc:not(.saindo .cfg-exc)').first().waitFor();
  assert.equal(await resumo(p, CARD), '1 em dobro');
  assert.deepEqual(await excecoes(p, CARD), ['Prioridade: duas opções "ALTA"']);
  assert.deepEqual(await textos(card.locator('.cfg-exc:not(.saindo .cfg-exc) .cfg-exc-texto span')), ['o campo Prioridade tem ALTA duas vezes. Qual vale?']);
  assert.equal(await resumo(p), dasPracas, 'as praças não mudam');
  await semRolagemDeLado(p, `card ${nome}, com dobro`);
  await capturar(p, `21-card-com-dobro-${nome}`);

  // Escolher: as duas ALTA primeiro, cada uma com a posição e a cor no campo
  await card.locator('.cfg-exc:not(.saindo .cfg-exc) .botao', { hasText: 'Escolher' }).click();
  const escolher = p.locator('.cfg-escolher:not([inert])');
  await escolher.waitFor();
  assert.equal(await escolher.locator('.cfg-escolher-titulo').textContent(), 'ALTA no campo Prioridade');
  assert.deepEqual(await textos(escolher.locator('li button')), ['ALTA1ª do campo · vermelha', 'ALTA3ª do campo · laranja', 'MÉDIA2ª do campo · amarela']);
  await capturar(p, `22-card-escolher-${nome}`);
  await escolher.locator('li button', { hasText: '3ª do campo' }).click();
  assert.deepEqual(await excecoes(p, CARD), ['Prioridade ALTA: "ALTA (a 3ª do campo)"']);
  assert.equal(await resumo(p, CARD), 'tudo ligado · 1 à mão');
  assert.equal(await barra(p), '1 mudança');

  // trocar o campo Complexidade: só campos de lista; as opções do campo novo ligam pelo nome, a que falta fica pedindo
  await card.locator('.cfg-ver-tudo').click();
  await card.locator('.cfg-tudo-l[data-chave="card.complexidade"] .botao-texto', { hasText: 'trocar' }).click();
  await escolher.waitFor();
  assert.equal(await escolher.locator('.cfg-escolher-titulo').textContent(), 'Campo Complexidade');
  assert.equal(await escolher.locator('li button', { hasText: 'Projeto' }).isDisabled(), true);
  assert.deepEqual(await textos(escolher.locator('li button', { hasText: 'Redator' }).locator('.nota')), ['é o campo Redator']);
  await escolher.locator('li button', { hasText: 'Complexidade 2026' }).click();
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade'), ['Campo', 'Complexidade 2026', 'ligado à mão · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade.BAIXA'), ['BAIXA', 'BAIXA', 'achado pelo nome · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade.MEDIA'), ['MÉDIA', '—', 'não achado · trocar']);
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade.ALTA'), ['ALTA', 'ALTA', 'achado pelo nome · trocar']);
  assert.deepEqual(await excecoes(p, CARD), ['Prioridade ALTA: "ALTA (a 3ª do campo)"', 'Complexidade: "Complexidade 2026"', 'Complexidade: sem a opção MÉDIA']);
  assert.equal(await resumo(p, CARD), '1 não achado · 2 à mão');
  assert.equal(await barra(p), '5 mudanças');
  await semRolagemDeLado(p, `card ${nome}, trocar o campo`);
  await capturar(p, `23-card-trocar-campo-${nome}`);

  // conferir: o que muda; salvar vale na hora (a configuração viva já tem as opções novas)
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), [
    'Prioridade ALTA | — | ALTA (a 3ª do campo) (à mão)',
    'Complexidade | Complexidade | Complexidade 2026 (à mão)',
    'Complexidade BAIXA | BAIXA | BAIXA',
    'Complexidade MÉDIA | MÉDIA | —',
    'Complexidade ALTA | ALTA | ALTA',
  ]);
  assert.deepEqual(await textos(dialogo.locator('.cfg-checks li.aviso')), ['Complexidade MÉDIAnada ligado: o card de complexidade MÉDIA vai sem ela.']);
  assert.equal(await dialogo.locator('.cfg-claquetes').count(), 0, 'só o card foi conferido');
  await capturar(p, `24-card-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await barra(p), '');
  const env = app.modulos().env;
  assert.deepEqual([env.TRELLO_PRIORIDADE_ALTA, env.TRELLO_CAMPO_COMPLEXIDADE, env.TRELLO_COMPLEXIDADE_OPCOES], ['pAlta2', 'cCx2', 'yBaixa,,yAlta']);
  await p.reload();
  await card.locator('.cfg-exc:not(.saindo .cfg-exc)').first().waitFor();
  assert.deepEqual(await excecoes(p, CARD), ['Prioridade ALTA: "ALTA (a 3ª do campo)"', 'Complexidade: "Complexidade 2026"', 'Complexidade: sem a opção MÉDIA']);
  assert.equal(await resumo(p), dasPracas, 'salvar o card não mexe nas praças');
  assert.deepEqual([...new Set(pedidosAoTrello.map((x) => x.split(' ')[0]))], ['GET'], 'o card só lê o Trello');

  assert.deepEqual(erros, [], `card ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: card ${nome}: tudo ligado (?, ver tudo) → ALTA em dobro → escolher → trocar o campo Complexidade limpa as opções → conferir e salvar, vale na hora`);
}

async function cardNoCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/trello' });
  const card = p.locator(CARD);
  await card.locator('.cfg-exc:not(.saindo .cfg-exc)').first().waitFor();
  assert.equal(await resumo(p, CARD), '1 não achado · 2 à mão');
  assert.deepEqual(await excecoes(p, CARD), ['Prioridade ALTA: "ALTA (a 3ª do campo)"', 'Complexidade: "Complexidade 2026"', 'Complexidade: sem a opção MÉDIA']);
  // só consulta: nada de Escolher, desfazer ou trocar
  assert.equal(await card.locator('.cfg-exc:not(.saindo .cfg-exc) button').count(), 0);
  await card.locator('.cfg-ver-tudo').tap();
  assert.deepEqual(await linhaDoCard(p, 'card.complexidade.MEDIA'), ['MÉDIA', '—', 'não achado']);
  assert.equal(await card.locator('.cfg-tudo button').count(), 0);
  await semRolagemDeLado(p, `card no celular ${nome}`);
  await card.scrollIntoViewIfNeeded();
  await capturar(p, `25-card-celular-${nome}`);
  assert.deepEqual(erros, [], `card no celular ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: card no celular ${nome}: a linha de estado, as exceções e o ver tudo, só consulta`);
}

/* ---------- a seção Filmes (#75) ---------- */

const FILMES = '.cfg-secao[data-secao="filmes"]';
/** Os filmes voltam ao Portainer; `excecao` põe o Domingo Maior no cadastro (sem etiqueta com o nome dele). */
async function recomecarFilmes(app, { excecao }) {
  sessoesDoCadastro.splice(0, sessoesDoCadastro.length, ...SESSOES, ...(excecao ? ['Domingo Maior'] : []));
  const voltar = Object.fromEntries([...Object.keys(FILMES_DO_PORTAINER), 'FILMES_INTERVALO_MS', 'FILMES_TEMPO_MS'].map((k) => [k, null]));
  await app.mudarConfiguracao({ ...voltar, LIGADO_A_MAO: null }).antigaFechada;
}
// a página Filmes (#218): para onde vai o card (as ligações em linhas), as sessões agrupadas pela etiqueta e a leitura
const SESSOES_DOS_FILMES = '.cfg-secao[data-secao="sessoes"]';
const PREVIA = '.cfg-secao[data-secao="previa"]';
const linhaDosFilmes = (p, chave) => textos(p.locator(`.cfg-tudo-l[data-chave="${chave}"] > span`));
const ligacaoDosFilmes = (p, chave) => textos(p.locator(`${FILMES} .cfg-lig[data-chave="${chave}"] .cfg-lig-texto > *`));
/** As sessões de cada grupo: { 'pelo nome': ['Corujão → CORUJAO', …], 'DOM. MAIOR': ['Domingo Maior'] } */
const gruposDasSessoes = (p) =>
  p.locator(`${SESSOES_DOS_FILMES} .cfg-grupo-sessoes`).evaluateAll((gs) => Object.fromEntries(gs.map((g) => [g.dataset.grupo, [...g.querySelectorAll('.cfg-sessao')].map((x) => x.textContent.replace(/\s+/g, ' ').trim())])));
const pracaDosFilmes = async (p) => [await valorDoBalao(p.locator(`${FILMES} .cfg-filmes-praca`))];

async function secaoFilmes(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecarFilmes(app, { excecao: false });
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/filmes' });
  const filmes = p.locator(FILMES);
  await filmes.waitFor();

  // tudo ligado: a linha de estado e a praça dos cards (a opção do Portainer é a da G5); sem exceção e sem barra
  assert.equal(await resumo(p, FILMES), '4 sessões · tudo ligado');
  assert.deepEqual(await pracaDosFilmes(p), ['G5']);
  // as praças da tela: as salvas com opção no Trello, na ordem delas (com a MG, quando o passo da praça nova rodou antes),
  // ou as de fábrica. #411: o cenário roda também sozinho (SO=secaoFilmes) e não conta com o que os outros salvaram
  const salvas = app.modulos().env.PRACAS;
  const comOpcao = salvas ? JSON.parse(salvas).filter((x) => !x.semOpcao).map((x) => x.sigla) : ['G5', 'RJ', 'SP', 'IN'];
  assert.deepEqual(await opcoesDoBalao(filmes.locator('.cfg-filmes-praca')), comOpcao);
  assert.equal(await filmes.locator('.cfg-exc:not(.saindo .cfg-exc)').count(), 0);
  assert.equal(await barra(p), '');
  await filmes.locator('.cfg-ajuda button').click();
  assert.match(await filmes.locator('.cfg-ajuda-texto').textContent(), /cadastro de atrações/);
  await p.keyboard.press('Escape');
  await semRolagemDeLado(p, `filmes ${nome}, tudo ligado`);
  await filmes.scrollIntoViewIfNeeded();
  await capturar(p, `30-filmes-tudo-ligado-${nome}`);
  // tudo à vista (#218): a lista e a etiqueta de todos, as sessões agrupadas pela etiqueta e a leitura da prévia
  assert.deepEqual(await ligacaoDosFilmes(p, 'filmes.lista'), ['Lista dos cards', 'FILMES · achada pelo nome']);
  assert.deepEqual(await ligacaoDosFilmes(p, 'filmes.etiqueta'), ['Etiqueta de todos', 'FILME · achada pelo nome']);
  const grupos = await gruposDasSessoes(p);
  assert.deepEqual(Object.keys(grupos), ['pelo nome']);
  assert.ok(grupos['pelo nome'].includes('Corujão → CORUJAO'), grupos['pelo nome'].join(', '));
  assert.ok(grupos['pelo nome'].includes('Sessão da Tarde → SESSÃO DA TARDE'), grupos['pelo nome'].join(', '));
  assert.deepEqual(await linhaDosFilmes(p, 'filmes.pausa'), ['Pausa entre páginas', 's', 'padrão']);
  assert.equal(await p.getByLabel('Pausa entre páginas, em segundos').getAttribute('placeholder'), '2,5');
  assert.deepEqual(await linhaDosFilmes(p, 'filmes.espera'), ['Espera por página', 's', 'padrão']);
  // a lupa do topo busca na página: a sessão, pela etiqueta
  await p.keyboard.press('/');
  await p.keyboard.type('coruj');
  assert.deepEqual(await gruposDasSessoes(p), { 'pelo nome': ['Corujão → CORUJAO'] });
  await capturar(p, `31-filmes-busca-${nome}`);
  await p.keyboard.press('Escape');
  assert.equal((await gruposDasSessoes(p))['pelo nome'].length, 4);

  // a sessão nova no cadastro, sem etiqueta com o nome dela (#232): não pede nada nem conta na bolinha; fica no grupo
  // "sem etiqueta própria" (o card dela vai só com a de todos)
  await recomecarFilmes(app, { excecao: true });
  await p.reload();
  await p.locator(`${SESSOES_DOS_FILMES} .cfg-grupo-sessoes[data-grupo="sem etiqueta própria"]`).waitFor();
  assert.equal(await resumo(p, FILMES), '5 sessões · tudo ligado · 1 sem etiqueta própria');
  assert.deepEqual(await excecoes(p, FILMES), []);
  assert.deepEqual((await gruposDasSessoes(p))['sem etiqueta própria'], ['Domingo Maior']);
  assert.equal(await p.locator('.cfg-pag[data-pagina="filmes"] .cfg-pag-n').count(), 0, 'a bolinha dos Filmes não conta a sessão sem etiqueta');
  await semRolagemDeLado(p, `filmes ${nome}, sessão sem etiqueta`);
  await p.locator(SESSOES_DOS_FILMES).scrollIntoViewIfNeeded();
  await capturar(p, `32-filmes-sessao-sem-etiqueta-${nome}`);

  // Escolher (pela pílula da sessão): as etiquetas do quadro, cada uma com a cor e de quem já é
  await p.locator(`${SESSOES_DOS_FILMES} .cfg-sessao`, { hasText: 'Domingo Maior' }).click();
  const escolher = p.locator('.cfg-escolher:not([inert])');
  await escolher.waitFor();
  assert.equal(await escolher.locator('.cfg-escolher-titulo').textContent(), 'Etiqueta de Domingo Maior');
  assert.deepEqual(await textos(escolher.locator('li button', { hasText: 'SUPERCINE' }).locator('.nota')), ['é a de Supercine · azul']);
  assert.equal(await escolher.locator('li button', { hasText: 'IGNORAR' }).count(), 0, 'a IGNORAR não é etiqueta de sessão (#214)');
  await capturar(p, `33-filmes-escolher-${nome}`);
  await escolher.locator('li button', { hasText: 'DOM. MAIOR' }).click();
  // ligada à mão, a sessão sai das que pedem você e entra no grupo da etiqueta dela
  assert.deepEqual(await excecoes(p, FILMES), []);
  assert.deepEqual((await gruposDasSessoes(p))['DOM. MAIOR'], ['Domingo Maior']);
  assert.equal(await resumo(p, FILMES), '5 sessões · tudo ligado · 1 à mão');
  await p.locator(SESSOES_DOS_FILMES).scrollIntoViewIfNeeded();
  await capturar(p, `33b-filmes-sessoes-agrupadas-${nome}`);
  // a praça dos cards e a pausa da leitura
  await escolherNoBalao(filmes.locator('.cfg-filmes-praca'), 'SP');
  assert.deepEqual(await pracaDosFilmes(p), ['SP']);
  await p.getByLabel('Pausa entre páginas, em segundos').fill('5');
  assert.deepEqual(await linhaDosFilmes(p, 'filmes.pausa'), ['Pausa entre páginas', 's', 'padrão: 2,5 s']);
  assert.equal(await barra(p), '3 mudanças');

  // conferir: o que muda; salvar vale na hora
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), [
    'Praça dos cards de filme | G5 | SP',
    'Etiqueta de Domingo Maior | — | DOM. MAIOR (à mão)',
    'Pausa entre páginas | 2,5 s (padrão) | 5 s',
  ]);
  await capturar(p, `34-filmes-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await barra(p), '');
  const env = app.modulos().env;
  assert.equal(env.TRELLO_FILMES_PRACA, 'SP');
  assert.match(env.TRELLO_FILMES_ETIQUETAS_SESSAO, /(^|,)Domingo Maior=eDom(,|$)/);
  assert.equal(env.FILMES_INTERVALO_MS, '5000');
  // o card de filme criado agora já vai com a opção de SP no campo Praça
  assert.equal(app.modulos().trello.config.filmes.praca, 'oSP');
  await p.reload();
  await p.locator(`${SESSOES_DOS_FILMES} .cfg-grupo-sessoes[data-grupo="DOM. MAIOR"]`).waitFor();
  assert.deepEqual((await gruposDasSessoes(p))['DOM. MAIOR'], ['Domingo Maior']);
  assert.deepEqual(await pracaDosFilmes(p), ['SP']);
  assert.deepEqual([...new Set(pedidosAoTrello.map((x) => x.split(' ')[0]))], ['GET'], 'os filmes só leem o Trello');

  assert.deepEqual(erros, [], `filmes ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: filmes ${nome}: tudo ligado (praça, ?, as sessões agrupadas, a lupa) → sessão sem etiqueta própria não conta (#232) → escolher (vai para o grupo da etiqueta) → praça e pausa → conferir e salvar, vale na hora`);
}

/* ---------- o espelho no Teable (#315, a página Filmes) ---------- */

const ESPELHO = '.cfg-secao[data-secao="espelho-dos-filmes"]';
const linhaDoEspelho = (p, id) => textos(p.locator(`${ESPELHO} [data-espelho="${id}"] .cfg-lig-texto > *`));
/** Escreve o nome no campo do espelho e sai dele (guarda ao sair, como o campo da ficha do filme). */
async function nomeNoEspelho(p, id, nome) {
  const campo = p.locator(`${ESPELHO} [data-espelho="${id}"] input`);
  await campo.fill(nome);
  await campo.press('Enter');
}

async function espelhoDosFilmes(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await app.mudarConfiguracao({ TEABLE_FILMES_CAMPO_PROJETO: null, TEABLE_FILMES_CAMPO_SAIDA: null }).antigaFechada;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/filmes' });
  const secao = p.locator(ESPELHO);
  await secao.locator('[data-espelho="projeto"]').waitFor();
  // não ligado: nada vai ao Teable; o nome sugerido no campo vazio
  assert.equal(await resumo(p, ESPELHO), 'desligado: nada vai ao Teable');
  assert.deepEqual(await linhaDoEspelho(p, 'projeto'), ['Projeto', '— · desligado']);
  assert.equal(await secao.locator('[data-espelho="projeto"] input').getAttribute('placeholder'), 'projeto_promeiro');
  await secao.scrollIntoViewIfNeeded();
  await semRolagemDeLado(p, `espelho ${nome}, não ligado`);
  await capturar(p, `33-espelho-nao-ligado-${nome}`, false);

  // a conferência: o campo de fórmula não liga, e o erro fica embaixo do campo
  await nomeNoEspelho(p, 'projeto', 'projeto da formula');
  await secao.locator('[data-espelho="projeto"] .apelido-erro').waitFor();
  assert.match(await secao.locator('[data-espelho="projeto"] .apelido-erro').textContent(), /não é de texto \(é fórmula\)/);
  assert.equal(await resumo(p, ESPELHO), 'desligado: nada vai ao Teable');
  await capturar(p, `34-espelho-recusado-${nome}`, false);

  // ligados pelo nome (sem caixa): o nome como está no Teable, e o resumo
  await nomeNoEspelho(p, 'projeto', 'PROJETO_PROMEIRO');
  await p.waitForFunction((s) => document.querySelector(s)?.textContent.includes('só o Projeto vai ao Teable'), `${ESPELHO} .cfg-estado`);
  await nomeNoEspelho(p, 'saida', 'saida_promeiro');
  await p.waitForFunction((s) => document.querySelector(s)?.textContent.includes('o Projeto e o Output vão ao Teable'), `${ESPELHO} .cfg-estado`);
  assert.deepEqual(await linhaDoEspelho(p, 'projeto'), ['Projeto', 'projeto_promeiro · recebe o espelho']);
  assert.deepEqual(await linhaDoEspelho(p, 'saida'), ['Output', 'saida_promeiro · recebe o espelho']);
  await semRolagemDeLado(p, `espelho ${nome}, ligado`);
  await capturar(p, `35-espelho-ligado-${nome}`, false);
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular: só consulta
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema }, { hash: '#/configuracao/filmes' });
  const noCel = cel.p.locator(ESPELHO);
  await noCel.locator('[data-espelho="saida"]').waitFor();
  assert.equal(await noCel.locator('input').count(), 0, 'no celular, o espelho só se lê');
  assert.deepEqual(await linhaDoEspelho(cel.p, 'saida'), ['Output', 'saida_promeiro · recebe o espelho']);
  await noCel.scrollIntoViewIfNeeded();
  await semRolagemDeLado(cel.p, `espelho no celular ${nome}`);
  await capturar(cel.p, `36-espelho-celular-${nome}`, false);
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  await app.mudarConfiguracao({ TEABLE_FILMES_CAMPO_PROJETO: null, TEABLE_FILMES_CAMPO_SAIDA: null }).antigaFechada;
  console.log(`ok: o espelho no Teable ${nome}: desligado, a fórmula recusada, ligado pelo nome; no celular, só consulta`);
}

/* ---------- os pôsteres das prévias (a seção Filmes) ---------- */
/** Um PNG de 1 × 1 de verdade (a assinatura confere no servidor), com a cor de cada filme. */
const pngDe = (cor) => {
  const { deflateSync, crc32 } = require('node:zlib');
  const pedaco = (tipo, dados) => {
    const t = Buffer.concat([Buffer.from(tipo, 'latin1'), dados]);
    const n = Buffer.alloc(4);
    n.writeUInt32BE(dados.length);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc32(t) >>> 0);
    return Buffer.concat([n, t, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pedaco('IHDR', ihdr), pedaco('IDAT', deflateSync(Buffer.from([0, ...cor]))), pedaco('IEND', Buffer.alloc(0))]);
};
/** O pacote: três filmes inventados e uma linha sem registro (fica de fora). */
async function pacoteDePosteres() {
  const JSZip = require(join(RAIZ, 'node_modules', 'jszip'));
  const zip = new JSZip();
  const filmes = [
    ['recFilmeAzul001', 'O Céu Azul', 2019, [40, 90, 200]],
    ['recFilmeVerde02', 'Mata Verde', 2021, [40, 160, 90]],
    ['recFilmeOcre003', 'Areia Quente', null, [200, 150, 60]],
  ];
  zip.file('posteres.json', JSON.stringify([...filmes.map(([rec, titulo, ano]) => ({ rec, titulo, ano, arquivo: `posteres/${rec}.png`, previa: 'PREVIA_INVENTADA.pdf' })), { rec: '', titulo: 'Sem Registro', arquivo: 'posteres/x.png' }]));
  for (const [rec, , , cor] of filmes) zip.file(`posteres/${rec}.png`, pngDe(cor));
  return zip.generateAsync({ type: 'nodebuffer' });
}
const RESUMO_DOS_POSTERES_NOVOS = '3 pôsteres no pacote · nenhum filme tem pôster no PROMeiro ainda · 1 linha ficou de fora';
const RESUMO_DOS_POSTERES_QUE_TROCAM = '3 pôsteres no pacote · 3 filmes já têm pôster no PROMeiro, que vão ser trocados · 1 linha ficou de fora';
let posteresJaGravados = false;
async function posteresDaPrevia(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/filmes' });
  const bloco = p.locator(`${PREVIA} .cfg-posteres`);
  await bloco.waitFor();
  // o mesmo filme já com pôster no PROMeiro (numa segunda volta, a primeira já gravou os três): a prévia diz que troca
  await bloco.locator('input[type="file"]').setInputFiles({ name: 'pacote-posteres.zip', mimeType: 'application/zip', buffer: await pacoteDePosteres() });
  await bloco.locator('.cfg-posteres-grade li').first().waitFor();
  assert.equal(await bloco.locator('.cfg-posteres-grade li').count(), 3);
  // as miniaturas abrem (o endereço de cada imagem continua valendo depois do modo estrito do React)
  await p.waitForFunction(() => [...document.querySelectorAll('.cfg-posteres-grade img')].every((i) => i.complete && i.naturalWidth > 0));
  const resumo = (await bloco.locator('.cfg-posteres-resumo .cfg-teams-estado').textContent()).trim();
  assert.equal(resumo, posteresJaGravados ? RESUMO_DOS_POSTERES_QUE_TROCAM : RESUMO_DOS_POSTERES_NOVOS);
  // a busca do pacote (a BuscaNaLupa de todas as listas)
  await bloco.getByLabel('Buscar filme no pacote').fill('ceu');
  assert.deepEqual(await textos(bloco.locator('.cfg-posteres-nome')), ['O Céu Azul']);
  await bloco.getByLabel('Buscar filme no pacote').fill('');
  await semRolagemDeLado(p, `pôsteres ${nome}, prévia`);
  const vaos = await bloco.locator('.cfg-posteres-previa').evaluate((b) => [...b.children].slice(1).map((c, i) => Math.round(c.getBoundingClientRect().top - b.children[i].getBoundingClientRect().bottom)));
  assert.ok(vaos.every((v) => v >= 10), `pôsteres ${nome}: as partes da prévia separadas (${vaos.join(', ')} px)`);
  await bloco.scrollIntoViewIfNeeded();
  await capturar(p, `35-filmes-posteres-previa-${nome}`);
  await bloco.locator('.botao.primario', { hasText: 'Gravar 3 pôsteres' }).click();
  await bloco.locator('.cfg-teams-estado', { hasText: '3 pôsteres gravados no PROMeiro.' }).waitFor();
  await capturar(p, `36-filmes-posteres-gravados-${nome}`);
  // os Filmes passam a ler a cópia
  const servido = await p.evaluate(async () => {
    const r = await fetch('/api/filmes/poster/recFilmeVerde02');
    return { status: r.status, tipo: r.headers.get('content-type') };
  });
  assert.deepEqual(servido, { status: 200, tipo: 'image/png' });
  // o mesmo pacote de novo, com os três já gravados: a prévia diz que troca (na conferência, que tem uma volta só, é aqui que se vê)
  if (!posteresJaGravados) {
    posteresJaGravados = true;
    await bloco.locator('input[type="file"]').setInputFiles({ name: 'pacote-posteres.zip', mimeType: 'application/zip', buffer: await pacoteDePosteres() });
    await bloco.locator('.cfg-posteres-resumo .cfg-teams-estado', { hasText: 'já têm pôster no PROMeiro' }).waitFor();
    assert.equal((await bloco.locator('.cfg-posteres-resumo .cfg-teams-estado').textContent()).trim(), RESUMO_DOS_POSTERES_QUE_TROCAM);
  }
  assert.deepEqual(erros, [], `pôsteres ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: pôsteres ${nome}: o pacote aberto com a prévia (o que troca, o que ficou de fora, a busca) → gravar → servido pelo PROMeiro`);
}

async function filmesNoCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/filmes' });
  const filmes = p.locator(FILMES);
  await p.locator(`${SESSOES_DOS_FILMES} .cfg-grupo-sessoes[data-grupo="DOM. MAIOR"]`).waitFor();
  assert.equal(await resumo(p, FILMES), '5 sessões · tudo ligado · 1 à mão');
  assert.deepEqual(await pracaDosFilmes(p), ['SP']);
  // só consulta: a praça não muda, nada de Escolher, desfazer, trocar ou número para digitar
  assert.equal(await filmes.locator('.cfg-filmes-praca .escolha-no-balao:not([disabled])').count(), 0);
  assert.equal(await p.locator('.cfg-exc:not(.saindo .cfg-exc) button, .cfg-lig button, button.cfg-sessao, .cfg-grupo-sessoes button').count(), 0);
  assert.deepEqual((await gruposDasSessoes(p))['DOM. MAIOR'], ['Domingo Maior']);
  assert.deepEqual(await linhaDosFilmes(p, 'filmes.pausa'), ['Pausa entre páginas', '5 s', 'configurado']);
  assert.deepEqual(await linhaDosFilmes(p, 'filmes.espera'), ['Espera por página', '4 min', 'padrão']);
  assert.equal(await p.locator(`${PREVIA} .cfg-tudo button, ${PREVIA} .cfg-tudo input`).count(), 0);
  await semRolagemDeLado(p, `filmes no celular ${nome}`);
  await filmes.scrollIntoViewIfNeeded();
  await capturar(p, `35-filmes-celular-${nome}`);
  assert.deepEqual(erros, [], `filmes no celular ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: filmes no celular ${nome}: a linha de estado, a praça, as sessões agrupadas e a leitura, só consulta`);
}

/** #560, claro e escuro: o nome, o ícone e as duas letras de SP, editados no editor da praça (as letras repetidas
    avisam, o "no card" mostra o selo), conferidos e salvos; o selo do card leve das Produções muda junto. A IN mostra
    que vem do campo Praça do card. No celular (390 px), a lista e o card, só consulta. */
async function seloDaPraca(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecar(app, { excecoes: false });
  const agora = new Date().toISOString();
  bancoDoE2e.prepare("DELETE FROM producoes WHERE id = 'e2eSelo'").run();
  bancoDoE2e.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, entrada_em, criada_em, atualizada_em) VALUES ('e2eSelo', 'SELO INVENTADO 3/12 SP', 'SP', 'entrada', '[]', ?, ?, ?)").run(agora, agora, agora);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  await p.locator('.cfg-praca').first().waitFor();
  await capturar(p, `60-pracas-${nome}`);
  // o nome abre o editor: a identidade numa linha em cima da regra
  await regra(p, 'SP').locator('.cfg-nome-da-praca').click();
  const editor = regra(p, 'SP').locator('.cfg-editor');
  await editor.waitFor();
  await editor.getByLabel('Nome da praça SP').fill('Sampa');
  // o ícone: a pílula abre a grade; a escolhida no fundo tingido, sem check
  await editor.locator('.cfg-identidade .escolha-no-balao').click();
  const grade = p.locator('.escolha-no-balao-grade:not([inert] *)');
  await grade.waitFor();
  assert.equal(await grade.locator('[aria-checked="true"]').getAttribute('aria-label'), 'Pino');
  await grade.getByRole('radio', { name: 'Sol' }).click();
  assert.equal(await grade.count(), 0);
  assert.equal((await editor.locator('.cfg-identidade .escolha-no-balao-valor').textContent()).trim(), 'Sol');
  // as letras: duas, sem repetir
  const letras = editor.getByLabel('As duas letras de Sampa');
  await letras.fill('rj');
  assert.equal((await editor.locator('.cfg-letras-aviso').textContent()).trim(), 'Rio já usa RJ');
  await letras.fill('s');
  assert.equal((await editor.locator('.cfg-letras-aviso').textContent()).trim(), 'são duas letras');
  await letras.fill('sa');
  assert.equal(await editor.locator('.cfg-letras-aviso').count(), 0);
  assert.equal(await letras.inputValue(), 'SA');
  // o "no card" e o quadrado da linha mostram o selo novo
  const noCard = editor.locator('.cfg-no-card .selo-da-praca');
  assert.equal((await noCard.textContent()).trim(), 'SA');
  assert.equal(await noCard.getAttribute('data-dica'), 'Praça Sampa');
  assert.equal((await regra(p, 'SP').locator('.cfg-sigla').textContent()).trim(), 'SA');
  await semRolagemDeLado(p, `selo ${nome}, editor aberto`);
  await capturar(p, `61-editor-aberto-${nome}`);
  // #560: a regra no balão (o dropdown), no lugar dos botões
  const daRegra = editor.getByRole('button', { name: 'De onde vem a praça' });
  assert.equal(await valorDoBalao(daRegra), 'termina em');
  assert.deepEqual(await opcoesDoBalao(daRegra), ['termina em', 'começa com', 'pelo campo do card', 'sem regra']);
  // a IN: no editor, a regra "pelo campo do card"
  await editor.locator('.botao', { hasText: 'Pronto' }).click();
  await regra(p, 'IN').locator('.cfg-ed.regra').click();
  // com uma regra só, texto fixo: sem seletor, sem "termina em" nem "começa com"
  // (o único radiogroup do editor é o "Letras · Ícone" do filtro das Produções, da identidade; a regra não tem)
  assert.equal(await regra(p, 'IN').locator('.cfg-editor').getByRole('button', { name: 'De onde vem a praça' }).count(), 0);
  const gruposDaIn = regra(p, 'IN').locator('.cfg-editor [role="radiogroup"]');
  assert.equal(await gruposDaIn.count(), 1);
  assert.match((await gruposDaIn.getAttribute('aria-label')) ?? '', /no filtro das Produções$/);
  assert.equal((await regra(p, 'IN').locator('.cfg-editor .cfg-regra-fixa').textContent()).trim(), 'pelo campo do card');
  const editorDaIn = (await regra(p, 'IN').locator('.cfg-editor').textContent()) ?? '';
  assert.ok(!/termina em|começa com/.test(editorDaIn), 'o editor da IN não oferece termina em nem começa com');
  assert.match(await regra(p, 'IN').locator('.cfg-explica').textContent(), /A claquete não diz a praça/);
  // a praça "pelo campo do card" não vira padrão: sem o "tornar padrão"
  assert.equal(await regra(p, 'IN').locator('.cfg-editor .botao-texto', { hasText: 'tornar padrão' }).count(), 0);
  await capturar(p, `62-linha-da-in-${nome}`);
  await regra(p, 'IN').locator('.cfg-editor .botao', { hasText: 'Pronto' }).click();
  // e a padrão (G5) não pode vir do campo do card
  await regra(p, 'G5').locator('.cfg-nome-da-praca').click();
  // o editor ainda abre na dobra: o balão pode pedir um segundo clique
  const daRegraDaG5 = regra(p, 'G5').getByRole('button', { name: 'De onde vem a praça' });
  for (let vez = 0; !(await p.locator('.escolha-no-balao-lista:not([inert])').count()); vez++) {
    assert.ok(vez < 5, 'o balão da regra abre');
    await daRegraDaG5.click();
    await p.locator('.escolha-no-balao-lista:not([inert])').waitFor({ timeout: 2000 }).catch(() => {});
  }
  const doCampo = p.locator('.escolha-no-balao-lista:not([inert]) button[data-valor="campo"]');
  assert.equal(await doCampo.isDisabled(), true);
  assert.equal((await doCampo.locator('.nota').textContent()).trim(), 'não na padrão');
  await capturar(p, `66-padrao-sem-o-campo-${nome}`);
  await p.keyboard.press('Escape');
  await p.locator('.escolha-no-balao-lista:not([inert])').waitFor({ state: 'detached' });
  await regra(p, 'G5').locator('.cfg-editor .botao', { hasText: 'Pronto' }).click();
  // conferir e salvar
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), ['SP: nome | São Paulo | Sampa', 'SP: letras | SP | SA', 'SP: ícone']);
  // o ícone vai pelo desenho, com o nome na dica e no leitor de tela
  const icones = dialogo.locator('.cfg-muda tr', { hasText: 'SP: ícone' }).locator('.cfg-muda-icone');
  assert.deepEqual(await icones.evaluateAll((is) => is.map((i) => [i.getAttribute('aria-label'), i.dataset.dica, i.querySelectorAll('svg').length])), [['Pino', 'Pino', 1], ['Sol', 'Sol', 1]]);
  await capturar(p, `67-o-que-muda-com-o-icone-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(eu.pracas.find((x) => x.sigla === 'SP'), { ...eu.pracas.find((x) => x.sigla === 'SP'), sigla: 'SP', nome: 'Sampa', letras: 'SA', icone: 'sol' });
  // o selo do card leve das Produções: o sol e SA, com o nome no title
  await p.goto(`${url}#/designer/producoes`);
  const selo = p.locator('.prod-card.leve', { hasText: 'SELO INVENTADO' }).locator('.prod-leve-sigla');
  await selo.waitFor();
  assert.equal((await selo.textContent()).trim(), 'SA');
  assert.equal(await selo.getAttribute('data-dica'), 'Praça Sampa');
  await capturar(p, `63-card-com-o-selo-${nome}`, false);
  // no celular (390 px): a lista só de consulta e o card
  await p.setViewportSize({ width: 390, height: 844 });
  await selo.waitFor();
  await capturar(p, `64-card-com-o-selo-390-${nome}`, false);
  await p.goto(`${url}#/configuracao/trello`);
  await p.reload();
  await p.locator('.cfg-praca').first().waitFor();
  assert.equal(await p.locator('.cfg-praca .cfg-editor:visible').count(), 0);
  assert.deepEqual(await textos(regra(p, 'IN').locator('.cfg-regra > *')), ['Internacional', 'a praça do campo Praça do card no Trello']);
  await semRolagemDeLado(p, `selo ${nome}, 390 px`);
  await capturar(p, `65-pracas-390-${nome}`);
  // a IN salva antes com a regra pela claquete, e como padrão: lida "pelo campo do card", e a padrão volta à G5
  const salvas = JSON.parse(app.modulos().env.PRACAS).map((x) => ({ ...x, padrao: x.sigla === 'IN', ...(x.sigla === 'IN' ? { regra: { onde: 'fim', palavras: ['IN'] } } : {}) }));
  await app.mudarConfiguracao({ PRACAS: JSON.stringify(salvas) }).antigaFechada;
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.reload();
  await p.locator('.cfg-praca').first().waitFor();
  assert.deepEqual(await textos(regra(p, 'IN').locator('.cfg-regra > *')), ['Internacional', 'a praça do campo Praça do card no Trello']);
  assert.equal(await regra(p, 'IN').locator('.cfg-marca.padrao').count(), 0);
  assert.equal(await regra(p, 'G5').locator('.cfg-marca.padrao').count(), 1);
  await capturar(p, `68-in-salva-antes-${nome}`);
  assert.deepEqual(erros, [], `selo ${nome}: erros na página`);
  await ctx.close();
  bancoDoE2e.prepare("DELETE FROM producoes WHERE id = 'e2eSelo'").run();
  await recomecar(app, { excecoes: false });
  console.log(`ok: selo da praça ${nome}: o nome, o ícone e as letras de SP (as repetidas avisam), salvos, e o selo do card leve muda; a IN pelo campo do card, sem virar padrão (a salva antes pela claquete é lida assim); o ícone no que muda pelo desenho; no celular, só consulta`);
}

/** #560 (pedido de 12/12/2026), claro e escuro: as palavras dos VTs em chips ("VT", "RIO VT"), criar (vírgula), tirar
    (o ×, o Backspace no vazio) e colar vários; a regra no balão; o filtro das Produções com as letras ou o ícone,
    conferido (o antes vazio sem o risco) e salvo para todos; a Dock das Produções com o ícone; a 390 px, só consulta e
    sem rolar de lado. */
async function pracasEmChips(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecar(app, { excecoes: false });
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  await p.locator('.cfg-praca').first().waitFor();
  // nenhuma linha global no fim da lista: a escolha é de cada praça, no editor dela
  assert.equal(await p.locator('.cfg-no-filtro').count(), 0, 'sem a linha global');
  // os VTs: as palavras salvas, uma por chip
  await regra(p, 'VTS').locator('.cfg-nome-da-praca').click();
  const editor = regra(p, 'VTS').locator('.cfg-editor');
  await editor.waitFor();
  const palavras = editor.getByLabel('Palavras da regra');
  assert.deepEqual(await chipsDe(palavras), ['VT', 'RIO VT']);
  // o filtro das Produções, por praça: os VTs de começo nas letras; o seletor com ícones, só a escolhida com o nome
  const noFiltro = editor.getByRole('radiogroup', { name: 'VTs no filtro das Produções' });
  assert.deepEqual(await textos(noFiltro.locator('[aria-checked="true"] .seletor-com-icones-nome')), ['Letras']);
  assert.equal(await noFiltro.locator('[aria-checked="false"] .seletor-com-icones-nome:visible').count(), 0, 'a outra, só o ícone');
  assert.equal(await noFiltro.locator('[aria-checked="false"]').getAttribute('aria-label'), 'Ícone');
  assert.equal(await valorDoBalao(editor.getByRole('button', { name: 'De onde vem a praça' })), 'começa com');
  assert.deepEqual(await opcoesDoBalao(editor.getByRole('button', { name: 'De onde vem a praça' })), ['termina em', 'começa com', 'tem a etiqueta', 'sem regra']);
  await semRolagemDeLado(p, `chips ${nome}, editor dos VTs`);
  await capturar(p, `70-editor-dos-vts-${nome}`);
  // a vírgula cria o chip; o × tira
  await palavras.fill('vt2');
  await palavras.press(',');
  assert.deepEqual(await chipsDe(palavras), ['VT', 'RIO VT', 'VT2']);
  assert.equal(await palavras.inputValue(), '');
  await caixaDeChips(palavras).getByRole('button', { name: 'Tirar VT2' }).click();
  assert.deepEqual(await chipsDe(palavras), ['VT', 'RIO VT']);
  // colar com vírgulas cria vários (o repetido não entra); o Backspace no vazio tira o último
  await colar(palavras, 'Festa VT, outro vt, VT');
  assert.deepEqual(await chipsDe(palavras), ['VT', 'RIO VT', 'FESTA VT', 'OUTRO VT']);
  await palavras.press('Backspace');
  assert.deepEqual(await chipsDe(palavras), ['VT', 'RIO VT', 'FESTA VT']);
  assert.deepEqual(await textos(regra(p, 'VTS').locator('.cfg-ed.regra')), ['começa com VT ou RIO VT ou FESTA VT']);
  // o "também lida como" é a mesma peça
  const tambem = editor.getByLabel('Também lida como');
  await tambem.fill('video');
  await tambem.press('Enter');
  assert.deepEqual(await chipsDe(tambem), ['VIDEO']);
  // a regra no balão: trocar e voltar guarda as palavras
  await escolherNoBalao(editor.getByRole('button', { name: 'De onde vem a praça' }), 'fim');
  assert.deepEqual(await textos(regra(p, 'VTS').locator('.cfg-ed.regra')), ['termina em VT ou RIO VT ou FESTA VT']);
  await escolherNoBalao(editor.getByRole('button', { name: 'De onde vem a praça' }), 'comeco');
  await capturar(p, `71-chips-dos-vts-${nome}`);
  // os VTs com o ícone no filtro; as outras ficam como estavam
  await noFiltro.getByRole('radio', { name: 'Ícone' }).click();
  assert.deepEqual(await textos(noFiltro.locator('[aria-checked="true"] .seletor-com-icones-nome')), ['Ícone']);
  await capturar(p, `72-filtro-com-icone-${nome}`);
  await editor.locator('.botao', { hasText: 'Pronto' }).click();
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), [
    'VTS: no filtro das Produções | as letras | o ícone',
    'VTS: regra | começa com VT ou RIO VT | começa com VT ou RIO VT ou FESTA VT',
    'VTS: também lida como | — | VIDEO',
  ]);
  // o antes vazio não ganha o risco solto: só o "—" apagado; o antes de verdade, riscado
  const riscos = await dialogo.locator('.cfg-muda tr').evaluateAll((trs) => trs.map((tr) => [tr.querySelector('.antes').textContent.trim(), tr.querySelectorAll('.antes .riscado-mao').length]));
  assert.deepEqual(riscos, [['as letras', 1], ['começa com VT ou RIO VT', 1], ['—', 0]]);
  await capturar(p, `73-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(Object.fromEntries(eu.pracas.map((x) => [x.sigla, x.noFiltro])), { G5: 'letras', FILMES: 'icone', VTS: 'icone', RJ: 'letras', SP: 'letras', IN: 'letras' });
  assert.deepEqual(eu.pracas.find((x) => x.sigla === 'VTS').regra, { onde: 'comeco', palavras: ['VT', 'RIO VT', 'FESTA VT'] });
  // o Histórico: o antes vazio também sem o risco
  await p.goto(`${url}#/configuracao/historico`);
  const doFiltro = p.locator('.cfg-hist-l', { hasText: 'também lida como' }).first();
  await doFiltro.waitFor();
  assert.equal(await doFiltro.locator('.velho .riscado-mao').count(), 0);
  assert.equal((await doFiltro.locator('.velho').textContent()).trim(), '—');

  // as Produções: o filtro com o ícone de cada praça, o nome e as letras no title e no aria-label
  for (const [largura, altura] of [[1440, 1000], [390, 844]]) {
    await p.setViewportSize({ width: largura, height: altura });
    await p.goto(`${url}#/designer/producoes`);
    const vts = p.locator('.dock-pracas .cfg-filtro[aria-label^="Praça VTs (VT)"]');
    await vts.waitFor();
    assert.equal(await vts.locator('svg').count(), 1);
    assert.equal(await p.locator('.dock-pracas .dock-sigla').count(), 4, 'só as letras de G5, RJ, SP e IN à vista (os Filmes e os VTs, no ícone)');
    await semRolagemDeLado(p, `filtro com o ícone ${nome}, ${largura} px`);
    if (largura < 600) await p.locator('.dock-faixa').evaluate((f) => (f.scrollLeft = f.scrollWidth));
    await capturar(p, `74-producoes-filtro-com-icone-${largura}-${nome}`, false);
  }
  // a 390 px, as praças só de consulta: sem editor, sem a escolha
  await p.goto(`${url}#/configuracao/trello`);
  await p.reload();
  await p.locator('.cfg-praca').first().waitFor();
  assert.equal(await p.getByRole('radiogroup', { name: /no filtro das Produções/ }).count(), 0);
  await semRolagemDeLado(p, `praças ${nome}, 390 px`);
  await capturar(p, `75-pracas-390-${nome}`);
  assert.deepEqual(erros, [], `chips ${nome}: erros na página`);
  await ctx.close();
  await recomecar(app, { excecoes: false });
  console.log(`ok: praças em chips ${nome}: VT e RIO VT, criar, tirar e colar; a regra no balão; o filtro das Produções com o ícone, conferido (o antes vazio sem risco) e salvo; a Dock com o ícone; 390 px só consulta`);
}

/** A Convidada das Preferências: com o OK, sem nenhuma permissão da Configuração. */
const VERA = 'vera.convidada@exemplo.com';

/**
 * Configuração › Preferências: o menu do perfil enxuto leva a ela, a primeira página da coluna, de todo mundo. Três
 * seções (Aparência, Na tela, Sua cor e seu cursor) com as escolhas que moravam no menu. No celular, ela está na lista e
 * volta pelo "‹ Configuração". A Convidada, que não abria a Configuração, vê só as Preferências.
 */
async function preferencias(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '' });
    await p.locator('.perfil-botao').click();
    const painel = p.locator('.perfil-painel');
    await painel.waitFor();
    // o menu enxuto: o Sair na linha do nome, o Tema sem título e os caminhos sem descrição
    assert.equal(await painel.locator('.menu-perfil-quem .perfil-sair').count(), 1, 'o Sair na linha do nome');
    assert.deepEqual(await painel.getByRole('radiogroup').evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-label'))), ['Tema'], 'no menu, só o Tema');
    assert.equal(await painel.locator('.escolha-tema .rotulo').count(), 0, 'o Tema sem título');
    assert.equal(await painel.locator('.perfil-link small').count(), 0, 'os caminhos sem descrição');
    assert.equal(await painel.getByText(/conta da empresa|fora das áreas|correção de grafia/i).count(), 0, 'sem a frase da conta, o "Fora das áreas" e a Correção de grafia');
    assert.deepEqual((await textos(painel.locator('.perfil-link'))).filter((t) => !/^(Tour desta tela|Atalhos)/.test(t)), ['Configuração', 'Vitrine']);
    await semRolagemDeLado(p, `menu do perfil ${nome}`);
    await capturar(p, `96-menu-do-perfil-${nome}`);
    // com novidade nas Pessoas, a "Configuração" do menu abre nelas (02e14816), e as Preferências ficam a um clique
    const novidade = await painel.getByRole('img', { name: 'há novidade nas Pessoas' }).count();
    assert.equal(await irAsPreferencias(p), novidade ? 2 : 1, 'os cliques até as Preferências');
    await p.locator('.cfg[data-pagina="preferencias"]').waitFor();
    // sem novidade, a "Configuração" do menu abre na primeira página, sem o nome dela no endereço
    assert.equal(new URL(p.url()).hash, novidade ? '#/configuracao/preferencias' : '#/configuracao');
    assert.equal(await p.locator('.cfg-pag[aria-current="page"]').getAttribute('data-pagina'), 'preferencias');
    assert.equal((await p.locator('.cfg-cabeca .cfg-so-admin').textContent()).trim(), 'cada pessoa, as suas');
    assert.deepEqual(await p.locator('.cfg .cfg-secao').evaluateAll((ss) => ss.map((s) => s.dataset.secao)), ['aparencia', 'na-tela', 'cor-e-cursor']);
    assert.deepEqual(await p.locator('.cfg [role="radiogroup"]').evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-label'))), ['Tema', 'Sua cor de destaque', 'Seu cursor']);
    // o Estilo, com cinco opções, na EscolhaNoBalao ao lado do Tema; a Textura do papel no Interruptor
    assert.equal(await valorDoBalao(p.locator('.cfg .escolha-estilo')), 'Clássico');
    assert.equal(await p.getByRole('switch', { name: 'Textura do papel' }).getAttribute('aria-checked'), 'true');
    assert.equal(await p.locator('.cfg .escolha-cursor-grade [role="radio"]').count(), 16, 'os 16 cursores');
    assert.equal(await p.locator('.cfg .escolha-cursor-grade [role="radio"] span').evaluateAll((ns) => ns.filter((n) => n.textContent.trim()).length), 16, 'cada cursor com o nome');
    assert.equal(await p.locator('.cfg .no-mouse input[type="checkbox"]').count(), 2);
    assert.equal(await p.locator('.lupa-do-topo.sem-busca').count(), 1, 'sem a lupa: as Preferências não são lista');
    // o código das versões, no Interruptor, guardado nas preferências da pessoa, como antes
    const codigo = p.getByRole('switch', { name: /Mostrar o código das versões/ });
    assert.equal(await codigo.getAttribute('aria-checked'), 'true');
    await codigo.click();
    await p.waitForFunction(async () => ((await (await fetch('/api/eu')).json()).preferencias ?? {})['versoes.codigo'] === false);
    await codigo.click();
    await p.waitForFunction(async () => ((await (await fetch('/api/eu')).json()).preferencias ?? {})['versoes.codigo'] === true);
    // o Tema escolhido no menu, com as Preferências abertas, aparece na página na hora
    const outro = tema === 'dark' ? 'Claro' : 'Escuro';
    await p.locator('.perfil-botao').click();
    await p.locator('.perfil-painel').getByRole('radio', { name: outro, exact: true }).click();
    await p.waitForFunction((n) => document.querySelector('.cfg [role="radiogroup"][aria-label="Tema"] [aria-checked="true"]')?.getAttribute('aria-label') === n, outro);
    await p.keyboard.press('Escape');
    await p.locator('.perfil-painel').waitFor({ state: 'detached' });
    await p.locator('.cfg').getByRole('radio', { name: 'Sistema', exact: true }).click();
    // a cor e o cursor ficam guardados: a cor no servidor (/api/eu/cor), o cursor no navegador; depois de recarregar,
    // a página mostra os dois
    const grade = p.getByRole('radiogroup', { name: 'Sua cor de destaque' });
    const cor = grade.locator('[role="radio"][aria-checked="false"]').first();
    const nomeDaCor = await cor.getAttribute('aria-label');
    const guardou = p.waitForResponse((r) => r.url().endsWith('/api/eu/cor') && r.request().method() === 'PUT');
    await cor.click();
    assert.equal((await guardou).ok(), true, 'a cor foi guardada no servidor');
    const cursores = p.getByRole('radiogroup', { name: 'Seu cursor' });
    const cursor = cursores.locator('[role="radio"][aria-checked="false"]').nth(2);
    const nomeDoCursor = (await cursor.locator('span').textContent()).trim();
    await cursor.click();
    await p.reload();
    await p.locator('.cfg[data-pagina="preferencias"] .escolha-cor-grade').waitFor();
    await p.waitForFunction((n) => document.querySelector('.escolha-cor-grade [aria-checked="true"]')?.getAttribute('aria-label') === n, nomeDaCor);
    assert.equal((await cursores.locator('[role="radio"][aria-checked="true"] span').textContent()).trim(), nomeDoCursor, 'o cursor continua o escolhido depois de recarregar');
    await semRolagemDeLado(p, `Preferências ${nome}`);
    assert.deepEqual(await rolagemNosCantos(p), [], `Preferências ${nome}: a barra fora dos cantos`);
    await semCheckVerde(p, `Preferências ${nome}`);
    await capturar(p, `96-preferencias-${nome}`);
    assert.deepEqual(erros, [], `Preferências ${nome}: erros na página`);
    await ctx.close();
  }
  // no celular: as Preferências no alto da lista, e o "‹ Configuração" volta a ela
  {
    const { ctx, p, erros } = await abrir(navegador, url, { ...(({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13']), colorScheme: tema }, { hash: '#/configuracao' });
    const primeira = p.locator('.cfg-pags .cfg-pag').first();
    await primeira.waitFor();
    assert.equal(await primeira.getAttribute('data-pagina'), 'preferencias', 'no celular, as Preferências no alto da lista');
    await primeira.click();
    await p.locator('.cfg[data-pagina="preferencias"] .cfg-secao').first().waitFor();
    await semRolagemDeLado(p, `Preferências no celular ${nome}`);
    await capturar(p, `96-preferencias-celular-${nome}`);
    await p.locator('.cfg-voltar').click();
    await p.waitForFunction(() => location.hash === '#/configuracao');
    await p.locator('.cfg-pags').first().waitFor();
    assert.deepEqual(erros, [], `Preferências no celular ${nome}: erros na página`);
    await ctx.close();
  }
  // a Convidada: a Configuração abre só com as Preferências; o endereço de outra página leva a elas
  await comoAdmin(url, { acao: 'adicionar', email: VERA, nome: 'Vera Fictícia', ok: true });
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: VERA, hash: '#/configuracao/pessoas' });
    await p.locator('.cfg-cabeca h1', { hasText: 'Preferências' }).waitFor();
    assert.deepEqual(await textos(p.locator('.cfg-coluna .cfg-pag-nome')), ['Preferências']);
    assert.equal(await p.locator('.aviso', { hasText: 'A Configuração é de' }).count(), 0, 'sem o aviso de Configuração fechada');
    await p.locator('.perfil-botao').click();
    const links = await textos(p.locator('.perfil-painel .perfil-link'));
    assert.ok(links.includes('Preferências') && !links.includes('Configuração'), `a Convidada: ${links.join(' | ')}`);
    assert.ok((await p.locator('.perfil-painel .perfil-areas').textContent()).includes('Convidado'));
    await p.keyboard.press('Escape');
    assert.equal((await ctx.request.get(new URL('/api/configuracao', url).href)).status(), 403, 'a API da Configuração continua fechada');
    await capturar(p, `96-preferencias-convidada-${nome}`);
    assert.deepEqual(erros, [], `Convidada ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: Preferências ${nome}: o menu enxuto leva a elas, as três seções, a lista do celular e a Convidada só com elas`);
}

async function semSerAdministrador(navegador, url) {
  // quem não é administrador (aqui, uma designer) só tem as Atrações (#220: de todos que cadastram) e o Teams (#396: o
  // endereço do cartão dos filmes é de quem tem a permissão "filmes", que vem na base); o resto da Configuração e a API
  // dela continuam fechados
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, { email: OUTRA, hash: '#/configuracao/sistema' });
  // a página que ela não vê leva à primeira da coluna, as Preferências
  await p.locator('.cfg-cabeca h1', { hasText: 'Preferências' }).waitFor();
  // (#595: sem a porta das Pendências, que é só do Administrador)
  assert.deepEqual(await textos(p.locator('.cfg-coluna .cfg-pag-nome')), ['Preferências', 'Atrações', 'Teams']);
  assert.equal(await p.locator('.cfg-pag[data-pagina="pendencias"]').count(), 0);
  assert.equal(await p.locator('.cfg-secao[data-secao="conexoes"]').count(), 0);
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel').waitFor();
  assert.deepEqual((await textos(p.locator('.perfil-painel .perfil-link'))).filter((t) => /Preferências|Configuração/.test(t)), ['Configuração']);
  assert.equal((await ctx.request.get(new URL('/api/configuracao', url).href)).status(), 403);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: sem ser administrador, só as Preferências, as Atrações e o Teams (#396); sem as outras páginas e sem a API');
}

/** As Pendências de mentira (#595): dois casos de Duplicadas, em praças diferentes. */
const casoFalso = (id, titulo, praca) => ({ id, titulo, praca, cards: [1, 2].map((n) => ({ card: `c0ffee${id}${n}`.padEnd(24, '0'), producao: `p-${id}-${n}`, codigo: `${id}${n}`, claquete: titulo, entrada: new Date(Date.now() - (5 - n) * 86_400_000).toISOString(), etapa: 'entrada', designers: [], roteiro: null, artes: [], url: 'https://trello.com/c/falso' })) });
const PENDENCIAS_FALSAS = { itens: { atracoes: [], producoes: [], duplicadas: [casoFalso('k1', 'Feira Fictícia 20/12 SP', 'SP'), casoFalso('k2', 'Praia Fictícia 21/12 RJ', 'RJ')], manutencao: [], resolvidos: [] }, desligadas: [], categorias: [], atracoes: [], caminhos: [], pessoas: [] };

/** A contagem da porta, de mentira, que responde depois de `espera` ms (a bolinha que chega depois). */
const contagemFalsa = (total, espera = 0) => (r) => setTimeout(() => r.fulfill({ json: { total } }).catch(() => {}), espera);

/**
 * #595: a porta das Pendências no alto da coluna, só do Administrador de verdade. Com itens, a bolinha diz quantos
 * (a contagem do servidor, que o teste do servidor confere contra o bloco do Hoje) e o clique leva à tela; sem itens, a
 * porta fica sem bolinha. No celular, a porta é a primeira linha da lista das páginas (#/configuracao), e a bolinha
 * que chega depois não tira o Sistema, na ponta da lista, da tela. No "ver como" outro papel, a porta some. As rotas vêm de mentira (o
 * Teable deste e2e não tem a produção da arte).
 */
async function portaDasPendencias(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  for (const [aparelho, opcoes] of [
    ['computador', { viewport: { width: 1440, height: 1000 } }],
    ['celular', (({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13'])],
  ]) {
    const hash = aparelho === 'celular' ? '#/configuracao' : '#/configuracao/pessoas';
    const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { hash });
    await ctx.route('**/api/pendencias', (r) => r.fulfill({ json: PENDENCIAS_FALSAS }));
    await ctx.route('**/api/pendencias/contagem', contagemFalsa(2));
    await p.reload();
    const porta = p.locator('.cfg-pags .cfg-pag').nth(1);
    await porta.locator('.cfg-pag-n-num').waitFor();
    assert.equal(await porta.getAttribute('data-pagina'), 'pendencias', `${aparelho}: a porta no alto da coluna, logo abaixo das Preferências`);
    assert.equal((await porta.innerText()).replace(/\s+/g, ' ').trim(), 'Pendências 2', `${aparelho}: o nome e a bolinha`);
    await semRolagemDeLado(p, `porta das Pendências ${aparelho} ${nome}`);
    assert.deepEqual(await rolagemNosCantos(p), [], `porta das Pendências ${aparelho} ${nome}: a barra fora dos cantos`);
    await capturar(p, `95-porta-das-pendencias-${aparelho}-${nome}`);
    if (aparelho === 'computador') await p.locator('.cfg-coluna-recolher').click();
    await p.evaluate(() => void (window.__coluna = document.querySelector('.cfg-coluna')));
    await porta.click();
    await p.waitForFunction(() => location.hash === '#/pendencias');
    await p.locator('.pd-abas [role="tab"]', { hasText: 'Duplicadas' }).click();
    await p.locator('.pd-linha-nome', { hasText: 'Feira Fictícia' }).waitFor();
    assert.deepEqual(await textos(p.locator('h1')), ['Pendências'], `${aparelho}: um título só`);
    if (aparelho === 'computador') {
      // a coluna é a mesma, recolhida como estava, com as Pendências marcadas
      const coluna = () => p.evaluate(() => ({ mesma: window.__coluna === document.querySelector('.cfg-coluna'), recolhida: !!window.__coluna.dataset.recolhida, aberta: document.querySelector('.cfg-pag[aria-current="page"]')?.dataset.pagina }));
      assert.deepEqual(await coluna(), { mesma: true, recolhida: true, aberta: 'pendencias' });
      await capturar(p, `95-pendencias-com-a-coluna-recolhida-${nome}`);
      await p.locator('.cfg-coluna-recolher').click();
      await capturar(p, `95-pendencias-com-a-coluna-${nome}`);
      await p.locator('.cfg-pag[data-pagina="preferencias"]').click();
      await p.locator('.cfg[data-pagina="preferencias"]').waitFor();
      assert.deepEqual(await coluna(), { mesma: true, recolhida: false, aberta: 'preferencias' });
      // o que não foi salvo é descartado ao ir para as Pendências, como ao sair da tela
      await p.locator('.cfg-pag[data-pagina="filmes"]').click();
      const pausa = p.getByLabel('Pausa entre páginas, em segundos');
      const salva = await pausa.inputValue();
      await pausa.fill('7');
      await p.locator('.cfg-barra').waitFor();
      await porta.click();
      await p.locator('.pd-linha-nome', { hasText: 'Feira Fictícia' }).waitFor();
      assert.equal(await p.locator('.cfg-barra').count(), 0, 'sem a barra de salvar nas Pendências');
      await p.locator('.cfg-pag[data-pagina="filmes"]').click();
      assert.equal(await pausa.inputValue(), salva, 'o rascunho foi descartado');
      assert.equal(await p.locator('.cfg-barra').count(), 0);
      // o que se digita ao voltar, antes de a releitura chegar, fica; o que não foi mexido recebe o que chegou
      await porta.click();
      await p.locator('.pd-linha-nome', { hasText: 'Feira Fictícia' }).waitFor();
      let soltar;
      const presa = new Promise((ok) => (soltar = ok));
      await p.route('**/api/configuracao', async (r) => {
        if (r.request().method() !== 'GET') return r.fallback();
        const resposta = await r.fetch();
        const json = await resposta.json();
        json.filmes.proposta.esperaMs = json.filmes.salvo.esperaMs = '9000';
        await presa;
        await r.fulfill({ response: resposta, json });
      });
      await p.locator('.cfg-pag[data-pagina="filmes"]').click();
      await pausa.fill('7');
      const chegou = p.waitForResponse((r) => r.url().endsWith('/api/configuracao'));
      soltar();
      await chegou;
      const espera = p.getByLabel('Espera por página, em segundos');
      await p.waitForFunction((el) => el.value === '9', await espera.elementHandle(), { timeout: 5000 });
      assert.equal(await pausa.inputValue(), '7', 'o digitado fica');
      await p.locator('.cfg-barra').waitFor();
      await p.unroute('**/api/configuracao');
      // quem chega pelo endereço de uma aba também tem a coluna
      await p.goto(`${url}#/pendencias/manutencao`);
      await p.locator('.pd-abas [aria-selected="true"]', { hasText: 'Manutenção' }).waitFor();
      assert.equal(await p.locator('.cfg-pag[aria-current="page"]').getAttribute('data-pagina'), 'pendencias');
    } else {
      assert.equal(await p.locator('.cfg-coluna').count(), 0, 'no celular, sem a coluna ao lado');
      await p.locator('.cfg-voltar').click();
      await p.locator('.cfg-pag[data-pagina="pendencias"]').waitFor();
      assert.equal(new URL(p.url()).hash, '#/configuracao');
    }
    assert.deepEqual(erros, [], `porta ${aparelho} ${nome}: erros na página`);
    await ctx.close();
  }
  // no celular, na lista das páginas, a bolinha chega depois e o Sistema, na ponta, continua inteiro à vista
  {
    const iphone = (({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13']);
    const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao' });
    await ctx.route('**/api/pendencias/contagem', contagemFalsa(12, 800));
    await p.reload();
    await p.locator('.cfg-pag[data-pagina="sistema"]').waitFor();
    await p.locator('.cfg-pag[data-pagina="pendencias"] .cfg-pag-n-num').waitFor();
    await p.waitForFunction(
      () => {
        const lista = document.querySelector('.cfg-coluna')?.getBoundingClientRect();
        const linha = document.querySelector('.cfg-pag[data-pagina="sistema"]')?.getBoundingClientRect();
        return !!lista && !!linha && linha.left >= lista.left - 1 && linha.right <= lista.right + 1;
      },
      null,
      { timeout: 3000 },
    );
    await capturar(p, `95-porta-das-pendencias-celular-sistema-${nome}`, false);
    assert.deepEqual(erros, [], `porta no celular, no Sistema ${nome}: erros na página`);
    await ctx.close();
  }
  // sem nada nas Pendências, a porta fica, sem bolinha
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
    await ctx.route('**/api/pendencias/contagem', contagemFalsa(0));
    const contou = p.waitForResponse((r) => r.url().endsWith('/api/pendencias/contagem'));
    await p.reload();
    await p.locator('.cfg-pag[data-pagina="pendencias"]').waitFor();
    await (await contou).finished();
    // a resposta lida e a coluna desenhada de novo
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    assert.equal(await p.locator('.cfg-pag[data-pagina="pendencias"] .cfg-pag-n').count(), 0, 'sem itens, sem bolinha');
    await capturar(p, `95-porta-das-pendencias-vazia-${nome}`);
    // e o Hoje dela, sem itens nas Pendências (este e2e não tem a produção da arte): o bloco só com as linhas de pessoas
    await p.goto(`${url}#/`);
    await p.locator('.hoje-grupo[data-bloco="pendencias"]').waitFor();
    assert.equal(await p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="duplicadas"]').count(), 0, 'o Hoje sem a linha das Duplicadas');
    await capturar(p, `95-hoje-sem-pendencias-${nome}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // no "ver como" (o Produtor da edição, que tem páginas da Configuração), a porta some
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/edicao' });
    await ctx.route('**/api/pendencias/contagem', contagemFalsa(2));
    await p.evaluate(() => localStorage.setItem('promeiro.verComo', 'produtor-edicao'));
    await p.reload();
    await p.locator('.cfg-pag[data-pagina="edicao"]').waitFor();
    assert.equal(await p.locator('.seletor-area.vendo-como').count(), 1, 'vendo como outro papel');
    assert.equal(await p.locator('.cfg-pag[data-pagina="pendencias"]').count(), 0, 'no "ver como", sem a porta');
    await p.evaluate(() => localStorage.removeItem('promeiro.verComo'));
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log(`ok: a porta das Pendências ${nome} (#595): no alto da coluna, com a bolinha, levando à tela; sem itens, sem bolinha; no "ver como", some`);
}

/** #282: a praça nova sem opção no Trello (só o bloco das Produções): a criação mostra isso, a regra pode ser "tem a
    etiqueta", e salvar não cria opção no campo Praça nem mexe no Trello (nem o aviso do n8n). */
async function novaSemOpcao(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  // (a MG do passo da praça nova fica: as seções seguintes contam com ela; no fim, as praças voltam a como estavam)
  const antes = app.modulos().env.PRACAS ?? null;
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  await p.locator('.cfg-praca').first().waitFor();
  await p.locator('.cfg-mais .botao-texto', { hasText: '+ Nova praça' }).click();
  const linha = p.locator('.cfg-praca.nova');
  await linha.waitFor();
  // de começo, com opção no Trello e sem "tem a etiqueta"
  const opcaoNoTrello = linha.getByRole('radiogroup', { name: 'A opção da praça no Trello' });
  assert.deepEqual(await textos(opcaoNoTrello.locator('[aria-checked="true"]')), ['com opção no Trello']);
  const ondeAparece = linha.getByRole('button', { name: 'Onde a praça aparece' });
  assert.deepEqual(await opcoesDoBalao(ondeAparece), ['termina em', 'começa com']);
  await opcaoNoTrello.getByRole('radio', { name: 'sem opção no Trello' }).click();
  assert.deepEqual(await opcoesDoBalao(ondeAparece), ['termina em', 'começa com', 'tem a etiqueta']);
  await linha.getByLabel('Sigla da praça nova').fill('EVENTOS');
  await escolherNoBalao(ondeAparece, 'etiqueta');
  await trocarChips(linha.getByLabel('Etiquetas da regra'), ['EVENTO']);
  await linha.getByLabel('Nome da praça nova').fill('Eventos');
  assert.deepEqual(await textos(linha.locator('.cfg-exemplo')), ['FESTA 3/11 + EVENTO → EV']);
  assert.equal(await p.locator('.cfg-n8n').count(), 0, 'o n8n não muda: nada de aviso');
  await semRolagemDeLado(p, `computador ${nome}, praça sem opção`);
  await capturar(p, `15-nova-sem-opcao-${nome}`);
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.ok((await textos(dialogo.locator('.cfg-checks li strong'))).includes('EVENTOS: sem opção no Trello'));
  const linhas = await dialogo.locator('.cfg-muda tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim()).filter(Boolean).join(' | ')));
  assert.deepEqual(linhas, [`Praça nova EVENTOS | — | tem a etiqueta EVENTO · sem opção no Trello · depois de ${JSON.parse(antes ?? '[{"sigla":"IN"}]').at(-1).sigla}`]);
  await capturar(p, `16-nova-sem-opcao-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.deepEqual(pedidosAoTrello.filter((x) => !x.startsWith('GET')), [], 'nada vai ao Trello: nenhuma opção, nenhuma lista');
  assert.deepEqual(await textos(regra(p, 'EVENTOS').locator('.cfg-marca.sem-opcao')), ['sem opção no Trello']);
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.deepEqual(eu.pracas.find((x) => x.sigla === 'EVENTOS'), { sigla: 'EVENTOS', nome: 'Eventos', letras: 'EV', icone: 'pino', noFiltro: 'letras', padrao: false, regra: { onde: 'etiqueta', palavras: ['EVENTO'] }, tambem: [], entrada: '', saida: '', opcao: '', semOpcao: true });
  assert.deepEqual(erros, [], `praça sem opção ${nome}: erros na página`);
  await ctx.close();
  await app.mudarConfiguracao({ PRACAS: antes }).antigaFechada;
  console.log(`ok: praça nova sem opção no Trello ${nome}: a criação mostra, "tem a etiqueta", conferir e salvar sem nada no Trello`);
}

async function noCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/trello' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).first().waitFor();
  // a página aberta volta à lista pelo "‹ Configuração"; mudar é no computador, dito na linha de estado do grupo
  assert.equal(await p.locator('.cfg-voltar').count(), 1);
  assert.match(await p.locator(`${PRACAS} .cfg-no-computador`).textContent(), /mudar no computador/);
  assert.equal(await resumo(p), 'tudo ligado · 3 à mão');
  assert.deepEqual(await excecoes(p), ['G5 usa as listas do Rio', 'IN usa "IN ENTREGUE" na saída']);
  // só consulta: nada de Escolher, desfazer, alça, regra que abre ou barra
  assert.equal(await p.locator('.cfg-exc:not(.saindo .cfg-exc) button, .cfg-alca, button.cfg-ed, .cfg-barra').count(), 0);
  assert.deepEqual(await textos(regra(p, 'SP').locator('.cfg-ed.regra')), ['termina em SP ou PAULISTA']);
  await semRolagemDeLado(p, `celular ${nome}`);
  await capturar(p, `10-celular-${nome}`);
  await p.locator(`${PRACAS} .cfg-ver-tudo`).tap();
  assert.deepEqual(await textos(p.locator('.cfg-tudo-l[data-chave="IN.saida"] > span')), ['Saída', 'IN ENTREGUE', 'ligado à mão']);
  assert.equal(await p.locator('.cfg-tudo button').count(), 0);
  await semRolagemDeLado(p, `celular ${nome}, ver tudo`);
  await capturar(p, `11-celular-ver-tudo-${nome}`);
  assert.deepEqual(erros, [], `celular ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: celular ${nome}: a linha de estado, as exceções, as regras e o ver tudo, só consulta`);
}

/* ---------- as Conexões (#76) ---------- */

const CONEXOES = '.cfg-secao[data-secao="conexoes"]';
/** Volta tudo ao Portainer (nada salvo na tela) e o Teable sem coluna faltando. */
async function voltarAoPortainer(app, teable) {
  const { SALVAVEIS } = await import(join(RAIZ, 'servidor', 'configuracao.mjs'));
  comDobro = false;
  CAMPOS[0].options = [...OPCOES];
  // o que as seções de antes mudaram no quadro e no cadastro (a ALTA em dobro, o Domingo Maior) volta ao começo
  CAMPOS[1].options = [...PRIORIDADE];
  sessoesDoCadastro.splice(0, sessoesDoCadastro.length, ...SESSOES);
  for (const k of Object.keys(teable.faltando)) delete teable.faltando[k];
  await app.mudarConfiguracao(Object.fromEntries([...SALVAVEIS].map((n) => [n, null]))).antigaFechada;
  await app.descobrirAsTabelas();
}

async function conexoes(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await voltarAoPortainer(app, teable);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator(CONEXOES).waitFor();
  // no Sistema (#218), a primeira seção, aberta: o quadro e a base numa linha; sem aviso no topo, e o Sistema quieto
  assert.equal(await resumo(p, CONEXOES), 'Trello: Arte · Promo · Teable: Base falsa');
  assert.equal(await p.locator('.cfg-aviso-topo').count(), 0);
  assert.equal(await p.locator('.cfg-secao').first().getAttribute('data-secao'), 'conexoes');
  // aberta: o quadro, a base e as tabelas achadas pelo nome, com o nome no Postgres que o Teable deu
  assert.equal(await p.locator(`${CONEXOES} .cfg-con-l`).count(), 2);
  assert.deepEqual(await textos(p.locator(`${CONEXOES} .cfg-con-texto small`)), ['Arte · Promo · achado pela lista de uma praça', 'Base falsa · 14 tabelas achadas pelo nome']);
  assert.deepEqual(await textos(p.locator(`${CONEXOES} .cfg-tudo-l`, { hasText: 'Produção da arte' }).locator('> span')), ['Produção da arte', 'arte_producao_x7', 'achada pelo nome']);
  assert.deepEqual(await textos(p.locator(`${CONEXOES} .cfg-tudo-l`, { hasText: /^\s*Designers/ }).locator('> span')), ['Designers', 'designers_x6', 'achada pelo nome']);
  await semRolagemDeLado(p, `conexões ${nome}, aberta`);
  // o mesmo cartão das outras seções, com a cabeça que recolhe o corpo
  assert.equal(await p.locator(`${CONEXOES}.cartao-do-grupo > .hoje-bloco-cabeca`).count(), 1, 'as Conexões num cartão');
  await p.locator(`${CONEXOES} .prod-grupo-chev`).click();
  await p.locator(`${CONEXOES}[data-recolhido]`).waitFor();
  await p.locator(`${CONEXOES} .cfg-con-l`).first().waitFor({ state: 'hidden' });
  await p.locator(`${CONEXOES} .prod-grupo-chev`).click();
  await p.locator(`${CONEXOES} .cfg-con-l`).first().waitFor();
  await capturar(p, `41-conexoes-aberta-${nome}`);
  // no cartão estreito, o nome da tabela cede lugar ao código
  await naLargura(p, 768);
  assert.deepEqual(await emMaisDeUmaLinha(p.locator(`${CONEXOES} .cfg-tabelas code`)), [], `conexões ${nome}, 768 px: o código numa linha`);
  await naLargura(p, 601);
  assert.deepEqual(await p.locator(`${CONEXOES} .cfg-con-l > .botao`).evaluateAll((bs) => bs.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent.trim())), [], `conexões ${nome}, 601 px: o texto dentro do botão`);
  await naLargura(p, 1440);

  // trocar o quadro: escolher o novo e digitar o nome dele; o nome errado não deixa
  await p.locator(`${CONEXOES} .cfg-con-l`, { hasText: 'Quadro do Trello' }).locator('.botao', { hasText: 'Trocar' }).click();
  const dialogo = p.locator('.cfg-trocar');
  await dialogo.locator('.cfg-escolher-conexao button').first().waitFor();
  assert.deepEqual(await textos(dialogo.locator('.cfg-escolher-conexao button')), ['Arte · Promo 2027']);
  await dialogo.locator('.cfg-escolher-conexao button').click();
  assert.equal((await dialogo.locator('h2').textContent()).trim(), 'Para Arte · Promo 2027?');
  const trocar = dialogo.locator('.botao.perigoso');
  assert.equal(await trocar.isDisabled(), true);
  await dialogo.locator('input').fill('Arte · Promo');
  assert.equal(await trocar.isDisabled(), true);
  await dialogo.locator('input').fill('arte promo 2027');
  assert.equal(await trocar.isDisabled(), false);
  await capturar(p, `42-trocar-quadro-${nome}`);
  await trocar.click();
  await p.locator('.aviso', { hasText: 'Quadro trocado' }).waitFor();
  assert.equal(await dialogo.count(), 0);
  await p.waitForTimeout(500);
  assert.equal(await p.locator(`${CONEXOES} .cfg-con-l`, { hasText: 'Quadro do Trello' }).locator('.botao').evaluate((b) => b === document.activeElement), true, 'trocado o quadro, o foco volta ao "Trocar…" dele');
  // ligado de novo pelo nome: o quadro novo vale, e a IN, sem listas lá, vira exceção
  assert.equal(await resumo(p, CONEXOES), 'Trello: Arte · Promo 2027 · Teable: Base falsa');
  assert.equal(app.modulos().env.TRELLO_QUADRO, 'quadroNovo');
  assert.equal(app.modulos().env.TRELLO_LISTA_SP, 'lSP', 'a variável do Portainer fica; vale a coleção salva');
  assert.equal(JSON.parse(app.modulos().env.PRACAS).find((x) => x.sigla === 'SP').entrada, 'nlSP');
  assert.equal(await barra(p), '', 'a troca já salvou: nada pendente');
  // a IN, sem listas no quadro novo, é exceção na página Trello e praças (a bolinha na coluna)
  assert.match(await p.locator('.cfg-pag[data-pagina="trello"] .cfg-pag-n').textContent(), /\d/);
  await p.locator('.cfg-pag[data-pagina="trello"]').click();
  await p.locator(`${PRACAS} .cfg-exc:not(.saindo .cfg-exc)`).first().waitFor();
  assert.ok((await excecoes(p)).some((t) => /IN/.test(t)), 'a IN sem listas no quadro novo é exceção');
  await p.locator('.cfg-pag[data-pagina="sistema"]').click();
  await p.locator(CONEXOES).waitFor();
  await semRolagemDeLado(p, `conexões ${nome}, quadro trocado`);
  await capturar(p, `43-quadro-trocado-${nome}`);
  // o Trello cai na troca: o "Trocar…" desliga, e o foco vai ao título da página
  await p.route('**/api/configuracao/trocar', async (r) => {
    const secoes = await p.evaluate(() => fetch('/api/configuracao').then((x) => x.json()));
    secoes.conexoes.trelloForaDoAr = { servico: 'trello', desde: new Date().toISOString() };
    await r.fulfill({ json: secoes });
  });
  await p.locator(`${CONEXOES} .cfg-con-l`, { hasText: 'Quadro do Trello' }).locator('.botao').click();
  await dialogo.locator('.cfg-escolher-conexao button').click();
  await dialogo.locator('input').fill((await dialogo.locator('h2 em').textContent()).trim());
  await trocar.click();
  await dialogo.waitFor({ state: 'detached' });
  await p.waitForTimeout(500);
  assert.equal(await focoNaPagina(p), 'Sistema', 'com o "Trocar…" desligado, o foco vai ao título');
  await p.unroute('**/api/configuracao/trocar');

  // o aviso no topo: o acervo sem a coluna complexidade (a gravação da complexidade não funciona)
  teable.faltando.ARTES_acervo = ['complexidade'];
  await p.reload();
  await p.locator('.cfg-aviso-topo').waitFor();
  assert.match(await p.locator('.cfg-aviso-topo strong').textContent(), /^Acervo sem a coluna complexidade \(na API\)$/);
  // #330: um aviso só na Configuração: o do Sistema é o mesmo cartão dos Filmes e do Trello (o "!" no círculo)
  assert.equal(await p.locator('.cfg-aviso-topo.cfg-exc.problema .cfg-exc-ico').count(), 1);
  assert.equal(await p.locator('.cfg-aviso-topo').evaluate((el) => getComputedStyle(el).borderLeftWidth), '1px', 'sem unha');
  // o Sistema só chama atenção quando algo está errado: a bolinha na coluna e a linha de resumo
  assert.equal(await p.locator('.cfg-pag[data-pagina="sistema"] .cfg-pag-n.falta').count(), 1);
  assert.match(await p.locator('.cfg-resumo b').textContent(), /falta algo numa tabela do Teable/);
  // #368: o aviso é só consulta, sem link (o "ver as tabelas" não levava a nada); a tabela com aviso fica nas Conexões
  assert.equal(await p.locator('.cfg-aviso-topo button, .cfg-aviso-topo a').count(), 0, 'o aviso do topo sem link');
  assert.equal(await p.locator(`${CONEXOES} .cfg-tudo-l.com-aviso`).count(), 1);
  await semRolagemDeLado(p, `conexões ${nome}, aviso`);
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, `44-aviso-coluna-${nome}`);
  assert.deepEqual(erros, [], `conexões ${nome}: erros na página`);
  await ctx.close();
  await voltarAoPortainer(app, teable);
  console.log(`ok: conexões ${nome}: no Sistema, aberta com as tabelas, trocar o quadro com o nome digitado e o aviso da coluna`);
}

/* ---------- a seção Pessoas (#77) ---------- */

const PESSOAS = '.cfg-secao[data-secao="pessoas"]';
const PRECISA = `${PESSOAS} .cfg-precisa`;
const TABELA = `${PESSOAS} .cfg-tabela-pessoas`;
const caixinha = (p) => p.locator('.desfazer[role="status"]');
/** Espera a caixinha do desfazer sumir (o prazo acabou e a ação foi para o servidor). */
const esperarOPrazo = (p) => caixinha(p).waitFor({ state: 'detached', timeout: 15_000 });
const RITA = 'rita.nova@exemplo.com';
const CAIO = 'caio.visto@exemplo.com';
const NINA = 'nina.paz@exemplo.com';
const TEO = 'teo.reis@exemplo.com';
const PAPEIS = '.cfg-secao[data-secao="papeis"]';
const comoAdmin = (url, corpo) => fetch(new URL('/api/configuracao/pessoas', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).then((r) => r.json());
/** A tabela designers do começo, nada ignorado, a produção olhada de novo e as pessoas do começo (#203): o Otávio
    administrador, a Rita esperando o OK (adicionada sem OK), o Caio com o OK, sem função, e (#219) a Nina editora e o
    Téo designer, nenhum dos três entrou ainda. */
/** O banco do servidor do e2e (as Produções e o cadastro do PROMeiro, #423). */
let bancoDoE2e = null;
async function recomecarPessoas(app, url) {
  DESIGNERS.splice(0, DESIGNERS.length, ...designersDoComeco());
  // #423: os designers vivem no cadastro do PROMeiro, e as novidades vêm das Produções do PROMeiro: os dois de novo
  const agora = new Date().toISOString();
  const recente = new Date(Date.now() - 3 * 86_400_000).toISOString();
  bancoDoE2e.prepare("DELETE FROM cadastro_registros WHERE tabela = 'designers'").run();
  for (const d of designersDoComeco()) bancoDoE2e.prepare("INSERT INTO cadastro_registros (tabela, id, campos, copiado, criado_em) VALUES ('designers', ?, ?, 1, '')").run(d.id, JSON.stringify(d.fields));
  bancoDoE2e.prepare("DELETE FROM producoes WHERE id LIKE 'e2ePessoas%'").run();
  NA_PRODUCAO.forEach((nome, i) =>
    bancoDoE2e.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'RJ', 'entregue', ?, ?, ?, ?)").run(`e2ePessoas${i}`, `PESSOAS INVENTADA ${i} 20/11`, JSON.stringify(nome.split(/\s*[,;]\s*|\s+e\s+/)), recente, agora, agora),
  );
  for (const chave of [BIA_ENTROU, DUDA_ENTROU, 'saiu:recOtavio']) await comoAdmin(url, { acao: 'desfazer', chave });
  await comoAdmin(url, { acao: 'papel', email: OTAVIO, papel: 'admin' });
  await comoAdmin(url, { acao: 'pracas', email: OTAVIO, pracas: null });
  for (const [email, nome] of [[RITA, 'Rita Nova'], [CAIO, 'Caio Visto']]) await comoAdmin(url, { acao: 'papel', email, nome, papel: 'convidado' });
  await comoAdmin(url, { acao: 'adicionar', email: RITA, nome: 'Rita Nova' });
  await comoAdmin(url, { acao: 'adicionar', email: CAIO, nome: 'Caio Visto', ok: true });
  await comoAdmin(url, { acao: 'adicionar', email: NINA, nome: 'Nina Paz', papel: 'editor', pracas: null });
  await comoAdmin(url, { acao: 'adicionar', email: TEO, nome: 'Téo Reis', papel: 'designer', pracas: null });
  // quem um cenário de antes adicionou pela tela sai da espera (fica Designer)
  for (const tema of ['claro', 'escuro']) await comoAdmin(url, { acao: 'papel', email: `nova.${tema}@exemplo.com`, papel: 'designer' });
  await app.verificarPessoas();
}
const linhaDaPessoa = (p, email) => p.locator(`${PESSOAS} [data-email="${email}"]`);
const linhaNaTabela = (p, email) => p.locator(`${TABELA} .cfg-tp-linha[data-email="${email}"]`);
const naTabela = (p) => p.locator(`${TABELA} .cfg-tp-corpo > .vaga-y:not(.saindo) .cfg-tp-linha`).evaluateAll((ls) => ls.map((l) => l.dataset.email));
const balao = (p) => p.locator('.cfg-escolher:not([inert])');
const lupa = (p) => p.locator('.lupa-do-topo .busca.lupa input');
/** Espera as vagas que fecham sumirem da tabela. */
const semVagasSaindo = (p) => p.waitForFunction(() => !document.querySelector('.cfg-tp-corpo > .vaga-y.saindo'));

/** Muda a largura da janela e espera a barra do topo assentar: ela recolhe os nomes aos poucos até caber. */
async function naLargura(p, largura) {
  await p.setViewportSize({ width: largura, height: 1000 });
  await p.waitForFunction((largura) => innerWidth === largura && [...document.querySelectorAll('.barra-topo, .barra-topo *')].every((x) => !x.getClientRects().length || x.closest('.caminhos-do-topo') || x.getBoundingClientRect().right <= largura + 1), largura);
}
/** Os textos (com o seletor) que quebram em mais de uma linha. */
const emMaisDeUmaLinha = (alvo) =>
  alvo.evaluateAll((xs) => xs.filter((x) => x.getClientRects().length).filter((x) => {
    const r = document.createRange();
    r.selectNodeContents(x);
    return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1;
  }).map((x) => x.textContent.trim()));
/** Cada célula da linha tem o rótulo dela para o leitor de tela (o que saiu só da vista conta), e a cabeça presa cobre as linhas que passam. */
async function cabecaDaTabela(p, tabela, onde) {
  const m = await p.locator(tabela).evaluate((t) => {
    const naArvore = (linha) => [...t.querySelector(linha).children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.textContent.trim()).length;
    const cabeca = t.querySelector('.cfg-tp-cabeca');
    return { rotulos: naArvore('.cfg-tp-cabeca'), celulas: naArvore('.cfg-tp-linha'), fundo: getComputedStyle(cabeca).backgroundColor, cartao: getComputedStyle(t.closest('.cfg-secao')).backgroundColor, tamanhos: [...new Set([...cabeca.children].filter((c) => c.textContent.trim()).map((c) => getComputedStyle(c).fontSize))] };
  });
  assert.equal(m.rotulos, m.celulas, `${onde}: um rótulo para cada célula`);
  assert.equal(m.fundo, m.cartao, `${onde}: a cabeça presa no fundo do cartão`);
  assert.equal(m.tamanhos.length, 1, `${onde}: os rótulos do mesmo tamanho (${m.tamanhos})`);
}
/** A data em que cada pessoa entrou, à vista uma vez em cada linha: na coluna Entrou ou ao lado do e-mail. */
async function cadaUmComAData(p, onde) {
  const datas = await p.locator(`${TABELA} .cfg-tp-linha`).evaluateAll((ls) => ls.map((l) => [...l.querySelectorAll('.c-entrou, .c-entrou-junto')].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim())));
  assert.ok(datas.length && datas.every((d) => d.length === 1 && /\d\d\/\d\d\/\d\d|ainda não/.test(d[0])), `${onde}: a data em que entrou em cada linha (${JSON.stringify(datas)})`);
}
/** A cabeça de um grupo: a ação na ponta não fica por cima do título, e nada passa da cabeça. */
async function cabecaSemEncosto(p, secao, onde) {
  const m = await p.locator(`${secao} > .hoje-bloco-cabeca`).evaluate((c) => {
    const caixa = (el) => el.getBoundingClientRect();
    const texto = document.createRange();
    texto.selectNodeContents(c.querySelector('h2'));
    const [titulo, acao, cabeca] = [texto.getBoundingClientRect(), caixa(c.querySelector('.cabeca-extra')), caixa(c)];
    return { encosta: acao.left < titulo.right + 8 && acao.top < titulo.bottom && titulo.top < acao.bottom, passa: Math.max(titulo.right, acao.right) > cabeca.right };
  });
  assert.deepEqual(m, { encosta: false, passa: false }, `${onde}: a ação da cabeça e o título`);
}
/** A tabela densa: cada coluna começa no mesmo lugar em todas as linhas, e o que há numa célula não entra na vizinha nem
    passa da linha. */
async function colunasDaTabela(p, tabela, onde) {
  const erradas = await p.locator(tabela).evaluate((t) => {
    const linhas = [...t.querySelectorAll('.cfg-tp-linha')].map((l) => ({ fim: l.getBoundingClientRect().right, celulas: [...l.children].map((c) => {
      const conteudo = document.createRange();
      conteudo.selectNodeContents(c);
      const { left, top, bottom } = c.getBoundingClientRect();
      return { classe: c.className, x: Math.round(left), topo: top, base: bottom, largura: c.getBoundingClientRect().width, fim: Math.max(0, ...[...c.querySelectorAll('*')].map((x) => x.getBoundingClientRect().right), conteudo.getBoundingClientRect().right) };
    }).filter((c) => c.largura > 0) }));
    return linhas.flatMap((l, i) => l.celulas.flatMap((c, j) => {
      const limite = Math.min(l.fim, ...l.celulas.filter((v) => v.x > c.x && v.topo < c.base && c.topo < v.base).map((v) => v.x));
      return [c.x !== linhas[0].celulas[j].x && `linha ${i + 1}, ${c.classe}: começa em ${c.x}, e na primeira em ${linhas[0].celulas[j].x}`, c.fim > limite + 1 && `linha ${i + 1}, ${c.classe}: passa ${Math.round(c.fim - limite)} px`].filter(Boolean);
    }));
  });
  assert.deepEqual(erradas, [], `${onde}: as colunas da tabela`);
}

async function pessoas(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecarPessoas(app, url);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '' });
  assert.equal(await fundoEscuro(p), tema === 'dark');

  // o pontinho no menu do perfil: há novidade nas Pessoas (as três da produção e as duas que esperam)
  await p.locator('.perfil-botao.com-novidade').waitFor();
  await p.locator('.perfil-botao').click();
  const item = p.locator('.perfil-painel .perfil-link', { hasText: 'Configuração' });
  assert.equal(await item.locator('.perfil-ponto').count(), 1);
  // sem a descrição no menu: quantas, no nome do avatar
  assert.equal(await item.locator('small').count(), 0);
  assert.match(await p.locator('.perfil-botao').getAttribute('aria-label'), /5 novidades nas Pessoas/);
  // o papel de quem usa no perfil (#203)
  assert.ok((await p.locator('.perfil-painel .perfil-areas').textContent()).includes('Administrador'));
  await capturar(p, `50-pessoas-pontinho-${nome}`);
  // a bolinha leva às Pessoas, onde está a novidade
  await item.click();
  await p.waitForFunction(() => location.hash === '#/configuracao/pessoas');
  assert.equal(await p.locator('.cfg-pag[aria-current="page"]').getAttribute('data-pagina'), 'pessoas', 'com a novidade, o item Configuração abre as Pessoas');

  // as abas da página (#219): a AbaDaLista com o ícone; a fechada mostra só o ícone, com o nome no title
  const abas = p.locator('.cfg-abas-da-pagina [role="tab"]');
  await abas.first().waitFor();
  assert.deepEqual(await abas.evaluateAll((as) => as.map((a) => [a.getAttribute('aria-selected'), a.querySelector('.rot') ? 'nome' : a.getAttribute('data-dica')])), [['true', 'nome'], ['false', 'Papéis'], ['false', 'Cadastros']]);
  // a aba e o cartão contam as mesmas pessoas: quem tem papel
  const noCartao = (await p.locator('[data-secao="pessoas"] .cabeca-que-recolhe .prod-conta, [data-secao="pessoas"] .prod-conta').first().textContent()).match(/\d+/)[0];
  assert.equal((await abas.first().textContent()).match(/\d+/)[0], noCartao);

  // no topo, só o "Precisa de você": quem espera o OK (com a bolinha), quem tem o OK sem função e as novidades
  await p.locator(PRECISA).waitFor();
  assert.deepEqual(await textos(linhaDaPessoa(p, RITA).locator('button')), ['Dar o OK', 'Escolher o papel', 'ignorar']);
  assert.deepEqual(await textos(linhaDaPessoa(p, CAIO).locator('button')), ['Escolher o papel', 'ignorar']);
  assert.equal(await linhaDaPessoa(p, RITA).locator('.bolinha-aviso').count(), 1);
  // #423: o cadastro dos designers é do PROMeiro: "Cadastrar como designer" e "Marcar inativo" voltam, sem o Teable
  const novidade = (chave) => p.locator(`${PRECISA} [data-chave="${chave}"]`);
  assert.deepEqual(await textos(novidade(DUDA_ENTROU).locator('a, button')), ['Cadastrar como designer', 'Tornar admin', 'ignorar']);
  assert.deepEqual(await textos(novidade('saiu:recOtavio').locator('a, button')), ['Marcar inativo', 'Tirar de admin', 'ignorar']);
  assert.equal(await p.locator('a.cfg-no-teable').count(), 0);
  // nada de unha: nenhuma faixa na borda esquerda do bloco
  assert.deepEqual(await p.locator(PRECISA).evaluate((el) => { const c = getComputedStyle(el); return [c.borderLeftWidth === c.borderRightWidth, c.boxShadow.includes('inset')]; }), [true, false]);
  await semRolagemDeLado(p, `pessoas ${nome}, precisa de você`);
  await capturar(p, `51-pessoas-precisa-de-voce-${nome}`);

  // dar o OK à Rita: a vaga fecha, a caixinha oferece desfazer; desfeito, nada foi ao servidor
  await linhaDaPessoa(p, RITA).locator('.botao', { hasText: 'Dar o OK' }).click();
  await caixinha(p).filter({ hasText: 'Rita Nova agora vê o PROMeiro.' }).waitFor();
  await capturar(p, `52-pessoas-ok-caixinha-${nome}`);
  await caixinha(p).locator('.botao-texto', { hasText: 'Desfazer' }).click();
  await linhaDaPessoa(p, RITA).waitFor();
  // de novo, até o fim do prazo: ela passa para "com OK, sem função"
  await linhaDaPessoa(p, RITA).locator('.botao', { hasText: 'Dar o OK' }).click();
  await esperarOPrazo(p);
  await p.locator(`${PRECISA} .cfg-precisa-l.comOk[data-email="${RITA}"]`).waitFor();
  assert.equal((await (await fetch(new URL('/api/eu', url), { headers: { 'cf-access-authenticated-user-email': RITA } })).json()).permissoes.join(), 'ver');

  // escolher o papel do Caio no balão: vai para a tabela, com o papel
  await linhaDaPessoa(p, CAIO).locator('.botao', { hasText: 'Escolher o papel' }).click();
  await balao(p).waitFor();
  await capturar(p, `53-pessoas-escolher-o-papel-${nome}`);
  // #438: o Coordenador de design está entre os papéis que se dão, como tudo do Produtor do design (sem o "e mais 0")
  const coordenadorDeDesign = (await balao(p).locator('button', { hasText: /^Coordenador de design/ }).innerText()).replace(/\s+/g, ' ');
  assert.match(coordenadorDeDesign, /tudo do Produtor do design/);
  assert.doesNotMatch(coordenadorDeDesign, /e mais/);
  if (CAPTURAS) {
    await balao(p).locator('button', { hasText: /^Coordenador de design/ }).scrollIntoViewIfNeeded();
    await capturar(p, `53b-pessoas-coordenador-de-design-${nome}`);
  }
  await balao(p).locator('button', { hasText: /^Designer/ }).click();
  await esperarOPrazo(p);
  await linhaNaTabela(p, CAIO).waitFor();
  assert.equal((await linhaNaTabela(p, CAIO).locator('.cfg-papel-da-pessoa').textContent()).trim(), 'Designer');

  // a tabela densa: o nome em preto para quem já entrou (a Lia) e em cinza mais claro para quem ainda não (o Otávio)
  const corDoNome = (email) => linhaNaTabela(p, email).locator('.c-nome b').evaluate((b) => [b.className, getComputedStyle(b).color]);
  const [lia, otavio] = [await corDoNome(LIA), await corDoNome(OTAVIO)];
  assert.deepEqual([lia[0], otavio[0]], ['entrou', 'ainda-nao']);
  assert.notEqual(lia[1], otavio[1]);
  const tinta = await p.evaluate(() => { const s = document.createElement('span'); s.style.color = 'var(--tinta)'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; });
  assert.equal(lia[1], tinta);
  // "você" e a chave-mestra: sem a caixa de marcar, e o papel não muda
  assert.deepEqual(await textos(linhaNaTabela(p, LIA).locator('.cfg-selo-voce, .cfg-selo-mestra')), ['você', 'chave-mestra']);
  assert.equal(await linhaNaTabela(p, LIA).locator('.cfg-marca').count(), 0);
  assert.equal(await linhaNaTabela(p, LIA).locator('.cfg-papel-da-pessoa').isDisabled(), true);
  await semRolagemDeLado(p, `pessoas ${nome}, a tabela`);
  await p.locator(TABELA).scrollIntoViewIfNeeded();
  await capturar(p, `54-pessoas-tabela-${nome}`);
  // com a coluna da Configuração aberta, o cartão é estreito no tablet e no notebook: a cabeça e a tabela se arrumam nele
  for (const largura of [601, 768, 901, 1024, 1140, 1440]) {
    await naLargura(p, largura);
    await cabecaSemEncosto(p, PESSOAS, `pessoas ${nome}, ${largura} px`);
    await colunasDaTabela(p, TABELA, `pessoas ${nome}, ${largura} px`);
    await cadaUmComAData(p, `pessoas ${nome}, ${largura} px`);
    await cabecaDaTabela(p, TABELA, `pessoas ${nome}, ${largura} px`);
    const foraDoRotulo = await p.locator(TABELA).evaluate((t) => ['.c-papel', '.c-pracas'].filter((classe, i) => {
      const [rotulo, celula] = ['.cfg-tp-cabeca', '.cfg-tp-linha'].map((l) => t.querySelector(`${l} ${classe}`).getBoundingClientRect());
      return Math.abs(rotulo.left - celula.left) > 1 || (i && celula.left < t.querySelector('.cfg-tp-linha .c-papel').getBoundingClientRect().right);
    }));
    assert.deepEqual(foraDoRotulo, [], `pessoas ${nome}, ${largura} px: o papel e as praças lado a lado, cada um embaixo do rótulo`);
    assert.equal(await p.locator(`${TABELA} .cfg-tp-cabeca .c-entrou button`).isVisible(), largura > 900, `pessoas ${nome}, ${largura} px: ordenar pela data`);
    assert.deepEqual(await emMaisDeUmaLinha(p.locator(`${TABELA} .c-email > span`)), [], `pessoas ${nome}, ${largura} px: o e-mail numa linha`);
    await semRolagemDeLado(p, `pessoas ${nome}, ${largura} px`);
  }

  // a ordem: pelo nome (a seta), e pelo papel, que inverte no segundo clique (o que muda de lugar desliza)
  const cabeca = (coluna) => p.locator(`${TABELA} .cfg-tp-cabeca [role="columnheader"]`, { hasText: coluna });
  assert.equal(await cabeca('Pessoa').getAttribute('aria-sort'), 'ascending');
  const peloNome = await naTabela(p);
  await cabeca('Papel').locator('button').click();
  assert.equal(await cabeca('Papel').getAttribute('aria-sort'), 'ascending');
  const pelaOrdem = await textos(p.locator(`${TABELA} .cfg-tp-linha .cfg-papel-da-pessoa`));
  assert.equal(pelaOrdem[0], 'Administrador');
  await cabeca('Papel').locator('button').click();
  assert.equal(await cabeca('Papel').getAttribute('aria-sort'), 'descending');
  assert.notEqual((await textos(p.locator(`${TABELA} .cfg-tp-linha .cfg-papel-da-pessoa`)))[0], 'Administrador');
  await capturar(p, `55-pessoas-ordem-pelo-papel-${nome}`);
  await cabeca('Pessoa').locator('button').click();
  assert.deepEqual(await naTabela(p), peloNome);

  // os filtros: o papel (as vagas de quem sai fecham) e a praça
  const filtro = (grupo, texto) => p.locator(`${PESSOAS} .cfg-filtros[aria-label="${grupo}"] .cfg-filtro`, { hasText: texto });
  await filtro('Filtrar por papel', 'Editor').click();
  await semVagasSaindo(p);
  assert.deepEqual(await naTabela(p), [NINA]);
  assert.equal(await filtro('Filtrar por papel', 'Editor').getAttribute('aria-pressed'), 'true');
  await capturar(p, `56-pessoas-filtro-editor-${nome}`);
  await filtro('Filtrar por papel', 'Todos').click();
  await semVagasSaindo(p);

  // a lupa do topo busca na tabela
  await lupa(p).fill('otávio');
  await semVagasSaindo(p);
  assert.deepEqual(await naTabela(p), [OTAVIO]);
  await capturar(p, `57-pessoas-busca-${nome}`);
  await lupa(p).fill('ninguém assim');
  await p.locator(`${TABELA} .nada-na-busca`).waitFor();
  await lupa(p).press('Escape');
  await semVagasSaindo(p);

  // trocar o papel do Otávio vale na hora, e o desfazer volta o de antes
  await linhaNaTabela(p, OTAVIO).locator('.cfg-papel-da-pessoa').click();
  await balao(p).locator('button', { hasText: /^Produtor do design/ }).click();
  await caixinha(p).filter({ hasText: 'agora é Produtor do design' }).waitFor();
  assert.equal((await linhaNaTabela(p, OTAVIO).locator('.cfg-papel-da-pessoa').textContent()).trim(), 'Produtor do design');
  await caixinha(p).locator('.botao-texto', { hasText: 'Desfazer' }).click();
  await linhaNaTabela(p, OTAVIO).locator('.cfg-papel-da-pessoa', { hasText: 'Administrador' }).waitFor();
  // as praças do Otávio: só o SP (a etiqueta fica laranja), e o filtro da praça acha ele
  await linhaNaTabela(p, OTAVIO).locator('.cfg-pracas-da-pessoa').click();
  await balao(p).locator('button', { hasText: 'SP' }).click();
  await linhaNaTabela(p, OTAVIO).locator('.cfg-pracas-da-pessoa.limitada', { hasText: 'SP' }).waitFor();
  await p.keyboard.press('Escape');
  await filtro('Filtrar por praça', 'só SP').click();
  await semVagasSaindo(p);
  assert.deepEqual(await naTabela(p), [OTAVIO]);
  await capturar(p, `58-pessoas-filtro-praca-${nome}`);
  await filtro('Filtrar por praça', 'todas').first().click();
  await semVagasSaindo(p);
  await esperarOPrazo(p);

  // a ação em grupo: marcar a Nina, o Téo e o Caio; a barra das marcadas; o papel de todos de uma vez, com desfazer
  for (const email of [NINA, TEO, CAIO]) await linhaNaTabela(p, email).locator('.cfg-marca').check();
  const barra = p.locator(`${PESSOAS} .cfg-selecao`);
  await barra.waitFor();
  assert.equal((await barra.locator('.cfg-selecao-n').textContent()).trim(), '3 marcadas');
  assert.equal(await p.locator(`${TABELA} .cfg-tp-cabeca .cfg-marca`).evaluate((c) => c.indeterminate), true);
  await capturar(p, `59-pessoas-marcadas-${nome}`);
  // na janela baixa, a barra gruda no pé
  const janela = p.viewportSize();
  await p.setViewportSize({ ...janela, height: 620 });
  await caberiaACaixinha(p, '.cfg-selecao', 'a barra das marcadas');
  await p.setViewportSize(janela);
  await barra.locator('button', { hasText: 'Mudar o papel' }).click();
  await balao(p).waitFor();
  await capturar(p, `59b-pessoas-grupo-papel-${nome}`);
  await balao(p).locator('button', { hasText: /^Redator/ }).click();
  await caixinha(p).filter({ hasText: '3 pessoas agora são Redator.' }).waitFor();
  await barra.waitFor({ state: 'detached' });
  for (const email of [NINA, TEO, CAIO]) assert.equal((await linhaNaTabela(p, email).locator('.cfg-papel-da-pessoa').textContent()).trim(), 'Redator');
  await capturar(p, `59c-pessoas-grupo-caixinha-${nome}`);
  await caixinha(p).locator('.botao-texto', { hasText: 'Desfazer' }).click();
  await linhaNaTabela(p, NINA).locator('.cfg-papel-da-pessoa', { hasText: 'Editor' }).waitFor();
  await linhaNaTabela(p, TEO).locator('.cfg-papel-da-pessoa', { hasText: 'Designer' }).waitFor();
  // as praças de várias: só RJ, que vale no servidor
  for (const email of [NINA, TEO]) await linhaNaTabela(p, email).locator('.cfg-marca').check();
  await barra.locator('button', { hasText: 'Mudar as praças' }).click();
  await balao(p).locator('button', { hasText: 'só RJ' }).click();
  await caixinha(p).filter({ hasText: '2 pessoas: RJ.' }).waitFor();
  await esperarOPrazo(p);
  const doServidor = (await (await fetch(new URL('/api/configuracao/pessoas', url), { headers: { 'cf-access-authenticated-user-email': LIA } })).json()).pessoas;
  assert.deepEqual([NINA, TEO].map((e) => doServidor.find((x) => x.email === e).pracas), [['RJ'], ['RJ']]);

  // + Adicionar pelo e-mail: o card aberto cresce do botão; quem entra na tabela ainda não entrou (o nome em cinza)
  await p.locator(`${PESSOAS} .cfg-mais-pessoa`).click();
  const card = p.locator('.card-aberto .cfg-nova-pessoa');
  await card.waitFor();
  const novo = `nova.${nome}@exemplo.com`;
  await card.getByLabel('E-mail').fill(novo);
  await card.getByLabel('Nome').fill(`Nova ${nome}`);
  await capturar(p, `60-pessoas-adicionar-${nome}`);
  await card.locator('.botao.primario', { hasText: 'Adicionar' }).click();
  await card.waitFor({ state: 'detached' });
  // Convidado com o OK: vai para o "Precisa de você", com OK sem função
  await p.locator(`${PRECISA} .cfg-precisa-l.comOk[data-email="${novo}"]`).waitFor();

  // ignorar uma novidade: a vaga fecha, a caixinha; no fim do prazo, nas ignoradas
  await novidade(DUDA_ENTROU).locator('.botao-texto', { hasText: 'ignorar' }).click();
  await caixinha(p).filter({ hasText: 'Duda Reis ignorado.' }).waitFor();
  await esperarOPrazo(p);
  await p.locator(`${PESSOAS} .cfg-ignoradas summary`).click();
  await p.locator(`${PESSOAS} .cfg-ignoradas [data-chave="${DUDA_ENTROU}"]`).waitFor();
  await semRolagemDeLado(p, `pessoas ${nome}, o fim`);
  // ignorar não grava nada no cadastro dos designers (nem na cópia do Teable)
  assert.deepEqual(DESIGNERS, designersDoComeco(), 'nada gravado na tabela designers do Teable');
  assert.deepEqual(erros, [], `pessoas ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: pessoas ${nome}: as abas, o "Precisa de você" (o OK com a caixinha, o papel pelo balão, "Cadastrar como designer", ignorar), a tabela (preto e cinza, a ordem, os filtros, a lupa), o papel e as praças, a ação em grupo com desfazer, adicionar no card aberto`);
}

async function papeis(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
  await p.locator(`${PAPEIS} .cfg-matriz`).waitFor();
  // a coluna de um papel na cabeça: as três células (#303: o nome, quantas pessoas e a base, com o apagar)
  const coluna = (id) => p.locator(`${PAPEIS} .cfg-matriz thead [data-papel="${id}"]`);
  const cel = (perm, papel) => p.locator(`${PAPEIS} tr[data-permissao="${perm}"] td[data-papel="${papel}"] .interruptor`);
  // os papéis nas colunas, com quantas pessoas e a base; as permissões nas linhas, agrupadas por tema
  assert.deepEqual(await textos(p.locator(`${PAPEIS} .cfg-matriz-papel .cfg-papel-titulo .nome`)), ['Administrador', 'Produtor da edição', 'Produtor do design', 'Designer', 'Redator', 'Editor', 'Convidado', 'Coordenador de promo', 'Diretor de promo', 'Coordenador de design']);
  assert.deepEqual(await textos(p.locator(`${PAPEIS} .cfg-matriz-tema th`)), ['Roteiros', 'Filmes e produção', 'Pauta', 'Escala', 'Cadastros', 'Arquivo e manutenção', 'Configuração', 'Ponto e plantão']);
  assert.deepEqual(await textos(p.locator(`${PAPEIS} .cfg-matriz-base .cfg-papel-base-botao, ${PAPEIS} .cfg-matriz-base .cfg-papel-base-fixa`)), ['pode tudo', 'tudo do Editor', 'tudo do Designer', 'sem base', 'sem base', 'sem base', 'só vê, com o OK', 'tudo do Redator', 'tudo do Redator', 'tudo do Produtor do design']);
  // o Administrador: a Configuração travada e ligada; nada de check verde (o interruptor acende no laranja)
  assert.deepEqual([await cel('configuracao', 'admin').getAttribute('aria-disabled'), await cel('configuracao', 'admin').getAttribute('aria-checked')], ['true', 'true']);
  assert.equal(await p.locator(`${PAPEIS} .cfg-matriz tbody td svg`).count(), 0);
  // a herança à vista (#215): o Produtor da edição tem o "editar" do Editor, travado, com o "do Editor" à mão
  const editar = cel('editar', 'produtor-edicao');
  assert.deepEqual([await editar.getAttribute('aria-checked'), await editar.getAttribute('aria-disabled'), await editar.getAttribute('data-dica')], ['true', 'true', 'vem do Editor: muda lá, ou troque a base']);
  assert.equal((await editar.locator('.cfg-do-papel').textContent()).trim(), 'do Editor');
  // a que é dele (as ilhas) liga e desliga na hora
  const ilhas = cel('ilhas', 'produtor-edicao');
  assert.equal(await ilhas.getAttribute('aria-disabled'), null);
  await ilhas.click();
  await p.locator(`${PAPEIS} tr[data-permissao="ilhas"] td[data-papel="produtor-edicao"] .interruptor[aria-checked="false"]`).waitFor();
  await ilhas.click();
  await p.locator(`${PAPEIS} tr[data-permissao="ilhas"] td[data-papel="produtor-edicao"] .interruptor[aria-checked="true"]`).waitFor();
  await semRolagemDeLado(p, `papéis ${nome}`);
  await capturar(p, `61-papeis-tabela-${nome}`);
  // #431: o Coordenador e o Diretor de promo, no fim, com o Redator de base e o aprovar roteiro ligado (o próprio)
  for (const id of ['coordenador-de-promo', 'diretor-de-promo']) {
    assert.deepEqual([await cel('aprovar-roteiro', id).getAttribute('aria-checked'), await cel('aprovar-roteiro', id).getAttribute('aria-disabled')], ['true', null]);
    assert.equal(await cel('escrever', id).getAttribute('data-dica'), 'vem do Redator: muda lá, ou troque a base');
  }
  // #438: o Coordenador de design, tudo do Produtor do design (as dele vêm de lá) e nada a mais
  assert.deepEqual([await cel('escala-arte', 'coordenador-de-design').getAttribute('aria-checked'), await cel('escala-arte', 'coordenador-de-design').getAttribute('data-dica')], ['true', 'vem do Produtor do design: muda lá, ou troque a base']);
  assert.equal(await cel('pauta', 'coordenador-de-design').getAttribute('aria-checked'), 'false');
  if (CAPTURAS) {
    // a tabela rolada até o fim, para ver as colunas novas (a rolagem é da própria tabela)
    const rolarAteOFim = () =>
      p.locator(`${PAPEIS} .cfg-matriz`).evaluate((t) => {
        let el = t;
        while (el && el.scrollWidth <= el.clientWidth + 1) el = el.parentElement;
        if (el) el.scrollLeft = el.scrollWidth;
        return el ? el.scrollLeft : 0;
      });
    await p.waitForTimeout(300);
    // com os 10 papéis (#438), a 1440 px a tabela já cabe na caixa: rola só se precisar, e a última coluna fica à vista
    await rolarAteOFim();
    const [direitaDaColuna, direitaDaCaixa] = await Promise.all([coluna('coordenador-de-design').first().evaluate((c) => c.getBoundingClientRect().right), p.locator(`${PAPEIS} .cfg-matriz-caixa`).evaluate((c) => c.getBoundingClientRect().right)]);
    assert.ok(direitaDaColuna <= direitaDaCaixa + 1, `papéis ${nome}: as colunas novas à vista`);
    await capturar(p, `61b-papeis-de-promo-${nome}`);
  }
  // o balão da base: o Editor não pode herdar do Produtor da edição (seria uma volta)
  await coluna('editor').locator('.cfg-papel-base-botao').click();
  await balao(p).waitFor();
  assert.equal(await balao(p).locator('button[data-valor="produtor-edicao"]').isDisabled(), true);
  await capturar(p, `62-papeis-balao-da-base-${nome}`);
  await p.keyboard.press('Escape');
  await p.mouse.click(5, 5);
  await balao(p).waitFor({ state: 'detached' });
  // a lupa filtra as permissões
  await lupa(p).fill('ilhas');
  assert.deepEqual(await p.locator(`${PAPEIS} tr[data-permissao]`).evaluateAll((ts) => ts.map((t) => t.dataset.permissao)), ['ilhas']);
  await lupa(p).press('Escape');
  // criar (a coluna entra), ligar, a base (o que vem do Designer fica travado), tirar a base, renomear e apagar
  const papel = `Designer ${nome === 'claro' ? 4 : 5}`;
  await p.locator(`${PAPEIS} .cfg-mais-papel`).click();
  await p.locator(`${PAPEIS} .cfg-papel-novo input`).fill(papel);
  await p.locator(`${PAPEIS} .cfg-papel-novo .botao.primario`).click();
  const nova = p.locator(`${PAPEIS} .cfg-matriz-papel`, { hasText: papel });
  await nova.waitFor();
  const id = await nova.getAttribute('data-papel');
  await cel('revisar', id).click();
  await p.locator(`${PAPEIS} tr[data-permissao="revisar"] td[data-papel="${id}"] .interruptor[aria-checked="true"]`).waitFor();
  await coluna(id).locator('.cfg-papel-base-botao').click();
  await balao(p).locator('button', { hasText: /^Designer/ }).first().click();
  await coluna(id).locator('.cfg-papel-base-botao', { hasText: 'tudo do Designer' }).waitFor();
  assert.equal(await cel('producoes', id).getAttribute('data-dica'), 'vem do Designer: muda lá, ou troque a base');
  await capturar(p, `63-papeis-novo-com-base-${nome}`);
  await coluna(id).locator('.cfg-papel-base-botao').click();
  await balao(p).locator('button', { hasText: 'sem base' }).click();
  await coluna(id).locator('.cfg-papel-base-botao', { hasText: 'sem base' }).waitFor();
  assert.deepEqual([await cel('producoes', id).getAttribute('aria-checked'), await cel('producoes', id).getAttribute('aria-disabled')], ['true', null]);
  await coluna(id).first().hover();
  await coluna(id).locator('.cfg-lapis').click();
  await coluna(id).locator('.cfg-papel-nome input').fill(`${papel} RJ`);
  await coluna(id).locator('.cfg-papel-nome .botao.primario').click();
  await coluna(id).locator('.cfg-papel-titulo .nome', { hasText: `${papel} RJ` }).waitFor();
  await coluna(id).last().hover();
  await coluna(id).locator('.cfg-apagar-papel').click();
  await caixinha(p).filter({ hasText: `${papel} RJ apagado` }).waitFor();
  assert.equal(await coluna(id).count(), 0);
  await caixinha(p).locator('.botao-texto', { hasText: 'Desfazer' }).click();
  await coluna(id).first().waitFor();
  await coluna(id).last().hover();
  await coluna(id).locator('.cfg-apagar-papel').click();
  await esperarOPrazo(p);
  assert.equal(await coluna(id).count(), 0);
  await semRolagemDeLado(p, `papéis ${nome}, o fim`);
  assert.deepEqual(erros, [], `papéis ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: papéis ${nome}: a tabela por tema, a herança à vista (o "do Editor" travado), ligar e desligar, o balão da base sem volta, a lupa, criar com base, renomear, apagar com desfazer`);
}

/** A cabeça da tabela dos papéis (#303): por papel, o nome, a contagem e o seletor (ou a nota) de cada coluna. */
const PECAS_DA_CABECA = { nome: '.cfg-papel-titulo .nome', conta: '.cfg-papel-conta', base: '.cfg-papel-base-botao, .cfg-papel-base-fixa' };
/**
 * O que está fora do lugar na cabeça da tabela dos papéis (#303): as três linhas (o nome pelo pé, a contagem e o
 * seletor pelo topo) no mesmo nível em todas as colunas; nada sai da própria célula; a tabela cabe na caixa ou rola num
 * filho de dentro, recuado do raio de baixo, com a coluna das permissões parada; e, rolada até o fim, a última coluna
 * fica inteira dentro da caixa.
 */
const foraDaCabeca = (p) =>
  p.evaluate(async (pecas) => {
    const fora = [];
    const tabela = document.querySelector('.cfg-matriz');
    const caixa = document.querySelector('.cfg-matriz-caixa');
    const ids = [...new Set([...tabela.querySelectorAll('thead [data-papel]')].map((c) => c.dataset.papel))];
    const de = (id, sel) => [...tabela.querySelectorAll(`thead [data-papel="${id}"]`)].flatMap((c) => [...c.querySelectorAll(sel)]);
    const nivel = (nome, borda) => {
      const v = ids.map((id) => {
        const e = de(id, pecas[nome])[0];
        if (!e) {
          fora.push(`${id}: sem ${nome}`);
          return null;
        }
        return Math.round(e.getBoundingClientRect()[borda]);
      });
      const ok = v.filter((x) => x !== null);
      if (ok.length && Math.max(...ok) - Math.min(...ok) > 1) fora.push(`${nome} desalinhado (${borda}): ${ids.map((id, i) => `${id}=${v[i]}`).join(' ')}`);
    };
    nivel('nome', 'bottom');
    nivel('conta', 'top');
    nivel('base', 'top');
    // nada sai da própria célula (a nota do Convidado quebra dentro da coluna)
    for (const id of ids)
      for (const sel of Object.values(pecas))
        for (const e of de(id, sel)) {
          const r = e.getBoundingClientRect();
          const c = e.closest('th, td').getBoundingClientRect();
          if (r.left < c.left - 0.5 || r.right > c.right + 0.5) fora.push(`${id}: "${e.textContent.trim()}" sai da coluna`);
        }
    // quem rola para o lado: a própria caixa ou um filho de dentro dela
    let rolo = tabela.parentElement;
    while (rolo && rolo !== caixa && !/auto|scroll/.test(getComputedStyle(rolo).overflowX)) rolo = rolo.parentElement;
    const cc = getComputedStyle(caixa);
    const raio = Math.max(parseFloat(cc.borderBottomLeftRadius) || 0, parseFloat(cc.borderBottomRightRadius) || 0);
    const rolaDeLado = rolo.scrollWidth > rolo.clientWidth + 1;
    if (!rolaDeLado && tabela.getBoundingClientRect().right > caixa.getBoundingClientRect().right - (parseFloat(cc.borderRightWidth) || 0) + 0.5) fora.push('a tabela passa da caixa sem rolar');
    if (rolaDeLado) {
      const b = caixa.getBoundingClientRect();
      const r = rolo.getBoundingClientRect();
      if (raio >= 6 && (rolo === caixa || b.bottom - r.bottom < raio - 1)) fora.push(`a rolagem de lado passa sobre o canto (faltam ${Math.round(raio - (rolo === caixa ? 0 : b.bottom - r.bottom))}px)`);
      if (r.left < b.left - 0.5 || r.right > b.right + 0.5) fora.push('quem rola passa da caixa');
      rolo.scrollLeft = rolo.scrollWidth;
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const perm = tabela.querySelector('thead .cfg-matriz-perm').getBoundingClientRect();
      if (Math.abs(perm.left - (r.left + rolo.clientLeft)) > 1) fora.push(`a coluna das permissões não fica parada (${Math.round(perm.left)} × ${Math.round(r.left)})`);
      const ultima = de(ids[ids.length - 1], pecas.base)[0].closest('th, td').getBoundingClientRect();
      if (ultima.right > r.left + rolo.clientLeft + rolo.clientWidth + 0.5) fora.push('a última coluna fica cortada mesmo rolada até o fim');
      rolo.scrollLeft = 0;
    }
    return { fora, rolaDeLado };
  }, PECAS_DA_CABECA);

/** O estilo visual (#265) de quem abre: a preferência `tema.estilo`, guardada pela API como o perfil faz. */
const lembrarOEstilo = async (api, estilo) => {
  const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'tema.estilo': estilo }) });
  assert.equal(r.status, 200, `o estilo ${estilo} guardado`);
};

async function cabecaDosPapeis(navegador, { url, api }) {
  const vistas = [];
  for (const largura of [1024, 1280, 1600]) for (const tema of esquemasDaRodada()) vistas.push({ largura, tema, estilo: 'classico' });
  // os outros estilos só no visual: na conferência a rodada tem só o Clássico
  for (const v of variantes({ temas: ['claro', 'escuro'], estilos: ESTILOS })) if (v.estilo !== 'classico') vistas.push({ largura: 1280, tema: v.tema === 'escuro' ? 'dark' : 'light', estilo: v.estilo });
  for (const { largura, tema, estilo } of vistas) {
    const nome = `${largura}-${estilo}-${tema === 'dark' ? 'escuro' : 'claro'}`;
    await lembrarOEstilo(api, estilo);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 900 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
    await p.locator(estilo === 'classico' ? 'html:not([data-estilo])' : `html[data-estilo="${estilo}"]`).waitFor({ state: 'attached' });
    await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
    await p.locator(`${PAPEIS} .cfg-matriz`).waitFor();
    await p.evaluate(() => document.fonts.ready);
    const { fora, rolaDeLado } = await foraDaCabeca(p);
    await capturar(p, `64-papeis-cabeca-${nome}`, false);
    assert.deepEqual(fora, [], `a cabeça dos papéis em ${nome}`);
    // com a coluna da permissão em 190 px (F14, 4776513d), os 10 papéis rolam dentro da caixa em qualquer largura: a
    // borda direita esmaece enquanto há o que rolar e fica nítida no fim
    assert.equal(rolaDeLado, true, `${nome}: a tabela rola dentro da caixa`);
    const esmaecer = () =>
      p.locator(`${PAPEIS} .cfg-matriz-rolo`).evaluate(async (r) => {
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const c = getComputedStyle(r);
        return { px: c.getPropertyValue('--cfg-esmaece').trim(), mascara: (c.maskImage || c.webkitMaskImage).startsWith('linear-gradient') };
      });
    assert.deepEqual(await esmaecer(), { px: '48px', mascara: true }, `${nome}: a borda direita esmaece`);
    await p.locator(`${PAPEIS} .cfg-matriz-rolo`).evaluate((r) => (r.scrollLeft = r.scrollWidth));
    assert.equal((await esmaecer()).px, '0px', `${nome}: no fim da rolagem, a borda fica nítida`);
    await p.locator(`${PAPEIS} .cfg-matriz-rolo`).evaluate((r) => (r.scrollLeft = 0));
    await semRolagemDeLado(p, `a cabeça dos papéis em ${nome}`);
    assert.deepEqual(erros, [], `a cabeça dos papéis em ${nome}: erros na página`);
    await ctx.close();
    console.log(`ok: a cabeça dos papéis em ${nome}: os nomes, as contagens e os seletores alinhados, nada cortado, a rolagem de lado dentro do raio, esmaecendo, com a coluna das permissões parada`);
  }
  await lembrarOEstilo(api, 'classico');
}

/**
 * O Redator não se mistura (#326): na tabela dos papéis, ligar o que misturaria o Redator com o Editor ou o Designer
 * fica travado com o motivo, e a base também; o conflito de antes (o banco já tinha o Redator com o "editar") fica como
 * está, aparece para a administradora (a cabeça do papel, o "Precisa de você" das Pessoas e o do Hoje) e o papel
 * misturado não se oferece a mais ninguém; desligar resolve.
 */
async function misturaDoRedator(navegador, s, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const cel = (p, perm, papel) => p.locator(`${PAPEIS} tr[data-permissao="${perm}"] td[data-papel="${papel}"] .interruptor`);
  const coluna = (p, id) => p.locator(`${PAPEIS} .cfg-matriz thead [data-papel="${id}"]`);
  const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
  await p.locator(`${PAPEIS} .cfg-matriz`).waitFor();
  for (const [perm, papel] of [['editar', 'redator'], ['producoes', 'redator'], ['escrever', 'editor'], ['escrever', 'designer'], ['escrever', 'produtor-edicao']]) {
    assert.equal(await cel(p, perm, papel).getAttribute('aria-disabled'), 'true', `${papel}: ${perm} travado`);
    assert.match(await cel(p, perm, papel).getAttribute('data-dica'), /o Redator não se mistura com o Editor nem com o Designer/);
  }
  // o Editor e o Designer juntos, sim
  assert.equal(await cel(p, 'editar', 'designer').getAttribute('aria-disabled'), null, 'o Designer pode editar');
  await coluna(p, 'redator').locator('.cfg-papel-base-botao').click();
  await balao(p).waitFor();
  for (const base of ['editor', 'designer']) assert.equal(await balao(p).locator(`button[data-valor="${base}"]`).isDisabled(), true, `o Redator não herda do ${base}`);
  await capturar(p, `65-mistura-balao-da-base-${nome}`);
  await p.keyboard.press('Escape');
  await p.mouse.click(5, 5);
  await balao(p).waitFor({ state: 'detached' });
  assert.equal(await p.locator(`${PAPEIS} .cfg-papel-mistura`).count(), 0, 'sem conflito, nada na cabeça');

  // o conflito de antes: o Redator do banco já tinha o "editar", e a Rita é Redatora
  const rita = `rita.${nome}@exemplo.com`;
  const r = await fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'adicionar', email: rita, nome: `Rita ${nome}`, papel: 'redator' }) });
  assert.equal(r.status, 200, 'a Rita, Redatora');
  const redator = s.db.prepare("SELECT permissoes FROM papeis WHERE id = 'redator'").get();
  s.db.prepare("UPDATE papeis SET permissoes = ? WHERE id = 'redator'").run(JSON.stringify([...JSON.parse(redator.permissoes), 'editar']));
  await p.reload();
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
  await coluna(p, 'redator').locator('.cfg-papel-mistura', { hasText: 'junta Redator e Editor' }).waitFor();
  // nada mudou sozinho: o "editar" continua ligado, e desligar não é travado
  assert.deepEqual([await cel(p, 'editar', 'redator').getAttribute('aria-checked'), await cel(p, 'editar', 'redator').getAttribute('aria-disabled')], ['true', null]);
  assert.deepEqual((await foraDaCabeca(p)).fora, [], 'a cabeça com o conflito continua alinhada');
  await semRolagemDeLado(p, `mistura ${nome}, papéis`);
  await capturar(p, `66-mistura-papeis-${nome}`);
  // nas Pessoas: a Rita no "Precisa de você", e o balão do papel não oferece o Redator
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Pessoas"]').click();
  const linha = p.locator(`${PESSOAS} .cfg-precisa-l.mistura[data-email="${rita}"]`);
  await linha.waitFor();
  assert.match(await linha.innerText(), /Redator junta Redator e Editor · escolha um papel só/);
  await semRolagemDeLado(p, `mistura ${nome}, pessoas`);
  await capturar(p, `67-mistura-pessoas-${nome}`);
  await linha.locator('.botao', { hasText: 'Escolher o papel' }).click();
  await balao(p).waitFor();
  const opcao = balao(p).locator('button[data-valor="redator"]');
  assert.equal(await opcao.isDisabled(), true, 'o Redator misturado não se oferece');
  assert.match(await opcao.innerText(), /junta Redator e Editor/);
  await capturar(p, `68-mistura-balao-do-papel-${nome}`);
  await p.keyboard.press('Escape');
  await p.mouse.click(5, 5);
  await balao(p).waitFor({ state: 'detached' });
  // o servidor também não dá o Redator misturado a mais ninguém
  const outra = await fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'papel', email: `nao.${nome}@exemplo.com`, papel: 'redator' }) });
  assert.equal(outra.status, 422);
  assert.match((await outra.json()).erro, /O Redator junta Redator e Editor/);
  // no Hoje da administradora: a linha no Precisa de você, com a Rita
  await p.goto(`${s.url}#/`);
  const noHoje = p.locator('.hoje-grupo[data-bloco="pendencias"] [data-resumo="mistura"]');
  await noHoje.waitFor();
  assert.match(await noHoje.innerText(), new RegExp(`Redator junto de outra função[\\s\\S]*Rita ${nome}`));
  await capturar(p, `69-mistura-no-hoje-${nome}`);
  // desligar resolve: o conflito some das Pessoas e da cabeça
  await p.goto(`${s.url}#/configuracao/pessoas`);
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
  await cel(p, 'editar', 'redator').click();
  await p.locator(`${PAPEIS} tr[data-permissao="editar"] td[data-papel="redator"] .interruptor[aria-checked="false"]`).waitFor();
  await p.locator(`${PAPEIS} .cfg-papel-mistura`).waitFor({ state: 'detached' });
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Pessoas"]').click();
  await p.locator(`${PESSOAS} .cfg-tabela-pessoas`).waitFor();
  assert.equal(await p.locator(`${PESSOAS} .cfg-precisa-l.mistura`).count(), 0, 'resolvido, sai do Precisa de você');
  assert.deepEqual(erros, [], `mistura ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: mistura ${nome}: o Redator não liga o editar nem a arte (nem pela base), o conflito de antes aparece na cabeça, nas Pessoas e no Hoje, sem mudar sozinho, e desligar resolve`);
}

/** A tela de espera do Convidado sem OK (#203): o nome, o aviso, a musiquinha e a troca sozinha quando o OK chega. */
async function espera(navegador, url, tema, celular) {
  const nome = `${tema === 'dark' ? 'escuro' : 'claro'}${celular ? '-celular' : ''}`;
  const email = `vera.${nome}@exemplo.com`;
  await comoAdmin(url, { acao: 'adicionar', email, nome: 'Vera Espera' });
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, celular ? { ...iphone, colorScheme: tema } : { viewport: { width: 1280, height: 860 }, colorScheme: tema }, { email, hash: '' });
  await p.locator('[data-espera]').waitFor();
  assert.equal(await fundoEscuro(p), tema === 'dark');
  assert.equal((await p.locator('.espera-frase .mao').textContent()).trim(), 'Oi, Vera!');
  assert.match(await p.locator('.espera-pedido').textContent(), /O seu pedido chegou ao administrador\./);
  // #264: o mostrador do elevador fica escuro nos dois temas, e o número em laranja à vista
  const luz = await p.locator('.espera-mostrador').evaluate((m) => {
    const [r, g, b] = getComputedStyle(m).backgroundColor.match(/\d+/g).map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  });
  assert.ok(luz < 0.2, `o mostrador escuro no ${nome} (${luz.toFixed(2)})`);
  // #264: a musiquinha é o botão secundário do app (o contorno), não um laranja cheio
  assert.ok(await p.locator('.espera-musica').evaluate((b) => b.classList.contains('botao')), 'a musiquinha é um .botao');
  // a musiquinha: o botão lembra a escolha (o WebAudio do navegador sem som toca em silêncio)
  await p.locator('.espera-musica').click();
  assert.equal(await p.locator('.espera-musica').getAttribute('aria-pressed'), 'true');
  assert.equal(await p.evaluate(() => localStorage.getItem('promeiro.espera.musica')), '1');
  await semRolagemDeLado(p, `espera ${nome}`);
  await p.waitForTimeout(1200);
  await capturar(p, `70-espera-${nome}`);
  await p.locator('.espera-musica').click();
  // o OK chega: na volta da aba, as portas abrem e o PROMeiro entra
  await comoAdmin(url, { acao: 'ok', email });
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.locator('.tela-espera.abrindo').waitFor();
  await capturar(p, `71-espera-abrindo-${nome}`);
  await p.locator('[data-espera]').waitFor({ state: 'detached', timeout: 8000 });
  assert.deepEqual(erros, [], `espera ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: espera ${nome}: o nome, o aviso, a musiquinha lembrada e a troca sozinha quando o OK chega`);
}

async function pessoasNoCelular(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await recomecarPessoas(app, url);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
  await linhaDaPessoa(p, RITA).waitFor();
  // só consulta: nada de dar o OK, escolher o papel, marcar, ignorar ou adicionar
  assert.equal(await p.locator(`${PESSOAS} .cfg-exc-acoes, ${PESSOAS} .cfg-mais-pessoa, ${PESSOAS} .cfg-marca`).count(), 0);
  assert.equal(await p.locator(`${PESSOAS} .cfg-papel-da-pessoa:not([disabled])`).count(), 0);
  // a tabela no celular: o nome com o e-mail embaixo, o papel e as praças
  await linhaNaTabela(p, OTAVIO).waitFor();
  const caixaDe = (classe) => linhaNaTabela(p, OTAVIO).locator(classe).boundingBox();
  assert.ok((await caixaDe('.c-email')).y >= (await caixaDe('.c-nome')).y + (await caixaDe('.c-nome')).height, 'o e-mail embaixo do nome');
  assert.deepEqual(await emMaisDeUmaLinha(p.locator(`${TABELA} .c-email > span`)), [], `pessoas no celular ${nome}: o e-mail numa linha`);
  await cadaUmComAData(p, `pessoas no celular ${nome}`);
  await cabecaDaTabela(p, TABELA, `pessoas no celular ${nome}`);
  await semRolagemDeLado(p, `pessoas no celular ${nome}`);
  await capturar(p, `72-pessoas-celular-${nome}`);
  // os papéis, um por vez: as abas escolhem qual
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').tap();
  await p.locator(`${PAPEIS} .cfg-papel`).waitFor();
  await p.locator(`${PAPEIS} [role="tab"]`, { hasText: 'Produtor da edição' }).tap();
  await p.locator(`${PAPEIS} .cfg-papel[data-papel="produtor-edicao"]`).waitFor();
  assert.equal((await p.locator(`${PAPEIS} .cfg-papel-topo .cfg-papel-conta`).textContent()).trim(), 'tudo do Editor, e mais:');
  assert.equal((await p.locator(`${PAPEIS} [data-permissao="editar"] .cfg-do-papel`).textContent()).trim(), 'do Editor');
  assert.equal(await p.locator(`${PAPEIS} .interruptor:not([aria-disabled="true"])`).count(), 0);
  assert.equal(await p.locator(`${PAPEIS} .cfg-matriz`).count(), 0);
  // cada grupo de permissões se separa do anterior, e o rótulo, da primeira linha dele
  const vaos = await p.locator(`${PAPEIS} .cfg-papel .cfg-grupo`).evaluateAll((gs) => gs.map((g) => { const r = (x) => x.getBoundingClientRect(); return { antes: Math.round(r(g).top - r(g.previousElementSibling).bottom), depois: Math.round(r(g.nextElementSibling).top - r(g).bottom) }; }));
  assert.ok(vaos.length > 2 && vaos.every((v) => v.antes >= 24 && v.depois >= 14), `papéis no celular ${nome}: os grupos separados (${JSON.stringify(vaos)})`);
  await semRolagemDeLado(p, `papéis no celular ${nome}`);
  await capturar(p, `73-papeis-celular-${nome}`);
  assert.deepEqual(erros, [], `pessoas no celular ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: pessoas no celular ${nome}: o "Precisa de você", a tabela e os papéis (um por vez), só consulta`);
}

/* ---------- o Histórico (#78) ---------- */

const HIST = '.cfg-hist';
const linhaDoHistorico = (p, n) => p.locator(`${HIST} tr`).nth(n);
const comoLia = (url, caminho, corpo) =>
  fetch(new URL(caminho, url), {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }).then(async (r) => {
    assert.equal(r.status, 200, `${caminho}: ${await r.clone().text()}`);
    return r.json();
  });
/** Três mudanças, pela API como a tela faz: Otávio administrador (Pessoas), a G5 na entrada do RJ à mão e a ordem
    das praças (SP antes do RJ); depois a G5 ENTRADA é arquivada no Trello: voltar à G5 nela fica travado. */
async function prepararHistorico(app, url, teable) {
  await voltarAoPortainer(app, teable);
  await comoLia(url, '/api/configuracao/pessoas', { acao: 'papel', email: OTAVIO, papel: 'designer' });
  await comoLia(url, '/api/configuracao/pessoas', { acao: 'administrador', email: OTAVIO });
  const { pracas } = await comoLia(url, '/api/configuracao');
  const g5NoRio = { ...pracas.proposta, aMao: [...pracas.proposta.aMao, 'G5.entrada'], pracas: pracas.proposta.pracas.map((x) => (x.sigla === 'G5' ? { ...x, entrada: 'lRJ' } : x)) };
  await comoLia(url, '/api/configuracao/salvar', { pracas: g5NoRio });
  const praca = (sigla) => g5NoRio.pracas.find((x) => x.sigla === sigla);
  await comoLia(url, '/api/configuracao/salvar', { pracas: { ...g5NoRio, pracas: ['G5', 'FILMES', 'VTS', 'SP', 'RJ', 'IN'].map(praca) } });
  LISTAS.find((l) => l.id === 'lG5').closed = true;
}

/** #330: o Histórico e o Portainer são páginas do Sistema, dentro da Configuração: o topo do app (nada de "‹
    Configuração" com o logo no meio), a coluna marcando o Sistema (no celular, o "‹ Configuração" de volta à lista). */
async function dentroDaConfiguracao(p, onde) {
  assert.equal(await p.locator('.barra-topo').count(), 1, `${onde}: o topo padrão do app`);
  assert.equal(await p.locator('.cad-topo, .voltar-cad').count(), 0, `${onde}: sem o "‹ Configuração" e o logo no centro`);
  assert.equal(await p.locator('.cfg-casca main.cfg .cfg-cabeca').count(), 1, `${onde}: dentro da casca da Configuração`);
  // no celular, a lista das páginas dá lugar à página, com o "‹ Configuração"
  if (await p.locator('.cfg-voltar').count()) assert.equal(await p.locator('.cfg-coluna').count(), 0, `${onde}: no celular, sem a lista`);
  else assert.equal(await p.locator('.cfg-pag[data-pagina="sistema"][aria-current="page"]').count(), 1, `${onde}: a coluna marca o Sistema`);
}

/** Escreve na lupa do topo; vazio limpa. */
const buscarNoTopo = (p, texto) => lupa(p).fill(texto);

async function historico(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await prepararHistorico(app, url, teable);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // ligado pelo Sistema (#218): as últimas mudanças e o "Ver o histórico"
  await p.locator('.cfg-secao[data-secao="historico"] .cfg-hist-curto li').first().waitFor();
  await p.locator('.cfg-secao[data-secao="historico"] .cfg-abrir', { hasText: 'Ver o histórico' }).click();
  await p.locator(`${HIST} tr`).first().waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/historico');
  assert.equal((await p.locator('.cfg-cabeca h1').textContent()).trim(), 'Histórico');
  await dentroDaConfiguracao(p, 'Histórico');

  // a mais nova primeiro: quem, quando e o antigo → o novo com os nomes (não os ids)
  const ordem = linhaDoHistorico(p, 0);
  assert.match((await ordem.locator('.cfg-hist-q').textContent()).replace(/\s+/g, ' '), /^hoje, \d{1,2}h(\d\d)? Lia Moraes$/);
  assert.deepEqual(await textos(ordem.locator('.cfg-hist-l')), ['Praças · Ordem G5, FILMES, VTS, RJ, SP, IN → G5, FILMES, VTS, SP, RJ, IN']);
  assert.equal(await ordem.locator('.botao', { hasText: 'Voltar' }).isDisabled(), false);
  const g5 = linhaDoHistorico(p, 1);
  assert.deepEqual(await textos(g5.locator('.cfg-hist-l')), ['Praças · G5: entrada G5 ENTRADA → RIO ENTRADA (à mão)']);
  const admin = linhaDoHistorico(p, 2);
  assert.deepEqual(await textos(admin.locator('.cfg-hist-l')), ['Pessoas · papel de Otávio Lins Designer → Administrador']);
  assert.equal(await p.locator(`${HIST}`).evaluate((t) => /\b(lG5|lRJ|oG5)\b/.test(t.textContent)), false, 'nenhum id à mostra');

  // travado: a G5 ENTRADA foi arquivada; diz o porquê
  assert.equal(await g5.locator('.botao', { hasText: 'Voltar' }).isDisabled(), true);
  assert.match(await g5.locator('.cfg-hist-motivo').textContent(), /G5: entrada: "G5 ENTRADA" está arquivada no Trello/);
  assert.match(await p.locator('.cfg-hist-nota').textContent(), /travado/);
  await semRolagemDeLado(p, `histórico ${nome}`);
  await capturar(p, `60-historico-${nome}`);
  await g5.hover();
  await capturar(p, `61-historico-travado-${nome}`);

  // voltar: aplica na hora (a ordem de antes vale no app inteiro) e entra no histórico, marcada
  await ordem.locator('.botao', { hasText: 'Voltar' }).click();
  await p.locator('.aviso', { hasText: 'Voltou' }).waitFor();
  assert.deepEqual(JSON.parse(app.modulos().env.PRACAS).map((x) => x.sigla), ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'IN']);
  const voltou = linhaDoHistorico(p, 0);
  assert.match(await voltou.getAttribute('class'), /\bvoltou\b/);
  assert.deepEqual(await textos(voltou.locator('.cfg-hist-l')), ['Praças · Ordem G5, FILMES, VTS, SP, RJ, IN → G5, FILMES, VTS, RJ, SP, IN']);
  assert.match(await voltou.locator('.cfg-hist-etq').textContent(), /^voltou a hoje, \d{1,2}h(\d\d)?$/);
  // a linha de que voltou já é o que vale
  assert.equal((await linhaDoHistorico(p, 1).locator('.cfg-hist-acao').textContent()).trim(), 'vale agora');
  await semRolagemDeLado(p, `histórico ${nome}, voltou`);
  await capturar(p, `62-historico-voltou-${nome}`);

  // a lupa do topo busca no histórico: por quem, o quê e os valores
  const todas = await p.locator(`${HIST} tr`).count();
  await buscarNoTopo(p, 'Otávio');
  await p.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length < n, [`${HIST} tr`, todas]);
  const achadas = await textos(p.locator(`${HIST} tr`));
  assert.ok(achadas.length > 0 && achadas.every((t) => /Otávio/.test(t)), `só as mudanças com Otávio (${achadas.length} de ${todas})`);
  await buscarNoTopo(p, 'xyzzy');
  await p.locator('.nada-na-busca', { hasText: 'nada com “xyzzy” no histórico' }).waitFor();
  await buscarNoTopo(p, '');
  await p.locator(`${HIST} tr`).nth(3).waitFor();

  // de volta ao Sistema pela coluna, como do Andamento
  await p.locator('.cfg-pag[data-pagina="sistema"]').click();
  await p.locator('.cfg-secao[data-secao="historico"] .cfg-hist-curto li').first().waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/sistema');
  assert.deepEqual(erros, [], `histórico ${nome}: erros na página`);
  await ctx.close();
  LISTAS.find((l) => l.id === 'lG5').closed = false;
  console.log(`ok: histórico ${nome}: pelo Sistema, quem/quando/antigo → novo com os nomes, voltar travado com o porquê, voltar que vale na hora`);
}

async function historicoNoCelular(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await prepararHistorico(app, url, teable);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/historico' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator(`${HIST} tr`).first().waitFor();
  await dentroDaConfiguracao(p, 'Histórico no celular');
  assert.deepEqual(await textos(linhaDoHistorico(p, 0).locator('.cfg-hist-l')), ['Praças · Ordem G5, FILMES, VTS, RJ, SP, IN → G5, FILMES, VTS, SP, RJ, IN']);
  // só consulta: nada de voltar
  assert.equal(await p.locator(`${HIST} button, .cfg-hist-acao`).count(), 0);
  await semRolagemDeLado(p, `histórico no celular ${nome}`);
  await capturar(p, `63-historico-celular-${nome}`);
  assert.deepEqual(erros, [], `histórico no celular ${nome}: erros na página`);
  await ctx.close();
  LISTAS.find((l) => l.id === 'lG5').closed = false;
  console.log(`ok: histórico no celular ${nome}: as mudanças, só consulta`);
}

/* ---------- fora do ar e "Pode apagar do Portainer" (#79) ---------- */

/** Tudo no Portainer e uma leitura do quadro com o Trello de pé (fica guardada); depois o Trello cai. */
async function derrubarOTrello(app, url, teable) {
  await voltarAoPortainer(app, teable);
  await comoLia(url, '/api/configuracao');
  trelloFora = true;
}
async function levantar(app) {
  trelloFora = false;
  await app.verificarPessoas();
}

async function foraDoAr(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await derrubarOTrello(app, url, teable);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/trello' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator('.cfg-praca').first().waitFor();
  // cada seção do quadro: a linha de estado diz, a linha curta diz desde quando e de quando são os nomes
  const foraDoArNa = async (secao) => {
    assert.match(await resumo(p, secao), /· Trello fora do ar$/);
    assert.match((await p.locator(`${secao} .cfg-fora`).textContent()).replace(/\s+/g, ' '), /^O Trello não responde desde hoje, \d{1,2}h(\d\d)?\. Vale a última leitura \(hoje, \d{1,2}h(\d\d)?\)\. Mudar fica travado até ele voltar\.$/);
  };
  for (const secao of [PRACAS, CARD]) await foraDoArNa(secao);
  // a bolinha da coluna diz também (#218)
  assert.equal(await p.locator('.cfg-pag[data-pagina="trello"] .cfg-pag-n.falta').count(), 1);
  // nada para mudar: sem "+ Nova praça", sem Escolher, regras que não abrem, a praça dos filmes parada, sem barra
  assert.equal(await p.locator('.cfg-mais', { hasText: 'Nova praça' }).count(), 0);
  assert.equal(await p.locator('.cfg-secao:not([data-secao="pessoas"]) .cfg-exc:not(.saindo .cfg-exc) .botao', { hasText: 'Escolher' }).count(), 0);
  assert.equal(await p.locator('.cfg-alca').count(), 0);
  assert.equal(await barra(p), '');
  // os nomes são os da última leitura
  await p.locator(`${PRACAS} .cfg-ver-tudo`).click();
  assert.match(await p.locator(PRACAS).textContent(), /SP ENTRADA/);
  await semRolagemDeLado(p, `fora do ar ${nome}`);
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, `70-fora-do-ar-${nome}`);
  // os Filmes também
  await p.locator('.cfg-pag[data-pagina="filmes"]').click();
  await p.locator(FILMES).waitFor();
  await foraDoArNa(FILMES);
  assert.equal(await p.locator(`${FILMES} .cfg-filmes-praca button:not([disabled])`).count(), 0);
  await p.locator('.cfg-pag[data-pagina="trello"]').click();
  // salvar pela API é recusado
  const { pracas } = await comoLia(url, '/api/configuracao');
  const r = await fetch(new URL('/api/configuracao/salvar', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ pracas: pracas.proposta }) });
  assert.equal(r.status, 503);
  assert.match((await r.json()).erro, /Trello está fora do ar/);
  // as Conexões: trocar o quadro travado; com o Teable fora também, trocar a base
  teable.estado.fora = true;
  await p.evaluate(() => (location.hash = '#/configuracao/sistema'));
  await p.reload();
  await p.locator(CONEXOES).waitFor();
  assert.deepEqual((await textos(p.locator(`${CONEXOES} .cfg-fora b`))), ['O Trello não responde', 'O Teable não responde']);
  for (const linha of ['Quadro do Trello', 'Base do Teable']) assert.equal(await p.locator(`${CONEXOES} .cfg-con-l`, { hasText: linha }).locator('.botao').isDisabled(), true);
  await p.locator(CONEXOES).scrollIntoViewIfNeeded();
  await capturar(p, `71-fora-do-ar-conexoes-${nome}`);
  // o que não depende deles continua: os administradores
  await p.locator('.cfg-pag[data-pagina="pessoas"]').click();
  await p.locator(PESSOAS).waitFor();
  // #423 (c28fda0, ADR 0013): as pessoas vivem no PROMeiro e o Teable só recebe a cópia: com ele fora, a página Pessoas funciona sem aviso
  assert.equal(await p.locator(`${PESSOAS} .cfg-fora`).count(), 0, 'Pessoas: o Teable fora não trava nem avisa (as pessoas são do PROMeiro)');
  teable.estado.fora = false;
  await app.descobrirAsTabelas();
  await levantar(app);
  // de volta: a seção destrava
  await p.evaluate(() => (location.hash = '#/configuracao/trello'));
  await p.reload();
  await p.locator('.cfg-praca').first().waitFor();
  assert.equal(await p.locator(`${PRACAS} .cfg-fora`).count(), 0);
  assert.equal(await p.locator('.cfg-mais', { hasText: 'Nova praça' }).count(), 1);
  assert.deepEqual(erros, [], `fora do ar ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: fora do ar ${nome}: os nomes da última leitura, desde quando, tudo travado, salvar recusado; de volta, destrava`);
}

async function foraDoArNoCelular(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await derrubarOTrello(app, url, teable);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/trello' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator('.cfg-praca').first().waitFor();
  assert.match(await p.locator(`${PRACAS} .cfg-fora`).textContent(), /O Trello não responde/);
  await semRolagemDeLado(p, `fora do ar no celular ${nome}`);
  await capturar(p, `72-fora-do-ar-celular-${nome}`);
  assert.deepEqual(erros, [], `fora do ar no celular ${nome}: erros na página`);
  await ctx.close();
  await levantar(app);
  console.log(`ok: fora do ar no celular ${nome}: a linha curta, só consulta`);
}

const PORT = '.cfg-port';
const doGrupo = (p, grupo) => p.locator(`${PORT} [data-grupo="${grupo}"] code`).allTextContents();
/** As praças salvas na tela (o nome da SP mudou): as variáveis delas podem sair do Portainer. */
async function salvarAsPracas(app, url, teable) {
  await voltarAoPortainer(app, teable);
  const { pracas } = await comoLia(url, '/api/configuracao');
  await comoLia(url, '/api/configuracao/salvar', { pracas: { ...pracas.proposta, pracas: pracas.proposta.pracas.map((x) => (x.sigla === 'SP' ? { ...x, nome: 'São Paulo' } : x)) } });
}

async function portainer(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await salvarAsPracas(app, url, teable);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema, permissions: ['clipboard-read', 'clipboard-write'] }, { hash: '#/configuracao/sistema' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // ligado pelo rodapé da Configuração
  // ligado pelo Sistema (#218): os três números na linha de estado (S3) e o "Abrir"
  await p.locator('.cfg-secao[data-secao="portainer"] .cfg-estado', { hasText: 'ainda não' }).waitFor();
  await p.locator('.cfg-secao[data-secao="portainer"] .cfg-abrir', { hasText: 'Abrir' }).click();
  await p.locator(PORT).waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/portainer');
  assert.equal((await p.locator('.cfg-cabeca h1').textContent()).trim(), 'Portainer');
  await dentroDaConfiguracao(p, 'Portainer');
  assert.match(await p.locator('.cfg-resumo').textContent(), /^\d+ podem apagar · \d+ ainda não · \d+ ficam$/);
  // pode apagar: as das praças (salvas na tela); ainda não: as do card e dos filmes (sem valor salvo); ficam: os segredos
  const pode = await doGrupo(p, 'pode');
  for (const v of ['TRELLO_LISTA_SP', 'TRELLO_SAIDA_IN', 'TRELLO_PRACAS', 'TRELLO_CAMPO_PRACA']) assert.ok(pode.includes(v), `pode apagar ${v}`);
  const ainda = await doGrupo(p, 'nao-ainda');
  for (const v of ['TRELLO_LISTA_FILMES', 'TRELLO_CAMPO_PRIORIDADE', 'TEABLE_PG_ESQUEMA']) assert.ok(ainda.includes(v), `ainda não ${v}`);
  assert.ok(!ainda.some((v) => pode.includes(v)));
  assert.match(await p.locator(`${PORT} [data-grupo="nao-ainda"] li`, { hasText: 'TRELLO_LISTA_FILMES' }).textContent(), /^sem valor salvo em Filmes/);
  const ficam = await doGrupo(p, 'fica');
  // #385: o token de escrita da API da escala da arte é um segredo
  for (const v of ['TRELLO_KEY', 'TRELLO_TOKEN', 'TEABLE_TOKEN', 'CADASTRO_ADMINS', 'ESCALA_DA_ARTE_API_TOKEN']) assert.ok(ficam.includes(v), `fica ${v}`);
  assert.equal(await p.locator(`${PORT} [data-grupo="fica"] code`, { hasText: 'ESCALA_DA_ARTE_API_TOKEN' }).getAttribute('data-dica'), 'segredo');
  assert.deepEqual(await textos(p.locator(`${PORT} .cfg-estado`)), [
    'O valor já está salvo na tela, ou o PROMeiro não lê mais.',
    'Sem valor salvo na tela: a do Portainer continua valendo.',
    'Segredos e infraestrutura: o lugar delas é o Portainer.',
  ]);
  // copiar os nomes: um por linha
  await p.locator('.cfg-port-copiar').click();
  await p.locator('.aviso', { hasText: 'nomes copiados' }).waitFor();
  assert.deepEqual((await p.evaluate(() => navigator.clipboard.readText())).split('\n'), pode);
  await semRolagemDeLado(p, `portainer ${nome}`);
  await capturar(p, `80-portainer-${nome}`);
  // a lupa do topo busca pelo nome da variável
  await buscarNoTopo(p, 'TRELLO_TOKEN');
  assert.deepEqual(await doGrupo(p, 'fica'), ['TRELLO_TOKEN']);
  assert.deepEqual(await doGrupo(p, 'pode'), []);
  assert.match(await p.locator(`${PORT} [data-grupo="pode"] .cfg-estado`).textContent(), /^nada com “TRELLO_TOKEN”$/);
  await buscarNoTopo(p, '');
  await p.locator('.cfg-pag[data-pagina="sistema"]').click();
  await p.locator('.cfg-secao[data-secao="portainer"] .cfg-estado', { hasText: 'ainda não' }).waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/sistema');
  assert.deepEqual(erros, [], `portainer ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: portainer ${nome}: pelo Sistema, pode apagar (com copiar), ainda não e ficam`);
}

const BANCO = '.cfg-secao[data-secao="banco"]';
async function bancoEBackup(navegador, url, s, backup, tema, celular = false) {
  const nome = `${tema === 'dark' ? 'escuro' : 'claro'}${celular ? ' no celular' : ''}`;
  const { fazerBackup } = await import(join(RAIZ, 'servidor', 'manutencao-do-banco.mjs'));
  const fora = backup.fora;
  // sem o destino fora: só no volume, com o aviso
  backup.fora = '';
  fazerBackup(s.db, backup.pasta, 7);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, celular ? { ...iphone, colorScheme: tema } : { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
  void deviceScaleFactor;
  assert.equal(await fundoEscuro(p), tema === 'dark');
  const secao = p.locator(BANCO);
  await secao.waitFor();
  assert.equal((await secao.locator('h2').textContent()).trim(), 'Banco e backup');
  assert.match(await resumo(p, BANCO), /^[\d.,]+ (kB|MB) · backup de 7 dias · só no volume$/);
  assert.match((await secao.locator('[data-backup="local"]').textContent()).trim(), /^No volume: 1 cópia \([\d.,]+ (kB|MB)\), a última de \d\d\/\d\d\. Guarda 7 dias\.$/);
  assert.match(await secao.locator('[data-backup="fora"]').textContent(), /Sem BACKUP_FORA no Portainer: o backup fica só no volume do banco/);
  assert.equal(await secao.locator('[data-backup="fora"].falta').count(), 1);
  await capturar(p, `90-banco-sem-fora-${nome.replace(/ /g, '-')}`);
  // o "ver tudo": cada tabela, com as linhas e o tamanho, e a cópia do Teable
  await secao.locator('.cfg-ver-tudo').click();
  await secao.locator('.cfg-banco-linha', { hasText: 'roteiros' }).first().waitFor();
  const tabelas = await textos(secao.locator('[aria-label="Tabelas do banco"] .cfg-banco-linha code'));
  for (const t of ['roteiros', 'versoes', 'originais', 'configuracao']) assert.ok(tabelas.includes(t), `mede ${t}`);
  await semRolagemDeLado(p, `banco ${nome}`);
  await capturar(p, `91-banco-ver-tudo-${nome.replace(/ /g, '-')}`);
  // com o destino montado e a cópia de hoje lá: a bolinha, sem aviso
  backup.fora = fora;
  fazerBackup(s.db, backup.pasta, 7, new Date(), fora);
  await p.reload();
  await secao.waitFor();
  assert.match(await resumo(p, BANCO), /· backup de 7 dias · com cópia fora$/);
  assert.match((await secao.locator('[data-backup="fora"]').textContent()).trim(), /^Fora da máquina: 1 cópia, a última de \d\d\/\d\d\.$/);
  assert.equal(await secao.locator('[data-backup="fora"] .bolinha-estado').count(), 1);
  assert.equal(await secao.locator('.falta').count(), 0);
  await capturar(p, `92-banco-com-fora-${nome.replace(/ /g, '-')}`);
  if (celular) {
    // sem Produções guardadas, a Carga não tem o que mostrar no celular: só a cabeça
    await p.route((u) => u.pathname === '/api/producoes', (r) => r.fulfill({ json: { ligado: true, carregando: false, total: 0, podeRecarregar: true, ultimaCarga: null } }));
    await p.reload();
    await p.locator('[data-secao="producoes"] .cabeca-estado', { hasText: 'vazio · pode carregar' }).waitFor();
    assert.equal(await p.locator('[data-secao="producoes"] > .cfg-secao-corpo').count(), 0, `a Carga vazia ${nome}: sem corpo`);
  }
  assert.deepEqual(erros, [], `banco ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: banco e backup ${nome}: o aviso sem o destino fora, o "ver tudo" e a cópia fora em dia`);
}

async function portainerNoCelular(navegador, url, app, teable, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await salvarAsPracas(app, url, teable);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/portainer' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator(PORT).waitFor();
  await dentroDaConfiguracao(p, 'Portainer no celular');
  assert.ok((await doGrupo(p, 'pode')).includes('TRELLO_LISTA_SP'));
  await semRolagemDeLado(p, `portainer no celular ${nome}`);
  await capturar(p, `81-portainer-celular-${nome}`);
  assert.deepEqual(erros, [], `portainer no celular ${nome}: erros na página`);
  await ctx.close();
  await voltarAoPortainer(app, teable);
  console.log(`ok: portainer no celular ${nome}: os três grupos, sem rolar para o lado`);
}

/* ---------- os turnos (#124) ---------- */

const TURNOS = '.cfg-secao[aria-labelledby="cfg-turnos"]';
const linhasDosTurnos = (p) =>
  // o tirado fecha a vaga (#261): fica de fora
  p.locator(`${TURNOS} .cfg-turno`).evaluateAll((ls) => ls.filter((l) => !l.closest('.saindo')).map((l) => [...l.querySelectorAll('input')].map((i) => i.value).join(' | ') || l.textContent.trim()));

async function secaoTurnos(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await app.mudarConfiguracao({ TURNOS: null }).antigaFechada;
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/edicao' });
  const turnos = p.locator(TURNOS);
  await turnos.waitFor();
  // sem nada salvo: os de fábrica, na ordem da grade
  assert.equal(await conta(p, TURNOS), '4');
  assert.equal(await resumo(p, TURNOS), 'os de fábrica');
  assert.equal((await turnos.locator('h2').textContent()).trim(), 'Turnos da edição', 'a seção dos turnos da edição tem esse nome (#175)');
  assert.deepEqual(await linhasDosTurnos(p), ['Madrugada | 22h às 6h', 'Manhã | 6h às 15h', 'Tarde | 14h às 23h', 'Noite | 20h às 2h']);
  assert.equal(await barra(p), '');

  // o horário da Manhã escrito de qualquer jeito, um turno novo, a Noite tirada e o Plantão subido
  const manha = turnos.getByLabel('Horário padrão de Manhã');
  await manha.fill('7 AS 16');
  await turnos.locator('.cfg-turno', { has: p.locator('input[value="Manhã"]') }).getByText('grava 7h às 16h').waitFor();
  await manha.blur();
  assert.equal(await manha.inputValue(), '7h às 16h', 'ao sair, o horário vai para o padrão');
  await turnos.getByRole('button', { name: '+ Novo turno' }).click();
  const novo = turnos.locator('.cfg-turno.novo');
  await novo.getByLabel('Nome do turno').fill('Plantão');
  await novo.getByLabel('Horário padrão de Plantão').fill('10 as 19');
  await turnos.getByRole('button', { name: 'Tirar Noite' }).click();
  await turnos.getByRole('button', { name: 'Subir Plantão' }).click();
  assert.deepEqual(await linhasDosTurnos(p), ['Madrugada | 22h às 6h', 'Manhã | 7h às 16h', 'Plantão | 10h às 19h', 'Tarde | 14h às 23h']);
  assert.equal(await barra(p), '3 mudanças');
  await semRolagemDeLado(p, `turnos ${nome}`);
  await turnos.scrollIntoViewIfNeeded();
  await capturar(p, `36-turnos-rascunho-${nome}`);

  // conferir: o que muda; salvar vale na hora (sem pedir nada ao Trello)
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), ['Manhã | 6h–15h | 7h–16h', 'Plantão | — | 10h–19h', 'Noite | 20h–2h | —']);
  assert.match(await dialogo.locator('.cfg-checks li.aviso').textContent(), /Noite sai da grade/);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await barra(p), '');
  assert.equal(await conta(p, TURNOS), '4');
  assert.equal(await p.locator(`${TURNOS} .cfg-estado`).count(), 0, 'salvos, sem o "os de fábrica"');
  assert.deepEqual(JSON.parse(app.modulos().env.TURNOS).map((t) => t.id), ['madrugada', 'manha', 'plantao', 'tarde']);
  await p.reload();
  await turnos.waitFor();
  assert.deepEqual(await linhasDosTurnos(p), ['Madrugada | 22h às 6h', 'Manhã | 7h às 16h', 'Plantão | 10h às 19h', 'Tarde | 14h às 23h']);
  assert.equal(pedidosAoTrello.filter((x) => !x.startsWith('GET')).length, 0, 'os turnos não escrevem no Trello');
  assert.deepEqual(erros, [], `turnos ${nome}: erros na página`);
  await ctx.close();
  // volta aos de fábrica, para os passos seguintes
  await app.mudarConfiguracao({ TURNOS: null }).antigaFechada;
  console.log(`ok: turnos ${nome}: os de fábrica → horário no padrão, turno novo, tirar e subir → conferir e salvar, vale na hora`);
}

/* ---------- os códigos de versão (#442) ---------- */

const CODIGOS = '.cfg-secao[aria-labelledby="cfg-versoes"]';
const linhasDosCodigos = (p) =>
  p.locator(`${CODIGOS} .cfg-turno`).evaluateAll((ls) => ls.filter((l) => !l.closest('.saindo')).map((l) => [...l.querySelectorAll('input')].map((i) => i.value).join(' | ') || l.textContent.trim()));

async function secaoCodigos(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await app.mudarConfiguracao({ CODIGOS_DE_VERSAO: null }).antigaFechada;
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/edicao' });
  const codigos = p.locator(CODIGOS);
  await codigos.waitFor();
  // sem nada salvo: os de fábrica, M D P N A H, MNT e PRO, sem as setas da ordem
  assert.equal(await conta(p, CODIGOS), '8');
  assert.equal(await resumo(p, CODIGOS), 'os de fábrica');
  assert.deepEqual((await linhasDosCodigos(p)).slice(-2), ['MNT | manutenção da grade', 'PRO | prólogo']);
  assert.equal(await codigos.locator('.cfg-turno-ordem').count(), 0, 'os códigos não têm ordem');
  await codigos.scrollIntoViewIfNeeded();
  await capturar(p, `36c-codigos-de-fabrica-${nome}`);

  // um código novo (escrito em minúsculas, vira maiúsculas) e o MNT tirado
  await codigos.getByRole('button', { name: '+ Novo código' }).click();
  const novo = codigos.locator('.cfg-turno.novo');
  await novo.getByLabel('Código', { exact: true }).fill('esp');
  await novo.getByLabel('O que quer dizer de ESP').fill('especial');
  await codigos.getByRole('button', { name: 'Tirar MNT' }).click();
  assert.deepEqual((await linhasDosCodigos(p)).slice(-2), ['PRO | prólogo', 'ESP | especial']);
  assert.equal(await barra(p), '2 mudanças');
  await semRolagemDeLado(p, `códigos ${nome}`);
  await capturar(p, `36d-codigos-rascunho-${nome}`);

  // conferir: o que muda e o aviso do código que sai; salvar vale na hora (o /api/eu manda o universo novo)
  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), ['Códigos de versão · ESP | — | especial', 'Códigos de versão · MNT | manutenção da grade | —']);
  assert.match(await dialogo.locator('.cfg-checks li.aviso').textContent(), /MNT sai do universo/);
  await capturar(p, `36e-codigos-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await barra(p), '');
  assert.equal(await conta(p, CODIGOS), '8');
  assert.equal(await p.locator(`${CODIGOS} .cfg-estado`).count(), 0, 'salvos, sem o "os de fábrica"');
  assert.deepEqual(JSON.parse(app.modulos().env.CODIGOS_DE_VERSAO).map((c) => c.codigo), ['M', 'D', 'P', 'N', 'A', 'H', 'PRO', 'ESP']);
  const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
  assert.ok(eu.codigosDeVersao.some((c) => c.codigo === 'ESP'), 'o /api/eu manda o universo novo');
  assert.equal(pedidosAoTrello.filter((x) => !x.startsWith('GET')).length, 0, 'os códigos não escrevem no Trello');
  assert.deepEqual(erros, [], `códigos ${nome}: erros na página`);
  await ctx.close();
  await app.mudarConfiguracao({ CODIGOS_DE_VERSAO: null }).antigaFechada;
  console.log(`ok: códigos de versão ${nome}: os de fábrica → código novo e tirado → conferir e salvar, vale na hora`);
}

/* ---------- os turnos da arte (#175) ---------- */

const ARTE = '.cfg-secao[aria-labelledby="cfg-turnos-arte"]';
const linhasDaArte = (p) =>
  p.locator(`${ARTE} .cfg-turno`).evaluateAll((ls) => ls.filter((l) => !l.closest('.saindo')).map((l) => [...l.querySelectorAll('input')].map((i) => i.value).join(' | ') || l.textContent.trim()));

async function secaoTurnosDaArte(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await app.mudarConfiguracao({ TURNOS: null, TURNOS_DA_ARTE: null }).antigaFechada;
  pedidosAoTrello.length = 0;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/arte' });
  const arte = p.locator(ARTE);
  await arte.waitFor();
  // na página Arte (#368), com o mesmo componente dos da edição: a Manhã e a Noite de fábrica, a
  // Noite virando o dia; os da edição ficam na página Edição
  assert.equal((await p.locator('.cfg-cabeca h1').textContent()).trim(), 'Design');
  // o endereço antigo (…/arte) vai para o Design
  assert.equal(new URL(p.url()).hash, '#/configuracao/design', 'o endereço da Arte vira o do Design');
  assert.equal((await arte.locator('h2').textContent()).trim(), 'Turnos do design');
  assert.equal(await p.locator(TURNOS).count(), 0, 'os turnos da edição não ficam no Design');
  assert.equal(await conta(p, ARTE), '2');
  // #645: a escala antes dos turnos
  assert.deepEqual((await p.locator('.cfg-grade > .cfg-secao').evaluateAll((ss) => ss.map((s) => s.getAttribute('aria-labelledby')))).slice(0, 2), ['cfg-escala-arte', 'cfg-turnos-arte'], 'a escala do design vem antes dos turnos');
  assert.equal(await resumo(p, ARTE), 'os de fábrica');
  assert.deepEqual(await linhasDaArte(p), ['Manhã | 7h às 16h', 'Noite | 16h às 0h30']);
  await arte.locator('.cfg-turno', { has: p.locator('input[value="Noite"]') }).getByText('vira o dia').waitFor();
  assert.equal(await barra(p), '');
  await arte.scrollIntoViewIfNeeded();
  await capturar(p, `37-turnos-da-arte-fabrica-${nome}`);

  // a mesma edição dos da edição: horário de qualquer jeito, turno novo, tirar e subir
  const manha = arte.getByLabel('Horário padrão de Manhã');
  await manha.fill('8 AS 17');
  await manha.blur();
  assert.equal(await manha.inputValue(), '8h às 17h');
  await arte.getByRole('button', { name: '+ Novo turno' }).click();
  const novo = arte.locator('.cfg-turno.novo');
  await novo.getByLabel('Nome do turno').fill('Tarde');
  await novo.getByLabel('Horário padrão de Tarde').fill('12 as 21');
  await arte.getByRole('button', { name: 'Subir Tarde' }).click();
  assert.deepEqual(await linhasDaArte(p), ['Manhã | 8h às 17h', 'Tarde | 12h às 21h', 'Noite | 16h às 0h30']);
  assert.equal(await barra(p), '2 mudanças');
  // os da edição não mudaram (na página Edição); o rascunho da arte e a barra seguem junto, valendo para as duas
  await p.locator('.cfg-pag[data-pagina="edicao"]').click();
  await p.locator(TURNOS).waitFor();
  assert.deepEqual(await linhasDosTurnos(p), ['Madrugada | 22h às 6h', 'Manhã | 6h às 15h', 'Tarde | 14h às 23h', 'Noite | 20h às 2h']);
  assert.equal(await barra(p), '2 mudanças');
  await p.locator('.cfg-pag[data-pagina="design"]').click();
  await arte.waitFor();
  assert.deepEqual(await linhasDaArte(p), ['Manhã | 8h às 17h', 'Tarde | 12h às 21h', 'Noite | 16h às 0h30']);
  await semRolagemDeLado(p, `turnos da arte ${nome}`);
  await capturar(p, `38-turnos-da-arte-rascunho-${nome}`);

  await p.locator('.cfg-barra-salvar').click();
  const dialogo = p.locator('.cfg-modal');
  await dialogo.locator('h2', { hasText: 'Tudo confere' }).waitFor();
  assert.deepEqual(await linhasDoQueMuda(dialogo), ['Turnos do design · Manhã | 7h–16h | 8h–17h', 'Turnos do design · Tarde | — | 12h–21h']);
  await capturar(p, `39-turnos-da-arte-conferir-${nome}`);
  await dialogo.locator('.botao.primario', { hasText: 'Salvar' }).click();
  await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
  assert.equal(await barra(p), '');
  assert.equal(await conta(p, ARTE), '3');
  assert.equal(await p.locator(`${ARTE} .cfg-estado`).count(), 0, 'salvos, sem o "os de fábrica"');
  assert.deepEqual(JSON.parse(app.modulos().env.TURNOS_DA_ARTE).map((t) => t.id), ['manha', 'tarde', 'noite']);
  assert.equal(app.modulos().env.TURNOS ?? null, null, 'os turnos da edição continuam os de fábrica');
  await p.reload();
  await arte.waitFor();
  assert.deepEqual(await linhasDaArte(p), ['Manhã | 8h às 17h', 'Tarde | 12h às 21h', 'Noite | 16h às 0h30']);
  assert.equal(pedidosAoTrello.filter((x) => !x.startsWith('GET')).length, 0, 'os turnos da arte não escrevem no Trello');
  assert.deepEqual(erros, [], `turnos da arte ${nome}: erros na página`);
  await ctx.close();
  await app.mudarConfiguracao({ TURNOS_DA_ARTE: null }).antigaFechada;
  console.log(`ok: turnos da arte ${nome}: Manhã 7h–16h e Noite 16h–0h30 de fábrica → editar, conferir e salvar à parte`);
}

/* ---------- os turnos alinhados (#368): a mesma peça na Edição e na Arte ---------- */

/** O que está fora do lugar na lista dos turnos de uma seção: o nome e o horário na mesma linha (a nota embaixo não
    empurra o campo), as setas e o × centrados no campo, e a primeira e a última linha dentro do raio da caixa. */
const desalinhadosNosTurnos = (secao) =>
  secao.evaluate((s) => {
    const ul = s.querySelector('.cfg-turnos');
    const caixa = ul.getBoundingClientRect();
    const estilo = getComputedStyle(ul);
    const raio = parseFloat(estilo.borderBottomLeftRadius);
    const borda = parseFloat(estilo.borderBottomWidth);
    const linhas = [...ul.querySelectorAll('.cfg-turno')].filter((l) => !l.closest('.saindo'));
    const problemas = [];
    const meio = (r) => r.top + r.height / 2;
    linhas.forEach((l, i) => {
      const nome = l.querySelector('.cfg-turno-nome').getBoundingClientRect();
      const campo = l.querySelector('.cfg-turno-h input');
      const horario = (campo ?? l.querySelector('.cfg-turno-h')).getBoundingClientRect();
      const quem = l.querySelector('.cfg-turno-nome').value || l.querySelector('.cfg-turno-nome').textContent || `linha ${i + 1}`;
      if (Math.abs(meio(nome) - meio(horario)) > 1) problemas.push(`${quem}: o nome (${meio(nome).toFixed(1)}) e o horário (${meio(horario).toFixed(1)}) fora da mesma linha`);
      if (campo && Math.abs(nome.height - horario.height) > 1) problemas.push(`${quem}: o nome e o horário de alturas diferentes`);
      for (const b of l.querySelectorAll('.botao-icone')) {
        const r = b.getBoundingClientRect();
        if (Math.abs(meio(r) - meio(nome)) > 1) problemas.push(`${quem}: ${b.getAttribute('aria-label')} fora do centro da linha (${meio(r).toFixed(1)} × ${meio(nome).toFixed(1)})`);
      }
      const r = l.getBoundingClientRect();
      if (r.bottom > caixa.bottom - borda + 0.5) problemas.push(`${quem}: a linha passa do pé da caixa`);
      const ls = getComputedStyle(l);
      const fundo = ls.backgroundColor !== 'rgba(0, 0, 0, 0)';
      const cortaNoRaio = estilo.overflow !== 'visible';
      if (fundo && !cortaNoRaio && i === linhas.length - 1 && parseFloat(ls.borderBottomLeftRadius) < raio - borda - 0.5) problemas.push(`${quem}: o fundo da última linha sai do raio`);
      if (fundo && !cortaNoRaio && i === 0 && parseFloat(ls.borderTopLeftRadius) < raio - borda - 0.5) problemas.push(`${quem}: o fundo da primeira linha sai do raio`);
    });
    return problemas;
  });

async function turnosAlinhados(navegador, url, app, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  await app.mudarConfiguracao({ TURNOS: null, TURNOS_DA_ARTE: null }).antigaFechada;
  for (const [aparelho, opcoes] of [
    ['computador', { viewport: { width: 1440, height: 1000 } }],
    ['celular', (({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13'])],
  ]) {
    for (const [pagina, secao] of [
      ['edicao', 'turnos'],
      ['design', 'turnos-arte'],
    ]) {
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { hash: `#/configuracao/${pagina}` });
      const s = p.locator(`.cfg-secao[data-secao="${secao}"]`);
      await s.waitFor();
      // no computador, uma linha nova no pé (a "sem horário"), como no print do usuário
      if (aparelho === 'computador') {
        await s.getByRole('button', { name: '+ Novo turno' }).click();
        await s.locator('.cfg-turno.novo').waitFor();
        await p.waitForTimeout(400);
      }
      assert.deepEqual(await desalinhadosNosTurnos(s), [], `${pagina} ${aparelho} ${nome}: os turnos alinhados`);
      assert.deepEqual(await rolagemNosCantos(p), [], `${pagina} ${aparelho} ${nome}: a barra fora dos cantos`);
      await semRolagemDeLado(p, `${pagina} ${aparelho} ${nome}`);
      if (CAPTURAS) {
        await s.scrollIntoViewIfNeeded();
        await p.waitForTimeout(200);
        await s.screenshot({ path: join(CAPTURAS, `95-turnos-${pagina}-${aparelho}-${nome}.png`) });
        await capturar(p, `96-pagina-${pagina}-${aparelho}-${nome}`);
      }
      assert.deepEqual(erros, [], `${pagina} ${aparelho} ${nome}: erros na página`);
      await ctx.close();
    }
  }
  console.log(`ok: turnos alinhados ${nome}: o nome e o horário na mesma linha, os botões centrados e a última linha dentro do raio, na Edição e na Arte, no computador e no celular`);
}

/** O que sai das colunas fixas nas etiquetas da edição: cada parte da linha (a etiqueta, o campo, cada cor e a lixeira)
 *  começa e termina no mesmo x em todas as linhas; a cor escolhida, maior, fica centrada na vaga da mesma cor. */
async function desalinhadosNasEtiquetas(s) {
  return s.locator('.cfg-etiqueta').evaluateAll((linhas) => {
    const ruins = [];
    const medir = (l) => {
      const m = {};
      const parte = (nome, el) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        m[nome] = { ini: Math.round(r.left), fim: Math.round(r.right), meio: Math.round(r.left + r.width / 2) };
      };
      const etiqueta = l.querySelector('.etiqueta-do-card').getBoundingClientRect();
      m.etiqueta = { ini: Math.round(etiqueta.left) };
      parte('campo', l.querySelector('.cfg-etiqueta-nome'));
      parte('cores', l.querySelector('.cfg-etiqueta-tons'));
      l.querySelectorAll('.cfg-etiqueta-tom').forEach((b) => parte(`cor ${b.dataset.tom}`, b));
      parte('lixeira', l.querySelector('.cfg-etiqueta-tirar'));
      // a etiqueta não passa da coluna dela (o campo começa depois)
      if (m.campo && etiqueta.right > m.campo.ini - 4) ruins.push(`${l.dataset.etiqueta}: a etiqueta invade o campo`);
      // a cor e a lixeira contam pelo meio (a escolhida é maior, na mesma vaga); o resto, pelas bordas
      for (const [nome, x] of Object.entries(m)) if (nome.startsWith('cor ') || nome === 'lixeira') m[nome] = { meio: x.meio };
      return m;
    };
    const medidas = linhas.map(medir);
    for (const nome of new Set(medidas.flatMap((m) => Object.keys(m)))) {
      for (const chave of ['ini', 'fim', 'meio']) {
        const xs = medidas.map((m) => m[nome]?.[chave]).filter((x) => x !== undefined);
        if (Math.max(...xs) - Math.min(...xs) > 1) ruins.push(`${nome} (${chave}): ${xs.join(', ')}`);
      }
    }
    return ruins;
  });
}

/* As etiquetas da edição em colunas fixas: as automáticas no alto, a etiqueta, o campo do mesmo tamanho, cada cor na
   mesma vaga (a escolhida maior, sem empurrar as vizinhas; o hover só muda a bolinha) e a lixeira em todas as linhas,
   desativada nas automáticas; no celular, só para ler. */
async function etiquetasAlinhadas(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  for (const [aparelho, opcoes] of [
    ['computador', { viewport: { width: 1440, height: 1000 } }],
    ['notebook', { viewport: { width: 1024, height: 900 } }],
    ['celular', (({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13'])],
  ]) {
    const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { hash: '#/configuracao/edicao' });
    const s = p.locator('.cfg-secao[data-secao="etiquetas-da-edicao"]');
    const linhas = s.locator('.cfg-etiqueta');
    await linhas.first().waitFor();
    assert.deepEqual(await linhas.evaluateAll((ls) => ls.map((l) => l.dataset.etiqueta)), ['aguardando-arte', 'alteracao', 'aguardando-locucao', 'em-aprovacao'], `etiquetas ${aparelho} ${nome}: as automáticas no alto`);
    if (aparelho === 'computador') {
      assert.equal(await s.locator('.cfg-etiqueta-tom').count(), 40, 'dez cores em cada linha');
      // a lixeira da automática fica, desativada, com o porquê; o clique não tira nada
      const travada = linhas.first().locator('.cfg-etiqueta-tirar');
      assert.equal(await travada.getAttribute('aria-disabled'), 'true');
      assert.match(await travada.evaluate((b) => b.getAttribute('data-dica') ?? b.title), /automática/);
      await travada.click({ force: true });
      assert.equal(await linhas.count(), 4, 'a automática não sai');
      assert.equal(await s.locator('.cfg-etiqueta-tirar:not([aria-disabled])').count(), 2);
      // a escolhida em lugares diferentes em cada linha (a primeira cor numa, a última noutra) e uma etiqueta de nome longo
      await linhas.nth(2).locator('.cfg-etiqueta-tom[data-tom="0"]').click();
      await linhas.nth(3).locator('.cfg-etiqueta-tom[data-tom="9"]').click();
      await linhas.nth(3).locator('.cfg-etiqueta-nome').fill('Aguardando a aprovação do cliente final');
      await p.waitForTimeout(300);
      // o hover só muda a bolinha: o campo e o resto da linha ficam onde estavam
      const posicoes = () =>
        linhas.nth(2).evaluate((l) => [...l.querySelectorAll('.cfg-etiqueta-nome, .cfg-etiqueta-tons, .cfg-etiqueta-tirar, .cfg-etiqueta-tom')].map((el) => {
          const r = el.getBoundingClientRect();
          return el.matches('.cfg-etiqueta-tom') ? Math.round(r.left + r.width / 2) : `${Math.round(r.left)} ${Math.round(r.width)}`;
        }));
      const antes = await posicoes();
      await linhas.nth(2).locator('.cfg-etiqueta-tom[data-tom="6"]').hover();
      await p.waitForTimeout(300);
      assert.ok((await linhas.nth(2).locator('.cfg-etiqueta-tom[data-tom="6"]').boundingBox()).width > 14, 'o hover aumenta a bolinha');
      assert.deepEqual(await posicoes(), antes, `etiquetas ${nome}: o hover nas cores não mexe no campo nem nas vizinhas`);
      await p.mouse.move(0, 0);
    }
    if (aparelho !== 'celular') {
      // a lixeira (também a desativada) encosta na direita da linha, em todas as linhas
      const folgas = await linhas.evaluateAll((ls) => ls.map((l) => Math.round(l.getBoundingClientRect().right - l.querySelector('.cfg-etiqueta-tirar').getBoundingClientRect().right)));
      assert.ok(folgas.every((f) => f <= 1), `etiquetas ${aparelho} ${nome}: a lixeira encosta na direita da linha (${folgas.join(', ')})`);
      // os vãos entre as colunas (etiqueta, campo, cores, lixeira) são iguais, em todas as linhas
      const vaos = await linhas.evaluateAll((ls) => ls.map((l) => {
        const r = (c) => l.querySelector(c).getBoundingClientRect();
        const [n, t, x] = ['.cfg-etiqueta-nome', '.cfg-etiqueta-tons', '.cfg-etiqueta-tirar'].map(r);
        return [n.left - (l.getBoundingClientRect().left + 150), x.left - t.right, t.left - n.right].map(Math.round);
      }));
      for (const v of vaos) assert.ok(Math.max(...v) - Math.min(...v) <= 4 && v[1] >= 12, `etiquetas ${aparelho} ${nome}: os vãos entre as colunas são iguais (${v.join(', ')})`);
    }
    if (CAPTURAS) {
      await s.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(200);
      await s.screenshot({ path: join(CAPTURAS, `97-etiquetas-${aparelho}-${nome}.png`) });
    }
    assert.deepEqual(await desalinhadosNasEtiquetas(s), [], `etiquetas ${aparelho} ${nome}: as colunas fixas`);
    assert.deepEqual(await rolagemNosCantos(p), [], `etiquetas ${aparelho} ${nome}: a barra fora dos cantos`);
    await semRolagemDeLado(p, `etiquetas ${aparelho} ${nome}`);
    assert.deepEqual(erros, [], `etiquetas ${aparelho} ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: etiquetas da edição alinhadas ${nome}: as automáticas no alto, a etiqueta, o campo, cada cor e a lixeira (desativada nas automáticas) nas mesmas colunas em todas as linhas, o hover só na bolinha, os vãos iguais entre as colunas e a lixeira encostada na direita, no computador, no notebook e no celular`);
}

/* ---------- as páginas por assunto (#218): a coluna recolhível, a linha de resumo e quem vê cada página ---------- */

const PRODUTORA = 'pri.produtora@exemplo.com';
async function paginasPorAssunto(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const coluna = (p) => textos(p.locator('.cfg-coluna .cfg-pag-nome'));
  // o administrador: as cinco páginas, cada uma com a linha de resumo; o Sistema no pé
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
    await p.locator('.cfg-secao[data-secao="conexoes"]').waitFor();
    // (#595: a porta das Pendências no alto, que leva à tela)
    assert.deepEqual(await coluna(p), ['Preferências', 'Pendências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Filmes', 'Trello e praças', 'Teams', 'Sistema']);
    assert.deepEqual(await textos(p.locator('.cfg-pags-pe .cfg-pag-nome')), ['Sistema']);
    for (const [pagina, titulo] of [['preferencias', 'Preferências'], ['pessoas', 'Pessoas e papéis'], ['atracoes', 'Atrações'], ['padeiros', 'Padeiros'], ['edicao', 'Edição'], ['design', 'Design'], ['filmes', 'Filmes'], ['trello', 'Trello e praças'], ['teams', 'Teams'], ['sistema', 'Sistema']]) {
      await p.locator(`.cfg-pag[data-pagina="${pagina}"]`).click();
      await p.locator('.cfg-cabeca h1', { hasText: titulo }).waitFor();
      assert.equal(new URL(p.url()).hash, `#/configuracao/${pagina}`);
      await p.locator('main :is(.cfg-secao, .cfg-tabela-atracoes, .cfg-padeiros)').first().waitFor();
      if (pagina === 'edicao') {
        // as cores das etiquetas: bolinhas pequenas, a escolhida maior, sem o anel em volta
        const tons = p.locator('.cfg-secao[data-secao="etiquetas-da-edicao"] .cfg-etiqueta').first().locator('.cfg-etiqueta-tom');
        await tons.first().waitFor();
        const medidas = await tons.evaluateAll((bs) => bs.map((b) => ({ escolhida: b.getAttribute('aria-checked') === 'true', lado: b.getBoundingClientRect().width, sombra: getComputedStyle(b).boxShadow })));
        assert.deepEqual([...new Set(medidas.map((m) => `${m.escolhida ? 'escolhida' : 'outra'} ${Math.round(m.lado)} ${m.sombra}`))].sort(), ['escolhida 22 none', 'outra 14 none'], 'as cores das etiquetas');
      }
      await semRolagemDeLado(p, `${titulo} ${nome}`);
      // #254: nenhuma barra de rolagem por cima de um canto arredondado
      assert.deepEqual(await rolagemNosCantos(p), [], `${titulo} ${nome}: a barra fora dos cantos`);
      await capturar(p, `90-pagina-${pagina}-${nome}`);
    }
    // o Sistema: as conexões, o banco, a virada, o Portainer em números, a senha e o histórico curto; o Histórico e o
    // Portainer inteiros a um clique
    for (const secao of ['conexoes', 'portainer', 'senha', 'historico']) assert.equal(await p.locator(`.cfg-secao[data-secao="${secao}"]`).count(), 1, secao);
    await p.locator('.cfg-secao[data-secao="historico"] .cfg-abrir').click();
    await p.locator('.cfg-cabeca h1', { hasText: 'Histórico' }).waitFor();
    await dentroDaConfiguracao(p, 'Histórico');
    await p.locator('.cfg-pag[data-pagina="sistema"]').click();
    await p.locator('.cfg-cabeca h1', { hasText: 'Sistema' }).waitFor();
    // a coluna recolhe até os ícones e as bolinhas, e a escolha fica lembrada (por pessoa, no servidor)
    await p.locator('.cfg-coluna-recolher').click();
    await p.locator('.cfg-coluna[data-recolhida]').waitFor();
    assert.equal(await p.locator('.cfg-pag-nome:visible').count(), 0);
    await capturar(p, `91-coluna-recolhida-${nome}`);
    await p.reload();
    await p.locator('.cfg-coluna[data-recolhida]').waitFor();
    const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
    assert.equal(eu.preferencias['configuracao.recolhida'], true);
    await p.locator('.cfg-coluna-recolher').click();
    await p.locator('.cfg-coluna:not([data-recolhida])').waitFor();
    assert.deepEqual(erros, [], `páginas ${nome}: erros na página`);
    await ctx.close();
  }
  // no tablet e no celular, as mesmas páginas (no celular, a lista das páginas e o "‹ Configuração" de volta a ela)
  for (const [aparelho, opcoes] of [
    ['tablet', { viewport: { width: 834, height: 1112 }, hasTouch: true }],
    ['celular', (({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13'])],
  ]) {
    // o endereço antigo da Pauta e escala (#368) leva à Edição, e o endereço vira o dela
    const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { hash: '#/configuracao/pauta' });
    await p.locator('.cfg-secao[data-secao="turnos"]').waitFor();
    assert.equal(new URL(p.url()).hash, '#/configuracao/edicao', `${aparelho}: a rota antiga vira a da Edição`);
    const celular = aparelho === 'celular';
    if (!celular) assert.equal(await p.locator('.cfg-pag[aria-current="page"]').getAttribute('data-pagina'), 'edicao');
    for (const pagina of ['edicao', 'design', 'atracoes', 'filmes', 'trello', 'teams', 'sistema', 'pessoas', 'preferencias']) {
      if (celular) {
        await p.locator('.cfg-voltar').click();
        await p.waitForFunction(() => location.hash === '#/configuracao');
      }
      await p.locator(`.cfg-pag[data-pagina="${pagina}"]`).click();
      await p.locator('main :is(.cfg-secao, .cfg-tabela-atracoes)').first().waitFor();
      await p.waitForTimeout(400);
      await semRolagemDeLado(p, `${aparelho} ${pagina} ${nome}`);
      await capturar(p, `92-${aparelho}-${pagina}-${nome}`);
    }
    assert.deepEqual(erros, [], `${aparelho} ${nome}: erros na página`);
    await ctx.close();
  }
  // o Produtor da edição (a pauta, a Escala da edição e as ilhas): a Edição (os turnos, as ilhas e o cartão do Teams)
  // e a Arte (a escala da arte; os turnos da arte são da escala da arte, #373), #368
  await fetch(new URL('/api/configuracao/pessoas', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'papel', email: PRODUTORA, papel: 'produtor-edicao' }) }).then(async (r) => assert.equal(r.status, 200, await r.text()));
  // o convite do tour da revisão não aparece (ela já viu)
  await fetch(new URL('/api/eu/tour', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': PRODUTORA } });
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: PRODUTORA, hash: '' });
    const eu = await p.evaluate(() => fetch('/api/eu').then((r) => r.json()));
    assert.ok(eu.permissoes.includes('pauta'), JSON.stringify(eu.permissoes));
    await p.locator('.perfil-botao').click();
    await p.locator('.perfil-painel .perfil-link', { hasText: 'Configuração' }).click();
    await p.locator('.cfg-cabeca h1', { hasText: 'Preferências' }).waitFor();
    // as Preferências são de todo mundo; as Atrações (#220), de todos que cadastram; a Edição e a Arte, de quem monta a
    // pauta e o Teams (#388): o endereço do cartão da pauta é dela
    assert.deepEqual(await coluna(p), ['Preferências', 'Atrações', 'Edição', 'Design', 'Teams']);
    await p.locator('.cfg-pag[data-pagina="design"]').click();
    await p.locator('.cfg-secao[data-secao="escala-arte"]').waitFor();
    assert.equal(await p.locator('.cfg-cabeca .cfg-so-admin').textContent().then((t) => t.trim()), 'quem tem pauta ou escala');
    // a Arte: a escala da arte (com o plantão) e os turnos da arte, que são da escala da arte (#373): ela os lê, sem
    // mudar (#380); nada da edição
    assert.equal(await p.locator('.cfg-secao[data-secao="escala-arte"]').count(), 1, 'arte: escala-arte');
    const daArte = p.locator('.cfg-secao[data-secao="turnos-arte"]');
    await daArte.locator('.cfg-turno').first().waitFor();
    assert.equal(await daArte.locator('.cfg-secao-corpo :is(input, button)').count(), 0, 'os turnos da arte só para ler');
    for (const secao of ['turnos', 'ilhas', 'teams', 'etiquetas-da-edicao']) assert.equal(await p.locator(`.cfg-secao[data-secao="${secao}"]`).count(), 0, `arte sem ${secao}`);
    await capturar(p, `94a-produtor-arte-${nome}`);
    await p.locator('.cfg-pag[data-pagina="edicao"]').click();
    await p.locator('.cfg-secao[data-secao="turnos"]').waitFor();
    // a Edição: os turnos da edição, as ilhas, as etiquetas e o cartão do Teams, e nada da arte
    for (const secao of ['turnos', 'ilhas', 'etiquetas-da-edicao', 'teams']) assert.equal(await p.locator(`.cfg-secao[data-secao="${secao}"]`).count(), 1, `edição: ${secao}`);
    for (const secao of ['turnos-arte', 'escala-arte']) assert.equal(await p.locator(`.cfg-secao[data-secao="${secao}"]`).count(), 0, `edição sem ${secao}`);
    // a ilha nova pelo "+" (com a permissão das ilhas, #218, ela também remove)
    await p.locator('.cfg-secao[data-secao="ilhas"] .cfg-mais .botao-texto, .cfg-secao[data-secao="ilhas"] .cfg-ilha.mais').first().click();
    const form = p.locator('.cfg-secao[data-secao="ilhas"] .form-ilha');
    await form.getByLabel('Número').fill('77');
    await form.locator('.botao.primario').click();
    await p.locator('.cfg-ilha', { hasText: '77' }).waitFor();
    await p.locator('.cfg-ilha', { hasText: '77' }).click();
    await form.locator('.botao', { hasText: 'Remover' }).click();
    await p.locator('.aviso', { hasText: 'removida' }).waitFor();
    await p.locator('.cfg-ilha', { hasText: '77' }).waitFor({ state: 'detached' });
    // o turno da edição muda e salva pela barra (só o que é da pauta vai)
    await p.locator('.cfg-secao[data-secao="turnos"]').getByLabel('Horário padrão de Manhã').fill(tema === 'dark' ? '8 às 17' : '7 às 16');
    await p.locator('.cfg-barra-salvar').click();
    await p.locator('.cfg-modal h2', { hasText: 'Tudo confere' }).waitFor();
    await capturar(p, `93-produtor-conferir-${nome}`);
    await p.locator('.cfg-modal .botao.primario', { hasText: 'Salvar' }).click();
    await p.locator('.aviso', { hasText: 'Salvo. Já vale.' }).waitFor();
    await p.waitForTimeout(600);
    assert.equal(await focoNaPagina(p), 'Horário padrão de Manhã', 'salvo, o foco volta ao campo que mudou');
    // as outras páginas não abrem: o endereço do Sistema volta para a primeira dela (as Preferências)
    await p.evaluate(() => (location.hash = '#/configuracao/sistema'));
    await p.locator('.cfg-cabeca h1', { hasText: 'Preferências' }).waitFor();
    await p.locator('.cfg-pag[data-pagina="edicao"]').click();
    await p.locator('.cfg-cabeca h1', { hasText: 'Edição' }).waitFor();
    await capturar(p, `94-produtor-edicao-${nome}`);
    assert.deepEqual(erros, [], `produtora ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: páginas por assunto ${nome}: a coluna (oito páginas, com o Teams, o Sistema no pé), recolher lembrado, tablet e celular; o Produtor da edição com as Atrações, a Edição e o Design (ilha nova e removida, turno salvo)`);
}

/* ---------- as Atrações (#220): o Teable falso das atrações e das keys (nomes inventados) ---------- */
// A Dona da Casa e A Dona do Sítio dividem a key DONA (o conflito); o Festival das Luzes não tem categoria
const ATRACOES = [
  // a pasta da Dona da Casa é uma regra com token (#244): é dela que o autocompletar tira o {atracao} depois de NOVELAS\\
  { id: 'recDonaCasa', fields: { atracao: 'Dona da Casa', categoria: 'Novela', acervo: 'próprio', projeto: 'NOVELAS\\{atracao}', output: '\\\\arte\\OUTPUT\\DONA DA CASA' } },
  { id: 'recDonaSitio', fields: { atracao: 'A Dona do Sítio', categoria: 'Novela', acervo: 'próprio', projeto: 'A DONA DO SITIO', output: '\\\\arte\\OUTPUT\\A DONA DO SITIO' } },
  { id: 'recArena', fields: { atracao: 'Arena Domingo', categoria: 'Esporte', acervo: 'próprio', projeto: 'ARENA' } },
  { id: 'recFestival', fields: { atracao: 'Festival das Luzes', acervo: 'próprio' } },
];
// a ordem das keys no cadastro do PROMeiro é a de criação e, na carga do Teable (mesmo instante), a do id (#423, c28fda0):
// os ids vão na ordem em que a ficha deve mostrar (a key própria antes da DONA em conflito)
const KEYS_DAS_ATRACOES = [
  ['recKDona0Casa', 'DONACASA', 'recDonaCasa'],
  ['recKDona1', 'DONA', 'recDonaCasa'],
  ['recKDona0Sitio', 'DONASITIO', 'recDonaSitio'],
  ['recKDona2', 'DONA', 'recDonaSitio'],
  ['recKArena', 'ARENA', 'recArena'],
  ['recKFest', 'FESTLUZ', 'recFestival'],
].map(([id, key, alvo]) => ({ id, fields: { key, atracoes: [{ id: alvo }] } }));
const ENV_DAS_ATRACOES = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_CADASTRO: 'tblAtracoes', TEABLE_ATRACOES: 'tblKeys' };
const escritasNoTeable = [];
/** Desde o #432 (bfabea2) as pastas calculadas são do PROMeiro: o Teable de mentira só tem os campos de texto `projeto` e `output`. */
// (as linhas lidas do Teable trazem os valores das fórmulas dele, como as de verdade: aqui, o caminho digitado; as mudanças, o PROMeiro calcula)
const comCaminhos = (f) => ({ ...f, ...(f.projeto ? { projeto_win: f.projeto } : {}), ...(f.output ? { output_win: f.output } : {}) });
async function teableDasAtracoes(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
  const m = /\/api\/table\/(\w+)\/(record|field)(?:\/(\w+))?/.exec(u.pathname);
  if (!m) throw new Error(`pedido inesperado ao Teable: ${u.pathname}`);
  const [, tabela, oque, rec] = m;
  const lista = tabela === 'tblAtracoes' ? ATRACOES : KEYS_DAS_ATRACOES;
  if (metodo !== 'GET') escritasNoTeable.push(`${metodo} ${tabela}`);
  // a cópia no Teable (#432) só grava os campos que a tabela tem: a das keys tem a key e o vínculo com a atração
  if (oque === 'field' && tabela === 'tblKeys') return ok([{ id: 'fldKey', name: 'key', type: 'singleLineText' }, { id: 'fldKeyAtr', name: 'atracoes', type: 'link' }]);
  if (oque === 'field')
    return ok([
      { id: 'fldNome', name: 'atracao', type: 'singleLineText' },
      { id: 'fldCat', name: 'categoria', type: 'singleSelect', options: { choices: ['Novela', 'Esporte', 'Filme', 'Variedades'].map((name) => ({ name })) } },
      { id: 'fldAcervo', name: 'acervo', type: 'singleSelect', options: { choices: [{ name: 'próprio' }, { name: 'do filme' }, { name: 'sem acervo' }] } },
      { id: 'fldProjeto', name: 'projeto', type: 'singleLineText' },
      { id: 'fldOutput', name: 'output', type: 'singleLineText' },
      // as fórmulas de lá ficam como estão (dizem à ficha quais campos editar); os caminhos, o PROMeiro calcula (#432, bfabea2)
      { id: 'fldProj', name: 'projeto_win', type: 'formula', isComputed: true, options: { expression: '{fldProjeto}' } },
      { id: 'fldOut', name: 'output_win', type: 'formula', isComputed: true, options: { expression: '{fldOutput}' } },
    ]);
  if (metodo === 'GET') return ok({ records: lista.map((r) => ({ id: r.id, fields: tabela === 'tblAtracoes' ? comCaminhos(r.fields) : r.fields })) });
  if (metodo === 'PATCH') {
    const r = lista.find((x) => x.id === rec);
    Object.assign(r.fields, JSON.parse(init.body).record.fields);
    return ok(r);
  }
  if (metodo === 'DELETE') {
    lista.splice(lista.findIndex((x) => x.id === rec), 1);
    return ok({});
  }
  const novo = { id: `recNovo${lista.length}${Date.now() % 1000}`, fields: JSON.parse(init.body).records[0].fields };
  lista.push(novo);
  return ok({ records: [novo] });
}

async function atracoes(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const linha = (p, atracao) => p.locator(`.cfg-ta-linha[data-atracao="${atracao}"]`);
  const ficha = (p) => p.locator('.card-aberto .cfg-ficha-atracao');
  const base = async (p) => ficha(p).locator('[data-caminho="base"] .cdc-texto').getAttribute('aria-label');
  const hoje = new Date();
  const dm = `${hoje.getDate()}-${hoje.getMonth() + 1}`;
  // a página da Configuração, só de leitura, e o "Abrir o banco", que leva ao Banco de atrações da Fila (na tabela)
  const abrirOBanco = async (p, vista = 'tabela') => {
    await p.evaluate((v) => localStorage.setItem('promeiro:banco:vista', v), vista);
    await p.getByRole('button', { name: 'Abrir o banco' }).click();
    await p.locator(vista === 'tabela' ? '.banco-na-agenda .cfg-tabela-atracoes' : '.banco-na-agenda .banco-grade').first().waitFor({ timeout: 15000 });
  };
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/atracoes' });
    await p.locator('#cfg-cadastro-das-atracoes').waitFor();
    assert.ok((await textos(p.locator('.cfg-coluna .cfg-pag-nome'))).includes('Atrações'));
    assert.equal(await p.locator('.cfg-cabeca .cfg-so-admin').textContent().then((t) => t.trim()), 'quem tem cadastrar');
    // o conflito acende a bolinha da coluna e o resumo do atalho para o banco
    assert.equal(await p.locator('.cfg-pag[data-pagina="atracoes"] .cfg-pag-n-num').textContent(), '1');
    assert.match(await p.locator('.cfg-secao[data-secao="cadastro-das-atracoes"]').textContent(), /key em duas atrações · no Banco de atrações/);
    // os grupos: as categorias (com quantas atrações cada uma tem), as raízes, as bases da edição e os compartilhamentos
    assert.deepEqual(await p.locator('.cfg-atr-categoria').evaluateAll((l) => l.map((x) => x.dataset.categoria)), ['Novela', 'Esporte', 'Filme', 'sem categoria']);
    // a lupa do topo busca nas categorias; as outras fecham a vaga
    await lupa(p).fill('nove');
    await p.waitForFunction(() => [...document.querySelectorAll('.cfg-atr-categoria')].map((x) => x.dataset.categoria).join() === 'Novela');
    await lupa(p).fill('');
    await p.waitForFunction(() => document.querySelectorAll('.cfg-atr-categorias > li:not(.saindo)').length === 4);
    assert.deepEqual(await textos(p.locator('.cfg-secao[data-secao="bases-da-edicao"] .cfg-atr-raiz b')), ['EDIT RJ', 'EDIT SP']);
    assert.deepEqual(await textos(p.locator('.cfg-secao[data-secao="bases-da-edicao"] .cfg-atr-regra .pilula-token')), ['{edit}', '{categoria}', '{atracao}', '{claquete}']);
    assert.equal(await p.locator('.cfg-secao[data-secao="bases-da-edicao"] [role="radio"]').count(), 0, 'o exemplo mostra um caminho só');
    for (const id of ['cfg-raizes', 'cfg-compartilhamentos']) await p.locator(`#${id}`).waitFor();
    assert.equal(await p.locator('.cfg-tabela-atracoes').count(), 0, 'o cadastro saiu da página');
    await semRolagemDeLado(p, `atrações ${nome}`);
    await capturar(p, `95-atracoes-${nome}`);
    await abrirOBanco(p);
    // a sem categoria tem o filtro
    assert.equal(await p.locator('.cfg-filtros .cfg-filtro i').textContent(), 'sem categoria');
    // o aviso do conflito, com o "fica com"
    const conflito = p.locator('.cfg-conflito[data-key="DONA"]');
    await conflito.waitFor();
    assert.deepEqual(await textos(conflito.locator('.cfg-conflito-acoes .botao')), ['A Dona do Sítio', 'Dona da Casa']);
    // os grupos pela categoria, com o "sem categoria" no fim, e as keys em conflito tingidas
    assert.deepEqual(await p.locator('.cfg-ta-grupo').evaluateAll((g) => g.map((x) => x.dataset.categoria)), ['Novela', 'Esporte', 'Filme', 'sem categoria']);
    assert.equal(await linha(p, 'A Dona do Sítio').locator('.key.em-conflito').textContent(), 'DONA');
    assert.equal(await linha(p, 'Festival das Luzes').locator('.cfg-atr-pasta.sem-pasta').count(), 3);
    await semRolagemDeLado(p, `banco de atrações ${nome}`);
    await capturar(p, `95a-banco-de-atracoes-${nome}`);
    // o filtro "sem categoria"
    await p.locator('.cfg-filtro', { hasText: 'sem categoria' }).click();
    await p.locator('.cfg-tabela-atracoes > .vaga-y.saindo').first().waitFor({ state: 'detached' });
    assert.deepEqual(await p.locator('.cfg-ta-linha').evaluateAll((l) => l.map((x) => x.dataset.atracao)), ['Festival das Luzes']);
    await p.locator('.cfg-filtro', { hasText: 'Todas' }).click();

    // a ficha: a base da edição de exemplo, em EDIT RJ (quem olha tem todas as praças)
    await linha(p, 'A Dona do Sítio').click();
    await ficha(p).waitFor();
    await p.waitForTimeout(400);
    // os Caminhos, com o título, a ordem e os nomes do card: um campo por caminho, com o caminho inteiro
    const caminhos = ficha(p).locator('.cu-secao[data-secao="caminhos"]');
    assert.equal((await caminhos.locator('h3').textContent()).trim(), 'Caminhos');
    assert.deepEqual(await textos(caminhos.locator('.cda-caminho .cda-rotulo')), ['Bases · EDIT RJ', 'Output', 'Projeto']);
    assert.equal(await caminhos.locator('.entrada-cad').count(), 0, 'nenhum campo de digitar aberto ao lado do caminho');
    assert.equal(await caminhos.locator('[data-caminho="base"] .cdc-editar').count(), 0, 'as bases saem da regra');
    // a regra das bases com os tokens do Padeiro (#244): a atração como o Padeiro escreve a pasta, sem acento
    assert.equal(await base(p), `EDIT RJ\\NOVELA\\A DONA DO SITIO\\DONASITIO ${dm}`);
    assert.equal(await ficha(p).locator('[data-caminho="base"] .caminho-em-pilulas').count(), 0, 'na ficha, só o caminho: a regra fica na página dela');
    assert.match(await ficha(p).locator('.key', { hasText: 'DONA ·' }).textContent(), /também em Dona da Casa/);
    assert.equal(await caminhos.locator('[data-caminho="base"] button').count(), 1, 'nas bases, só o copiar');
    await capturar(p, `96-atracao-ficha-${nome}`);
    // a pasta do projeto: o campo da área, gravado no Teable (só nos campos da atração)
    const doProjeto = caminhos.locator('[data-caminho="projeto"]');
    const pasta = doProjeto.locator('.campo-caminho-entrada');
    const editar = async () => {
      await doProjeto.locator('.cdc-editar').click();
      await pasta.waitFor();
    };
    const projetoGravado = () => ATRACOES.find((a) => a.id === 'recDonaSitio').fields.projeto;
    // o Esc desiste, sem fechar a ficha; abrir e fechar sem mudar não grava
    const antes = projetoGravado();
    const escritas = escritasNoTeable.length;
    await editar();
    await pasta.fill('OUTRA PASTA');
    await pasta.press('Escape');
    await pasta.waitFor({ state: 'detached' });
    await editar();
    await pasta.press('Enter');
    await pasta.waitFor({ state: 'detached' });
    await p.waitForTimeout(300);
    assert.equal(projetoGravado(), antes);
    assert.equal(escritasNoTeable.length, escritas, 'nada gravado');
    // a caixa desliza de uma altura à outra, sem salto
    const alturas = await doProjeto.evaluate(async (el) => {
      const h = [el.offsetHeight];
      el.querySelector('.cdc-editar').click();
      for (let k = 0; k < 40; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        h.push(el.offsetHeight);
      }
      return h;
    });
    assert.ok(alturas.at(-1) > alturas[0] && alturas.some((h) => h > alturas[0] && h < alturas.at(-1)), `a caixa passa pelas alturas do meio: ${alturas.join(' ')}`);
    await pasta.fill(`A DONA DO SITIO ${nome.toUpperCase()}`);
    await pasta.press('Enter');
    await p.locator('.aviso', { hasText: 'projeto gravado' }).waitFor();
    assert.equal(projetoGravado(), `A DONA DO SITIO ${nome.toUpperCase()}`);
    await doProjeto.locator('.cdc-fim', { hasText: nome.toUpperCase() }).waitFor();

    // o caminho com o autocompletar e os tokens (#244): depois da barra, as pastas que o PROMeiro já conhece (aqui, a
    // regra da Dona da Casa, com o valor de exemplo para a atração aberta); depois da chave, os tokens; pelo teclado
    const lista = doProjeto.locator('.campo-caminho-lista');
    await editar();
    await pasta.fill('');
    await pasta.pressSequentially('NOVELAS\\');
    await lista.locator('[role="option"]').first().waitFor();
    assert.equal(await lista.getAttribute('data-tipo'), 'pastas');
    assert.equal((await lista.locator('[role="option"]').first().textContent()).replace(/\s+/g, ' ').trim(), '{atracao}A DONA DO SITIO');
    // #335: com a lista aberta, só o que está à vista: a captura da página inteira (o scrollTo e o redimensionar dela)
    // fechava a lista e devolvia o campo ao valor gravado, e o Enter seguinte não escolhia nada
    await capturar(p, `96c-caminho-pastas-${nome}`, false);
    await pasta.press('Enter');
    assert.equal(await pasta.inputValue(), 'NOVELAS\\{atracao}');
    assert.equal(await lista.count(), 0, 'a escolha fecha a lista');
    await pasta.pressSequentially('\\{an');
    await lista.locator('[role="option"]').first().waitFor();
    assert.equal(await lista.getAttribute('data-tipo'), 'tokens');
    assert.deepEqual((await textos(lista.locator('[role="option"] .pilula-token'))).slice(0, 3), ['{ano}', '{ano_proximo_mes}', '{ano_producao}']);
    await pasta.press('ArrowDown');
    await pasta.press('ArrowUp');
    assert.equal(await lista.locator('[aria-selected="true"] .pilula-token').textContent(), '{ano}');
    await capturar(p, `96d-caminho-tokens-${nome}`, false);
    await pasta.press('Tab');
    assert.equal(await pasta.inputValue(), 'NOVELAS\\{atracao}\\{ano}');
    // as pílulas por cima do texto
    assert.deepEqual(await textos(doProjeto.locator('.campo-caminho-espelho .pilula-token')), ['{atracao}', '{ano}']);
    // o Esc fecha só a lista, não o card
    await pasta.pressSequentially('\\{');
    await lista.waitFor();
    await pasta.press('Escape');
    assert.equal(await lista.count(), 0);
    await ficha(p).waitFor();
    await pasta.press('Backspace');
    await pasta.press('Backspace');
    await pasta.press('Enter');
    for (let i = 0; i < 50 && ATRACOES.find((a) => a.id === 'recDonaSitio').fields.projeto !== 'NOVELAS\\{atracao}\\{ano}'; i++) await p.waitForTimeout(100);
    assert.equal(ATRACOES.find((a) => a.id === 'recDonaSitio').fields.projeto, 'NOVELAS\\{atracao}\\{ano}', 'gravado no Teable com os tokens');
    // a ficha mostra o caminho já resolvido
    await doProjeto.locator(`.cdc-texto[aria-label="${['NOVELAS', 'A DONA DO SITIO', hoje.getFullYear()].join('\\\\')}"]`).waitFor();
    await capturar(p, `96e-caminho-resolvido-${nome}`);
    // com o Output em edição, o clique no lápis do Projeto vale, também com o botão do mouse apertado um tempo: a caixa
    // só encolhe depois do clique
    const daSaida = caminhos.locator('[data-caminho="saida"] .cdc-editando .campo-caminho-entrada');
    for (const ms of [90, 160]) {
      await caminhos.locator('[data-caminho="saida"] .cdc-cabeca .cdc-editar').click();
      await daSaida.waitFor();
      await p.waitForTimeout(400);
      await doProjeto.locator('.cdc-editar').click({ delay: ms });
      await pasta.waitFor({ timeout: 5000 });
      await daSaida.waitFor({ state: 'detached' });
      await pasta.press('Escape');
      await pasta.waitFor({ state: 'detached' });
    }
    // a gravação que falha deixa o texto no campo, aberto
    await p.route('**/api/cadastros/atracoes/*', (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ erro: 'O caminho passa de 200 caracteres.' }) }) : r.continue()));
    await editar();
    await pasta.fill('NOVELAS\\COMPRIDO');
    await pasta.press('Enter');
    await p.locator('.aviso', { hasText: 'O caminho passa de 200 caracteres.' }).waitFor();
    await pasta.waitFor();
    assert.equal(await pasta.inputValue(), 'NOVELAS\\COMPRIDO');
    await p.unroute('**/api/cadastros/atracoes/*');
    await pasta.press('Escape');
    await pasta.waitFor({ state: 'detached' });
    // as subpastas do output (#249, #254): o padrão da atração, dentro do campo do output, pelo mesmo campo do card (/NOME e
    // Enter; o caminho inteiro vira o output solto); cada uma com o caminho inteiro e o copiar; tirar tem o desfazer
    const subs = caminhos.locator('[data-caminho="saida"]');
    const nova = subs.getByRole('combobox', { name: 'A subpasta nova' });
    await subs.scrollIntoViewIfNeeded();
    // #349, #408: sem o campo vazio pronto: o "+" ao lado do rótulo abre o campo, como no card
    assert.equal(await nova.count(), 0, 'nenhum campo de subpasta vazio');
    await subs.locator('.cdc-cabeca .cdc-mais').click();
    await nova.fill('/{ano}/SERVIÇO');
    await nova.press('Enter');
    await subs.locator('[data-caminho="subpasta"][data-rotulo="SERVIÇO"]').waitFor();
    // #254: a listinha: o nome, e o caminho inteiro (a base + a subpasta, com o token) só no title
    assert.equal((await subs.locator('[data-rotulo="SERVIÇO"] .cdc-subpasta-nome').getAttribute('data-dica')).replace(/\s/g, ''), `\\\\arte\\OUTPUT\\ADONADOSITIO\\${hoje.getFullYear()}\\SERVIÇO`, 'a base + a subpasta, com o token');
    assert.equal(await subs.locator('.cdc-subpastas').locator('.cdc-texto, .cda-caminho, .cdc-ajustado, .cda-so').count(), 0, 'sem cartão, sem o caminho à vista e sem etiqueta');
    await nova.fill('\\\\arte\\SOCIAL\\REDES');
    await nova.press('Enter');
    await subs.locator('[data-caminho="subpasta"][data-rotulo="REDES"]').waitFor();
    assert.equal((await subs.locator('[data-rotulo="REDES"] .cdc-subpasta-nome').textContent()).trim(), 'REDES · solta');
    assert.equal(await subs.locator('[data-rotulo="REDES"] .cdc-subpasta-nome').getAttribute('data-dica'), '\\\\arte\\SOCIAL\\REDES');
    assert.equal(await subs.locator('[data-caminho="subpasta"] .copiar-caminho-icone').count(), 2, 'cada uma com o seu copiar');
    assert.deepEqual(await rolagemNosCantos(p), [], 'a ficha: a barra fora dos cantos');
    await capturar(p, `96f-subpastas-da-saida-${nome}`);
    // tirar a solta e desfazer; depois tirar as duas (a próxima rodada começa do zero)
    await subs.locator('[data-rotulo="REDES"] .cdc-tirar').click();
    await subs.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    await p.locator('.desfazer', { hasText: 'Subpastas do output' }).getByRole('button', { name: 'Desfazer' }).click();
    await subs.locator('[data-rotulo="REDES"]').waitFor();
    await subs.locator('[data-rotulo="REDES"] .cdc-tirar').click();
    await subs.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    await subs.locator('[data-rotulo="SERVIÇO"] .cdc-tirar').click();
    await subs.locator('[data-caminho="subpasta"]').first().waitFor({ state: 'detached' });
    await p.keyboard.press('Escape');
    await ficha(p).waitFor({ state: 'detached' });

    // sem categoria: o pedaço que falta tracejado, como no card; escolher a categoria completa o caminho
    await linha(p, 'Festival das Luzes').click();
    await ficha(p).waitFor();
    assert.match(await base(p), /^EDIT RJ\\categoria\\FESTIVAL DAS LUZES\\/);
    assert.equal(await ficha(p).locator('.cda-base .cdc-falta').textContent(), 'categoria');
    // sem pasta no cadastro: o campo já aberto, com o convite
    for (const qual of ['saida', 'projeto']) assert.equal(await ficha(p).locator(`[data-caminho="${qual}"][data-vazio] .campo-caminho-entrada`).getAttribute('placeholder'), 'Digite ou cole o caminho da pasta');
    await capturar(p, `97-atracao-sem-categoria-${nome}`);
    await escolherNoBalao(ficha(p).getByRole('button', { name: 'Categoria', exact: true }), 'Variedades');
    await p.locator('.aviso', { hasText: 'Festival das Luzes: Variedades' }).waitFor();
    assert.equal(ATRACOES.find((a) => a.id === 'recFestival').fields.categoria, 'Variedades');
    await ficha(p).locator('.cda-base[data-completo]').waitFor();
    assert.match(await base(p), /^EDIT RJ\\VARIEDADES\\FESTIVAL DAS LUZES\\/);
    await p.keyboard.press('Escape');
    await ficha(p).waitFor({ state: 'detached' });
    assert.ok(!(await p.locator('.cfg-ta-grupo[data-categoria="sem categoria"]').count()), 'o Festival saiu do "sem categoria"');
    // a categoria volta (para o outro tema)
    ATRACOES.find((a) => a.id === 'recFestival').fields.categoria = null;

    // a lupa do topo busca no banco inteiro, na lista dos achados
    await p.locator('.lupa-do-topo .busca.lupa').click();
    await p.locator('.lupa-do-topo input').fill('arena');
    await p.locator('.atracoes-busca .prod-achado', { hasText: 'Arena Domingo' }).waitFor();
    assert.equal(await p.locator('.atracoes-busca .prod-achado').count(), 1);
    await p.locator('.lupa-do-topo input').press('Escape');
    await p.locator('.cfg-ta-linha[data-atracao="Dona da Casa"]').waitFor();

    // a key sem atração no contexto (#232): a key abre o card com onde ela aparece; ligar ou ignorar ali mesmo, com a
    // caixinha do desfazer. A primeira volta faz as duas coisas (liga a JOGO, ignora a BAILE); a segunda, com a carga nova,
    // só a BAILE, que a carga devolve (a JOGO já ficou ligada no Teable)
    await p.locator('.cfg-atr-sem-topo').click();
    const keysSemAtracao = tema === 'dark' ? [['BAILE', 'ignorar']] : [['JOGO', 'ligar'], ['BAILE', 'ignorar']];
    for (const [volta, [keySem, acao]] of keysSemAtracao.entries()) {
      const linhaSem = p.locator(`.sem-cad[data-key="${keySem}"]`);
      await linhaSem.waitFor();
      assert.equal(await linhaSem.locator('.ligar-key').textContent(), 'Ligar…', 'o "Ligar…" escrito no lugar do ícone');
      assert.equal(await linhaSem.locator('svg .curva').count(), 0);
      await linhaSem.locator('.abrir-key').click();
      const cardKey = p.locator('.card-aberto .cfg-card-key');
      await cardKey.waitFor();
      await p.waitForTimeout(350);
      assert.equal((await cardKey.locator('h2').textContent()).trim(), keySem);
      assert.ok((await textos(cardKey.locator('.cfg-key-onde code'))).some((c) => c.toUpperCase().startsWith(keySem)), 'onde a key aparece');
      await capturar(p, `95b${volta ? volta + 1 : ''}-key-no-contexto-${nome}`);
      if (acao === 'ignorar') {
        await cardKey.locator('.botao-texto.perigo', { hasText: `Ignorar ${keySem}` }).click();
        await p.locator('.desfazer', { hasText: `${keySem} ignorada` }).waitFor();
      } else {
        await cardKey.locator('.menu-ligar input').fill('arena');
        await cardKey.locator('.menu-ligar li', { hasText: 'Arena Domingo' }).click();
        await p.locator('.desfazer', { hasText: `${keySem} agora é de Arena Domingo` }).waitFor();
      }
      await cardKey.waitFor({ state: 'detached' });
      await linhaSem.waitFor({ state: 'detached' });
      // o × da caixinha conclui na hora (sem ele, no fim do prazo)
      await p.locator('.desfazer .desfazer-fechar').click();
      if (acao === 'ligar') await p.waitForFunction(() => true).then(async () => {
        for (let i = 0; i < 40 && !KEYS_DAS_ATRACOES.some((k) => k.fields.key === 'JOGO'); i++) await p.waitForTimeout(100);
        assert.deepEqual(KEYS_DAS_ATRACOES.filter((k) => k.fields.key === 'JOGO').map((k) => k.fields.atracoes[0].id), ['recArena'], 'a key ligada no Teable');
      });
    }

    // S8: no celular (antes do "fica com", com o conflito ainda lá), as keys em duas atrações ficam numa linha
    // recolhida, sem o "fica com"
    {
      const cel = await abrir(navegador, url, { ...(({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13']), colorScheme: tema }, { hash: '#/configuracao/atracoes' });
      await cel.p.locator('#cfg-cadastro-das-atracoes').waitFor();
      await abrirOBanco(cel.p, 'grade');
      assert.match(await cel.p.locator('#banco-conflitos').textContent(), /key em duas atrações.*resolve no computador/);
      assert.equal(await cel.p.locator('#banco-conflitos').getAttribute('aria-expanded'), 'false');
      await cel.p.locator('#banco-conflitos').click();
      await cel.p.locator('.banco-na-agenda .cfg-conflito[data-key="DONA"]').waitFor();
      assert.equal(await cel.p.locator('.banco-na-agenda .cfg-conflito-acoes').count(), 0, 'no celular, sem o "fica com"');
      await semRolagemDeLado(cel.p, `conflitos no celular ${nome}`);
      await capturar(cel.p, `99-celular-banco-conflitos-${nome}`);
      assert.deepEqual(cel.erros, [], `conflitos no celular ${nome}: erros na página`);
      await cel.ctx.close();
    }

    // "fica com": a key sai da outra atração (o registro da key), com a caixinha do desfazer
    await conflito.locator('.cfg-conflito-acoes .botao', { hasText: 'A Dona do Sítio' }).click();
    await p.locator('.desfazer', { hasText: 'fica só com A Dona do Sítio' }).waitFor();
    await capturar(p, `98-atracoes-fica-com-${nome}`);
    await p.locator('.desfazer .desfazer-fechar').click();
    await p.locator('.aviso', { hasText: 'DONA agora é só de A Dona do Sítio' }).waitFor();
    assert.deepEqual(KEYS_DAS_ATRACOES.filter((k) => k.fields.key === 'DONA').map((k) => k.fields.atracoes[0].id), ['recDonaSitio']);
    await p.locator('.cfg-conflito').waitFor({ state: 'detached' });
    // a key volta (para o outro tema)
    KEYS_DAS_ATRACOES.push({ id: 'recKDona1', fields: { key: 'DONA', atracoes: [{ id: 'recDonaCasa' }] } });

    // a atração nova, no card aberto
    await p.locator('.banco-na-agenda .banco-nova-atracao').click();
    await ficha(p).waitFor();
    const novaNome = `Pista Livre ${nome}`;
    await ficha(p).getByLabel('Nome', { exact: true }).fill(novaNome);
    await ficha(p).getByLabel('Keys').fill(`PISTA ${nome}`);
    await ficha(p).getByLabel('Keys').press('Enter');
    await escolherNoBalao(ficha(p).getByRole('button', { name: 'Categoria', exact: true }), 'Esporte');
    await ficha(p).locator('.botao.primario', { hasText: 'Cadastrar' }).click();
    await linha(p, novaNome).waitFor();
    assert.equal(ATRACOES.at(-1).fields.categoria, 'Esporte');
    // nada nas tabelas das pessoas: só a das atrações e a das keys
    assert.deepEqual([...new Set(escritasNoTeable.map((x) => x.split(' ')[1]))].sort(), ['tblAtracoes', 'tblKeys']);
    assert.deepEqual(erros, [], `atrações ${nome}: erros na página`);
    await ctx.close();
  }
  // a edição (o Editor): o Output é dela, o Projeto não
  await fetch(new URL('/api/configuracao/pessoas', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'papel', email: EDITORA, papel: 'editor' }) }).then(async (r) => assert.equal(r.status, 200, await r.text()));
  await comoAdmin(url, { acao: 'pracas', email: EDITORA, pracas: ['SP'] });
  await fetch(new URL('/api/eu/tour', url), { method: 'POST', headers: { 'cf-access-authenticated-user-email': EDITORA } });
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1280, height: 900 }, colorScheme: tema }, { email: EDITORA, hash: '#/configuracao/atracoes' });
    await p.locator('#cfg-cadastro-das-atracoes').waitFor();
    // e o Teams (#396): a editora tem os filmes, da base
    assert.deepEqual(await textos(p.locator('.cfg-coluna .cfg-pag-nome')), ['Preferências', 'Atrações', 'Teams']);
    await abrirOBanco(p);
    await linha(p, 'Dona da Casa').click();
    await ficha(p).waitFor();
    assert.equal(await ficha(p).locator('[data-caminho="projeto"] .cdc-editar').count(), 0, 'o Projeto é do design');
    assert.equal(await ficha(p).locator('[data-caminho="saida"] :is(.cdc-editar, .cdc-mais)').count(), 2, 'o output é da edição também');
    // a praça de quem olha decide a pasta das bases: quem só tem a SP vê a EDIT SP
    assert.equal((await ficha(p).locator('[data-caminho="base"] .cda-rotulo').textContent()).trim(), 'Bases · EDIT SP');
    assert.match(await base(p), /^EDIT SP\\/);
    await capturar(p, `99-atracao-ficha-editor-${nome}`);
    assert.deepEqual(erros, [], `atrações do editor ${nome}: erros na página`);
    await ctx.close();
  }
  await comoAdmin(url, { acao: 'pracas', email: EDITORA, pracas: null });
  // no celular: só consulta, sem rolar para o lado
  {
    const { ctx, p, erros } = await abrir(navegador, url, { ...(({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13']), colorScheme: tema }, { hash: '#/configuracao/atracoes' });
    await p.locator('#cfg-cadastro-das-atracoes').waitFor();
    await semRolagemDeLado(p, `atrações no celular ${nome}`);
    await capturar(p, `99-celular-atracoes-${nome}`);
    await abrirOBanco(p, 'grade');
    await semRolagemDeLado(p, `banco no celular ${nome}`);
    assert.equal(await p.locator('.banco-na-agenda .banco-nova-atracao').count(), 0, 'no celular, só consulta');
    await capturar(p, `99-celular-banco-${nome}`);
    const capa = p.locator('.banco-grade .poster-filme', { hasText: 'A Dona do Sítio' }).first().locator('.poster-filme-capa');
    await capa.scrollIntoViewIfNeeded();
    await capa.click();
    await ficha(p).waitFor();
    await p.waitForTimeout(400);
    assert.equal(await ficha(p).locator('.cda-caminho').count(), 3);
    assert.equal(await ficha(p).locator('.cda-caminho').locator('.cdc-editar, .cdc-mais, .entrada-cad').count(), 0, 'no celular, só consulta');
    await semRolagemDeLado(p, `ficha no celular ${nome}`);
    await capturar(p, `99-celular-atracao-ficha-${nome}`);
    assert.deepEqual(erros, [], `atrações no celular ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: Atrações ${nome}: a bolinha da coluna, o conflito da key com o "fica com", os grupos e o filtro da categoria, a página só de leitura (categorias, raízes, bases e compartilhamentos) e o "Abrir o banco"; no banco, a ficha (a base da edição RJ e SP, a pasta da área gravada, a categoria que completa a base), a lupa, a atração nova; o Editor só com o Output; o celular`);
}
const EDITORA = 'eva.editora@exemplo.com';

/* ---------- a rolagem sem pulo (a barra do topo que volta, #232): rolando com a roda, a barra e a coluna das páginas só
   se mexem com a rolagem, ou deslizando para um lado só na troca do estado da barra; nunca pulam nem tremem ---------- */
async function rolagemSemPulo(navegador, url, tema) {
  for (const largura of [1440, 1100]) {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 560 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
    await p.locator('.cfg-secao[data-secao="conexoes"]').waitFor();
    await p.waitForTimeout(400);
    // a cada quadro: a rolagem, o topo da barra (escondida inteira conta como -altura) e o da coluna, e se cada uma anima
    await p.evaluate(() => {
      const barra = document.querySelector('.configuracao > .barra-topo');
      const coluna = document.querySelector('.cfg-coluna');
      const quadros = [];
      window.__rolagem = { quadros, ligado: true, trecho: 0 };
      const olhar = () => {
        const b = barra.getBoundingClientRect();
        quadros.push({ y: scrollY, barra: Math.max(b.top, -b.height), coluna: coluna.getBoundingClientRect().top, animaBarra: barra.getAnimations().length > 0, animaColuna: coluna.getAnimations().length > 0, trecho: window.__rolagem.trecho });
        if (window.__rolagem.ligado) requestAnimationFrame(olhar);
      };
      requestAnimationFrame(olhar);
    });
    await p.mouse.move(largura / 2 + 120, 300);
    // os trechos: descer até o fim, subir até o alto e, no meio, o vai e volta curto (descer 300, subir 200);
    // cada trecho numa direção só, com uma pausa no fim para o que anima terminar
    const trechos = [[40, 20], [45, -20], [15, 20], [10, -20], [15, 20], [10, -20], [15, 20], [30, -20]];
    for (const [i, [n, dy]] of trechos.entries()) {
      await p.evaluate((t) => (window.__rolagem.trecho = t), i);
      for (let k = 0; k < n; k++) {
        await p.mouse.wheel(0, dy);
        await p.waitForTimeout(20);
      }
      await p.waitForTimeout(350);
    }
    const quadros = await p.evaluate(() => ((window.__rolagem.ligado = false), window.__rolagem.quadros));
    assert.ok(Math.max(...quadros.map((q) => q.y)) > 140, 'a página rola o bastante');
    assert.ok(quadros.some((q, i) => i && q.y < quadros[i - 1].y && q.animaBarra), 'subindo, a barra volta deslizando');
    // o que sobra do movimento depois do que a rolagem pede: parado (presa) ou junto com a página (no fluxo), ou entre
    // os dois (a coluna que prende no meio do quadro)
    const sobra = (d, dy) => d - Math.min(Math.max(d, Math.min(0, -dy)), Math.max(0, -dy));
    for (const peca of ['barra', 'coluna']) {
      const anima = peca === 'barra' ? 'animaBarra' : 'animaColuna';
      const sinais = new Map();
      for (let i = 1; i < quadros.length; i++) {
        const [a, b] = [quadros[i - 1], quadros[i]];
        const r = sobra(b[peca] - a[peca], b.y - a.y);
        if (Math.abs(r) <= 0.5) continue;
        const onde = `${peca} ${largura}: ${a[peca].toFixed(1)} → ${b[peca].toFixed(1)} com a rolagem ${a.y} → ${b.y}`;
        assert.ok(a[anima] || b[anima], `${onde}: pulou sem animar`);
        // animando, desliza para um lado só no trecho
        const s = Math.sign(r);
        assert.ok(!sinais.has(b.trecho) || sinais.get(b.trecho) === s, `${onde}: tremeu (voltou para o outro lado no mesmo trecho)`);
        sinais.set(b.trecho, s);
      }
    }
    assert.deepEqual(erros, [], `rolagem sem pulo ${largura}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: rolagem sem pulo ${tema === 'dark' ? 'escuro' : 'claro'}: rolando com a roda, a barra do topo e a coluna das páginas não pulam nem tremem`);
}

/* ---------- as transições (#232): a troca de página, a barra do topo que volta e o ícone do seletor ---------- */
async function transicoes(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  for (const reduzido of [false, true]) {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 560 }, colorScheme: tema, ...(reduzido ? { reducedMotion: 'reduce' } : {}) }, { hash: '#/configuracao/sistema' });
    await p.locator('.cfg-secao[data-secao="conexoes"]').waitFor();
    // a troca de página: a página nova sobe de leve, e o ícone da escolhida dá o pulinho (o mesmo do caminho do topo)
    // #411: as animações contadas a cada quadro desde o clique (com a máquina carregada, a página demorava a chegar e a
    // animação dela, curta, já tinha acabado quando o teste olhava)
    await p.evaluate(() => {
      const visto = { pagina: 0, icone: 0, ligado: true };
      window.__animou = visto;
      // as que duram de verdade: com o movimento reduzido, a animação vira um instante (0,01 ms) e não conta
      const quantas = (el) => (el?.getAnimations() ?? []).filter((a) => Number(a.effect?.getComputedTiming().duration) > 50).length;
      const olhar = () => {
        if (!visto.ligado) return;
        visto.pagina = Math.max(visto.pagina, quantas(document.querySelector('main.cfg')));
        visto.icone = Math.max(visto.icone, quantas(document.querySelector('.cfg-pag[data-pagina="trello"] .icone-do-seletor[data-escolhido] svg')));
        requestAnimationFrame(olhar);
      };
      olhar();
    });
    await p.locator('.cfg-pag[data-pagina="trello"]').click();
    await p.locator('.cfg-cabeca h1', { hasText: 'Trello e praças' }).waitFor();
    await p.locator(PRACAS).waitFor();
    const { pagina: naPagina, icone: noIcone } = await p.evaluate(() => ((window.__animou.ligado = false), window.__animou));
    if (reduzido) {
      assert.equal(naPagina, 0, 'com o movimento reduzido, a página troca sem animar');
      assert.equal(noIcone, 0, 'com o movimento reduzido, o ícone fica parado');
    } else {
      assert.ok(naPagina > 0, 'a página nova chega animando');
      assert.ok(noIcone > 0, 'o ícone da página escolhida anima');
    }
    assert.equal(await p.locator('.cfg-pag[data-pagina="sistema"] .icone-do-seletor[data-escolhido]').count(), 0);
    assert.equal(await p.locator('.cfg-pag[data-pagina="trello"] .cfg-pag-nome').isVisible(), true, 'na coluna, o nome continua');
    // a barra do topo: rolando para baixo, sai; para cima, volta presa no alto
    const topo = () => p.locator('.pagina.configuracao').getAttribute('data-topo');
    assert.equal(await topo(), 'no-lugar');
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForFunction(() => document.querySelector('.pagina.configuracao').dataset.topo === 'escondido');
    const fundo = await p.evaluate(() => window.scrollY);
    assert.ok(fundo > 140, `a página rola o bastante (${fundo})`);
    await p.evaluate(() => window.scrollBy(0, -50));
    await p.waitForFunction(() => document.querySelector('.pagina.configuracao').dataset.topo === 'voltou');
    await p.waitForTimeout(350);
    const barra = await p.locator('.configuracao > .barra-topo').evaluate((b) => ({ topo: Math.round(b.getBoundingClientRect().top), transicao: getComputedStyle(b).transitionDuration }));
    assert.equal(barra.topo, 0, 'a barra voltou presa no alto');
    const duracao = parseFloat(barra.transicao.split(',')[0]);
    if (reduzido) assert.ok(duracao < 0.01, `com o movimento reduzido, a barra troca sem deslizar (${barra.transicao})`);
    else assert.equal(duracao, 0.2, 'a barra desliza');
    assert.ok(await p.locator('.lupa-do-topo').isVisible(), 'a lupa volta com a barra');
    if (!reduzido) await capturar(p, `100-topo-voltou-${nome}`, false);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForFunction(() => document.querySelector('.pagina.configuracao').dataset.topo === 'no-lugar');
    assert.deepEqual(erros, [], `transições ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: transições ${nome}: a página nova sobe, o ícone da escolhida pula, a barra do topo sai e volta presa no alto; com o movimento reduzido, nada anima`);
}

/* ---------- a escala da arte (#224): o padrão de cada designer e as exceções, na Arte (#368) ---------- */

const PRODUTORA_DO_DESIGN = 'dora.design@exemplo.com';
const ARTE_ANA = 'ana.traco@exemplo.com';
const ARTE_LEO = 'leo.vetor@exemplo.com';
/** A segunda-feira desta semana e um dia dela, em São Paulo (AAAA-MM-DD). */
const hojeEmSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const maisDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const segundaDesta = () => {
  const h = hojeEmSP();
  return maisDias(h, -((new Date(`${h}T12:00:00Z`).getUTCDay() + 6) % 7));
};
/** A escala do design abre na semana de segunda a domingo, como no protótipo; o dia dela (0 segunda a 6 domingo). */
const diaDaJanela = (k) => maisDias(segundaDesta(), k);
/** A semana no cartão: a separação e a linha de base do rótulo; os dias sem encostar; e, rolando até o fim, a pessoa à vista. */
async function semanaDoCartao(secao, onde, umaLinha) {
  const m = await secao.evaluate(async (s) => {
    const texto = (x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); };
    const base = (x) => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; x.append(i); const y = i.getBoundingClientRect().bottom; i.remove(); return y; };
    const [supervisao, semana] = [s.querySelector('.cfg-supervisao'), s.querySelector('.cfg-arte-semana')];
    const doFio = (parte) => texto(parte.querySelector('h3, h2')).top - parte.getBoundingClientRect().top;
    const grade = s.querySelector('.cfg-arte-grade');
    const cabecas = [...grade.querySelectorAll('.cabeca .sanfona-celula')].map((c) => ({ caixa: c.getBoundingClientRect(), textos: [...c.querySelectorAll('*')].filter((x) => !x.children.length && x.textContent.trim()).map(texto) }));
    const rolava = grade.scrollWidth > grade.clientWidth;
    grade.scrollLeft = grade.scrollWidth;
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    grade.scrollIntoView({ block: 'center' });
    const esquerda = grade.getBoundingClientRect().left;
    const escondidas = [...grade.querySelectorAll('.cfg-arte-quem')].filter((q) => { const t = texto(q); return Math.abs(q.getBoundingClientRect().left - esquerda) > 1 || !q.contains(document.elementFromPoint(t.left + 2, t.top + t.height / 2)); }).map((q) => q.textContent);
    const fundo = getComputedStyle(grade.querySelector('.cfg-arte-linha:not(.cabeca) .cfg-arte-quem')).backgroundColor;
    const esmaece = getComputedStyle(grade).maskImage;
    grade.scrollLeft = 0;
    return { fios: [doFio(supervisao), doFio(semana)], linhaDeBase: Math.abs(base(semana.querySelector('h2')) - base(semana.querySelector('.cfg-arte-periodo'))), setas: new Set([...semana.querySelectorAll('.cfg-arte-nav .semana-setas > .botao-icone')].slice(0, 2).map((b) => Math.round(b.getBoundingClientRect().top))).size, apertados: cabecas.filter((c) => c.textos.some((t) => t.left < c.caixa.left - 0.5 || t.right > c.caixa.right + 0.5)).length, rolava, escondidas, fundo, cartao: getComputedStyle(s).backgroundColor, esmaece };
  });
  assert.ok(Math.abs(m.fios[0] - m.fios[1]) <= 1 && m.fios[1] >= 14, `${onde}: a Semana à mesma distância do fio que a supervisão (${m.fios} px)`);
  // abaixo de 768 px o período tem a linha dele, e a do título é do "voltar para hoje"
  if (umaLinha) assert.ok(m.linhaDeBase <= 0.5, `${onde}: "Semana" na linha de base da data (${m.linhaDeBase} px)`);
  assert.equal(m.setas, 1, `${onde}: as setas da semana na mesma linha`);
  assert.equal(m.apertados, 0, `${onde}: o nome e o número de cada dia dentro da pastilha dele`);
  assert.deepEqual(m.escondidas, [], `${onde}: a pessoa à vista com a semana rolada até o fim`);
  if (m.rolava) assert.deepEqual([m.fundo, m.esmaece !== 'none'], [m.cartao, true], `${onde}: o nome no fundo do cartão, e a borda esmaece enquanto há mais dias`);
}
/** Nenhum título de seção parte uma palavra, nas larguras estreitas e nos três visuais. */
async function titulosInteiros(navegador, url) {
  const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: 'light', reducedMotion: 'reduce' }, { hash: '#/configuracao/sistema' });
  await p.locator('.cfg-secao h2').first().waitFor();
  const partidos = [];
  // o Retrô da volta anterior alarga a barra do topo, que não assentaria
  const noClaro = () => p.evaluate(() => Object.assign(document.documentElement.dataset, { theme: 'light', estilo: '' }));
  for (const pagina of ['pessoas', 'atracoes', 'edicao', 'design', 'trello', 'sistema']) {
    await noClaro();
    await naLargura(p, 1440);
    await p.evaluate((h) => { location.hash = h; }, `#/configuracao/${pagina}`);
    await p.locator(`.cfg-pag[aria-current][data-pagina="${pagina}"]`).waitFor();
    await p.locator('.cfg-secao h2').first().waitFor();
    for (const largura of [768, 640, 601, 390]) {
      await noClaro();
      await naLargura(p, largura);
      for (const [tema, estilo] of [['light', ''], ['dark', ''], ['light', 'retro']]) {
        partidos.push(...(await p.evaluate(([tema, estilo, onde]) => {
          Object.assign(document.documentElement.dataset, { theme: tema, estilo });
          return [...document.querySelectorAll('.cfg-secao h2')].flatMap((h) => {
            const texto = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
            const achados = [];
            while (texto.nextNode()) for (const palavra of texto.currentNode.data.matchAll(/\S+/g)) {
              const r = document.createRange();
              r.setStart(texto.currentNode, palavra.index);
              r.setEnd(texto.currentNode, palavra.index + palavra[0].length);
              if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1) achados.push(`${onde} ${estilo || tema}: ${palavra[0]}`);
            }
            return achados;
          });
        }, [tema, estilo, `${pagina}, ${largura} px`])));
      }
    }
  }
  assert.deepEqual(partidos, [], 'os títulos das seções sem palavra partida');
  await ctx.close();
  console.log('ok: os títulos das seções inteiros nas larguras estreitas, no claro, no escuro e no Retrô');
}
async function escalaDaArte(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const api = (email, caminho, init = {}) => fetch(new URL(caminho, url), { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  for (const email of [PRODUTORA_DO_DESIGN, ARTE_ANA, ARTE_LEO]) await api(email, '/api/eu/tour', { method: 'POST' });
  for (const [email, papel] of [[PRODUTORA_DO_DESIGN, 'produtor'], [ARTE_ANA, 'designer'], [ARTE_LEO, 'designer']]) await api(LIA, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel }) }).then(async (r) => assert.equal(r.status, 200, await r.text()));
  // começa limpa: sem padrão e sem exceções nesta semana e na próxima
  const segunda = segundaDesta();
  for (const email of [ARTE_ANA, ARTE_LEO]) await api(LIA, '/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email, turno: null, dias: [] }) });
  for (const s of [segunda, maisDias(segunda, 7)]) for (const x of (await (await api(LIA, `/api/escala-da-arte?semana=${s}`)).json()).excecoes) await api(LIA, `/api/escala-da-arte/excecoes/${x.id}`, { method: 'DELETE' });
  // #384: e sem supervisão do plantão (ninguém marcado, nenhuma troca)
  await api(LIA, '/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [], inicio: null }) });
  for (const s of [segunda, maisDias(segunda, 7)]) for (const t of (await (await api(LIA, `/api/escala-da-arte?semana=${s}`)).json()).supervisao.trocas) await api(LIA, `/api/escala-da-arte/supervisao/trocas/${t.id}`, { method: 'DELETE' });
  const noDia = async (dia) => (await api(ARTE_LEO, `/api/escala-da-arte/dia?email=${ARTE_ANA}&dia=${dia}`)).json();

  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: PRODUTORA_DO_DESIGN, hash: '#/configuracao/design' });
  const secao = p.locator('.cfg-secao[data-secao="escala-arte"]');
  await secao.locator('.cfg-tabela-padrao').waitFor();
  // o Produtor do design vê a Arte pela escala da arte, e a Edição como via a antiga Pauta e escala (#368: as
  // permissões ficam como estavam); as Atrações, por cadastrar, e os Padeiros (#603), por cuidar dos cadastros
  assert.deepEqual(await textos(p.locator('.cfg-coluna .cfg-pag-nome')), ['Preferências', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Teams']);
  assert.equal(await p.locator('.cfg-pag[aria-current="page"]').getAttribute('data-pagina'), 'design');
  // os turnos da arte são da escala da arte (#373): ele os vê e muda; os da edição, só lê (#380); o cartão do Teams, não vê
  await p.locator('.cfg-secao[data-secao="turnos-arte"] input').first().waitFor();
  assert.equal(await p.locator('.cfg-secao[data-secao="turnos-arte"] input').first().isEditable(), true, 'o Produtor do design muda os turnos da arte');
  await capturar(p, `99-produtor-do-design-turnos-da-arte-${nome}`);
  await p.locator('.cfg-pag[data-pagina="edicao"]').click();
  await p.locator('.cfg-secao[data-secao="ilhas"]').waitFor();
  const daEdicao = p.locator('.cfg-secao[data-secao="turnos"]');
  await daEdicao.locator('.cfg-turno').first().waitFor();
  assert.equal(await daEdicao.locator('.cfg-secao-corpo :is(input, button)').count(), 0, 'o Produtor do design só lê os turnos da edição');
  assert.equal(await p.locator('.cfg-secao[data-secao="teams"]').count(), 0, 'o Produtor do design sem o cartão do Teams');
  await capturar(p, `99e-produtor-do-design-turnos-da-edicao-${nome}`);
  await p.locator('.cfg-pag[data-pagina="design"]').click();
  // as pessoas da arte: as do Designer e a do Produtor do design
  for (const email of [ARTE_ANA, ARTE_LEO, PRODUTORA_DO_DESIGN]) await secao.locator(`.cfg-tabela-padrao [data-email="${email}"]`).waitFor();

  // o padrão: o turno pelo balão de escolher; sem dias ainda, vêm de segunda a sexta
  const ana = secao.locator(`.cfg-tabela-padrao [data-email="${ARTE_ANA}"]`);
  await ana.locator('.c-turno button').click();
  await p.locator('.cfg-escolher:not([inert]) button', { hasText: 'Noite' }).click();
  await caixinha(p).filter({ hasText: 'Noite, seg a sex' }).waitFor();
  await ana.locator('.c-turno button', { hasText: 'Noite' }).waitFor();
  assert.deepEqual(await ana.locator('.cfg-dia-do-padrao[aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.dataset.dica)), ['seg', 'ter', 'qua', 'qui', 'sex']);
  // a função das diárias: a Noite começa às 16h da segunda e termina 0h30 da terça
  assert.deepEqual(await noDia(segunda), { trabalhou: true, motivo: 'padrao', turno: { id: 'noite', nome: 'Noite' }, inicio: `${segunda}T16:00`, fim: `${maisDias(segunda, 1)}T00:30`, minutos: 510, excecao: null });
  // um dia a mais, e o desfazer da caixinha
  await ana.getByRole('button', { name: 'sáb', exact: true }).click();
  await caixinha(p).filter({ hasText: 'seg a sáb' }).waitFor();
  await ana.locator('.cfg-dia-do-padrao[data-dica="sáb"][aria-pressed="true"]').waitFor();
  await capturar(p, `99a-escala-da-arte-padrao-${nome}`);
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  await ana.locator('.cfg-dia-do-padrao[data-dica="sáb"][aria-pressed="false"]').waitFor();
  assert.equal((await noDia(maisDias(segunda, 5))).motivo, 'fora-do-padrao');

  // com a coluna da Configuração aberta, no tablet e no notebook, nada passa do cartão: a semana que não cabe rola nele
  for (const largura of [601, 700, 768, 1024, 1440]) {
    await naLargura(p, largura);
    await semanaDoCartao(secao, `escala do design ${nome}, ${largura} px`, largura >= 768);
    await cabecaDaTabela(p, '.cfg-escala-arte .cfg-tabela-padrao', `escala do design ${nome}, ${largura} px`);
    const passam = await secao.evaluate((s) => {
      const fim = s.getBoundingClientRect().right;
      return [...s.querySelectorAll('.cfg-tp-linha, .c-dias button, .cfg-supervisao, .cfg-arte-grade')].filter((x) => x.getBoundingClientRect().right > fim).map((x) => x.className);
    });
    assert.deepEqual(passam, [], `escala do design ${nome}, ${largura} px: o que passa do cartão`);
    assert.ok(await secao.locator('.cfg-arte-grade').evaluate((g) => g.scrollWidth <= g.clientWidth || getComputedStyle(g).overflowX === 'auto'), `escala do design ${nome}, ${largura} px: a semana rola dentro dela`);
    await semRolagemDeLado(p, `escala do design ${nome}, ${largura} px`);
  }

  // a semana: a Ana na Noite de segunda a sexta; a folga na terça, pelo balão da célula
  const linha = secao.locator(`.cfg-arte-linha[data-email="${ARTE_ANA}"]`);
  const celula = (dia) => linha.locator(`.cfg-arte-celula[data-dia="${dia}"]`);
  await celula(diaDaJanela(0)).locator('b', { hasText: 'Noite' }).waitFor();
  const terca = diaDaJanela(1);
  await celula(terca).locator('button').click();
  await p.locator('.cfg-escolher:not([inert])').waitFor();
  await capturar(p, `99b-escala-da-arte-balao-${nome}`, false);
  await p.locator('.cfg-escolher:not([inert]) button', { hasText: 'Folga' }).click();
  await celula(terca).locator('[data-estado="ausente"], b', { hasText: 'folga' }).first().waitFor();
  assert.equal(await celula(terca).getAttribute('data-estado'), 'ausente');
  assert.deepEqual(await noDia(terca).then((r) => [r.trabalhou, r.motivo]), [false, 'folga']);
  // o plantão no sábado, fora do padrão, num dos turnos de plantão (#384: os da Configuração › Arte, não os da arte)
  const sabado = diaDaJanela(5);
  await celula(sabado).locator('button').click();
  assert.equal(await balao(p).locator('button', { hasText: 'Plantão na Manhã' }).count(), 0, 'o plantão não vai nos turnos da arte');
  await capturar(p, `384a-plantao-balao-${nome}`, false);
  await p.locator('.cfg-escolher:not([inert]) button', { hasText: 'Plantão 8h' }).click();
  // a marca fica escondida na célula (a semana nas colunas da Agenda), mas continua no texto dela
  await celula(sabado).locator('.cfg-arte-marca', { hasText: 'plantão' }).waitFor({ state: 'attached' });
  await celula(sabado).locator('small', { hasText: '8h–17h' }).waitFor();
  assert.deepEqual(await noDia(sabado).then((r) => [r.trabalhou, r.motivo, r.turno.id, r.inicio]), [true, 'plantao', 'plantao-8h', `${sabado}T08:00`]);
  // no domingo, o horário à mão (enquanto o padrão não fecha): o que não é horário não marca
  const domingo = diaDaJanela(6);
  await celula(domingo).locator('button').click();
  const aMao = balao(p).getByLabel('O horário do plantão, à mão');
  await aMao.fill('cedo');
  assert.equal(await balao(p).locator('form:has([aria-label="O horário do plantão, à mão"])').getByRole('button', { name: 'Marcar' }).isDisabled(), true);
  await aMao.fill('11 as 20');
  await balao(p).locator('form:has([aria-label="O horário do plantão, à mão"])').getByRole('button', { name: 'Marcar' }).click();
  await caixinha(p).filter({ hasText: /plantão 11h–20h, \d/ }).waitFor();
  await celula(domingo).locator('b', { hasText: 'Plantão' }).waitFor();
  await celula(domingo).locator('small', { hasText: '11h–20h' }).waitFor();
  assert.deepEqual(await noDia(domingo).then((r) => [r.motivo, r.turno.nome, r.inicio, r.fim]), ['plantao', 'Plantão', `${domingo}T11:00`, `${domingo}T20:00`]);
  // no celular, as horas na forma curta, com o inteiro na dica e no rótulo
  const { width } = p.viewportSize();
  await naLargura(p, 390);
  await celula(sabado).locator('b', { hasText: /^8–17$/ }).waitFor();
  const botao = celula(sabado).locator(':scope > [aria-label]'); // no celular, sem o botão de mudar
  assert.match((await botao.getAttribute('title')) ?? (await botao.getAttribute('data-dica')), /8h–17h/); // a dica do app troca o title
  assert.match(await botao.getAttribute('aria-label'), /8h–17h/);
  await naLargura(p, width);
  await celula(sabado).locator('small', { hasText: '8h–17h' }).waitFor();

  // #384: a supervisão do plantão: a marca em duas pessoas (a ordem é a da marca), o início no sábado do fim de semana do
  // domingo dos sete dias (#574: num domingo, a janela abre nele, e o sábado do mesmo fim de semana fica antes dela)
  const inicioDoRodizio = maisDias(domingo, -1);
  const sup = secao.locator('.cfg-supervisao');
  assert.equal(await secao.locator('.cfg-arte-linha[data-supervisao]').count(), 0, 'sem ninguém marcado, sem a linha da supervisão');
  await sup.locator(`[data-email="${PRODUTORA_DO_DESIGN}"] .cfg-supervisao-marca`).click();
  await sup.locator(`[data-email="${PRODUTORA_DO_DESIGN}"] .cfg-supervisao-marca[aria-pressed="true"]`).waitFor();
  await sup.locator(`[data-email="${ARTE_ANA}"] .cfg-supervisao-marca`).click();
  await sup.locator(`[data-email="${ARTE_ANA}"] .cfg-supervisao-marca[aria-pressed="true"]`).waitFor();
  await sup.getByLabel('O início do rodízio da supervisão').fill(inicioDoRodizio);
  await caixinha(p).filter({ hasText: 'rodízio a partir de' }).waitFor();
  const supervisao = secao.locator('.cfg-arte-linha[data-supervisao]');
  const naSupervisao = (dia) => supervisao.locator(`.cfg-arte-celula[data-dia="${dia}"]`);
  await naSupervisao(domingo).locator('b', { hasText: 'Dora' }).waitFor();
  // o rodízio: no fim de semana seguinte, a Ana
  const rodizio = (await (await api(LIA, `/api/escala-da-arte?semana=${segunda}`)).json()).supervisao.rodizio;
  assert.deepEqual(rodizio, { ordem: [PRODUTORA_DO_DESIGN, ARTE_ANA], inicio: inicioDoRodizio });
  // a ordem muda pelas setas, com o desfazer
  await sup.getByRole('button', { name: /^Subir .* no rodízio$/ }).last().click();
  await naSupervisao(domingo).locator('b', { hasText: 'Ana' }).waitFor();
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  await naSupervisao(domingo).locator('b', { hasText: 'Dora' }).waitFor();
  await semRolagemDeLado(p, `supervisão ${nome}`);
  await secao.scrollIntoViewIfNeeded();
  await capturar(p, `384b-supervisao-semana-${nome}`, false);
  // a troca à mão de um fim de semana: o balão da linha da supervisão, com o desfazer
  await p.evaluate(() => window.scrollBy(0, 400));
  await naSupervisao(domingo).locator('button').click();
  await balao(p).waitFor();
  await capturar(p, `384c-supervisao-balao-${nome}`, false);
  await balao(p).locator('button', { hasText: 'Ana' }).click();
  await naSupervisao(domingo).locator('b', { hasText: 'Ana' }).waitFor();
  assert.equal(await naSupervisao(domingo).getAttribute('data-estado'), 'excecao');
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  await naSupervisao(domingo).locator('b', { hasText: 'Dora' }).waitFor();
  assert.equal(await naSupervisao(domingo).getAttribute('data-estado'), 'trabalha');
  // o feriado (a quarta): o supervisor à mão, com o desfazer
  const quarta = diaDaJanela(2);
  await naSupervisao(quarta).locator('button').click();
  await balao(p).getByText('feriado', { exact: false }).first().waitFor();
  await balao(p).locator('button', { hasText: 'Ana' }).click();
  await naSupervisao(quarta).locator('b', { hasText: 'Ana' }).waitFor();
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  await naSupervisao(quarta).locator('.cfg-arte-nada').waitFor();
  // o feriado de novo, e "Tirar o supervisor do feriado" pelo balão
  await naSupervisao(quarta).locator('button').click();
  await balao(p).locator('button', { hasText: 'Ana' }).click();
  await naSupervisao(quarta).locator('b', { hasText: 'Ana' }).waitFor();
  await naSupervisao(quarta).locator('button').click();
  await balao(p).locator('button', { hasText: 'Tirar o supervisor do feriado' }).click();
  await naSupervisao(quarta).locator('.cfg-arte-nada').waitFor();
  // #389: o "Confirmar plantão", no mesmo balão da linha da supervisão (sem selo novo), com o desfazer
  await naSupervisao(domingo).locator('button').click();
  await balao(p).locator('button', { hasText: 'Confirmar plantão' }).waitFor();
  await capturar(p, `389-confirmar-plantao-balao-${nome}`, false);
  await balao(p).locator('button', { hasText: 'Confirmar plantão' }).click();
  await caixinha(p).getByText('confirmado', { exact: false }).waitFor();
  const confirmada = async () => (await (await api(LIA, `/api/escala-da-arte?semana=${segunda}`)).json()).supervisao.confirmacoes.map((c) => c.chave);
  assert.deepEqual(await confirmada(), [inicioDoRodizio]);
  await naSupervisao(domingo).locator('button').click();
  await balao(p).locator('.cfg-arte-confirmado', { hasText: 'Plantão confirmado por' }).waitFor();
  assert.equal(await balao(p).locator('button', { hasText: 'Confirmar plantão' }).count(), 0, 'confirmado, sem o botão');
  await capturar(p, `389-plantao-confirmado-balao-${nome}`, false);
  await p.keyboard.press('Escape');
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  for (let i = 0; i < 50 && (await confirmada()).length; i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.deepEqual(await confirmada(), [], 'o desfazer volta ao rascunho');
  // o dia de semana sem feriado não tem plantão: sem o botão
  await naSupervisao(quarta).locator('button').click();
  assert.equal(await balao(p).locator('button', { hasText: 'Confirmar plantão' }).count(), 0);
  await p.keyboard.press('Escape');
  // sem a escala da arte, o servidor recusa
  assert.equal((await api(ARTE_ANA, '/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [ARTE_ANA], inicio: sabado }) })).status, 403);
  assert.equal((await api(ARTE_ANA, '/api/escala-da-arte/supervisao/trocas', { method: 'POST', body: JSON.stringify({ dia: sabado, email: ARTE_ANA }) })).status, 403);
  await semRolagemDeLado(p, `escala da arte ${nome}`);
  await secao.scrollIntoViewIfNeeded();
  await capturar(p, `99c-escala-da-arte-semana-${nome}`, false);
  // tirar a folga, e o desfazer devolve
  await celula(terca).locator('button').click();
  await p.locator('.cfg-escolher:not([inert]) button', { hasText: 'Tirar a folga' }).click();
  await celula(terca).locator('b', { hasText: 'Noite' }).waitFor();
  await caixinha(p).getByRole('button', { name: 'Desfazer' }).click();
  await celula(terca).locator('b', { hasText: 'folga' }).waitFor();

  // a próxima semana e o "voltar para hoje"
  await secao.getByRole('button', { name: 'Próxima semana' }).click();
  await linha.locator(`.cfg-arte-celula[data-dia="${maisDias(diaDaJanela(0), 7)}"]`).waitFor();
  await secao.locator('.voltar-hoje:not(.fora)').click();
  await celula(diaDaJanela(0)).waitFor();

  // a lupa do topo acha a pessoa da arte
  await lupa(p).fill('traço');
  await semVagasSaindo(p);
  assert.deepEqual(await secao.locator('.cfg-tabela-padrao [data-email]').evaluateAll((l) => l.map((x) => x.dataset.email)), [ARTE_ANA]);
  assert.deepEqual(await secao.locator('.cfg-arte-linha[data-email]').evaluateAll((l) => l.map((x) => x.dataset.email)), [ARTE_ANA]);
  await lupa(p).press('Escape');
  assert.deepEqual(erros, [], `escala da arte ${nome}: erros na página`);
  await ctx.close();

  // quem não tem a escala da arte não muda: o servidor confere
  const recusa = await api(ARTE_ANA, '/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: ARTE_ANA, turno: 'manha', dias: [1] }) });
  assert.equal(recusa.status, 403);
  assert.equal((await api(ARTE_ANA, '/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: ARTE_ANA, tipo: 'folga', de: segunda }) })).status, 403);
  // todos leem
  assert.equal((await (await api(ARTE_ANA, `/api/escala-da-arte?semana=${segunda}`)).json()).podeMudar, false);

  // no celular, só consulta
  {
    const { ctx, p, erros } = await abrir(navegador, url, { ...(({ deviceScaleFactor, ...x }) => (void deviceScaleFactor, x))(devices['iPhone 13']), colorScheme: tema }, { email: PRODUTORA_DO_DESIGN, hash: '#/configuracao/design' });
    const secao = p.locator('.cfg-secao[data-secao="escala-arte"]');
    await secao.locator('.cfg-arte-celula').first().waitFor();
    assert.equal(await secao.locator('.cfg-arte-celula button').count(), 0, 'no celular, só consulta');
    await semRolagemDeLado(p, `escala da arte no celular ${nome}`);
    await secao.scrollIntoViewIfNeeded();
    await capturar(p, `99d-escala-da-arte-celular-${nome}`, false);
    assert.deepEqual(erros, [], `escala da arte no celular ${nome}: erros na página`);
    await ctx.close();
  }
  console.log(`ok: escala da arte ${nome}: o padrão (turno pelo balão, dias, desfazer), a folga e o plantão na semana (#384: num turno de plantão e à mão), a supervisão do plantão (a marca, a ordem, o início, a troca e o feriado com o desfazer), tirar e desfazer, a semana seguinte e a volta, a lupa; o servidor recusa quem não tem a permissão; no celular, só consulta`);
}

/* ---------- o papel sem ponto (#383): a marca nos Papéis, e a escala da arte só com os dias ---------- */

const ESTAGIO = 'edu.estagio@exemplo.com';
async function semPonto(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const api = (email, caminho, init = {}) => fetch(new URL(caminho, url), { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  const nosPapeis = (corpo) => api(LIA, '/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
  const lerPapeis = async () => (await (await api(LIA, '/api/configuracao/papeis')).json()).papeis;
  // o Estagiário (o administrador cria pelo editor; aqui, pela mesma rota), com o Designer de base, batendo ponto
  if (!(await lerPapeis()).some((x) => x.id === 'estagiario')) assert.equal((await nosPapeis({ acao: 'criar', nome: 'Estagiário', permissoes: ['ver'], base: 'designer' })).status, 200);
  await nosPapeis({ acao: 'ponto', papel: 'estagiario', liga: true });
  await api(ESTAGIO, '/api/eu/tour', { method: 'POST' });
  for (const [email, papel] of [[PRODUTORA_DO_DESIGN, 'produtor'], [ESTAGIO, 'estagiario']]) await api(LIA, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel }) }).then(async (r) => assert.equal(r.status, 200, await r.text()));
  const segunda = segundaDesta();
  await api(LIA, '/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: ESTAGIO, turno: null, dias: [] }) });
  for (const s of [segunda, maisDias(segunda, 7)]) for (const x of (await (await api(LIA, `/api/escala-da-arte?semana=${s}`)).json()).excecoes) if (x.email === ESTAGIO) await api(LIA, `/api/escala-da-arte/excecoes/${x.id}`, { method: 'DELETE' });
  const noDia = async (dia) => (await api(ARTE_LEO, `/api/escala-da-arte/dia?email=${ESTAGIO}&dia=${dia}`)).json();

  // 1. o editor de Papéis: a marca "Bate ponto" embaixo das permissões, ligada em todos; o administrador desliga a do Estagiário
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1600, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
    await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
    const linha = p.locator(`${PAPEIS} tr[data-permissao="bate-ponto"]`);
    await linha.waitFor();
    assert.equal((await linha.locator('th b').textContent()).trim(), 'Bate ponto');
    const marca = (papel) => linha.locator(`td[data-papel="${papel}"] .interruptor`);
    // #394: a migração única desligou o ponto do Produtor do design
    for (const papel of ['admin', 'designer', 'estagiario']) assert.equal(await marca(papel).getAttribute('aria-checked'), 'true', `${papel} bate ponto`);
    assert.equal(await marca('produtor').getAttribute('aria-checked'), 'false', 'o Produtor do design não bate ponto (#394)');
    await marca('estagiario').click();
    await linha.locator('td[data-papel="estagiario"] .interruptor[aria-checked="false"]').waitFor();
    assert.equal((await lerPapeis()).find((x) => x.id === 'estagiario').batePonto, false);
    // a marca é do papel: o Designer, a base, segue batendo
    assert.equal(await marca('designer').getAttribute('aria-checked'), 'true');
    // a lupa acha a marca
    await lupa(p).fill('bate ponto');
    assert.deepEqual(await p.locator(`${PAPEIS} tr[data-permissao]`).evaluateAll((ts) => ts.map((t) => t.dataset.permissao)), ['bate-ponto']);
    await lupa(p).press('Escape');
    await linha.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await semRolagemDeLado(p, `bate ponto ${nome}`);
    await capturar(p, `383a-papeis-bate-ponto-${nome}`, false);
    assert.deepEqual(erros, [], `bate ponto ${nome}: erros na página`);
    await ctx.close();
  }

  // 2. a escala da arte: o Estagiário só com os dias ("sem horário" no lugar do turno; o dia, "trabalha")
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: PRODUTORA_DO_DESIGN, hash: '#/configuracao/design' });
  const secao = p.locator('.cfg-secao[data-secao="escala-arte"]');
  const est = secao.locator(`.cfg-tabela-padrao [data-email="${ESTAGIO}"]`);
  await est.waitFor();
  assert.equal((await est.locator('.c-turno').textContent()).trim(), 'sem horário');
  assert.equal(await est.locator('.c-turno button').count(), 0, 'sem o balão do turno');
  for (const dia of ['seg', 'ter', 'qua']) {
    await est.getByRole('button', { name: dia, exact: true }).click();
    await est.locator(`.cfg-dia-do-padrao[data-dica="${dia}"][aria-pressed="true"]`).waitFor();
  }
  await caixinha(p).filter({ hasText: 'seg a qua' }).waitFor();
  assert.deepEqual(await noDia(segunda), { trabalhou: true, motivo: 'padrao', turno: null, inicio: null, fim: null, minutos: 0, excecao: null });
  const linha = secao.locator(`.cfg-arte-linha[data-email="${ESTAGIO}"]`);
  const celula = (dia) => linha.locator(`.cfg-arte-celula[data-dia="${dia}"]`);
  await celula(diaDaJanela(0)).locator('b', { hasText: 'trabalha' }).waitFor();
  assert.equal(await celula(diaDaJanela(0)).getAttribute('data-estado'), 'trabalha');
  // no dia trabalhado: a folga, sem a troca de turno
  await celula(diaDaJanela(1)).locator('button').click();
  await balao(p).waitFor();
  assert.deepEqual(await balao(p).locator('button[data-valor]').evaluateAll((l) => l.map((b) => b.dataset.valor)), ['folga']);
  await p.keyboard.press('Escape');
  await balao(p).waitFor({ state: 'detached' });
  // no sábado, fora do padrão: o plantão, sem turno
  const sabado = diaDaJanela(5);
  await celula(sabado).locator('button').click();
  await balao(p).waitFor();
  assert.deepEqual(await balao(p).locator('button[data-valor]').evaluateAll((l) => l.map((b) => b.dataset.valor)), ['plantao']);
  await capturar(p, `383b-escala-sem-ponto-balao-${nome}`, false);
  await balao(p).locator('button[data-valor="plantao"]').click();
  await celula(sabado).locator('.cfg-arte-marca', { hasText: 'plantão' }).waitFor({ state: 'attached' });
  assert.deepEqual(await noDia(sabado).then((r) => [r.trabalhou, r.motivo, r.turno]), [true, 'plantao', null]);
  // a folga na quarta continua valendo
  const quarta = diaDaJanela(2);
  await celula(quarta).locator('button').click();
  await balao(p).locator('button[data-valor="folga"]').click();
  await celula(quarta).locator('b', { hasText: 'folga' }).waitFor();
  assert.deepEqual(await noDia(quarta).then((r) => [r.trabalhou, r.motivo]), [false, 'folga']);
  await semRolagemDeLado(p, `escala sem ponto ${nome}`);
  await secao.scrollIntoViewIfNeeded();
  await capturar(p, `383c-escala-sem-ponto-${nome}`, false);
  assert.deepEqual(erros, [], `escala sem ponto ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok (#383): sem ponto ${nome}: a marca "Bate ponto" nos Papéis (ligada nos de antes, desliga no Estagiário, a lupa acha); na escala, "sem horário" no lugar do turno, os dias, o dia "trabalha", a folga sem a troca e o plantão sem turno`);
}

/* ---------- #394: "Faz plantão" no papel, o plantão de quem não bate ponto e o aviso da supervisão ---------- */

async function fazPlantao(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const api = (email, caminho, init = {}) => fetch(new URL(caminho, url), { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  const nosPapeis = (corpo) => api(LIA, '/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
  const lerPapeis = async () => (await (await api(LIA, '/api/configuracao/papeis')).json()).papeis;
  const marcar = (corpo) => api(LIA, '/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify(corpo) });
  if (!(await lerPapeis()).some((x) => x.id === 'estagiario')) assert.equal((await nosPapeis({ acao: 'criar', nome: 'Estagiário', permissoes: ['ver'], base: 'designer' })).status, 200);
  await nosPapeis({ acao: 'ponto', papel: 'estagiario', liga: false });
  await nosPapeis({ acao: 'plantao', papel: 'estagiario', liga: true });
  for (const email of [PRODUTORA_DO_DESIGN, ARTE_ANA, ARTE_LEO, ESTAGIO]) await api(email, '/api/eu/tour', { method: 'POST' });
  for (const [email, papel] of [[PRODUTORA_DO_DESIGN, 'produtor'], [ARTE_ANA, 'designer'], [ARTE_LEO, 'designer'], [ESTAGIO, 'estagiario']]) await api(LIA, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel }) }).then(async (r) => assert.equal(r.status, 200, await r.text()));
  const segunda = segundaDesta();
  const [sabado, domingo] = [diaDaJanela(5), diaDaJanela(6)];
  const limpar = async () => {
    for (const s of [segunda, maisDias(segunda, 7)]) for (const x of (await (await api(LIA, `/api/escala-da-arte?semana=${s}`)).json()).excecoes) await api(LIA, `/api/escala-da-arte/excecoes/${x.id}`, { method: 'DELETE' });
    await api(LIA, '/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [], inicio: null }) });
    for (const s of [segunda, maisDias(segunda, 7)]) for (const t of (await (await api(LIA, `/api/escala-da-arte?semana=${s}`)).json()).supervisao.trocas) await api(LIA, `/api/escala-da-arte/supervisao/trocas/${t.id}`, { method: 'DELETE' });
  };
  await limpar();

  // 1. o editor de Papéis: "Faz plantão" ao lado de "Bate ponto", ligada em todos; o administrador desliga a do Estagiário
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1600, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/pessoas' });
    await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Papéis"]').click();
    const linha = p.locator(`${PAPEIS} tr[data-permissao="faz-plantao"]`);
    await linha.waitFor();
    assert.deepEqual(await p.locator(`${PAPEIS} tr[data-permissao="bate-ponto"], ${PAPEIS} tr[data-permissao="faz-plantao"]`).evaluateAll((ts) => ts.map((t) => t.dataset.permissao)), ['bate-ponto', 'faz-plantao']);
    assert.equal((await linha.locator('th b').textContent()).trim(), 'Faz plantão');
    const marca = (papel) => linha.locator(`td[data-papel="${papel}"] .interruptor`);
    for (const papel of ['admin', 'produtor', 'designer', 'estagiario']) assert.equal(await marca(papel).getAttribute('aria-checked'), 'true', `${papel} faz plantão`);
    await marca('estagiario').click();
    await linha.locator('td[data-papel="estagiario"] .interruptor[aria-checked="false"]').waitFor();
    assert.equal((await lerPapeis()).find((x) => x.id === 'estagiario').fazPlantao, false);
    await lupa(p).fill('faz plantão');
    assert.deepEqual(await p.locator(`${PAPEIS} tr[data-permissao]`).evaluateAll((ts) => ts.map((t) => t.dataset.permissao)), ['faz-plantao']);
    await lupa(p).press('Escape');
    await linha.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await semRolagemDeLado(p, `faz plantão ${nome}`);
    await capturar(p, `394a-papeis-faz-plantao-${nome}`, false);
    assert.deepEqual(erros, [], `faz plantão ${nome}: erros na página`);
    await ctx.close();
  }
  // o servidor recusa o plantão de quem não faz plantão
  const recusa = await marcar({ email: ESTAGIO, tipo: 'plantao', de: sabado });
  assert.equal(recusa.status, 400);
  assert.match((await recusa.json()).erro, /não faz plantão/);

  // 2. a escala: o plantão de quem não bate ponto (a Dora) com o horário total do dia; a supervisão de folga avisada
  for (const [email, horario] of [[ARTE_ANA, '8h às 17h'], [ARTE_LEO, '12h às 21h']]) assert.equal((await marcar({ email, tipo: 'plantao', de: sabado, horario })).status, 201);
  assert.equal((await marcar({ email: PRODUTORA_DO_DESIGN, tipo: 'plantao', de: sabado })).status, 201);
  assert.equal((await marcar({ email: PRODUTORA_DO_DESIGN, tipo: 'folga', de: domingo })).status, 201);
  // o rodízio começa no sábado do fim de semana do domingo (#574: num domingo, esse sábado fica antes dos sete dias)
  assert.equal((await api(LIA, '/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [PRODUTORA_DO_DESIGN, ARTE_ANA], inicio: maisDias(domingo, -1) }) })).status, 200);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: PRODUTORA_DO_DESIGN, hash: '#/configuracao/design' });
  const secao = p.locator('.cfg-secao[data-secao="escala-arte"]');
  const celula = (email, dia) => secao.locator(`.cfg-arte-linha[data-email="${email}"] .cfg-arte-celula[data-dia="${dia}"]`);
  await celula(PRODUTORA_DO_DESIGN, sabado).locator('small', { hasText: '8h–21h' }).waitFor();
  assert.equal((await celula(PRODUTORA_DO_DESIGN, sabado).locator('b').textContent()).trim(), 'trabalha');
  // supervisionar no domingo de folga conta como dia trabalhado
  await celula(PRODUTORA_DO_DESIGN, domingo).locator('.cfg-arte-marca', { hasText: 'supervisão' }).waitFor({ state: 'attached' });
  const supervisao = secao.locator('.cfg-arte-linha[data-supervisao]');
  const naSupervisao = (dia) => supervisao.locator(`.cfg-arte-celula[data-dia="${dia}"]`);
  await naSupervisao(domingo).locator('small', { hasText: 'de folga' }).waitFor();
  assert.equal(await naSupervisao(domingo).getAttribute('data-estado'), 'ausente');
  assert.equal(await naSupervisao(sabado).locator('small').count(), 0, 'no sábado, a Dora está no plantão: sem aviso');
  // o Estagiário, que não faz plantão: o sábado não oferece o plantão
  await celula(ESTAGIO, sabado).locator('button').click();
  await balao(p).waitFor();
  assert.deepEqual(await balao(p).locator('button[data-valor]').evaluateAll((l) => l.map((b) => b.dataset.valor)), []);
  assert.equal(await balao(p).getByLabel('O horário do plantão, à mão').count(), 0);
  await p.keyboard.press('Escape');
  await balao(p).waitFor({ state: 'detached' });
  await semRolagemDeLado(p, `escala do plantão ${nome}`);
  await secao.locator('.cfg-arte-linha[data-supervisao]').scrollIntoViewIfNeeded();
  await capturar(p, `394b-escala-plantao-e-supervisao-${nome}`, false);
  assert.deepEqual(erros, [], `escala do plantão ${nome}: erros na página`);
  await ctx.close();
  await limpar();
  await nosPapeis({ acao: 'plantao', papel: 'estagiario', liga: true });
  console.log(`ok (#394): faz plantão ${nome}: a marca nos Papéis (ligada em todos, desliga no Estagiário, a lupa acha), o servidor recusa o plantão; na escala, o plantão sem ponto com o horário total do dia, a supervisão de folga avisada e contada como dia trabalhado, e o balão sem o plantão`);
}

/* ---------- o Andamento, o painel da meta (#242) ---------- */
const ANDAMENTO = (secao) => `.cfg-secao[data-secao="${secao}"]`;
const numeros = async (l) => (await l.evaluateAll((xs) => xs.map((x) => Number(x.dataset.numero))));

async function andamento(navegador, url, github, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  github.estado.fora = false;
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/sistema' });
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // no Sistema, a seção curta do Andamento; "Abrir" leva ao painel, dentro da Configuração, com o topo padrão
  const curta = p.locator(ANDAMENTO('andamento'));
  await curta.locator('.cfg-nota').waitFor();
  assert.match(await curta.locator('.cfg-estado').textContent(), /4 esperando você/);
  assert.match(await curta.locator('.cfg-nota').textContent(), /etapa 1, Espelho: 1 de 3 critérios feitos · 2 em andamento · lido do GitHub/);
  await capturar(p, `95-andamento-no-sistema-${nome}`);
  await curta.locator('.cfg-abrir').click();
  await p.locator('.cfg-cabeca h1', { hasText: 'Andamento' }).waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/andamento');
  assert.equal(await p.locator('.barra-topo').count(), 1, 'o topo padrão do app');
  assert.equal(await p.locator('.cad-topo, .voltar-cad').count(), 0, 'sem o "‹ Fila" e o logo no centro');
  assert.equal(await p.locator('.cfg-pag[data-pagina="sistema"][aria-current="page"]').count(), 1, 'a coluna marca o Sistema');
  // #411: o painel lê o GitHub de novo ao abrir ("lendo o GitHub…"); com a máquina carregada, a leitura ainda não tinha
  // voltado na hora da conferência
  await p.waitForFunction(() => !/lendo/.test(document.querySelector('.cfg-resumo')?.textContent ?? 'lendo'));
  assert.match(await p.locator('.cfg-resumo').textContent(), /^4 esperando você · etapa 1, Espelho: 1 de 3 critérios feitos · 2 em andamento$/);
  // o servidor guarda a leitura alguns minutos: numa rodada longa, a da página pode ter minutos. Para não depender do
  // tempo da rodada, lê de novo antes de conferir o "agora há pouco"
  await p.locator('.and-ler').click();
  await p.locator('.and-lido', { hasText: 'agora há pouco' }).waitFor();
  assert.match(await p.locator('.and-lido').textContent(), /Lido do GitHub agora há pouco/);

  // 1. a meta: as seis etapas, a 1 atual (pronta sai dos critérios, não dos tickets)
  const etapas = p.locator('.and-etapa');
  assert.equal(await etapas.count(), 6);
  assert.deepEqual(await etapas.evaluateAll((xs) => xs.map((x) => x.dataset.sit)), ['atual', 'futura', 'futura', 'futura', 'futura', 'futura']);
  assert.equal(await p.locator('.and-etapa[aria-current="step"] strong').textContent(), 'Espelho');
  assert.equal((await etapas.first().locator('.and-selo').textContent()).trim(), '1 de 3 critérios');
  // #267: as etapas em lista vertical também no computador (uma por linha, o resumo sem quebrar em colunas de 10 px)
  const tops = await etapas.evaluateAll((xs) => xs.map((x) => Math.round(x.getBoundingClientRect().top)));
  assert.ok(tops.every((t, i) => i === 0 || t > tops[i - 1]), `as etapas uma embaixo da outra (${tops.join(', ')})`);
  // 2. os critérios de saída da etapa 1, com a bolinha e os tickets que apoiam cada um
  const criterios = p.locator(`${ANDAMENTO('criterios')} .and-criterio`);
  assert.equal(await criterios.count(), 3);
  assert.deepEqual(await textos(p.locator(`${ANDAMENTO('criterios')} .and-criterio-sit`)), ['feito', 'falta', 'falta']);
  assert.deepEqual(await criterios.evaluateAll((xs) => xs.map((x) => x.querySelector('.bolinha-estado').dataset.estado)), ['ok', 'falta', 'falta']);
  assert.match(await criterios.nth(1).locator('.and-criterio-texto').textContent(), /^Celeiro: a cesta chega ao celeiro/);
  assert.deepEqual(await numeros(criterios.nth(1).locator('.and-ticket')), [303, 302, 305]);
  assert.equal(await p.locator(`${ANDAMENTO('criterios')} .cfg-abrir`).getAttribute('href'), 'https://github.com/exemplo/pomar/issues/243');
  // 3. esperando você, com a etiqueta
  assert.deepEqual(await numeros(p.locator(`${ANDAMENTO('esperando')} .and-ticket`)), [243, 306, 307, 311]);
  assert.deepEqual(await textos(p.locator(`${ANDAMENTO('esperando')} .and-etiqueta`)), ['pronto para você', 'precisa de informação', 'precisa de triagem', 'pronto para você']);
  // 4. em andamento e próximos: os em-andamento primeiro; os sem etapa à parte
  const emAndamento = p.locator(`${ANDAMENTO('em-andamento')} > .cfg-secao-corpo > .and-tickets .and-ticket`);
  assert.deepEqual(await numeros(emAndamento), [301, 303, 302, 311]);
  assert.deepEqual(await emAndamento.evaluateAll((xs) => xs.map((x) => x.querySelector('.bolinha-estado').dataset.estado)), ['produzindo', 'produzindo', 'entrada', 'entrada']);
  await p.locator('.and-sem-etapa summary').click();
  assert.deepEqual(await numeros(p.locator('.and-sem-etapa .and-ticket')), [307, 308]);
  // 5. fechados na semana: o mais novo primeiro; o antigo e o PR não entram
  assert.deepEqual(await numeros(p.locator(`${ANDAMENTO('fechados')} .and-ticket`)), [309, 304]);
  assert.equal(await p.locator('.and-ticket[data-numero="310"]').count(), 0);
  // cada ticket abre a issue no GitHub, numa aba nova
  const link = p.locator(`${ANDAMENTO('esperando')} .and-ticket[data-numero="306"] a`);
  assert.equal(await link.getAttribute('href'), 'https://github.com/exemplo/pomar/issues/306');
  assert.equal(await link.getAttribute('target'), '_blank');
  // nada de unha nas linhas e nos critérios
  for (const sel of ['.and-ticket', '.and-criterio', '.and-secao']) {
    const unha = await p.locator(sel).first().evaluate((x) => {
      const c = getComputedStyle(x);
      return parseFloat(c.borderLeftWidth) > 1 || /inset/.test(c.boxShadow);
    });
    assert.equal(unha, false, `${sel} sem unha`);
  }
  await semRolagemDeLado(p, `andamento ${nome}`);
  await capturar(p, `96-andamento-${nome}`);

  // a lupa do topo busca nos tickets e nos critérios
  // #261, as vagas: o ticket que sai com a busca fecha o espaço aos poucos, e o de baixo não pula (no claro)
  if (tema !== 'dark') {
    await p.evaluate(() => {
      const lista = document.querySelector('.cfg-secao[data-secao="em-andamento"] > .cfg-secao-corpo > .and-tickets');
      const ts = [...lista.querySelectorAll('.and-ticket')];
      const fica = ts.find((t) => t.dataset.numero === '303');
      ts.find((t) => t !== fica && !['303', '302'].includes(t.dataset.numero) && t.compareDocumentPosition(fica) & Node.DOCUMENT_POSITION_FOLLOWING)?.setAttribute('data-medir', 'sai');
      fica.setAttribute('data-medir', 'fica');
    });
    const medida = await movimentoDaVaga(p, {
      item: '.and-ticket[data-medir="sai"]',
      vizinho: '.and-ticket[data-medir="fica"]',
      acao: () => lupa(p).fill('celeiro'),
      filmar: process.env.GRAVACOES ? join(process.env.GRAVACOES, 'andamento-busca') : '',
    });
    assert.deepEqual(vagaSemSalto(medida), [], '#261, a busca no Andamento');
  } else await lupa(p).fill('celeiro');
  // as linhas que saem fecham a vaga (#261): lê depois que saem
  const semVagaFechando = () => p.waitForFunction(() => !document.querySelector('.andamento .saindo'));
  await p.waitForTimeout(100);
  await semVagaFechando();
  assert.deepEqual(await numeros(p.locator(`${ANDAMENTO('em-andamento')} > .cfg-secao-corpo > .and-tickets .and-ticket`)), [303, 302]);
  // #267: o "nenhum ticket" da lista que a busca esvaziou entra pela vaga dela (as Vagas), como os tickets, e não de estalo
  const vazios = await p.locator('.andamento .and-tickets').evaluateAll((ls) => ls.filter((l) => /Nenhum ticket com/.test(l.textContent)).map((l) => !!l.querySelector('.vaga-y') && [...l.querySelectorAll('.vaga-y')].some((v) => /Nenhum ticket com/.test(v.textContent))));
  assert.ok(vazios.length > 0 && vazios.every(Boolean), `o vazio da busca entra pela vaga (${JSON.stringify(vazios)})`);
  assert.equal(await criterios.count(), 2, 'o critério do celeiro e o da balança (pelo trinco)');
  await capturar(p, `97-andamento-busca-${nome}`);
  await lupa(p).press('Escape');
  await p.waitForTimeout(100);
  await semVagaFechando();
  assert.equal(await criterios.count(), 3);

  // marcados todos os critérios no GitHub, "Ler de novo" vai ao GitHub e a etapa 1 fica pronta: a atual vira a 2
  const daEtapa = github.dados.issues.get(243);
  const corpo = daEtapa.body;
  daEtapa.body = corpo.replace(/- \[ \]/g, '- [x]');
  const antes = github.estado.pedidos.length;
  await p.locator('.and-ler').click();
  await p.locator('.and-etapa[data-sit="pronta"]').waitFor();
  assert.ok(github.estado.pedidos.length > antes, 'ler de novo foi ao GitHub');
  assert.deepEqual(await etapas.evaluateAll((xs) => xs.map((x) => x.dataset.sit)), ['pronta', 'atual', 'futura', 'futura', 'futura', 'futura']);
  assert.match(await p.locator(`${ANDAMENTO('criterios')} h2`).textContent(), /etapa 2/);
  assert.match(await p.locator(`${ANDAMENTO('criterios')} .vazio-a-mao`).textContent(), /ainda não tem a issue dos critérios de saída/);
  await capturar(p, `98-andamento-etapa-pronta-${nome}`);
  daEtapa.body = corpo;

  // com o GitHub fora: o aviso e a última leitura
  github.estado.fora = true;
  await p.locator('.and-ler').click();
  await p.locator('.and-aviso.fora').waitFor();
  assert.match(await p.locator('.and-aviso.fora').textContent(), /O GitHub não responde desde .+503/);
  assert.equal(await etapas.count(), 6);
  github.estado.fora = false;
  await p.locator('.and-ler').click();
  await p.locator('.and-aviso.fora').waitFor({ state: 'detached' });

  // o endereço antigo (#/andamento) abre o mesmo painel, no Sistema
  await p.goto(`${url}#/andamento`);
  await p.locator('.cfg-cabeca h1', { hasText: 'Andamento' }).waitFor();
  assert.equal(await p.locator('.cfg-pag[data-pagina="sistema"][aria-current="page"]').count(), 1);
  // pela coluna, volta ao Sistema
  await p.locator('.cfg-pag[data-pagina="sistema"]').click();
  await p.locator('.cfg-cabeca h1', { hasText: 'Sistema' }).waitFor();
  assert.deepEqual(erros, [], `andamento ${nome}: erros na página`);
  await ctx.close();

  // no celular: o "‹ Configuração", a trilha em pé, sem rolar para o lado
  {
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
    void deviceScaleFactor;
    const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/andamento' });
    await p.locator(`${ANDAMENTO('fechados')} .and-ticket`).first().waitFor();
    assert.equal(await fundoEscuro(p), tema === 'dark');
    await p.locator('.cfg-voltar').waitFor();
    const [a, b] = await p.locator('.and-etapa').evaluateAll((xs) => xs.slice(0, 2).map((x) => x.getBoundingClientRect().top));
    assert.ok(b > a, 'a trilha em pé');
    await semRolagemDeLado(p, `andamento no celular ${nome}`);
    await capturar(p, `99-andamento-celular-${nome}`);
    assert.deepEqual(erros, [], `andamento no celular ${nome}: erros na página`);
    await ctx.close();
  }

  // quem não é administrador não abre o Andamento, e o GitHub nem é lido
  if (tema === 'light') {
    const antes = github.estado.pedidos.length;
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, { email: OUTRA, hash: '#/configuracao/andamento' });
    await p.locator('.aviso', { hasText: /só do admin/ }).waitFor();
    assert.notEqual(new URL(p.url()).hash, '#/configuracao/andamento');
    assert.equal(github.estado.pedidos.length, antes, 'quem não é administrador não leva ao GitHub');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log(`ok: andamento ${nome}: no Sistema (seção curta e "Abrir"), o topo padrão, as seis etapas com a atual, os critérios com os tickets, esperando você, em andamento e próximos (e sem etapa), fechados na semana, a lupa, "Ler de novo" com a etapa pronta pelos critérios, o GitHub fora, o endereço antigo; no celular, só consulta; quem não é admin não abre`);
}

/* ---------- os endereços do Teams (#388) ---------- */

/** O Teams falso: guarda o que chegou e responde 202, ou o status pedido. Nada vai ao Teams de verdade. */
function teamsFalso() {
  const estado = { pedidos: [], status: 202 };
  const buscar = async (u, init = {}) => {
    estado.pedidos.push({ url: String(u), corpo: JSON.parse(String(init.body)) });
    return { ok: estado.status < 300, status: estado.status, text: async () => '' };
  };
  return { estado, buscar };
}
const PRODUTORA_DA_PAUTA_TEAMS = 'paula.pauta@exemplo.com';
const DESIGNER_DOS_FILMES_TEAMS = 'fabio.filmes@exemplo.com';
const ENDERECO_DOS_FILMES = 'https://teams.falso.exemplo/fluxo/filmes?sig=ASSINATURAXFILMES';
const ENDERECO_DA_PAUTA = 'https://teams.falso.exemplo/fluxo/pauta?sig=ASSINATURAXPAUTA';
const ENDERECO_DO_PLANTAO = 'https://teams.falso.exemplo/fluxo/plantao?sig=ASSINATURAXPLANTAO';

/** A página Teams (#388), claro e escuro: o administrador cola o endereço da pauta (mascarado no campo e depois de
    salvo), manda o teste ao Teams falso (chegou; e o Teams que recusa), tira; quem monta a pauta muda só o da pauta;
    nenhum endereço na tela nem nas respostas; no celular, só consulta. */
async function teamsNaConfiguracao(navegador, url, teams, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const api = (email, caminho, init = {}) => fetch(new URL(caminho, url), { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  // começa vazio
  for (const cartao of ['pauta', 'filmes', 'plantao']) await api(LIA, '/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao, endereco: '' }) });
  const respostas = [];
  const vigiar = (p) => p.on('response', async (r) => r.url().includes('/api/configuracao/teams') && respostas.push(await r.text().catch(() => '')));
  const linha = (p, cartao) => p.locator(`.cfg-teams-w[data-cartao="${cartao}"]`);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { hash: '#/configuracao/teams' });
    vigiar(p);
    await p.locator('.cfg-secao[data-secao="teams-webhooks"]').waitFor();
    assert.equal(await fundoEscuro(p), tema === 'dark');
    assert.deepEqual(await textos(p.locator('.cfg-teams-w-t strong')), ['Cartão da pauta', 'Cartão dos filmes', 'Cartão do plantão']);
    assert.equal(await p.locator('.cfg-teams-w[data-salvo="nao"]').count(), 3);
    await capturar(p, `95-teams-vazio-${nome}`);
    // colar o endereço da pauta: o campo é mascarado
    await linha(p, 'pauta').locator('.botao', { hasText: 'Colar o endereço' }).click();
    const campo = linha(p, 'pauta').locator('input');
    assert.equal(await campo.getAttribute('type'), 'password');
    await campo.fill('http://nao.serve');
    await linha(p, 'pauta').locator('.botao.primario').click();
    await linha(p, 'pauta').locator('.cfg-falha', { hasText: 'https://' }).waitFor();
    await campo.fill(ENDERECO_DA_PAUTA);
    await capturar(p, `95-teams-colando-${nome}`);
    await linha(p, 'pauta').locator('.botao.primario').click();
    await p.locator('.aviso', { hasText: 'Endereço do cartão da pauta salvo.' }).waitFor();
    await p.locator('.cfg-teams-w[data-cartao="pauta"][data-salvo="sim"]').waitFor();
    assert.equal((await linha(p, 'pauta').locator('.cfg-teams-w-endereco').textContent()).trim(), '•••••••••••••');
    await linha(p, 'pauta').locator('.cfg-teams-w-quem', { hasText: 'salvo por' }).waitFor();
    // o teste chega ao Teams falso
    const antes = teams.estado.pedidos.length;
    await linha(p, 'pauta').locator('.botao', { hasText: 'Enviar um teste' }).click();
    await linha(p, 'pauta').locator('.cfg-teams-w-teste', { hasText: 'O Teams recebeu o cartão de prova' }).waitFor();
    assert.equal(teams.estado.pedidos.length, antes + 1);
    assert.equal(teams.estado.pedidos.at(-1).url, ENDERECO_DA_PAUTA);
    assert.match(JSON.parse(teams.estado.pedidos.at(-1).corpo.card).body[0].text, /TESTE DO PROMEIRO · CARTÃO DA PAUTA/);
    await capturar(p, `96-teams-teste-ok-${nome}`);
    // o Teams que recusa
    teams.estado.status = 500;
    await linha(p, 'pauta').locator('.botao', { hasText: 'Enviar um teste' }).click();
    await linha(p, 'pauta').locator('.cfg-teams-w-teste.falta', { hasText: 'o Teams respondeu 500' }).waitFor();
    teams.estado.status = 202;
    await capturar(p, `96-teams-teste-falhou-${nome}`);
    // o plantão, colado e tirado
    await linha(p, 'plantao').locator('.botao', { hasText: 'Colar o endereço' }).click();
    await linha(p, 'plantao').locator('input').fill(ENDERECO_DO_PLANTAO);
    await linha(p, 'plantao').locator('.botao.primario').click();
    await p.locator('.cfg-teams-w[data-cartao="plantao"][data-salvo="sim"]').waitFor();
    // #389: a hora do card do plantão (na véspera, 14h de fábrica), mudada ali mesmo
    const hora = linha(p, 'plantao').getByLabel('A hora do card do plantão, na véspera');
    assert.equal(await hora.inputValue(), '14:00');
    assert.equal(await linha(p, 'plantao').locator('.cfg-teams-w-hora button').count(), 0, 'sem mudar, sem o Salvar');
    await hora.fill('15:30');
    await linha(p, 'plantao').locator('.cfg-teams-w-hora button', { hasText: 'Salvar' }).click();
    await p.locator('.aviso', { hasText: 'O card do plantão sai na véspera, às 15h30.' }).waitFor();
    await linha(p, 'plantao').locator('.cfg-teams-w-hora button').waitFor({ state: 'detached' });
    assert.equal((await (await api(LIA, '/api/configuracao/teams')).json()).cartoes.find((c) => c.cartao === 'plantao').hora, '15:30');
    await capturar(p, `389-teams-plantao-hora-${nome}`);
    await api(LIA, '/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', hora: '14:00' }) });
    await linha(p, 'plantao').locator('.botao-texto', { hasText: 'Tirar' }).click();
    await p.locator('.cfg-teams-w[data-cartao="plantao"][data-salvo="nao"]').waitFor();
    const html = await p.content();
    assert.ok(!html.includes('teams.falso.exemplo'), 'o endereço não fica na página');
    await semRolagemDeLado(p, `teams ${nome}`);
    assert.deepEqual(await rolagemNosCantos(p), [], `teams ${nome}: a barra fora dos cantos`);
    // a Edição avisa sem o endereço do cartão da pauta só quando ele falta: agora não
    await p.locator('.cfg-pag[data-pagina="edicao"]').click();
    await p.locator('.cfg-secao[data-secao="teams"]').waitFor();
    assert.equal(await p.locator('.cfg-secao[data-secao="teams"] .cfg-teams-estado.falta', { hasText: 'Falta o endereço' }).count(), 0);
    await p.locator('.cfg-pag[data-pagina="teams"]').click();
    await p.locator('.cfg-secao[data-secao="teams-webhooks"]').waitFor();
    await capturar(p, `97-teams-salvo-${nome}`);
    assert.deepEqual(erros, [], `teams ${nome}: erros na página`);
    await ctx.close();
  }
  // quem monta a pauta: muda só o cartão da pauta; os outros, só olha
  await api(LIA, '/api/configuracao/papeis', { method: 'POST', body: JSON.stringify({ acao: 'criar', nome: 'Só a pauta (Teams)', permissoes: ['ver', 'pauta'] }) });
  const papel = (await (await api(LIA, '/api/configuracao/papeis')).json()).papeis.find((x) => x.nome === 'Só a pauta (Teams)').id;
  await api(LIA, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'adicionar', email: PRODUTORA_DA_PAUTA_TEAMS, nome: 'Paula Pauta', papel }) });
  await api(PRODUTORA_DA_PAUTA_TEAMS, '/api/eu/tour', { method: 'POST' });
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: PRODUTORA_DA_PAUTA_TEAMS, hash: '#/configuracao/teams' });
    vigiar(p);
    await p.locator('.cfg-secao[data-secao="teams-webhooks"]').waitFor();
    assert.equal(await linha(p, 'pauta').locator('.cfg-teams-w-acoes .botao', { hasText: 'Enviar um teste' }).count(), 1);
    for (const outro of ['filmes', 'plantao']) assert.equal(await linha(p, outro).locator('button').count(), 0, `${outro}: só olha`);
    await capturar(p, `98-teams-pauta-${nome}`);
    assert.deepEqual(erros, [], `teams da pauta ${nome}: erros na página`);
    await ctx.close();
  }
  // #396: o designer (a permissão "filmes" vem na base): vê o Teams e muda só o cartão dos filmes, como uma pasta de
  // projeto; cola, o teste chega ao Teams falso, e tira
  await api(LIA, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'adicionar', email: DESIGNER_DOS_FILMES_TEAMS, nome: 'Fábio Filmes', papel: 'designer' }) });
  await api(DESIGNER_DOS_FILMES_TEAMS, '/api/eu/tour', { method: 'POST' });
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, { email: DESIGNER_DOS_FILMES_TEAMS, hash: '#/configuracao/teams' });
    vigiar(p);
    await p.locator('.cfg-secao[data-secao="teams-webhooks"]').waitFor();
    for (const outro of ['pauta', 'plantao']) assert.equal(await linha(p, outro).locator('button').count(), 0, `designer, ${outro}: só olha`);
    await linha(p, 'filmes').locator('.botao', { hasText: 'Colar o endereço' }).click();
    await linha(p, 'filmes').locator('input').fill(ENDERECO_DOS_FILMES);
    await linha(p, 'filmes').locator('.botao.primario').click();
    await p.locator('.cfg-teams-w[data-cartao="filmes"][data-salvo="sim"]').waitFor();
    await linha(p, 'filmes').locator('.cfg-teams-w-quem', { hasText: 'salvo por' }).waitFor();
    const antes = teams.estado.pedidos.length;
    await linha(p, 'filmes').locator('.botao', { hasText: 'Enviar um teste' }).click();
    await linha(p, 'filmes').locator('.cfg-teams-w-teste', { hasText: 'O Teams recebeu o cartão de prova' }).waitFor();
    assert.equal(teams.estado.pedidos.length, antes + 1);
    assert.equal(teams.estado.pedidos.at(-1).url, ENDERECO_DOS_FILMES);
    assert.match(JSON.parse(teams.estado.pedidos.at(-1).corpo.card).body[0].text, /TESTE DO PROMEIRO · CARTÃO DOS FILMES/);
    await capturar(p, `396-teams-filmes-designer-${nome}`);
    await linha(p, 'filmes').locator('.botao-texto', { hasText: 'Tirar' }).click();
    await p.locator('.cfg-teams-w[data-cartao="filmes"][data-salvo="nao"]').waitFor();
    assert.ok(!(await p.content()).includes('teams.falso.exemplo'), 'o endereço dos filmes não fica na página');
    await semRolagemDeLado(p, `teams do designer ${nome}`);
    assert.deepEqual(erros, [], `teams do designer ${nome}: erros na página`);
    await ctx.close();
  }
  // no celular: só consulta, sem rolar para o lado
  {
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
    void deviceScaleFactor;
    const { ctx, p, erros } = await abrir(navegador, url, { ...iphone, colorScheme: tema }, { hash: '#/configuracao/teams' });
    vigiar(p);
    await p.locator('.cfg-secao[data-secao="teams-webhooks"]').waitFor();
    await p.locator('.cfg-voltar').waitFor();
    assert.equal(await p.locator('.cfg-teams-w button').count(), 0);
    await semRolagemDeLado(p, `teams no celular ${nome}`);
    await capturar(p, `98-teams-celular-${nome}`);
    assert.deepEqual(erros, [], `teams no celular ${nome}: erros na página`);
    await ctx.close();
  }
  for (const r of respostas) assert.ok(!r.includes('teams.falso.exemplo') && !r.includes('ASSINATURAX'), `nenhum endereço na resposta: ${r.slice(0, 200)}`);
  console.log(`ok: teams ${nome}: os três cartões, colar mascarado (o http:// recusado), salvo mascarado com quem salvou, o teste no Teams falso (chegou e recusado), tirar, quem monta a pauta muda só o da pauta, o designer (filmes, #396) muda só o dos filmes, nenhum endereço na tela nem nas respostas; no celular, só consulta`);
}

/**
 * A auditoria de UI (#634), sozinha e antes dos cenários: o estado com falta é uma linha como as outras (a grade de
 * `falta.css` não pega nele), um `h1` por tela, o título no lugar dele e os botões de ordem das Pessoas com 44 px no toque.
 */
async function auditoriaDeUi(navegador, url) {
  for (const celular of [false, true]) {
    const onde = celular ? 'celular' : 'computador';
    const { ctx, p, erros } = await abrir(navegador, url, celular ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }, { hash: '#/configuracao/pessoas' });
    try {
      await p.locator('.cfg-ordem').first().waitFor();
      assert.deepEqual(await p.locator('h1').evaluateAll((hs) => hs.map((h) => [h.textContent, getComputedStyle(h).fontSize])), [['Pessoas e papéis', celular ? '34px' : '42px']], `${onde}: um h1 só, o da página`);
      const linha = await p.locator('.cfg-resumo').evaluate((e) => {
        e.classList.add('falta');
        const texto = e.querySelector('b') ?? e;
        const alcance = document.createRange();
        alcance.selectNodeContents(texto);
        return { display: getComputedStyle(e).display, recuo: Math.round(alcance.getClientRects()[0].left - e.getBoundingClientRect().left) };
      });
      assert.ok(linha.display !== 'grid' && linha.recuo < 24, `${onde}: a linha de estado com falta não se desmonta (${JSON.stringify(linha)})`);
      // o "Configuração" da coluna na linha de base do título da página (#634)
      if (!celular) {
        const [coluna, pagina] = await p.locator('p.cfg-coluna-titulo, .cfg-cabeca h1').evaluateAll((es) => es.map((el) => {
          const marca = el.appendChild(document.createElement('span'));
          marca.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
          const y = marca.getBoundingClientRect().bottom;
          marca.remove();
          return Math.round(y);
        }));
        assert.ok(Math.abs(coluna - pagina) <= 1, `${onde}: as linhas de base (${coluna} e ${pagina})`);
      }
      for (const b of await p.locator('.cfg-ordem:visible').all()) {
        const area = await areaDeToque(b);
        assert.ok(area.h >= (celular ? 44 : 24) - 1, `${onde}: o botão de ordem com ${area.h} px`);
      }
      assert.deepEqual(erros, []);
    } finally {
      await ctx.close();
    }
  }
}

/** As larguras em que a coluna da Configuração estreita o cartão, e um e-mail no lugar do nome: num servidor só dele. */
async function semanaEstreita(navegador) {
  const s = await subir({ env: { CADASTRO_ADMINS: LIA } });
  const EMAIL = 'maximilianofrancisco.albuquerque@exemplo.com';
  await s.app.mudarConfiguracao({ PRACAS: null });
  const chamar = async (caminho, metodo, corpo) => {
    const r = await fetch(new URL(caminho, s.url), { method: metodo, headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    assert.ok(r.ok, `${caminho}: ${r.status} ${await r.text()}`);
  };
  const pessoas = [['ana@exemplo.com', 'Ana Beatriz Souza'], ['leo@exemplo.com', 'Leonardo Prado'], [EMAIL, '']];
  for (const [email, nome] of pessoas) {
    await chamar('/api/configuracao/pessoas', 'POST', { acao: 'adicionar', email, nome, papel: 'designer', pracas: null });
    await chamar('/api/escala-da-arte/padrao', 'PUT', { email, turno: 'manha', dias: [1, 2, 3, 4, 5] });
  }
  const hoje = new Date();
  const segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - ((hoje.getDay() + 6) % 7), 12).toISOString().slice(0, 10);
  await chamar('/api/escala-da-arte/supervisao', 'PUT', { ordem: ['leo@exemplo.com'], inicio: segunda });
  const sabado = new Date(Date.parse(`${segunda}T12:00:00Z`) + 5 * 864e5).toISOString().slice(0, 10);
  await chamar('/api/escala-da-arte/excecoes', 'POST', { email: 'ana@exemplo.com', tipo: 'plantao', de: sabado, horario: '11h às 20h' });
  await chamar('/api/padeiro/cadastro', 'POST', { usuario: 'maximilianofrancisco.albuquerque.figueiredo', computador: 'MAC-ARTE-07', sistema: 'macOS 15.1', sigla: 'MF' });
  const em = async (largura, pagina, pronto, medir) => {
    const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: largura, height: 900 }, reducedMotion: 'reduce' }, { hash: `#/configuracao/${pagina}` });
    await p.locator(pronto).first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(600);
    await medir(p);
    await capturar(p, `estreita-${pagina}-${largura}`);
    assert.deepEqual(erros, [], `${pagina} a ${largura} px: erros na página`);
    await ctx.close();
  };
  const falhas = [];
  const conferir = (ok, texto) => ok || falhas.push(texto);
  for (const largura of [360, 390, 601, 640, 720, 767, 820])
    await em(largura, 'design', '.cfg-escala-arte .cfg-arte-linha[data-supervisao]', async (p) => {
      const secao = p.locator('.cfg-escala-arte');
      const medida = () => secao.evaluate((s) => {
        const semana = s.querySelector('.cfg-arte-semana');
        const grade = semana.querySelector('.cfg-arte-grade');
        const r = (q) => semana.querySelector(q).getBoundingClientRect();
        const g = grade.getBoundingClientRect();
        const coluna = parseFloat(getComputedStyle(grade.querySelector('.cfg-arte-linha')).gridTemplateColumns);
        const inteiros = [...grade.querySelectorAll('[role="columnheader"][data-dia]')].filter((d) => d.getBoundingClientRect().left >= g.left + coluna - 1 && d.getBoundingClientRect().right <= g.left + grade.clientWidth + 1).length;
        const partidas = [];
        const textos = document.createTreeWalker(grade, NodeFilter.SHOW_TEXT);
        for (let t = textos.nextNode(); t; t = textos.nextNode())
          for (const m of t.textContent.matchAll(/\S+/g)) {
            if (/@|\.com/.test(m[0])) continue;
            const a = document.createRange();
            a.setStart(t, m.index);
            a.setEnd(t, m.index + m[0].length);
            if (new Set([...a.getClientRects()].map((x) => Math.round(x.top))).size > 1) partidas.push(m[0]);
          }
        const voltar = semana.querySelector('.voltar-hoje:not(.fora)')?.getBoundingClientRect();
        const titulo = r('.cfg-arte-nav h2');
        return { topo: Math.round(g.top - semana.getBoundingClientRect().top), coluna: Math.round(coluna), inteiros, partidas: [...new Set(partidas)], voltar: voltar && { linha: Math.abs(voltar.top + voltar.height / 2 - titulo.top - titulo.height / 2), passa: Math.round(voltar.right - semana.getBoundingClientRect().right) } };
      });
      const antes = await medida();
      conferir(antes.coluna <= 170, `${largura} px: a coluna das pessoas com ${antes.coluna} px`);
      if (largura === 601) conferir(antes.inteiros >= 3, `601 px: ${antes.inteiros} dias inteiros à vista`);
      await secao.getByRole('button', { name: 'Próxima semana' }).click();
      await secao.locator('.voltar-hoje:not(.fora)').waitFor();
      await p.waitForTimeout(700);
      const depois = await medida();
      if (largura < 768) {
        conferir(depois.topo === antes.topo, `${largura} px: o "voltar para hoje" empurrou a grade (${antes.topo} → ${depois.topo})`);
        conferir(depois.voltar.linha <= 10 && depois.voltar.passa <= 1, `${largura} px: "voltar para hoje" fora da linha do título ${JSON.stringify(depois.voltar)}`);
      }
      conferir(!depois.partidas.length, `${largura} px: palavra partida na grade: ${depois.partidas}`);
      const porCima = await secao.locator('.cfg-arte-quem-nome').evaluateAll((ns) => ns.filter((n) => {
        const r = document.createRange();
        r.selectNodeContents(n);
        return [...r.getClientRects()].some((x) => x.right > n.closest('.cfg-arte-quem').getBoundingClientRect().right + 0.5);
      }).map((n) => n.textContent.slice(0, 20)));
      conferir(!porCima.length, `${largura} px: nome por cima dos dias: ${porCima}`);
      await secao.locator('.voltar-hoje:not(.fora)').click();
      const plantao = secao.locator(`.cfg-arte-linha[data-email="ana@exemplo.com"] [data-dia="${sabado}"]`);
      await plantao.locator('b').first().waitFor();
      await p.waitForTimeout(700);
      // o vão, o "trabalha" inteiro com folga e a hora que atravessa a meia-noite
      const m = await secao.evaluate((s) => {
        const celula = s.querySelector('.cfg-arte-linha[data-email] .cfg-arte-celula');
        const b = celula.querySelector('b') ?? celula.querySelector('.cfg-arte-conteudo');
        const medir = (no, texto) => {
          const antes = no.textContent;
          no.textContent = texto;
          const r = document.createRange();
          r.selectNodeContents(no);
          const linhas = [...r.getClientRects()].filter((x) => x.width);
          const c = celula.getBoundingClientRect();
          const out = { linhas: new Set(linhas.map((x) => Math.round(x.top))).size, folga: Math.min(...linhas.map((x) => Math.min(x.left - c.left, c.right - x.right))), meios: linhas.map((x) => x.left + x.width / 2) };
          no.textContent = antes;
          return out;
        };
        const pequeno = s.querySelector('.cfg-arte-linha[data-email] .cfg-arte-celula small');
        return { larguras: [s.querySelector('.cfg-arte-grade').clientWidth, getComputedStyle(celula.parentElement).gridTemplateColumns, b.className, getComputedStyle(b).fontSize, innerWidth - document.documentElement.clientWidth].join(' | '), vao: getComputedStyle(celula.parentElement).columnGap, trabalha: medir(b, 'trabalha'), noite: medir(b, '16–0h30'), sub: pequeno && pequeno.checkVisibility() ? medir(pequeno, '16h–0h30').linhas : 1 };
      });
      if (largura < 768) {
        conferir(m.vao === '2px', `${largura} px: ${m.vao} entre os dias`);
        conferir(m.trabalha.linhas === 1 && m.trabalha.folga >= 2, `${largura} px: "trabalha" em ${m.trabalha.linhas} linha(s), folga de ${m.trabalha.folga.toFixed(1)} px (${m.larguras})`);
        conferir(Math.max(...m.noite.meios) - Math.min(...m.noite.meios) <= 1.5 || m.noite.linhas === 1, `${largura} px: a hora em duas linhas fora do centro`);
      }
      conferir(largura <= 600 || await plantao.locator('small').first().isVisible(), `${largura} px: o plantão sem as horas à vista`);
      conferir(m.sub === 1, `${largura} px: "16h–0h30" em ${m.sub} linhas`);
      conferir(await plantao.getAttribute('data-destaque') === 'plantao', `${largura} px: o plantão sem destaque`);
      const escrito = (await plantao.locator('b').first().textContent()).trim();
      conferir(largura <= 600 ? escrito === '11–20' : !/^\d/.test(escrito), `${largura} px: o plantão escrito "${escrito}"`);
    });
  await em(390, 'padeiros', '.item-pad .usuario-pad', async (p) => {
    const sozinha = await p.locator('.item-pad').first().evaluate((e) => e.querySelector('.nome svg').getBoundingClientRect().bottom <= e.querySelector('.usuario-pad').getBoundingClientRect().top + 1);
    conferir(!sozinha, 'Padeiros a 390 px: a chave sozinha na linha de cima do nome');
  });
  await em(390, 'design', '.cfg-turno-h', async (p) => {
    const horas = await p.locator('.cfg-turno-h').allTextContents();
    conferir(horas.includes('7h–16h') && !horas.some((h) => h.includes('às')), `os turnos na leitura: ${horas}`);
  });
  // o que passava do cartão a 601 px
  const passam = (p) => p.evaluate(() => [...document.querySelectorAll('.cfg-secao')].flatMap((s) => {
    const fim = s.getBoundingClientRect().right;
    const textos = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    const fora = [];
    for (let t = textos.nextNode(); t; t = textos.nextNode()) {
      if (!t.textContent.trim() || !t.parentElement.checkVisibility() || t.parentElement.closest('.cfg-leitor, .so-leitor')) continue;
      const a = document.createRange();
      a.selectNodeContents(t);
      if (a.getBoundingClientRect().right > fim + 0.5) fora.push(t.textContent.trim().slice(0, 30));
    }
    return fora;
  }));
  await em(601, 'sistema', '.cfg-hist-curto-l', async (p) => {
    await p.getByRole('button', { name: 'Ver o histórico' }).click();
    await p.locator('.cfg-hist td').first().waitFor();
    await p.waitForTimeout(600);
    const fora = await passam(p);
    conferir(!fora.length, `histórico a 601 px: passa do cartão ${JSON.stringify(fora)}`);
  });
  for (const [pagina, pronto] of [['sistema', '.cfg-hist-curto-l'], ['trello', '.cfg-praca-linha']])
    await em(601, pagina, pronto, async (p) => {
      const fora = await passam(p);
      conferir(!fora.length, `${pagina} a 601 px: passa do cartão ${JSON.stringify(fora)}`);
    });
  await em(601, 'edicao', '.cfg-teams-pauta .escolha-no-balao-valor', async (p) => {
    const cortadas = await p.locator('.cfg-teams-pauta .escolha-no-balao-valor').evaluateAll((es) => es.filter((e) => {
      e.textContent = 'a pauta de amanhã';
      return e.scrollWidth > e.clientWidth;
    }).length);
    conferir(!cortadas, `Edição a 601 px: ${cortadas} pílulas da pauta cortadas`);
  });
  await s.descer();
  assert.deepEqual(falhas, []);
}

/** Os acertos da revisão da passada: a escolha que grava, o nome que não cabe, a semana no cartão estreito e os Filmes. */
async function acertosDaRevisao(navegador, url) {
  const em = async (largura, hash, pronto, medir) => {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 900 }, reducedMotion: 'reduce' }, { hash });
    await p.locator(pronto).first().waitFor();
    await medir(p);
    assert.deepEqual(erros, [], `revisão ${hash}: erros na página`);
    await ctx.close();
  };
  // no acervo, a seta só anda; e a categoria marcada, escolhida de novo, não sai
  await em(1440, '#/configuracao/atracoes', '.cfg-secao', async (p) => {
    const gravacoes = [];
    p.on('request', (r) => r.method() !== 'GET' && r.url().includes('/api/') && gravacoes.push(r.postData() ?? ''));
    await p.evaluate(() => localStorage.setItem('promeiro:banco:vista', 'tabela'));
    await p.getByRole('button', { name: 'Abrir o banco' }).click();
    await p.locator('.cfg-ta-linha[data-atracao]').first().click();
    const ficha = p.locator('.card-aberto .cfg-ficha-atracao');
    const acervo = ficha.getByRole('radiogroup', { name: 'Acervo' });
    const marcado = () => acervo.locator('[aria-checked="true"]').getAttribute('aria-label');
    const antes = await marcado();
    await acervo.locator('[aria-checked="true"]').focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    assert.deepEqual([await marcado(), gravacoes.filter((g) => g.includes('acervo'))], [antes, []], 'a seta do acervo gravou');
    await p.keyboard.press('Enter');
    await p.waitForFunction((antes) => document.querySelector('.card-aberto [role="radiogroup"][aria-label="Acervo"] [aria-checked="true"]')?.getAttribute('aria-label') !== antes, antes);
    const categoria = ficha.getByRole('button', { name: /^Categoria/ });
    const balao = p.locator('.escolha-no-balao-lista');
    await categoria.click();
    if ((await categoria.getAttribute('aria-label')) === 'Categoria') await balao.getByRole('button').or(balao.getByRole('option')).first().click();
    else await p.keyboard.press('Escape');
    await p.waitForFunction(() => /^Categoria: /.test(document.querySelector('.card-aberto button[aria-label^="Categoria"]')?.getAttribute('aria-label') ?? ''));
    const escolhida = await categoria.getAttribute('aria-label');
    const n = gravacoes.length;
    await categoria.focus();
    await p.keyboard.press('Enter');
    await balao.waitFor();
    await p.keyboard.press('Enter');
    await balao.waitFor({ state: 'detached' });
    assert.deepEqual([await categoria.getAttribute('aria-label'), gravacoes.length], [escolhida, n], 'Enter na categoria marcada mudou a atração');
    await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Categoria'));
  });
  // o nome sem espaço não passa do lugar dele, na lista das pessoas e na escala
  const PALAVRA = 'maximilianofrancisco.albuquerque@exemplo.com';
  for (const [hash, alvo] of [['#/configuracao/pessoas', '.c-nome b'], ['#/configuracao/design', '.cfg-escala-arte .cfg-arte-quem-nome']])
    await em(390, hash, alvo, async (p) => {
      const passa = await p.locator(alvo).first().evaluate((e, palavra) => {
        e.textContent = palavra;
        const r = document.createRange();
        r.selectNodeContents(e);
        const caixa = (e.closest('.c-nome, [role="rowheader"]') ?? e).getBoundingClientRect();
        return Math.round(r.getBoundingClientRect().right - caixa.right);
      }, PALAVRA);
      assert.ok(passa <= 0, `${hash}: o nome passa ${passa} px do lugar dele`);
    });
  // e a palavra que cabe não parte: a linha da supervisão do plantão
  for (const largura of [390, 720])
    await em(largura, '#/configuracao/design', '.cfg-escala-arte .cfg-arte-quem-nome', async (p) => {
      const nome = p.locator('.cfg-escala-arte .cfg-arte-quem-nome').first();
      await nome.evaluate((e) => (e.textContent = 'Supervisão do plantão'));
      await p.waitForTimeout(200);
      const partidas = await nome.evaluate((e) => [...e.textContent.matchAll(/\S+/g)].filter((m) => {
        const r = document.createRange();
        r.setStart(e.firstChild, m.index);
        r.setEnd(e.firstChild, m.index + m[0].length);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1;
      }).map((m) => m[0]));
      assert.deepEqual(partidas, [], `escala do design, ${largura} px: palavra partida`);
    });
  // a semana da escala no cartão estreito: o "voltar para hoje" na linha do título (o período tem a dele), dentro do cartão
  for (const largura of [390, 601, 640, 700])
    await em(largura, '#/configuracao/design', '.cfg-escala-arte .cfg-arte-grade', async (p) => {
      const secao = p.locator('.cfg-escala-arte');
      await secao.getByRole('button', { name: 'Próxima semana' }).click();
      await secao.locator('.voltar-hoje:not(.fora)').waitFor();
      await p.waitForTimeout(600);
      const m = await secao.evaluate((s) => {
        const r = (q) => s.querySelector(q).getBoundingClientRect();
        const [titulo, voltar, corpo] = [r('.cfg-arte-nav h2'), r('.cfg-arte-nav .voltar-hoje'), r('.cfg-secao-corpo')];
        return { linha: Math.abs(titulo.top + titulo.height / 2 - (voltar.top + voltar.height / 2)), passa: Math.round(voltar.right - corpo.right) };
      });
      assert.ok(m.linha <= 10 && m.passa <= 0, `escala do design, ${largura} px: ${JSON.stringify(m)}`);
    });
  await em(601, '#/configuracao/filmes', '.cfg-sessao', async (p) => {
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'os Filmes vazam de lado a 601 px');
  });
}

/** SO=noComputador,secaoFilmes roda só esses cenários (para ir mais rápido enquanto se mexe numa página). */
/** A passada de UI (28/12/2026): o que se mede no lugar certo, sem mexer em nada. */
async function alinhamentoDaPassada(navegador, url) {
  const em = async (largura, hash, pronto, medir) => {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 900 } }, { hash });
    await p.locator(pronto).first().waitFor();
    await medir(p);
    assert.deepEqual(erros, [], `passada ${hash}: erros na página`);
    await ctx.close();
  };
  const centro = (l, eixo) => l.first().evaluate((e, eixo) => { const r = e.getBoundingClientRect(); return eixo === 'x' ? r.left + r.width / 2 : r.top + r.height / 2; }, eixo);
  // no tablet, a pílula da pauta do cartão do Teams cabe inteira
  await em(820, '#/configuracao/edicao', '.cfg-teams-h', async (p) => {
    assert.deepEqual(await p.locator('.cfg-teams-h .escolha-no-balao-valor').evaluateAll((vs) => vs.filter((v) => v.scrollWidth > v.clientWidth).map((v) => v.textContent)), []);
  });
  // a lixeira das Etiquetas na mesma vertical das outras listas
  await em(1440, '#/configuracao/edicao', '.cfg-etiqueta-tirar', async (p) => {
    const da = await centro(p.locator('.cfg-etiqueta-tirar'), 'x');
    assert.ok(Math.abs(da - (await centro(p.locator('ul.cfg-turnos .cfg-turno button[aria-label^="Tirar"]'), 'x'))) <= 1, 'a lixeira fora da coluna');
  });
  // no celular, o título que cabe fica numa linha
  await em(390, '#/configuracao/edicao', '.cfg-secao h2.titulo-da-agenda', async (p) => {
    for (const nome of ['Turnos da edição', 'Etiquetas da edição', 'Códigos de versão']) assert.ok((await p.locator('.cfg-secao h2.titulo-da-agenda', { hasText: nome }).boundingBox()).height < 40, `${nome} em duas linhas`);
  });
  await em(1440, '#/configuracao/portainer', '.cfg-port .cfg-secao', async (p) => {
    assert.deepEqual(await p.locator('.cfg-port .cfg-secao').evaluateAll((ss) => ss.slice(1).map((s, i) => Math.round(s.getBoundingClientRect().top - ss[i].getBoundingClientRect().bottom))), [20, 20]);
  });
  await em(1440, '#/configuracao/pessoas', '.cfg-tp-linha input.cfg-marca', async (p) => {
    assert.equal(await p.locator('.cfg-filtro', { hasText: 'Todos' }).evaluate((e) => getComputedStyle(e, '::after').content), 'none', 'o "Todos" não tem filtro a tirar');
    const linha = p.locator('.cfg-tp-linha', { has: p.locator('input.cfg-marca') }).first();
    assert.ok(Math.abs((await centro(linha.locator('input.cfg-marca'), 'y')) - (await centro(linha.locator('.c-nome b'), 'y'))) <= 0.5, 'a caixinha fora do meio do nome');
  });
  // os rótulos do editor da praça numa altura só
  await em(1440, '#/configuracao/trello', 'button.cfg-nome-da-praca', async (p) => {
    await p.locator('button.cfg-nome-da-praca').first().click();
    await p.locator('.cfg-identidade').first().waitFor();
    await p.waitForTimeout(500);
    const topos = await p.locator('.cfg-identidade').first().evaluate((e) => [...e.children].map((c) => Math.round(c.firstElementChild.getBoundingClientRect().top)));
    assert.equal(new Set(topos).size, 1, topos.join(', '));
  });
  // nome de pessoa só quebra entre palavras, na escala e nas listas, do celular ao computador
  for (const [hash, nomes] of [['#/configuracao/arte', '.cfg-escala-arte [role="rowheader"], .cfg-escala-arte .c-nome b'], ['#/configuracao/pessoas', '.c-nome b'], ['#/configuracao/padeiros', '.cfg-padeiros-lista .item-cad b']])
    for (const largura of [390, 601, 700, 820, 1440]) {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 900 } }, { hash: '#/configuracao/preferencias' });
      // um nome comprido no lugar de um curto, na resposta do servidor
      await ctx.route('**/api/**', async (r) => {
        if (r.request().method() !== 'GET') return r.fallback();
        // a resposta pode chegar depois de a página fechar
        await r
          .fetch()
          .then(async (resposta) => r.fulfill({ response: resposta, body: (await resposta.text()).replaceAll('Bruno Teixeira', 'Ágata Menezes de Figueiredo') }))
          .catch(() => {});
      });
      await p.evaluate((h) => (location.hash = h), hash);
      await p.reload();
      await p.waitForTimeout(1200);
      const partidas = await p.locator(nomes).evaluateAll((es) =>
        es.flatMap((e) => {
          const ruins = [];
          const textos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          for (let t = textos.nextNode(); t; t = textos.nextNode())
            for (const m of t.textContent.matchAll(/\S+/g)) {
              const r = document.createRange();
              r.setStart(t, m.index);
              r.setEnd(t, m.index + m[0].length);
              if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) ruins.push(m[0]);
            }
          return ruins;
        }),
      );
      assert.deepEqual(partidas, [], `${hash} a ${largura} px: nome quebrado no meio da palavra`);
      assert.deepEqual(erros, []);
      await ctx.unrouteAll({ behavior: 'ignoreErrors' });
      await ctx.close();
    }
  console.log('ok: a passada: a pílula do Teams, a lixeira, os títulos no celular, o vão do Portainer, o "Todos", a caixinha e o editor da praça');
}

const rodar = (nome) => !process.env.SO || process.env.SO.split(',').includes(nome);

/* ---------- os palcos dos cenários que só consultam (#411) ---------- */
/* No celular, só se consulta o que o cenário do computador deixou salvo. Rodando sozinho (SO=noCelular, …), sem o do
   computador antes, o cenário monta o mesmo palco: o que o do computador salva no fim (as exceções, o ligado à mão, as
   regras e a ordem). Na rodada inteira, o palco já está lá e nada é gravado de novo. */
const PRACAS_DO_COMPUTADOR = [
  { sigla: 'G5', nome: 'G5', padrao: true, regra: null, tambem: ['REDE', 'MG', 'DF', 'PE'], entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' },
  { sigla: 'FILMES', nome: 'Filmes', padrao: false, regra: { onde: 'etiqueta', palavras: ['FILMES', 'FILME'] }, tambem: [], entrada: '', saida: '', opcao: '', semOpcao: true, filmes: true },
  { sigla: 'VTS', nome: 'VTs', padrao: false, regra: { onde: 'comeco', palavras: ['VT', 'RIO VT'] }, tambem: [], entrada: '', saida: '', opcao: '', semOpcao: true },
  { sigla: 'SP', nome: 'São Paulo', padrao: false, regra: { onde: 'fim', palavras: ['SP', 'PAULISTA'] }, tambem: [], entrada: 'lSP', saida: 'lSPs', opcao: 'oSP' },
  { sigla: 'RJ', nome: 'Rio', padrao: false, regra: { onde: 'comeco', palavras: ['RIO'] }, tambem: [], entrada: 'lRJ', saida: 'lRJs', opcao: 'oRJ' },
  { sigla: 'IN', nome: 'Internacional', padrao: false, regra: { onde: 'campo', palavras: [] }, tambem: ['INTER', 'INTERNACIONAL'], entrada: 'lIN', saida: 'lINs', opcao: 'oIN' },
];
const PALCOS = {
  /** o fim do noComputador: a G5 nas listas do RJ e a saída de IN, à mão; a regra de SP e a ordem mudadas */
  async noCelular(app) {
    await recomecar(app, { excecoes: true });
    await app.mudarConfiguracao({ PRACAS: JSON.stringify(PRACAS_DO_COMPUTADOR), LIGADO_A_MAO: JSON.stringify(['G5.entrada', 'G5.saida', 'IN.saida']) }).antigaFechada;
  },
  /** o fim do secaoCard: a ALTA em dobro escolhida e a Complexidade nova, sem a MÉDIA */
  async cardNoCelular(app) {
    await recomecarCard(app, { dobro: true });
    await app.mudarConfiguracao({ TRELLO_PRIORIDADE_ALTA: 'pAlta2', TRELLO_CAMPO_COMPLEXIDADE: 'cCx2', TRELLO_COMPLEXIDADE_OPCOES: 'yBaixa,,yAlta', LIGADO_A_MAO: JSON.stringify(['card.prioridade.ALTA', 'card.complexidade']) }).antigaFechada;
  },
  /** o fim do secaoFilmes: o Domingo Maior ligado à mão, a praça SP e a pausa de 5 s */
  async filmesNoCelular(app) {
    await recomecarFilmes(app, { excecao: true });
    await app.mudarConfiguracao({ TRELLO_FILMES_PRACA: 'SP', TRELLO_FILMES_ETIQUETAS_SESSAO: 'Supercine=eSuper,Tela Quente=eTQ,Corujão=eCoruja,Sessão da Tarde=eTarde,Domingo Maior=eDom', FILMES_INTERVALO_MS: '5000', LIGADO_A_MAO: JSON.stringify(['filmes.sessao.DOMINGO MAIOR']) }).antigaFechada;
  },
};
/** O cenário que consulta, com o palco do anterior: montado só quando o anterior não rodou nesta rodada. */
async function comPalco(cenario, anterior, app) {
  if (!rodar(anterior)) await PALCOS[cenario](app);
}

async function principal() {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  // o cadastro de atrações do Teable, de mentira: só a leitura das sessões de filme (#75)
  // as Atrações (#220) vêm do Teable falso das atrações; as sessões de filme entram junto, como antes
  const cadastros = (e, deps) => {
    const real = criarCadastros({ ...e, ...ENV_DAS_ATRACOES }, { ...deps, buscar: teableDasAtracoes });
    return {
      ...real,
      ler: async () => {
        const r = await real.ler(true);
        return { ...r, atracoes: [...sessoesDoCadastro.map((nome, i) => ({ id: `recSessao${i}`, nome, acervo: 'filme', categoria: 'Filme', keys: [], caminhos: {}, campos: {} })), ...r.atracoes] };
      },
    };
  };
  // o Teable da descoberta das tabelas (#76): todas as tabelas na base, menos a designers (que não é usada)
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { TABELAS_DO_TEABLE } = await import(join(RAIZ, 'src', 'modelo', 'tabelasDoTeable.ts'));
  const faltando = {};
  const naBase = Object.fromEntries(TABELAS_DO_TEABLE.filter((t) => !t.opcional || t.nome === 'EDICAO_producao').map((t, i) => [t.nome, `${t.nome.toLowerCase()}_x${i}`]));
  // #315: os dois campos de texto do espelho na tabela filmes (o usuário cria à mão), mais um de fórmula
  const camposDosFilmes = [
    { name: 'projeto_promeiro', type: 'singleLineText' },
    { name: 'saida_promeiro', type: 'longText' },
    { name: 'projeto da formula', type: 'formula' },
  ];
  const teable = Object.assign(teableFalso(naBase, { faltando, registros: { designers: DESIGNERS }, campos: { filmes: camposDosFilmes } }), { faltando });
  // o Postgres do Teable: só quem aparece na produção da arte (as Pessoas); o resto vem vazio, como antes
  const recente = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const consultar = async (sql) => {
    if (teable.estado.fora) throw new Error('connect ECONNREFUSED (Teable fora do ar)');
    return /SELECT "designers", "data_entrada"/.test(sql) ? NA_PRODUCAO.map((nome) => ({ designers: JSON.stringify([nome]), data_entrada: recente })) : [];
  };
  // o backup (#205): as pastas de mentira, como o servidor passa (o destino fora é trocado pelo teste)
  const backup = { pasta: join(mkdtempSync(join(tmpdir(), 'promeiro-e2e-backup-')), 'backup'), fora: mkdtempSync(join(tmpdir(), 'promeiro-e2e-fora-')), manter: 7 };
  // o GitHub do Andamento (#242): issues fictícias, só leitura
  const { GITHUB_FALSO, githubFalso, pomar } = await import(join(RAIZ, 'tests', 'fixtures', 'github-falso.mjs'));
  const dadosDoGitHub = pomar();
  const github = Object.assign(githubFalso(dadosDoGitHub), { dados: dadosDoGitHub });
  // o Teams falso (#388)
  const teams = teamsFalso();
  const s = await subir({ teams: teams.buscar, trello: { env: ENV_TRELLO, buscar, viva: true, consultar }, env: { CADASTRO_ADMINS: LIA, TEABLE_PG_ESQUEMA: 'bseFalso', ESCALA_DA_ARTE_API_TOKEN: 'token-ficticio-da-escala', EDICAO_FOTO_TOKEN: 'token-ficticio-da-foto', ...TEABLE_FALSO, ...GITHUB_FALSO }, cadastros, teable, backup, github });
  bancoDoE2e = s.db;
  // o convite do tour da revisão não aparece na fila (as duas já viram)
  for (const email of [LIA, OUTRA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': email } });
  const navegador = await chromium.launch();
  try {
    if (rodar('auditoriaDeUi')) await auditoriaDeUi(navegador, s.url);
    if (rodar('noComputador')) for (const tema of esquemasDaRodada()) await noComputador(navegador, s.url, s.app, tema);
    if (rodar('semSerAdministrador')) await semSerAdministrador(navegador, s.url);
    if (rodar('noCelular')) await comPalco('noCelular', 'noComputador', s.app);
    if (rodar('noCelular')) for (const tema of esquemasDaRodada()) await noCelular(navegador, s.url, tema);
    // #560: depois do celular, que segue de onde o computador parou (o selo recomeça as praças)
    if (rodar('seloDaPraca')) for (const tema of esquemasDaRodada()) await seloDaPraca(navegador, s.url, s.app, tema);
    if (rodar('pracasEmChips')) for (const tema of esquemasDaRodada()) await pracasEmChips(navegador, s.url, s.app, tema);
    if (pedidosAoTrello.length) assert.deepEqual([...new Set(pedidosAoTrello.map((x) => x.split(' ')[0]))], ['GET'], 'só leitura no Trello');
    // a praça nova: roteiros na fila, um deles de Minas (hoje lido como G5)
    for (const [id, claquete] of [
      ['rot-mg', 'BAILE 3/12 MG'],
      ['rot-g5', 'JOGO 2/12'],
    ])
      await fetch(`${s.api}/roteiros/${id}`, {
        method: 'PUT',
        headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' },
        body: JSON.stringify({ roteiro: { meta: { claquete }, doc: { type: 'doc', content: [{ type: 'paragraph' }] } }, nArtes: 0 }),
      });
    if (rodar('novaPraca')) for (const tema of esquemasDaRodada()) await novaPraca(navegador, s.url, s.app, tema);
    if (rodar('novaSemOpcao')) for (const tema of esquemasDaRodada()) await novaSemOpcao(navegador, s.url, s.app, tema);
    if (rodar('secaoCard')) for (const tema of esquemasDaRodada()) await secaoCard(navegador, s.url, s.app, tema);
    if (rodar('cardNoCelular')) await comPalco('cardNoCelular', 'secaoCard', s.app);
    if (rodar('cardNoCelular')) for (const tema of esquemasDaRodada()) await cardNoCelular(navegador, s.url, tema);
    if (rodar('secaoFilmes')) for (const tema of esquemasDaRodada()) await secaoFilmes(navegador, s.url, s.app, tema);
    if (rodar('espelhoDosFilmes')) for (const tema of esquemasDaRodada()) await espelhoDosFilmes(navegador, s.url, s.app, tema);
    if (rodar('filmesNoCelular')) await comPalco('filmesNoCelular', 'secaoFilmes', s.app);
    if (rodar('filmesNoCelular')) for (const tema of esquemasDaRodada()) await filmesNoCelular(navegador, s.url, tema);
    if (rodar('posteresDaPrevia')) for (const tema of esquemasDaRodada()) await posteresDaPrevia(navegador, s.url, s.app, tema);
    if (rodar('secaoTurnos')) for (const tema of esquemasDaRodada()) await secaoTurnos(navegador, s.url, s.app, tema);
    if (rodar('secaoCodigos')) for (const tema of esquemasDaRodada()) await secaoCodigos(navegador, s.url, s.app, tema);
    if (rodar('secaoTurnosDaArte')) for (const tema of esquemasDaRodada()) await secaoTurnosDaArte(navegador, s.url, s.app, tema);
    if (rodar('turnosAlinhados')) for (const tema of esquemasDaRodada()) await turnosAlinhados(navegador, s.url, s.app, tema);
    if (rodar('etiquetasAlinhadas')) for (const tema of esquemasDaRodada()) await etiquetasAlinhadas(navegador, s.url, tema);
    if (rodar('conexoes')) for (const tema of esquemasDaRodada()) await conexoes(navegador, s.url, s.app, teable, tema);
    if (rodar('pessoas')) for (const tema of esquemasDaRodada()) await pessoas(navegador, s.url, s.app, tema);
    if (rodar('pessoasNoCelular')) for (const tema of esquemasDaRodada()) await pessoasNoCelular(navegador, s.url, s.app, tema);
    if (rodar('papeis')) for (const tema of esquemasDaRodada()) await papeis(navegador, s.url, tema);
    if (rodar('cabecaDosPapeis')) await cabecaDosPapeis(navegador, s);
    if (rodar('espera')) for (const tema of esquemasDaRodada()) for (const celular of [false, true]) await espera(navegador, s.url, tema, celular);
    if (rodar('historico')) for (const tema of esquemasDaRodada()) await historico(navegador, s.url, s.app, teable, tema);
    if (rodar('historicoNoCelular')) for (const tema of esquemasDaRodada()) await historicoNoCelular(navegador, s.url, s.app, teable, tema);
    if (rodar('foraDoAr')) for (const tema of esquemasDaRodada()) await foraDoAr(navegador, s.url, s.app, teable, tema);
    if (rodar('foraDoArNoCelular')) for (const tema of esquemasDaRodada()) await foraDoArNoCelular(navegador, s.url, s.app, teable, tema);
    if (rodar('portainer')) for (const tema of esquemasDaRodada()) await portainer(navegador, s.url, s.app, teable, tema);
    if (rodar('portainerNoCelular')) for (const tema of esquemasDaRodada()) await portainerNoCelular(navegador, s.url, s.app, teable, tema);
    if (rodar('bancoEBackup')) for (const tema of esquemasDaRodada()) await bancoEBackup(navegador, s.url, s, backup, tema);
    if (rodar('bancoEBackup')) for (const tema of esquemasDaRodada()) await bancoEBackup(navegador, s.url, s, backup, tema, true);
    if (rodar('atracoes'))
      for (const tema of esquemasDaRodada()) {
        // o PROMeiro é a fonte do cadastro (#432, bfabea2): o que o tema de antes mudou fica nele; a rodada nova começa de uma carga nova do Teable de mentira
        if (tema === 'dark') for (const t of ['cadastro_registros', 'cadastro_cargas', 'cadastro_fila', 'cadastro_varreduras', 'keys_ignoradas']) s.db.exec(`DELETE FROM ${t}`);
        await atracoes(navegador, s.url, tema);
      }
    if (rodar('rolagemSemPulo')) for (const tema of esquemasDaRodada()) await rolagemSemPulo(navegador, s.url, tema);
    if (rodar('transicoes')) for (const tema of esquemasDaRodada()) await transicoes(navegador, s.url, tema);
    if (rodar('paginasPorAssunto')) for (const tema of esquemasDaRodada()) await paginasPorAssunto(navegador, s.url, tema);
    if (rodar('portaDasPendencias')) for (const tema of esquemasDaRodada()) await portaDasPendencias(navegador, s.url, tema);
    if (rodar('titulosInteiros')) await titulosInteiros(navegador, s.url);
    if (rodar('alinhamentoDaPassada')) await alinhamentoDaPassada(navegador, s.url);
    if (rodar('acertosDaRevisao')) await acertosDaRevisao(navegador, s.url);
    if (rodar('escalaDaArte')) for (const tema of esquemasDaRodada()) await escalaDaArte(navegador, s.url, tema);
    if (rodar('semPonto')) for (const tema of esquemasDaRodada()) await semPonto(navegador, s.url, tema);
    if (rodar('fazPlantao')) for (const tema of esquemasDaRodada()) await fazPlantao(navegador, s.url, tema);
    if (rodar('andamento')) for (const tema of esquemasDaRodada()) await andamento(navegador, s.url, github, tema);
    if (rodar('teamsNaConfiguracao')) for (const tema of esquemasDaRodada()) await teamsNaConfiguracao(navegador, s.url, teams, tema);
    if (rodar('misturaDoRedator')) for (const tema of esquemasDaRodada()) await misturaDoRedator(navegador, s, tema);
    // por último: a Convidada que ele adiciona entraria na conta das novidades das Pessoas
    if (rodar('preferencias')) for (const tema of esquemasDaRodada()) await preferencias(navegador, s.url, tema);
    // por último: o servidor próprio dele, ao descer, deixa um relógio do juntar que derrubaria os cenários seguintes
    if (rodar('semanaEstreita')) await semanaEstreita(navegador);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

if (require.main === module)
  principal().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
