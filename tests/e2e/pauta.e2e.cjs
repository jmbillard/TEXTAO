// Ponta a ponta da Pauta (#94; no desenho do mock-up aprovado, #162), rodado à parte do vitest:
// `npm run e2e:pauta`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a tabela EDICAO_producao achada pelo nome e o Postgres dele respondendo as linhas
// da pauta, fictícias, da semana de hoje e da anterior. Só aparecem as claquetes que casam com uma Produção (#199): as
// Produções vão direto no SQLite, menos as de algumas claquetes, que ficam de fora com as tarefas. Nada vai ao Trello.
// - A sanfona da semana (#378; o protótipo aprovado da rodada 7 do #353): os 7 dias lado a lado, o escolhido largo.
//   No computador (pela Lia, que não é editora, claro e escuro): o cabeçalho de cada dia é o único lugar da data e da
//   Conta, hoje aberto; os turnos do dia aberto (o nome da escala, o horário, a Conta), os Ausentes no fim e os
//   Designers do dia ao lado; a espiada (o mouse parado, o Esc, a saída e o dia fixo). No tablet (820, 1024 e 1180 px),
//   o seletor preso no alto com cada célula em cima da coluna do seu dia (±1 px, a medida do protótipo). No celular, o
//   seletor e só o dia escolhido. Nenhuma data ou Conta duplicada em nenhuma largura.
// - A claquete com a produção da arte (#96; na Entrada, só "Entrada" ou "Entrada · designer"); o hover da agenda, o
//   lápis do apelido e o clique direito; a ficha no card aberto; a busca por claquete, atração e editor, nas semanas
//   vizinhas também; o interruptor do código; anterior, próxima e Hoje; o "Sobrou · sem editor" só para a coordenação e
//   os editores (#172).
// - A Carla (editora, com o e-mail no cadastro): o "Minha pauta" no alto com a contagem do dia (que vira quando a
//   arte chega), a pílula dela em --ultra com "você", o anel do no ar com o relógio às 15:30 de hoje.
// - O resumo do administrador e a cópia de reserva (#99); o código das versões (#152); as versões à mão (#154).
// - Os contadores da agenda (#170): o seletor de datas e o resumo contam juntos.
// - A etiqueta da campanha (#181) e o clique que leva à página da campanha.
// - O movimento: a troca de semana desliza para o lado da navegação, a ficha cresce do card e volta; com o
//   movimento reduzido, só esmaece. Com VIDEO=pasta, grava o vídeo das transições.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pauta
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela, abrirCard, fecharCard } = require('./chegar.cjs');
const { itensDoMenuDoCard, letraAMao, textosInclinados, rolagemNosCantos, ehPedidoAoTrello, gestoDeLado, gestoVertical, centroDe, dedoDeLado, movimentoDaVaga, vagaSemSalto, semCheckVerde, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pauta');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
// a escolha lembrada (#98), de outras pessoas (uma por tema, cada uma começando sem escolha): a da Lia continua a dela
const TOM = 'tom.vieira@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
// os filtros (#99): a Carla é editora (o cadastro de editores tem o e-mail dela) e a Dora, designer (a tabela designers)
const CARLA = 'carla.duarte@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
// a opção do código das versões (#152), de outra pessoa: a escolha é de cada um
const RUI = 'rui.costa@exemplo.com';
// a coordenação (#123), marcada no e2e por um administrador: vê o que sobrou (#172)
const COORD = 'cora.nunes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
// #261: com GRAVACOES=pasta, a sequência de quadros das vagas (a busca refinando)
const GRAVACOES = process.env.GRAVACOES || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

/* ---------- as datas, sempre em São Paulo ---------- */
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const segunda = mais(hoje, -((new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7));
const anterior = mais(segunda, -7);
const proxima = mais(segunda, 7);
const segundaDe = (iso) => mais(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const diasDe = (seg) => Array.from({ length: 7 }, (_, i) => mais(seg, i));
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();

/** Uma linha da pauta (fictícia): o dia, o turno (o fim antes do início vira o dia seguinte), o editor ou null. */
let n = 0;
function linha(claquete, editor, dia, [ini, fim], anotacao = null) {
  n += 1;
  return {
    id: `recPautaE2e${n}`,
    fields: { claquete, key: claquete.toUpperCase(), editor: editor ? { id: `rec${editor.replace(/\W/g, '')}`, title: editor } : null, data: sp(dia, '00:00'), expediente_inicio: sp(dia, ini), expediente_fim: sp(fim < ini ? mais(dia, 1) : dia, fim), anotacao, alterado_em: sp(hoje, '08:00') },
  };
}
const PAUTA = [];
// a troca de turno da Ana (#227): num dia da semana que não é hoje, das 8h às 17h; nos outros, o de costume (6h às 15h)
// (nem hoje nem anteontem: anteontem a Ana tem as claquetes da editada no horário de costume, e na quarta seria a segunda)
const TROCA = [segunda, mais(segunda, 1), mais(segunda, 2)].find((d) => d !== hoje && d !== mais(hoje, -2));
for (let i = 0; i < 7; i++) {
  const d = mais(segunda, i);
  PAUTA.push(linha(`Festa da Vila(Prologo)${diaMes(mais(d, 2))} (AH)`, 'Carla Duarte', d, ['22:00', '06:00']));
  PAUTA.push(linha(`Novela Sol ${diaMes(mais(d, 1))}`, 'Ana Ribeiro', d, d === TROCA ? ['08:00', '17:00'] : ['06:00', '15:00']));
  PAUTA.push(linha(`Show da Tarde ${diaMes(d)}`, 'Bruno Teixeira', d, ['14:00', '22:53']));
}
PAUTA.push(linha('COMUNICAÇÃO', 'Bruno Teixeira', hoje, ['14:00', '22:53']));
// as versões da chamada (#95): fora do padrão (minúsculas, sem parênteses, com acento), inteiras e uma desconhecida
const JOGO = mais(hoje, 3);
const FESTIVAL = mais(hoje, 40);
PAUTA.push(linha(`Jogo Final ${diaMes(JOGO)} Dp`, 'Bruno Teixeira', hoje, ['14:00', '22:53']));
PAUTA.push(linha(`Festival ${diaMes(FESTIVAL)} (MÊS)`, 'Bruno Teixeira', hoje, ['14:00', '22:53']));
PAUTA.push(linha(`Grade da Noite ${diaMes(hoje)} (MNT)`, 'Bruno Teixeira', hoje, ['14:00', '22:53']));
PAUTA.push(linha(`Show Extra ${diaMes(hoje)} (XYZ)`, 'Bruno Teixeira', hoje, ['14:00', '22:53']));
PAUTA.push(linha('CALHAUS', null, hoje, ['08:00', '17:00']));
PAUTA.push(linha('Redator vem acompanhar a edição', 'Carla Duarte', hoje, ['22:00', '06:00'], true));
// o recado do dia (#125): o aviso sem editor
PAUTA.push(linha('Reunião geral às 10h na ilha 4', null, hoje, ['08:00', '17:00'], true));
// a mesma atração em outra praça e com versão (#96): a ficha junta as duas linhas
PAUTA.push(linha(`Show da Tarde ${diaMes(hoje)} SP (H)`, 'Ana Ribeiro', hoje, ['06:00', '15:00']));
PAUTA.push(linha(`Esporte Antigo ${diaMes(mais(anterior, 3))}`, 'Ana Ribeiro', mais(anterior, 2), ['06:00', '15:00']));
// só as claquetes que casam com uma Produção (#199): a que sobrou sem editor tem Produção; o Filme Sem Card, não (fica de
// fora, como a COMUNICAÇÃO e a CALHAUS, que são tarefas)
const SOBROU = `Sessão Extra ${diaMes(hoje)}`;
const SEM_CARD = `Filme Sem Card ${diaMes(hoje)}`;
PAUTA.push(linha(SOBROU, null, hoje, ['08:00', '17:00']));
PAUTA.push(linha(SEM_CARD, 'Bruno Teixeira', hoje, ['14:00', '22:53']));
// mais claquetes sem Produção, fora da tela, para o resumo do administrador contar (#170): cinco nesta semana, uma na
// anterior
const SEM_CARD_TAMBEM = [];
for (let i = 0; i < 5; i++) SEM_CARD_TAMBEM.push(linha(`Reprise Sem Card ${i + 1} ${diaMes(mais(segunda, i))}`, 'Bruno Teixeira', mais(segunda, i), ['14:00', '22:53']));
SEM_CARD_TAMBEM.push(linha(`Arquivo Sem Card ${diaMes(mais(anterior, 1))}`, 'Ana Ribeiro', mais(anterior, 1), ['06:00', '15:00']));
PAUTA.push(...SEM_CARD_TAMBEM);
// a claquete provavelmente editada, nos dias que passaram (#207): anteontem, a da Ana não volta na pauta dos dias
// seguintes (provavelmente editada); a outra volta ontem com o Bruno, na versão nova (V2: repassada)
const ANTEONTEM = mais(hoje, -2);
const ONTEM = mais(hoje, -1);
const EDITADA = `Chamada Editada ${diaMes(mais(hoje, 3))}`;
const REPASSADA = `Chamada Repassada ${diaMes(mais(hoje, 4))}`;
PAUTA.push(linha(EDITADA, 'Ana Ribeiro', ANTEONTEM, ['06:00', '15:00']));
PAUTA.push(linha(REPASSADA, 'Ana Ribeiro', ANTEONTEM, ['06:00', '15:00']));
PAUTA.push(linha(`${REPASSADA} V2`, 'Bruno Teixeira', ONTEM, ['14:00', '22:53']));

/* #439: a mesma claquete da Gala na pauta de quatro dias, posta só no fim da rodada (as contas das outras telas não mudam).
   A Ana três dias seguidos (anteontem com a (M), ontem com a (A), hoje sem código) e o Bruno amanhã, com a (H). O card junta as três da Ana numa entrada, com as datas e as versões juntas. */
const GALA = mais(hoje, 3);
/* A semana daqui a duas, na forma da pauta real que quebrou a Semana no Safari (#172), com nomes inventados: só de
   segunda a sexta (o fim de semana sem ninguém), muitos editores na manhã, o nome em caixa alta com "(sem ID)*" como
   vem do Teable, as tarefas, as instruções e o aviso com a caixinha. */
const DEPOIS = mais(segunda, 14);
const DA_FORMA_REAL = ['Rita Fontes', 'Otto Lemos', 'Vera Campos', 'Igor Matos', 'PEDRO SALES (sem ID)*', 'Nina Prado'];
for (let i = 0; i < 5; i++) {
  const d = mais(DEPOIS, i);
  DA_FORMA_REAL.forEach((editor, j) => {
    const turno = j < 4 ? ['06:00', '15:00'] : j === 4 ? ['14:00', '20:00'] : ['22:00', '06:00'];
    // a info sem claquete antes fica na posição (#172)
    if (j === 3) PAUTA.push(linha('REDATOR VAI ACOMPANHAR', editor, d, turno));
    PAUTA.push(linha(`Atração ${j + 1}(Prologo)${diaMes(mais(d, 1))} (AH)`, editor, d, turno));
    // a tarefa (#199): no Teable, fora da Pauta
    if (j === 4) PAUTA.push(linha('COMUNICAÇÃO', editor, d, turno));
    if (j === 1) PAUTA.push(linha('TRANSFORMAR DA A B', editor, d, turno));
    if (j === 2) PAUTA.push(linha('VEM PRONTA', editor, d, turno, true));
  });
}

/* Os caminhos da arte (#202): os cards (inventados) das duas Produções do Show da Tarde e o registro do projeto do Padeiro
   de cada um (a tabela projetos, #144): a G5 criada no Windows (com o output) e aberta depois no Mac (o .aep
   mais novo); a SP criada no Mac, com o volume montado de novo. Servidor, volumes e pastas inventados. */
const CARD_G5 = 'cafe00000000000000e2e0g5';
const CARD_SP = 'cafe00000000000000e2e0sp';
const PASTA_DO_SHOW = 'SHOWS/SHOW DA TARDE/2026';
const PROJETOS = [
  { id: 'recPjE2e1', fields: { card_ID: CARD_G5, aep: `\\\\servidor-ficticio\\ARTE\\${PASTA_DO_SHOW.replace(/\//g, '\\')}\\01_PROJETOS\\SHOW DA TARDE CHAMADA.aep`, output: '\\\\servidor-ficticio\\SAIDA\\SHOWS\\SHOW DA TARDE', atracao: 'SHOW DA TARDE', momento: 'criado', data: sp(mais(hoje, -3), '11:00') } },
  { id: 'recPjE2e2', fields: { card_ID: CARD_G5, aep: `/Volumes/ARTE/${PASTA_DO_SHOW}/01_PROJETOS/SHOW DA TARDE CHAMADA V2.aep`, atracao: 'SHOW DA TARDE', momento: 'aberto', data: sp(mais(hoje, -2), '09:30') } },
  { id: 'recPjE2e3', fields: { card_ID: CARD_SP, aep: `/Volumes/ARTE-2/${PASTA_DO_SHOW}/SP/01_PROJETOS/SHOW DA TARDE SP.aep`, output: '/Volumes/SAIDA/SHOWS/SHOW DA TARDE/SP', atracao: 'SHOW DA TARDE', momento: 'criado', data: sp(mais(hoje, -2), '10:00') } },
];

/** A produção da arte (fictícia) do Show da Tarde de hoje: a G5 entregue, com prioridade ALTA, e a de SP produzindo. */
const ARTE = [
  { id: 'recArteE2e1', fields: { card_ID: CARD_G5, claquete: `Show da Tarde ${diaMes(hoje)}`, status: '["FINALIZADO"]', entregue: true, arquivado: false, designers: '["Dora Lima"]', artes: 'HOJE | AMANHÃ | hoje', prioridade: 'ALTA', praca: null, filme: null, data_entrada: sp(mais(hoje, -3), '10:00'), data_entrega: sp(mais(hoje, -1), '18:30') } },
  // a Festa da Carla de hoje, produzindo (o e2e do Dia a entrega no meio, para a contagem virar)
  { id: 'recArteE2e3', fields: { card_ID: '', claquete: `Festa da Vila(Prologo)${diaMes(mais(hoje, 2))}`, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Enzo Prado"]', artes: 'HOJE', praca: null, filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } },
  { id: 'recArteE2e2', fields: { card_ID: CARD_SP, claquete: `Show da Tarde ${diaMes(hoje)} SP`, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Enzo Prado"]', artes: 'HOJE', praca: null, filme: null, data_entrada: sp(mais(hoje, -2), '10:00') } },
];

/** O endereço da API do servidor desta bateria (o `subir` do processo): o `abrirTela` grava o tour por ele. */
let apiDaPauta = '';

/** Abre a tela pelo helper (`chegar.cjs`): `onde` é o nome da tela (ou `{ tela, id }`, para a Pauta de um dia ou de uma
    semana); `agora` para o relógio do navegador parado e `relogio` para o relógio nas mãos do teste. */
async function abrir(navegador, url, opcoes, onde = 'pauta', agora = null, quem = LIA, relogio = null) {
  const { tela, id } = typeof onde === 'string' ? { tela: onde || '#' } : onde;
  const t = await abrirTela(navegador, { url, api: apiDaPauta }, tela, {
    pessoa: quem,
    id,
    vocab: VOCAB,
    contexto: opcoes,
    async antes({ p }) {
      // o relógio do navegador parado (os timers andam): o "agora" do Dia
      if (agora) await p.clock.setFixedTime(agora);
      // sem um relógio pedido, o relógio andando a partir do meio-dia de hoje: da meia-noite às 6h, o dia da pauta ainda é o
      // de ontem, e o e2e não depende da hora em que roda
      else if (!relogio) await p.clock.setSystemTime(new Date(sp(hoje, '12:00')));
      // o relógio do navegador nas mãos do teste, a partir de `relogio`: o minuto da releitura passa na hora (#99)
      if (relogio) await p.clock.install({ time: relogio });
    },
  });
  return { ctx: t.ctx, p: t.p, erros: t.erros, aoTrello: t.pedidosAoTrello };
}
const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });
// a página inteira muda a janela de tamanho; a faixa do Dia no celular (larguras em vw) sai só com a tela
const capturar = async (p, nome, fullPage = true) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage });
};
/** As versões (#152): o código no padrão, um sufixo colado no fim do nome de cada claquete, e a dica dele ao passar o
    mouse. */
const etiquetas = (l) => l.locator('.sufixo-versoes').evaluateAll((es) => es.map((e) => e.textContent.trim()));
const dicas = (l) => l.locator('.sufixo-versoes').evaluateAll((es) => es.map((e) => e.dataset.dica));
/** O nome da claquete como a pessoa lê: o texto e, colado no fim, o sufixo das versões. */
const nomesComVersoes = async (l) => (await l.locator('.pauta-nome-com-versoes').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
/** Liga ou desliga "Mostrar o código das versões" nas Preferências da Configuração, pelo menu do perfil. */
async function mostrarOCodigo(p, ligado) {
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel .perfil-link', { hasText: 'Preferências' }).click();
  const interruptor = p.locator('.preferencia-codigo-versoes');
  await interruptor.waitFor();
  if ((await interruptor.getAttribute('aria-checked')) !== String(ligado)) await interruptor.click();
  await p.waitForFunction((v) => document.querySelector('.preferencia-codigo-versoes')?.getAttribute('aria-checked') === v, String(ligado));
}
const textos = async (l) => (await l.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
const hash = (p) => new URL(p.url()).hash;

const cardDe = (l, texto) => l.locator('.pauta-item', { has: l.page().locator('.pauta-texto', { hasText: texto }) });
/** O card aberto do centro (#160, alternativa A): o painel e a camada. */
const painel = (p) => p.locator('.card-aberto');
/** Abre a seção do card aberto universal (#233), se ela está fechada para a função de quem olha. */
async function abrirASecao(p, secao) {
  const s = p.locator(`.card-aberto .cu-secao[data-secao="${secao}"]`);
  await s.waitFor();
  if (await s.evaluate((e) => e.classList.contains('fechada'))) await s.locator('.cu-rotulo h3 button').click();
  await p.locator(`.card-aberto .cu-secao[data-secao="${secao}"]:not(.fechada)`).waitFor();
}
/** Espera o card aberto voltar ao card e sair da página. */
const fechou = (p) => p.locator('.card-aberto-camada').waitFor({ state: 'detached' });
/** As animações em andamento do elemento: as propriedades que cada uma mexe. */
const animando = (l) =>
  l.evaluate((e) =>
    e.getAnimations().map((a) => {
      const ks = a.effect.getKeyframes();
      return [...new Set(ks.flatMap((k) => Object.keys(k).filter((c) => !['offset', 'easing', 'composite', 'computedOffset'].includes(c))))].sort().join(',');
    }),
  );

/** A Fora no dia (#128) da semana, pela rota: uma pessoa fictícia fora hoje (o e2e não tem a coordenação para marcar). */
async function comFora(ctx) {
  await ctx.route(/\/api\/pauta\/semana/, async (r) => {
    try {
      const res = await r.fetch();
      const j = await res.json();
      if (j.dias?.includes(hoje)) j.fora = [...(j.fora ?? []), { dia: hoje, editor: 'Elis Furtado' }];
      await r.fulfill({ response: res, json: j });
    } catch (e) {
      // a página fechou com a releitura no caminho: a resposta já foi descartada, não há mais quem a leia
      if (!/disposed|closed/i.test(String(e))) throw e;
    }
  });
}

/* ---------- a sanfona da semana (#378): os 7 dias lado a lado, o escolhido largo ---------- */
/** O dia aberto da sanfona (no computador e no tablet, a coluna larga; no celular, o único dia). */
const DIA_ABERTO = ':is(.sanfona-dia.aberto, .sanfona-so-o-dia)';
const doEditor = (nome) => (nome === 'sem editor' ? '.pauta-painel' : `.pauta-turno-editor[data-editor="${nome}"]`);
/** Os turnos de uma equipe no dia: a "edicao" sem o Minha pauta, ou o "design". */
const turnosDe = (dia, equipe) => dia.locator(`[data-equipe="${equipe}"] .cartao-com-fios:not(.pauta-minha)`);
const cabecasDe = (dia, equipe) => turnosDe(dia, equipe).evaluateAll((cs) => cs.map((c) => [...c.querySelectorAll('.cartao-com-fios-cabeca > :is(h4, .prod-conta)')].map((e) => e.textContent.trim())));
/** As claquetes de um designer no dia. */
const doDesigner = (dia, nome) => textos(dia.locator(`[data-equipe="design"] .pauta-turno-editor[data-pessoa="${nome}"] .pauta-fina`));
/** Troca o papel no "ver como" do Administrador. */
async function verComo(p, papel) {
  await p.locator('.barra-topo .seletor-area').click();
  await p.locator('.areas-menu .area-item', { hasText: papel }).first().click();
}
/** A claquete `texto` do designer, na coluna Design do dia aberto. */
const noDesign = (p, nome, texto) => p.locator(`${DIA_ABERTO} [data-equipe="design"] .pauta-turno-editor[data-pessoa="${nome}"] .pauta-fina`, { hasText: texto }).first();
/** O bloco do editor (ou o painel Para escalar) no dia aberto `dia`. */
const celula = (p, nome, dia) => p.locator(`${DIA_ABERTO}[data-coluna-dia="${dia}"] ${doEditor(nome)}`);
/** O bloco do editor (ou o painel Para escalar) no dia que estiver aberto. */
const coluna = (p, nome) => p.locator(`${DIA_ABERTO} ${doEditor(nome)}`);
/** Abre o dia na sanfona: o cabeçalho (no computador) ou a célula do seletor (no tablet e no celular). */
async function abrirODia(p, dia) {
  if (await p.locator(`${DIA_ABERTO}[data-coluna-dia="${dia}"]`).count()) return;
  await p.locator(`.sanfona-celula[data-dia="${dia}"], .sanfona-dia[data-dia="${dia}"] .sanfona-cab.clicavel`).first().click();
  await p.locator(`${DIA_ABERTO}[data-coluna-dia="${dia}"]`).waitFor();
  // a sanfona abre o dia deslizando as colunas (0,42 s): até parar, o conteúdo do dia ainda muda de lugar
  await p.waitForFunction((d) => !document.querySelector(`.sanfona-dia[data-dia="${d}"]`)?.closest('.sanfona')?.getAnimations().length, dia);
}
/** Os rótulos das datas e as Contas à vista, para conferir que nada aparece duplicado. */
const datasAVista = (p) =>
  p.evaluate(() => {
    const vis = (e) => {
      const r = e.getBoundingClientRect();
      const c = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && c.visibility !== 'hidden';
    };
    const sanfona = document.querySelector('.pauta-sanfona');
    // os textos de data ("TER 1/12", "1") e as Contas de cada dia
    const datas = [...sanfona.querySelectorAll('.sanfona-rotulo, .sanfona-celula .sanfona-num')].filter(vis).map((e) => e.closest('[data-dia]').dataset.dia);
    const contas = [...sanfona.querySelectorAll(':scope > .sanfona-dia .sanfona-cab .prod-conta, :scope .sanfona-celula .prod-conta, :scope > .sanfona-celula .prod-conta')].filter(vis).map((e) => e.closest('[data-dia]').dataset.dia);
    // o dia aberto não repete a data no corpo
    const noCorpo = [...sanfona.querySelectorAll('.sanfona-aberto .sanfona-rotulo, .sanfona-aberto .sanfona-celula')].length;
    return { datas, contas, noCorpo };
  });
/** Os editores do dia aberto, na ordem da tela, e "sem editor" quando o painel Para escalar está lá. */
const editoresDoDia = (p) => p.locator(DIA_ABERTO).evaluate((d) => [...[...d.querySelectorAll('.pauta-turno-editor[data-editor]')].map((e) => e.dataset.editor), ...(d.querySelector('.pauta-painel') ? ['sem editor'] : [])]);
const semRepetir = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);

/**
 * A Semana da Lia (que não é editora), no computador: a sanfona dos 7 dias com hoje aberto, o cabeçalho de cada dia
 * (o único lugar da data e da Conta), os turnos do dia aberto, os Ausentes e os Designers do dia; a claquete com a
 * produção da arte, o hover, a ficha, o clique direito e o lápis; a busca; o interruptor do código; a semana anterior,
 * a próxima e Hoje.
 */
async function noComputador(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, '');
  await comFora(ctx);
  assert.equal(await fundoEscuro(p), tema === 'dark');

  // a entrada no topo da fila
  await p.locator('.barra-topo .topo-pauta').click();
  await p.locator('.pauta-sanfona').waitFor();
  assert.equal(hash(p), '#/pauta');
  assert.equal((await p.locator('.pauta-cabeca h1').textContent()).trim(), 'Pauta');
  assert.equal(await p.locator('.pauta-cabeca p, .pauta-sub').count(), 0, 'sem o texto embaixo do título');
  assert.equal(await p.locator('.pauta-ir-montar').count(), 0, 'a Lia não vê a entrada do Montar');
  // a sanfona substitui o seletor Semana · Dia, a grade e a fita
  assert.equal(await p.locator('.pauta-visao, .pauta-grade, .pauta-fita').count(), 0, 'sem a Semana · Dia');

  // a semana de hoje, de segunda a domingo, com hoje aberto; o cabeçalho de cada dia é o único lugar da data
  const dias = await p.locator('.sanfona-dia').evaluateAll((ss) => ss.map((s) => s.dataset.dia));
  assert.deepEqual(dias, diasDe(segunda));
  assert.equal(await p.locator('.sanfona-dia.aberto').getAttribute('data-dia'), hoje);
  const rotuloDeHoje = (await p.locator('.sanfona-dia.aberto .sanfona-rotulo').textContent()).trim();
  assert.equal(rotuloDeHoje, `Hoje · ${SEMANA[new Date(`${hoje}T12:00:00Z`).getUTCDay()].toUpperCase()} ${diaMes(hoje)}`);
  const ultra = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--ultra-tinta)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
  assert.equal(await p.locator('.sanfona-dia.aberto .sanfona-rotulo').evaluate((e) => getComputedStyle(e).color), ultra, 'hoje em --ultra');
  // nenhum rabisco marca dia; o dia fechado, "QUA 2/12" pequeno
  assert.equal(await p.locator('.pauta-sanfona svg.sub, .pauta-sanfona [data-risco]').count(), 0, 'o rabisco nunca marca dia');
  const outro = dias.find((d) => d !== hoje);
  assert.equal((await p.locator(`.sanfona-dia[data-dia="${outro}"] .sanfona-rotulo`).textContent()).trim(), `${SEMANA[new Date(`${outro}T12:00:00Z`).getUTCDay()].toUpperCase()} ${diaMes(outro)}`);
  // a data e a Conta de cada dia num lugar só
  const vista = await datasAVista(p);
  assert.deepEqual(semRepetir(vista.datas), [], `nenhuma data duplicada (${JSON.stringify(vista)})`);
  assert.deepEqual(semRepetir(vista.contas), [], `nenhuma Conta duplicada (${JSON.stringify(vista)})`);
  assert.equal(vista.datas.length, 7);
  assert.equal(vista.noCorpo, 0);
  // o dia aberto é o largo; os fechados, do mesmo tamanho
  const larguras = await p.locator('.sanfona-dia').evaluateAll((ss) => ss.map((s) => s.getBoundingClientRect().width));
  const aberta = larguras[dias.indexOf(hoje)];
  const fechada = larguras[dias.indexOf(outro)];
  assert.ok(aberta > 4 * fechada && larguras.every((w, i) => dias[i] === hoje || Math.abs(w - fechada) <= 1), `o aberto largo e os fechados iguais (${larguras.map(Math.round)})`);

  // as duas equipes lado a lado, com um cartão por turno e a conta dele (a Lia não vê o que sobrou, #172)
  const hojeAberto = p.locator(`${DIA_ABERTO}[data-coluna-dia="${hoje}"]`);
  assert.deepEqual(await textos(hojeAberto.locator('.pauta-equipe-titulo')), ['Edição8', 'Design3']);
  assert.deepEqual(await cabecasDe(hojeAberto, 'edicao'), [['Manhã', '2'], ['Tarde', '5'], ['Madrugada', '1']]);
  assert.deepEqual(await editoresDoDia(p), ['Ana Ribeiro', 'Bruno Teixeira', 'Carla Duarte'], 'a Lia não vê o que sobrou');
  assert.deepEqual(await textos(hojeAberto.locator('[data-equipe="edicao"] .pauta-horario')), ['6h às 15h, no turno agora', '14h às 22h53', '22h às 6h'], 'ao meio-dia, a Ana está no turno');
  // a Lia não é editora: nenhum "você", sem "Minha pauta"
  assert.equal(await p.locator('.pauta-sanfona .cu-pessoa.voce, .pauta-minha').count(), 0);
  // a ilha do dia (da planilha) ao lado da pílula
  assert.equal((await celula(p, 'Carla Duarte', hoje).locator('.pauta-turno-editor-meta > span').first().textContent()).trim(), 'VDI 5');
  // os Ausentes: a última linha da coluna da equipe (a Elis pelo PROMeiro e o Igor pela folga da planilha)
  const ausentes = hojeAberto.locator('.pauta-ausentes');
  assert.equal((await ausentes.locator('b').first().textContent()).trim(), 'Ausentes');
  assert.deepEqual((await textos(ausentes.locator('.cu-nome'))).sort(), ['Elis', 'Igor']);
  assert.ok(await ausentes.evaluate((e) => !e.nextElementSibling && e.parentElement.dataset.equipe === 'edicao'), 'Ausentes no fim da Edição');
  assert.equal(await p.getByText('Fora no dia').count(), 0, 'nada de "Fora no dia"');

  // a semana de outro dia: abre pelo cabeçalho; o turno pelo horário quando a escala não diz o nome (a troca da Ana)
  await abrirODia(p, TROCA);
  assert.equal(hash(p), `#/pauta/dia/${TROCA}`);
  const troca = p.locator(`${DIA_ABERTO}[data-coluna-dia="${TROCA}"]`);
  assert.ok((await textos(troca.locator('.pauta-horario'))).includes('8h às 17h'), 'a troca de turno da Ana');
  await abrirODia(p, segunda === hoje ? mais(segunda, 1) : segunda);
  const diaDaCarla = segunda === hoje ? mais(segunda, 1) : segunda;
  const daCarla = celula(p, 'Carla Duarte', diaDaCarla);
  assert.deepEqual(await textos(daCarla.locator('.pauta-texto')), [`Festa da Vila(Prologo)${diaMes(mais(diaDaCarla, 2))}`]);
  assert.deepEqual(await etiquetas(daCarla), ['(AH)']);
  assert.match((await dicas(daCarla))[0], /^amanhã e hoje, da planilha da edição /);
  await abrirODia(p, hoje);

  // as versões só como o código no padrão, no fim do nome; o que ele quer dizer fica na dica; o desconhecido fica no nome
  const itemDo = (texto) => cardDe(celula(p, 'Bruno Teixeira', hoje), texto);
  const jogo = new Date(`${JOGO}T12:00:00Z`).getUTCDay();
  assert.deepEqual(await etiquetas(itemDo('Jogo Final')), ['(DP)']);
  assert.match((await dicas(itemDo('Jogo Final')))[0], new RegExp(`^dia ${Number(JOGO.slice(8))} e ${jogo % 6 === 0 ? 'próximo' : 'próxima'} ${SEMANA[jogo]}, `));
  assert.deepEqual(await etiquetas(itemDo('Festival')), ['(M)']);
  assert.match((await dicas(itemDo('Festival')))[0], new RegExp(`^em ${MESES[Number(FESTIVAL.slice(5, 7)) - 1]}, `));
  assert.deepEqual(await etiquetas(itemDo('Grade da Noite')), ['(MNT)']);
  // #439: o que o PROMeiro não conhece não é versão: fica no nome, como está, sem sufixo
  assert.equal(await itemDo('Show Extra').locator('.sufixo-versoes').count(), 0);
  assert.equal((await itemDo('Show Extra').locator('.pauta-texto').textContent()).trim(), `Show Extra ${diaMes(hoje)} (XYZ)`);
  assert.equal(await p.locator('.codigo-versoes, .pauta-versoes').count(), 0);

  // só as claquetes que casam com uma Produção (#199)
  assert.equal(await p.locator('.pauta-item.pauta-tarefa').count(), 0, 'nenhuma tarefa');
  assert.equal(await p.locator('.pauta-item', { hasText: /COMUNICAÇÃO|CALHAUS|Filme Sem Card/ }).count(), 0, 'nem a claquete sem Produção');
  // o dia fechado mostra só as bolinhas por editor, com o retrato
  const fechado = p.locator(`.sanfona-dia[data-dia="${outro}"] .sanfona-fechado`);
  assert.equal(await fechado.locator('.pauta-producao, .pauta-item').count(), 0, 'o fechado sem claquetes');
  assert.ok((await fechado.locator('.pauta-fechado-editor .cu-bolinha').count()) >= 3, 'o retrato de cada editor');
  assert.ok((await fechado.locator('.pauta-fechado-editor .bolinha-estado').count()) >= 3, 'as bolinhas');

  // o aviso não é item da pauta: só o ⚑ com o número; o texto abre ao passar o mouse
  const avisoDeHoje = celula(p, 'Carla Duarte', hoje);
  assert.equal(await p.locator('.pauta-item', { hasText: 'Redator vem acompanhar' }).count(), 0);
  assert.equal((await avisoDeHoje.locator('.pauta-aviso-botao').textContent()).replace(/\s+/g, ' ').trim(), '⚑ 1');
  assert.equal(await hojeAberto.locator('.pauta-aviso-botao').count(), 1);
  await avisoDeHoje.locator('.pauta-aviso-botao').hover();
  await p.locator('.pauta-aviso-balao').waitFor();
  assert.match(await p.locator('.pauta-aviso-balao').textContent(), /Redator vem acompanhar a edição/);
  await p.mouse.move(5, 5);
  await p.locator('.pauta-aviso-balao').waitFor({ state: 'detached' });

  // o recado do dia (o aviso sem editor), no alto
  const recado = p.locator('.pauta-recado');
  assert.match(await recado.locator('.cartao-aviso-rotulo').textContent(), /Recado do dia · hoje/);
  assert.equal(await recado.locator('p').evaluate((e) => getComputedStyle(e).fontStyle), 'normal');
  assert.equal((await recado.locator('p').textContent()).trim(), 'Reunião geral às 10h na ilha 4');

  // o Design ao lado da Edição, com o primeiro cartão na mesma altura; sem escala, os designers ficam no Sem turno
  const topos = await hojeAberto.locator('.pauta-equipe').evaluateAll((es) => es.map((e) => ({ topo: e.querySelector('.cartao-com-fios').getBoundingClientRect().top, esquerda: e.getBoundingClientRect().left })));
  assert.ok(Math.abs(topos[0].topo - topos[1].topo) <= 1 && topos[1].esquerda > topos[0].esquerda, `as duas equipes lado a lado (${JSON.stringify(topos)})`);
  assert.deepEqual(await doDesigner(hojeAberto, 'Dora Lima'), [`Show da Tarde ${diaMes(hoje)}`]);
  await capturar(p, `01-semana-${nome}`);

  // a claquete com a produção da arte (#96): as artes (no card entregue, sem as prontas, #382) e o marca-texto da
  // prioridade ALTA; a etapa é a bolinha, a praça está na cabeça do turno e o designer, na coluna do Design
  const show = itemDo(`Show da Tarde ${diaMes(hoje)}`).first();
  assert.equal((await show.locator('.pauta-producao').textContent()).replace(/\s+/g, ' ').trim(), '2 artes');
  assert.equal(await show.locator('.marca-texto').count(), 1);
  // na Entrada, a etapa e a falta do designer
  const novela = cardDe(celula(p, 'Ana Ribeiro', hoje), 'Novela Sol');
  assert.equal((await novela.locator('.pauta-producao').textContent()).trim(), 'Entrada · sem designer');
  const bolinha = (l) => l.locator('.pauta-nome-com-versoes > .bolinha-estado').evaluate((e) => ({ estado: e.dataset.estado, cor: getComputedStyle(e).backgroundColor, anel: getComputedStyle(e).boxShadow, w: getComputedStyle(e).width, raio: getComputedStyle(e).borderRadius }));
  const tinta3 = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--tinta3)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
  assert.deepEqual(await bolinha(novela), { estado: 'entrada', cor: tinta3, anel: 'none', w: '6px', raio: '50%' }, 'entrada: a bolinha neutra da agenda');
  assert.equal((await bolinha(show)).estado, 'entregue');
  // o hover da agenda (#162): o realce, sem sublinhado, e nada muda de lugar nem aparece
  const noLugar = () => show.evaluate((e) => [...e.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).map((r) => [r.x, r.y, r.width].map(Math.round).join()).join(' '));
  const parada = await noLugar();
  await show.hover();
  await p.waitForTimeout(250);
  assert.equal(await noLugar(), parada, 'o mouse em cima não muda nada de lugar');
  assert.equal(await show.locator('.pauta-texto').evaluate((e) => getComputedStyle(e).textDecorationLine), 'none', 'sem sublinhado no hover');
  assert.deepEqual(await unhas(p.locator('.pauta-sanfona')), [], 'a sanfona sem unha');

  // um clique abre o card aberto universal (#233), o mesmo das Produções, crescendo do card
  await show.locator('.pauta-claquete-botao').click();
  const ficha = p.getByRole('dialog', { name: new RegExp(`^Show da Tarde ${diaMes(hoje)}`) });
  await ficha.waitFor();
  await ficha.locator('.cu-corpo-do-card').waitFor();
  await p.waitForTimeout(400);
  // cada card tem a linha dele: o card não troca de praça, só diz a dele
  assert.equal(await ficha.locator('.cu-cab-ficha [role="radio"]').count(), 0, 'sem a troca de praça');
  assert.match(await ficha.locator('.cu-linha .cu-praca').textContent(), /G5/);
  // a claquete da Edição abre o card da edição para qualquer um: o editor na ficha, sem a seção Edição
  assert.equal(await ficha.locator('.cu-secao[data-secao="edicao"]').count(), 0, 'o card da edição');
  assert.equal(await ficha.locator('.cu-cab-ficha .cu-par', { hasText: 'Editor' }).count(), 1, 'o editor na ficha');
  await semCheckVerde(p, 'o card');
  assert.deepEqual(await unhas(ficha), [], 'o card: sem unha');
  await capturar(p, `03-ficha-${nome}`, false);
  await p.keyboard.press('Escape');
  await fechou(p);
  assert.equal(await p.evaluate(() => document.activeElement?.className), 'pauta-claquete-botao');
  // o clique direito: "Dar um apelido" abre o card com o título já no campo do apelido
  await show.click({ button: 'right' });
  const menu = p.getByRole('menu', { name: `A claquete Show da Tarde ${diaMes(hoje)}` });
  await menu.waitFor();
  await menu.getByRole('menuitem', { name: 'Dar um apelido' }).click();
  const comCampo = p.getByRole('dialog');
  await comCampo.getByRole('textbox', { name: 'Apelido da claquete' }).waitFor();
  await comCampo.getByRole('textbox', { name: 'Apelido da claquete' }).press('Escape');
  await comCampo.getByRole('button', { name: 'Fechar a Produção' }).click();
  await fechou(p);

  // a busca: a lupa no lugar de todas (#209), por claquete, atração e editor, na semana à vista e nas vizinhas
  {
    await semCheckVerde(p, 'a Pauta');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'a Pauta: sem letra à mão nem texto torto (#262)');
    assert.deepEqual(await rolagemNosCantos(p), [], '#254, a barra fora do canto');
  }
  await p.keyboard.press('/');
  await p.keyboard.type('esporte antigo');
  const achados = p.locator('.pauta-achados');
  await achados.waitFor();
  await p.waitForFunction(() => document.querySelector('.pauta-achados .pauta-texto') && !document.querySelector('.pauta-achados .saindo'));
  assert.deepEqual(await textos(achados.locator('.pauta-texto')), [`Esporte Antigo ${diaMes(mais(anterior, 3))}`], 'achou na semana anterior');
  assert.deepEqual(await textos(achados.locator('.pauta-achado .cu-nome')), ['Ana']);
  await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('carla');
  await p.waitForFunction(() => document.querySelectorAll('.pauta-achados .pauta-item').length === 7);
  const vagaDaBusca = async (reduzido) => {
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      for (const e of document.querySelectorAll('[data-medir]')) e.removeAttribute('data-medir');
      const achados = [...document.querySelectorAll('.pauta-achados .pauta-achado')].filter((a) => !a.closest('.saindo'));
      const fica = achados.find((a) => /show da tarde/i.test(a.textContent) && /\bSP\b/.test(a.textContent));
      const sai = achados.find((a) => a !== fica && a.closest('.pauta-achados-dia') === fica?.closest('.pauta-achados-dia')) ?? achados.find((a) => a !== fica);
      sai.setAttribute('data-medir', 'sai');
      fica?.setAttribute('data-medir', 'fica');
    });
    const medida = await movimentoDaVaga(p, { item: '[data-medir="sai"]', vizinho: '[data-medir="fica"]', acao: () => p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('show tarde sp'), filmar: GRAVACOES && nome === 'claro' ? join(GRAVACOES, `pauta-busca${reduzido ? '-reduzido' : ''}`) : '' });
    assert.deepEqual(vagaSemSalto(medida, { reduzido }), [], `#261, a busca da Pauta${reduzido ? ' (movimento reduzido)' : ''}`);
  };
  if (nome === 'claro') {
    await vagaDaBusca(false);
    await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('carla');
    await p.waitForFunction(() => document.querySelectorAll('.pauta-achados .pauta-item').length === 7);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await vagaDaBusca(true);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
  }
  await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('show tarde sp');
  await p.waitForFunction(() => document.querySelectorAll('.pauta-achados .pauta-item').length === 1);
  await capturar(p, `04-busca-${nome}`, false);
  await achados.locator('.pauta-claquete-botao').click();
  await p.getByRole('dialog').locator('.cu-linha .cu-praca').filter({ hasText: 'SP' }).waitFor();
  await p.keyboard.press('Escape');
  await fechou(p);
  await p.getByRole('searchbox', { name: 'Buscar na pauta' }).press('Escape');
  await achados.waitFor({ state: 'detached' });

  // o interruptor do código das versões, na própria Pauta
  const interruptor = p.getByRole('switch', { name: 'Mostrar o código das versões' });
  assert.equal(await interruptor.getAttribute('aria-checked'), 'true');
  await interruptor.click();
  await p.waitForFunction(() => !document.querySelector('.pauta-sanfona .sufixo-versoes'));
  await interruptor.click();
  await itemDo('Jogo Final').locator('.sufixo-versoes').waitFor();

  // a semana anterior e a próxima: o endereço muda e a sanfona também
  await p.getByRole('button', { name: 'Semana anterior' }).click();
  await p.locator(`.sanfona-dia[data-dia="${anterior}"]`).waitFor();
  // o dia da semana aberto continua o mesmo: a coluna larga não muda de lugar
  const naAnterior = mais(hoje, -7);
  assert.equal(hash(p), `#/pauta/dia/${naAnterior}`);
  assert.equal(await p.locator('.sanfona-dia.aberto').getAttribute('data-dia'), naAnterior);
  assert.equal(await p.locator('.sanfona-rotulo.hoje').count(), 0);
  await p.locator('.pauta-semana .voltar-hoje:not(.fora)').waitFor();
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.locator(`.sanfona-dia[data-dia="${segunda}"]`).waitFor();
  assert.equal(hash(p), '#/pauta');
  await p.locator('.pauta-semana .voltar-hoje:not(.fora)').waitFor({ state: 'detached' });
  // a próxima semana ainda sem pauta: o dia diz que não há nada
  await p.keyboard.press('ArrowRight');
  await p.locator('.pauta-vazia').waitFor();
  assert.equal(hash(p), `#/pauta/dia/${mais(hoje, 7)}`);
  await p.locator('.pauta-semana .voltar-hoje').click();
  await p.locator(`.sanfona-dia[data-dia="${segunda}"]`).waitFor();
  await p.goBack();
  await p.locator('.pauta-vazia').waitFor();
  assert.equal(hash(p), `#/pauta/dia/${mais(hoje, 7)}`);
  // o endereço do dia aberto direto (e recarregado)
  await p.goto(`${url}#/pauta/dia/${mais(anterior, 3)}`);
  await p.locator(`.sanfona-dia.aberto[data-dia="${mais(anterior, 3)}"]`).waitFor();
  await p.reload();
  await p.locator(`.sanfona-dia.aberto[data-dia="${mais(anterior, 3)}"]`).waitFor();
  await semRolagemDeLado(p, `computador ${nome}`);
  assert.deepEqual(erros, [], `computador ${nome}: erros na página`);
  assert.deepEqual(aoTrello, [], 'nada vai ao Trello');
  await ctx.close();
  console.log(`ok: computador ${nome}: a sanfona com hoje aberto (a data e a Conta só no cabeçalho), os turnos, os Ausentes no fim e os Designers do dia; a claquete, a ficha, o apelido, a busca, o código e as semanas`);
}

/** Quem monta a pauta vê a semana assim que ela chega, com o lugar do Para escalar guardado em cima: a lista que demora não
    segura nem empurra os dias. Na busca, as palavras valem em qualquer ordem; o fundo do cabeçalho vai até onde o painel do dia
    espiado pode chegar. */
async function aAberturaDeQuemMonta(navegador, url) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport }, 'pauta', null, CHEFE);
    const claquetes = ['Festa da Vila 22/12', 'Novela Sol 22/12 SP', 'Show da Tarde 22/12'].map((claquete, i) => ({ claquete, chave: `pe-${i}`, pracas: [i === 1 ? 'SP' : 'G5'], etapa: 'entrada', producoes: [`pe-${i}`] }));
    let chegou = Promise.resolve();
    await ctx.route('**/api/pauta/para-escalar', async (r) => (await chegou, r.fulfill({ json: { comDia: [], claquetes } }).catch(() => undefined)));
    await p.reload();
    const lista = p.locator('.pauta-para-escalar .coluna-producao');
    await lista.first().waitFor();
    // da segunda vez, a Pauta lembra a altura da lista, que agora demora
    let soltar;
    chegou = new Promise((ok) => (soltar = ok));
    await p.reload();
    await p.locator('.pauta-sanfona').waitFor();
    assert.equal(await lista.count(), 0, 'a semana aparece antes da lista');
    await p.waitForTimeout(600);
    const topo = () => p.locator('.pauta-sanfona').evaluate((e) => Math.round(e.getBoundingClientRect().top));
    const antes = await topo();
    await p.evaluate(() => {
      window.lugares = new Set();
      const ver = () => (window.lugares.add(Math.round(document.querySelector('.pauta-sanfona').getBoundingClientRect().top)), requestAnimationFrame(ver));
      ver();
    });
    soltar();
    await lista.first().waitFor();
    await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(() => [...window.lugares]), [antes], `${viewport.width}: a lista que chega não empurra a semana`);
    // a busca por palavras, em qualquer ordem
    await p.keyboard.press('/');
    await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('sol sp novela');
    await lista.nth(1).waitFor({ state: 'detached' });
    assert.match(await lista.innerText(), /Novela Sol 22\/12 SP/, `${viewport.width}: a busca acha as palavras em qualquer ordem`);
    if (viewport.width === 1440) {
      const [esquerda, direita, semana] = await p.evaluate(() => {
        const fundos = [...document.querySelectorAll('.sanfona-cab-fundo')].map((e) => e.getBoundingClientRect());
        return [fundos[0].left, fundos.at(-1).right, document.documentElement.clientWidth];
      });
      assert.ok(esquerda <= 12 && direita >= semana - 12, `o fundo do cabeçalho preso cobre até onde o painel vai (${esquerda} a ${direita} de ${semana})`);
    }
    assert.deepEqual(erros, [], `${viewport.width}: erros na página`);
    await ctx.close();
  }
  console.log('ok: quem monta a pauta: a semana não espera o Para escalar, e a lista que chega não a empurra; a busca por palavras em qualquer ordem');
}

/**
 * A espiada no computador (#378): com o mouse parado sobre um dia fechado, um anel se fecha em volta da conta em 1 s e o
 * dia abre por cima dos vizinhos, sem mudar nenhuma coluna de lugar; fecha ao sair, ao ir ao dia fixo e com o Esc; o
 * clique fixa.
 */
async function aEspiada(navegador, url) {
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, 'pauta', null, CARLA, AS_15_30);
    await comFora(ctx);
    await p.locator('.pauta-sanfona').waitFor();
    const outro = diasDe(segunda).find((d) => d !== hoje);
    const espiar = async () => {
      // depois do Esc, a parada só vale de novo quando o mouse anda; e a grade assenta antes de medir
      await p.mouse.move(5, 5);
      await p.waitForTimeout(600);
      const caixa = await p.locator(`.sanfona-dia[data-dia="${outro}"] .sanfona-fechado`).boundingBox();
      await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + 40);
      await p.mouse.move(caixa.x + caixa.width / 2 + 1, caixa.y + 41);
    };
    const colunas = () => p.locator('.sanfona-dia').evaluateAll((ds) => ds.map((d) => [d.getBoundingClientRect().left, d.getBoundingClientRect().width].map(Math.round).join()));
    const espiado = p.locator(`.sanfona-dia.espiando[data-dia="${outro}"]`);
    const anel = p.locator(`.sanfona-dia[data-dia="${outro}"] .sanfona-anel`);
    // de passagem, nada aparece; parado, o anel corre antes de o dia abrir
    await espiar();
    const antes = await colunas();
    await p.waitForTimeout(100);
    assert.equal(await anel.getAttribute('data-fase'), null, 'de passagem, nem o anel');
    await p.waitForFunction((d) => document.querySelector(`.sanfona-dia[data-dia="${d}"] .sanfona-anel[data-fase="conta"]`), outro);
    assert.equal(await p.locator('.sanfona-dia.espiando').count(), 0, 'com o anel correndo, o dia ainda não abriu');
    await espiado.waitFor();
    assert.equal((await espiado.locator('.sanfona-espiada-cab span').textContent()).trim(), 'clique para fixar');
    assert.deepEqual(await colunas(), antes, 'nenhuma coluna muda de lugar nem de largura');
    const painelDele = await espiado.locator('.sanfona-espiada').boundingBox();
    assert.ok(painelDele.x >= 0 && painelDele.x + painelDele.width <= 1440, `o painel inteiro na janela (${JSON.stringify(painelDele)})`);
    // o painel diz o dia dele; os cabeçalhos da semana não se repetem
    const vista = await datasAVista(p);
    assert.deepEqual(semRepetir(vista.datas), [], `nenhuma data duplicada na espiada (${JSON.stringify(vista)})`);
    await capturar(p, `09-espiada-${nome}`, false);
    // o Esc fecha
    await p.keyboard.press('Escape');
    await espiado.waitFor({ state: 'detached' });
    // sair da sanfona fecha
    await espiar();
    await espiado.waitFor();
    await p.mouse.move(5, 5, { steps: 4 });
    await espiado.waitFor({ state: 'detached' });
    // ir ao dia fixo fecha
    await espiar();
    await espiado.waitFor();
    await p.waitForTimeout(600);
    const fixo = await p.locator('.sanfona-dia.aberto .sanfona-aberto').boundingBox();
    await p.mouse.move(fixo.x + 40, fixo.y + 60);
    await espiado.waitFor({ state: 'detached' });
    // o clique na espiada fixa o dia
    await espiar();
    await espiado.waitFor();
    await espiado.locator('.sanfona-espiada-cab').click();
    await p.locator(`.sanfona-dia.aberto[data-dia="${outro}"]`).waitFor();
    assert.equal(hash(p), `#/pauta/dia/${outro}`);
    assert.equal(await p.locator('.sanfona-dia.espiando').count(), 0);
    // o clique no corpo de um dia fechado também fixa
    await p.locator(`.sanfona-dia[data-dia="${hoje}"] .sanfona-fechado`).click();
    await p.locator(`.sanfona-dia.aberto[data-dia="${hoje}"]`).waitFor();
    assert.deepEqual(erros, [], `espiada ${nome}: erros na página`);
    await ctx.close();
  }
  console.log('ok: a espiada (#378): o mouse parado corre o anel e abre o dia por cima, sem mexer nas colunas; fecha com o Esc, ao sair e ao ir ao dia fixo; o clique fixa');
}

/**
 * O tablet (#378): o seletor do celular no alto, preso ao rolar, com cada célula exatamente em cima da coluna do seu
 * dia (a mesma largura e a mesma borda, ±1 px), medido em 820, 1024 e 1180 px, com hoje aberto e com outro dia; sem
 * cabeçalho de coluna e sem espiada; nenhuma data ou Conta duplicada.
 */
async function noTablet(navegador, url) {
  for (const largura of [820, 1024, 1180]) {
    for (const tema of esquemasDaRodada()) {
      const nome = `tablet-${largura}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: largura, height: 900 }, colorScheme: tema, hasTouch: true }, 'pauta', null, CARLA, AS_15_30);
      await comFora(ctx);
      await p.locator('.pauta-sanfona.sanfona-tablet').waitFor();
      for (const dia of [hoje, diasDe(segunda).find((d) => d !== hoje)]) {
        await abrirODia(p, dia);
        await p.waitForTimeout(600);
        const r = await p.evaluate(() =>
          [...document.querySelectorAll('.sanfona-celula')].map((c) => {
            const col = document.querySelector(`.sanfona-dia[data-coluna-dia="${c.dataset.dia}"]`);
            const a = c.getBoundingClientRect();
            const k = col.getBoundingClientRect();
            return { dia: c.dataset.dia, escolhido: c.getAttribute('aria-selected'), dl: Math.abs(a.left - k.left), dr: Math.abs(a.right - k.right), w: Math.round(a.width) };
          }),
        );
        assert.equal(r.length, 7, `${nome}: as 7 células`);
        const ruins = r.filter((x) => x.dl > 1 || x.dr > 1);
        assert.deepEqual(ruins, [], `${nome}, ${dia}: cada célula em cima da coluna do seu dia (±1 px)`);
        const escolhida = r.find((x) => x.escolhido === 'true');
        assert.equal(escolhida.dia, dia);
        assert.ok(r.every((x) => x === escolhida || x.w < escolhida.w), `${nome}: a escolhida alarga junto (${r.map((x) => x.w)})`);
        console.log(`  ${largura}px ${dia === hoje ? 'hoje' : 'outro dia'}: larguras ${r.map((x) => x.w + (x.escolhido === 'true' ? '*' : '')).join(',')}; todas alinhadas (±1 px)`);
      }
      await abrirODia(p, hoje);
      // sem cabeçalho de coluna; a data e a Conta só no seletor
      assert.equal(await p.locator('.sanfona-cab').count(), 0, `${nome}: sem cabeçalho de coluna`);
      const vista = await datasAVista(p);
      assert.deepEqual(semRepetir(vista.datas), [], `${nome}: nenhuma data duplicada`);
      assert.deepEqual(semRepetir(vista.contas), [], `${nome}: nenhuma Conta duplicada`);
      // a Conta em zero fica invisível (o domingo da semana de hoje tem claquetes; a próxima semana, nenhuma)
      // a escolhida no fundo tingido com o fio fino
      assert.notEqual(await p.locator('.sanfona-celula[aria-selected="true"]').evaluate((e) => getComputedStyle(e).boxShadow), 'none');
      // o seletor preso ao rolar
      await p.evaluate(() => scrollTo(0, document.querySelector('.pauta-sanfona').getBoundingClientRect().top + scrollY + 300));
      await p.waitForTimeout(200);
      const topo = await p.locator('.sanfona-celula').first().evaluate((e) => e.getBoundingClientRect().top);
      assert.ok(Math.abs(topo) <= 1, `${nome}: o seletor preso no alto (${topo})`);
      // sem espiada: o mouse parado sobre um dia fechado não abre nada
      const fechado = await p.locator('.sanfona-fechado').first().boundingBox();
      await p.mouse.move(fechado.x + 10, fechado.y + 10);
      await p.waitForTimeout(500);
      assert.equal(await p.locator('.sanfona-dia.espiando').count(), 0, `${nome}: sem espiada`);
      // o Design ao lado da Edição, ou embaixo dela quando o dia não tem largura para as duas
      const m = await p.locator(`${DIA_ABERTO} .pauta-dia-aberto`).evaluate((e) => [...e.querySelectorAll('.pauta-equipe')].map((x) => x.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, fundo: r.bottom })));
      assert.ok(m[1].y >= m[0].fundo || (Math.abs(m[0].y - m[1].y) <= 1 && m[1].x >= m[0].x + m[0].w), `${nome}: as equipes não se cobrem (${JSON.stringify(m)})`);
      await p.evaluate(() => scrollTo(0, 0));
      await semRolagemDeLado(p, nome);
      assert.deepEqual(await unhas(p.locator('.pauta-sanfona')), [], `${nome}: sem unha`);
      assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: a barra fora do canto`);
      await capturar(p, `05-${nome}`);
      // o toque na claquete abre a ficha
      const show = celula(p, 'Bruno Teixeira', hoje).locator('.pauta-claquete-botao', { hasText: `Show da Tarde ${diaMes(hoje)}` }).first();
      await show.scrollIntoViewIfNeeded();
      await show.tap();
      await painel(p).waitFor();
      await p.getByRole('button', { name: 'Fechar a Produção' }).tap();
      await fechou(p);
      assert.deepEqual(erros, [], `${nome}: erros na página`);
      await ctx.close();
    }
  }
  console.log('ok: tablet (820, 1024 e 1180 px): o seletor preso no alto, cada célula em cima da coluna do seu dia (±1 px), sem cabeçalho e sem espiada, nada duplicado');
}

/** O celular (#378): o seletor preso no alto e só o dia escolhido, sem cabeçalho de data; o toque abre o aviso e a
    ficha na tela toda. */
async function noCelular(navegador, url, tema) {
  const { deviceScaleFactor, ...opcoes } = devices['iPhone 13'];
  const nome = `celular-${tema === 'dark' ? 'escuro' : 'claro'}`;
  const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, 'pauta', null, CARLA, AS_15_30);
  await comFora(ctx);
  assert.equal(await fundoEscuro(p), tema === 'dark');
  await p.locator('.pauta-sanfona.sanfona-celular').waitFor();
  await semRolagemDeLado(p, nome);
  // só o dia escolhido, sem cabeçalho de data
  assert.equal(await p.locator('.sanfona-dia, .sanfona-cab').count(), 0, `${nome}: só o dia escolhido`);
  assert.equal(await p.locator('.sanfona-so-o-dia').getAttribute('data-dia'), hoje);
  assert.equal(await p.locator('.sanfona-celula').count(), 7);
  assert.equal(await p.locator('.sanfona-celula[aria-selected="true"]').getAttribute('data-dia'), hoje);
  const vista = await datasAVista(p);
  assert.deepEqual(semRepetir(vista.datas), [], `${nome}: nenhuma data duplicada`);
  assert.deepEqual(semRepetir(vista.contas), [], `${nome}: nenhuma Conta duplicada`);
  // o Design embaixo da Edição; os Ausentes no fim da coluna da equipe
  const m = await p.locator('.sanfona-so-o-dia .pauta-equipe').evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).map((r) => ({ y: r.y, fundo: r.bottom })));
  assert.ok(m[1].y >= m[0].fundo, `${nome}: o Design embaixo da Edição (${JSON.stringify(m)})`);
  assert.ok(await p.locator('.sanfona-so-o-dia .pauta-ausentes').evaluate((e) => !e.nextElementSibling));
  // o seletor preso ao rolar
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(200);
  assert.ok(Math.abs(await p.locator('.sanfona-seletor').evaluate((e) => e.getBoundingClientRect().top)) <= 1, `${nome}: o seletor preso no alto`);
  assert.deepEqual(await unhas(p.locator('.pauta-sanfona')), [], `${nome}: sem unha`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: a barra fora do canto`);
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, `06-${nome}`);
  // o toque numa célula troca o dia
  const outro = diasDe(segunda).find((d) => d !== hoje);
  await p.locator(`.sanfona-celula[data-dia="${outro}"]`).tap();
  await p.locator(`.sanfona-so-o-dia[data-dia="${outro}"]`).waitFor();
  assert.equal(hash(p), `#/pauta/dia/${outro}`);
  await p.locator(`.sanfona-celula[data-dia="${hoje}"]`).tap();
  await p.locator(`.sanfona-so-o-dia[data-dia="${hoje}"]`).waitFor();
  // o toque abre o aviso; outro toque fora fecha
  const botao = celula(p, 'Carla Duarte', hoje).locator('.pauta-aviso-botao');
  await botao.scrollIntoViewIfNeeded();
  await botao.tap();
  await p.locator('.pauta-aviso-balao').waitFor();
  assert.match(await p.locator('.pauta-aviso-balao').textContent(), /Redator vem acompanhar a edição/);
  await p.locator('.pauta-cabeca h1').tap();
  await p.locator('.pauta-aviso-balao').waitFor({ state: 'detached' });
  // o toque na claquete abre a ficha na tela toda
  const show = celula(p, 'Bruno Teixeira', hoje).locator('.pauta-claquete-botao', { hasText: `Show da Tarde ${diaMes(hoje)}` }).first();
  await show.scrollIntoViewIfNeeded();
  await show.tap();
  await painel(p).waitFor();
  await p.waitForTimeout(400);
  const r = await painel(p).evaluate((e) => ({ largura: e.getBoundingClientRect().width, cabe: e.scrollWidth <= innerWidth + 1, tela: innerWidth }));
  assert.ok(r.cabe && Math.abs(r.largura - r.tela) <= 1, `${nome}: a ficha ocupa a tela toda (${JSON.stringify(r)})`);
  await p.getByRole('button', { name: 'Fechar a Produção' }).tap();
  await fechou(p);
  assert.deepEqual(erros, [], `${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: ${nome}: o seletor preso no alto e só o dia escolhido; o toque troca o dia, abre o aviso e a ficha na tela toda`);
}

/**
 * A rolagem e o dia vazio (#378):
 * - só a página rola: nenhum bloco de dentro da Pauta prende a rolagem, e o cabeçalho do dia (ou o seletor) fica à vista;
 * - o dia vazio fechado fica sem texto; aberto, o "Nada na pauta deste dia." só em hoje e nos dias que vêm.
 */
async function aAlturaEOVazio(navegador, url) {
  for (const [onde, opcoes] of [
    ['computador', { viewport: { width: 1440, height: 500 } }],
    ['tablet', { viewport: { width: 1024, height: 500 }, hasTouch: true }],
    ['celular', { viewport: { width: 390, height: 500 }, hasTouch: true, isMobile: true }],
  ]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes, 'pauta', null, CARLA, AS_15_30);
    await comFora(ctx);
    await p.locator(`${DIA_ABERTO} .cartao-com-fios`).first().waitFor();
    await p.waitForTimeout(500);
    await p.locator('.pauta-sanfona').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY + 200));
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => ({
      presas: [...document.querySelectorAll('.pauta-sanfona, .pauta-sanfona *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => e.className),
      rolou: scrollY,
      cabeca: (document.querySelector('.sanfona-dia.aberto .sanfona-cab') ?? document.querySelector('.sanfona-celula[aria-selected="true"]')).getBoundingClientRect().top,
    }));
    assert.ok(m.rolou > 200, `${onde}: a página rola (${JSON.stringify(m)})`);
    assert.deepEqual(m.presas, [], `${onde}: nenhum bloco prende a rolagem`);
    assert.ok(m.cabeca >= -1 && m.cabeca < 60, `${onde}: a data do dia à vista (${JSON.stringify(m)})`);
    assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
    await capturar(p, `10-rolada-${onde}`, false);
    assert.deepEqual(erros, [], `${onde}: erros na página`);
    await ctx.close();
  }

  // o dia vazio
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, { tela: 'pauta-da-semana', id: anterior }, null, CARLA);
  await p.locator(`.sanfona-dia[data-dia="${anterior}"]`).waitFor();
  await p.waitForTimeout(500);
  // um dia da semana anterior sem nada (sem a Conta no cabeçalho)
  const vazioPassado = await p.locator('.sanfona-dia:not(.aberto)').evaluateAll((ss) => ss.filter((s) => !s.querySelector('.sanfona-cab .prod-conta')).map((s) => s.dataset.dia)[0]);
  assert.ok(vazioPassado, 'há um dia vazio na semana anterior');
  const fechadoPassado = p.locator(`.sanfona-dia[data-dia="${vazioPassado}"] .sanfona-fechado`);
  assert.equal((await fechadoPassado.textContent()).trim(), '', 'o dia que passou, vazio, sem texto');
  await abrirODia(p, vazioPassado);
  const abertoPassado = p.locator(`${DIA_ABERTO}[data-coluna-dia="${vazioPassado}"]`);
  assert.equal(await abertoPassado.locator('.pauta-vazia').count(), 0, 'o dia que passou, aberto e vazio, sem texto');
  assert.equal(await abertoPassado.locator('.vazio-a-mao').count(), 0);
  // a próxima semana, sem nada: os fechados sem texto e o aberto com "Nada na pauta deste dia."
  await p.goto(`${url}#/pauta/semana/${proxima}`);
  await p.locator(`.sanfona-dia.aberto[data-dia="${proxima}"]`).waitFor();
  await p.locator(`${DIA_ABERTO} .pauta-vazia`).waitFor();
  assert.deepEqual(await textos(p.locator('.sanfona-fechado')), Array(6).fill(''));
  // hoje, quando vazio, também diz (a regra pura cobre; aqui, hoje tem pauta)
  await capturar(p, '11-vazio-proxima', false);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: só a página rola (o cabeçalho ou o seletor à vista) e o dia vazio (sem texto fechado; aberto, só hoje e os que vêm dizem que não há nada)');
}

/**
 * Quem vê a claquete sem editor (#172): a coordenação (marcada por um administrador), na lista Para escalar do alto, e os
 * editores (a Carla), no painel do dia; a Lia e a designer (a Dora), não.
 */
async function oSobrouPorPerfil(navegador, url, api) {
  const marcar = await fetch(`${api}/cadastros/coordenacao`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CHEFE }, body: JSON.stringify({ email: COORD }) });
  assert.equal(marcar.status, 200, 'a coordenação marcada');
  const ve = {};
  for (const [quem, email] of [['coordenação', COORD], ['editora', CARLA], ['designer', DORA], ['sem perfil', LIA]]) {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, 'pauta', null, email);
    await p.locator(`${DIA_ABERTO} .cartao-com-fios`).first().waitFor();
    const sobrou = quem === 'coordenação' ? p.locator('.pauta-para-escalar .coluna-claquete', { hasText: SOBROU }) : coluna(p, 'sem editor');
    ve[quem] = await sobrou.count();
    assert.equal(await p.locator('.pauta-painel').count(), quem === 'editora' ? 1 : 0, `${quem}: o painel do dia`);
    assert.equal(await p.locator('.pauta-para-escalar').count(), quem === 'coordenação' ? 1 : 0, `${quem}: a lista do alto`);
    if (quem === 'editora') assert.match((await textos(sobrou)).join(), new RegExp(`^Para escalar1.*${SOBROU}`));
    // a Conta do dia conta o que sobrou só para quem o vê
    const conta = Number((await p.locator(`.sanfona-dia[data-dia="${hoje}"] .sanfona-cab .prod-conta`).textContent()).trim());
    assert.equal(conta, 8 + (ve[quem] ? 1 : 0), `${quem}: a Conta de hoje`);
    if (CAPTURAS && quem !== 'editora') await capturar(p, `00-sobrou-${quem.replace(/\s+/g, '-')}`, false);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // o que sobrou é a claquete sem editor que casa com uma Produção; a CALHAUS (tarefa) ficou de fora (#199)
  assert.deepEqual(ve, { coordenação: 1, editora: 1, designer: 0, 'sem perfil': 0 });
  console.log('ok: a claquete sem editor (na lista, no painel do dia e na Conta) só para a coordenação e os editores; a designer e quem não tem perfil não veem');
}

/**
 * A info (#172): a instrução para o editor sai da lista (não é tarefa) e fica escondida num balão. A da claquete, no
 * canto do card; a que não tem claquete antes, no alto da posição. Com info, o balão é cheio e laranja; o clique abre o
 * texto ali mesmo (sem abrir a ficha), e Esc, outro clique ou um clique fora fecham.
 */
async function aInfoNoBalao(navegador, url) {
  for (const [onde, opcoes] of [
    ['computador', { viewport: { width: 1440, height: 1000 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ]) {
    for (const tema of esquemasDaRodada()) {
      const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { tela: 'pauta-da-semana', id: DEPOIS });
      await p.locator(`${DIA_ABERTO}[data-coluna-dia="${DEPOIS}"]`).waitFor();
      const otto = celula(p, 'Otto Lemos', DEPOIS);
      // a instrução não é item da lista nem "tarefa"
      const daLista = await textos(otto.locator('.pauta-texto'));
      assert.ok(daLista.length === 1 && daLista[0].startsWith('Atração 2(Prologo)'), `${nome}: só a claquete na lista (${daLista})`);
      assert.equal(await otto.locator('.pauta-producao', { hasText: 'tarefa' }).count(), 0);
      const card = cardDe(otto, 'Atração 2');
      const botao = card.locator('.balao-info-botao');
      assert.equal(await botao.getAttribute('aria-expanded'), 'false');
      assert.equal(await card.locator('.balao-info-texto').count(), 0, `${nome}: a info escondida`);
      const ultra = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--ultra)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
      assert.equal(await botao.evaluate((b) => getComputedStyle(b).color), ultra, `${nome}: com info, o balão laranja`);
      assert.equal(await botao.locator('path').getAttribute('fill'), 'currentColor', `${nome}: o balão cheio`);
      await botao.scrollIntoViewIfNeeded();
      await botao.click();
      await card.locator('.balao-info-texto').waitFor();
      assert.equal(await botao.getAttribute('aria-expanded'), 'true');
      assert.deepEqual(await textos(card.locator('.balao-info-texto p')), ['TRANSFORMAR DA A B']);
      assert.equal(await p.locator('.card-aberto').count(), 0, `${nome}: o balão não abre a ficha`);
      await p.waitForTimeout(300);
      await capturar(p, `08-info-${nome}`, false);
      // Esc fecha
      await p.keyboard.press('Escape');
      await card.locator('.balao-info-texto').waitFor({ state: 'detached' });
      // na ficha, a info da claquete vai nos avisos (a observação do produtor do mock-up), mais clara e com um fio
      await card.locator('.pauta-claquete-botao').click();
      const info = p.locator('.cu-avisos-da-pauta .pauta-ficha-info');
      await info.waitFor();
      assert.equal((await info.textContent()).replace(/\s+/g, ' ').trim(), 'info da coordenação · sobre esta claqueteTRANSFORMAR DA A B');
      await info.scrollIntoViewIfNeeded();
      assert.deepEqual(await unhas(p.locator('.cu-avisos-da-pauta')), [], `${nome}: a info na ficha sem unha`);
      await capturar(p, `08-info-na-ficha-${nome}`, false);
      await p.keyboard.press('Escape');
      await fechou(p);
      // a info sem claquete antes: no alto da posição
      const igor = celula(p, 'Igor Matos', DEPOIS);
      assert.equal(await igor.locator('.pauta-texto', { hasText: 'REDATOR' }).count(), 0);
      const daPosicao = igor.locator('.pauta-turno-editor-meta .balao-info-botao.tem');
      await daPosicao.scrollIntoViewIfNeeded();
      await daPosicao.click();
      await igor.locator('.pauta-turno-editor-meta .balao-info-texto').waitFor();
      assert.deepEqual(await textos(igor.locator('.balao-info-texto p')), ['REDATOR VAI ACOMPANHAR']);
      // um clique fora fecha
      await p.locator('.pauta-cabeca h1').click();
      await igor.locator('.balao-info-texto').waitFor({ state: 'detached' });
      await semRolagemDeLado(p, nome);
      assert.deepEqual(erros, [], `${nome}: erros na página`);
      await ctx.close();
    }
  }
  console.log('ok: a info (#172): fora da lista, no balão da claquete ou da posição; laranja e cheio; o clique abre ali mesmo, Esc e o clique fora fecham (computador e celular, claro e escuro)');
}

/** No celular, a entrada da pauta é só o ícone, e cabe no topo. Pela Carla (editora): no celular, o topo só mostra os
    caminhos que o papel usa (#269), e a Pauta não é do papel da Lia (designer). */
async function entradaNoCelular(navegador, url) {
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const { ctx, p, erros } = await abrir(navegador, url, iphone, '', null, CARLA);
  const entrada = p.locator('.barra-topo .topo-pauta');
  await entrada.waitFor();
  assert.equal(await entrada.locator('.caminho-nome').isVisible(), false, 'no celular, só o ícone');
  await semRolagemDeLado(p, 'o topo no celular');
  await entrada.tap();
  await p.locator('.pauta-sanfona').waitFor();
  assert.equal(hash(p), '#/pauta');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: celular: a entrada no topo (o ícone) abre a pauta');
}

/* ---------- o Dia (#97) e o "Minha pauta" (#162) ---------- */
/** 15:30 de hoje em São Paulo: a Ana (06:00–15:00) já saiu, o Bruno (14:00–22:53) está no ar, a Carla entra às 22:00. */
const AS_15_30 = new Date(sp(hoje, '15:30'));

/** #332: os horários, a ilha e os turnos na Inter (a regra do #264: a mono é só para a claquete). */
async function naInter(p, seletores, onde) {
  for (const seletor of seletores) {
    const fams = await p.locator(seletor).evaluateAll((els) => els.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()));
    assert.ok(fams.length > 0, `${onde}: ${seletor} na tela`);
    assert.ok(fams.every((f) => /inter/i.test(f)), `${onde}: ${seletor} na Inter (${fams.join(', ')})`);
  }
}

/** O dia da Carla (editora, com o e-mail no cadastro): o "Minha pauta" em cima da Edição, os turnos, quem está no turno
    agora, o que ficou sem editor, os Ausentes e o Design. */
async function oDia(navegador, url, tema, teable, api, app) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema }, 'pauta', null, CARLA, AS_15_30);
  await p.locator('.pauta-sanfona').waitFor();

  // o "Minha pauta" de hoje, o primeiro cartão da Edição, sem a data (ela fica só na sanfona)
  const minha = p.locator('.pauta-minha');
  assert.equal((await minha.locator('h4').textContent()).trim(), 'Minha pauta');
  assert.ok(await minha.evaluate((e) => e === e.closest('.pauta-equipe').querySelector('.cartao-com-fios')), 'o primeiro cartão da Edição');
  assert.equal(await minha.locator('.cu-pessoa.voce').count(), 1);
  assert.equal((await minha.locator('.pauta-horario').textContent()).trim(), '22h às 6h');
  assert.equal((await minha.locator('.pauta-turno-editor-meta > span').first().textContent()).trim(), 'VDI 5 · madrugada · G5');
  assert.equal((await minha.locator('.pauta-aviso-botao').textContent()).replace(/\s+/g, ' ').trim(), '⚑ 1');
  assert.deepEqual(await textos(minha.locator('.pauta-texto')), [`Festa da Vila(Prologo)${diaMes(mais(hoje, 2))}`]);
  assert.equal((await minha.locator('.pauta-conta-num').textContent()).replace(/\s+/g, ' ').trim(), '0 de 1');
  await naInter(p, ['.pauta-horario', '.pauta-turno-editor-meta'], `dia ${nome}`);

  // os turnos de hoje, sem a Carla (ela está em cima), e o que ficou sem editor (a Carla é editora)
  const dia = p.locator(`${DIA_ABERTO}[data-coluna-dia="${hoje}"]`);
  assert.deepEqual(await cabecasDe(dia, 'edicao'), [['Manhã', '2'], ['Tarde', '5']]);
  assert.match((await textos(coluna(p, 'sem editor'))).join(), new RegExp(`^Para escalar1.*${SOBROU}`));
  // no turno agora: a barra embaixo do horário do Bruno, cheia até agora, e o leitor de tela ouve
  const doBruno = coluna(p, 'Bruno Teixeira').locator('.pauta-horario');
  assert.equal((await doBruno.textContent()).trim(), '14h às 22h53, no turno agora');
  const [andou] = await doBruno.locator('.pauta-trilho').evaluateAll((es) => es.map((e) => parseFloat(e.style.getPropertyValue('--andou'))));
  assert.ok(Math.abs(andou - (90 / 533) * 100) < 1, `a barra cheia até agora (${andou})`);
  assert.equal(await coluna(p, 'Ana Ribeiro').locator('.pauta-trilho').count(), 0, 'a Ana já saiu: sem a barra');
  // a ilha de cada editor e o aviso de dois editores na mesma sala (a regra do Montar)
  assert.equal((await coluna(p, 'Bruno Teixeira').locator('.pauta-turno-editor-meta').textContent()).trim(), 'AVID 30');
  assert.equal((await coluna(p, 'Ana Ribeiro').locator('.pauta-ilha-dividida').textContent()).replace(/\s+/g, ' ').trim(), 'AVID 22 também com Davi Rocha, das 6h às 15h');
  assert.deepEqual(await unhas(coluna(p, 'Ana Ribeiro').locator('.pauta-ilha-dividida')), [], 'a ilha dividida sem unha');
  // o aviso da Carla no ⚑ da linha da ilha
  assert.equal(await coluna(p, 'Carla Duarte').locator('.pauta-turno-editor-meta .pauta-aviso-botao').count(), 1);
  // os Ausentes, a última linha da Edição, com as bolinhas na vertical das dos editores
  const aus = await dia.evaluate((d) => [d.querySelector('[data-equipe="edicao"] .cu-bolinha'), d.querySelector('.pauta-ausentes .cu-bolinha')].map((e) => e.getBoundingClientRect()).map((r) => r.left + r.width / 2));
  assert.ok(Math.abs(aus[0] - aus[1]) <= 1, `os Ausentes na vertical dos editores (${aus})`);
  // o Design: quem fez a arte, com o código das versões no fim do nome
  assert.deepEqual(await doDesigner(dia, 'Dora Lima'), [`Show da Tarde ${diaMes(hoje)}`]);
  assert.deepEqual((await doDesigner(dia, 'Enzo Prado')).sort(), [`Festa da Vila(Prologo)${diaMes(mais(hoje, 2))} (AH)`, `Show da Tarde ${diaMes(hoje)} SP (H)`]);
  await semCheckVerde(p, 'o dia');
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'o dia: sem letra à mão nem texto torto (#262)');
  assert.deepEqual(await rolagemNosCantos(p), [], '#254, a barra fora do canto');
  assert.deepEqual(await unhas(p.locator('.pauta-sanfona')), [], 'o dia sem unha');
  await capturar(p, `07-dia-carla-${nome}`);

  // a ficha da Festa: no card (#233), o editor na ficha da cabeça (#459: o card do editor não tem a seção Edição): a
  // Carla é você; e os avisos da posição
  const festa = cardDe(coluna(p, 'Carla Duarte'), 'Festa da Vila');
  await festa.locator('.pauta-claquete-botao').click();
  await p.locator('.card-aberto .cu-cab-ficha .cu-pessoa.voce', { hasText: 'Carla' }).waitFor();
  assert.equal(await p.locator('.card-aberto .cu-secao[data-secao="edicao"]').count(), 0, 'o card do editor sem a seção Edição');
  assert.match(await p.locator('.pauta-ficha-avisos').textContent(), /para a posição.*Redator vem acompanhar a edição/);
  await p.keyboard.press('Escape');
  await fechou(p);

  // a arte da Festa chega (a carga das Produções e a releitura de cada minuto): a contagem vira para 1 de 1
  const arte = ARTE.find((a) => a.id === 'recArteE2e3');
  arte.fields.status = '["FINALIZADO"]';
  arte.fields.entregue = true;
  arte.fields.data_entrega = sp(hoje, '15:00');
  // com o aviso do Trello desligado aqui (TRELLO_AVISO=0), a releitura do Teable traz a mudança (#375: o recarregar
  // só roda com o PROMeiro vazio)
  arte.lastModifiedTime = new Date().toISOString();
  // (a primeira pode ser a do minuto, que já estava no meio; a segunda lê a mudança)
  await app.relerAProducao();
  assert.ok(await app.relerAProducao(), 'a releitura da produção da arte');
  await p.clock.runFor(61_000);
  await p.waitForFunction(() => document.querySelector('.pauta-minha .pauta-conta-num')?.textContent.replace(/\s+/g, ' ').trim() === '1 de 1');
  assert.equal(await p.locator('.pauta-minha .pauta-conta-bolinhas i.sim').count(), 1);
  arte.fields.status = '["PRODUZINDO"]';
  arte.fields.entregue = false;
  delete arte.fields.data_entrega;
  arte.lastModifiedTime = new Date().toISOString();
  await app.relerAProducao();
  await app.relerAProducao();

  // outro dia pelo cabeçalho: o "Minha pauta" acompanha o dia aberto
  await abrirODia(p, TROCA);
  assert.equal(hash(p), `#/pauta/dia/${TROCA}`);
  assert.deepEqual(await textos(p.locator('.pauta-minha .pauta-texto')), [`Festa da Vila(Prologo)${diaMes(mais(TROCA, 2))}`]);
  await p.locator('.pauta-semana .voltar-hoje:not(.fora)').click();
  await p.locator(`.sanfona-dia.aberto[data-dia="${hoje}"]`).waitFor();
  assert.equal(hash(p), '#/pauta');
  // o dia sem pauta diz que não há nada
  await p.goto(`${url}#/pauta/dia/${mais(proxima, 2)}`);
  await p.locator('.pauta-vazia').waitFor();
  await semRolagemDeLado(p, `dia ${nome}`);
  assert.deepEqual(erros, [], `dia ${nome}: erros na página`);
  assert.deepEqual(aoTrello, [], 'nada vai ao Trello');
  await ctx.close();
  console.log(`ok: computador ${nome}: o "Minha pauta" da Carla (sem a data, com a contagem que vira), os turnos, a barra de quem está no turno, a ilha, o que ficou sem editor, os Ausentes na vertical e o Design`);
}

async function oResumoEACopia(navegador, url, teable) {
  const tela = { viewport: { width: 1440, height: 1000 }, colorScheme: 'light' };
  // a Carla: sem resumo; a releitura a cada minuto relê a pauta
  let { ctx, p, erros } = await abrir(navegador, url, tela, 'pauta', null, CARLA, AS_15_30);
  await p.locator('.pauta-sanfona').waitFor();
  assert.equal(await p.locator('.pauta-resumo').count(), 0);
  // o filtro "Só as minhas" saiu (#162): o "Minha pauta" está no alto
  assert.equal(await p.getByRole('radiogroup', { name: 'Filtro da pauta' }).count(), 0);
  const releu = p.waitForResponse((r) => /\/api\/pauta\/semana/.test(r.url()) && r.ok());
  await p.clock.runFor(61_000);
  await releu;
  assert.deepEqual(await editoresDoDia(p), ['Carla Duarte', 'Ana Ribeiro', 'Bruno Teixeira', 'sem editor']);
  assert.deepEqual(erros, []);
  await ctx.close();

  // a Dora, designer: sem "Com arte minha" (#156), no computador e no celular
  for (const [onde, opcoes] of [['computador', tela], ['celular', devices['iPhone 13']]]) {
    ({ ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: 'light' }, 'pauta', null, DORA));
    await p.locator('.pagina.pauta .pauta-texto').first().waitFor();
    assert.equal(await p.getByText('Com arte minha').count(), 0, `nada de "Com arte minha" (${onde})`);
    assert.deepEqual(erros, [], 'a Dora: erros na página');
    await ctx.close();
  }

  // o administrador vê o resumo discreto: as claquetes sem card e a última alteração
  ({ ctx, p, erros } = await abrir(navegador, url, { ...tela, colorScheme: 'dark' }, 'pauta', null, CHEFE));
  await p.locator('.pauta-sanfona').waitFor();
  const resumo = (await p.locator('.pauta-resumo').textContent()).replace(/\s+/g, ' ');
  // da pauta inteira, com o que ficou fora da tela (#199)
  assert.match(resumo, /^alterada às 08:00 · \d+ sem card$/);
  assert.equal(await p.locator('.pauta-copia').count(), 0);
  // o banco do Teable cai: a página relida mostra a última cópia, com a hora dela
  teable.estado.fora = true;
  try {
    await p.reload();
    await p.locator('.pauta-sanfona').waitFor();
    await p.locator('.pauta-copia').waitFor();
    assert.match(await p.locator('.pauta-copia').textContent(), /O banco do Teable não respondeu: esta é a cópia da pauta das \d{2}:\d{2}/);
    // o administrador pode tudo (#203), também montar a pauta: vê o que ficou sem editor na lista do alto
    const doDia = await editoresDoDia(p);
    assert.ok(['Ana Ribeiro', 'Bruno Teixeira', 'Carla Duarte'].every((e) => doDia.includes(e)), `os editores do dia (${doDia})`);
    await p.locator('.pauta-para-escalar .coluna-claquete', { hasText: SOBROU }).waitFor();
    // e vê a entrada do Montar a pauta na cabeça da Pauta (#286), que saiu do topo
    assert.equal(await p.locator('.pauta-cabeca .pauta-ir-montar').count(), 1, 'o administrador vê o Montar na Pauta');
    assert.equal(await p.locator('.caminhos-do-topo a[href*="montar"]').count(), 0, 'o Montar não está no topo');
    await capturar(p, '11-semana-copia-e-resumo-escuro');
  } finally {
    teable.estado.fora = false;
  }
  assert.deepEqual(erros, [], 'resumo e cópia: erros na página');
  await ctx.close();
  console.log('ok: sem o filtro (o "Minha pauta" no alto), a releitura, o resumo do administrador e a cópia de reserva');
}

/**
 * "Mostrar o código das versões" (#152), do Rui (a escolha é de cada um): começa ligada; desligada no menu do perfil, a
 * Pauta (Semana e ficha) mostra só o nome; a escolha fica lembrada depois de recarregar e em outro navegador, e a da Lia
 * continua ligada.
 */
async function oCodigoDasVersoes(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, '', null, RUI);
  await p.locator('.perfil-botao').waitFor();
  await p.locator('.barra-topo .topo-pauta').click();
  await p.locator('.pauta-sanfona').waitFor();
  await abrirODia(p, segunda);
  const daCarla = celula(p, 'Carla Duarte', segunda);
  const festa = `Festa da Vila(Prologo)${diaMes(mais(segunda, 2))}`;
  assert.deepEqual(await nomesComVersoes(daCarla), [`${festa} (AH)`], 'ligada: o código no fim do nome');
  // desligada nas Preferências: só o nome, em todo lugar da Pauta (e o interruptor da Pauta concorda)
  await p.goto(`${url}#/designer`);
  await mostrarOCodigo(p, false);
  await p.goto(`${url}#/pauta/dia/${segunda}`);
  await p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(daCarla), [festa], 'desligada: só o nome');
  assert.equal(await p.getByRole('switch', { name: 'Mostrar o código das versões' }).getAttribute('aria-checked'), 'false');
  assert.equal(await p.locator('.sufixo-versoes, .codigo-versoes, .pauta-versoes').count(), 0, 'desligada: nenhum código na Semana');
  // a ficha: o nome sem o código e a tabela sem a coluna da versão
  await abrirODia(p, hoje);
  await p.locator(`${DIA_ABERTO} [data-equipe="design"] .pauta-fina`).first().click();
  const ficha = p.locator('.cu');
  await ficha.locator('.cu-corpo-do-card').waitFor();
  await abrirASecao(p, 'edicao');
  assert.equal(await ficha.locator('#prod-aberta-titulo .sufixo-versoes, .cu-napauta dt:text-is("Versão")').count(), 0, 'desligada: o card sem código');
  await p.keyboard.press('Escape');
  await fechou(p);
  await abrirODia(p, segunda);
  await p.reload();
  await p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(daCarla), [festa], 'desligada depois de recarregar');
  const outro = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, { tela: 'pauta-do-dia', id: segunda }, null, RUI);
  await outro.p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(celula(outro.p, 'Carla Duarte', segunda)), [festa], 'desligada em outro navegador');
  await outro.ctx.close();
  const daLia = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, { tela: 'pauta-do-dia', id: segunda });
  await daLia.p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(celula(daLia.p, 'Carla Duarte', segunda)), [`${festa} (AH)`], 'a da Lia continua ligada');
  await daLia.ctx.close();
  // ligada de novo pelo interruptor da própria Pauta: o código volta, e o menu do perfil concorda
  await p.getByRole('switch', { name: 'Mostrar o código das versões' }).click();
  await daCarla.locator('.sufixo-versoes').waitFor();
  await p.waitForLoadState('networkidle');
  await p.reload();
  await p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(daCarla), [`${festa} (AH)`], 'ligada de novo');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: "Mostrar o código das versões": o menu do perfil e o interruptor da Pauta; desligada, só o nome na Semana e na ficha; lembrada por pessoa');
}

/**
 * As versões à mão da claquete sem roteiro no PROMeiro: o apelido é da Claquete da Produção casada (ADR 0015, #492). "dar as versões" está escondido
 * (#156). As versões guardadas à mão (pela rota) continuam no fim do nome, na ficha e na Semana, com a origem "à mão" na
 * dica; tiradas, a claquete volta sem código. O apelido se dá pelo lápis (#156, #162).
 */
async function asVersoesAMaoSemRoteiro(navegador, url, db) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  await p.locator('.pauta-sanfona').waitFor();
  const novela = `Novela Sol ${diaMes(mais(hoje, 1))}`;
  const item = cardDe(celula(p, 'Ana Ribeiro', hoje), novela);
  assert.deepEqual(await nomesComVersoes(item), [novela], 'antes: sem código no nome');
  await item.locator('.pauta-claquete-botao').click();
  const ficha = p.locator('.cu');
  await ficha.locator('.cu-corpo-do-card').waitFor();
  assert.equal(await ficha.getByRole('button', { name: /Editar as versões|dar as versões/ }).count(), 0, '"dar as versões" escondido');
  // o apelido pelo clique no título (#233)
  await ficha.locator('button.cu-titulo').click();
  await ficha.getByRole('textbox', { name: 'Apelido da claquete' }).press('Escape');
  await ficha.getByRole('button', { name: 'Fechar a Produção' }).click();
  await fechou(p);
  // ADR 0015: o apelido mora na Claquete da Produção casada (o nome da claquete não é alvo)
  const producao = db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(novela).id;
  assert.equal(await p.evaluate(async (claquete) => (await fetch('/api/apelidos', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ claquete, versoes: 'AH' }) })).status, novela), 400, 'pelo nome, não');
  const guardar = (versoes) => p.evaluate(async ([id, v]) => (await fetch('/api/apelidos', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ producao: id, versoes: v }) })).status, [producao, versoes]);
  assert.equal(await guardar('AH'), 200, 'gravou pela Produção, sem roteiro');
  await p.reload();
  await p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(item), [`${novela} (AH)`], 'a Semana: o código no fim do nome');
  assert.match((await dicas(item))[0], /feitas à mão/, 'a Semana: a dica diz à mão');
  await item.locator('.pauta-claquete-botao').click();
  await ficha.locator('#prod-aberta-titulo .sufixo-versoes').waitFor();
  assert.match((await ficha.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ').trim(), new RegExp(`^${novela}.*\\(AH\\)$`), 'o card: o código no fim do nome');
  assert.match(await ficha.locator('#prod-aberta-titulo .sufixo-versoes').getAttribute('data-dica'), /feitas à mão/, 'a dica: à mão');
  await capturar(p, 'ficha-versoes-a-mao-sem-roteiro', false);
  await p.keyboard.press('Escape');
  await fechou(p);
  assert.equal(await guardar(''), 200);
  await p.reload();
  await p.locator('.pauta-sanfona').waitFor();
  assert.deepEqual(await nomesComVersoes(item), [novela], 'voltou ao inicial');
  assert.deepEqual(erros, []);
  assert.deepEqual(aoTrello, [], 'nada vai ao Trello');
  await ctx.close();
  console.log('ok: a ficha da Pauta sem "dar as versões" (#156); o apelido pelo lápis; as versões à mão na Claquete da Produção casada, no fim do nome, com a origem "à mão" (#492)');
}

/** O aviso de versão divergente, que saiu de todas as telas (#406). */
const AVISO_DAS_VERSOES = /o roteiro diz|a planilha diz|as versões à mão dizem|a planilha não diz a versão/;

/**
 * A transformação (#406): o roteiro do Show da Tarde diz (D), e a planilha escreve a claquete de SP em (H). A arte que
 * chegou numa versão é aproveitada e transformada na outra: não é divergência. O card e o card aberto mostram a (H) da
 * pauta, e nenhum aviso compara com o roteiro. O roteiro continua com a dele.
 */
async function aTransformacaoSemAviso(navegador, url, db) {
  const lidas = JSON.stringify([{ codigo: 'D', rotulo: `dia ${Number(hoje.slice(8))}`, conhecida: true }]);
  const antes = db.prepare("SELECT versoes_lidas FROM roteiros WHERE id = 'rot-e2e-show'").get().versoes_lidas;
  db.prepare("UPDATE roteiros SET versoes_lidas = ? WHERE id = 'rot-e2e-show'").run(lidas);
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  try {
    await p.locator('.pauta-sanfona').waitFor();
    const sp = `Show da Tarde ${diaMes(hoje)} SP`;
    const item = cardDe(celula(p, 'Ana Ribeiro', hoje), sp);
    assert.deepEqual(await nomesComVersoes(item), [`${sp} (H)`], 'o card: a versão da pauta, a (H)');
    assert.ok(!AVISO_DAS_VERSOES.test(await p.locator('.pauta-sanfona').innerText()), 'a Pauta sem o aviso de versão');
    await item.locator('.pauta-claquete-botao').click();
    const ficha = p.locator('.cu');
    await ficha.locator('#prod-aberta-titulo .sufixo-versoes').waitFor();
    assert.equal((await ficha.locator('#prod-aberta-titulo .sufixo-versoes').textContent()).trim(), '(H)', 'o card aberto: a versão da pauta');
    assert.ok(!AVISO_DAS_VERSOES.test(await ficha.innerText()), 'o card aberto sem o aviso de versão');
    await capturar(p, 'transformacao-sem-aviso', false);
    await p.keyboard.press('Escape');
    await fechou(p);
    assert.equal(db.prepare("SELECT versoes_lidas FROM roteiros WHERE id = 'rot-e2e-show'").get().versoes_lidas, lidas, 'o roteiro continua com a dele');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
    db.prepare("UPDATE roteiros SET versoes_lidas = ? WHERE id = 'rot-e2e-show'").run(antes);
  }
  console.log('ok: a transformação (#406): o roteiro em (D) e a planilha em (H); a Pauta e o card aberto mostram a (H), sem aviso');
}

/**
 * As transformações (#407): a Festa da Vila de hoje, da Carla, em (AH) na planilha, com as artes "HOJE" (a do Teable,
 * marcada: pronta) e "VEJA AMANHÃ" (incluída no card, a fazer; a releitura do Teable não a apaga). A claquete mostra as letras A e H, cada uma com a bolinha da arte daquela versão; a Carla
 * (a editora da claquete) marca a A com um toque ("editando · falta H"), desfaz pela caixinha, marca as duas e a
 * claquete fica editada (a editada da posição acompanha no PROMeiro). A Lia (designer) só lê as letras. Computador e
 * celular, claro e escuro; nada vaza, sem unha e sem check verde.
 */
async function asVersoesDaClaquete(navegador, url, db) {
  const festa = `Festa da Vila(Prologo)${diaMes(mais(hoje, 2))}`;
  const prod = db.prepare('SELECT id, artes_novas, artes_marcadas FROM producoes WHERE claquete = ?').get(festa);
  assert.ok(prod, 'a Produção da Festa da Vila');
  db.prepare('UPDATE producoes SET artes_novas = ?, artes_marcadas = ? WHERE id = ?').run(JSON.stringify(['VEJA AMANHÃ']), JSON.stringify(['HOJE']), prod.id);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Carla Duarte', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(CARLA, new Date().toISOString());
  const limpar = () => {
    db.prepare('DELETE FROM versoes_montadas WHERE producao = ?').run(prod.id);
    db.prepare('DELETE FROM editadas WHERE claquete LIKE ?').run('FESTA DA VILA%');
  };
  limpar();
  const letras = (item) => item.locator('.versao-da-claquete');
  // o bloco da editora na captura (o resumo junta os blocos)
  const capturarOBloco = async (p, nome) => {
    if (!CAPTURAS) return;
    mkdirSync(CAPTURAS, { recursive: true });
    await p.waitForTimeout(300);
    await celula(p, 'Carla Duarte', hoje).screenshot({ path: join(CAPTURAS, `${nome}-bloco.png`) });
  };
  const estadoDasLetras = (item) => letras(item).evaluateAll((ls) => ls.map((l) => `${l.textContent.trim()}:${l.dataset.montada === 'true' ? 'montada' : 'falta'}:${l.dataset.arte}`));
  try {
    const tela = async (nome, opcoes, tema) => {
      const rotulo = `${nome}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, 'pauta', null, CARLA);
      await p.locator('.pauta-sanfona').waitFor();
      const item = cardDe(celula(p, 'Carla Duarte', hoje), 'Festa da Vila');
      await item.locator('.versoes-da-claquete').waitFor();
      assert.deepEqual(await estadoDasLetras(item), ['A:falta:falta', 'H:falta:pronta'], `${rotulo}: as letras A e H, com a arte de cada versão`);
      assert.equal(await letras(item).first().getAttribute('data-dica'), 'A (amanhã): falta montar; a arte ainda não está pronta');
      assert.equal(await item.locator('.versoes-falta').count(), 0, `${rotulo}: nada montado, sem o "editando"`);
      await capturar(p, `versoes-1-nada-montado-${rotulo}`, false);
      await capturarOBloco(p, `versoes-1-nada-montado-${rotulo}`);
      // um toque na A: montada, editando, falta H
      await letras(item).first().click();
      await p.waitForFunction(() => document.querySelector('.desfazer')?.textContent.includes('Montada a versão A'));
      assert.deepEqual(await estadoDasLetras(item), ['A:montada:falta', 'H:falta:pronta'], `${rotulo}: a A montada`);
      assert.equal((await item.locator('.versoes-falta').textContent()).trim(), 'editando · falta H');
      assert.deepEqual(db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ?').all(prod.id).map((r) => r.versao), ['A']);
      await capturar(p, `versoes-2-editando-${rotulo}`, false);
      await capturarOBloco(p, `versoes-2-editando-${rotulo}`);
      // o desfazer
      await p.locator('.desfazer .desfazer-botao').click();
      await p.waitForFunction(() => document.querySelector('.versao-da-claquete')?.dataset.montada === 'false');
      await p.waitForTimeout(300);
      assert.deepEqual(db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ?').all(prod.id).length, 0, `${rotulo}: o desfazer tira a marca`);
      assert.deepEqual(db.prepare("SELECT estado FROM editadas WHERE claquete LIKE 'FESTA DA VILA%'").all().length, 0, `${rotulo}: e a editada da posição volta`);
      // as duas: a claquete fica editada
      await letras(item).nth(0).click();
      await p.waitForFunction(() => document.querySelector('.desfazer')?.textContent.includes('Montada a versão A'));
      await letras(item).nth(1).click();
      await p.waitForFunction(() => document.querySelector('.desfazer')?.textContent.includes('Montada a versão H'));
      await item.locator('.pauta-reaparicao[data-reaparicao="editada-a-mao"]').waitFor();
      assert.equal(await item.locator('.versoes-falta').count(), 0, `${rotulo}: todas montadas, sem o "falta"`);
      await p.waitForTimeout(400);
      assert.deepEqual(db.prepare("SELECT estado FROM editadas WHERE claquete LIKE 'FESTA DA VILA%'").all().map((r) => r.estado), ['editada'], `${rotulo}: a editada da posição`);
      assert.deepEqual(await unhas(item), [], `${rotulo}: sem unha`);
      await semCheckVerde(p, `${rotulo}`);
      assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${rotulo}: sem letra à mão nem texto torto`);
      // nada vaza: as letras dentro do card
      const vaza = await item.evaluate((c) => {
        const r = c.getBoundingClientRect();
        return [...c.querySelectorAll('.versao-da-claquete, .versoes-falta')].some((e) => e.getBoundingClientRect().right > r.right + 0.5);
      });
      assert.equal(vaza, false, `${rotulo}: as letras não vazam do card`);
      await semRolagemDeLado(p, rotulo);
      await capturar(p, `versoes-3-editada-${rotulo}`, false);
      await capturarOBloco(p, `versoes-3-editada-${rotulo}`);
      assert.deepEqual(erros, []);
      await ctx.close();
      limpar();
    };
    for (const tema of esquemasDaRodada()) await tela('computador', { viewport: { width: 1440, height: 1000 } }, tema);
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
    for (const tema of esquemasDaRodada()) await tela('celular', iphone, tema);

    // #418: o desfazer do "Entregar" do card devolve cada letra como estava: a A, montada antes, continua montada
    {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, 'pauta', null, CARLA);
      await p.locator('.pauta-sanfona').waitFor();
      const item = cardDe(celula(p, 'Carla Duarte', hoje), 'Festa da Vila');
      await item.locator('.versoes-da-claquete').waitFor();
      await letras(item).first().click();
      await p.waitForFunction(() => document.querySelector('.desfazer')?.textContent.includes('Montada a versão A'));
      await item.locator('.pauta-claquete-botao').click();
      const card = painel(p).locator('.cu');
      await card.locator('.cu-corpo-do-card').waitFor();
      // #504: com versões, o pé tem o Entregar de cada versão por entregar (a A já está montada: só a H)
      assert.deepEqual(await card.locator('.cu-pe .cu-entregar-versao').evaluateAll((l) => l.map((e) => e.dataset.versao)), ['H'], 'só a versão que falta tem o botão');
      await card.getByRole('button', { name: 'Entregar H' }).click();
      await p.locator('.desfazer', { hasText: 'Montada a versão H' }).waitFor();
      await card.getByRole('button', { name: 'Desmarcar editada' }).waitFor();
      await p.waitForTimeout(500);
      assert.deepEqual(db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ? ORDER BY versao').all(prod.id).map((r) => r.versao), ['A', 'H'], 'o Entregar da H monta a H');
      await p.locator('.desfazer', { hasText: 'Montada a versão H' }).getByRole('button', { name: 'Desfazer' }).click();
      await card.getByRole('button', { name: 'Entregar H' }).waitFor();
      await p.waitForTimeout(500);
      assert.deepEqual(db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ?').all(prod.id).map((r) => r.versao), ['A'], 'o desfazer tira só a H; a A já estava montada');
      // a linha do tempo: a H montada e o desfazer dela; a A, uma vez só
      const doTempo = db.prepare("SELECT campo, depois, desfaz FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada' ORDER BY quando, rowid").all(prod.id).map((e) => `${e.campo}:${e.depois ?? '-'}${e.desfaz ? ':desfez' : ''}`);
      assert.deepEqual(doTempo.slice(-3), ['A:montada', 'H:montada', 'H:-:desfez'], `a linha do tempo: ${doTempo.join(' ')}`);
      await card.locator('.cu-tempo, .linha-do-tempo').first().scrollIntoViewIfNeeded().catch(() => {});
      await capturarOCard(p, 'versoes-5-desfazer-entregar-computador-claro');
      await p.keyboard.press('Escape');
      await fechou(p);
      await p.waitForFunction(() => {
        const ls = [...document.querySelectorAll('.versao-da-claquete')];
        return ls.length >= 2 && ls[0].dataset.montada === 'true' && ls[1].dataset.montada === 'false';
      });
      assert.deepEqual(await estadoDasLetras(item), ['A:montada:falta', 'H:falta:pronta'], 'na Pauta, a A continua montada e a H volta a faltar');
      assert.equal((await item.locator('.versoes-falta').textContent()).trim(), 'editando · falta H');
      await capturar(p, 'versoes-5-desfazer-entregar-pauta-computador-claro', false);
      await capturarOBloco(p, 'versoes-5-desfazer-entregar-computador-claro');
      assert.deepEqual(erros, []);
      await ctx.close();
      limpar();
    }

    // a Lia (designer) vê as letras só para ler
    db.prepare('INSERT INTO versoes_montadas (producao, versao, por_email, em) VALUES (?, ?, ?, ?)').run(prod.id, 'A', CARLA, new Date().toISOString());
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
    await p.locator('.pauta-sanfona').waitFor();
    const item = cardDe(celula(p, 'Carla Duarte', hoje), 'Festa da Vila');
    await item.locator('.versoes-da-claquete').waitFor();
    assert.equal(await item.locator('button.versao-da-claquete').count(), 0, 'a Lia não marca');
    assert.deepEqual(await estadoDasLetras(item), ['A:montada:falta', 'H:falta:pronta'], 'a Lia vê a A montada');
    assert.equal((await item.locator('.versoes-falta').textContent()).trim(), 'editando · falta H');
    await capturar(p, 'versoes-4-so-para-ler-computador-claro', false);
    await capturarOBloco(p, 'versoes-4-so-para-ler-computador-claro');
    assert.deepEqual(erros, []);
    await ctx.close();
  } finally {
    limpar();
    db.prepare('UPDATE producoes SET artes_novas = ?, artes_marcadas = ? WHERE id = ?').run(prod.artes_novas, prod.artes_marcadas, prod.id);
  }
  console.log('ok: as versões da claquete na Pauta (#407): as letras com a edição e a arte, o toque, o desfazer e a editada com todas montadas');
}

/**
 * As entregas por versão do card do editor (#504, #459): a Novela Sol, sem código na pauta, com as versões N, A e H (à mão: com o código na pauta, a pauta manda, #442) tem no pé os
 * botões da N e da A e, no menu "…", o grupo Entregas só com a H, separado do "Abrir na Pauta" pelo fio. Entregue a N,
 * a A e a H sobem para os botões e o grupo some; a Lia (designer) não vê nenhuma entrega. Computador e celular, claro e
 * escuro; nada vaza.
 */
async function asEntregasDoCard(navegador, url, db) {
  const novela = `Novela Sol ${diaMes(mais(hoje, 1))}`;
  const prod = db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(novela);
  assert.ok(prod, 'a Produção da Novela Sol');
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Carla Duarte', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(CARLA, new Date().toISOString());
  const limpar = () => {
    db.prepare('DELETE FROM versoes_montadas WHERE producao = ?').run(prod.id);
    db.prepare('DELETE FROM editadas WHERE claquete LIKE ?').run('NOVELA SOL%');
  };
  limpar();
  const guardar = (p, versoes) => p.evaluate(async ([id, v]) => (await fetch('/api/apelidos', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ producao: id, versoes: v }) })).status, [prod.id, versoes]);
  const botoes = (card) => card.locator('.cu-pe .vaga-x:not(.saindo) .cu-entregar-versao').evaluateAll((l) => l.map((e) => e.dataset.versao));
  const menuDoCard = async (card) => {
    await card.locator('.cu-mais-acoes').click();
    const menu = card.page().getByRole('menu', { name: 'Mais ações do card' });
    await menu.waitFor();
    return menu;
  };
  const itens = (menu) => menu.locator('.menu-item, .menu-sep').evaluateAll((l) => l.map((e) => (e.classList.contains('menu-sep') ? '---' : e.textContent.trim())));
  try {
    const tela = async (nome, opcoes, tema) => {
      const rotulo = `${nome}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, 'pauta', null, CARLA);
      await p.locator('.pauta-sanfona').waitFor();
      assert.equal(await guardar(p, 'NAH'), 200, 'as versões N, A e H à mão');
      await p.reload();
      await p.locator('.pauta-sanfona').waitFor();
      const item = cardDe(celula(p, 'Ana Ribeiro', hoje), novela);
      await item.locator('.versoes-da-claquete').waitFor();
      await item.locator('.pauta-claquete-botao').click();
      const card = painel(p).locator('.cu');
      await card.locator('.cu-corpo-do-card').waitFor();
      // até 2 botões, e a H no menu "…", no grupo Entregas, separado do "Abrir na Pauta" pelo fio
      assert.deepEqual(await botoes(card), ['N', 'A'], `${rotulo}: os dois primeiros em botões`);
      assert.equal(await card.getByRole('button', { name: 'Entregar', exact: true }).count(), 0, `${rotulo}: sem o Entregar de todas`);
      let menu = await menuDoCard(card);
      const noMenu = await itens(menu);
      assert.equal(noMenu.filter((t) => /^Entregar/.test(t)).length, 1, `${rotulo}: uma só entrega no menu`);
      assert.match(noMenu[noMenu.findIndex((t) => /^Entregar/.test(t))], /^Entregar H/);
      const doFio = noMenu.findIndex((t, i) => t === '---' && /Abrir na Pauta/.test(noMenu[i + 1]));
      assert.ok(doFio > noMenu.findIndex((t) => /^Entregar/.test(t)), `${rotulo}: o fio separa as Entregas do "Abrir na Pauta": ${noMenu.join(' | ')}`);
      assert.equal(await menu.getByRole('menuitem', { name: /^Entregar H/ }).count(), 1);
      assert.deepEqual(await unhas(card), [], `${rotulo}: sem unha`);
      await semCheckVerde(p, `${rotulo}`);
      await capturar(p, `entregas-1-tres-versoes-${rotulo}`, false);
      await p.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
      // entrega a N: a A e a H sobem para os botões, e o grupo some do menu
      await card.getByRole('button', { name: /^Entregar N/ }).click();
      await p.locator('.desfazer', { hasText: 'Montada a versão N' }).waitFor();
      await p.waitForFunction(() => [...document.querySelectorAll('.cu-pe .vaga-x:not(.saindo) .cu-entregar-versao')].map((e) => e.dataset.versao).join() === 'A,H');
      await p.waitForTimeout(450);
      assert.deepEqual(await botoes(card), ['A', 'H'], `${rotulo}: a próxima sobe para o botão`);
      assert.equal(await card.locator('.cu-pe .vaga-x.saindo').count(), 0, `${rotulo}: a vaga da entregue fechou`);
      assert.deepEqual(db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ?').all(prod.id).map((r) => r.versao), ['N'], `${rotulo}: só a N montada`);
      menu = await menuDoCard(card);
      assert.deepEqual((await itens(menu)).filter((t) => /^Entregar/.test(t)), [], `${rotulo}: sem entregas no menu`);
      await capturar(p, `entregas-2-duas-versoes-${rotulo}`, false);
      await p.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
      // nada vaza do pé
      const vaza = await card.evaluate((c) => {
        const r = c.getBoundingClientRect();
        return [...c.querySelectorAll('.cu-pe .botao')].some((e) => e.getBoundingClientRect().right > r.right + 0.5);
      });
      assert.equal(vaza, false, `${rotulo}: os botões não vazam do pé`);
      await semRolagemDeLado(p, rotulo);
      assert.deepEqual(erros, []);
      await ctx.close();
      limpar();
    };
    for (const tema of esquemasDaRodada()) await tela('computador', { viewport: { width: 1440, height: 1000 } }, tema);
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
    for (const tema of esquemasDaRodada()) await tela('celular', iphone, tema);

    // a Lia (designer) não entrega pela edição
    {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
      await p.locator('.pauta-sanfona').waitFor();
      const item = cardDe(celula(p, 'Ana Ribeiro', hoje), novela);
      await item.locator('.pauta-claquete-botao').click();
      const card = painel(p).locator('.cu');
      await card.locator('.cu-corpo-do-card').waitFor();
      assert.equal(await card.locator('.cu-entregar-edicao').count(), 0, 'a designer sem entrega da edição');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  } finally {
    limpar();
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, 'pauta', null, CARLA);
    await guardar(p, '');
    await ctx.close();
  }
  console.log('ok: as entregas por versão do card do editor (#504): até 2 botões no pé, as demais no grupo Entregas do "…", a entregue sai e a próxima sobe');
}

/**
 * O movimento (#162): o conteúdo dos dias troca para o lado da navegação; a ficha cresce do card e volta para
 * ele; com o movimento reduzido, só esmaece. Com VIDEO=pasta, grava o vídeo das transições (a Carla, no computador).
 */
async function oMovimento(navegador, url) {
  const VIDEO = process.env.VIDEO || '';
  const tela = { viewport: { width: 1440, height: 900 }, ...(VIDEO ? { recordVideo: { dir: VIDEO, size: { width: 1440, height: 900 } } } : {}) };
  const { ctx, p, erros } = await abrir(navegador, url, tela, 'pauta', null, CARLA);
  await p.locator('.pauta-sanfona').waitFor();
  const devagar = (ms) => (VIDEO ? p.waitForTimeout(ms) : Promise.resolve());
  await devagar(900);
  // o hover de alguns cards
  for (const dia of [segunda, hoje]) {
    await abrirODia(p, dia);
    await cardDe(celula(p, 'Carla Duarte', dia), 'Festa da Vila').hover();
    await devagar(450);
  }
  // a semana seguinte: o que sai anda para a esquerda (a navegação vai para a frente). As animações ficam anotadas quando
  // começam (a troca é curta: esperar vê-las rodando dependia da hora em que a espera olhava)
  await p.evaluate(() => {
    window.__deslizes = [];
    const animar = Element.prototype.animate;
    Element.prototype.animate = function (quadros, opcoes) {
      if (this.classList?.contains('sanfona-miolo')) window.__deslizes.push(JSON.stringify(quadros));
      return animar.call(this, quadros, opcoes);
    };
  });
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.waitForFunction(() => window.__deslizes.some((k) => k.includes('translateX(-')));
  await p.locator('.pauta-vazia').waitFor();
  await devagar(700);
  await p.evaluate(() => (window.__deslizes = []));
  await p.getByRole('button', { name: 'Semana anterior' }).click();
  await p.waitForFunction(() => window.__deslizes.some((k) => k.includes('translateX(')));
  await p.locator(`.sanfona-dia[data-dia="${segunda}"]`).waitFor();
  await devagar(700);
  await p.getByRole('button', { name: 'Semana anterior' }).click();
  await p.locator(`.sanfona-dia[data-dia="${anterior}"]`).waitFor();
  await devagar(700);
  await p.locator('.pauta-semana .voltar-hoje').click();
  await p.locator(`.sanfona-dia[data-dia="${segunda}"]`).waitFor();
  await devagar(800);
  // a ficha cresce do card (a escala do card até 1) e volta para ele
  const show = cardDe(celula(p, 'Bruno Teixeira', hoje), `Show da Tarde ${diaMes(hoje)}`).first();
  await show.locator('.pauta-claquete-botao').click();
  await painel(p).waitFor();
  assert.ok((await animando(painel(p))).some((k) => k.includes('transform')), 'a ficha cresce do card');
  await devagar(1200);
  await p.keyboard.press('Escape');
  await fechou(p);
  await devagar(700);
  // a sanfona: outro dia abre no lugar, as colunas mudando de largura (sem deslizar)
  const outroDia = diasDe(segunda).find((d) => d !== hoje);
  await abrirODia(p, outroDia);
  assert.equal(await p.locator('.pauta-sanfona').evaluate((e) => getComputedStyle(e).transitionProperty), 'grid-template-columns');
  await devagar(900);
  await abrirODia(p, hoje);
  await devagar(700);
  // a busca: os achados aparecem e somem recolhendo
  await p.keyboard.press('/');
  await p.keyboard.type('festa', { delay: VIDEO ? 90 : 0 });
  await p.locator('.pauta-achados').waitFor();
  await devagar(1200);
  await p.getByRole('searchbox', { name: 'Buscar na pauta' }).press('Escape');
  await p.locator('.pauta-achados.saindo').waitFor({ state: 'attached' });
  await p.locator('.pauta-achados').waitFor({ state: 'detached' });
  await devagar(600);
  // o interruptor do código
  await p.getByRole('switch', { name: 'Mostrar o código das versões' }).click();
  await devagar(600);
  await p.getByRole('switch', { name: 'Mostrar o código das versões' }).click();
  await devagar(900);
  assert.deepEqual(erros, []);
  await ctx.close();

  // o movimento reduzido: a ficha só esmaece e a semana troca direto
  const reduzido = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, 'pauta', null, CARLA);
  const q = reduzido.p;
  await q.locator('.pauta-sanfona').waitFor();
  await cardDe(celula(q, 'Bruno Teixeira', hoje), `Show da Tarde ${diaMes(hoje)}`).first().locator('.pauta-claquete-botao').click();
  await painel(q).waitFor();
  const naFicha = await animando(painel(q));
  assert.ok(naFicha.length && naFicha.every((k) => k === 'opacity'), `reduzido: a ficha só esmaece (${naFicha})`);
  await q.keyboard.press('Escape');
  await fechou(q);
  await q.getByRole('button', { name: 'Próxima semana' }).click();
  await q.locator('.pauta-vazia').waitFor();
  assert.deepEqual(await q.locator('.sanfona-miolo').evaluateAll((es) => es.flatMap((e) => e.getAnimations().map((x) => `${x.animationName ?? x.constructor.name} ${x.effect.getTiming().duration} ${JSON.stringify(x.effect.getKeyframes().map(({ opacity, transform }) => [opacity, transform]))}`))), [], 'reduzido: a troca é direta');
  assert.deepEqual(reduzido.erros, []);
  await reduzido.ctx.close();
  console.log(`ok: o movimento: o conteúdo dos dias troca para o lado da navegação, o dia abre no lugar na sanfona, a ficha cresce do card e volta; reduzido, a ficha só esmaece e a semana troca direto${VIDEO ? ` (vídeo em ${VIDEO})` : ''}`);
}

/** O gesto de lado passa a semana, como as setas (#230): dois dedos no trackpad passam uma semana só, com a inércia; o
    de cima para baixo não passa; na grade larga (a tela estreita), a rolagem é da grade; no celular, o dedo fora da
    grade passa a semana. */
async function oGestoDeLado(navegador, url) {
  const periodoNaTela = (p) => p.locator('.pauta-semana .nav-do-tempo b').textContent().then((t) => t.replace(/\s+/g, ' ').trim());
  const esperar = async (p, seg) => {
    for (let i = 0; i < 40 && (await periodoNaTela(p)) !== periodoDaSemana(seg); i++) await p.waitForTimeout(100);
    return periodoNaTela(p);
  };
  {
    // a sanfona cabe na tela (#378: nada rola de lado), e o gesto é da semana
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1600, height: 1000 } }, 'pauta', null, CARLA);
    await p.locator('.pauta-sanfona').waitFor();
    await p.waitForTimeout(600);
    const ponto = await centroDe(p, '.pauta-sanfona');
    await gestoDeLado(p, ponto, 1);
    assert.equal(await esperar(p, proxima), periodoDaSemana(proxima), 'gesto: para a direita, a próxima semana');
    await p.waitForTimeout(800);
    assert.equal(await periodoNaTela(p), periodoDaSemana(proxima), 'gesto: uma semana só, com a inércia');
    await capturar(p, '230-pauta-gesto', false);
    await gestoDeLado(p, await centroDe(p, '.pauta-cabeca h1'), -1);
    assert.equal(await esperar(p, segunda), periodoDaSemana(segunda), 'gesto: para a esquerda, volta uma semana');
    await p.waitForTimeout(600);
    await gestoVertical(p, ponto);
    await p.waitForTimeout(800);
    assert.equal(await periodoNaTela(p), periodoDaSemana(segunda), 'gesto: de cima para baixo, a semana fica');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  {
    // no celular, o dedo fora da grade passa a semana
    const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'] }, 'pauta', null, CARLA);
    await p.locator('.pauta-sanfona').waitFor();
    await p.waitForTimeout(600);
    const c = await centroDe(p, '.pauta-cabeca h1');
    await dedoDeLado(p, { x: 300, y: c.y }, { x: 80, y: c.y + 6 });
    assert.equal(await esperar(p, proxima), periodoDaSemana(proxima), 'gesto: o dedo para a esquerda, no celular, vai para a próxima semana');
    await dedoDeLado(p, { x: 80, y: c.y }, { x: 300, y: c.y });
    assert.equal(await esperar(p, segunda), periodoDaSemana(segunda), 'gesto: o dedo para a direita volta');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok   o gesto de lado passa a semana (#230)');
}

/** O período escrito da Semana, o mesmo da agenda (#171): "16 – 22 nov", "30 nov – 6 dez". */
const periodoDaSemana = (seg) => {
  const fim = mais(seg, 6);
  const [a, b] = [Number(seg.slice(5, 7)) - 1, Number(fim.slice(5, 7)) - 1];
  const mes = (m) => MESES[m].slice(0, 3);
  return `${Number(seg.slice(8))}${a === b ? '' : ` ${mes(a)}`} – ${Number(fim.slice(8))} ${mes(b)}`;
};

/** O mesmo período como o leitor de tela o ouve: "30 de novembro a 6 de dezembro". */
const periodoFalado = (seg) => {
  const fim = mais(seg, 6);
  const [a, b] = [Number(seg.slice(5, 7)) - 1, Number(fim.slice(5, 7)) - 1];
  return `${Number(seg.slice(8))}${a === b ? '' : ` de ${MESES[a]}`} a ${Number(fim.slice(8))} de ${MESES[b]}`;
};

/** Grava, a cada quadro, o que o seletor de datas, o resumo e o cabeçalho da grade (ou a fita) mostram, enquanto `agir`
    troca de semana ou de dia, até o seletor chegar a `alvo` e tudo parar por um tempo; devolve os quadros, sem
    repetidos seguidos. */
async function quadrosDaTroca(p, agir, alvo, parado = 400) {
  await p.evaluate(() => {
    window.__quadros = [];
    window.__gravando = true;
    const ler = () => {
      const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join('|');
      const q = { periodo: txt('.pauta-semana .nav-do-tempo b'), resumo: txt('.pauta-resumo .ct-num'), dias: txt('.sanfona-rotulo'), t: performance.now() };
      const u = window.__quadros.at(-1);
      if (!u || u.periodo !== q.periodo || u.resumo !== q.resumo || u.dias !== q.dias) window.__quadros.push(q);
      if (window.__gravando) requestAnimationFrame(ler);
    };
    requestAnimationFrame(ler);
  });
  await agir();
  await p.waitForFunction(
    ([a, ms]) => {
      const u = window.__quadros.at(-1);
      return u && u.periodo === a && performance.now() - u.t > ms;
    },
    [alvo, parado],
    { timeout: 8000 },
  );
  return p.evaluate(() => ((window.__gravando = false), window.__quadros));
}

/**
 * Os contadores da agenda na Pauta (#170): o seletor de datas ("16 – 22 nov") e os
 * número do resumo do administrador ("15 sem card") contam como os da agenda (No
 * Trello) quando a semana ou o dia muda: o período e os números do cabeçalho da grade (e da fita do Dia) contam juntos,
 * pelas datas, e o "hoje" volta à mão no fim. Com o movimento reduzido, nada conta: só esmaece. Com VIDEO=pasta, grava
 * o vídeo da troca de semana.
 */
async function osContadores(navegador, url) {
  const VIDEO = process.env.VIDEO || '';
  const tela = { viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...(VIDEO ? { recordVideo: { dir: join(VIDEO, 'contadores'), size: { width: 1440, height: 900 } } } : {}) };
  const { ctx, p, erros } = await abrir(navegador, url, tela, 'pauta', null, CHEFE);
  await p.locator('.pauta-sanfona').waitFor();
  await p.locator('.pauta-resumo').waitFor();
  const devagar = (ms) => (VIDEO ? p.waitForTimeout(ms) : Promise.resolve());
  const periodo = () => p.locator('.pauta-semana .nav-do-tempo b').textContent().then((t) => t.replace(/\s+/g, ' ').trim());
  // o período da agenda: o mesmo componente (os dias com algarismos de largura fixa), escrito como a Pauta escreve
  assert.equal(await periodo(), periodoDaSemana(segunda));
  assert.equal(await p.locator('.pauta-semana .nav-do-tempo b .p-dia').count(), 2, 'o período da agenda: dois dias que contam');
  assert.equal(await p.locator('.pauta-semana .nav-do-tempo b .p-dia').first().evaluate((e) => getComputedStyle(e).fontVariantNumeric), 'tabular-nums');
  // o leitor de tela ouve o período por extenso, não a contagem
  assert.equal(await p.locator('.pauta-semana .nav-do-tempo b').getAttribute('aria-label'), periodoFalado(segunda));
  const resumo = async () => (await p.locator('.pauta-resumo').textContent()).replace(/\s+/g, ' ');
  const semCard = Number(await p.locator('.pauta-resumo .ct-num').textContent());
  assert.match(await resumo(), /\d+ sem card$/);
  assert.ok(semCard > 3, `claquetes sem card (${semCard})`);
  await capturar(p, '12-contadores-semana', false);
  await devagar(900);

  // a semana anterior: o período e os números do cabeçalho contam para trás, pelas datas, e o resumo conta junto
  const indo = await quadrosDaTroca(p, () => p.getByRole('button', { name: 'Semana anterior' }).click(), periodoDaSemana(anterior));
  assert.equal(indo.at(-1).periodo, periodoDaSemana(anterior));
  const noMeio = indo.filter((q) => q.periodo !== periodoDaSemana(segunda) && q.periodo !== periodoDaSemana(anterior));
  assert.ok(noMeio.length >= 1, `o período conta, passando pelas datas do meio (${indo.map((q) => q.periodo)})`);
  const cards = [...new Set(indo.map((q) => Number(q.resumo)))];
  assert.equal(cards[0], semCard);
  assert.ok(cards.length >= 3 && cards.some((c) => c < semCard && c > cards.at(-1)), `as claquetes sem card contam (${cards})`);
  // as contas param certas: o período, o resumo (a palavra acompanha) e o hoje fora desta semana
  assert.equal(await periodo(), periodoDaSemana(anterior));
  assert.equal(await p.locator('.sanfona-rotulo.hoje').count(), 0);
  assert.match(await resumo(), / 1 sem card$/);
  await capturar(p, '13-contadores-semana-anterior', false);
  await devagar(700);

  // de volta: hoje aberto de novo
  const voltando = await quadrosDaTroca(p, () => p.getByRole('button', { name: 'Próxima semana' }).click(), periodoDaSemana(segunda));
  assert.equal(voltando.at(-1).periodo, periodoDaSemana(segunda));
  await p.locator(`.sanfona-dia.aberto[data-dia="${hoje}"] .sanfona-rotulo.hoje`).waitFor();
  assert.equal(Number(await p.locator('.pauta-resumo .ct-num').textContent()), semCard);
  await devagar(700);
  // a semana seguinte, sem pauta, e a volta pelo Hoje: as contas param certas
  await p.keyboard.press('ArrowRight');
  await p.locator('.pauta-vazia').waitFor();
  await p.waitForFunction((t) => document.querySelector('.pauta-semana .nav-do-tempo b')?.textContent.replace(/\s+/g, ' ').trim() === t, periodoDaSemana(proxima));
  await devagar(800);
  await p.locator('.pauta-semana .voltar-hoje').click();
  await p.waitForFunction((t) => document.querySelector('.pauta-semana .nav-do-tempo b')?.textContent.replace(/\s+/g, ' ').trim() === t, periodoDaSemana(segunda));
  await devagar(800);

  // o dia escolhido na sanfona não mexe no período: ele é sempre o da semana
  await abrirODia(p, diasDe(segunda).find((d) => d !== hoje));
  assert.equal(await periodo(), periodoDaSemana(segunda));
  assert.deepEqual(erros, [], 'os contadores: erros na página');
  await ctx.close();

  // o movimento reduzido: nada conta (o período e os números trocam de uma vez) e só esmaece
  const reduzido = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, 'pauta', null, CHEFE);
  const q = reduzido.p;
  await q.locator('.pauta-resumo').waitFor();
  const troca = await quadrosDaTroca(q, () => q.getByRole('button', { name: 'Semana anterior' }).click(), periodoDaSemana(anterior));
  const periodos = [...new Set(troca.map((x) => x.periodo))];
  assert.deepEqual(periodos, [periodoDaSemana(segunda), periodoDaSemana(anterior)], `reduzido: o período só troca (${periodos})`);
  assert.equal(new Set(troca.map((x) => x.resumo)).size, 2, 'reduzido: o resumo só troca');
  // a troca é direta: se algo anima, só esmaece
  await q.evaluate(() => {
    window.__anima = [];
    const animar = Element.prototype.animate;
    Element.prototype.animate = function (quadros, opcoes) {
      if (this.closest?.('.pauta-semana .nav-do-tempo b')) window.__anima.push(Object.keys(quadros[0]).join(','));
      return animar.call(this, quadros, opcoes);
    };
  });
  await q.getByRole('button', { name: 'Próxima semana' }).click();
  await q.locator(`.sanfona-dia[data-dia="${segunda}"]`).waitFor();
  await q.waitForTimeout(500);
  const anima = await q.evaluate(() => window.__anima);
  assert.ok(anima.every((k) => k === 'opacity'), `reduzido: nada do período se move (${anima})`);
  assert.deepEqual(reduzido.erros, []);
  await reduzido.ctx.close();
  console.log(`ok: os contadores da agenda na Pauta: o seletor de datas da semana e o resumo contam juntos; reduzido, só esmaece${VIDEO ? ` (vídeo em ${join(VIDEO, 'contadores')})` : ''}`);
}

/* ---------- #181: a etiqueta da campanha na claquete ---------- */

/**
 * A campanha na Pauta (#181): o Show da Tarde de hoje (a G5 e a SP) ligado a duas campanhas pela API, como faz o card
 * aberto de Produções. A etiqueta vem do cruzamento com a Produção (a claquete não guarda nada): na Semana (a primeira e
 * "+N"), no Dia e na ficha (todas); o clique leva à página da campanha (#180). Claro e escuro, no
 * computador e no celular.
 */
async function aCampanha(navegador, url, api) {
  const como = (caminho, corpo) => fetch(`${api}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) }).then((r) => r.json());
  const tela = await como('/producoes/por-praca');
  const shows = tela.blocos.flatMap((b) => Object.values(b.colunas).flat()).filter((c) => c.claquete.startsWith(`Show da Tarde ${diaMes(hoje)}`));
  assert.equal(shows.length, 2, 'o Show da Tarde de hoje tem a G5 e a SP');
  const g5 = shows.find((c) => !c.claquete.endsWith(' SP'));
  const spp = shows.find((c) => c.claquete.endsWith(' SP'));
  const lanc = (await como('/producoes/campanha', { producao: g5.id, nova: 'Lançamento da Tarde' })).feito.campanha;
  await como('/producoes/campanha', { producao: g5.id, nova: 'AESP Verão' });
  await como('/producoes/campanha', { producao: spp.id, campanha: lanc.id, liga: true });
  try {
    for (const tema of esquemasDaRodada()) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      const { p, ctx, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, colorScheme: tema });
      await p.locator('.pauta-sanfona').waitFor();
      // a Semana: a primeira campanha e "+1" (a AESP só na G5), na mesma pílula das Produções
      const show = cardDe(celula(p, 'Bruno Teixeira', hoje), `Show da Tarde ${diaMes(hoje)}`).first();
      const etiqueta = show.locator('.campanhas.compacta');
      await etiqueta.waitFor();
      assert.deepEqual(await textos(etiqueta.locator('.campanha-nome')), ['Lançamento da Tarde']);
      assert.equal((await etiqueta.locator('.campanha-mais').textContent()).trim(), '+1');
      assert.equal(await etiqueta.locator('.campanha-mais').getAttribute('data-dica'), 'AESP Verão');
      // a claquete sem campanha não tem etiqueta; a tarefa também não
      assert.equal(await cardDe(celula(p, 'Ana Ribeiro', hoje), 'Novela Sol').locator('.campanha').count(), 0, 'sem campanha, sem etiqueta');
      // nada de "unha" na pílula
      const unha = await etiqueta.locator('.campanha').first().evaluate((e) => ({ borda: parseFloat(getComputedStyle(e).borderLeftWidth), sombra: getComputedStyle(e).boxShadow }));
      assert.equal(unha.borda, 0, 'sem unha');
      assert.ok(!/inset/.test(unha.sombra), 'sem faixa por sombra');
      await semRolagemDeLado(p, `a campanha na Semana ${nome}`);
      await capturar(p, `60-campanha-semana-${nome}`);
      // a ficha: todas as campanhas das Produções da claquete, sem o tirar (é no card aberto de Produções)
      await show.locator('.pauta-claquete-botao').click();
      const ficha = p.getByRole('dialog');
      await ficha.locator('.cu-ficha').waitFor();
      // #233: o card universal mostra as campanhas da Produção aberta (a troca de praça mostra as da outra)
      await ficha.locator('.cu-ficha .campanha-nome', { hasText: 'Lançamento da Tarde' }).first().waitFor();
      await p.waitForTimeout(450);
      await capturar(p, `61-campanha-ficha-${nome}`, false);
      await p.keyboard.press('Escape');
      await fechou(p);
      // o clique na etiqueta, no card do Bruno
      const noDia = show;
      await noDia.locator('.campanhas.compacta .campanha', { hasText: 'Lançamento da Tarde' }).waitFor();
      assert.equal((await noDia.locator('.campanha-mais').textContent()).trim(), '+1');
      await capturar(p, `62-campanha-dia-${nome}`);
      // o clique na etiqueta leva à página da campanha (#180), como em qualquer tela
      await noDia.getByRole('button', { name: 'Abrir a campanha Lançamento da Tarde' }).click();
      await p.waitForFunction((id) => location.hash === `#/campanhas/${encodeURIComponent(id)}`, lanc.id);
      await p.locator('.camp-titulo-nome', { hasText: 'Lançamento da Tarde' }).waitFor();
      await capturar(p, `63-campanha-pagina-${nome}`);
      assert.deepEqual(aoTrello, [], 'a campanha não vai ao Trello');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    // no celular: o Dia, com a etiqueta no card, sem a página rolar para o lado
    const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
    const { p, ctx, erros } = await abrir(navegador, url, { ...iphone, colorScheme: 'light' }, { tela: 'pauta-do-dia', id: hoje });
    await p.locator('.pauta-sanfona').waitFor();
    const noCelular = cardDe(coluna(p, 'Bruno Teixeira'), `Show da Tarde ${diaMes(hoje)}`).first();
    await noCelular.scrollIntoViewIfNeeded();
    await noCelular.locator('.campanhas.compacta .campanha').waitFor();
    await semRolagemDeLado(p, 'a campanha no celular');
    await capturar(p, '64-campanha-dia-celular', false);
    assert.deepEqual(erros, []);
    await ctx.close();
  } finally {
    // as outras partes do e2e não contam com as campanhas
    for (const c of [g5, spp]) for (const x of (await como(`/producoes/aberta?producao=${c.id}`)).campanhas ?? []) await como('/producoes/campanha', { producao: c.id, campanha: x.id, liga: false });
  }
  console.log('ok: a campanha na Pauta (#181)');
}

/** Nada de "unha" no bloco: nenhuma borda esquerda nem sombra por dentro em nenhum pedaço dele. */
const unhas = (l) =>
  l.evaluate((raiz) =>
    [raiz, ...raiz.querySelectorAll('*')]
      .filter((e) => {
        const c = getComputedStyle(e);
        // a sombra de dentro que é faixa na borda (deslocada para o lado); o anel em volta da bolinha (0 0 0 Npx) não é
        // unha: é a arte pronta (#255: o card Entregue mostra todas assim)
        const faixa = [...c.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px [\d.]+px [\d.]+px inset/g)].some((m) => Math.abs(parseFloat(m[1])) > 1 && parseFloat(m[2]) === 0);
        return parseFloat(c.borderLeftWidth) > 1 || faixa || parseFloat(c.borderInlineStartWidth) > 1;
      })
      .map((e) => e.className),
  );

/** O card aberto inteiro na captura: a janela cresce até caber o painel (ele rola por dentro). */
async function capturarOCard(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  const { width, height } = p.viewportSize();
  const alto = await p.evaluate(() => (document.querySelector('.card-aberto-rolar')?.scrollHeight ?? 0) + (innerWidth > 600 ? 140 : 0));
  await p.setViewportSize({ width, height: Math.max(height, Math.ceil(alto)) });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
  await p.setViewportSize({ width, height });
}

/**
 * #233, o card aberto universal na Pauta: a claquete abre o mesmo card das Produções, com a Produção dela, nos dois
 * papéis. A designer (a Dora) vê as Artes na coluna larga, o fogo, os três caminhos (as bases sem o código das versões,
 * o output e o projeto pela atração do cadastro) e o ícone do Trello. A editora (a Carla) vê a Edição e editor
 * primeiro, com ela mesma (sem o próprio turno), as Bases e o Output (sem o Projeto), sem o fogo, sem o Trello,
 * sem o Entregar, a ficha só para ler, o tempo e o selo do roteiro no cabeçalho, e o "Entregar": marca a claquete como
 * editada (com a caixinha do desfazer), a Pauta mostra "editada" no lugar do "provavelmente editada", e o botão vira
 * "Desmarcar editada". No computador, no tablet e no celular, no claro e no escuro, com as capturas.
 */
async function oCardNaPauta(navegador, url, db) {
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Dora Lima', '', 'designer', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'designer'").run(DORA, new Date().toISOString());
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Carla Duarte', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(CARLA, new Date().toISOString());
  // a atração do Show da Tarde com a categoria (as bases da edição, #220)
  VOCAB.programas.push({ nome: 'Show da Tarde', chaves: ['SHOW DA TARDE'], categoria: 'Variedades' });
  // o tempo e o selo do roteiro do Show da Tarde (o editor fecha a chamada no tempo)
  db.prepare("UPDATE roteiros SET meta = ? WHERE id = 'rot-e2e-show'").run(JSON.stringify({ selo: 'A14', duracaoAlvoSeg: 30, duracaoModo: 'fechar' }));
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['tablet', devices['iPad Mini']],
    ['celular', devices['iPhone 13']],
  ];
  let n = 70;
  for (const [funcao, quem] of [['designer', DORA], ['editor', CARLA]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const toque = tela !== 'computador';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, 'pauta', null, quem);
        const tocar = (l) => (toque ? l.tap() : l.click());
        await p.locator('.pauta-sanfona').waitFor();
        // cada um pela coluna da função dele: a Design abre o card da arte, e a Edição, o da edição
        const show = funcao === 'designer' ? noDesign(p, 'Dora Lima', `Show da Tarde ${diaMes(hoje)}`) : celula(p, 'Bruno Teixeira', hoje).locator('.pauta-claquete-botao', { hasText: `Show da Tarde ${diaMes(hoje)}` }).first();
        await show.scrollIntoViewIfNeeded();
        await tocar(show);
        const card = painel(p).locator('.cu');
        await card.locator('.cu-corpo-do-card').waitFor();
        await card.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached' });
        assert.equal(await card.getAttribute('data-funcao'), funcao, `${nome}: a função pelo papel`);
        // #441: as seções numa coluna só, na ordem de cada função (sem o Roteiro, que vai para o pé do texto); #459 e
        // #501: o Design junta as artes e as alterações, e o card do editor não tem a Edição (o editor fica na ficha)
        const ordem = await card.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao[data-secao]').evaluateAll((l) => l.map((e) => e.dataset.secao).filter((s) => s !== 'texto' && s !== 'descricao'));
        assert.deepEqual(ordem.slice(0, funcao === 'designer' ? 4 : 2), funcao === 'designer' ? ['artes', 'edicao', 'caminhos', 'anexos'] : ['caminhos', 'artes'], `${nome}: a ordem das seções (${ordem})`);
        // o tempo e o selo do roteiro, à vista (#441: na linha da versão do texto; no celular, na linha do texto recolhido)
        assert.equal(await card.locator('.cu-corpo-do-card .cu-tempo-da-chamada').first().textContent(), "30''");
        assert.equal(await card.locator('.cu-corpo-do-card .cu-selo').first().textContent(), 'A14');
        // os caminhos: as bases sem o código das versões, a saída e (só para a arte) o projeto, pela atração
        await abrirASecao(p, 'caminhos');
        assert.deepEqual(await card.locator('.caminhos-do-card .cda-caminho').evaluateAll((l) => l.map((e) => e.dataset.caminho)), funcao === 'designer' ? ['base', 'saida', 'projeto'] : ['base', 'saida'], `${nome}: o projeto só para a arte`);
        assert.equal((await card.locator('.cda-base .cdc-texto').getAttribute('aria-label')).replace(/\s+/g, ''), `EDITRJ\\VARIEDADES\\SHOWDATARDE\\SHOWDATARDE${diaMes(hoje).replace('/', '-')}`, `${nome}: as bases`);
        assert.equal((await card.locator('.cda-saida .cdc-texto').getAttribute('aria-label')).replace(/\s+/g, ''), '\\\\arte-ficticia\\PROMO\\OUTPUT\\SHOWDATARDE');
        assert.equal(await card.locator('.cda-sistema').count(), 0, `${nome}: sem a troca Windows / Mac`);
        // #459: as colunas CPX e IA nos dois cards; no do editor, o fogo só para ler (na arte, o Show da Tarde já foi
        // entregue, e o fogo do entregue também não sobe)
        assert.ok((await card.locator('.cu-secao[data-secao="artes"] .cx').count()) > 0, `${nome}: o fogo nos dois cards`);
        assert.equal((await card.locator('.cu-status').first().textContent()).trim(), funcao === 'editor' ? 'Entrada' : 'Entregue', `${nome}: a etapa de cada função`);
        assert.equal(await card.locator('.cu-secao[data-secao="artes"] .cx').first().isDisabled(), true, `${nome}: o fogo não sobe no editor nem no entregue`);
        assert.equal((await itensDoMenuDoCard(card)).filter((i) => /Trello/.test(i.nome)).length, funcao === 'designer' ? 1 : 0, `${nome}: o Trello só para a arte (no menu "…")`);
        assert.equal(await card.getByRole('button', { name: 'Atribuir um designer' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o "+" dos designers`);
        assert.equal(await card.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').isDisabled(), funcao === 'editor', `${nome}: a atração só para ler`);
        assert.equal(await card.locator('.cu-entregar-edicao').count(), funcao === 'editor' ? 1 : 0, `${nome}: o "Entregar" só para a edição`);
        // a porta da revisão: #408, com o texto do roteiro no card, o "Roteiro · Ver" sai e fica o "abrir a revisão" no pé
        // do texto (o PeDoTexto; #417: no celular, também na linha da seção recolhida, então basta um)
        await card.locator('.cu-texto-pe .cu-texto-revisao').first().waitFor({ state: 'attached' });
        assert.equal(await card.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver"`);
        // #349: as etiquetas da edição só para quem edita: o card do designer não as mostra
        if (funcao === 'designer') assert.equal(await card.locator('.cu-etiquetas-edicao, .cu-etiquetas-de').count(), 0, `${nome}: sem as etiquetas da edição no card do designer`);
        // #349: "Na pauta" (#439), com o ícone que leva à Pauta no dia da claquete
        const naPautaDe = card.locator('.cu-secao[data-secao="edicao"] .cu-ir-pauta').first();
        if (await naPautaDe.count()) {
          assert.match(await naPautaDe.getAttribute('href'), /^#\/pauta\/dia\/\d{4}-\d\d-\d\d$/, `${nome}: o ícone leva ao dia da Pauta`);
          assert.equal(await card.locator('.cu-secao[data-secao="edicao"] dt', { hasText: /^Dia$/ }).count(), 0, `${nome}: "Na pauta" no lugar de "Dia"`);
        }
        await semRolagemDeLado(p, `${nome}: o card`);
        assert.deepEqual(await unhas(card), [], `${nome}: nada de unha`);
        await semCheckVerde(p, `${nome}`);
        assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nada de check verde · sem letra à mão nem texto torto (#262)`);
        assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${nome}: nada de check verde`}`);
        await capturarOCard(p, `${n++}-pauta-${nome}`);
        if (funcao === 'editor' && tela === 'computador') {
          await p.keyboard.press('Escape');
          await fechou(p);
          // a claquete da própria Carla: ela mesma, o editor na ficha; o "Entregar"
          const festa = cardDe(celula(p, 'Carla Duarte', hoje), 'Festa da Vila');
          await festa.scrollIntoViewIfNeeded();
          await festa.locator('.pauta-claquete-botao').click();
          await card.locator('.cu-corpo-do-card').waitFor();
          // #459: o card do editor não tem a seção Edição (nem o turno dela): a Carla fica na ficha da cabeça
          await card.locator('.cu-cab-ficha .cu-pessoa.voce', { hasText: 'Carla' }).waitFor();
          assert.equal(await card.locator('.cu-secao[data-secao="edicao"]').count(), 0, `${nome}: sem a seção Edição`);
          // as etiquetas da edição (#237): a automática "Aguardando arte" (as artes da Produção não estão todas marcadas) e
          // a de pôr à mão, com o desfazer
          const daEdicao = card.locator('.cu-etiquetas-edicao');
          await daEdicao.locator('.etiqueta-do-card.automatica', { hasText: 'Aguardando arte' }).waitFor();
          await daEdicao.getByRole('button', { name: 'As etiquetas da edição' }).click();
          const balaoDaEdicao = p.locator('.cu-balao-etiquetas');
          assert.deepEqual(await textos(balaoDaEdicao.locator('li .n')), ['Aguardando locução', 'Em aprovação'], 'as automáticas não são escolha');
          await balaoDaEdicao.locator('li button', { hasText: 'Aguardando locução' }).click();
          await daEdicao.locator('.etiqueta-do-card:not(.automatica)', { hasText: 'Aguardando locução' }).waitFor();
          await p.keyboard.press('Escape');
          await p.locator('.desfazer', { hasText: 'etiqueta da edição' }).waitFor();
          await capturarOCard(p, `${n++}-pauta-etiquetas-da-edicao-${nome}`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await daEdicao.locator('.etiqueta-do-card', { hasText: 'Aguardando locução' }).waitFor({ state: 'detached' });
          // o estado do cabeçalho é o da edição (#233): Produzindo é "editando", com a caixinha do desfazer
          const status = card.locator('.cu-status');
          assert.equal((await status.textContent()).trim(), 'Entrada');
          await status.click();
          const balao = p.locator('.cu-balao-status');
          await balao.waitFor();
          assert.deepEqual(await textos(balao.locator('li .nota')), ['na pauta', 'editando', 'editada']);
          await balao.locator('li button', { hasText: 'Produzindo' }).click();
          await card.locator('.cu-status', { hasText: 'Produzindo' }).waitFor();
          await p.locator('.desfazer', { hasText: 'editando' }).waitFor();
          await capturarOCard(p, `${n++}-pauta-editando-${nome}`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await card.locator('.cu-status', { hasText: 'Entrada' }).waitFor();
          // #504: a Festa tem as versões A e H: o pé tem o Entregar de cada uma, e com as duas montadas a claquete fica editada
          await card.getByRole('button', { name: /^Entregar A/ }).click();
          await p.locator('.desfazer', { hasText: 'Montada a versão A' }).waitFor();
          await card.getByRole('button', { name: /^Entregar H/ }).click();
          await p.locator('.desfazer', { hasText: 'Montada a versão H' }).waitFor();
          await card.getByRole('button', { name: 'Desmarcar editada' }).waitFor();
          await card.locator('.cu-status', { hasText: 'Entregue' }).waitFor();
          await capturarOCard(p, `${n++}-pauta-entregar-${nome}`);
          // o desfazer desmarca a H; entregar de novo fica
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await card.getByRole('button', { name: /^Entregar H/ }).waitFor();
          await card.getByRole('button', { name: /^Entregar H/ }).click();
          await card.getByRole('button', { name: 'Desmarcar editada' }).waitFor();
          await p.waitForTimeout(400);
          await p.keyboard.press('Escape');
          await fechou(p);
          // a Pauta: "editada" (a marca), no lugar do "provavelmente editada" (a estimativa); a Festa tem as versões A e
          // H, e o "Entregar" de cada uma no card monta as duas (#407, #504)
          await festa.locator('.pauta-reaparicao[data-reaparicao="editada-a-mao"]', { hasText: /^editada$/ }).waitFor();
          await p.reload();
          await festa.locator('.pauta-reaparicao[data-reaparicao="editada-a-mao"]').waitFor();
          assert.deepEqual(await festa.locator('.versao-da-claquete').evaluateAll((ls) => ls.map((l) => `${l.textContent.trim()}:${l.dataset.montada}`)), ['A:true', 'H:true'], `${nome}: o Entregar monta as duas versões`);
          await capturar(p, `${n++}-pauta-editada-${nome}`, false);
          // desmarca, para os outros passos
          await festa.locator('.pauta-claquete-botao').click();
          await card.getByRole('button', { name: 'Desmarcar editada' }).click();
          await card.getByRole('button', { name: /^Entregar A/ }).waitFor();
          await p.waitForTimeout(400);
          // o "Desmarcar editada" desmarca as duas versões (#407)
          await p.keyboard.press('Escape');
          await fechou(p);
          await p.waitForFunction(() => [...document.querySelectorAll('.versao-da-claquete')].every((l) => l.dataset.montada === 'false'));
        }
        assert.deepEqual(erros, [], `${nome}: erros na página`);
        await ctx.close();
      }
  // com o movimento reduzido, nada anima
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' }, 'pauta', null, DORA);
  await p.locator('.pauta-sanfona').waitFor();
  await noDesign(p, 'Dora Lima', `Show da Tarde ${diaMes(hoje)}`).click();
  await painel(p).locator('.cda-saida').waitFor();
  assert.equal(await painel(p).locator('.cda-saida').evaluate((e) => e.getAnimations().length), 0, 'com o movimento reduzido, o caminho não anima');
  assert.equal(await painel(p).locator('.cu-dobra').first().evaluate((e) => getComputedStyle(e).transitionDuration), '0s');
  assert.deepEqual(erros, []);
  await ctx.close();
  VOCAB.programas.length = 0;
  console.log('ok: o card aberto universal na Pauta (#233): o mesmo das Produções, nos dois papéis; os caminhos pela atração, o editor sem projeto, sem fogo, sem Trello e sem o próprio turno; o tempo e o selo; o "Entregar" e a "editada" na Pauta');
}

/**
 * O card pela coluna: a claquete da Edição (no dia, na espiada, na busca) e a do Para escalar abrem o card da edição para
 * qualquer um; a do Design, o card da função de quem clica. O card não dá a ninguém ação que a pessoa não tinha, e a
 * Pauta não cita o Trello.
 */
async function oRosto(navegador, url, api, db) {
  const papel = db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel");
  papel.run(DORA, 'Dora Lima', 'designer', new Date().toISOString());
  papel.run(CARLA, 'Carla Duarte', 'editor', new Date().toISOString());
  const SEM_DIA = `Noite Sem Dia ${diaMes(mais(hoje, 3))}`;
  const agora = new Date().toISOString();
  const inserir = db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const praca of ['G5', 'SP']) inserir.run(`prod-e2e-sem-dia-${praca}`, SEM_DIA, praca, 'produzindo', agora, agora, agora);
  // a de SP tem roteiro: a porta da revisão, no card
  db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rot-e2e-sem-dia', 'redacao@exemplo.com', 'Redação', 0, '{}', '{}', ?, ?)").run(agora, agora);
  db.prepare("UPDATE producoes SET roteiro_id = 'rot-e2e-sem-dia' WHERE id = 'prod-e2e-sem-dia-SP'").run();
  const claquete = `Show da Tarde ${diaMes(hoje)}`;
  for (const [quem, email, funcao] of [
    ['designer', DORA, 'designer'],
    ['editora', CARLA, 'editor'],
    ['administrador', CHEFE, 'designer'],
  ]) {
    const edita = quem !== 'designer';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, 'pauta', null, email);
    const card = painel(p).locator('.cu');
    const abreCom = async (alvo, rosto, onde) => {
      await alvo.click();
      await card.locator('.cu-corpo-do-card').waitFor();
      assert.equal(await card.getAttribute('data-funcao'), rosto, `${quem}: ${onde}`);
      await p.waitForTimeout(350);
    };
    const fechar = async () => {
      await p.keyboard.press('Escape');
      await fechou(p);
    };
    await p.locator('.pauta-sanfona').waitFor();
    const naEdicao = celula(p, 'Bruno Teixeira', hoje).locator('.pauta-claquete-botao', { hasText: claquete }).first();
    await abreCom(naEdicao, 'editor', 'a Edição');
    assert.equal(await card.locator('.cu-cab-ficha .cu-par', { hasText: 'Editor' }).count(), 1, `${quem}: o editor na ficha`);
    assert.equal(await card.locator('.cu-entregar-edicao').count() > 0, edita, `${quem}: o Entregar só para quem edita`);
    assert.equal(await card.getByRole('button', { name: 'As etiquetas da edição' }).count() > 0, edita, `${quem}: as etiquetas da edição só para quem edita`);
    if (!edita) assert.equal(await card.locator('button.cu-status:not([disabled])').count(), 0, `${quem}: o estado da edição só para ler`);
    await capturarOCard(p, `90-card-da-edicao-${quem}`);
    await fechar();
    await abreCom(noDesign(p, 'Dora Lima', claquete), funcao, 'o Design, pela função');
    await fechar();
    // a volta da revisão reabre o card com o mesmo rosto
    for (const [alvo, rosto, onde] of [
      [naEdicao, 'editor', 'a Edição'],
      [noDesign(p, 'Dora Lima', claquete), funcao, 'o Design'],
    ]) {
      await abreCom(alvo, rosto, onde);
      await card.locator('.cu-texto-revisao:visible').first().click();
      await card.waitFor({ state: 'detached' });
      await p.waitForFunction(() => !location.hash.startsWith('#/pauta'));
      await p.waitForTimeout(500);
      await p.locator('.topo .aberto-voltar, .escrita-voltar').first().click();
      await card.locator('.cu-corpo-do-card').waitFor();
      assert.equal(await card.getAttribute('data-funcao'), rosto, `${quem}: a volta da revisão, ${onde}`);
      await p.waitForTimeout(350);
      await fechar();
    }
    // a busca
    await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('show tarde sp');
    await p.waitForFunction(() => document.querySelectorAll('.pauta-achados .pauta-item').length === 1);
    await p.waitForTimeout(400);
    await abreCom(p.locator('.pauta-achados .pauta-claquete-botao'), 'editor', 'a busca');
    await fechar();
    await p.getByRole('searchbox', { name: 'Buscar na pauta' }).fill('');
    // a espiada
    await p.mouse.move(5, 5);
    await p.waitForTimeout(600);
    const outro = await p.locator('.sanfona-dia:not(.aberto)').evaluateAll((ds) => ds.find((d) => d.querySelector('.sanfona-cab .prod-conta'))?.dataset.dia);
    const caixa = await p.locator(`.sanfona-dia[data-dia="${outro}"] .sanfona-fechado`).boundingBox();
    await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + 40);
    await p.mouse.move(caixa.x + caixa.width / 2 + 1, caixa.y + 41);
    const espiado = p.locator(`.sanfona-dia.espiando[data-dia="${outro}"]`);
    await espiado.waitFor();
    await p.waitForTimeout(600);
    await abreCom(espiado.locator('.pauta-claquete-botao').first(), 'editor', 'a espiada');
    await fechar();
    // o Para escalar: com dia e sem dia (só quem monta a pauta tem a lista)
    if (quem === 'administrador') {
      await p.mouse.move(5, 5);
      const lista = p.locator('.pauta-para-escalar');
      await abreCom(lista.locator('.coluna-claquete', { hasText: SOBROU }).locator('.coluna-claquete-corpo'), 'editor', 'o Para escalar com dia');
      await fechar();
      // a claquete com card do G5 e card de SP são duas, e cada uma abre o card dela
      const semDia = lista.locator('.coluna-claquete', { hasText: 'Noite Sem Dia' });
      assert.deepEqual((await textos(semDia.locator('.mono'))).sort(), [SEM_DIA, `${SEM_DIA} SP`]);
      const deSp = semDia.filter({ hasText: `${SEM_DIA} SP` });
      const doG5 = semDia.filter({ hasNotText: `${SEM_DIA} SP` });
      assert.equal((await doG5.locator('.coluna-etapa').textContent()).trim(), 'Produzindo · G5', 'a linha da claquete sem o Trello');
      await abreCom(doG5.locator('.coluna-claquete-corpo'), 'editor', 'o Para escalar sem dia, do G5');
      assert.match(await card.locator('.cu-linha .cu-praca').textContent(), /G5/);
      await fechar();
      await abreCom(deSp.locator('.coluna-claquete-corpo'), 'editor', 'o Para escalar sem dia');
      assert.match(await card.locator('.cu-linha .cu-praca').textContent(), /SP/);
      assert.equal(await card.locator('.cu-cab-ficha .cu-par', { hasText: 'Editor' }).count(), 0, 'sem dia: sem editor');
      assert.equal(await card.locator('.cu-entregar-edicao').count(), 0, 'sem dia: sem o Entregar');
      assert.ok(!(await itensDoMenuDoCard(card)).some((i) => /Pauta/.test(i.nome)), 'sem dia: sem o "Abrir na Pauta"');
      await capturarOCard(p, '91-card-sem-dia');
      // a volta da revisão reabre o card da claquete sem dia
      await card.locator('.cu-texto-revisao:visible').first().click();
      await p.waitForFunction(() => !location.hash.startsWith('#/pauta'));
      await p.locator('.topo .aberto-voltar, .escrita-voltar').first().click();
      await card.locator('.cu-corpo-do-card').waitFor();
      assert.equal(await card.getAttribute('data-funcao'), 'editor', 'a volta da revisão, sem dia');
      assert.match(await card.locator('.cu-linha .cu-praca').textContent(), /SP/);
      await p.waitForTimeout(350);
      await fechar();
      assert.equal(await p.evaluate(() => !!document.activeElement?.matches('.coluna-claquete-corpo') && document.activeElement.textContent.includes('SP')), true, 'o foco volta à claquete');
      await capturar(p, '92-para-escalar', false);
    }
    // no "ver como", a Edição continua no card da edição, e o Design segue a função do papel visto
    if (quem === 'administrador') {
      for (const [papel, funcaoDoPapel] of [['Editor', 'editor'], ['Designer', 'designer']]) {
        await verComo(p, papel);
        await p.locator('.pauta-sanfona').waitFor();
        await abrirODia(p, hoje);
        await abreCom(naEdicao, 'editor', `ver como ${papel}, a Edição`);
        await fechar();
        await abreCom(noDesign(p, 'Dora Lima', claquete), funcaoDoPapel, `ver como ${papel}, o Design`);
        await fechar();
      }
      await verComo(p, 'Administrador');
    }
    const citam = await p.evaluate(() => {
      const nomes = [...document.querySelectorAll('.pauta *')].flatMap((e) => ['title', 'aria-label', 'data-dica', 'placeholder'].map((a) => e.getAttribute(a) ?? ''));
      return [document.body.innerText, ...nomes].filter((t) => /trello/i.test(t)).length;
    });
    assert.ok(await p.locator('.pauta').count(), 'a página da Pauta');
    assert.equal(citam, 0, `${quem}: a Pauta sem o Trello`);
    assert.deepEqual(erros, [], `${quem}: erros na página`);
    await ctx.close();
  }
  // no servidor: a designer não marca a editada nem põe a etiqueta da edição
  for (const rota of ['editada', 'etiqueta']) {
    const r = await fetch(`${api}/pauta/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': DORA }, body: JSON.stringify({ dia: hoje, claquete, editada: true, etiqueta: 'Aguardando locução', poe: true }) });
    assert.equal(r.status, 403, `a designer em /pauta/${rota}`);
  }
  db.prepare("DELETE FROM producoes WHERE id LIKE 'prod-e2e-sem-dia-%'").run();
  db.prepare("DELETE FROM roteiros WHERE id = 'rot-e2e-sem-dia'").run();
  console.log('ok: a claquete da Edição e a do Para escalar abrem o card da edição para a designer, a editora e o administrador; a do Design, o da função; sem dar ação nova; a Pauta sem o Trello');
}

/**
 * #439: a Gala aberta pela Pauta de hoje, no computador e no celular. Pela Edição (na Ana), a editora (a Carla) vê o card
 * da edição: a Ana na ficha, sem a seção Edição. Pelo Design, a designer (a Dora) vê a seção Edição do card da arte, com
 * "Na pauta": as três entradas seguidas da Ana viram uma só, com as datas juntas (de anteontem a hoje) e as versões das três pautas juntas ((MA)); o Bruno,
 * amanhã, fica na dele, com a (H). Com CAPTURAS=pasta, as capturas do card.
 */
async function aEdicaoDo439(navegador, url, db) {
  PAUTA.push(linha(`Gala ${diaMes(GALA)} (M)`, 'Ana Ribeiro', ANTEONTEM, ['06:00', '15:00']));
  PAUTA.push(linha(`Gala ${diaMes(GALA)} (A)`, 'Ana Ribeiro', ONTEM, ['06:00', '15:00']));
  PAUTA.push(linha(`Gala ${diaMes(GALA)}`, 'Ana Ribeiro', hoje, ['06:00', '15:00']));
  PAUTA.push(linha(`Gala ${diaMes(GALA)} (H)`, 'Bruno Teixeira', mais(hoje, 1), ['14:00', '22:53']));
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Dora Lima', '', 'designer', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'designer'").run(DORA, new Date().toISOString());
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Carla Duarte', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(CARLA, new Date().toISOString());
  // uma Produção só para a Gala, a "Gala 6/12", que entrou antes da primeira pauta (o card lê a pauta da entrada em
  // diante)
  db.prepare("DELETE FROM producoes WHERE claquete LIKE 'Gala %'").run();
  const agora = new Date().toISOString();
  db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run('prod-e2e-gala', `Gala ${diaMes(GALA)}`, '', 'entrada', sp(mais(ANTEONTEM, -1), '10:00'), agora, agora);
  db.prepare("UPDATE producoes SET designers = ? WHERE id = 'prod-e2e-gala'").run(JSON.stringify(['Dora Lima']));
  const semana = (iso) => `${SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${diaMes(iso)}`;
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', devices['iPhone 13']],
  ];
  for (const [funcao, quem] of [['designer', DORA], ['editor', CARLA]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, 'pauta', null, quem);
        await p.locator('.pauta-sanfona').waitFor();
        const gala = funcao === 'designer' ? noDesign(p, 'Dora Lima', 'Gala') : celula(p, 'Ana Ribeiro', hoje).locator('.pauta-claquete-botao', { hasText: 'Gala' }).first();
        await gala.scrollIntoViewIfNeeded();
        await (tela === 'computador' ? gala.click() : gala.tap());
        const card = painel(p).locator('.cu');
        await card.locator('.cu-corpo-do-card').waitFor();
        const titulo = (await p.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ').trim();
        assert.ok(titulo.startsWith(`Gala ${diaMes(GALA)}`), `${nome}: o título (${titulo})`);
        const edicao = card.locator('.cu-secao[data-secao="edicao"]');
        if (funcao === 'editor') {
          assert.equal(await edicao.count(), 0, `${nome}: o card da edição não tem a seção Edição`);
          assert.match(await card.locator('.cu-cab-ficha .cu-par', { hasText: 'Editor' }).textContent(), /Ana/, `${nome}: a Ana na ficha`);
          assert.deepEqual(erros, [], `${nome}: sem erro na página`);
          await ctx.close();
          continue;
        }
        await abrirASecao(p, 'edicao');
        await edicao.locator('.cu-napauta').first().waitFor();
        await p.waitForTimeout(300);
        await capturarOCard(p, `439-${nome}`);
        // a seção EDIÇÃO, com "Na pauta"
        assert.equal((await edicao.locator('.cu-rotulo h3').textContent()).trim(), 'Edição', `${nome}: a seção se chama Edição`);
        assert.equal(await edicao.locator('dt', { hasText: 'Na pauta de' }).count(), 0, `${nome}: sem o "Na pauta de"`);
        // as entradas seguidas da Ana numa só, com as datas e as versões juntas; o Bruno na dele
        const entradas = edicao.locator('.cu-napauta');
        assert.equal(await entradas.count(), 2, `${nome}: a Ana numa entrada, o Bruno na outra`);
        const ana = entradas.nth(0);
        assert.match((await ana.locator('.cu-np-editor dd').textContent()).replace(/\s+/g, ' '), /Ana|AR/, `${nome}: a Ana`);
        const naPauta = (await ana.locator('dt:text-is("Na pauta") + dd').textContent()).replace(/\s+/g, ' ').trim();
        // (o "hoje" à mão tem o espaço pelo CSS)
        assert.equal(naPauta, `${semana(ANTEONTEM)} – ${semana(hoje)}hoje`, `${nome}: as datas juntas`);
        const versao = ana.locator('dt:text-is("Versão") + dd');
        if (await versao.count()) assert.equal((await versao.textContent()).trim(), '(MA)', `${nome}: as versões juntas, sem o título`);
        const bruno = entradas.nth(1);
        assert.equal((await bruno.locator('dt:text-is("Na pauta") + dd').textContent()).replace(/\s+/g, ' ').trim(), `${semana(mais(hoje, 1))}amanhã`, `${nome}: o Bruno amanhã`);
        await semRolagemDeLado(p, `${nome}: o card`);
        assert.deepEqual(await unhas(card), [], `${nome}: nada de unha`);
        await semCheckVerde(p, `${nome}`);
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  console.log('ok: a seção EDIÇÃO junta as entradas seguidas do mesmo editor, com as datas e as versões (#439)');
}

/**
 * As Produções das outras claquetes da pauta (#199: a Pauta só mostra as que casam), direto no SQLite, em Entrada: todas
 * menos as da produção da arte do Teable (a carga) e o Filme Sem Card, que fica de fora.
 */
async function porAsProducoes(db) {
  const { tipoDaLinha } = await import(join(RAIZ, 'src', 'modelo', 'pauta.ts'));
  const daCarga = new Set([`Show da Tarde ${diaMes(hoje)}`, `Show da Tarde ${diaMes(hoje)} SP (H)`, `Festa da Vila(Prologo)${diaMes(mais(hoje, 2))} (AH)`, SEM_CARD, ...SEM_CARD_TAMBEM.map((l) => l.fields.claquete)]);
  const inserir = db.prepare('INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const agora = new Date().toISOString();
  const feitas = new Set();
  for (const { fields: f } of PAUTA) {
    if (f.anotacao || daCarga.has(f.claquete) || feitas.has(f.claquete) || tipoDaLinha(f.claquete, null) !== 'claquete') continue;
    feitas.add(f.claquete);
    inserir.run(`prod-e2e-${feitas.size}`, f.claquete, '', 'entrada', new Date(Date.parse(f.data) - 86_400_000).toISOString(), agora, agora);
  }
}

/* A escala do dia pela planilha (o mock-up: "06:00–15:00 · AVID 22 · manhã"): a foto crua da aba de hoje, como o n8n
   manda (#133), com as ilhas cadastradas. A Ana e o Davi Rocha (que não está na pauta do Teable) dividem a sala 22 de
   manhã (AVID 22 e ILHA 22), o Bruno fica na AVID 30 à tarde, a Carla na VDI 5 de madrugada e o Igor Matos de folga. */
const TOKEN_DA_FOTO = 'token-da-foto-e2e';
const [dd, mm, aaaa] = [hoje.slice(8), hoje.slice(5, 7), hoje.slice(0, 4)];
const GRADE_DE_HOJE = [
  ['', 'HOJE', `${dd}/${mm}/${aaaa}`],
  [],
  ['', '                                 MANHÃ'],
  [],
  ['', 'AVID 22', '', 'ILHA 22'],
  ['', 'EDITOR: ', 'Ana Ribeiro', 'EDITOR: ', 'Davi Rocha'],
  ['', 'HORÁRIO: ', '6 AS 15', 'HORÁRIO: ', '6 AS 15'],
  [],
  ['', '                                 TARDE'],
  [],
  ['', 'AVID 30', '', 'AVID 31'],
  ['', 'EDITOR: ', 'Bruno Teixeira', 'EDITOR: ', 'Igor Matos'],
  ['', 'HORÁRIO: ', '14 AS 23', 'HORÁRIO: ', 'FOLGA'],
  [],
  ['', '                                 MADRUGADA'],
  [],
  ['', 'VDI 5'],
  ['', 'EDITOR: ', 'Carla Duarte'],
  ['', 'HORÁRIO: ', '22 AS 6'],
];
async function aPlanilhaDeHoje(api) {
  for (const ilha of [
    { tipo: 'AVID', numero: '22' },
    { tipo: 'AVID', numero: '30' },
    { tipo: 'AVID', numero: '31' },
    { tipo: 'VDI', numero: '5' },
  ]) {
    const r = await fetch(`${api}/cadastros/ilhas`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CHEFE }, body: JSON.stringify(ilha) });
    assert.equal(r.status, 201, 'o cadastro das ilhas');
  }
  const pacote = { formato: 1, origem: { fluxo: 'e2e', execucao: '1' }, lida_em: new Date().toISOString(), todas_as_abas: ['HOJE'], abas: [{ aba: 'HOJE', intervalo: null, sheetId: 1, data_da_aba: null, linhas: GRADE_DE_HOJE, mesclas: [] }] };
  const r = await fetch(`${api}/publico/edicao/foto`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN_DA_FOTO}` }, body: JSON.stringify(pacote) });
  assert.equal(r.status, 200, 'a foto da planilha');
}

/**
 * A claquete provavelmente editada, nos dias que passaram (#207): no Dia e na Semana de anteontem e na ficha, a
 * estimativa no texto ("provavelmente editada", "voltou na pauta de ter 1/12"), a que voltou com a bolinha da falta;
 * hoje e os dias futuros sem marca. Sem unha e sem check verde, claro e escuro, no computador e no celular; entra
 * esmaecendo, e com o movimento reduzido não anima.
 */
async function osDiasQuePassaram(navegador, url) {
  const voltouEm = `voltou na pauta de ${SEMANA[new Date(`${ONTEM}T12:00:00Z`).getUTCDay()]} ${diaMes(ONTEM)}`;
  const marca = (l) => l.locator('.pauta-reaparicao');
  const tela = async (rotulo, opcoes, tema) => {
    const nome = `${rotulo}-${tema === 'dark' ? 'escuro' : 'claro'}`;
    const celular = rotulo === 'celular';
    const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, { tela: 'pauta-do-dia', id: ANTEONTEM });
    await p.locator('.pauta-sanfona').waitFor();
    const daAna = coluna(p, 'Ana Ribeiro');
    // a estimativa chega com os dias seguintes lidos
    await marca(cardDe(daAna, 'Chamada Editada')).waitFor();
    assert.equal(await marca(cardDe(daAna, 'Chamada Editada')).getAttribute('data-reaparicao'), 'editada');
    assert.equal((await marca(cardDe(daAna, 'Chamada Editada')).textContent()).trim(), 'provavelmente editada', `${nome}: o texto diz que é estimativa`);
    assert.match(await marca(cardDe(daAna, 'Chamada Editada')).getAttribute('data-dica'), /^Estimativa: a claquete não voltou na pauta dos 7 dias seguintes/);
    const repassada = cardDe(daAna, 'Chamada Repassada');
    assert.equal((await marca(repassada).textContent()).trim(), voltouEm);
    assert.equal(await marca(repassada).locator('.bolinha-estado.falta').count(), 1, `${nome}: a que voltou leva a bolinha da falta`);
    assert.match(await marca(repassada).getAttribute('data-dica'), /com Bruno Teixeira; provavelmente foi repassada/);
    assert.deepEqual(await unhas(marca(repassada)), [], `${nome}: sem unha`);
    assert.deepEqual(await unhas(repassada), [], `${nome}: o card sem unha`);
    await semCheckVerde(p, `${nome}`);
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nada de check verde · sem letra à mão nem texto torto (#262)`);
    assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${nome}: nada de check verde`}`);
    if (celular) await semRolagemDeLado(p, `${nome}: o Dia de anteontem`);
    await capturar(p, `80-dias-que-passaram-dia-${nome}`, false);

    // a ficha: a frase inteira, com o editor de onde voltou e o "estimativa"
    const botao = repassada.locator('.pauta-claquete-botao');
    await botao.scrollIntoViewIfNeeded();
    await (celular ? botao.tap() : botao.click());
    // o card da edição mostra a estimativa nos avisos da pauta, acima das seções
    const naFicha = painel(p).locator('.cu-avisos-da-pauta .pauta-reaparicao.na-ficha');
    await naFicha.waitFor();
    await naFicha.scrollIntoViewIfNeeded();
    assert.equal((await naFicha.textContent()).trim(), `V${voltouEm.slice(1)}, com Bruno Teixeira: provavelmente repassada (uma estimativa).`);
    assert.deepEqual(await unhas(naFicha), [], `${nome}: a ficha sem unha`);
    await semCheckVerde(p, `${nome}: a ficha`);
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: a ficha sem check verde · sem letra à mão nem texto torto (#262)`);
    assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${nome}: a ficha sem check verde`}`);
    await capturar(p, `81-dias-que-passaram-ficha-${nome}`, false);
    await p.keyboard.press('Escape');
    await fechou(p);

    // hoje e amanhã sem marca
    for (const dia of [hoje, ...(mais(hoje, 1) < proxima ? [mais(hoje, 1)] : [])]) {
      await p.goto(`${url}#/pauta/dia/${dia}`);
      await p.locator(`${DIA_ABERTO}[data-coluna-dia="${dia}"] .pauta-item`).first().waitFor();
      await p.waitForTimeout(400);
      assert.equal(await p.locator(`${DIA_ABERTO} .pauta-reaparicao`).count(), 0, `${nome}: ${dia === hoje ? 'hoje' : 'amanhã'} sem marca`);
    }
    if (celular) await semRolagemDeLado(p, `${nome}: hoje`);
    assert.deepEqual(erros, []);
    await ctx.close();
  };
  for (const tema of esquemasDaRodada()) await tela('computador', { viewport: { width: 1440, height: 1000 } }, tema);
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  for (const tema of esquemasDaRodada()) await tela('celular', iphone, tema);

  // o movimento: a marca entra esmaecendo; com o movimento reduzido, nada anima
  for (const reduzido of [false, true]) {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 }, ...(reduzido ? { reducedMotion: 'reduce' } : {}) }, { tela: 'pauta-do-dia', id: ANTEONTEM });
    await p.locator('.pauta-sanfona').waitFor();
    const m = marca(cardDe(coluna(p, 'Ana Ribeiro'), 'Chamada Editada'));
    await m.waitFor();
    const nome = await m.evaluate((e) => getComputedStyle(e).animationName);
    assert.equal(nome, reduzido ? 'none' : 'pauta-reaparicao-entra', reduzido ? 'com o movimento reduzido, a marca não anima' : 'a marca entra esmaecendo');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: a claquete provavelmente editada, nos dias que passaram (#207)');
}

/**
 * O card abre pela Pauta (a ProducaoAberta só com o id da Produção, sem o card da tela): o título da claquete, nunca o
 * "Lendo a Produção…" para sempre; também com a Produção arquivada (o card arquivado no Trello), que a leitura do card
 * devolve sem estar nas Produções.
 */
/** O card abre pela Pauta e pelas Produções da edição, pelo helper (`chegar.cjs`): o Show da Tarde da G5 (o da SP tem
    o nome mais longo). */
async function abrirOCardPelaPauta(navegador, servidor, db) {
  const claquete = `Show da Tarde ${diaMes(hoje)}`;
  const abrirEConferir = async () => {
    const tela = await abrirTela(navegador, servidor, 'pauta', {
      vocab: VOCAB,
      async antes({ ctx, p }) {
        await p.clock.setSystemTime(new Date(sp(hoje, '12:00')));
        await comFora(ctx);
      },
    });
    await abrirCard(tela, { claquete: new RegExp(`${claquete}(?! SP)`) });
    await fecharCard(tela);
    await tela.fechar();
  };
  await abrirEConferir();
  // as Produções da edição moram aqui: são lidas da Pauta, que este servidor tem
  {
    const tela = await abrirTela(navegador, servidor, 'producoes-da-edicao', { pessoa: CARLA, vocab: VOCAB });
    await abrirCard(tela, { claquete: new RegExp(`${claquete}(?! SP)`) });
    await fecharCard(tela);
    await tela.fechar();
  }
  const { id } = db.prepare('SELECT id FROM producoes WHERE claquete = ? AND praca = ?').get(claquete, 'G5');
  db.prepare('UPDATE producoes SET arquivada = 1 WHERE id = ?').run(id);
  try {
    await abrirEConferir();
  } finally {
    db.prepare('UPDATE producoes SET arquivada = 0 WHERE id = ?').run(id);
  }
  console.log('ok: o card abre pela Pauta, também o da Produção arquivada (sem o "Lendo a Produção…" para sempre), e pelas Produções da edição');
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  // os filtros (#99): o cadastro de editores com o e-mail da Carla e a tabela designers com o da Dora (fictícios)
  const registros = {
    EDICAO_producao: PAUTA,
    ARTE_producao: ARTE,
    editores: [{ id: 'recEdCarla', fields: { editor: 'Carla Duarte', email: CARLA } }],
    KEY_editores: [],
    designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: DORA, status: 'ativo' } }],
    projetos: PROJETOS,
    // #233: a atração do Show da Tarde no cadastro, com as pastas (a saída e o projeto do card aberto universal)
    atracoes: [{ id: 'recAtrShow', fields: { atracao: 'Show da Tarde', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\SHOW DA TARDE', projeto_win: '\\\\arte-ficticia\\PROMO\\PROJETOS\\SHOW DA TARDE' } }],
  };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', editores: 'editores_e2e', KEY_editores: 'key_editores_e2e', designers: 'designers_e2e', projetos: 'projetos_e2e', atracoes: 'atracoes_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // a produção da arte do mesmo Teable falso, para a carga das Produções (#96)
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  // o aviso do Trello desligado de propósito (#375: ligado por padrão): aqui não há Trello, e a Pauta acompanha a
  // releitura do Teable
  const env = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, EDICAO_FOTO_TOKEN: TOKEN_DA_FOTO };
  const cadastros = criarCadastros({ ...env, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' }, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  apiDaPauta = s.api;
  // a carga das Produções depois da subida, como antes: começar do zero (#375: o recarregar só roda com o PROMeiro
  // vazio; a carga da subida pode ter vindo antes de tudo estar pronto)
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  const carga = await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE } });
  assert.equal(carga.status, 200, 'a carga das Produções');
  await porAsProducoes(s.db);
  await aPlanilhaDeHoje(s.api);
  // a atração das Produções do Show da Tarde (a escolhida no card aberto, #160): a ficha mostra (o mock-up)
  s.db.prepare("UPDATE producoes SET atracao = 'Show da Tarde' WHERE claquete LIKE 'Show da Tarde%'").run();
  // o roteiro da redação ligado à Produção da G5 do Show da Tarde de hoje (o .docx que chegou à fila)
  s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rot-e2e-show', 'redacao@exemplo.com', 'Redação', 0, '{}', '{}', ?, ?)").run(new Date().toISOString(), new Date().toISOString());
  s.db.prepare("UPDATE producoes SET roteiro_id = 'rot-e2e-show' WHERE claquete = ?").run(`Show da Tarde ${diaMes(hoje)}`);
  for (const quem of [LIA, TOM, CARLA, DORA, RUI, COORD, CHEFE]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': quem } });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // SO=olhar: só as capturas da sanfona, para olhar (OLHAR=pasta)
    if (process.env.SO === 'olhar') {
      for (const [w, h] of [[1440, 1000], [1024, 900], [390, 844]]) for (const tema of esquemasDaRodada()) {
        const { ctx, p } = await abrir(navegador, s.url, { viewport: { width: w, height: h }, colorScheme: tema }, 'pauta', null, CARLA, AS_15_30);
        await comFora(ctx);
        await p.reload();
        await p.locator('.pauta-sanfona').waitFor();
        await p.waitForTimeout(900);
        await p.screenshot({ path: join(process.env.OLHAR, `${w}-${tema}.png`), fullPage: true });
        await ctx.close();
      }
      return;
    }
    // SO=edicao439 roda só a seção Edição do card (#439)
    if (process.env.SO === 'edicao439') return void (await aEdicaoDo439(navegador, s.url, s.db));
    // SO=versoes roda só as versões da claquete (#407)
    if (process.env.SO === 'versoes') return void (await asVersoesDaClaquete(navegador, s.url, s.db));
    // SO=entregas roda só as entregas por versão do card do editor (#504)
    if (process.env.SO === 'entregas') return void (await asEntregasDoCard(navegador, s.url, s.db));
    // SO=campanha roda só a etiqueta da campanha (#181)
    if (process.env.SO === 'campanha') return void (await aCampanha(navegador, s.url, s.api));
    // SO=passaram roda só a claquete provavelmente editada (#207)
    if (process.env.SO === 'passaram') return void (await osDiasQuePassaram(navegador, s.url));
    // SO=abrir-o-card roda só o card aberto pela Pauta (também o da Produção arquivada) e pelas Produções da edição
    if (process.env.SO === 'abrir-o-card') return void (await abrirOCardPelaPauta(navegador, s, s.db));
    // SO=universal roda só o card aberto universal (#233)
    if (process.env.SO === 'universal') return void (await oCardNaPauta(navegador, s.url, s.db));
    // SO=rosto roda só o card que cada coluna abre
    if (process.env.SO === 'rosto') return void (await oRosto(navegador, s.url, s.api, s.db));
    // SO=gesto roda só o gesto de lado que passa a semana (#230)
    if (process.env.SO === 'gesto') return void (await oGestoDeLado(navegador, s.url));
    // SO=sobrou roda só quem vê o que sobrou sem editor (#172)
    if (process.env.SO === 'sobrou') return void (await oSobrouPorPerfil(navegador, s.url, s.api));
    // SO=vagas roda só o computador claro, com as vagas da busca (#261)
    if (process.env.SO === 'vagas') return void (await noComputador(navegador, s.url, 'light'));
    // SO=sanfona roda só a sanfona (#378): o computador, a espiada, o tablet com o alinhamento e o celular
    if (process.env.SO === 'sanfona') {
      await aEspiada(navegador, s.url);
      await noTablet(navegador, s.url);
      for (const tema of esquemasDaRodada()) await noCelular(navegador, s.url, tema);
      await aAlturaEOVazio(navegador, s.url);
      return;
    }
    // SO=abertura roda só a abertura de quem monta a pauta
    if (process.env.SO === 'abertura') return void (await aAberturaDeQuemMonta(navegador, s.url));
    // SO=movimento roda só o que anima e os contadores
    if (process.env.SO === 'movimento') return void (await oMovimento(navegador, s.url), await osContadores(navegador, s.url));
    // SO=codigo roda a info, o resumo com a cópia e o código das versões
    if (process.env.SO === 'codigo') {
      await aInfoNoBalao(navegador, s.url);
      await entradaNoCelular(navegador, s.url);
      await oResumoEACopia(navegador, s.url, teable);
      await oCodigoDasVersoes(navegador, s.url);
      await asVersoesAMaoSemRoteiro(navegador, s.url, s.db);
      await aTransformacaoSemAviso(navegador, s.url, s.db);
      return;
    }
    // SO=dia roda só o dia da Carla
    if (process.env.SO === 'dia') {
      for (const tema of esquemasDaRodada()) await oDia(navegador, s.url, tema, teable, s.api, s.app);
      return;
    }
    await oSobrouPorPerfil(navegador, s.url, s.api);
    await aInfoNoBalao(navegador, s.url);
    for (const tema of esquemasDaRodada()) await noComputador(navegador, s.url, tema);
    await aAberturaDeQuemMonta(navegador, s.url);
    await aEspiada(navegador, s.url);
    await noTablet(navegador, s.url);
    for (const tema of esquemasDaRodada()) await noCelular(navegador, s.url, tema);
    await aAlturaEOVazio(navegador, s.url);
    await entradaNoCelular(navegador, s.url);
    for (const tema of esquemasDaRodada()) await oDia(navegador, s.url, tema, teable, s.api, s.app);
    await oResumoEACopia(navegador, s.url, teable);
    await oCodigoDasVersoes(navegador, s.url);
    await asVersoesAMaoSemRoteiro(navegador, s.url, s.db);
    await aTransformacaoSemAviso(navegador, s.url, s.db);
    await asVersoesDaClaquete(navegador, s.url, s.db);
    await asEntregasDoCard(navegador, s.url, s.db);
    await oMovimento(navegador, s.url);
    await osContadores(navegador, s.url);
    await oGestoDeLado(navegador, s.url);
    await aCampanha(navegador, s.url, s.api);
    await oCardNaPauta(navegador, s.url, s.db);
    await oRosto(navegador, s.url, s.api, s.db);
    await osDiasQuePassaram(navegador, s.url);
    // no fim: troca as Produções da Gala
    await aEdicaoDo439(navegador, s.url, s.db);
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
